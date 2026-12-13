// Vercel Serverless Function: /api/clippd?tournamentId=245586
// Extracts Gettysburg team finishes, player round scores & hole-by-hole data from Clippd SSR HTML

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

    // 2. Scan embedded JSON objects inside RSC payload for Gettysburg player/team records
    const entries = [];
    const seenKeys = new Set();
    let teamPlace = '';
    let bTeamPlace = '';
    let totalTeams = 0;
    let holeTemplate = [];

    // Extract balanced JSON objects/arrays around occurrences of "Gettysburg"
    const extractJsonAroundKeyword = (sourceText, keywordRegex) => {
      const objects = [];
      let match;
      while ((match = keywordRegex.exec(sourceText)) !== null) {
        const hitIdx = match.index;
        // Walk backwards to find enclosing '{'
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

        // Walk forwards to find matching '}'
        depth = 0;
        let end = -1;
        for (let i = start; i < Math.min(sourceText.length, start + 12000); i++) {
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

    const inspectNode = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(inspectNode);
        return;
      }

      // Check for course hole pars/yardages array
      if (
        Array.isArray(node.holes) &&
        node.holes.length === 18 &&
        holeTemplate.length === 0 &&
        node.holes[0]?.par
      ) {
        holeTemplate = node.holes.map((h, i) => ({
          hole: i + 1,
          par: Number(h.par) || 4,
          yards: Number(h.yards || h.yardage || h.distance) || 0
        }));
      }

      const teamLabel = String(
        node.teamName ||
          node.schoolName ||
          node.team?.name ||
          node.team?.displayName ||
          node.displayName ||
          node.name ||
          ''
      );

      // Capture Gettysburg team standing
      if (/gettysburg/i.test(teamLabel) && !node.firstName && !node.playerName) {
        const pos = node.position || node.rank || node.place || node.pos;
        if (pos) {
          if (/[\[(]b[\])]/i.test(teamLabel)) bTeamPlace = String(pos);
          else if (!teamPlace) teamPlace = String(pos);
        }
      }

      // Capture Gettysburg player round data
      const playerTeam = String(
        node.teamName ||
          node.team?.name ||
          node.team?.displayName ||
          node.schoolName ||
          node.school ||
          ''
      );
      const playerName = String(
        node.playerName ||
          node.fullName ||
          (node.firstName && node.lastName ? `${node.firstName} ${node.lastName}` : '') ||
          (node.player?.firstName && node.player?.lastName
            ? `${node.player.firstName} ${node.player.lastName}`
            : '') ||
          node.player?.name ||
          ''
      ).trim();

      if (playerName && /gettysburg/i.test(playerTeam)) {
        let squad = 'A';
        if (/[\[(]b[\])]/i.test(playerTeam)) squad = 'B';
        else if (/[\[(]ind[\])]/i.test(playerTeam)) squad = 'IND';

        const roundsArr =
          node.rounds || node.roundScores || node.playerRounds || node.scores || [];
        if (Array.isArray(roundsArr) && roundsArr.length > 0) {
          roundsArr.forEach((rd, idx) => {
            const rNum = Number(rd.roundNumber || rd.round || rd.roundIndex || idx + 1);
            const rawStrokes = rd.strokes ?? rd.gross ?? rd.score ?? rd.totalStrokes;
            const parVal = Number(rd.par ?? rd.coursePar ?? node.par ?? 72);
            const toParVal = rd.toPar ?? rd.scoreToPar;

            let strokes = Number(rawStrokes);
            if ((Number.isNaN(strokes) || strokes < 50) && toParVal !== undefined) {
              const diff = toParVal === 'E' ? 0 : Number(toParVal);
              if (!Number.isNaN(diff)) strokes = parVal + diff;
            }

            if (!Number.isNaN(strokes) && strokes >= 55 && strokes <= 135) {
              const dedupeKey = `${playerName}__${squad}__R${rNum}`;
              if (!seenKeys.has(dedupeKey)) {
                seenKeys.add(dedupeKey);
                const rawHoles = Array.isArray(rd.holes) ? rd.holes : [];
                const holes =
                  rawHoles.length === 18
                    ? rawHoles.map((h, hIdx) => ({
                        hole: hIdx + 1,
                        par: Number(h.par) || 4,
                        yards: Number(h.yards || h.yardage) || 0,
                        score: Number(h.score ?? h.strokes) || ''
                      }))
                    : [];

                entries.push({
                  playerName,
                  squad,
                  roundNum: rNum,
                  strokes,
                  par: parVal,
                  finishPos: String(node.position || node.rank || ''),
                  status: rd.status || 'OK',
                  holes
                });
              }
            }
          });
        }
      }

      Object.values(node).forEach(inspectNode);
    };

    candidateObjects.forEach(inspectNode);

    // 3. Diagnostic sample around "Gettysburg" in RSC/HTML if entries is still 0
    let sampleContext = '';
    const gIdx = combinedRsc.search(/gettysburg/i);
    if (gIdx >= 0) {
      sampleContext = combinedRsc.slice(Math.max(0, gIdx - 120), gIdx + 380);
    } else {
      const htmlIdx = playerHtml.search(/gettysburg/i);
      if (htmlIdx >= 0) {
        sampleContext = playerHtml.slice(Math.max(0, htmlIdx - 120), htmlIdx + 380);
      }
    }

    return res.status(200).json({
      tournamentId: cleanId,
      teamPlace,
      bTeamPlace,
      totalTeams,
      holeTemplate,
      entries,
      teamHtml,
      playerHtml,
      debugNote:
        entries.length === 0
          ? `RSC chunks: ${rscPlayerText.length} bytes, candidate objects: ${candidateObjects.length}. Sample: ${sampleContext}`
          : ''
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Server error while fetching Clippd.'
    });
  }
}
