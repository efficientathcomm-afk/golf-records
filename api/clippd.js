// Vercel Serverless Function: /api/clippd?tournamentId=245586
// Extracts Gettysburg team finishes, player round scores, 18-hole hole-by-hole strokes,
// and course hole pars & yardages directly from Clippd's RSC SSR payload.

export default async function handler(req, res) {
  const { tournamentId } = req.query;
  const cleanId = String(tournamentId || '').replace(/[^0-9]/g, '');

  if (!cleanId) {
    return res.status(400).json({ error: 'Missing numeric tournamentId parameter.' });
  }

  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7',
    'Accept-Language': 'en-US,en;q=0.9',
    Referer: 'https://scoreboard.clippd.com/'
  };

  try {
    const teamUrl = `https://scoreboard.clippd.com/tournaments/${cleanId}/scoring/team`;
    const playerUrl = `https://scoreboard.clippd.com/tournaments/${cleanId}/scoring/player`;

    const [teamResp, playerResp] = await Promise.all([
      fetch(teamUrl, { headers }),
      fetch(playerUrl, { headers })
    ]);

    if (!teamResp.ok && !playerResp.ok) {
      return res.status(502).json({
        error: `Clippd returned HTTP ${teamResp.status} / ${playerResp.status}.`
      });
    }

    const teamHtml = teamResp.ok ? await teamResp.text() : '';
    const playerHtml = playerResp.ok ? await playerResp.text() : '';

    // 1. Extract all Next.js App Router RSC flight chunks: self.__next_f.push([1,"..."])
    const extractRscChunks = (html) => {
      const chunks = [];
      const regex = /self\.__next_f\.push\(\[\s*\d+\s*,\s*"((?:\\.|[^"\\])*)"\s*\]\)/g;
      let m;
      while ((m = regex.exec(html)) !== null) {
        try {
          chunks.push(JSON.parse(`"${m[1]}"`));
        } catch {
          chunks.push(m[1]);
        }
      }
      return chunks.join('\n');
    };

    const rscTeamText = extractRscChunks(teamHtml);
    const rscPlayerText = extractRscChunks(playerHtml);
    const combinedRsc = `${rscPlayerText}\n${rscTeamText}`;

    // 2. Extract balanced JSON objects around occurrences of "Gettysburg" or "playerLeaderboard"
    const extractJsonAroundKeyword = (sourceText, keywordRegex, maxForward = 24000) => {
      const objects = [];
      let match;
      while ((match = keywordRegex.exec(sourceText)) !== null) {
        const hitIdx = match.index;
        let depth = 0;
        let start = -1;
        for (let i = hitIdx; i >= Math.max(0, hitIdx - 4000); i--) {
          const ch = sourceText[i];
          if (ch === '}') depth++;
          else if (ch === '{') {
            if (depth === 0) {
              start = i;
              break;
            }
            depth--;
          }
        }
        if (start === -1) continue;

        depth = 0;
        let end = -1;
        for (let i = start; i < Math.min(sourceText.length, start + maxForward); i++) {
          const ch = sourceText[i];
          if (ch === '{') depth++;
          else if (ch === '}') {
            depth--;
            if (depth === 0) {
              end = i + 1;
              break;
            }
          }
        }
        if (end > start) {
          try {
            objects.push(JSON.parse(sourceText.slice(start, end)));
          } catch {
            // ignore partial fragment
          }
        }
      }
      return objects;
    };

    // 3. Extract Course 18-hole pars & yardages by courseId AND roundId from playerLeaderboard.courses
    const coursesById = {};
    const coursesByRound = {};
    const roundCoursesList = [];
    let holeTemplate = [];
    let detectedCourseName = '';
    let detectedCourseCity = '';

    const venueMatch = combinedRsc.match(/"venue"\s*:\s*"([^"]+)"/);
    const cityMatch = combinedRsc.match(/"city"\s*:\s*"([^"]+)"/);
    const stateMatch = combinedRsc.match(/"state"\s*:\s*"([^"]+)"/);
    if (cityMatch || stateMatch) {
      detectedCourseCity = [cityMatch?.[1], stateMatch?.[1]].filter(Boolean).join(', ');
    } else if (venueMatch) {
      const vParts = venueMatch[1].split(/\s*-\s*/).map((s) => s.trim()).filter(Boolean);
      if (vParts.length >= 2) {
        detectedCourseCity = vParts.slice(1).join(', ');
      }
    }

    const courseArrayMatch = rscPlayerText.match(/"courses"\s*:\s*(\[[\s\S]*?\])\s*,\s*"eventType"/);
    if (courseArrayMatch) {
      try {
        const parsedCourses = JSON.parse(courseArrayMatch[1]);
        parsedCourses.forEach((c) => {
          const cId = c.courseId !== undefined && c.courseId !== null ? String(c.courseId) : '';
          const cName = String(c.courseName || c.name || '').trim();
          if (!detectedCourseName && cName) {
            detectedCourseName = cName;
          }
          const rId = Number(c.roundId) || 0;
          const pars = Array.isArray(c.pars) && c.pars.length === 18 ? c.pars.map(Number) : [];
          const yards = Array.isArray(c.yards) && c.yards.length === 18 ? c.yards.map(Number) : [];
          const built =
            pars.length === 18
              ? pars.map((p, idx) => ({
                  hole: idx + 1,
                  par: p || 4,
                  yards: yards[idx] || 0
                }))
              : [];
          const totalPar =
            Number(c.totalPar) || (pars.length === 18 ? pars.reduce((s, n) => s + n, 0) : 72);
          const totalYards =
            Number(c.totalYardage || c.yardage) ||
            (yards.length === 18 ? yards.reduce((s, n) => s + n, 0) : 0);

          const courseRecord = {
            courseId: cId,
            courseName: cName,
            totalPar,
            totalYards,
            holes: built
          };

          if (cId) {
            if (!coursesById[cId] || (built.length === 18 && !coursesById[cId].holes?.length)) {
              coursesById[cId] = courseRecord;
            }
          }
          if (rId > 0) {
            if (!coursesByRound[rId]) coursesByRound[rId] = [];
            coursesByRound[rId].push(courseRecord);
          }
          if (holeTemplate.length === 0 && built.length === 18) {
            holeTemplate = built;
          }
        });
      } catch {
        // fallback regex below
      }
    }

    // Fallback regex for pars/yards if JSON slice varied
    if (holeTemplate.length === 0) {
      const parsMatch = rscPlayerText.match(/"pars"\s*:\s*\[([\d,\s]+)\]/);
      const yardsMatch = rscPlayerText.match(/"yards"\s*:\s*\[([\d,\s]+)\]/);
      if (parsMatch) {
        const pars = parsMatch[1]
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => n >= 3 && n <= 6);
        const yards = yardsMatch
          ? yardsMatch[1]
              .split(',')
              .map((n) => Number(n.trim()))
              .filter((n) => n >= 50 && n <= 750)
          : [];
        if (pars.length === 18) {
          holeTemplate = pars.map((p, idx) => ({
            hole: idx + 1,
            par: p,
            yards: yards[idx] || 0
          }));
        }
      }
    }

    const candidateObjects = extractJsonAroundKeyword(combinedRsc, /gettysburg/gi, 20000);

    const entries = [];
    const seenKeys = new Set();
    const roundCourseVotes = {};
    const gettysburgCourseByRound = {};
    let teamPlace = '';
    let bTeamPlace = '';
    let cTeamPlace = '';
    let totalTeams = 0;

    // Count exact teams from teamLeaderboard.results (falling back to rendered <tr> rows)
    const teamResultsMatch = rscTeamText.match(/"teamLeaderboard"\s*:\s*\{[\s\S]*?"results"\s*:\s*(\[[\s\S]*?\])\s*,\s*"tournamentId"/);
    if (teamResultsMatch) {
      try {
        const teamResults = JSON.parse(teamResultsMatch[1]);
        if (Array.isArray(teamResults) && teamResults.length > 0) {
          totalTeams = teamResults.length;
        }
      } catch {
        // fallback below
      }
    }
    if (!totalTeams && teamHtml) {
      const trMatches = teamHtml.match(/<tr[^>]*data-key=/g);
      if (trMatches && trMatches.length > 0) {
        totalTeams = trMatches.length;
      }
    }

    const isGettysburgNode = (node) => {
      const sName = String(node.schoolName || node.teamName || node.name || '');
      return String(node.schoolId) === '4038' || /gettysburg/i.test(sName);
    };

    // Detect tied ranks across the full player leaderboard so single ranks become "T-2" when tied
    const rankOccurrences = {};
    const playerResultsMatch = rscPlayerText.match(/"playerLeaderboard"\s*:\s*\{[\s\S]*?"results"\s*:\s*(\[[\s\S]*?\])\s*,\s*"tournamentId"/);
    if (playerResultsMatch) {
      try {
        const allPlayers = JSON.parse(playerResultsMatch[1]);
        if (Array.isArray(allPlayers)) {
          allPlayers.forEach((p) => {
            const rk = p?.currentRank ?? p?.position ?? p?.rank;
            if (rk !== undefined && rk !== null && String(rk).trim() !== '') {
              const key = String(rk).trim();
              rankOccurrences[key] = (rankOccurrences[key] || 0) + 1;
            }
          });
        }
      } catch {
        // fallback to isTied flag only
      }
    }

    const inspectNode = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(inspectNode);
        return;
      }

      // Team-level standing object (has schoolName/schoolId, no playerName)
      if (isGettysburgNode(node) && !node.playerName && !node.playerId) {
        const sName = String(node.schoolName || node.teamName || '');
        const tLabel = String(node.teamLabel || '').toUpperCase();
        const pos =
          node.currentRank ??
          node.position ??
          node.rank ??
          node.place ??
          node.pos ??
          node.standing;
        if (pos !== undefined && pos !== null && String(pos).trim() !== '') {
          const posFormatted =
            node.isTied || node.tied ? `T-${pos}` : String(pos);
          if (tLabel === 'C' || /[\[(]c[\])]/i.test(sName)) {
            if (!cTeamPlace) cTeamPlace = posFormatted;
          } else if (tLabel === 'B' || /[\[(]b[\])]/i.test(sName)) {
            if (!bTeamPlace) bTeamPlace = posFormatted;
          } else if (!teamPlace) {
            teamPlace = posFormatted;
          }
        }
      }

      // Player-level object matching Clippd's schema
      if (isGettysburgNode(node) && node.playerName) {
        const playerName = String(node.playerName).trim();
        const clippdPlayerId = node.playerId ? String(node.playerId) : '';
        const sName = String(node.schoolName || '');
        const tLabel = String(node.teamLabel || '').toUpperCase();
        const pType = String(node.playerType || '').toLowerCase();

        let squad = 'A';
        if (pType === 'individual' || pType === 'ind' || /[\[(]ind[\])]/i.test(sName)) {
          squad = 'IND';
        } else if (tLabel === 'C' || /[\[(]c[\])]/i.test(sName)) {
          squad = 'C';
        } else if (tLabel === 'B' || /[\[(]b[\])]/i.test(sName)) {
          squad = 'B';
        }

        const rawStatus = String(node.playerStatus || '').toUpperCase();
        const status =
          rawStatus === 'WD' ? 'WD' : rawStatus === 'DQ' ? 'DQ' : 'OK';

        const rankVal = node.currentRank ?? node.position ?? node.rank;
        const rankStr =
          rankVal !== undefined && rankVal !== null && String(rankVal).trim() !== ''
            ? String(rankVal).trim()
            : '';
        const isTiedPlayer =
          Boolean(node.isTied || node.tied) ||
          (rankStr && (rankOccurrences[rankStr] || 0) > 1);
        const finishPos = rankStr ? (isTiedPlayer ? `T-${rankStr}` : rankStr) : '';

        const roundsArr = Array.isArray(node.rounds) ? node.rounds : [];
        const grossArray = Array.isArray(node.strokes) ? node.strokes : [];
        const relArray = Array.isArray(node.scores) ? node.scores : [];
        const parArray = Array.isArray(node.pars) ? node.pars : [];
        const maxRounds = Math.max(roundsArr.length, grossArray.length, relArray.length);
        const allParsedCourses = Object.values(coursesById);

        for (let rIdx = 0; rIdx < maxRounds; rIdx++) {
          const rObj = roundsArr[rIdx] || null;
          const rNum = Number(rObj?.roundId || rObj?.round || rIdx + 1) || rIdx + 1;

          // Derive exact 18-hole pars from rObj.strokes - rObj.scores first so split-course rounds match the exact course played!
          let derivedPars = null;
          if (
            rObj &&
            Array.isArray(rObj.strokes) &&
            rObj.strokes.length === 18 &&
            Array.isArray(rObj.scores) &&
            rObj.scores.length === 18
          ) {
            const candidatePars = rObj.strokes.map((sc, hIdx) => {
              const strokeVal = Number(sc) || 0;
              const rawRel = rObj.scores[hIdx];
              if (strokeVal > 0 && rawRel !== null && rawRel !== undefined) {
                const relNum = rawRel === 'E' ? 0 : Number(rawRel);
                const p = strokeVal - relNum;
                if (p >= 3 && p <= 6) return p;
              }
              return null;
            });
            if (candidatePars.every((p) => p !== null)) {
              derivedPars = candidatePars;
            }
          }

          const rCourseId =
            rObj?.courseId !== undefined && rObj?.courseId !== null
              ? String(rObj.courseId)
              : '';
          const rExplicitCourseName = String(rObj?.courseName || '').trim();
          const roundCandidates = coursesByRound[rNum] || [];

          const matchesPars = (cRec) =>
            derivedPars &&
            Array.isArray(cRec?.holes) &&
            cRec.holes.length === 18 &&
            cRec.holes.every((h, idx) => Number(h.par) === derivedPars[idx]);

          // Prefer a course entry tagged with this exact rNum first, then match by 18-hole par signature
          const roundCourse =
            (rCourseId && coursesById[rCourseId]) ||
            (rExplicitCourseName &&
              roundCandidates.find(
                (c) => c.courseName.toLowerCase() === rExplicitCourseName.toLowerCase()
              )) ||
            (rExplicitCourseName &&
              allParsedCourses.find(
                (c) => c.courseName.toLowerCase() === rExplicitCourseName.toLowerCase()
              )) ||
            (derivedPars && roundCandidates.find(matchesPars)) ||
            (derivedPars && allParsedCourses.find(matchesPars)) ||
            (roundCandidates.length === 1 ? roundCandidates[0] : null) ||
            (roundCandidates.length > 1
              ? roundCandidates.find((c) =>
                  Object.values(gettysburgCourseByRound).some(
                    (prev) => prev.courseName.toLowerCase() === c.courseName.toLowerCase()
                  )
                ) || roundCandidates[0]
              : null) ||
            (allParsedCourses.length > 0
              ? allParsedCourses.find((c) =>
                  Object.values(gettysburgCourseByRound).some(
                    (prev) => prev.courseName.toLowerCase() === c.courseName.toLowerCase()
                  )
                ) || allParsedCourses[0]
              : null);

          const resolvedCourseName =
            rExplicitCourseName || roundCourse?.courseName || detectedCourseName || '';

          if (resolvedCourseName) {
            if (!roundCourseVotes[rNum]) roundCourseVotes[rNum] = {};
            const voteKey = resolvedCourseName.toLowerCase();
            if (!roundCourseVotes[rNum][voteKey]) {
              roundCourseVotes[rNum][voteKey] = {
                count: 0,
                courseName: resolvedCourseName,
                courseRecord: roundCourse || null,
                fallbackPar: Number(parArray[rIdx]) || 72
              };
            }
            roundCourseVotes[rNum][voteKey].count += 1;
            if (roundCourse && !roundCourseVotes[rNum][voteKey].courseRecord) {
              roundCourseVotes[rNum][voteKey].courseRecord = roundCourse;
            }
          }

          const activeTemplate =
            roundCourse?.holes?.length === 18 ? roundCourse.holes : holeTemplate;
          const defaultPar =
            Number(parArray[rIdx]) ||
            roundCourse?.totalPar ||
            Number(node.par || node.coursePar || 72);

          // Extract 18-hole strokes array from rObj.strokes (and exact hole pars from rObj.scores if available)
          let builtHoles = [];
          if (rObj && Array.isArray(rObj.strokes) && rObj.strokes.length === 18) {
            builtHoles = rObj.strokes.map((sc, hIdx) => {
              const tpl = activeTemplate[hIdx] || { hole: hIdx + 1, par: 4, yards: 0 };
              const strokeVal = Number(sc) || 0;
              const holePar = derivedPars ? derivedPars[hIdx] : Number(tpl.par) || 4;
              return {
                hole: hIdx + 1,
                par: holePar,
                yards: Number(tpl.yards) || 0,
                score: strokeVal
              };
            });
          }

          const explicitGross = Number(grossArray[rIdx]);
          const holeSum = builtHoles.reduce((s, h) => s + (Number(h.score) || 0), 0);
          const relVal = relArray[rIdx];
          const diff = relVal === 'E' ? 0 : Number(relVal);

          if (
            (!explicitGross || Number.isNaN(explicitGross)) &&
            holeSum <= 0 &&
            (relVal === null || relVal === undefined || Number.isNaN(diff))
          ) {
            continue;
          }

          const dedupeKey = `${playerName}__${squad}__R${rNum}`;
          if (seenKeys.has(dedupeKey)) continue;
          seenKeys.add(dedupeKey);

          const strokes =
            holeSum > 40
              ? holeSum
              : explicitGross && !Number.isNaN(explicitGross) && explicitGross > 40
              ? explicitGross
              : defaultPar + diff;
          const par =
            builtHoles.length === 18
              ? builtHoles.reduce((s, h) => s + (Number(h.par) || 4), 0)
              : defaultPar;

          entries.push({
            clippdPlayerId,
            playerName,
            squad,
            roundNum: rNum,
            courseName: resolvedCourseName,
            strokes,
            par,
            finishPos,
            status,
            holes: builtHoles
          });
        }
      }

      Object.values(node).forEach(inspectNode);
    };

    candidateObjects.forEach(inspectNode);

    // Determine majority consensus course per round so one player's par/metadata quirk never splits a round across two courses
    const consensusCourseByRound = {};
    Object.entries(roundCourseVotes).forEach(([rKey, votesMap]) => {
      const rNum = Number(rKey);
      const sortedVotes = Object.values(votesMap).sort((a, b) => b.count - a.count);
      const winner = sortedVotes[0];
      if (winner) {
        consensusCourseByRound[rNum] = winner;
        gettysburgCourseByRound[rNum] = {
          roundNum: rNum,
          courseName: winner.courseName,
          city: detectedCourseCity,
          par: winner.courseRecord?.totalPar || winner.fallbackPar || 72,
          yardage: winner.courseRecord?.totalYards || 0,
          holes: winner.courseRecord?.holes?.length === 18 ? winner.courseRecord.holes : []
        };
      }
    });

    // Apply the consensus course & yardages uniformly to every Gettysburg entry in that round
    entries.forEach((entry) => {
      const consensus = consensusCourseByRound[entry.roundNum];
      if (!consensus) return;
      entry.courseName = consensus.courseName;
      const cHoles = consensus.courseRecord?.holes;
      if (Array.isArray(cHoles) && cHoles.length === 18 && Array.isArray(entry.holes) && entry.holes.length === 18) {
        entry.holes = entry.holes.map((h, idx) => ({
          ...h,
          par: Number(cHoles[idx]?.par) || h.par,
          yards: Number(cHoles[idx]?.yards) || h.yards
        }));
        entry.par = entry.holes.reduce((s, h) => s + (Number(h.par) || 4), 0);
      }
    });

    // Build final roundCoursesList prioritizing the actual courses Gettysburg played in each round
    const allRoundNums = Array.from(
      new Set([
        ...Object.keys(gettysburgCourseByRound).map(Number),
        ...Object.keys(coursesByRound).map(Number)
      ])
    ).sort((a, b) => a - b);

    allRoundNums.forEach((rn) => {
      if (gettysburgCourseByRound[rn]) {
        roundCoursesList.push(gettysburgCourseByRound[rn]);
      } else if (coursesByRound[rn]?.length > 0) {
        const fallbackC = coursesByRound[rn][0];
        roundCoursesList.push({
          roundNum: rn,
          courseName: fallbackC.courseName,
          city: detectedCourseCity,
          par: fallbackC.totalPar,
          yardage: fallbackC.totalYards,
          holes: fallbackC.holes
        });
      }
    });

    // Also include any unique course from coursesById not yet represented (e.g., if a round lacked roundId)
    Object.values(coursesById).forEach((cRec) => {
      if (
        cRec.courseName &&
        !roundCoursesList.some(
          (rc) => rc.courseName.toLowerCase() === cRec.courseName.toLowerCase()
        )
      ) {
        roundCoursesList.push({
          roundNum: roundCoursesList.length + 1,
          courseName: cRec.courseName,
          city: detectedCourseCity,
          par: cRec.totalPar,
          yardage: cRec.totalYards,
          holes: cRec.holes
        });
      }
    });

    const cardsWith18Holes = entries.filter((e) => e.holes && e.holes.length === 18).length;

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

    return res.status(200).json({
      tournamentId: cleanId,
      courseName: detectedCourseName,
      courseCity: detectedCourseCity,
      roundCourses: roundCoursesList,
      teamPlace,
      bTeamPlace,
      cTeamPlace,
      totalTeams,
      holeTemplate,
      entries,
      debugNote: `Extracted ${entries.length} Gettysburg rounds (${cardsWith18Holes} with full 18-hole cards & course yardages) directly from Clippd!`
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Server error while fetching Clippd.'
    });
  }
}
