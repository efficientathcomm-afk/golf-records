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
  FileText,
  UserPlus,
  GitMerge,
  Download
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
  rounds: 'golf_rounds',
  eventSeries: 'golf_event_series',
  seasons: 'golf_seasons'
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
    totalRounds: 2,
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
    totalRounds: 2,
    courseId: 'crs-links',
    format: 'stroke',
    teamPlace: '1st',
    totalTeams: 10
  }
];

const INITIAL_ROUNDS = [
  // Sample Men's Rounds so live metrics render immediately
  { id: 'rd-m1', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m1', roundNum: 1, roundDate: '2026-09-12', strokes: 70, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m2', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m2', roundNum: 1, roundDate: '2026-09-12', strokes: 72, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m3', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m3', roundNum: 1, roundDate: '2026-09-12', strokes: 74, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m4', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m1', roundNum: 2, roundDate: '2026-09-13', strokes: 71, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m5', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m2', roundNum: 2, roundDate: '2026-09-13', strokes: 73, par: 71, role: 'team', counted: true, status: 'OK' },
  // Sample Women's Rounds
  { id: 'rd-w1', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w1', roundNum: 1, roundDate: '2026-09-19', strokes: 73, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w2', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w2', roundNum: 1, roundDate: '2026-09-19', strokes: 75, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w3', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w3', roundNum: 1, roundDate: '2026-09-19', strokes: 76, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w4', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w1', roundNum: 2, roundDate: '2026-09-20', strokes: 72, par: 72, role: 'team', counted: true, status: 'OK' }
];

// ============================================================================
// 2. NORMALIZATION, IDENTITY & PARSER HELPERS (MATCHING WRESTLING)
// ============================================================================
function slugifyId(prefix, val) {
  return (
    prefix +
    '_' +
    String(val || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
  );
}

function splitFirstLastName(fullName) {
  const clean = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!clean) return { firstName: '', lastName: '' };
  const parts = clean.split(' ');
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  const suffixes = new Set(['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii', 'iv', 'v']);
  if (parts.length >= 3 && suffixes.has(parts[parts.length - 1].toLowerCase())) {
    return {
      firstName: parts.slice(0, -2).join(' '),
      lastName: parts.slice(-2).join(' ')
    };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' ')
  };
}

function generateAliases(fullName) {
  const clean = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  const { firstName, lastName } = splitFirstLastName(clean);
  const set = new Set([clean, clean.toLowerCase()]);
  if (firstName && lastName) {
    set.add(`${firstName[0]}. ${lastName}`);
    set.add(`${lastName}, ${firstName}`);
  }
  return Array.from(set);
}

function normalizePersonKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function resolveAthleteIdentity(rawName, genderRoster) {
  const norm = normalizePersonKey(rawName);
  if (!norm) return { matchType: 'new', athlete: null, candidates: [] };

  for (const athlete of genderRoster) {
    const pool = [athlete.name, ...(athlete.aliases || [])].map(normalizePersonKey);
    if (pool.includes(norm)) {
      return { matchType: 'exact', athlete, candidates: [athlete] };
    }
  }

  const parts = norm.split(' ');
  const firstInit = parts[0]?.[0] || '';
  const lastName = parts.slice(1).join(' ');

  const candidates = genderRoster.filter((athlete) => {
    const aNorm = normalizePersonKey(athlete.name);
    if (levenshtein(norm, aNorm) <= 2) return true;
    const aParts = aNorm.split(' ');
    const aFirstInit = aParts[0]?.[0] || '';
    const aLastName = aParts.slice(1).join(' ');
    return Boolean(lastName && aLastName === lastName && firstInit && firstInit === aFirstInit);
  });

  if (candidates.length > 0) {
    return { matchType: 'fuzzy', athlete: candidates[0], candidates };
  }

  return { matchType: 'new', athlete: null, candidates: [] };
}

function canonicalizeEventTitle(rawTitle) {
  let clean = String(rawTitle || '').trim();
  clean = clean.replace(/^(vs\.?|at|@)\s+/i, '');
  clean = clean.replace(/^(19|20)\d{2}(?:-\d{2})?\s+/, '');
  clean = clean.replace(/\s+(19|20)\d{2}(?:-\d{2})?$/, '');
  clean = clean.replace(/\s+#\d+$/, '');
  return clean.replace(/\s+/g, ' ').trim();
}

function resolveCanonicalEventSeries(rawName, genderSeries) {
  const canonicalTitle = canonicalizeEventTitle(rawName);
  const norm = normalizePersonKey(canonicalTitle);
  if (!norm) return { matchType: 'new', series: null, canonicalTitle };

  for (const s of genderSeries) {
    const pool = [s.title, ...(s.aliases || [])].map(normalizePersonKey);
    if (pool.includes(norm)) {
      return { matchType: 'exact', series: s, canonicalTitle: s.title };
    }
  }

  const fuzzy = genderSeries.find((s) => {
    const sNorm = normalizePersonKey(s.title);
    return levenshtein(norm, sNorm) <= 3 || sNorm.includes(norm) || norm.includes(sNorm);
  });

  if (fuzzy) {
    return { matchType: 'fuzzy', series: fuzzy, canonicalTitle };
  }

  return { matchType: 'new', series: null, canonicalTitle };
}

function normalizeScheduleDate(rawDate, seasonId) {
  const s = String(rawDate || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const mFull = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (mFull) {
    const mm = mFull[1].padStart(2, '0');
    const dd = mFull[2].padStart(2, '0');
    const yy = mFull[3].length === 2 ? `20${mFull[3]}` : mFull[3];
    return `${yy}-${mm}-${dd}`;
  }
  const mShort = s.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (mShort) {
    const monthNum = Number(mShort[1]);
    const mm = mShort[1].padStart(2, '0');
    const dd = mShort[2].padStart(2, '0');
    const startYear = Number(String(seasonId || '2026-27').slice(0, 4)) || 2026;
    const year = monthNum >= 7 ? startYear : startYear + 1;
    return `${year}-${mm}-${dd}`;
  }
  return s;
}

// Parses single dates ('9/12/2026') or multi-day ranges ('9/12-13/2026', '9/12/2026 - 9/13/2026', '9/30-10/1/2026')
function parseScheduleDateSpan(rawDateStr, seasonId) {
  const clean = String(rawDateStr || '').trim();
  if (!clean) return { startDate: '', endDate: '' };

  // Pattern 1: M/D-D/YYYY or M/D-D (same month span)
  const sameMonthMatch = clean.match(/^(\d{1,2})\/(\d{1,2})\s*[-–]\s*(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (sameMonthMatch) {
    const m = sameMonthMatch[1];
    const d1 = sameMonthMatch[2];
    const d2 = sameMonthMatch[3];
    const yr = sameMonthMatch[4] ? `/${sameMonthMatch[4]}` : '';
    const startDate = normalizeScheduleDate(`${m}/${d1}${yr}`, seasonId);
    const endDate = normalizeScheduleDate(`${m}/${d2}${yr}`, seasonId);
    return { startDate, endDate: endDate || startDate };
  }

  // Pattern 2: M1/D1-M2/D2/YYYY or M1/D1/YYYY - M2/D2/YYYY (cross-month or full-date range)
  const crossMatch = clean.match(
    /^(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*[-–]\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)$/
  );
  if (crossMatch) {
    const rightPart = crossMatch[2];
    const yearSuffixMatch = rightPart.match(/\/(\d{2,4})$/);
    const leftRaw =
      yearSuffixMatch && !/\/\d{2,4}$/.test(crossMatch[1])
        ? `${crossMatch[1]}/${yearSuffixMatch[1]}`
        : crossMatch[1];
    const startDate = normalizeScheduleDate(leftRaw, seasonId);
    const endDate = normalizeScheduleDate(rightPart, seasonId);
    return { startDate, endDate: endDate || startDate };
  }

  const single = normalizeScheduleDate(clean, seasonId);
  return { startDate: single, endDate: single };
}

function inferTermFromDate(isoDate, explicitTerm = '') {
  const cleanTerm = String(explicitTerm || '').trim().toUpperCase();
  if (cleanTerm === 'FALL' || cleanTerm === 'SPRING') return cleanTerm;
  const isoMatch = String(isoDate || '').match(/^\d{4}-(\d{2})-\d{2}$/);
  if (isoMatch) {
    const month = Number(isoMatch[1]);
    return month >= 7 && month <= 12 ? 'FALL' : 'SPRING';
  }
  return 'FALL';
}

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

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

const formatTournamentDateRange = (startIso, endIso) => {
  if (!startIso) return 'TBD';
  if (!endIso || startIso === endIso) return formatDateMDYYYY(startIso);
  const [y1, m1, d1] = startIso.split('-');
  const [y2, m2, d2] = endIso.split('-');
  if (!y1 || !y2) return formatDateMDYYYY(startIso);
  if (y1 === y2 && m1 === m2) {
    return `${Number(m1)}/${Number(d1)}-${Number(d2)}/${y1}`;
  }
  if (y1 === y2) {
    return `${Number(m1)}/${Number(d1)}-${Number(m2)}/${Number(d2)}/${y1}`;
  }
  return `${formatDateMDYYYY(startIso)} - ${formatDateMDYYYY(endIso)}`;
};

function renderLucideIcon(IconComp, className = 'w-4 h-4') {
  if (!IconComp) return null;
  if (React.isValidElement(IconComp)) {
    return React.cloneElement(IconComp, { className });
  }
  if (typeof IconComp === 'function' || (typeof IconComp === 'object' && IconComp.$$typeof)) {
    return React.createElement(IconComp, { className });
  }
  return null;
}

const getSortLastName = (fullName = '') => {
  const { lastName, firstName } = splitFirstLastName(fullName);
  return lastName || firstName || '';
};

function compareEventsChronological(a, b) {
  const dateCmp = String(a?.startDate || '9999-99-99').localeCompare(String(b?.startDate || '9999-99-99'));
  if (dateCmp !== 0) return dateCmp;
  const orderA = a?.eventOrder != null ? Number(a.eventOrder) : 999;
  const orderB = b?.eventOrder != null ? Number(b.eventOrder) : 999;
  if (orderA !== orderB) return orderA - orderB;
  return String(a?.name || '').localeCompare(String(b?.name || ''));
}

function compareRoundsChronological(a, b, tournMap = {}) {
  const trnA = tournMap[a?.tournamentId] || {};
  const trnB = tournMap[b?.tournamentId] || {};
  const dateA = a?.roundDate || trnA.startDate || '9999-99-99';
  const dateB = b?.roundDate || trnB.startDate || '9999-99-99';
  const dateCmp = String(dateA).localeCompare(String(dateB));
  if (dateCmp !== 0) return dateCmp;
  const evOrderA = trnA.eventOrder != null ? Number(trnA.eventOrder) : 999;
  const evOrderB = trnB.eventOrder != null ? Number(trnB.eventOrder) : 999;
  if (evOrderA !== evOrderB) return evOrderA - evOrderB;
  return (Number(a?.roundNum) || 1) - (Number(b?.roundNum) || 1);
}

// ============================================================================
// 3. MAIN APPLICATION SHELL
// ============================================================================
export default function App() {
  // --- PARTITION & NAVIGATION STATE ---
  const [gender, setGender] = useState('M'); // 'M' | 'W'
  const [activePillar, setActivePillar] = useState('home'); // 'home' | 'master' | 'ingest' | 'boxscores' | 'stats' | 'records'
  const [masterSection, setMasterSection] = useState('roster'); // 'roster' | 'schedule' | 'courses' | 'seasons'
  const [selectedSeason, setSelectedSeason] = useState('2026-27');
  const [termFilter, setTermFilter] = useState('ALL'); // 'ALL' | 'FALL' | 'SPRING'

  // --- CLOUD SYNC & UI FEEDBACK STATE (Never falsely 'synced' before verified read) ---
  const [cloudStatus, setCloudStatus] = useState(db ? 'syncing' : 'error');
  const [cloudDetail, setCloudDetail] = useState(
    db
      ? 'Connecting to Firestore project golf-records...'
      : firebaseInitError || 'Firebase Firestore unavailable.'
  );
  const [loading, setLoading] = useState(Boolean(db));
  const [statusBanner, setStatusBanner] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [inspectedAthlete, setInspectedAthlete] = useState(null);

  // --- CORE DATA STORES ---
  const [seasons, setSeasons] = useState(INITIAL_SEASONS);
  const [roster, setRoster] = useState(INITIAL_ROSTER);
  const [courses, setCourses] = useState(INITIAL_COURSES);
  const [tournaments, setTournaments] = useState(INITIAL_TOURNAMENTS);
  const [rounds, setRounds] = useState(INITIAL_ROUNDS);
  const [eventSeries, setEventSeries] = useState([
    {
      id: 'series_m_gettysburg_fall_invitational',
      gender: 'M',
      title: 'Gettysburg Fall Invitational',
      aliases: ['Gettysburg Fall Invitational']
    },
    {
      id: 'series_w_gettysburg_womens_fall_classic',
      gender: 'W',
      title: 'Gettysburg Women’s Fall Classic',
      aliases: ['Gettysburg Women’s Fall Classic']
    }
  ]);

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
    setCloudDetail('Authenticating and reading golf collections from project golf-records...');

    try {
      await ensureSignedIn();

      const [rosterSnap, coursesSnap, tournamentsSnap, roundsSnap, seriesSnap, seasonsSnap] =
        await withTimeout(
          Promise.all([
            getDocs(collection(db, GOLF_COLLECTIONS.roster)),
            getDocs(collection(db, GOLF_COLLECTIONS.courses)),
            getDocs(collection(db, GOLF_COLLECTIONS.tournaments)),
            getDocs(collection(db, GOLF_COLLECTIONS.rounds)),
            getDocs(collection(db, GOLF_COLLECTIONS.eventSeries)),
            getDocs(collection(db, GOLF_COLLECTIONS.seasons))
          ]),
          8000
        );

      const cloudRoster = rosterSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cloudCourses = coursesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cloudTournaments = tournamentsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cloudRounds = roundsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cloudSeries = seriesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const cloudSeasons = seasonsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      if (cloudRoster.length > 0) setRoster(cloudRoster);
      if (cloudCourses.length > 0) setCourses(cloudCourses);
      if (cloudTournaments.length > 0) setTournaments(cloudTournaments);
      if (cloudRounds.length > 0) setRounds(cloudRounds);
      if (cloudSeries.length > 0) setEventSeries(cloudSeries);
      if (cloudSeasons.length > 0) {
        setSeasons(cloudSeasons.sort((a, b) => b.seasonId.localeCompare(a.seasonId)));
      }

      const totalCloudDocs =
        cloudRoster.length +
        cloudCourses.length +
        cloudTournaments.length +
        cloudRounds.length +
        cloudSeries.length;

      setCloudStatus('synced');
      setCloudDetail(
        totalCloudDocs > 0
          ? `Confirmed Firestore read (${totalCloudDocs} total docs across golf collections).`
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
      if (entityLabel) {
        setStatusBanner(`${entityLabel} saved to local state and Firestore.`);
      }
    } catch (err) {
      const detail = formatCloudError(err);
      setCloudStatus('error');
      setCloudDetail(`Write to ${collectionName}/${docId} failed: ${detail}`);
      if (entityLabel) {
        setStatusBanner(`${entityLabel} saved locally, but Firestore write failed: ${detail}`);
      }
    }
  };

  // --- STRICT GENDER-PARTITIONED DERIVATIONS ---
  const genderRoster = useMemo(() => {
    return roster
      .filter((p) => p.gender === gender)
      .sort(
        (a, b) =>
          getSortLastName(a.name).localeCompare(getSortLastName(b.name)) ||
          (a.name || '').localeCompare(b.name || '')
      );
  }, [roster, gender]);

  const seasonRoster = useMemo(() => {
    return genderRoster
      .filter((p) => !p.seasons || p.seasons.includes(selectedSeason))
      .map((p) => ({
        ...p,
        displayClassYear: p.seasonMeta?.[selectedSeason]?.classYear || p.classYear || ''
      }));
  }, [genderRoster, selectedSeason]);

  const genderSeries = useMemo(() => {
    return eventSeries
      .filter((s) => s.gender === gender)
      .sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  }, [eventSeries, gender]);

  const genderCompetitions = useMemo(() => {
    return tournaments.filter((t) => t.gender === gender);
  }, [tournaments, gender]);

  const seasonComps = useMemo(() => {
    return genderCompetitions
      .filter((t) => t.season === selectedSeason)
      .filter((t) => (termFilter === 'ALL' ? true : t.term === termFilter))
      .sort(compareEventsChronological);
  }, [genderCompetitions, selectedSeason, termFilter]);

  const seasonRounds = useMemo(() => {
    return rounds.filter((r) => {
      if (r.gender !== gender) return false;
      if (r.season !== selectedSeason) return false;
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

  // --- WRESTLING-STYLE MASTER DATA HANDLERS ---
  const persistSeasonItem = async (seasonObj) => {
    setSeasons((prev) => {
      const exists = prev.some((s) => s.seasonId === seasonObj.seasonId);
      const next = exists
        ? prev.map((s) => (s.seasonId === seasonObj.seasonId ? seasonObj : s))
        : [...prev, seasonObj];
      return next.sort((a, b) => b.seasonId.localeCompare(a.seasonId));
    });
    setSelectedSeason(seasonObj.seasonId);
    await persistDocToFirestore(
      GOLF_COLLECTIONS.seasons,
      seasonObj.seasonId,
      seasonObj,
      `Season ${seasonObj.label}`
    );
  };

  const persistRosterItem = async (wrestlerObj) => {
    const cleanName = String(wrestlerObj.name || '').trim().replace(/\s+/g, ' ');
    if (!cleanName) return;

    const id = wrestlerObj.id || slugifyId(`plr_${gender.toLowerCase()}`, cleanName);
    const mergedAliases = Array.from(
      new Set([...(wrestlerObj.aliases || []), ...generateAliases(cleanName)])
    );
    const seasonMeta = {
      ...(wrestlerObj.seasonMeta || {}),
      [selectedSeason]: {
        classYear: wrestlerObj.classYear || 'Fr.'
      }
    };

    const payload = {
      ...wrestlerObj,
      id,
      gender,
      name: cleanName,
      seasons: Array.from(new Set([...(wrestlerObj.seasons || []), selectedSeason])),
      seasonMeta,
      aliases: mergedAliases,
      active: true
    };

    setRoster((prev) => {
      const exists = prev.some((p) => p.id === id);
      return exists ? prev.map((p) => (p.id === id ? payload : p)) : [...prev, payload];
    });

    await persistDocToFirestore(GOLF_COLLECTIONS.roster, id, payload, payload.name);
  };

  const commitParsedRosterRows = async (stagedRows) => {
    if (!stagedRows || !stagedRows.length) return;
    const nextRoster = [...roster];
    const toSave = [];

    for (const row of stagedRows) {
      const cleanName = String(row.name || '').trim().replace(/\s+/g, ' ');
      if (!cleanName) continue;

      const existingIdx = row.linkToAthleteId
        ? nextRoster.findIndex((p) => p.id === row.linkToAthleteId)
        : nextRoster.findIndex(
            (p) =>
              p.gender === gender &&
              normalizePersonKey(p.name) === normalizePersonKey(cleanName)
          );

      if (existingIdx >= 0) {
        const existing = nextRoster[existingIdx];
        const updated = {
          ...existing,
          classYear: row.classYear || existing.classYear || 'Fr.',
          hometown: row.hometown || existing.hometown || '',
          highSchool: row.highSchool || existing.highSchool || '',
          major: row.major || existing.major || '',
          pronunciation: row.pronunciation || existing.pronunciation || '',
          seasons: Array.from(new Set([...(existing.seasons || []), selectedSeason])),
          seasonMeta: {
            ...(existing.seasonMeta || {}),
            [selectedSeason]: { classYear: row.classYear || existing.classYear || 'Fr.' }
          },
          aliases: Array.from(
            new Set([
              ...(existing.aliases || []),
              ...generateAliases(existing.name),
              ...generateAliases(cleanName)
            ])
          ),
          active: true
        };
        nextRoster[existingIdx] = updated;
        toSave.push(updated);
      } else {
        const id = slugifyId(`plr_${gender.toLowerCase()}`, `${cleanName}_${Date.now()}`);
        const created = {
          id,
          gender,
          name: cleanName,
          classYear: row.classYear || 'Fr.',
          hometown: row.hometown || '',
          highSchool: row.highSchool || '',
          major: row.major || '',
          pronunciation: row.pronunciation || '',
          seasons: [selectedSeason],
          seasonMeta: {
            [selectedSeason]: { classYear: row.classYear || 'Fr.' }
          },
          aliases: generateAliases(cleanName),
          active: true
        };
        nextRoster.push(created);
        toSave.push(created);
      }
    }

    setRoster(nextRoster);

    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(
          Promise.all(
            toSave.map((item) => setDoc(doc(db, GOLF_COLLECTIONS.roster, item.id), item))
          ),
          10000
        );
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner(`Imported & linked ${toSave.length} golfers to ${selectedSeason}.`);
  };

  const carryOverReturningWrestlers = async (selectedIds, bumpClass) => {
    const nextClass = { 'Fr.': 'So.', 'So.': 'Jr.', 'Jr.': 'Sr.', 'Sr.': 'Gr.', 'Gr.': 'Gr.' };
    const idSet = new Set(selectedIds);
    const updatedItems = [];

    setRoster((prev) =>
      prev.map((p) => {
        if (!idSet.has(p.id)) return p;
        const bumped = bumpClass ? nextClass[p.classYear] || p.classYear : p.classYear;
        const nextItem = {
          ...p,
          classYear: bumped,
          seasons: Array.from(new Set([...(p.seasons || []), selectedSeason])),
          seasonMeta: {
            ...(p.seasonMeta || {}),
            [selectedSeason]: { classYear: bumped }
          },
          active: true
        };
        updatedItems.push(nextItem);
        return nextItem;
      })
    );

    if (db && updatedItems.length > 0) {
      try {
        await ensureSignedIn();
        await withTimeout(
          Promise.all(
            updatedItems.map((item) => setDoc(doc(db, GOLF_COLLECTIONS.roster, item.id), item))
          ),
          10000
        );
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner(`Carried over ${updatedItems.length} returning golfers to ${selectedSeason}.`);
  };

  const mergeDuplicateAthletes = async (primaryId, duplicateId) => {
    const primary = roster.find((p) => p.id === primaryId);
    const dup = roster.find((p) => p.id === duplicateId);
    if (!primary || !dup || primary.id === dup.id) return;

    const merged = {
      ...primary,
      hometown: primary.hometown || dup.hometown || '',
      highSchool: primary.highSchool || dup.highSchool || '',
      major: primary.major || dup.major || '',
      pronunciation: primary.pronunciation || dup.pronunciation || '',
      seasons: Array.from(new Set([...(primary.seasons || []), ...(dup.seasons || [])])),
      seasonMeta: { ...(dup.seasonMeta || {}), ...(primary.seasonMeta || {}) },
      aliases: Array.from(
        new Set([...(primary.aliases || []), ...(dup.aliases || []), dup.name])
      )
    };

    setRoster((prev) => prev.filter((p) => p.id !== dup.id).map((p) => (p.id === primary.id ? merged : p)));
    setRounds((prev) =>
      prev.map((r) => (r.playerId === dup.id ? { ...r, playerId: primary.id } : r))
    );

    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(
          Promise.all([
            setDoc(doc(db, GOLF_COLLECTIONS.roster, merged.id), merged),
            deleteDoc(doc(db, GOLF_COLLECTIONS.roster, dup.id))
          ]),
          8000
        );
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner(`Merged "${dup.name}" into "${primary.name}".`);
  };

  const deleteRosterItem = async (id) => {
    setRoster((prev) => prev.filter((p) => p.id !== id));
    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(deleteDoc(doc(db, GOLF_COLLECTIONS.roster, id)), 7000);
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner('Student-athlete removed from roster.');
  };

  const ensureSeriesForTournament = async (rawName, overrideSeriesId = null) => {
    if (overrideSeriesId) {
      const found = eventSeries.find((s) => s.id === overrideSeriesId);
      if (found) {
        const updatedSeries = {
          ...found,
          aliases: Array.from(new Set([...(found.aliases || []), rawName]))
        };
        setEventSeries((prev) => prev.map((s) => (s.id === found.id ? updatedSeries : s)));
        await persistDocToFirestore(GOLF_COLLECTIONS.eventSeries, found.id, updatedSeries, '');
        return found;
      }
    }

    const resolved = resolveCanonicalEventSeries(rawName, genderSeries);
    if (resolved.series) {
      const updatedSeries = {
        ...resolved.series,
        aliases: Array.from(new Set([...(resolved.series.aliases || []), rawName]))
      };
      setEventSeries((prev) =>
        prev.map((s) => (s.id === resolved.series.id ? updatedSeries : s))
      );
      await persistDocToFirestore(
        GOLF_COLLECTIONS.eventSeries,
        resolved.series.id,
        updatedSeries,
        ''
      );
      return updatedSeries;
    }

    const newSeries = {
      id: slugifyId(`series_${gender.toLowerCase()}`, resolved.canonicalTitle || rawName),
      gender,
      title: resolved.canonicalTitle || rawName,
      aliases: [rawName]
    };
    setEventSeries((prev) => [...prev, newSeries]);
    await persistDocToFirestore(GOLF_COLLECTIONS.eventSeries, newSeries.id, newSeries, '');
    return newSeries;
  };

  const persistCompetitionItem = async (compObj, overrideSeriesId = null) => {
    const cleanName = String(compObj.name || '').trim();
    if (!cleanName) return;

    const series = await ensureSeriesForTournament(cleanName, overrideSeriesId);
    const id = compObj.id || slugifyId(`trn_${gender.toLowerCase()}`, `${selectedSeason}_${cleanName}_${Date.now()}`);
    const payload = {
      ...compObj,
      id,
      gender,
      season: compObj.season || selectedSeason,
      name: cleanName,
      term: inferTermFromDate(compObj.startDate, compObj.term),
      format: 'stroke',
      canonicalEventId: series.id,
      canonicalEventTitle: series.title
    };

    setTournaments((prev) => {
      const exists = prev.some((t) => t.id === id);
      return exists ? prev.map((t) => (t.id === id ? payload : t)) : [...prev, payload];
    });

    await persistDocToFirestore(GOLF_COLLECTIONS.tournaments, id, payload, payload.name);
  };

  const reorderSameDayCompetition = async (compId, direction) => {
    const target = seasonComps.find((c) => c.id === compId);
    if (!target) return;
    const sameDay = seasonComps.filter((c) => (c.startDate || '') === (target.startDate || ''));
    const idx = sameDay.findIndex((c) => c.id === compId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sameDay.length) return;

    const reordered = [...sameDay];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    const updatedOrders = new Map();
    reordered.forEach((item, orderIdx) => {
      updatedOrders.set(item.id, { ...item, eventOrder: orderIdx + 1 });
    });

    setTournaments((prev) => prev.map((t) => updatedOrders.get(t.id) || t));

    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(
          Promise.all(
            Array.from(updatedOrders.values()).map((item) =>
              setDoc(doc(db, GOLF_COLLECTIONS.tournaments, item.id), item)
            )
          ),
          8000
        );
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
  };

  const commitBulkScheduleRows = async (stagedRows) => {
    if (!stagedRows || !stagedRows.length) return;
    const nextTournaments = [...tournaments];
    const toSave = [];

    for (let i = 0; i < stagedRows.length; i++) {
      const row = stagedRows[i];
      const series = await ensureSeriesForTournament(row.name, row.linkToSeriesId || null);
      const matchedCourse = row.venue
        ? courses.find(
            (c) =>
              c.name.toLowerCase().includes(row.venue.toLowerCase()) ||
              row.venue.toLowerCase().includes(c.name.toLowerCase())
          )
        : null;

      const id = slugifyId(
        `trn_${gender.toLowerCase()}`,
        `${selectedSeason}_${row.name}_${Date.now()}_${i}`
      );
      const created = {
        id,
        gender,
        season: selectedSeason,
        term: inferTermFromDate(row.startDate, row.term),
        name: row.name,
        startDate: row.startDate || '',
        endDate: row.endDate || row.startDate || '',
        totalRounds: Number(row.totalRounds) || (row.endDate && row.endDate !== row.startDate ? 2 : 1),
        locationType: row.locationType || 'neutral',
        venue: row.venue || '',
        courseId: matchedCourse?.id || courses[0]?.id || '',
        isConference: Boolean(row.isConference),
        isPostseason: Boolean(row.isPostseason),
        format: 'stroke',
        teamPlace: row.teamPlace || '',
        totalTeams: Number(row.totalTeams) || 0,
        canonicalEventId: series.id,
        canonicalEventTitle: series.title
      };
      nextTournaments.push(created);
      toSave.push(created);
    }

    setTournaments(nextTournaments);

    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(
          Promise.all(
            toSave.map((item) => setDoc(doc(db, GOLF_COLLECTIONS.tournaments, item.id), item))
          ),
          10000
        );
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner(`Imported ${toSave.length} tournaments into ${selectedSeason} schedule.`);
  };

  const mergeCanonicalSeries = async (primaryId, duplicateId) => {
    const primary = eventSeries.find((s) => s.id === primaryId);
    const dup = eventSeries.find((s) => s.id === duplicateId);
    if (!primary || !dup || primary.id === dup.id) return;

    const merged = {
      ...primary,
      aliases: Array.from(new Set([...(primary.aliases || []), ...(dup.aliases || []), dup.title]))
    };

    setEventSeries((prev) =>
      prev.filter((s) => s.id !== dup.id).map((s) => (s.id === primary.id ? merged : s))
    );
    setTournaments((prev) =>
      prev.map((t) =>
        t.canonicalEventId === dup.id
          ? { ...t, canonicalEventId: primary.id, canonicalEventTitle: primary.title }
          : t
      )
    );

    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(
          Promise.all([
            setDoc(doc(db, GOLF_COLLECTIONS.eventSeries, merged.id), merged),
            deleteDoc(doc(db, GOLF_COLLECTIONS.eventSeries, dup.id))
          ]),
          8000
        );
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner(`Merged "${dup.title}" into "${primary.title}".`);
  };

  const deleteCompetitionItem = async (id) => {
    setTournaments((prev) => prev.filter((t) => t.id !== id));
    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(deleteDoc(doc(db, GOLF_COLLECTIONS.tournaments, id)), 7000);
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner('Tournament removed from schedule.');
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

  const handleAddSingleRound = async (roundObj) => {
    const trn = tournaments.find((t) => t.id === roundObj.tournamentId);
    const crs = courses.find((c) => c.id === trn?.courseId);
    const defaultPar = crs ? (gender === 'M' ? crs.menPar : crs.womenPar) : 72;
    const rNum = Number(roundObj.roundNum) || 1;
    const inferredRoundDate =
      roundObj.roundDate ||
      (rNum > 1 && trn?.endDate ? trn.endDate : trn?.startDate || '');

    const entry = {
      id: `rd-${gender.toLowerCase()}-${Date.now()}`,
      gender,
      season: trn?.season || selectedSeason,
      term: trn?.term || 'FALL',
      tournamentId: roundObj.tournamentId,
      playerId: roundObj.playerId,
      roundNum: rNum,
      roundDate: inferredRoundDate,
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
              {renderLucideIcon(Flag, 'w-5 h-5 text-white')}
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
                {renderLucideIcon(Search, 'h-3.5 w-3.5')}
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
                renderLucideIcon(Cloud, 'w-4 h-4 text-emerald-400 shrink-0')
              ) : cloudStatus === 'syncing' ? (
                renderLucideIcon(RefreshCw, 'w-4 h-4 animate-spin text-amber-400 shrink-0')
              ) : (
                renderLucideIcon(CloudOff, 'w-4 h-4 text-rose-400 shrink-0')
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
                {renderLucideIcon(Home, 'w-4 h-4 text-amber-400')}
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
                    {renderLucideIcon(nav.icon, 'w-3.5 h-3.5')}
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
              {renderLucideIcon(CheckCircle2, 'h-4 w-4 text-amber-700')}
              {statusBanner}
            </span>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
              className="text-amber-800 hover:text-amber-950 p-0.5 cursor-pointer"
            >
              {renderLucideIcon(X, 'h-3.5 w-3.5')}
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
                {renderLucideIcon(X, 'h-4 w-4')}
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
            seasonRoster={seasonRoster}
            genderRoster={genderRoster}
            seasonComps={seasonComps}
            genderCompetitions={genderCompetitions}
            genderSeries={genderSeries}
            courses={courses}
            masterSection={masterSection}
            setMasterSection={setMasterSection}
            onSaveWrestler={persistRosterItem}
            onCommitBulkRoster={commitParsedRosterRows}
            onCarryOverReturners={carryOverReturningWrestlers}
            onMergeAthletes={mergeDuplicateAthletes}
            onDeleteWrestler={deleteRosterItem}
            onSaveComp={persistCompetitionItem}
            onReorderComp={reorderSameDayCompetition}
            onCommitBulkSchedule={commitBulkScheduleRows}
            onMergeSeries={mergeCanonicalSeries}
            onDeleteComp={deleteCompetitionItem}
            onAddCourse={handleAddCourse}
            onSaveSeason={persistSeasonItem}
            onNotify={setStatusBanner}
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
              {renderLucideIcon(ExternalLink, 'h-3.5 w-3.5')}
            </a>
          </div>
        </footer>
      )}
    </div>
  );
}

// ============================================================================
// 4. FIVE-PILLAR COMMAND HUB LANDING PAGE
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
  const pillars = [
    {
      id: 'master',
      step: 'PILLAR 1',
      title: 'Master Data & Schedule',
      subtitle: '7-Field Roster, Courses & Canonical Tournaments',
      description:
        'Manage Name, Class, Height, Hometown, High School, Major, and Pronunciation, plus tab-separated Sheets imports, courses, and tournament series.',
      icon: Database,
      metric: `${seasonRoster.length} Golfers • ${seasonComps.length} Tournaments`,
      actionLabel: 'Open Master Data'
    },
    {
      id: 'ingest',
      step: 'PILLAR 2',
      title: 'Tournament & Round Ingestion',
      subtitle: 'Scoreboard Paste, XML & Count 4-of-5 Lineup Parser',
      description:
        'Paste Clippd/Golfstat scoreboards or SIDEARM XML files with automatic Team vs. Individual tagging and par-relative scoring.',
      icon: Upload,
      metric: `${seasonRounds.length} Rounds Ingested`,
      actionLabel: 'Open Tournament Ingestion'
    },
    {
      id: 'boxscores',
      step: 'PILLAR 3',
      title: 'Event Scorecards & Recaps',
      subtitle: 'Round-by-Round Tournament Leaderboards & Sidearm HTML',
      description:
        'View and export round-by-round team and individual tournament scorecards with counted scores and to-par totals for gettysburgsports.com.',
      icon: ClipboardList,
      metric: `${seasonComps.length} Tournaments • ${golfStats.parOrBetterCount} Par-or-Better Rds`,
      actionLabel: 'Open Event Scorecards'
    },
    {
      id: 'stats',
      step: 'PILLAR 4',
      title: 'Season & Career Compiler',
      subtitle: 'Scoring Averages, Low Rounds & InDesign Tab Exports',
      description:
        'Compile one-step season and career statistical tables with Fall/Spring splits and plain-text tab-delimited InDesign exports.',
      icon: Layers,
      metric: `Avg: ${golfStats.scoringAvg} • Low: ${golfStats.lowRound ? golfStats.lowRound.strokes : '—'}`,
      actionLabel: 'Open Season & Career Stats'
    },
    {
      id: 'records',
      step: 'PILLAR 5',
      title: 'Record Book & Leaderboards',
      subtitle: 'All-Time Top-10 Individual & Team Scoring Lists',
      description:
        'Explore separate Men’s and Women’s all-time low 18/36/54-hole rounds, team low rounds, and single-season/career scoring average records.',
      icon: BookOpen,
      metric: `${gender === 'M' ? "Men's" : "Women's"} All-Time Top-10`,
      actionLabel: 'Open Record Book'
    }
  ];

  return (
    <div className="space-y-6">
      {/* SEASON SNAPSHOT BAR */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active {gender === 'M' ? "Men's" : "Women's"} Season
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
              </select>

              <div className="flex items-center rounded-md border border-slate-300 overflow-hidden text-xs font-bold">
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
                ({seasonComps.length} Events)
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
            {renderLucideIcon(Users, 'h-3.5 w-3.5')}
            Manage Roster
          </button>
          <button
            type="button"
            onClick={() => onOpenPillar('ingest')}
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-md transition cursor-pointer"
          >
            {renderLucideIcon(Upload, 'h-3.5 w-3.5')}
            Ingest Rounds
          </button>
        </div>
      </div>

      {/* 5-PILLAR CARD GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {pillars.map((p) => (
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
                  {gender === 'M' ? "Men's Golf" : "Women's Golf"}
                </span>
              </div>

              <div className="p-5 space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-center shrink-0">
                    {renderLucideIcon(p.icon, 'h-5 w-5')}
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
                {renderLucideIcon(ArrowRight, 'h-3.5 w-3.5')}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 5. PILLAR 1: MASTER DATA & SCHEDULE SECTION (1-FOR-1 WRESTLING LAYOUT)
// ============================================================================
function MasterDataSection({
  gender,
  seasons,
  selectedSeason,
  setSelectedSeason,
  seasonRoster,
  genderRoster,
  seasonComps,
  genderCompetitions,
  genderSeries,
  courses,
  masterSection,
  setMasterSection,
  onSaveWrestler,
  onCommitBulkRoster,
  onCarryOverReturners,
  onMergeAthletes,
  onDeleteWrestler,
  onSaveComp,
  onReorderComp,
  onCommitBulkSchedule,
  onMergeSeries,
  onDeleteComp,
  onAddCourse,
  onSaveSeason,
  onNotify
}) {
  // 7-field individual golfer form state (matches Wrestling's 8-field form minus Weight)
  const [name, setName] = useState('');
  const [classYear, setClassYear] = useState('Fr.');
  const [height, setHeight] = useState('');
  const [hometown, setHometown] = useState('');
  const [highSchool, setHighSchool] = useState('');
  const [major, setMajor] = useState('');
  const [pronunciation, setPronunciation] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [overrideLinkId, setOverrideLinkId] = useState('');

  const [bulkLines, setBulkLines] = useState('');
  const [pendingPasteQueue, setPendingPasteQueue] = useState(null);
  const [rosterSearch, setRosterSearch] = useState('');

  // Carry-Over & Merge Athlete Modals
  const [showCarryOverModal, setShowCarryOverModal] = useState(false);
  const [carryOverSourceSeason, setCarryOverSourceSeason] = useState('');
  const [carryOverSelectedIds, setCarryOverSelectedIds] = useState([]);
  const [carryOverBumpClass, setCarryOverBumpClass] = useState(true);

  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergePrimaryId, setMergePrimaryId] = useState('');
  const [mergeDuplicateId, setMergeDuplicateId] = useState('');

  // Schedule form state (All events assumed Tournament)
  const [editingCompId, setEditingCompId] = useState('');
  const [compDate, setCompDate] = useState('');
  const [compEndDate, setCompEndDate] = useState('');
  const [totalRounds, setTotalRounds] = useState(1);
  const [compName, setCompName] = useState('');
  const [term, setTerm] = useState('FALL');
  const [locationType, setLocationType] = useState('neutral');
  const [venue, setVenue] = useState('');
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [isConference, setIsConference] = useState(false);
  const [isPostseason, setIsPostseason] = useState(false);
  const [overrideSeriesId, setOverrideSeriesId] = useState('');

  // Bulk Schedule Paste state
  const [bulkScheduleLines, setBulkScheduleLines] = useState('');
  const [pendingScheduleQueue, setPendingScheduleQueue] = useState(null);

  // Merge Event Series modal state
  const [showSeriesMergeModal, setShowSeriesMergeModal] = useState(false);
  const [seriesPrimaryId, setSeriesPrimaryId] = useState('');
  const [seriesDuplicateId, setSeriesDuplicateId] = useState('');

  // Course Registry form state
  const [courseForm, setCourseForm] = useState({
    name: '',
    city: '',
    menPar: 72,
    menYardage: '',
    womenPar: 72,
    womenYardage: ''
  });

  // Season form state
  const [newSeasonId, setNewSeasonId] = useState('');

  const singleMatchPreview = useMemo(() => {
    if (!name.trim()) return null;
    return resolveAthleteIdentity(name, genderRoster);
  }, [name, genderRoster]);

  const singleSeriesPreview = useMemo(() => {
    if (!compName.trim()) return null;
    return resolveCanonicalEventSeries(compName, genderSeries);
  }, [compName, genderSeries]);

  const seriesUsageCounts = useMemo(() => {
    const counts = {};
    for (const c of genderCompetitions) {
      if (c.canonicalEventId) {
        counts[c.canonicalEventId] = (counts[c.canonicalEventId] || 0) + 1;
      }
    }
    return counts;
  }, [genderCompetitions]);

  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return seasonRoster;
    return seasonRoster.filter(
      (w) =>
        String(w.name || '').toLowerCase().includes(q) ||
        String(w.hometown || '').toLowerCase().includes(q) ||
        String(w.highSchool || '').toLowerCase().includes(q) ||
        String(w.major || '').toLowerCase().includes(q)
    );
  }, [seasonRoster, rosterSearch]);

  const availableCarryOverWrestlers = useMemo(() => {
    const src =
      carryOverSourceSeason ||
      seasons.find((s) => s.seasonId !== selectedSeason)?.seasonId ||
      '';
    if (!src) return [];
    return genderRoster
      .filter(
        (w) =>
          Array.isArray(w.seasons) &&
          w.seasons.includes(src) &&
          !(w.seasons || []).includes(selectedSeason)
      )
      .sort((a, b) => getSortLastName(a.name).localeCompare(getSortLastName(b.name)));
  }, [genderRoster, seasons, selectedSeason, carryOverSourceSeason]);

  function openCarryOverDialog() {
    const defaultSrc = seasons.find((s) => s.seasonId !== selectedSeason)?.seasonId || '';
    setCarryOverSourceSeason(defaultSrc);
    const eligible = genderRoster
      .filter(
        (w) =>
          Array.isArray(w.seasons) &&
          w.seasons.includes(defaultSrc) &&
          !(w.seasons || []).includes(selectedSeason)
      )
      .map((w) => w.id);
    setCarryOverSelectedIds(eligible);
    setShowCarryOverModal(true);
  }

  function loadWrestlerIntoForm(w) {
    setName(w.name || '');
    setClassYear(w.displayClassYear || w.classYear || 'Fr.');
    setHeight(w.height || '');
    setHometown(w.hometown || '');
    setHighSchool(w.highSchool || '');
    setMajor(w.major || '');
    setPronunciation(w.pronunciation || '');
    setAliasesInput((w.aliases || []).join(', '));
    setOverrideLinkId(w.id);
  }

  async function handleWrestlerSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const resolved = overrideLinkId
      ? { athlete: genderRoster.find((r) => r.id === overrideLinkId) }
      : resolveAthleteIdentity(name, genderRoster);
    const existing = resolved?.athlete || null;
    const mergedSeasons = Array.from(new Set([...(existing?.seasons || []), selectedSeason]));
    const extraAliases = aliasesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await onSaveWrestler({
      ...(existing || {}),
      id: existing?.id || slugifyId(`plr_${gender.toLowerCase()}`, name),
      name: existing?.name || name.trim(),
      classYear,
      height: height.trim(),
      hometown: hometown.trim(),
      highSchool: highSchool.trim(),
      major: major.trim(),
      pronunciation: pronunciation.trim(),
      seasons: mergedSeasons,
      aliases: [...(existing?.aliases || []), ...extraAliases, name.trim()]
    });
    setName('');
    setHeight('');
    setHometown('');
    setHighSchool('');
    setMajor('');
    setPronunciation('');
    setAliasesInput('');
    setOverrideLinkId('');
  }

  async function handlePrepareBulkPaste() {
    const lines = String(bulkLines || '')
      .replace(/\r/g, '')
      .split('\n')
      .filter((line) => line.trim().length > 0);
    if (!lines.length) return;

    const staged = [];
    lines.forEach((line, idx) => {
      const cols = line.includes('\t')
        ? line.split('\t')
        : line.includes('|')
        ? line.split('|')
        : line.split(',');

      const rawName = (cols[0] || '').trim();
      if (!rawName) return;

      if (
        idx === 0 &&
        /^(name|golfer|player|athlete|full\s*name)$/i.test(rawName) &&
        /^(class|yr|year|ht|height|hometown)/i.test((cols[1] || '').trim())
      ) {
        return;
      }

      const identity = resolveAthleteIdentity(rawName, genderRoster);
      staged.push({
        key: `${idx}_${rawName}`,
        name: rawName,
        classYear: (cols[1] || '').trim() || 'Fr.',
        height: (cols[2] || '').trim(),
        hometown: (cols[3] || '').trim(),
        highSchool: (cols[4] || '').trim(),
        major: (cols[5] || '').trim(),
        pronunciation: (cols[6] || '').trim(),
        matchType: identity.matchType,
        matchedAthlete: identity.athlete,
        linkToAthleteId: identity.athlete?.id || ''
      });
    });

    if (!staged.length) return;
    const hasFuzzy = staged.some((r) => r.matchType === 'fuzzy');
    if (hasFuzzy) {
      setPendingPasteQueue(staged);
    } else {
      await onCommitBulkRoster(staged);
      setBulkLines('');
    }
  }

  function handleExportRoster(format) {
    if (!filteredRoster.length) return;
    const headers = [
      'Name',
      'Class',
      'Height',
      'Hometown',
      'High School',
      'Major',
      'Pronunciation'
    ];
    const sep = format === 'csv' ? ',' : '\t';
    const enc = (v) =>
      format === 'csv' ? `"${String(v ?? '').replace(/"/g, '""')}"` : String(v ?? '');
    const rows = [
      headers.map(enc).join(sep),
      ...filteredRoster.map((w) =>
        [
          w.name,
          w.displayClassYear || '',
          w.height || '',
          w.hometown || '',
          w.highSchool || '',
          w.major || '',
          w.pronunciation || ''
        ]
          .map(enc)
          .join(sep)
      )
    ].join('\n');
    downloadTextFile(
      `gettysburg_${gender === 'M' ? 'mgolf' : 'wgolf'}_roster_${selectedSeason}.${format}`,
      rows,
      format === 'csv' ? 'text/csv;charset=utf-8;' : 'text/plain;charset=utf-8;'
    );
    onNotify?.(`Exported ${filteredRoster.length} golfers (${format.toUpperCase()}).`);
  }

  function loadCompIntoForm(c) {
    setEditingCompId(c.id || '');
    setCompDate(c.startDate || '');
    setCompEndDate(c.endDate || c.startDate || '');
    setTotalRounds(Number(c.totalRounds) || 1);
    setCompName(c.name || '');
    setTerm(c.term || 'FALL');
    setLocationType(c.locationType || 'neutral');
    setVenue(c.venue || '');
    setCourseId(c.courseId || courses[0]?.id || '');
    setIsConference(Boolean(c.isConference));
    setIsPostseason(Boolean(c.isPostseason));
    setOverrideSeriesId(c.canonicalEventId || '');
  }

  function resetCompForm() {
    setEditingCompId('');
    setCompDate('');
    setCompEndDate('');
    setTotalRounds(1);
    setCompName('');
    setTerm('FALL');
    setLocationType('neutral');
    setVenue('');
    setCourseId(courses[0]?.id || '');
    setIsConference(false);
    setIsPostseason(false);
    setOverrideSeriesId('');
  }

  async function handleCompSubmit(e) {
    e.preventDefault();
    if (!compName.trim()) return;
    const existingComp = editingCompId
      ? seasonComps.find((c) => c.id === editingCompId) ||
        genderCompetitions.find((c) => c.id === editingCompId) ||
        {}
      : {};
    const resolvedEnd = compEndDate && compEndDate >= compDate ? compEndDate : compDate;
    await onSaveComp(
      {
        ...existingComp,
        ...(editingCompId ? { id: editingCompId } : {}),
        season: selectedSeason,
        startDate: compDate,
        endDate: resolvedEnd,
        totalRounds: Number(totalRounds) || 1,
        name: compName.trim(),
        term: inferTermFromDate(compDate, term),
        locationType,
        venue: venue.trim(),
        courseId,
        isConference,
        isPostseason
      },
      overrideSeriesId || null
    );
    resetCompForm();
  }

  async function handlePrepareBulkSchedule() {
    const lines = String(bulkScheduleLines || '')
      .replace(/\r/g, '')
      .split('\n')
      .filter((l) => l.trim().length > 0);
    if (!lines.length) return;

    const staged = [];
    lines.forEach((line, idx) => {
      const cols = line.includes('\t')
        ? line.split('\t')
        : line.includes('|')
        ? line.split('|')
        : line.split(',');

      const col0 = (cols[0] || '').trim();
      const col1 = (cols[1] || '').trim();
      if (!col0 && !col1) return;

      if (
        idx === 0 &&
        /^(date|day|dates)$/i.test(col0) &&
        /^(event|tournament|meet|title|name)/i.test(col1)
      ) {
        return;
      }

      const rawDate = col0;
      const rawEvent = col1 || col0;
      const rawSite = (cols[2] || '').trim().toLowerCase();
      const venueCol = (cols[3] || '').trim();
      const termCol = (cols[4] || '').trim();
      const roundsCol = (cols[5] || '').trim();
      const ccCol = (cols[6] || '').trim().toLowerCase();
      const postCol = (cols[7] || '').trim().toLowerCase();

      let inferredSite = 'neutral';
      if (rawSite.startsWith('h')) inferredSite = 'home';
      else if (rawSite.startsWith('a')) inferredSite = 'away';
      else if (rawSite.startsWith('n')) inferredSite = 'neutral';

      const { startDate: normStart, endDate: normEnd } = parseScheduleDateSpan(
        rawDate,
        selectedSeason
      );
      const parsedRounds = Number(String(roundsCol).replace(/[^0-9]/g, ''));
      const inferredRounds =
        parsedRounds >= 1 && parsedRounds <= 4
          ? parsedRounds
          : normEnd && normStart && normEnd !== normStart
          ? 2
          : 1;

      const isConf =
        ['y', 'yes', 'true', '1', 'cc', 'conf'].includes(ccCol) ||
        /centennial/i.test(rawEvent);
      const isPost =
        ['y', 'yes', 'true', '1', 'post'].includes(postCol) ||
        /(championship|regional|ncaa)/i.test(rawEvent);

      const resolvedSeries = resolveCanonicalEventSeries(rawEvent, genderSeries);
      staged.push({
        key: `${idx}_${rawEvent}`,
        startDate: normStart,
        endDate: normEnd,
        totalRounds: inferredRounds,
        name: rawEvent,
        locationType: inferredSite,
        venue: venueCol,
        term: inferTermFromDate(normStart, termCol),
        isConference: isConf,
        isPostseason: isPost,
        matchType: resolvedSeries.matchType,
        matchedSeries: resolvedSeries.series,
        canonicalTitle: resolvedSeries.canonicalTitle,
        linkToSeriesId: resolvedSeries.series?.id || ''
      });
    });

    if (!staged.length) return;
    if (staged.some((r) => r.matchType === 'fuzzy')) {
      setPendingScheduleQueue(staged);
    } else {
      await onCommitBulkSchedule(staged);
      setBulkScheduleLines('');
    }
  }

  async function handleSeasonSubmit(e) {
    e.preventDefault();
    if (!newSeasonId.trim()) return;
    await onSaveSeason({
      seasonId: newSeasonId.trim(),
      label: newSeasonId.trim(),
      isActive: false
    });
    setNewSeasonId('');
  }

  return (
    <div className="space-y-5">
      {/* PILLAR TOOLBAR WITH SEASON SELECTOR + SUB-TABS (EXACT WRESTLING MATCH) */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'roster', label: `Season Roster (${seasonRoster.length})`, icon: Users },
            { id: 'schedule', label: `Schedule & Events (${seasonComps.length})`, icon: Calendar },
            { id: 'courses', label: `Courses & Tees (${courses.length})`, icon: MapPin },
            { id: 'seasons', label: `Seasons (${seasons.length})`, icon: Flag }
          ].map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setMasterSection(sub.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
                masterSection === sub.id
                  ? 'bg-emerald-950 text-white border-emerald-950'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {renderLucideIcon(sub.icon, 'h-4 w-4')}
              {sub.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase text-slate-500">
            {gender === 'M' ? "Men's" : "Women's"} Season:
          </span>
          <select
            value={selectedSeason}
            onChange={(e) => setSelectedSeason(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs sm:text-sm font-bold text-emerald-950"
          >
            {seasons.map((s) => (
              <option key={s.seasonId} value={s.seasonId}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ================================================================= */}
      {/* ROSTER SUB-SECTION                                                */}
      {/* ================================================================= */}
      {masterSection === 'roster' && (
        <>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <strong className="text-slate-900">Cross-Season Identity Linking:</strong>{' '}
              {gender === 'M' ? "Men's" : "Women's"} golfers keep one permanent career ID across
              seasons while tracking per-season class snapshots.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openCarryOverDialog}
                className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold px-3 py-1.5 rounded-md transition cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5 text-amber-700" />
                Carry Over Returners
              </button>
              <button
                type="button"
                onClick={() => {
                  setMergePrimaryId(genderRoster[0]?.id || '');
                  setMergeDuplicateId(genderRoster[1]?.id || '');
                  setShowMergeModal(true);
                }}
                disabled={genderRoster.length < 2}
                className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 border border-slate-300 text-xs font-bold px-3 py-1.5 rounded-md transition cursor-pointer"
              >
                <GitMerge className="h-3.5 w-3.5" />
                Merge Duplicate Athlete
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              {/* 7-Column Tab-Separated Excel/Sheets Bulk Paste */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                    Paste Roster from Excel / Sheets
                  </h2>
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                    7-COL TSV
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Copy 7 columns directly from Excel/Sheets (automatically matches returning
                  golfers across seasons):
                </p>
                <div className="bg-slate-900 text-amber-300 rounded-md px-2.5 py-2 text-[11px] font-mono overflow-x-auto whitespace-nowrap">
                  Name &rarr; Class &rarr; Ht &rarr; Hometown &rarr; High School &rarr; Major
                  &rarr; Pronunciation
                </div>
                <textarea
                  rows={5}
                  value={bulkLines}
                  onChange={(e) => setBulkLines(e.target.value)}
                  placeholder={
                    'Daniel Casanta\tSr.\t5-11\tSouthbury, Conn.\tPomperaug\tBusiness, Organizations & Management\tkuh-SAN-tuh\nPatrick Kilcoyne\tJr.\t6-0\tBelmont, Mass.\tBelmont Hill\tEconomics\tkill-COYN'
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono whitespace-pre overflow-x-auto"
                />
                <button
                  type="button"
                  onClick={handlePrepareBulkPaste}
                  className="w-full bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
                >
                  Import &amp; Link Rows to {selectedSeason}
                </button>
              </div>

              {/* Single Golfer Add / Edit Form */}
              <form
                onSubmit={handleWrestlerSubmit}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Add / Edit Single Golfer ({selectedSeason})
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setOverrideLinkId('');
                    }}
                    placeholder="e.g., Daniel Casanta"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  {singleMatchPreview && singleMatchPreview.athlete && (
                    <div className="mt-1.5 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] text-emerald-950 flex items-center justify-between gap-2">
                      <span>
                        {singleMatchPreview.matchType === 'exact'
                          ? 'Linked to existing athlete:'
                          : 'Possible returning athlete:'}{' '}
                        <strong>{singleMatchPreview.athlete.name}</strong> (
                        {(singleMatchPreview.athlete.seasons || []).join(', ')})
                      </span>
                      {singleMatchPreview.matchType === 'fuzzy' && (
                        <button
                          type="button"
                          onClick={() => {
                            setOverrideLinkId(singleMatchPreview.athlete.id);
                            loadWrestlerIntoForm(singleMatchPreview.athlete);
                          }}
                          className="underline font-bold text-emerald-800 shrink-0 cursor-pointer"
                        >
                          Use Profile
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Class</label>
                    <select
                      value={classYear}
                      onChange={(e) => setClassYear(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    >
                      {['Fr.', 'So.', 'Jr.', 'Sr.', 'Gr.'].map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Height</label>
                    <input
                      type="text"
                      value={height}
                      onChange={(e) => setHeight(e.target.value)}
                      placeholder="5-11"
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Hometown</label>
                    <input
                      type="text"
                      value={hometown}
                      onChange={(e) => setHometown(e.target.value)}
                      placeholder="Southbury, Conn."
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      High School
                    </label>
                    <input
                      type="text"
                      value={highSchool}
                      onChange={(e) => setHighSchool(e.target.value)}
                      placeholder="Pomperaug"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Major</label>
                    <input
                      type="text"
                      value={major}
                      onChange={(e) => setMajor(e.target.value)}
                      placeholder="Economics"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Pronunciation
                    </label>
                    <input
                      type="text"
                      value={pronunciation}
                      onChange={(e) => setPronunciation(e.target.value)}
                      placeholder="kuh-SAN-tuh"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Extra Scoreboard Aliases (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={aliasesInput}
                    onChange={(e) => setAliasesInput(e.target.value)}
                    placeholder="Optional spelling variants"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
                >
                  Save Golfer
                </button>
              </form>
            </div>

            {/* 7-Field Roster Table + TXT/TSV/CSV Export Bar */}
            <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                    {selectedSeason} {gender === 'M' ? "Men's" : "Women's"} Roster (
                    {filteredRoster.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any row to edit &bull; Career Athletes in DB: {genderRoster.length}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-44">
                    <input
                      type="text"
                      value={rosterSearch}
                      onChange={(e) => setRosterSearch(e.target.value)}
                      placeholder="Filter roster..."
                      className="w-full rounded-md border border-slate-300 pl-7 pr-2.5 py-1.5 text-xs"
                    />
                    <span className="absolute left-2 top-2 text-slate-400">
                      <Search className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleExportRoster('txt')}
                    className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold px-2.5 py-1.5 rounded-md cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportRoster('tsv')}
                    className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold px-2.5 py-1.5 rounded-md cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    TSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportRoster('csv')}
                    className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold px-2.5 py-1.5 rounded-md cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 uppercase text-slate-500">
                      <th className="py-2 px-2 text-left">Name</th>
                      <th className="py-2 px-1.5 text-center">Class</th>
                      <th className="py-2 px-1.5 text-center">Ht</th>
                      <th className="py-2 px-2 text-left">Hometown</th>
                      <th className="py-2 px-2 text-left">High School</th>
                      <th className="py-2 px-2 text-left">Major</th>
                      <th className="py-2 px-2 text-left">Pronunciation</th>
                      <th className="py-2 px-1.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRoster.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-slate-500">
                          No golfers added for {selectedSeason} yet.
                        </td>
                      </tr>
                    ) : (
                      filteredRoster.map((w) => (
                        <tr
                          key={w.id}
                          onClick={() => loadWrestlerIntoForm(w)}
                          className="hover:bg-emerald-50/50 cursor-pointer"
                        >
                          <td className="py-2.5 px-2 font-bold text-slate-900 whitespace-nowrap">
                            {w.name}
                            {(w.seasons || []).length > 1 && (
                              <span
                                className="ml-1.5 text-[10px] font-bold bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded"
                                title={`Seasons: ${w.seasons.join(', ')}`}
                              >
                                {w.seasons.length}Y
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-1.5 text-center text-slate-600">
                            {w.displayClassYear || '—'}
                          </td>
                          <td className="py-2.5 px-1.5 text-center text-slate-600 whitespace-nowrap">
                            {w.height || '—'}
                          </td>
                          <td className="py-2.5 px-2 text-slate-700">{w.hometown || '—'}</td>
                          <td className="py-2.5 px-2 text-slate-600">{w.highSchool || '—'}</td>
                          <td className="py-2.5 px-2 text-slate-600">{w.major || '—'}</td>
                          <td className="py-2.5 px-2 italic text-slate-500">
                            {w.pronunciation || '—'}
                          </td>
                          <td
                            className="py-2.5 px-1.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onDeleteWrestler(w.id)}
                              className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-semibold px-1.5 py-1 rounded hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* SCHEDULE SUB-SECTION (ALL EVENTS ASSUMED TOURNAMENT)              */}
      {/* ================================================================= */}
      {masterSection === 'schedule' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <strong className="text-slate-900">Canonical Tournament Series:</strong> Annual
              tournaments link automatically across seasons ({genderSeries.length} canonical series
              tracked).
            </div>
            <button
              type="button"
              onClick={() => {
                setSeriesPrimaryId(genderSeries[0]?.id || '');
                setSeriesDuplicateId(genderSeries[1]?.id || '');
                setShowSeriesMergeModal(true);
              }}
              disabled={genderSeries.length < 2}
              className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 border border-slate-300 text-xs font-bold px-3 py-1.5 rounded-md transition cursor-pointer"
            >
              <GitMerge className="h-3.5 w-3.5" />
              Merge Tournament Series
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              {/* Mass Schedule Importer */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                    Mass Schedule Importer
                  </h2>
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                    TSV / TAB
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Paste rows from Excel/Sheets (supports multi-day ranges like{' '}
                  <code className="font-mono bg-slate-100 px-1">9/12-13/2026</code> and 1–3 rounds):
                </p>
                <div className="bg-slate-900 text-amber-300 rounded-md px-2.5 py-2 text-[11px] font-mono overflow-x-auto whitespace-nowrap">
                  Date(s) &rarr; Tournament &rarr; Site &rarr; Venue/Course &rarr; Term &rarr;
                  Rds &rarr; CC &rarr; Post
                </div>
                <textarea
                  rows={5}
                  value={bulkScheduleLines}
                  onChange={(e) => setBulkScheduleLines(e.target.value)}
                  placeholder={
                    '9/12-13/2026\tGettysburg Fall Invitational\tHome\tHanover Country Club\tFall\t2\tNo\tNo\n4/18-20/2027\tCentennial Conference Championship\tNeutral\tWaynesboro Country Club\tSpring\t3\tYes\tYes'
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono whitespace-pre overflow-x-auto"
                />
                <button
                  type="button"
                  onClick={handlePrepareBulkSchedule}
                  className="w-full bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
                >
                  Import &amp; Link Schedule to {selectedSeason}
                </button>
              </div>

              {/* Single Tournament Form */}
              <form
                onSubmit={handleCompSubmit}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {editingCompId
                      ? `Edit Tournament (${selectedSeason})`
                      : `Add Single Tournament (${selectedSeason})`}
                  </h3>
                  {editingCompId && (
                    <button
                      type="button"
                      onClick={resetCompForm}
                      className="text-[11px] font-bold text-slate-500 hover:text-emerald-900 underline cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tournament Name *
                  </label>
                  <input
                    type="text"
                    value={compName}
                    onChange={(e) => {
                      setCompName(e.target.value);
                      setOverrideSeriesId('');
                    }}
                    placeholder="e.g., Gettysburg Fall Invitational"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  {singleSeriesPreview && (
                    <div className="mt-1.5 rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700 space-y-1">
                      <div>
                        Canonical Series:{' '}
                        <strong className="text-emerald-950">
                          {overrideSeriesId
                            ? genderSeries.find((s) => s.id === overrideSeriesId)?.title
                            : singleSeriesPreview.series?.title ||
                              singleSeriesPreview.canonicalTitle}
                        </strong>
                      </div>
                      {genderSeries.length > 0 && (
                        <select
                          value={overrideSeriesId}
                          onChange={(e) => setOverrideSeriesId(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                        >
                          <option value="">
                            Auto: {singleSeriesPreview.series?.title || singleSeriesPreview.canonicalTitle}
                          </option>
                          {genderSeries.map((s) => (
                            <option key={s.id} value={s.id}>
                              Link to: {s.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={compDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCompDate(val);
                        if (!compEndDate || compEndDate < val) {
                          setCompEndDate(val);
                        }
                        if (val) setTerm(inferTermFromDate(val));
                      }}
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={compEndDate}
                      min={compDate || undefined}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCompEndDate(val);
                        if (compDate && val > compDate && totalRounds === 1) {
                          setTotalRounds(2);
                        }
                      }}
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Scheduled Rounds
                    </label>
                    <select
                      value={totalRounds}
                      onChange={(e) => setTotalRounds(Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    >
                      <option value={1}>1 Round (18 Holes)</option>
                      <option value={2}>2 Rounds (36 Holes)</option>
                      <option value={3}>3 Rounds (54 Holes)</option>
                      <option value={4}>4 Rounds (72 Holes)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Term</label>
                    <select
                      value={term}
                      onChange={(e) => setTerm(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    >
                      <option value="FALL">Fall</option>
                      <option value="SPRING">Spring</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Site</label>
                    <select
                      value={locationType}
                      onChange={(e) => setLocationType(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    >
                      <option value="home">Home</option>
                      <option value="away">Away</option>
                      <option value="neutral">Neutral</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Host Course
                    </label>
                    <select
                      value={courseId}
                      onChange={(e) => setCourseId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Venue / City Note
                  </label>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="e.g., Hanover CC / Abbottstown, Pa."
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <div className="flex items-center gap-5 pt-1 text-xs font-semibold text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isConference}
                      onChange={(e) => setIsConference(e.target.checked)}
                    />
                    Centennial Conf.
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPostseason}
                      onChange={(e) => setIsPostseason(e.target.checked)}
                    />
                    Postseason
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
                >
                  {editingCompId ? 'Update Tournament' : `Add Tournament to ${selectedSeason}`}
                </button>
              </form>
            </div>

            <div className="lg:col-span-8 space-y-6">
              {/* Season Schedule Table */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                    {selectedSeason} {gender === 'M' ? "Men's" : "Women's"} Schedule (
                    {seasonComps.length} Tournaments)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any row to edit dates, rounds, course, site, or CC / Postseason flags
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 uppercase text-slate-500">
                        <th className="py-2 px-2 text-left">Date(s)</th>
                        <th className="py-2 px-1.5 text-center">Order</th>
                        <th className="py-2 px-3 text-left">Tournament</th>
                        <th className="py-2 px-3 text-left">Canonical Series</th>
                        <th className="py-2 px-2 text-center">Format</th>
                        <th className="py-2 px-2 text-center">Term</th>
                        <th className="py-2 px-2 text-center">Site</th>
                        <th className="py-2 px-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {seasonComps.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-6 text-center text-slate-500">
                            No scheduled tournaments for {selectedSeason} yet.
                          </td>
                        </tr>
                      ) : (
                        seasonComps.map((c) => {
                          const sameDayGroup = seasonComps.filter(
                            (item) => (item.startDate || '') === (c.startDate || '')
                          );
                          const posInDay = sameDayGroup.findIndex((item) => item.id === c.id);
                          const hasSameDayPeers = sameDayGroup.length > 1;
                          const isEditing = editingCompId === c.id;
                          const rds = Number(c.totalRounds) || 1;
                          return (
                            <tr
                              key={c.id}
                              onClick={() => loadCompIntoForm(c)}
                              className={
                                isEditing
                                  ? 'bg-amber-50/80 cursor-pointer'
                                  : 'hover:bg-emerald-50/50 cursor-pointer'
                              }
                            >
                              <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">
                                {formatTournamentDateRange(c.startDate, c.endDate)}
                              </td>
                              <td
                                className="py-2.5 px-1.5 text-center whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {hasSameDayPeers ? (
                                  <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 rounded px-1.5 py-0.5">
                                    <span className="text-[11px] font-extrabold text-amber-950">
                                      #{posInDay + 1}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={posInDay === 0}
                                      onClick={() => onReorderComp?.(c.id, 'up')}
                                      title="Move earlier on this date"
                                      className="text-slate-700 hover:text-emerald-900 disabled:opacity-30 font-bold px-0.5 cursor-pointer"
                                    >
                                      &uarr;
                                    </button>
                                    <button
                                      type="button"
                                      disabled={posInDay === sameDayGroup.length - 1}
                                      onClick={() => onReorderComp?.(c.id, 'down')}
                                      title="Move later on this date"
                                      className="text-slate-700 hover:text-emerald-900 disabled:opacity-30 font-bold px-0.5 cursor-pointer"
                                    >
                                      &darr;
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-slate-900">
                                {c.name}
                                {c.isConference && (
                                  <span className="ml-2 text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">
                                    CC
                                  </span>
                                )}
                                {c.isPostseason && (
                                  <span className="ml-1.5 text-[10px] font-bold bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">
                                    POST
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                {c.canonicalEventTitle || '—'}
                              </td>
                              <td className="py-2.5 px-2 text-center font-bold text-emerald-900 whitespace-nowrap">
                                {rds}R ({rds * 18})
                              </td>
                              <td className="py-2.5 px-2 text-center text-slate-600">
                                {c.term || 'FALL'}
                              </td>
                              <td className="py-2.5 px-2 text-center uppercase text-slate-600">
                                {c.locationType || 'neutral'}
                              </td>
                              <td
                                className="py-2.5 px-2 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingCompId === c.id) resetCompForm();
                                    onDeleteComp(c.id);
                                  }}
                                  className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-semibold px-2 py-1 rounded hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Canonical Tournament Series Registry */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
                  Canonical Tournament Series Registry ({genderSeries.length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 uppercase text-slate-500">
                        <th className="py-2 px-3 text-left">Canonical Title</th>
                        <th className="py-2 px-2 text-center">Seasons Logged</th>
                        <th className="py-2 px-3 text-left">Linked Aliases</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {genderSeries.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-4 text-center text-slate-500">
                            Series populate automatically as you add or import schedule tournaments.
                          </td>
                        </tr>
                      ) : (
                        genderSeries.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-bold text-slate-900">{s.title}</td>
                            <td className="py-2 px-2 text-center font-bold text-emerald-900">
                              {seriesUsageCounts[s.id] || 0}
                            </td>
                            <td className="py-2 px-3 text-slate-500">
                              {(s.aliases || []).join(', ')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* COURSES & TEES SUB-SECTION                                        */}
      {/* ================================================================= */}
      {masterSection === 'courses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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
            className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
          >
            <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
              Add Course &amp; Tee-Set Profile
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Course Name *</label>
              <input
                type="text"
                required
                value={courseForm.name}
                onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                placeholder="e.g., Hanover Country Club"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">City, State</label>
              <input
                type="text"
                value={courseForm.city}
                onChange={(e) => setCourseForm({ ...courseForm, city: e.target.value })}
                placeholder="Abbottstown, PA"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Men&apos;s Par</label>
                <input
                  type="number"
                  value={courseForm.menPar}
                  onChange={(e) => setCourseForm({ ...courseForm, menPar: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Men&apos;s Yardage
                </label>
                <input
                  type="number"
                  placeholder="6580"
                  value={courseForm.menYardage}
                  onChange={(e) => setCourseForm({ ...courseForm, menYardage: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Women&apos;s Par
                </label>
                <input
                  type="number"
                  value={courseForm.womenPar}
                  onChange={(e) => setCourseForm({ ...courseForm, womenPar: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Women&apos;s Yardage
                </label>
                <input
                  type="number"
                  placeholder="5810"
                  value={courseForm.womenYardage}
                  onChange={(e) => setCourseForm({ ...courseForm, womenYardage: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-sm py-2.5 rounded-md transition cursor-pointer"
            >
              Save Course Profile
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900 mb-4">
              Shared Course &amp; Tee-Set Registry ({courses.length})
            </h2>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-slate-500">
                  <th className="py-2 px-3 text-left">Course</th>
                  <th className="py-2 px-3 text-left">Location</th>
                  <th className="py-2 px-3 text-center">Men&apos;s Par / Yds</th>
                  <th className="py-2 px-3 text-center">Women&apos;s Par / Yds</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-bold text-slate-900">{c.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{c.city || '—'}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-emerald-900">
                      Par {c.menPar} {c.menYardage ? `(${c.menYardage} yds)` : ''}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-amber-800">
                      Par {c.womenPar} {c.womenYardage ? `(${c.womenYardage} yds)` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SEASONS SUB-SECTION                                               */}
      {/* ================================================================= */}
      {masterSection === 'seasons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSeasonSubmit}
            className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
          >
            <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
              Add Season
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Season ID (e.g., 2027-28) *
              </label>
              <input
                type="text"
                value={newSeasonId}
                onChange={(e) => setNewSeasonId(e.target.value)}
                placeholder="2027-28"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-sm py-2.5 rounded-md transition cursor-pointer"
            >
              Save Season
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900 mb-4">
              Configured Seasons
            </h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 px-3 text-left">Season</th>
                  <th className="py-2 px-3 text-left">Academic Splits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {seasons.map((s) => (
                  <tr key={s.seasonId}>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{s.label}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">Fall &amp; Spring</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODALS: FUZZY ROSTER, FUZZY SCHEDULE, CARRY-OVER, MERGE           */}
      {/* ================================================================= */}
      {pendingPasteQueue && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full p-5 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-emerald-950">
                  Confirm Cross-Season Athlete Matches ({selectedSeason})
                </h3>
                <p className="text-xs text-slate-500">
                  Review probable returning golfers before saving to prevent duplicate career IDs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingPasteQueue(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 px-2 text-left">Pasted Name</th>
                    <th className="py-2 px-2 text-center">Class</th>
                    <th className="py-2 px-2 text-left">Identity Resolution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingPasteQueue.map((row, idx) => (
                    <tr key={row.key}>
                      <td className="py-2 px-2 font-bold text-slate-900">{row.name}</td>
                      <td className="py-2 px-2 text-center text-slate-600">
                        {row.classYear || '—'}
                      </td>
                      <td className="py-2 px-2">
                        <select
                          value={row.linkToAthleteId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPendingPasteQueue((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, linkToAthleteId: val } : item
                              )
                            );
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          <option value="">Create New Career Athlete ({row.name})</option>
                          {genderRoster.map((a) => (
                            <option key={a.id} value={a.id}>
                              Link to {a.name} ({(a.seasons || []).join(', ')})
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setPendingPasteQueue(null)}
                className="px-3.5 py-2 rounded-md text-xs font-bold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onCommitBulkRoster(pendingPasteQueue);
                  setPendingPasteQueue(null);
                  setBulkLines('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold bg-emerald-900 hover:bg-emerald-800 text-white cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Confirm &amp; Import Roster
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingScheduleQueue && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full p-5 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-emerald-950">
                  Confirm Canonical Tournament Series ({selectedSeason})
                </h3>
                <p className="text-xs text-slate-500">
                  Link recurring tournaments to existing career series.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingScheduleQueue(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 px-2 text-left">Date</th>
                    <th className="py-2 px-2 text-left">Pasted Tournament</th>
                    <th className="py-2 px-2 text-left">Canonical Series</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingScheduleQueue.map((row, idx) => (
                    <tr key={row.key}>
                      <td className="py-2 px-2 text-slate-600 whitespace-nowrap">
                        {formatTournamentDateRange(row.startDate, row.endDate)}
                      </td>
                      <td className="py-2 px-2 font-bold text-slate-900">{row.name}</td>
                      <td className="py-2 px-2">
                        <select
                          value={row.linkToSeriesId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPendingScheduleQueue((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, linkToSeriesId: val } : item
                              )
                            );
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          <option value="">
                            Create New Series: {row.canonicalTitle || row.name}
                          </option>
                          {genderSeries.map((s) => (
                            <option key={s.id} value={s.id}>
                              Link to: {s.title}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setPendingScheduleQueue(null)}
                className="px-3.5 py-2 rounded-md text-xs font-bold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const queueSnapshot = [...pendingScheduleQueue];
                  setPendingScheduleQueue(null);
                  setBulkScheduleLines('');
                  await onCommitBulkSchedule(queueSnapshot);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold bg-emerald-900 hover:bg-emerald-800 text-white cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Confirm &amp; Import Schedule
              </button>
            </div>
          </div>
        </div>
      )}

      {showCarryOverModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-5 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-emerald-950">
                Carry Over Returning Golfers to {selectedSeason}
              </h3>
              <button
                type="button"
                onClick={() => setShowCarryOverModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">From Season:</span>
                <select
                  value={carryOverSourceSeason}
                  onChange={(e) => {
                    const nextSrc = e.target.value;
                    setCarryOverSourceSeason(nextSrc);
                    const nextIds = genderRoster
                      .filter(
                        (w) =>
                          Array.isArray(w.seasons) &&
                          w.seasons.includes(nextSrc) &&
                          !(w.seasons || []).includes(selectedSeason)
                      )
                      .map((w) => w.id);
                    setCarryOverSelectedIds(nextIds);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1 font-bold"
                >
                  {seasons
                    .filter((s) => s.seasonId !== selectedSeason)
                    .map((s) => (
                      <option key={s.seasonId} value={s.seasonId}>
                        {s.label}
                      </option>
                    ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={carryOverBumpClass}
                  onChange={(e) => setCarryOverBumpClass(e.target.checked)}
                />
                Advance Class Year (Fr. &rarr; So., etc.)
              </label>
            </div>

            <div className="overflow-y-auto flex-1 border border-slate-200 rounded-lg divide-y divide-slate-100">
              {availableCarryOverWrestlers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No additional golfers available from {carryOverSourceSeason}.
                </div>
              ) : (
                availableCarryOverWrestlers.map((w) => {
                  const checked = carryOverSelectedIds.includes(w.id);
                  return (
                    <label
                      key={w.id}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCarryOverSelectedIds((prev) => [...prev, w.id]);
                            } else {
                              setCarryOverSelectedIds((prev) => prev.filter((id) => id !== w.id));
                            }
                          }}
                        />
                        <strong className="text-slate-900">{w.name}</strong>
                      </span>
                      <span className="text-slate-500">{w.classYear || '—'}</span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCarryOverModal(false)}
                className="px-3.5 py-2 rounded-md text-xs font-bold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!carryOverSelectedIds.length}
                onClick={async () => {
                  await onCarryOverReturners(carryOverSelectedIds, carryOverBumpClass);
                  setShowCarryOverModal(false);
                }}
                className="px-4 py-2 rounded-md text-xs font-bold bg-emerald-900 hover:bg-emerald-800 disabled:opacity-40 text-white cursor-pointer"
              >
                Carry Over {carryOverSelectedIds.length} Golfers
              </button>
            </div>
          </div>
        </div>
      )}

      {showMergeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-emerald-950">
                Merge Duplicate Athlete
              </h3>
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Keep Primary Profile</label>
                <select
                  value={mergePrimaryId}
                  onChange={(e) => setMergePrimaryId(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-2"
                >
                  {genderRoster.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({(a.seasons || []).join(', ')})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Merge &amp; Remove Duplicate
                </label>
                <select
                  value={mergeDuplicateId}
                  onChange={(e) => setMergeDuplicateId(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-2"
                >
                  {genderRoster.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({(a.seasons || []).join(', ')})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="px-3.5 py-2 rounded-md text-xs font-bold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!mergePrimaryId || !mergeDuplicateId || mergePrimaryId === mergeDuplicateId}
                onClick={async () => {
                  await onMergeAthletes(mergePrimaryId, mergeDuplicateId);
                  setShowMergeModal(false);
                }}
                className="px-4 py-2 rounded-md text-xs font-bold bg-emerald-900 hover:bg-emerald-800 disabled:opacity-40 text-white cursor-pointer"
              >
                Merge Profiles
              </button>
            </div>
          </div>
        </div>
      )}

      {showSeriesMergeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-emerald-950">
                Merge Tournament Series
              </h3>
              <button
                type="button"
                onClick={() => setShowSeriesMergeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Keep Canonical Series</label>
                <select
                  value={seriesPrimaryId}
                  onChange={(e) => setSeriesPrimaryId(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-2"
                >
                  {genderSeries.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Merge Variant Series Into Primary
                </label>
                <select
                  value={seriesDuplicateId}
                  onChange={(e) => setSeriesDuplicateId(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-2"
                >
                  {genderSeries.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSeriesMergeModal(false)}
                className="px-3.5 py-2 rounded-md text-xs font-bold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  !seriesPrimaryId || !seriesDuplicateId || seriesPrimaryId === seriesDuplicateId
                }
                onClick={async () => {
                  await onMergeSeries(seriesPrimaryId, seriesDuplicateId);
                  setShowSeriesMergeModal(false);
                }}
                className="px-4 py-2 rounded-md text-xs font-bold bg-emerald-900 hover:bg-emerald-800 disabled:opacity-40 text-white cursor-pointer"
              >
                Merge Series
              </button>
            </div>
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
                  {p.name}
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
                    {formatTournamentDateRange(t.startDate, t.endDate)} &bull;{' '}
                    {crs?.name || 'Course TBD'} &bull; {(Number(t.totalRounds) || 1) * 18} Holes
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
                            {row.player?.name || 'Unknown'}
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
