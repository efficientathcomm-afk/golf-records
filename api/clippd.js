// Vercel Serverless Function: /api/clippd?tournamentId=245586
// Extracts Gettysburg team finishes, player round scores & hole-by-hole data from Clippd RSC SSR payload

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

    // 2. Extract balanced JSON objects around occurrences of "Gettysburg" or schoolId "4038"
    const extractJsonAroundKeyword = (sourceText, keywordRegex) => {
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
        for (let i = start; i < Math.min(sourceText.length, start + 16000); i++) {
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

    const candidateObjects = extractJsonAroundKeyword(combinedRsc, /gettysburg/gi);

    const entries = [];
    const seenKeys = new Set();
    let teamPlace = '';
    let bTeamPlace = '';
    let totalTeams = 0;
    let holeTemplate = [];
    let teamNodeSample = '';

    // Count unique teams in team RSC payload (using teamId or schoolId+teamLabel)
    const uniqueTeamKeys = new Set();
    const teamStandingsRegex = /"schoolId"\s*:\s*"(\d+)"[^}]*?"teamLabel"\s*:\s*"([^"]*)"/g;
    let tm;
    while ((tm = teamStandingsRegex.exec(rscTeamText)) !== null) {
      uniqueTeamKeys.add(`${tm[1]}_${tm[2]}`);
    }
    if (uniqueTeamKeys.size > 0) {
      totalTeams = uniqueTeamKeys.size;
    }

    const isGettysburgNode = (node) => {
      const sName = String(node.schoolName || node.teamName || node.name || '');
      return String(node.schoolId) === '4038' || /gettysburg/i.test(sName);
    };

    const inspectNode = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(inspectNode);
        return;
      }

      // Course hole pars/yardages if present
      if (
        Array.isArray(node.holes) &&
        node.holes.length === 18 &&
        holeTemplate.length === 0 &&
        typeof node.holes[0] === 'object' &&
        node.holes[0]?.par
      ) {
        holeTemplate = node.holes.map((h, i) => ({
          hole: i + 1,
          par: Number(h.par) || 4,
          yards: Number(h.yards || h.yardage || h.distance) || 0
        }));
      }

      // Team-level standing object (has schoolName/schoolId, no playerName)
      if (isGettysburgNode(node) && !node.playerName && !node.playerId) {
        if (!teamNodeSample) {
          teamNodeSample = JSON.stringify(node).slice(0, 320);
        }
        const sName = String(node.schoolName || node.teamName || '');
        const tLabel = String(node.teamLabel || '').toUpperCase();
        const pos =
          node.position ??
          node.rank ??
          node.place ??
          node.pos ??
          node.standing ??
          node.currentPosition;
        if (pos !== undefined && pos !== null && String(pos).trim() !== '') {
          const posFormatted =
            node.isTied || node.tied ? `T-${pos}` : String(pos);
          if (tLabel === 'B' || /[\[(]b[\])]/i.test(sName)) {
            if (!bTeamPlace) bTeamPlace = posFormatted;
          } else if (!teamPlace) {
            teamPlace = posFormatted;
          }
        }
      }

      // Player-level object matching Clippd's exact schema:
      // { schoolId: "4038", schoolName: "Gettysburg [A]", teamLabel: "A", playerId: "5378", playerName: "Andrew Ekstrom", playerType: "team", scores: [-3, -3], holes: [...] }
      if (isGettysburgNode(node) && node.playerName) {
        const playerName = String(node.playerName).trim();
        const clippdPlayerId = node.playerId ? String(node.playerId) : '';
        const sName = String(node.schoolName || '');
        const tLabel = String(node.teamLabel || '').toUpperCase();
        const pType = String(node.playerType || '').toLowerCase();

        let squad = 'A';
        if (pType === 'individual' || pType === 'ind' || /[\[(]ind[\])]/i.test(sName)) {
          squad = 'IND';
        } else if (tLabel === 'B' || /[\[(]b[\])]/i.test(sName)) {
          squad = 'B';
        }

        const defaultPar = Number(node.par || node.coursePar || 72);
        const rawStatus = String(node.playerStatus || '').toUpperCase();
        const status =
          rawStatus === 'WD' ? 'WD' : rawStatus === 'DQ' ? 'DQ' : 'OK';

        const finishPos =
          node.position !== undefined && node.position !== null && String(node.position) !== ''
            ? node.isTied || node.tied
              ? `T-${node.position}`
              : String(node.position)
            : '';

        // Clippd stores round par-relative scores in node.scores: [-3, -3]
        if (Array.isArray(node.scores) && node.scores.length > 0) {
          node.scores.forEach((relVal, rIdx) => {
            if (relVal === null || relVal === undefined) return;
            const diff = relVal === 'E' ? 0 : Number(relVal);
            if (Number.isNaN(diff)) return;

            const rNum = rIdx + 1;
            const dedupeKey = `${playerName}__${squad}__R${rNum}`;
            if (seenKeys.has(dedupeKey)) return;
            seenKeys.add(dedupeKey);

            // Check if node.holes has 18 hole scores (either flat numbers or objects)
            let holes = [];
            if (Array.isArray(node.holes) && node.holes.length === 18) {
              holes = node.holes.map((h, hIdx) => {
                if (typeof h === 'number') {
                  return { hole: hIdx + 1, par: 4, yards: 0, score: h };
                }
                return {
                  hole: hIdx + 1,
                  par: Number(h?.par) || 4,
                  yards: Number(h?.yards || h?.yardage) || 0,
                  score: Number(h?.score ?? h?.strokes) || ''
                };
              });
            }

            const holeSum =
              holes.length === 18
                ? holes.reduce((s, h) => s + (Number(h.score) || 0), 0)
                : 0;
            const strokes = holeSum > 0 ? holeSum : defaultPar + diff;

            entries.push({
              clippdPlayerId,
              playerName,
              squad,
              roundNum: rNum,
              strokes,
              par: defaultPar,
              finishPos,
              status,
              holes
            });
          });
        }
      }

      Object.values(node).forEach(inspectNode);
    };

    candidateObjects.forEach(inspectNode);

    // 3. Fetch individual player scorecard pages (/tournaments/{id}/scoring/player/{playerId})
    // to extract 18-hole pars, yardages, and hole-by-hole strokes when main leaderboard has holes:[]
    const uniquePlayerIds = Array.from(
      new Set(entries.map((e) => e.clippdPlayerId).filter(Boolean))
    );

    if (uniquePlayerIds.length > 0 && entries.some((e) => !e.holes || e.holes.length !== 18)) {
      const playerCardPages = await Promise.all(
        uniquePlayerIds.map(async (pid) => {
          try {
            const pUrl = `https://scoreboard.clippd.com/tournaments/${cleanId}/scoring/player/${pid}`;
            const resp = await fetch(pUrl, { headers });
            if (!resp.ok) return { pid, rsc: '' };
            const html = await resp.text();
            return { pid, rsc: extractRscChunks(html) };
          } catch {
            return { pid, rsc: '' };
          }
        })
      );

      for (const { pid, rsc } of playerCardPages) {
        if (!rsc) continue;
        // Extract round/hole arrays inside this player's RSC payload
        const holeArrays = [];
        const holeRegex = /"holes"\s*:\s*(\[(?:\{[^\[\]]*\}|[\d,\s])+\])/g;
        let hm;
        while ((hm = holeRegex.exec(rsc)) !== null) {
          try {
            const parsedArr = JSON.parse(hm[1]);
            if (Array.isArray(parsedArr) && parsedArr.length === 18) {
              holeArrays.push(parsedArr);
            }
          } catch {
            // skip malformed slice
          }
        }

        if (holeArrays.length > 0) {
          // Capture course 18-hole par & yardage template from the first populated 18-hole array
          if (holeTemplate.length === 0 && typeof holeArrays[0][0] === 'object') {
            holeTemplate = holeArrays[0].map((h, i) => ({
              hole: i + 1,
              par: Number(h.par) || 4,
              yards: Number(h.yards || h.yardage || h.distance) || 0
            }));
          }

          const playerEntries = entries
            .filter((e) => e.clippdPlayerId === pid)
            .sort((a, b) => a.roundNum - b.roundNum);

          playerEntries.forEach((entry, idx) => {
            const rawHoles = holeArrays[idx];
            if (!rawHoles) return;
            const builtHoles = rawHoles.map((h, hIdx) => {
              if (typeof h === 'number') {
                const tpl = holeTemplate[hIdx] || {};
                return {
                  hole: hIdx + 1,
                  par: Number(tpl.par) || 4,
                  yards: Number(tpl.yards) || 0,
                  score: h
                };
              }
              return {
                hole: hIdx + 1,
                par: Number(h?.par) || 4,
                yards: Number(h?.yards || h?.yardage || h?.distance) || 0,
                score: Number(h?.score ?? h?.strokes ?? h?.gross) || ''
              };
            });
            const sumStrokes = builtHoles.reduce((s, h) => s + (Number(h.score) || 0), 0);
            const sumPar = builtHoles.reduce((s, h) => s + (Number(h.par) || 0), 0);
            if (sumStrokes > 0) {
              entry.holes = builtHoles;
              entry.strokes = sumStrokes;
              if (sumPar >= 65 && sumPar <= 76) entry.par = sumPar;
            }
          });
        }
      }
    }

    // 4. Diagnostic: If holes are still empty, inspect Clippd's embedded JS chunks/RSC for API or scorecard endpoints
    let scorecardEndpointHint = '';
    if (entries.length > 0 && entries.every((e) => !e.holes || e.holes.length !== 18)) {
      const apiHints = new Set();
      const urlMatches = `${playerHtml}\n${rscPlayerText}`.match(
        /https?:\/\/[a-zA-Z0-9.-]*clippd[a-zA-Z0-9./_-]*/g
      );
      (urlMatches || []).forEach((u) => {
        if (!u.includes('.webp') && !u.includes('.png') && !u.includes('.svg')) {
          apiHints.add(u);
        }
      });
      // Also fetch Next.js static JS chunks from playerHtml in parallel to uncover the client XHR scorecard endpoint or Server Action hash
      const scriptSrcs = Array.from(
        new Set(playerHtml.match(/\/_next\/static\/chunks\/[^"'\\]+\.js/g) || [])
      );
      const serverActionIds = new Set();
      await Promise.all(
        scriptSrcs.slice(0, 15).map(async (src) => {
          try {
            const jsResp = await fetch(`https://scoreboard.clippd.com${src}`, { headers });
            if (jsResp.ok) {
              const jsCode = await jsResp.text();
              const foundEndpoints = jsCode.match(
                /(?:https?:\/\/[a-zA-Z0-9.-]*(?:clippd|amazonaws)[a-zA-Z0-9./_-]+|["'`]\/(?:api|v1|v2|graphql|tournaments|scorecard)[a-zA-Z0-9./_-]{2,80}["'`]|getPlayerScorecard|getTeamScorecard|fetchScorecard|scorecard[a-zA-Z0-9_/-]{0,40})/gi
              );
              (foundEndpoints || []).forEach((ep) => apiHints.add(ep.replace(/["'`]/g, '')));
              const actionMatches = jsCode.match(/["']([a-f0-9]{40,42})["']/g);
              (actionMatches || []).forEach((am) => serverActionIds.add(am.replace(/["']/g, '')));
            }
          } catch {
            // skip script fetch error
          }
        })
      );
      scorecardEndpointHint = `TeamSample: ${teamNodeSample || 'none'} | Actions: ${
        Array.from(serverActionIds).slice(0, 6).join(',') || 'none'
      } | Hints: ${
        Array.from(apiHints)
          .filter((h) => !h.includes('cloudinary'))
          .slice(0, 10)
          .join(' | ') || 'none'
      }`;
    }

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

    return res.status(200).json({
      tournamentId: cleanId,
      teamPlace,
      bTeamPlace,
      totalTeams,
      holeTemplate,
      entries,
      debugNote:
        entries.length === 0
          ? `RSC chunks: ${rscPlayerText.length} bytes, candidate objects: ${candidateObjects.length}, but 0 round entries extracted.`
          : scorecardEndpointHint
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Server error while fetching Clippd.'
    });
  }
}
