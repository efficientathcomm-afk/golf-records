import React, { useState, useMemo, useEffect } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc
} from 'firebase/firestore';
import {
  Flag,
  Search,
  Cloud,
  CloudOff,
  RefreshCw,
  Home,
  Database,
  Upload,
  ClipboardList,
  Layers,
  Trophy,
  CheckCircle2,
  X,
  Users,
  BookOpen,
  ArrowRight,
  ExternalLink,
  Plus,
  Trash2,
  MapPin,
  Calendar,
  Copy,
  Check,
  Award,
  TrendingDown,
  FileText
} from 'lucide-react';

// ============================================================================
// 0. FIREBASE FIRESTORE INITIALIZATION (SAFE TRY/CATCH + TIMEOUT GUARD)
// ============================================================================
const firebaseConfig = {
  apiKey: 'AIzaSyBl6JDq-G70zBHYkfvu1kR5ZkatZxwH6-c',
  authDomain: 'golf-records.firebaseapp.com',
  projectId: 'golf-records',
  storageBucket: 'golf-records.firebasestorage.app',
  messagingSenderId: '793836298586',
  appId: '1:793836298586:web:11a2cfdfcc3c54762a1363',
  measurementId: 'G-LJ8YTJ2X1C'
};

const GOLF_COLLECTIONS = {
  roster: 'golf_roster',
  courses: 'golf_courses',
  tournaments: 'golf_tournaments',
  rounds: 'golf_rounds'
};

let db = null;
let auth = null;
let firebaseInitError = '';

try {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
} catch (err) {
  firebaseInitError = err?.message || 'Failed to initialize Firebase app.';
}

const ensureSignedIn = async () => {
  if (!auth) throw new Error('Firebase Auth instance was not initialized.');
  if (auth.currentUser) return auth.currentUser;
  const cred = await withTimeout(signInAnonymously(auth), 7000);
  return cred.user;
};

const withTimeout = (promise, ms = 7000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Firestore request timed out after ${ms}ms.`));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });

const formatCloudError = (err) => {
  if (!err) return 'Unknown Firestore error.';
  const code = err.code ? `[${err.code}] ` : '';
  return `${code}${err.message || String(err)}`;
};

// ============================================================================
// 1. INITIAL SEED DATA & CONSTANTS (Strictly Partitioned by gender: 'M' | 'W')
// ============================================================================
const INITIAL_SEASONS = [
  { seasonId: '2026-27', label: '2026-27' },
  { seasonId: '2025-26', label: '2025-26' },
  { seasonId: '2024-25', label: '2024-25' }
];

const INITIAL_COURSES = [
  {
    id: 'crs-hanover',
    name: 'Hanover Country Club',
    city: 'Abbottstown, PA',
    menPar: 71,
    menYardage: 6580,
    womenPar: 72,
    womenYardage: 5810
  },
  {
    id: 'crs-links',
    name: 'The Links at Gettysburg',
    city: 'Gettysburg, PA',
    menPar: 72,
    menYardage: 6815,
    womenPar: 72,
    womenYardage: 5890
  },
  {
    id: 'crs-waynesboro',
    name: 'Waynesboro Country Club',
    city: 'Waynesboro, PA',
    menPar: 72,
    menYardage: 6690,
    womenPar: 72,
    womenYardage: 5840
  }
];

const INITIAL_ROSTER = [
  {
    id: 'plr-m1',
    gender: 'M',
    name: 'Daniel Casanta',
    firstName: 'Daniel',
    lastName: 'Casanta',
    classYear: 'Sr.',
    hometown: 'Southbury, Conn.',
    highSchool: 'Pomperaug',
    major: 'Business, Organizations & Management',
    pronunciation: 'kuh-SAN-tuh',
    seasons: ['2025-26', '2026-27'],
    aliases: ['D. Casanta', 'Casanta, Daniel'],
    active: true
  },
  {
    id: 'plr-m2',
    gender: 'M',
    name: 'Patrick Kilcoyne',
    firstName: 'Patrick',
    lastName: 'Kilcoyne',
    classYear: 'Jr.',
    hometown: 'Belmont, Mass.',
    highSchool: 'Belmont Hill',
    major: 'Economics',
    pronunciation: 'kill-COYN',
    seasons: ['2025-26', '2026-27'],
    aliases: ['P. Kilcoyne', 'Kilcoyne, Patrick'],
    active: true
  },
  {
    id: 'plr-m3',
    gender: 'M',
    name: 'Christian Deussing',
    firstName: 'Christian',
    lastName: 'Deussing',
    classYear: 'So.',
    hometown: 'Doylestown, Pa.',
    highSchool: 'Central Bucks West',
    major: 'Mathematical Economics',
    pronunciation: 'DOY-sing',
    seasons: ['2026-27'],
    aliases: ['C. Deussing', 'Deussing, Christian'],
    active: true
  },
  {
    id: 'plr-w1',
    gender: 'W',
    name: 'Ava Nicoletti',
    firstName: 'Ava',
    lastName: 'Nicoletti',
    classYear: 'Sr.',
    hometown: 'Haddonfield, N.J.',
    highSchool: 'Haddonfield Memorial',
    major: 'Health Sciences',
    pronunciation: 'nick-oh-LET-ee',
    seasons: ['2025-26', '2026-27'],
    aliases: ['A. Nicoletti', 'Nicoletti, Ava'],
    active: true
  },
  {
    id: 'plr-w2',
    gender: 'W',
    name: 'Chloe Dunham',
    firstName: 'Chloe',
    lastName: 'Dunham',
    classYear: 'Jr.',
    hometown: 'Basking Ridge, N.J.',
    highSchool: 'Ridge',
    major: 'Psychology',
    pronunciation: 'DUN-um',
    seasons: ['2025-26', '2026-27'],
    aliases: ['C. Dunham', 'Dunham, Chloe'],
    active: true
  },
  {
    id: 'plr-w3',
    gender: 'W',
    name: 'Ella Babcock',
    firstName: 'Ella',
    lastName: 'Babcock',
    classYear: 'So.',
    hometown: 'Westfield, N.J.',
    highSchool: 'Westfield',
    major: 'Political Science',
    pronunciation: 'BAB-cock',
    seasons: ['2026-27'],
    aliases: ['E. Babcock', 'Babcock, Ella'],
    active: true
  }
];

const INITIAL_TOURNAMENTS = [
  {
    id: 'trn-m-fall1',
    gender: 'M',
    season: '2026-27',
    term: 'FALL',
    name: 'Gettysburg Fall Invitational',
    startDate: '2026-09-12',
    endDate: '2026-09-13',
    courseId: 'crs-hanover',
    format: 'stroke',
    teamPlace: '2nd',
    totalTeams: 14
  },
  {
    id: 'trn-w-fall1',
    gender: 'W',
    season: '2026-27',
    term: 'FALL',
    name: 'Gettysburg Women’s Fall Classic',
    startDate: '2026-09-19',
    endDate: '2026-09-20',
    courseId: 'crs-links',
    format: 'stroke',
    teamPlace: '1st',
    totalTeams: 10
  }
];

const INITIAL_ROUNDS = [
  // Sample Men's Rounds so live metrics render immediately
  { id: 'rd-m1', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m1', roundNum: 1, strokes: 70, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m2', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m2', roundNum: 1, strokes: 72, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m3', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m3', roundNum: 1, strokes: 74, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m4', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m1', roundNum: 2, strokes: 71, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m5', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m2', roundNum: 2, strokes: 73, par: 71, role: 'team', counted: true, status: 'OK' },
  // Sample Women's Rounds
  { id: 'rd-w1', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w1', roundNum: 1, strokes: 73, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w2', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w2', roundNum: 1, strokes: 75, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w3', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w3', roundNum: 1, strokes: 76, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w4', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w1', roundNum: 2, strokes: 72, par: 72, role: 'team', counted: true, status: 'OK' }
];

// ============================================================================
// 2. UTILITY HELPERS
// ============================================================================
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

// ============================================================================
// 3. MAIN APPLICATION SHELL
// ============================================================================
export default function App() {
  // --- PARTITION & NAVIGATION STATE ---
  const [gender, setGender] = useState('M'); // 'M' | 'W'
  const [activePillar, setActivePillar] = useState('home'); // 'home' | 'master' | 'ingest' | 'boxscores' | 'stats' | 'records'
  const [masterSection, setMasterSection] = useState('roster'); // 'roster' | 'courses' | 'schedule'
  const [selectedSeason, setSelectedSeason] = useState('2026-27');
  const [termFilter, setTermFilter] = useState('ALL'); // 'ALL' | 'FALL' | 'SPRING'

  // --- CLOUD SYNC & UI FEEDBACK STATE (Never falsely 'synced' before verified read) ---
  const [cloudStatus, setCloudStatus] = useState(db ? 'syncing' : 'error'); // 'synced' | 'syncing' | 'error' | 'offline'
  const [cloudDetail, setCloudDetail] = useState(
    db
      ? 'Connecting to Firestore project golf-records...'
      : firebaseInitError || 'Firebase Firestore unavailable.'
  );
  const [loading, setLoading] = useState(Boolean(db));
  const [statusBanner, setStatusBanner] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [inspectedAthlete, setInspectedAthlete] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // --- CORE DATA STORES ---
  const [seasons] = useState(INITIAL_SEASONS);
  const [roster, setRoster] = useState(INITIAL_ROSTER);
  const [courses, setCourses] = useState(INITIAL_COURSES);
  const [tournaments, setTournaments] = useState(INITIAL_TOURNAMENTS);
  const [rounds, setRounds] = useState(INITIAL_ROUNDS);

  // --- REAL FIRESTORE SYNC HANDLER (On mount & manual refresh) ---
  const syncFromFirestore = async (isManual = false) => {
    if (!db) {
      setLoading(false);
      setCloudStatus('error');
      const msg = firebaseInitError || 'Firestore database instance was not initialized.';
      setCloudDetail(msg);
      if (isManual) setStatusBanner(`Cloud Sync Error: ${msg}`);
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setLoading(false);
      setCloudStatus('offline');
      setCloudDetail('Browser reports offline mode. Showing local/seed data.');
      if (isManual) setStatusBanner('Offline: Unable to reach Firestore.');
      return;
    }

    setLoading(true);
    setCloudStatus('syncing');
    setCloudDetail('Authenticating and reading golf_roster, golf_courses, golf_tournaments, and golf_rounds...');

    try {
      await ensureSignedIn();

      const [rosterSnap, coursesSnap, tournamentsSnap, roundsSnap] = await withTimeout(
        Promise.all([
          getDocs(collection(db, GOLF_COLLECTIONS.roster)),
          getDocs(collection(db, GOLF_COLLECTIONS.courses)),
          getDocs(collection(db, GOLF_COLLECTIONS.tournaments)),
          getDocs(collection(db, GOLF_COLLECTIONS.rounds))
        ]),
        8000
      );

      const cloudRoster = rosterSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cloudCourses = coursesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cloudTournaments = tournamentsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cloudRounds = roundsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      // Use Firestore records when present; keep seed data when a collection is currently empty
      if (cloudRoster.length > 0) setRoster(cloudRoster);
      if (cloudCourses.length > 0) setCourses(cloudCourses);
      if (cloudTournaments.length > 0) setTournaments(cloudTournaments);
      if (cloudRounds.length > 0) setRounds(cloudRounds);

      const totalCloudDocs =
        cloudRoster.length + cloudCourses.length + cloudTournaments.length + cloudRounds.length;

      setCloudStatus('synced');
      setCloudDetail(
        totalCloudDocs > 0
          ? `Confirmed Firestore read (${totalCloudDocs} total docs across 4 collections).`
          : 'Confirmed Firestore connection (collections empty; using local seed data until written).'
      );

      if (isManual) {
        setStatusBanner(
          `Confirmed Firestore sync (${cloudRoster.length} roster, ${cloudRounds.length} rounds in cloud).`
        );
      }
    } catch (err) {
      const detail = formatCloudError(err);
      const isOfflineErr =
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        /offline|network|failed to fetch|unavailable/i.test(detail);

      setCloudStatus(isOfflineErr ? 'offline' : 'error');
      setCloudDetail(detail);
      if (isManual) {
        setStatusBanner(`Cloud sync failed: ${detail}`);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    syncFromFirestore(false);
  }, []);

  // Helper to persist a document to Firestore safely without blocking local UI
  const persistDocToFirestore = async (collectionName, docId, payload, entityLabel) => {
    if (!db) {
      setCloudStatus('error');
      setCloudDetail(`Saved locally only; Firestore unavailable (${firebaseInitError || 'no db'}).`);
      setStatusBanner(`${entityLabel} saved locally (Firestore not initialized).`);
      return;
    }

    try {
      await ensureSignedIn();
      await withTimeout(setDoc(doc(db, collectionName, docId), payload), 7000);
      setCloudStatus('synced');
      setCloudDetail(`Confirmed write to ${collectionName}/${docId} in project golf-records.`);
      setStatusBanner(`${entityLabel} saved to local state and Firestore (${collectionName}).`);
    } catch (err) {
      const detail = formatCloudError(err);
      setCloudStatus('error');
      setCloudDetail(`Write to ${collectionName}/${docId} failed: ${detail}`);
      setStatusBanner(`${entityLabel} saved locally, but Firestore write failed: ${detail}`);
    }
  };

  // --- STRICT GENDER-PARTITIONED DERIVATIONS ---
  const genderRoster = useMemo(() => {
    return roster
      .filter((p) => p.gender === gender)
      .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
  }, [roster, gender]);

  const seasonRoster = useMemo(() => {
    if (selectedSeason === 'ALL') return genderRoster;
    return genderRoster.filter((p) => !p.seasons || p.seasons.includes(selectedSeason));
  }, [genderRoster, selectedSeason]);

  const seasonComps = useMemo(() => {
    return tournaments
      .filter((t) => t.gender === gender)
      .filter((t) => (selectedSeason === 'ALL' ? true : t.season === selectedSeason))
      .filter((t) => (termFilter === 'ALL' ? true : t.term === termFilter))
      .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
  }, [tournaments, gender, selectedSeason, termFilter]);

  const seasonRounds = useMemo(() => {
    return rounds.filter((r) => {
      if (r.gender !== gender) return false;
      if (selectedSeason !== 'ALL' && r.season !== selectedSeason) return false;
      if (termFilter !== 'ALL' && r.term !== termFilter) return false;
      return r.status === 'OK' && typeof r.strokes === 'number';
    });
  }, [rounds, gender, selectedSeason, termFilter]);

  const allGenderRounds = useMemo(() => {
    return rounds.filter(
      (r) => r.gender === gender && r.status === 'OK' && typeof r.strokes === 'number'
    );
  }, [rounds, gender]);

  const globalSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return genderRoster
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.aliases || []).some((al) => al.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [genderRoster, globalSearch]);

  const golfStats = useMemo(() => {
    const validCount = seasonRounds.length;
    const scoringAvg =
      validCount > 0
        ? (seasonRounds.reduce((sum, r) => sum + r.strokes, 0) / validCount).toFixed(2)
        : '—';

    const lowRound =
      validCount > 0
        ? seasonRounds.reduce((best, r) => (r.strokes < best.strokes ? r : best), seasonRounds[0])
        : null;

    const teamRoundTotals = {};
    seasonRounds.forEach((r) => {
      if (r.role === 'team' && r.counted) {
        const key = `${r.tournamentId}__R${r.roundNum}`;
        teamRoundTotals[key] = (teamRoundTotals[key] || 0) + r.strokes;
      }
    });
    const teamScores = Object.values(teamRoundTotals);
    const lowTeamRound = teamScores.length > 0 ? Math.min(...teamScores) : null;
    const parOrBetterCount = seasonRounds.filter((r) => r.strokes <= r.par).length;

    return {
      roundsCount: validCount,
      scoringAvg,
      lowRound,
      lowTeamRound,
      parOrBetterCount
    };
  }, [seasonRounds]);

  // --- CRUD HANDLERS (Local state + Firestore persistence) ---
  const handleAddPlayer = async (playerObj) => {
    const first = playerObj.firstName.trim();
    const last = playerObj.lastName.trim();
    if (!first || !last) return;
    const newEntry = {
      id: `plr-${gender.toLowerCase()}-${Date.now()}`,
      gender,
      name: `${first} ${last}`,
      firstName: first,
      lastName: last,
      classYear: playerObj.classYear || 'Fr.',
      hometown: playerObj.hometown?.trim() || '',
      highSchool: playerObj.highSchool?.trim() || '',
      major: playerObj.major?.trim() || '',
      pronunciation: playerObj.pronunciation?.trim() || '',
      seasons: [selectedSeason === 'ALL' ? '2026-27' : selectedSeason],
      aliases: [`${first[0]}. ${last}`, `${last}, ${first}`],
      active: true
    };
    setRoster((prev) => [...prev, newEntry]);
    await persistDocToFirestore(
      GOLF_COLLECTIONS.roster,
      newEntry.id,
      newEntry,
      `Added ${newEntry.name}`
    );
  };

  const handleDeletePlayer = async (id) => {
    setRoster((prev) => prev.filter((p) => p.id !== id));
    setConfirmDeleteId(null);

    if (!db) {
      setStatusBanner('Student-athlete removed locally (Firestore not initialized).');
      return;
    }

    try {
      await ensureSignedIn();
      await withTimeout(deleteDoc(doc(db, GOLF_COLLECTIONS.roster, id)), 7000);
      setCloudStatus('synced');
      setCloudDetail(`Deleted ${id} from ${GOLF_COLLECTIONS.roster}.`);
      setStatusBanner('Student-athlete removed from roster and Firestore.');
    } catch (err) {
      const detail = formatCloudError(err);
      setCloudStatus('error');
      setCloudDetail(`Delete failed for ${id}: ${detail}`);
      setStatusBanner(`Removed locally, but Firestore delete failed: ${detail}`);
    }
  };

  const handleAddCourse = async (courseObj) => {
    if (!courseObj.name.trim()) return;
    const newEntry = {
      id: `crs-${Date.now()}`,
      name: courseObj.name.trim(),
      city: courseObj.city.trim(),
      menPar: Number(courseObj.menPar) || 72,
      menYardage: Number(courseObj.menYardage) || 0,
      womenPar: Number(courseObj.womenPar) || 72,
      womenYardage: Number(courseObj.womenYardage) || 0
    };
    setCourses((prev) => [...prev, newEntry]);
    await persistDocToFirestore(
      GOLF_COLLECTIONS.courses,
      newEntry.id,
      newEntry,
      `Saved course ${newEntry.name}`
    );
  };

  const handleAddTournament = async (trnObj) => {
    if (!trnObj.name.trim()) return;
    const newTrn = {
      id: `trn-${gender.toLowerCase()}-${Date.now()}`,
      gender,
      season: trnObj.season || '2026-27',
      term: trnObj.term || 'FALL',
      name: trnObj.name.trim(),
      startDate: trnObj.startDate || '2026-09-15',
      endDate: trnObj.endDate || trnObj.startDate || '2026-09-15',
      courseId: trnObj.courseId || courses[0]?.id || '',
      format: 'stroke',
      teamPlace: trnObj.teamPlace || '',
      totalTeams: Number(trnObj.totalTeams) || 0
    };
    setTournaments((prev) => [...prev, newTrn]);
    await persistDocToFirestore(
      GOLF_COLLECTIONS.tournaments,
      newTrn.id,
      newTrn,
      `Added ${newTrn.name}`
    );
  };

  const handleAddSingleRound = async (roundObj) => {
    const trn = tournaments.find((t) => t.id === roundObj.tournamentId);
    const crs = courses.find((c) => c.id === trn?.courseId);
    const defaultPar = crs ? (gender === 'M' ? crs.menPar : crs.womenPar) : 72;

    const entry = {
      id: `rd-${gender.toLowerCase()}-${Date.now()}`,
      gender,
      season: trn?.season || (selectedSeason === 'ALL' ? '2026-27' : selectedSeason),
      term: trn?.term || 'FALL',
      tournamentId: roundObj.tournamentId,
      playerId: roundObj.playerId,
      roundNum: Number(roundObj.roundNum) || 1,
      strokes: Number(roundObj.strokes),
      par: Number(roundObj.par) || defaultPar,
      role: roundObj.role || 'team',
      counted: roundObj.role !== 'ind' ? Boolean(roundObj.counted) : false,
      status: 'OK'
    };
    setRounds((prev) => [...prev, entry]);
    await persistDocToFirestore(
      GOLF_COLLECTIONS.rounds,
      entry.id,
      entry,
      `Logged Round ${entry.roundNum} (${entry.strokes})`
    );
  };

  const cloudBadgeLabel =
    cloudStatus === 'synced'
      ? `Cloud Synced (${genderRoster.length} / ${allGenderRounds.length})`
      : cloudStatus === 'syncing'
      ? 'Syncing Firestore...'
      : cloudStatus === 'offline'
      ? 'Offline Mode'
      : 'Cloud Error';

  const cloudBadgeSubtext =
    cloudStatus === 'synced'
      ? 'golf-records verified'
      : cloudStatus === 'syncing'
      ? 'Testing connection'
      : cloudStatus === 'offline'
      ? 'Local fallback active'
      : 'Check rules / network';

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col font-sans">
      {/* =================================================================== */}
      {/* TOP GLOBAL HEADER (DEEP AUGUSTA GREEN + TOURNAMENT GOLD)            */}
      {/* =================================================================== */}
      <header
        style={{ backgroundColor: '#0B2E1E' }}
        className="text-white border-b border-emerald-900 sticky top-0 z-30 shadow-md"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[4rem] py-2 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Title & Return to Landing */}
          <div
            onClick={() => setActivePillar('home')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-amber-500 flex items-center justify-center shadow-lg shadow-emerald-950/50">
              <Flag className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight leading-tight group-hover:text-amber-300 transition flex items-center gap-2">
                <span>Gettysburg Golf Command Center</span>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-400 text-emerald-950">
                  {gender === 'M' ? "Men's" : "Women's"}
                </span>
              </h1>
              <p className="text-[11px] text-emerald-200/80 hidden sm:block">
                Program History and Records &bull; Tournament &amp; Round SID Analytics
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* STRICT MEN'S / WOMEN'S PROGRAM SWITCHER */}
            <div className="bg-emerald-900/90 p-0.5 rounded-lg border border-emerald-700/80 flex items-center">
              <button
                type="button"
                onClick={() => {
                  setGender('M');
                  setGlobalSearch('');
                  setInspectedAthlete(null);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                  gender === 'M'
                    ? 'bg-amber-400 text-emerald-950 shadow-sm'
                    : 'text-emerald-200 hover:text-white'
                }`}
              >
                Men&apos;s Golf
              </button>
              <button
                type="button"
                onClick={() => {
                  setGender('W');
                  setGlobalSearch('');
                  setInspectedAthlete(null);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                  gender === 'W'
                    ? 'bg-amber-400 text-emerald-950 shadow-sm'
                    : 'text-emerald-200 hover:text-white'
                }`}
              >
                Women&apos;s Golf
              </button>
            </div>

            {/* Global Golfer Quick Search */}
            <div className="relative hidden md:block w-52">
              <span className="pointer-events-none absolute left-2.5 top-2 text-emerald-300/70">
                <Search className="h-3.5 w-3.5" />
              </span>
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={`Search ${gender === 'M' ? "men's" : "women's"} golfer...`}
                className="w-full rounded-lg border border-emerald-800 bg-emerald-900/70 py-1.5 pl-8 pr-3 text-xs text-white placeholder-emerald-300/70 focus:border-amber-400 focus:bg-emerald-900 focus:outline-none"
              />
              {globalSearchResults.length > 0 && (
                <div className="absolute right-0 z-40 mt-1 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl">
                  {globalSearchResults.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setInspectedAthlete(a);
                        setGlobalSearch('');
                      }}
                      className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-none hover:bg-emerald-50"
                    >
                      <div>
                        <div className="font-bold text-emerald-950">{a.name}</div>
                        {a.pronunciation && (
                          <div className="text-[10px] italic text-slate-500">
                            ({a.pronunciation})
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {a.classYear || ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cloud Sync Status Button (Only 'synced' after confirmed Firestore read/write) */}
            <button
              type="button"
              onClick={() => syncFromFirestore(true)}
              disabled={loading}
              title={cloudDetail}
              className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left border cursor-pointer transition ${
                cloudStatus === 'synced'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                  : cloudStatus === 'syncing'
                  ? 'bg-amber-500/15 text-amber-200 border-amber-500/30'
                  : cloudStatus === 'offline'
                  ? 'bg-slate-700/60 text-slate-200 border-slate-500/40 hover:bg-slate-700'
                  : 'bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25'
              }`}
            >
              {cloudStatus === 'synced' ? (
                <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : cloudStatus === 'syncing' ? (
                <RefreshCw className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
              ) : (
                <CloudOff className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span className="leading-tight">
                <span className="block text-xs font-bold">{cloudBadgeLabel}</span>
                <span className="block text-[10px] opacity-80 max-w-[170px] truncate">
                  {cloudBadgeSubtext}
                </span>
              </span>
            </button>

            {/* Return to Landing Button */}
            {activePillar !== 'home' && (
              <button
                type="button"
                onClick={() => setActivePillar('home')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 transition cursor-pointer"
              >
                <Home className="w-4 h-4 text-amber-400" />
                <span>Command Hub</span>
              </button>
            )}
          </div>
        </div>

        {/* PILLAR NAVIGATION SUB-BAR */}
        {activePillar !== 'home' && (
          <div className="bg-black/30 border-t border-emerald-900/80 overflow-x-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 py-1.5 text-xs font-semibold whitespace-nowrap">
              {[
                {
                  id: 'master',
                  label: '1. Master Data',
                  icon: Database,
                  activeClass: 'bg-cyan-600 text-white shadow-sm'
                },
                {
                  id: 'ingest',
                  label: '2. Tournament Ingestion',
                  icon: Upload,
                  activeClass: 'bg-amber-500 text-slate-950 shadow-sm'
                },
                {
                  id: 'boxscores',
                  label: '3. Event Scorecards',
                  icon: ClipboardList,
                  activeClass: 'bg-indigo-600 text-white shadow-sm'
                },
                {
                  id: 'stats',
                  label: '4. Season & Career',
                  icon: Layers,
                  activeClass: 'bg-emerald-600 text-white shadow-sm'
                },
                {
                  id: 'records',
                  label: '5. Record Book',
                  icon: Trophy,
                  activeClass: 'bg-rose-600 text-white shadow-sm'
                }
              ].map((nav) => {
                const active = activePillar === nav.id;
                const IconComponent = nav.icon;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => setActivePillar(nav.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      active
                        ? nav.activeClass
                        : 'text-emerald-200/80 hover:text-white hover:bg-emerald-900/70'
                    }`}
                  >
                    <IconComponent className="w-3.5 h-3.5" />
                    <span>{nav.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* STATUS BANNER */}
      {statusBanner && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between text-xs font-medium text-amber-950">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-amber-700" />
              {statusBanner}
            </span>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
              className="text-amber-800 hover:text-amber-950 p-0.5 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ATHLETE QUICK INSPECT MODAL */}
      {inspectedAthlete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-emerald-950">
                    {inspectedAthlete.name}
                  </h3>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                    {inspectedAthlete.gender === 'M' ? "Men's Golf" : "Women's Golf"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {inspectedAthlete.classYear || 'Class N/A'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedAthlete(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="text-xs space-y-1.5 text-slate-700">
              <div>
                <strong>Pronunciation:</strong> {inspectedAthlete.pronunciation || '—'}
              </div>
              <div>
                <strong>Hometown:</strong> {inspectedAthlete.hometown || '—'}
              </div>
              <div>
                <strong>High School:</strong> {inspectedAthlete.highSchool || '—'}
              </div>
              <div>
                <strong>Major:</strong> {inspectedAthlete.major || '—'}
              </div>
              <div>
                <strong>Seasons:</strong>{' '}
                {(inspectedAthlete.seasons || []).join(', ') || '—'}
              </div>
              <div>
                <strong>Scoreboard Aliases:</strong>{' '}
                {(inspectedAthlete.aliases || []).join(', ') || '—'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MAIN WORKSPACE                                                      */}
      {/* =================================================================== */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1">
        {activePillar === 'home' ? (
          <FivePillarLandingPage
            gender={gender}
            seasons={seasons}
            selectedSeason={selectedSeason}
            setSelectedSeason={setSelectedSeason}
            termFilter={termFilter}
            setTermFilter={setTermFilter}
            seasonRoster={seasonRoster}
            seasonComps={seasonComps}
            seasonRounds={seasonRounds}
            golfStats={golfStats}
            onOpenPillar={(pillarId, subSection) => {
              if (subSection) setMasterSection(subSection);
              setActivePillar(pillarId);
            }}
          />
        ) : activePillar === 'master' ? (
          <MasterDataSection
            gender={gender}
            seasons={seasons}
            selectedSeason={selectedSeason}
            setSelectedSeason={setSelectedSeason}
            masterSection={masterSection}
            setMasterSection={setMasterSection}
            genderRoster={genderRoster}
            courses={courses}
            seasonComps={seasonComps}
            confirmDeleteId={confirmDeleteId}
            setConfirmDeleteId={setConfirmDeleteId}
            onAddPlayer={handleAddPlayer}
            onDeletePlayer={handleDeletePlayer}
            onAddCourse={handleAddCourse}
            onAddTournament={handleAddTournament}
          />
        ) : activePillar === 'ingest' ? (
          <TournamentIngestionSection
            gender={gender}
            selectedSeason={selectedSeason}
            seasonComps={seasonComps}
            genderRoster={genderRoster}
            courses={courses}
            onAddSingleRound={handleAddSingleRound}
            onGoToSchedule={() => {
              setMasterSection('schedule');
              setActivePillar('master');
            }}
          />
        ) : activePillar === 'boxscores' ? (
          <EventScorecardsSection
            gender={gender}
            seasonComps={seasonComps}
            seasonRounds={seasonRounds}
            genderRoster={genderRoster}
            courses={courses}
          />
        ) : activePillar === 'stats' ? (
          <SeasonCareerCompilerSection
            gender={gender}
            selectedSeason={selectedSeason}
            termFilter={termFilter}
            genderRoster={genderRoster}
            seasonRounds={seasonRounds}
            allGenderRounds={allGenderRounds}
            onNotify={setStatusBanner}
          />
        ) : (
          <RecordBookSection
            gender={gender}
            genderRoster={genderRoster}
            tournaments={tournaments}
            allGenderRounds={allGenderRounds}
          />
        )}
      </main>

      {/* LANDING PAGE FOOTER WITH COMMAND HUBS LINK */}
      {activePillar === 'home' && (
        <footer className="border-t border-slate-200 bg-white mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>Gettysburg College Golf Command Center &bull; mgolf-wgolf-records</span>
            <a
              href="https://www.bulletscheduling.online"
              className="inline-flex items-center gap-1.5 font-bold text-emerald-900 hover:text-emerald-700 transition"
            >
              <span>All Sport Command Hubs (bulletscheduling.online)</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </footer>
      )}
    </div>
  );
}

// ============================================================================
// 4. FIVE-PILLAR COMMAND HUB LANDING PAGE (MATCHING WRESTLING ARCHITECTURE)
// ============================================================================
function FivePillarLandingPage({
  gender,
  seasons,
  selectedSeason,
  setSelectedSeason,
  termFilter,
  setTermFilter,
  seasonRoster,
  seasonComps,
  seasonRounds,
  golfStats,
  onOpenPillar
}) {
  const programLabel = gender === 'M' ? "Men's Golf" : "Women's Golf";

  const pillars = [
    {
      id: 'master',
      step: 'PILLAR 1',
      title: 'Master Data & Schedule',
      subtitle: '8-Field Roster, Course Par/Yardage Registry & Tournaments',
      description:
        'Manage Name, Class, Hometown, High School, Major, and Pronunciation, plus shared Course Tee-Set Par/Yardage profiles and seasonal schedules.',
      icon: Database,
      metric: `${seasonRoster.length} Golfers • ${seasonComps.length} Events`,
      actionLabel: 'Open Master Data'
    },
    {
      id: 'ingest',
      step: 'PILLAR 2',
      title: 'Tournament & Round Ingestion',
      subtitle: 'SIDEARM / Golfstat / Clippd Scoreboard & Count 4-of-5 Parser',
      description:
        'Import multi-round tournament scoreboards, tag Team Lineup (Count 4-of-5) vs. Individual rounds, and record par-relative scoring.',
      icon: Upload,
      metric: `${seasonRounds.length} Rounds Ingested`,
      actionLabel: 'Open Tournament Ingestion'
    },
    {
      id: 'boxscores',
      step: 'PILLAR 3',
      title: 'Event Scorecards & Recaps',
      subtitle: 'Round-by-Round Leaderboards & Sidearm Box Scores',
      description:
        'Review individual and team round-by-round tournament scorecards, dropped 5th-player scores, and recap callouts for gettysburgsports.com.',
      icon: ClipboardList,
      metric: `${seasonComps.length} Tournaments Logged`,
      actionLabel: 'Open Event Scorecards'
    },
    {
      id: 'stats',
      step: 'PILLAR 4',
      title: 'Season & Career Compiler',
      subtitle: 'Scoring Averages, Par-or-Better Rounds & InDesign Export',
      description:
        'Compile one-step season and career statistical tables with par-or-better counts, low rounds, and tab-delimited Adobe InDesign exports.',
      icon: Layers,
      metric: `${golfStats.parOrBetterCount} Par-or-Better Rds`,
      actionLabel: 'Open Season & Career Stats'
    },
    {
      id: 'records',
      step: 'PILLAR 5',
      title: 'Record Book & Round History',
      subtitle: 'All-Time Low 18/36/54-Hole Leaderboards & Team Lows',
      description:
        `Explore all-time ${programLabel} individual low rounds, team round records, and career scoring average leaderboards.`,
      icon: BookOpen,
      metric: '18-Hole • Team Lows • Career Avg',
      actionLabel: 'Open Record Book'
    }
  ];

  return (
    <div className="space-y-6">
      {/* SEASON SNAPSHOT BAR */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 sm:gap-6">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active {programLabel} Season
            </div>
            <div className="mt-1 flex items-center gap-2">
              <select
                aria-label="Select Season"
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-sm font-extrabold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-emerald-800"
              >
                {seasons.map((s) => (
                  <option key={s.seasonId} value={s.seasonId}>
                    {s.label} Season
                  </option>
                ))}
                <option value="ALL">All Seasons</option>
              </select>

              {/* Fall / Spring Split Pills */}
              <div className="flex rounded-md border border-slate-300 overflow-hidden text-xs font-bold">
                {['ALL', 'FALL', 'SPRING'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTermFilter(t)}
                    className={`px-2.5 py-1.5 transition cursor-pointer ${
                      termFilter === t
                        ? 'bg-emerald-900 text-white'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-9 w-px bg-slate-200 hidden sm:block" />

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Scoring Avg
            </div>
            <div className="text-xl font-black text-emerald-900">
              {golfStats.scoringAvg}{' '}
              <span className="text-xs font-semibold text-slate-500">
                ({golfStats.roundsCount} rds)
              </span>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Low 18-Hole Round
            </div>
            <div className="text-xl font-black text-slate-900">
              {golfStats.lowRound ? (
                <>
                  {golfStats.lowRound.strokes}{' '}
                  <span className="text-xs font-bold text-emerald-700">
                    ({formatToPar(golfStats.lowRound.strokes - golfStats.lowRound.par)})
                  </span>
                </>
              ) : (
                '—'
              )}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Low Team 18
            </div>
            <div className="text-xl font-black text-slate-900">
              {golfStats.lowTeamRound ?? '—'}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Roster
            </div>
            <div className="text-xl font-black text-slate-900">
              {seasonRoster.length}{' '}
              <span className="text-xs font-semibold text-slate-500">
                ({seasonComps.length} events)
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onOpenPillar('master', 'roster')}
            className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold px-3.5 py-2 rounded-md transition cursor-pointer"
          >
            <Users className="h-3.5 w-3.5" />
            Manage Roster
          </button>
          <button
            type="button"
            onClick={() => onOpenPillar('ingest')}
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-md transition cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Ingest Rounds
          </button>
        </div>
      </div>

      {/* 5-PILLAR CARD GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {pillars.map((p) => {
          const IconComponent = p.icon;
          return (
            <div
              key={p.id}
              onClick={() => onOpenPillar(p.id)}
              className="bg-white rounded-xl border border-slate-200 hover:border-emerald-800 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col justify-between overflow-hidden group"
            >
              <div>
                <div
                  style={{ backgroundColor: '#0B2E1E' }}
                  className="text-white px-5 py-3.5 border-b-2 border-amber-500 flex items-center justify-between"
                >
                  <span className="text-[11px] font-extrabold tracking-wider text-amber-300">
                    {p.step}
                  </span>
                  <span className="text-[10px] font-bold uppercase text-emerald-200/80">
                    {programLabel}
                  </span>
                </div>

                <div className="p-5 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-center shrink-0">
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900 group-hover:text-emerald-900 transition">
                        {p.title}
                      </h2>
                      <p className="text-xs font-semibold text-slate-500">{p.subtitle}</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed pt-1">{p.description}</p>
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">{p.metric}</span>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-900 group-hover:translate-x-0.5 transition">
                  {p.actionLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 5. PILLAR 1: MASTER DATA (ROSTER, COURSES & TOURNAMENT SCHEDULE)
// ============================================================================
function MasterDataSection({
  gender,
  seasons,
  selectedSeason,
  masterSection,
  setMasterSection,
  genderRoster,
  courses,
  seasonComps,
  confirmDeleteId,
  setConfirmDeleteId,
  onAddPlayer,
  onDeletePlayer,
  onAddCourse,
  onAddTournament
}) {
  const [playerForm, setPlayerForm] = useState({
    firstName: '',
    lastName: '',
    classYear: 'Fr.',
    hometown: '',
    highSchool: '',
    major: '',
    pronunciation: ''
  });

  const [courseForm, setCourseForm] = useState({
    name: '',
    city: '',
    menPar: 72,
    menYardage: '',
    womenPar: 72,
    womenYardage: ''
  });

  const [trnForm, setTrnForm] = useState({
    name: '',
    season: selectedSeason === 'ALL' ? '2026-27' : selectedSeason,
    term: 'FALL',
    startDate: '',
    courseId: courses[0]?.id || '',
    teamPlace: '',
    totalTeams: ''
  });

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
        {[
          { id: 'roster', label: `${gender === 'M' ? "Men's" : "Women's"} Canonical Roster (${genderRoster.length})`, icon: Users },
          { id: 'courses', label: `Course & Tee Registry (${courses.length})`, icon: MapPin },
          { id: 'schedule', label: `Tournament Schedule (${seasonComps.length})`, icon: Calendar }
        ].map((tab) => {
          const IconComponent = tab.icon;
          const active = masterSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMasterSection(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                active
                  ? 'bg-emerald-950 text-amber-300 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <IconComponent className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-VIEW A: CANONICAL ROSTER */}
      {masterSection === 'roster' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {gender === 'M' ? "Men's Golf" : "Women's Golf"} Canonical Roster
            </h2>
            <p className="text-xs text-slate-500">
              Strictly partitioned by program. Sorted alphabetically by last name.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAddPlayer(playerForm);
              setPlayerForm({
                firstName: '',
                lastName: '',
                classYear: 'Fr.',
                hometown: '',
                highSchool: '',
                major: '',
                pronunciation: ''
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-8 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200"
          >
            <input
              type="text"
              required
              placeholder="First Name *"
              value={playerForm.firstName}
              onChange={(e) => setPlayerForm({ ...playerForm, firstName: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <input
              type="text"
              required
              placeholder="Last Name *"
              value={playerForm.lastName}
              onChange={(e) => setPlayerForm({ ...playerForm, lastName: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <select
              value={playerForm.classYear}
              onChange={(e) => setPlayerForm({ ...playerForm, classYear: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2 py-2 bg-white"
            >
              <option value="Fr.">Fr.</option>
              <option value="So.">So.</option>
              <option value="Jr.">Jr.</option>
              <option value="Sr.">Sr.</option>
              <option value="Gr.">Gr.</option>
            </select>
            <input
              type="text"
              placeholder="Hometown"
              value={playerForm.hometown}
              onChange={(e) => setPlayerForm({ ...playerForm, hometown: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <input
              type="text"
              placeholder="High School"
              value={playerForm.highSchool}
              onChange={(e) => setPlayerForm({ ...playerForm, highSchool: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <input
              type="text"
              placeholder="Major"
              value={playerForm.major}
              onChange={(e) => setPlayerForm({ ...playerForm, major: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <input
              type="text"
              placeholder="Pronunciation"
              value={playerForm.pronunciation}
              onChange={(e) => setPlayerForm({ ...playerForm, pronunciation: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <button
              type="submit"
              className="bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-extrabold rounded px-3 py-2 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Golfer
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Student-Athlete</th>
                  <th className="py-2.5 px-3">Cl.</th>
                  <th className="py-2.5 px-3">Hometown / High School</th>
                  <th className="py-2.5 px-3">Major</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {genderRoster.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      {p.lastName}, {p.firstName}
                      {p.pronunciation && (
                        <span className="ml-1.5 text-[11px] font-normal italic text-slate-400">
                          ({p.pronunciation})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-600">{p.classYear}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {p.hometown || '—'} {p.highSchool ? `(${p.highSchool})` : ''}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{p.major || '—'}</td>
                    <td className="py-2.5 px-3 text-right">
                      {confirmDeleteId === p.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onDeletePlayer(p.id)}
                            className="text-[11px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[11px] font-bold bg-slate-200 text-slate-700 px-2 py-0.5 rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                          title="Remove golfer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW B: COURSE & TEE-SET REGISTRY */}
      {masterSection === 'courses' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Shared Course &amp; Tee-Set Par Registry
            </h2>
            <p className="text-xs text-slate-500">
              Stores separate Men&apos;s and Women&apos;s course par and yardages for accurate +/- Par math.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAddCourse(courseForm);
              setCourseForm({
                name: '',
                city: '',
                menPar: 72,
                menYardage: '',
                womenPar: 72,
                womenYardage: ''
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200"
          >
            <input
              type="text"
              required
              placeholder="Course Name *"
              value={courseForm.name}
              onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
              className="sm:col-span-2 text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <input
              type="text"
              placeholder="City, State"
              value={courseForm.city}
              onChange={(e) => setCourseForm({ ...courseForm, city: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-slate-500">M Par:</span>
              <input
                type="number"
                value={courseForm.menPar}
                onChange={(e) => setCourseForm({ ...courseForm, menPar: e.target.value })}
                className="w-14 text-xs border border-slate-300 rounded px-2 py-2 bg-white"
              />
              <input
                type="number"
                placeholder="Yds"
                value={courseForm.menYardage}
                onChange={(e) => setCourseForm({ ...courseForm, menYardage: e.target.value })}
                className="w-20 text-xs border border-slate-300 rounded px-2 py-2 bg-white"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-slate-500">W Par:</span>
              <input
                type="number"
                value={courseForm.womenPar}
                onChange={(e) => setCourseForm({ ...courseForm, womenPar: e.target.value })}
                className="w-14 text-xs border border-slate-300 rounded px-2 py-2 bg-white"
              />
              <input
                type="number"
                placeholder="Yds"
                value={courseForm.womenYardage}
                onChange={(e) => setCourseForm({ ...courseForm, womenYardage: e.target.value })}
                className="w-20 text-xs border border-slate-300 rounded px-2 py-2 bg-white"
              />
            </div>
            <button
              type="submit"
              className="bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-extrabold rounded px-3 py-2 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Save Course
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {courses.map((c) => (
              <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="font-extrabold text-slate-900 text-sm">{c.name}</div>
                <div className="text-xs text-slate-500">{c.city || 'Location N/A'}</div>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-900">
                    Men: Par {c.menPar} {c.menYardage ? `(${c.menYardage} yds)` : ''}
                  </span>
                  <span className="font-bold text-amber-800">
                    Women: Par {c.womenPar} {c.womenYardage ? `(${c.womenYardage} yds)` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-VIEW C: TOURNAMENT SCHEDULE */}
      {masterSection === 'schedule' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {gender === 'M' ? "Men's Golf" : "Women's Golf"} Tournament Schedule
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAddTournament(trnForm);
              setTrnForm({ ...trnForm, name: '', startDate: '', teamPlace: '', totalTeams: '' });
            }}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200"
          >
            <input
              type="text"
              required
              placeholder="Tournament Name *"
              value={trnForm.name}
              onChange={(e) => setTrnForm({ ...trnForm, name: e.target.value })}
              className="sm:col-span-2 text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />
            <select
              value={trnForm.season}
              onChange={(e) => setTrnForm({ ...trnForm, season: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2 py-2 bg-white"
            >
              {seasons.map((s) => (
                <option key={s.seasonId} value={s.seasonId}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              value={trnForm.term}
              onChange={(e) => setTrnForm({ ...trnForm, term: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2 py-2 bg-white"
            >
              <option value="FALL">Fall</option>
              <option value="SPRING">Spring</option>
            </select>
            <select
              value={trnForm.courseId}
              onChange={(e) => setTrnForm({ ...trnForm, courseId: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2 py-2 bg-white"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-extrabold rounded px-3 py-2 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Event
            </button>
          </form>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {seasonComps.map((t) => {
              const crs = courses.find((c) => c.id === t.courseId);
              return (
                <div key={t.id} className="p-3 flex items-center justify-between text-xs bg-white">
                  <div>
                    <div className="font-bold text-slate-900">{t.name}</div>
                    <div className="text-slate-500">
                      {formatDateMDYYYY(t.startDate)} &bull; {t.term} &bull; {crs?.name || 'Course TBD'}
                    </div>
                  </div>
                  <span className="font-extrabold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
                    Finish: {t.teamPlace || 'TBD'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 6. PILLAR 2: TOURNAMENT & ROUND INGESTION (STAGING + QUICK TEST ENTRY)
// ============================================================================
function TournamentIngestionSection({
  gender,
  seasonComps,
  genderRoster,
  courses,
  onAddSingleRound,
  onGoToSchedule
}) {
  const [quickRound, setQuickRound] = useState({
    tournamentId: seasonComps[0]?.id || '',
    playerId: genderRoster[0]?.id || '',
    roundNum: 1,
    strokes: '',
    role: 'team',
    counted: true
  });

  return (
    <div className="space-y-6">
      {/* Importer Staging Header */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
              <Upload className="w-3.5 h-3.5" /> Pillar 2 &bull; Scoreboard &amp; XML Importer
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 mt-1">
              Ingest {gender === 'M' ? "Men's Golf" : "Women's Golf"} Tournament Results
            </h2>
            <p className="text-xs text-slate-500">
              Ready to wire your SIDEARM XML, Golfstat/Clippd leaderboard paste, or CSV tournament parser.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToSchedule}
            className="text-xs font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2 rounded-lg cursor-pointer"
          >
            + Add Tournament to Schedule First
          </button>
        </div>

        {/* Quick Single-Round Logger to Test Live Stats */}
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
            Quick Single-Round Entry (Live Metric Tester)
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!quickRound.tournamentId || !quickRound.playerId || !quickRound.strokes) return;
              onAddSingleRound(quickRound);
              setQuickRound({ ...quickRound, strokes: '' });
            }}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2"
          >
            <select
              value={quickRound.tournamentId}
              onChange={(e) => setQuickRound({ ...quickRound, tournamentId: e.target.value })}
              className="sm:col-span-2 text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            >
              <option value="">-- Select Tournament --</option>
              {seasonComps.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={quickRound.playerId}
              onChange={(e) => setQuickRound({ ...quickRound, playerId: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            >
              <option value="">-- Select Golfer --</option>
              {genderRoster.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.lastName}, {p.firstName}
                </option>
              ))}
            </select>

            <select
              value={quickRound.roundNum}
              onChange={(e) => setQuickRound({ ...quickRound, roundNum: Number(e.target.value) })}
              className="text-xs border border-slate-300 rounded px-2 py-2 bg-white"
            >
              <option value={1}>Round 1</option>
              <option value={2}>Round 2</option>
              <option value={3}>Round 3</option>
            </select>

            <input
              type="number"
              required
              min="55"
              max="140"
              placeholder="Strokes (e.g. 71)"
              value={quickRound.strokes}
              onChange={(e) => setQuickRound({ ...quickRound, strokes: e.target.value })}
              className="text-xs border border-slate-300 rounded px-2.5 py-2 bg-white"
            />

            <button
              type="submit"
              className="bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-extrabold rounded px-3 py-2 cursor-pointer"
            >
              Log Round
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. PILLAR 3: EVENT SCORECARDS & RECAPS
// ============================================================================
function EventScorecardsSection({ gender, seasonComps, seasonRounds, genderRoster, courses }) {
  const playerMap = useMemo(() => Object.fromEntries(genderRoster.map((p) => [p.id, p])), [genderRoster]);

  return (
    <div className="space-y-5">
      {seasonComps.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          No tournaments found for {gender === 'M' ? "Men's Golf" : "Women's Golf"} in this filter.
        </div>
      ) : (
        seasonComps.map((t) => {
          const crs = courses.find((c) => c.id === t.courseId);
          const tRounds = seasonRounds.filter((r) => r.tournamentId === t.id);

          // Group by player
          const byPlayer = {};
          tRounds.forEach((r) => {
            if (!byPlayer[r.playerId]) byPlayer[r.playerId] = {};
            byPlayer[r.playerId][r.roundNum] = r;
          });

          const rows = Object.entries(byPlayer)
            .map(([pid, rMap]) => {
              const r1 = rMap[1]?.strokes ?? null;
              const r2 = rMap[2]?.strokes ?? null;
              const r3 = rMap[3]?.strokes ?? null;
              const total = (r1 || 0) + (r2 || 0) + (r3 || 0);
              const totalPar =
                (rMap[1]?.par || 0) + (rMap[2]?.par || 0) + (rMap[3]?.par || 0);
              return {
                player: playerMap[pid],
                r1,
                r2,
                r3,
                total,
                toPar: total - totalPar
              };
            })
            .sort((a, b) => a.total - b.total);

          return (
            <div key={t.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div
                style={{ backgroundColor: '#0B2E1E' }}
                className="text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b-2 border-amber-500"
              >
                <div>
                  <h3 className="text-sm font-extrabold">{t.name}</h3>
                  <p className="text-[11px] text-emerald-200">
                    {formatDateMDYYYY(t.startDate)} &bull; {crs?.name || 'Course TBD'}
                  </p>
                </div>
                <span className="text-xs font-extrabold bg-amber-400 text-emerald-950 px-2.5 py-1 rounded">
                  Team Finish: {t.teamPlace || '—'}
                </span>
              </div>

              <div className="p-4 overflow-x-auto">
                {rows.length === 0 ? (
                  <p className="text-xs text-slate-500">No player rounds logged for this tournament yet.</p>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                      <tr>
                        <th className="py-2 px-3">Golfer</th>
                        <th className="py-2 px-3 text-center">R1</th>
                        <th className="py-2 px-3 text-center">R2</th>
                        <th className="py-2 px-3 text-center">R3</th>
                        <th className="py-2 px-3 text-center">Total</th>
                        <th className="py-2 px-3 text-center">vs Par</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {rows.map((row, i) => (
                        <tr key={row.player?.id || i}>
                          <td className="py-2 px-3 font-bold text-slate-900">
                            {row.player ? `${row.player.firstName} ${row.player.lastName}` : 'Unknown'}
                          </td>
                          <td className="py-2 px-3 text-center">{row.r1 ?? '—'}</td>
                          <td className="py-2 px-3 text-center">{row.r2 ?? '—'}</td>
                          <td className="py-2 px-3 text-center">{row.r3 ?? '—'}</td>
                          <td className="py-2 px-3 text-center font-extrabold text-emerald-900">
                            {row.total}
                          </td>
                          <td className="py-2 px-3 text-center font-bold">
                            {formatToPar(row.toPar)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

// ============================================================================
// 8. PILLAR 4: SEASON & CAREER COMPILER + INDESIGN TAB-DELIMITED EXPORT
// ============================================================================
function SeasonCareerCompilerSection({
  gender,
  selectedSeason,
  genderRoster,
  seasonRounds,
  onNotify
}) {
  const [copied, setCopied] = useState(false);

  const playerStats = useMemo(() => {
    return genderRoster.map((p) => {
      const pRounds = seasonRounds.filter((r) => r.playerId === p.id);
      if (pRounds.length === 0) {
        return { player: p, rounds: 0, strokes: 0, avg: null, low: null, parOrBetter: 0 };
      }
      const strokes = pRounds.reduce((sum, r) => sum + r.strokes, 0);
      const low = Math.min(...pRounds.map((r) => r.strokes));
      const parOrBetter = pRounds.filter((r) => r.strokes <= r.par).length;
      return {
        player: p,
        rounds: pRounds.length,
        strokes,
        avg: strokes / pRounds.length,
        low,
        parOrBetter
      };
    });
  }, [genderRoster, seasonRounds]);

  const inDesignTabText = useMemo(() => {
    const header = ['Player', 'Cl.', 'Rds.', 'Strokes', 'Avg.', 'Low', 'Par or Better'].join('\t');
    const lines = playerStats.map((s) =>
      [
        s.player.name,
        s.player.classYear,
        String(s.rounds),
        s.rounds > 0 ? String(s.strokes) : '-',
        s.avg !== null ? s.avg.toFixed(2) : '-',
        s.low !== null ? String(s.low) : '-',
        String(s.parOrBetter)
      ].join('\t')
    );
    return [header, ...lines].join('\n');
  }, [playerStats]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {gender === 'M' ? "Men's Golf" : "Women's Golf"} Season Statistics ({selectedSeason})
            </h2>
            <p className="text-xs text-slate-500">
              Individual stroke averages, low 18-hole rounds, and par-or-better totals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(inDesignTabText);
              setCopied(true);
              onNotify('Copied tab-delimited InDesign stats table to clipboard.');
              setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-extrabold px-3.5 py-2 rounded-lg cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy InDesign Tab-Delimited Table'}
          </button>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase border-b">
              <tr>
                <th className="py-2.5 px-3">Student-Athlete</th>
                <th className="py-2.5 px-3">Cl.</th>
                <th className="py-2.5 px-3 text-center">Rds.</th>
                <th className="py-2.5 px-3 text-center">Strokes</th>
                <th className="py-2.5 px-3 text-center">Avg.</th>
                <th className="py-2.5 px-3 text-center">Low</th>
                <th className="py-2.5 px-3 text-center">Par or Better</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {playerStats.map((s) => (
                <tr key={s.player.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{s.player.name}</td>
                  <td className="py-2.5 px-3 text-slate-600">{s.player.classYear}</td>
                  <td className="py-2.5 px-3 text-center">{s.rounds}</td>
                  <td className="py-2.5 px-3 text-center">{s.rounds > 0 ? s.strokes : '—'}</td>
                  <td className="py-2.5 px-3 text-center font-extrabold text-emerald-900">
                    {s.avg !== null ? s.avg.toFixed(2) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold">{s.low ?? '—'}</td>
                  <td className="py-2.5 px-3 text-center">{s.parOrBetter}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 9. PILLAR 5: RECORD BOOK & ALL-TIME LEADERBOARDS
// ============================================================================
function RecordBookSection({ gender, genderRoster, tournaments, allGenderRounds }) {
  const playerMap = useMemo(() => Object.fromEntries(genderRoster.map((p) => [p.id, p])), [genderRoster]);
  const trnMap = useMemo(() => Object.fromEntries(tournaments.map((t) => [t.id, t])), [tournaments]);

  const low18 = useMemo(() => {
    return [...allGenderRounds]
      .sort((a, b) => a.strokes - b.strokes || a.strokes - a.par - (b.strokes - b.par))
      .slice(0, 10);
  }, [allGenderRounds]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Trophy className="w-5 h-5 text-amber-500" />
        <h2 className="text-base font-extrabold text-slate-900">
          {gender === 'M' ? "Men's Golf" : "Women's Golf"} All-Time Low 18-Hole Rounds
        </h2>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 uppercase border-b">
            <tr>
              <th className="py-2.5 px-3">Rank</th>
              <th className="py-2.5 px-3">Golfer</th>
              <th className="py-2.5 px-3 text-center">Score</th>
              <th className="py-2.5 px-3 text-center">vs Par</th>
              <th className="py-2.5 px-3">Tournament</th>
              <th className="py-2.5 px-3">Season</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {low18.map((r, idx) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-extrabold text-slate-400">#{idx + 1}</td>
                <td className="py-2.5 px-3 font-bold text-slate-900">
                  {playerMap[r.playerId]?.name || 'Unknown'}
                </td>
                <td className="py-2.5 px-3 text-center font-extrabold text-emerald-900">
                  {r.strokes}
                </td>
                <td className="py-2.5 px-3 text-center font-bold">
                  {formatToPar(r.strokes - r.par)}
                </td>
                <td className="py-2.5 px-3 text-slate-600">
                  {trnMap[r.tournamentId]?.name || '—'}
                </td>
                <td className="py-2.5 px-3 text-slate-500">{r.season}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
