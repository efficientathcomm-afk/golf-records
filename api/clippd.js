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

    // Also try to count total teams in team RSC payload
    const teamStandingsMatches = rscTeamText.match(/"schoolId"\s*:\s*"\d+"/g);
    if (teamStandingsMatches && teamStandingsMatches.length > 0) {
      totalTeams = teamStandingsMatches.length;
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
        const sName = String(node.schoolName || node.teamName || '');
        const tLabel = String(node.teamLabel || '').toUpperCase();
        const pos = node.position ?? node.rank ?? node.place ?? node.pos ?? node.standing;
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
      // { schoolId: "4038", schoolName: "Gettysburg [A]", teamLabel: "A", playerName: "Andrew Ekstrom", playerType: "team", scores: [-3, -3], holes: [...] }
      if (isGettysburgNode(node) && node.playerName) {
        const playerName = String(node.playerName).trim();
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
          : ''
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Server error while fetching Clippd.'
    });
  }
}
