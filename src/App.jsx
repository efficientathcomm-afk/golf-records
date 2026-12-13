import React, { useState, useMemo } from 'react';
import {
  Trophy,
  Users,
  Calendar,
  FileText,
  Upload,
  Plus,
  Trash2,
  MapPin,
  Award,
  TrendingDown,
  ChevronRight,
  ExternalLink,
  Copy,
  Check,
  Flag,
  Layers,
  Filter
} from 'lucide-react';

// --- THEME TOKENS: DEEP AUGUSTA GREEN & TOURNAMENT GOLD ---
const THEME = {
  headerBg: '#0B2E1E',      // Deep Augusta Green
  surfaceDark: '#13442E',   // Clubhouse Pine
  surfaceHover: '#19573B',  // Pine Hover
  gold: '#EAB308',          // Tournament Gold
  goldSoft: '#FEF9C3',
  emerald: '#10B981',       // Fairway Emerald
};

// --- INITIAL SAMPLE DATA (Partitioned by gender: 'M' | 'W') ---
const INITIAL_COURSES = [
  {
    id: 'crs-1',
    name: 'Hanover Country Club',
    city: 'Abbottstown, PA',
    menPar: 71,
    menYardage: 6580,
    womenPar: 72,
    womenYardage: 5810,
  },
  {
    id: 'crs-2',
    name: 'The Links at Gettysburg',
    city: 'Gettysburg, PA',
    menPar: 72,
    menYardage: 6815,
    womenPar: 72,
    womenYardage: 5890,
  },
  {
    id: 'crs-3',
    name: 'Waynesboro Country Club',
    city: 'Waynesboro, PA',
    menPar: 72,
    menYardage: 6690,
    womenPar: 72,
    womenYardage: 5840,
  },
];

const INITIAL_ROSTER = [
  { id: 'plr-m1', gender: 'M', firstName: 'Daniel', lastName: 'Casanta', classYear: 'Sr.', active: true },
  { id: 'plr-m2', gender: 'M', firstName: 'Patrick', lastName: 'Kilcoyne', classYear: 'Jr.', active: true },
  { id: 'plr-m3', gender: 'M', firstName: 'Christian', lastName: 'Deussing', classYear: 'So.', active: true },
  { id: 'plr-w1', gender: 'W', firstName: 'Ava', lastName: 'Nicoletti', classYear: 'Sr.', active: true },
  { id: 'plr-w2', gender: 'W', firstName: 'Chloe', lastName: 'Dunham', classYear: 'Jr.', active: true },
  { id: 'plr-w3', gender: 'W', firstName: 'Ella', lastName: 'Babcock', classYear: 'So.', active: true },
];

// --- UTILITY HELPERS ---
const formatToPar = (diff) => {
  if (diff === null || diff === undefined || Number.isNaN(diff)) return '-';
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `${diff}`;
};

const formatDateMDYYYY = (isoStr) => {
  if (!isoStr) return '';
  const [y, m, d] = isoStr.split('-');
  if (!y || !m || !d) return isoStr;
  return `${Number(m)}/${Number(d)}/${y}`;
};

export default function App() {
  // --- GLOBAL NAVIGATION & PARTITION STATE ---
  const [gender, setGender] = useState('M'); // 'M' | 'W'
  const [activeSection, setActiveSection] = useState('ingest'); // 'ingest' | 'records' | 'players' | 'recap' | 'export'
  const [selectedSeason, setSelectedSeason] = useState('2026-27');
  const [termFilter, setTermFilter] = useState('ALL'); // 'ALL' | 'FALL' | 'SPRING'

  // --- CORE DATA STORES (Ready to wire to Firestore) ---
  const [courses, setCourses] = useState(INITIAL_COURSES);
  const [roster, setRoster] = useState(INITIAL_ROSTER);
  const [tournaments, setTournaments] = useState([]); // { id, gender, season, term, name, startDate, endDate, courseId, format: 'stroke'|'match', teamPlace, totalTeams }
  const [rounds, setRounds] = useState([]); // { id, gender, season, term, tournamentId, playerId, roundNum, strokes, par, role: 'team'|'ind', counted: boolean, status: 'OK'|'WD'|'DQ' }

  // --- SECTION 1 FORM STATES ---
  const [newPlayer, setNewPlayer] = useState({ firstName: '', lastName: '', classYear: 'Fr.' });
  const [newCourse, setNewCourse] = useState({
    name: '',
    city: '',
    menPar: 72,
    menYardage: '',
    womenPar: 72,
    womenYardage: '',
  });

  // --- SECTION 3 & 5 UI STATES ---
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // --- STRICT GENDER-PARTITIONED DERIVATIONS ---
  const activeRoster = useMemo(() => {
    return roster
      .filter((p) => p.gender === gender)
      .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
  }, [roster, gender]);

  const activeTournaments = useMemo(() => {
    return tournaments
      .filter((t) => t.gender === gender)
      .filter((t) => (selectedSeason === 'ALL' ? true : t.season === selectedSeason))
      .filter((t) => (termFilter === 'ALL' ? true : t.term === termFilter))
      .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
  }, [tournaments, gender, selectedSeason, termFilter]);

  const activeRounds = useMemo(() => {
    return rounds.filter((r) => {
      if (r.gender !== gender) return false;
      if (selectedSeason !== 'ALL' && r.season !== selectedSeason) return false;
      if (termFilter !== 'ALL' && r.term !== termFilter) return false;
      return r.status === 'OK' && typeof r.strokes === 'number';
    });
  }, [rounds, gender, selectedSeason, termFilter]);

  const allGenderRounds = useMemo(() => {
    return rounds.filter((r) => r.gender === gender && r.status === 'OK' && typeof r.strokes === 'number');
  }, [rounds, gender]);

  // --- SUMMARY RAIL METRICS ---
  const summaryStats = useMemo(() => {
    const validCount = activeRounds.length;
    const avg =
      validCount > 0
        ? (activeRounds.reduce((sum, r) => sum + r.strokes, 0) / validCount).toFixed(2)
        : '—';

    const lowRound =
      validCount > 0
        ? activeRounds.reduce((best, r) => (r.strokes < best.strokes ? r : best), activeRounds[0])
        : null;

    // Group counted team rounds by tournamentId + roundNum
    const teamRoundTotals = {};
    activeRounds.forEach((r) => {
      if (r.role === 'team' && r.counted) {
        const key = `${r.tournamentId}__R${r.roundNum}`;
        teamRoundTotals[key] = (teamRoundTotals[key] || 0) + r.strokes;
      }
    });
    const teamScores = Object.values(teamRoundTotals);
    const lowTeamRound = teamScores.length > 0 ? Math.min(...teamScores) : null;

    return {
      tournamentsCount: activeTournaments.length,
      roundsCount: validCount,
      scoringAvg: avg,
      lowRound,
      lowTeamRound,
    };
  }, [activeRounds, activeTournaments]);

  // --- RECORD BOOK TOP-10 COMPUTATIONS ---
  const recordBook = useMemo(() => {
    const playerMap = Object.fromEntries(roster.map((p) => [p.id, p]));
    const tournMap = Object.fromEntries(tournaments.map((t) => [t.id, t]));

    // 1. Low 18-Hole Individual Rounds
    const low18 = [...allGenderRounds]
      .sort((a, b) => a.strokes - b.strokes || a.strokes - a.par - (b.strokes - b.par))
      .slice(0, 10)
      .map((r) => ({
        ...r,
        player: playerMap[r.playerId],
        tournament: tournMap[r.tournamentId],
        toPar: r.strokes - r.par,
      }));

    // 2. Career Scoring Average (min 15 rounds default, falls back to 1+ if early data)
    const byPlayer = {};
    allGenderRounds.forEach((r) => {
      if (!byPlayer[r.playerId]) byPlayer[r.playerId] = [];
      byPlayer[r.playerId].push(r);
    });

    const careerAvgs = Object.entries(byPlayer)
      .map(([pid, pRounds]) => {
        const totalStrokes = pRounds.reduce((s, r) => s + r.strokes, 0);
        return {
          player: playerMap[pid],
          rounds: pRounds.length,
          avg: totalStrokes / pRounds.length,
          low: Math.min(...pRounds.map((r) => r.strokes)),
        };
      })
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 10);

    return { low18, careerAvgs };
  }, [allGenderRounds, roster, tournaments]);

  // --- HANDLERS ---
  const handleAddPlayer = (e) => {
    e.preventDefault();
    if (!newPlayer.firstName.trim() || !newPlayer.lastName.trim()) return;
    const entry = {
      id: `plr-${gender.toLowerCase()}-${Date.now()}`,
      gender,
      firstName: newPlayer.firstName.trim(),
      lastName: newPlayer.lastName.trim(),
      classYear: newPlayer.classYear,
      active: true,
    };
    setRoster((prev) => [...prev, entry]);
    setNewPlayer({ firstName: '', lastName: '', classYear: 'Fr.' });
  };

  const handleDeletePlayer = (id) => {
    if (!window.confirm('Remove this student-athlete from the roster?')) return;
    setRoster((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddCourse = (e) => {
    e.preventDefault();
    if (!newCourse.name.trim()) return;
    const entry = {
      id: `crs-${Date.now()}`,
      name: newCourse.name.trim(),
      city: newCourse.city.trim(),
      menPar: Number(newCourse.menPar) || 72,
      menYardage: Number(newCourse.menYardage) || 0,
      womenPar: Number(newCourse.womenPar) || 72,
      womenYardage: Number(newCourse.womenYardage) || 0,
    };
    setCourses((prev) => [...prev, entry]);
    setNewCourse({ name: '', city: '', menPar: 72, menYardage: '', womenPar: 72, womenYardage: '' });
  };

  const copyToClipboard = (key, text) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  // --- TAB-DELIMITED INDESIGN EXPORT GENERATOR ---
  const inDesignExportText = useMemo(() => {
    const header = ['Player', 'Cl.', 'Rds.', 'Strokes', 'Avg.', 'Low', 'Par or Better'].join('\t');
    const rows = activeRoster.map((p) => {
      const pRounds = activeRounds.filter((r) => r.playerId === p.id);
      if (pRounds.length === 0) {
        return [`${p.firstName} ${p.lastName}`, p.classYear, '0', '-', '-', '-', '0'].join('\t');
      }
      const total = pRounds.reduce((s, r) => s + r.strokes, 0);
      const avg = (total / pRounds.length).toFixed(2);
      const low = Math.min(...pRounds.map((r) => r.strokes));
      const parOrBetter = pRounds.filter((r) => r.strokes <= r.par).length;
      return [
        `${p.firstName} ${p.lastName}`,
        p.classYear,
        String(pRounds.length),
        String(total),
        avg,
        String(low),
        String(parOrBetter),
      ].join('\t');
    });
    return [header, ...rows].join('\n');
  }, [activeRoster, activeRounds]);

  const NAV_ITEMS = [
    { id: 'ingest', label: '1. Tournaments & Roster', icon: Upload },
    { id: 'records', label: '2. Record Book & Top-10', icon: Trophy },
    { id: 'players', label: '3. Player Profiles', icon: Users },
    { id: 'recap', label: '4. Recap & Milestones', icon: Award },
    { id: 'export', label: '5. InDesign & Broadcast', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans">
      {/* --- TOP DARK HEADER (DEEP AUGUSTA GREEN) --- */}
      <header style={{ backgroundColor: THEME.headerBg }} className="text-white shadow-lg border-b border-emerald-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            {/* Left: Hub Branding & Master Portal Link */}
            <div className="flex items-center gap-3">
              <div
                style={{ backgroundColor: THEME.surfaceDark, borderColor: THEME.gold }}
                className="w-11 h-11 rounded-xl border flex items-center justify-center shadow-inner"
              >
                <Flag className="w-6 h-6" style={{ color: THEME.gold }} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold tracking-widest uppercase text-emerald-300">
                    Gettysburg Bullets Athletics
                  </span>
                  <a
                    href="https://www.bulletscheduling.online"
                    className="inline-flex items-center gap-1 text-[11px] bg-white/10 hover:bg-white/20 text-emerald-100 px-2 py-0.5 rounded transition"
                  >
                    Command Hub Home <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
                  <span>{gender === 'M' ? "Men's Golf" : "Women's Golf"} Command Hub</span>
                  <span
                    style={{ backgroundColor: THEME.gold, color: THEME.headerBg }}
                    className="text-xs font-black uppercase px-2 py-0.5 rounded"
                  >
                    {gender === 'M' ? 'MEN' : 'WOMEN'}
                  </span>
                </h1>
              </div>
            </div>

            {/* Right: Strict M/W Program Switcher + Season/Term Filters */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Program Switcher */}
              <div
                style={{ backgroundColor: THEME.surfaceDark }}
                className="p-1 rounded-xl border border-emerald-800/80 flex items-center"
              >
                <button
                  onClick={() => {
                    setGender('M');
                    setSelectedPlayerId('');
                  }}
                  style={
                    gender === 'M'
                      ? { backgroundColor: THEME.gold, color: THEME.headerBg }
                      : {}
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition ${
                    gender === 'M' ? 'shadow' : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  Men's Golf
                </button>
                <button
                  onClick={() => {
                    setGender('W');
                    setSelectedPlayerId('');
                  }}
                  style={
                    gender === 'W'
                      ? { backgroundColor: THEME.gold, color: THEME.headerBg }
                      : {}
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition ${
                    gender === 'W' ? 'shadow' : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  Women's Golf
                </button>
              </div>

              {/* Season Selector */}
              <select
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(e.target.value)}
                style={{ backgroundColor: THEME.surfaceDark }}
                className="text-xs font-bold text-white border border-emerald-700 rounded-lg px-3 py-2 focus:outline-none"
              >
                <option value="2026-27">2026-27 Season</option>
                <option value="2025-26">2025-26 Season</option>
                <option value="ALL">All Seasons</option>
              </select>

              {/* Fall / Spring Split */}
              <div
                style={{ backgroundColor: THEME.surfaceDark }}
                className="flex items-center rounded-lg border border-emerald-700 overflow-hidden text-xs font-bold"
              >
                {['ALL', 'FALL', 'SPRING'].map((term) => (
                  <button
                    key={term}
                    onClick={() => setTermFilter(term)}
                    className={`px-2.5 py-2 transition ${
                      termFilter === term
                        ? 'bg-emerald-600 text-white'
                        : 'text-emerald-200 hover:bg-emerald-800/60'
                    }`}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* --- 5-SECTION NAVIGATION TABS --- */}
          <nav className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveSection(item.id)}
                  style={
                    isActive
                      ? { backgroundColor: THEME.surfaceDark, borderBottomColor: THEME.gold }
                      : {}
                  }
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition ${
                    isActive
                      ? 'text-white'
                      : 'border-transparent text-emerald-200/80 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" style={isActive ? { color: THEME.gold } : {}} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* --- LIVE SUMMARY RAIL --- */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
            <div className="text-[11px] font-bold uppercase text-slate-500">Active Program</div>
            <div className="text-sm font-extrabold text-slate-900">
              {gender === 'M' ? "Bulleted Men's Golf" : "Bulleted Women's Golf"}
            </div>
          </div>
          <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
            <div className="text-[11px] font-bold uppercase text-slate-500">Tournaments</div>
            <div className="text-sm font-extrabold text-slate-900">{summaryStats.tournamentsCount}</div>
          </div>
          <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
            <div className="text-[11px] font-bold uppercase text-slate-500">Team Scoring Avg</div>
            <div className="text-sm font-extrabold text-emerald-800">{summaryStats.scoringAvg}</div>
          </div>
          <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
            <div className="text-[11px] font-bold uppercase text-slate-500">Low 18-Hole Round</div>
            <div className="text-sm font-extrabold text-slate-900">
              {summaryStats.lowRound
                ? `${summaryStats.lowRound.strokes} (${formatToPar(
                    summaryStats.lowRound.strokes - summaryStats.lowRound.par
                  )})`
                : '—'}
            </div>
          </div>
          <div className="bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80 col-span-2 sm:col-span-1">
            <div className="text-[11px] font-bold uppercase text-slate-500">Low Team 18</div>
            <div className="text-sm font-extrabold text-slate-900">
              {summaryStats.lowTeamRound ?? '—'}
            </div>
          </div>
        </div>
      </div>

      {/* --- MAIN WORKSPACE --- */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* ================================================================= */}
        {/* SECTION 1: TOURNAMENTS, IMPORTER SLOT, ROSTER & COURSE REGISTRY   */}
        {/* ================================================================= */}
        {activeSection === 'ingest' && (
          <div className="space-y-6">
            {/* Importer Staging Banner (Ready for Next Step) */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    <Upload className="w-3.5 h-3.5" /> Tournament Scoreboard Importer
                  </span>
                  <h2 className="text-lg font-extrabold text-slate-900 mt-1">
                    Import {gender === 'M' ? "Men's" : "Women's"} Tournament Results
                  </h2>
                  <p className="text-xs text-slate-500">
                    Supports SIDEARM / Golfstat / Clippd XML box scores, pasted tabular scoreboards, and Count 4-of-5 team lineup tagging.
                  </p>
                </div>
                <div className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg">
                  Ready for Importer Module Integration
                </div>
              </div>

              {activeTournaments.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No {gender === 'M' ? "Men's" : "Women's"} tournaments logged yet for{' '}
                  <span className="font-bold text-slate-700">{selectedSeason}</span>. Once we wire the importer next, parsed tournaments and round-by-round leaderboards will populate here.
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  {activeTournaments.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{t.name}</div>
                        <div className="text-xs text-slate-500">
                          {formatDateMDYYYY(t.startDate)} • {t.term} • Place: {t.teamPlace || '—'}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Two-Column Grid: Roster Manager + Course Par/Yardage Registry */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Canonical Roster Manager (Strictly filtered by gender) */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-700" />
                    {gender === 'M' ? "Men's" : "Women's"} Canonical Roster ({activeRoster.length})
                  </h3>
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Sorted Last Name</span>
                </div>

                <form onSubmit={handleAddPlayer} className="grid grid-cols-12 gap-2 mb-4">
                  <input
                    type="text"
                    placeholder="First Name"
                    value={newPlayer.firstName}
                    onChange={(e) => setNewPlayer({ ...newPlayer, firstName: e.target.value })}
                    className="col-span-4 text-xs border border-slate-300 rounded-lg px-2.5 py-2"
                  />
                  <input
                    type="text"
                    placeholder="Last Name"
                    value={newPlayer.lastName}
                    onChange={(e) => setNewPlayer({ ...newPlayer, lastName: e.target.value })}
                    className="col-span-4 text-xs border border-slate-300 rounded-lg px-2.5 py-2"
                  />
                  <select
                    value={newPlayer.classYear}
                    onChange={(e) => setNewPlayer({ ...newPlayer, classYear: e.target.value })}
                    className="col-span-2 text-xs border border-slate-300 rounded-lg px-2 py-2"
                  >
                    <option value="Fr.">Fr.</option>
                    <option value="So.">So.</option>
                    <option value="Jr.">Jr.</option>
                    <option value="Sr.">Sr.</option>
                    <option value="Gr.">Gr.</option>
                  </select>
                  <button
                    type="submit"
                    style={{ backgroundColor: THEME.headerBg }}
                    className="col-span-2 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1 hover:opacity-95"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </form>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {activeRoster.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-3 py-2 text-xs bg-white hover:bg-slate-50"
                    >
                      <div className="font-bold text-slate-800">
                        {p.lastName}, {p.firstName}{' '}
                        <span className="text-slate-400 font-semibold ml-1">({p.classYear})</span>
                      </div>
                      <button
                        onClick={() => handleDeletePlayer(p.id)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Remove golfer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Shared Course Registry (Separate Men's & Women's Par/Yardage) */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-700" />
                    Course & Tee-Set Registry ({courses.length})
                  </h3>
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    Active Tee: {gender === 'M' ? "Men's Par" : "Women's Par"}
                  </span>
                </div>

                <form onSubmit={handleAddCourse} className="space-y-2 mb-4">
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      placeholder="Course Name (e.g., Hanover CC)"
                      value={newCourse.name}
                      onChange={(e) => setNewCourse({ ...newCourse, name: e.target.value })}
                      className="col-span-7 text-xs border border-slate-300 rounded-lg px-2.5 py-2"
                    />
                    <input
                      type="text"
                      placeholder="City, State"
                      value={newCourse.city}
                      onChange={(e) => setNewCourse({ ...newCourse, city: e.target.value })}
                      className="col-span-5 text-xs border border-slate-300 rounded-lg px-2.5 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5 flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-500">M Par/Yds:</span>
                      <input
                        type="number"
                        value={newCourse.menPar}
                        onChange={(e) => setNewCourse({ ...newCourse, menPar: e.target.value })}
                        className="w-12 text-xs border border-slate-300 rounded px-1.5 py-1.5"
                      />
                      <input
                        type="number"
                        placeholder="6600"
                        value={newCourse.menYardage}
                        onChange={(e) => setNewCourse({ ...newCourse, menYardage: e.target.value })}
                        className="w-16 text-xs border border-slate-300 rounded px-1.5 py-1.5"
                      />
                    </div>
                    <div className="col-span-5 flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-500">W Par/Yds:</span>
                      <input
                        type="number"
                        value={newCourse.womenPar}
                        onChange={(e) => setNewCourse({ ...newCourse, womenPar: e.target.value })}
                        className="w-12 text-xs border border-slate-300 rounded px-1.5 py-1.5"
                      />
                      <input
                        type="number"
                        placeholder="5800"
                        value={newCourse.womenYardage}
                        onChange={(e) => setNewCourse({ ...newCourse, womenYardage: e.target.value })}
                        className="w-16 text-xs border border-slate-300 rounded px-1.5 py-1.5"
                      />
                    </div>
                    <button
                      type="submit"
                      style={{ backgroundColor: THEME.headerBg }}
                      className="col-span-2 text-white text-xs font-bold rounded-lg py-2 flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Save
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {courses.map((c) => (
                    <div key={c.id} className="px-3 py-2 text-xs flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">{c.name}</div>
                        <div className="text-[11px] text-slate-500">{c.city}</div>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          {gender === 'M'
                            ? `Par ${c.menPar}${c.menYardage ? ` • ${c.menYardage} yds` : ''}`
                            : `Par ${c.womenPar}${c.womenYardage ? ` • ${c.womenYardage} yds` : ''}`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SECTION 2: RECORD BOOK & TOP-10 LISTS                             */}
        {/* ================================================================= */}
        {activeSection === 'records' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <h2 className="text-base font-extrabold text-slate-900 mb-3 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                {gender === 'M' ? "Men's" : "Women's"} Low 18-Hole Individual Rounds (Top 10)
              </h2>
              {recordBook.low18.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No rounds recorded yet for {gender === 'M' ? "Men's Golf" : "Women's Golf"}.
                </p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                    <tr>
                      <th className="py-2 px-2">#</th>
                      <th className="py-2 px-2">Player</th>
                      <th className="py-2 px-2">Score</th>
                      <th className="py-2 px-2">vs Par</th>
                      <th className="py-2 px-2">Tournament</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recordBook.low18.map((r, idx) => (
                      <tr key={r.id}>
                        <td className="py-2 px-2 font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-2 px-2 font-bold text-slate-900">
                          {r.player ? `${r.player.firstName} ${r.player.lastName}` : 'Unknown'}
                        </td>
                        <td className="py-2 px-2 font-extrabold text-emerald-800">{r.strokes}</td>
                        <td className="py-2 px-2 font-bold">{formatToPar(r.toPar)}</td>
                        <td className="py-2 px-2 text-slate-500">{r.tournament?.name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <h2 className="text-base font-extrabold text-slate-900 mb-3 flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-emerald-600" />
                {gender === 'M' ? "Men's" : "Women's"} Career Scoring Average Leaders
              </h2>
              {recordBook.careerAvgs.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Career scoring averages will populate automatically once rounds are imported.
                </p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                    <tr>
                      <th className="py-2 px-2">#</th>
                      <th className="py-2 px-2">Player</th>
                      <th className="py-2 px-2">Rds</th>
                      <th className="py-2 px-2">Avg</th>
                      <th className="py-2 px-2">Low</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recordBook.careerAvgs.map((row, idx) => (
                      <tr key={row.player?.id || idx}>
                        <td className="py-2 px-2 font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-2 px-2 font-bold text-slate-900">
                          {row.player ? `${row.player.firstName} ${row.player.lastName}` : 'Unknown'}
                        </td>
                        <td className="py-2 px-2">{row.rounds}</td>
                        <td className="py-2 px-2 font-extrabold text-emerald-800">{row.avg.toFixed(2)}</td>
                        <td className="py-2 px-2 font-bold">{row.low}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SECTION 3: PLAYER PROFILES & CAREER LOGS                          */}
        {/* ================================================================= */}
        {activeSection === 'players' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <h2 className="text-base font-extrabold text-slate-900">
                {gender === 'M' ? "Men's" : "Women's"} Career Golfer Profile
              </h2>
              <select
                value={selectedPlayerId}
                onChange={(e) => setSelectedPlayerId(e.target.value)}
                className="text-xs font-bold border border-slate-300 rounded-lg px-3 py-2 min-w-[240px]"
              >
                <option value="">-- Select Student-Athlete --</option>
                {activeRoster.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.lastName}, {p.firstName} ({p.classYear})
                  </option>
                ))}
              </select>
            </div>
            <div className="py-10 text-center text-xs text-slate-500">
              {selectedPlayerId
                ? 'Season-by-season round logs, par-or-better counts, and Top-10 finishes will appear here once rounds are imported.'
                : 'Select a golfer from the canonical roster above to inspect their career scoring log.'}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* SECTION 4: POST-TOURNAMENT RECAP & MILESTONE DETECTOR             */}
        {/* ================================================================= */}
        {activeSection === 'recap' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h2 className="text-base font-extrabold text-slate-900 mb-2">
              {gender === 'M' ? "Men's" : "Women's"} Post-Round Recap & Milestone Feed
            </h2>
            <p className="text-xs text-slate-500">
              Automatically flags collegiate low-round PRs, par-or-better rounds, team low rounds, and Top-10 record book entries after each tournament import.
            </p>
          </div>
        )}

        {/* ================================================================= */}
        {/* SECTION 5: INDESIGN TAB-DELIMITED & BROADCAST EXPORTS             */}
        {/* ================================================================= */}
        {activeSection === 'export' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Adobe InDesign Tab-Delimited Season Stats ({gender === 'M' ? "Men's" : "Women's"})
                </h2>
                <p className="text-xs text-slate-500">
                  Formatted with plain-text tabs to paste directly into your InDesign meet/game notes paragraph styles.
                </p>
              </div>
              <button
                onClick={() => copyToClipboard('indesign', inDesignExportText)}
                style={{ backgroundColor: THEME.headerBg }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white px-3.5 py-2 rounded-lg hover:opacity-95"
              >
                {copiedKey === 'indesign' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Tab-Delimited Table
                  </>
                )}
              </button>
            </div>

            <pre className="bg-slate-900 text-emerald-200 text-xs p-4 rounded-lg overflow-x-auto font-mono leading-relaxed">
              {inDesignExportText}
            </pre>
          </div>
        )}
      </main>
    </div>
  );
}
