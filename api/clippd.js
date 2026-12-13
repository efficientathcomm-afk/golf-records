// Vercel Serverless Function: /api/clippd?tournamentId=245586
// Fetches Clippd tournament pages & embedded Next.js hydration payloads server-side (no CORS)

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

    // Inspect embedded __NEXT_DATA__ JSON if present in Clippd's SSR HTML
    let nextData = null;
    const nextMatch = (playerHtml || teamHtml).match(
      /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/i
    );
    if (nextMatch && nextMatch[1]) {
      try {
        nextData = JSON.parse(nextMatch[1]);
      } catch {
        nextData = null;
      }
    }

    // Walk Next.js pageProps to extract any structured Gettysburg player/round/hole records
    const entries = [];
    let teamPlace = '';
    let bTeamPlace = '';
    let totalTeams = 0;

    const walkObject = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(walkObject);
        return;
      }

      // Detect team objects with Gettysburg name
      const possibleTeamName = String(
        node.teamName || node.schoolName || node.name || node.team?.name || ''
      );
      if (/gettysburg/i.test(possibleTeamName)) {
        const pos = node.position || node.rank || node.place || node.pos;
        if (pos && /[\[(]b[\])]/i.test(possibleTeamName)) {
          bTeamPlace = String(pos);
        } else if (pos && !teamPlace) {
          teamPlace = String(pos);
        }
      }

      // Detect player leaderboard objects belonging to Gettysburg
      const playerTeam = String(
        node.teamName || node.team?.name || node.school || node.teamLabel || ''
      );
      const playerName = String(
        node.playerName ||
          node.fullName ||
          (node.firstName && node.lastName ? `${node.firstName} ${node.lastName}` : '') ||
          ''
      ).trim();

      if (playerName && /gettysburg/i.test(playerTeam)) {
        let squad = 'A';
        if (/[\[(]b[\])]/i.test(playerTeam)) squad = 'B';
        else if (/[\[(]ind[\])]/i.test(playerTeam)) squad = 'IND';

        const roundsList = node.rounds || node.roundScores || node.scores || [];
        if (Array.isArray(roundsList) && roundsList.length > 0) {
          roundsList.forEach((rd, idx) => {
            const strokes = Number(rd.strokes ?? rd.gross ?? rd.score ?? rd);
            const par = Number(rd.par ?? node.par ?? 72);
            if (!Number.isNaN(strokes) && strokes >= 55 && strokes <= 130) {
              const rawHoles = Array.isArray(rd.holes) ? rd.holes : [];
              const holes =
                rawHoles.length === 18
                  ? rawHoles.map((h, hIdx) => ({
                      hole: hIdx + 1,
                      par: Number(h.par) || 4,
                      yards: Number(h.yards || h.yardage) || 0,
                      score: Number(h.score || h.strokes) || ''
                    }))
                  : [];

              entries.push({
                playerName,
                squad,
                roundNum: Number(rd.roundNumber || rd.round || idx + 1),
                strokes,
                par,
                finishPos: String(node.position || node.rank || ''),
                status: rd.status || 'OK',
                holes
              });
            }
          });
        }
      }

      Object.values(node).forEach(walkObject);
    };

    if (nextData?.props?.pageProps) {
      walkObject(nextData.props.pageProps);
    }

    return res.status(200).json({
      tournamentId: cleanId,
      teamPlace,
      bTeamPlace,
      totalTeams,
      entries,
      teamHtml,
      playerHtml,
      hasNextData: Boolean(nextData),
      debugNote:
        entries.length === 0
          ? `Fetched Clippd #${cleanId} (teamHtml: ${teamHtml.length} bytes, playerHtml: ${playerHtml.length} bytes, __NEXT_DATA__: ${Boolean(
              nextData
            )}).`
          : ''
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Server error while fetching Clippd.'
    });
  }
}
