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
  { id: 'rd-m1', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m1', roundNum: 1, roundDate: '2026-09-12', strokes: 70, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m2', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m2', roundNum: 1, roundDate: '2026-09-12', strokes: 72, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m3', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m3', roundNum: 1, roundDate: '2026-09-12', strokes: 74, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m4', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m1', roundNum: 2, roundDate: '2026-09-13', strokes: 71, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-m5', gender: 'M', season: '2026-27', term: 'FALL', tournamentId: 'trn-m-fall1', playerId: 'plr-m2', roundNum: 2, roundDate: '2026-09-13', strokes: 73, par: 71, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w1', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w1', roundNum: 1, roundDate: '2026-09-19', strokes: 73, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w2', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w2', roundNum: 1, roundDate: '2026-09-19', strokes: 75, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w3', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w3', roundNum: 1, roundDate: '2026-09-19', strokes: 76, par: 72, role: 'team', counted: true, status: 'OK' },
  { id: 'rd-w4', gender: 'W', season: '2026-27', term: 'FALL', tournamentId: 'trn-w-fall1', playerId: 'plr-w1', roundNum: 2, roundDate: '2026-09-20', strokes: 72, par: 72, role: 'team', counted: true, status: 'OK' }
];

// ============================================================================
// 2. NORMALIZATION, IDENTITY & PARSER HELPERS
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

function normalizeCourseKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bg\s*&\s*c\s*c\b/g, ' golf and country club ')
    .replace(/\bc\.?\s*c\.?\b/g, ' country club ')
    .replace(/\bg\.?\s*c\.?\b/g, ' golf club ')
    .replace(/\bg\.?\s*l\.?\b/g, ' golf links ')
    .replace(/\bmuni\b/g, ' municipal ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\bthe\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findMatchingCourse(coursesList, rawCourseName) {
  const rawStr = String(rawCourseName || '').trim();
  const normTarget = normalizeCourseKey(rawStr);
  if (!normTarget || !Array.isArray(coursesList)) return null;

  const exact = coursesList.find((c) => normalizeCourseKey(c.name) === normTarget);
  if (exact) return exact;

  const hasSubCourseDash = /\s+-\s+/.test(rawStr);
  const contains = coursesList.find((c) => {
    const cRaw = String(c.name || '').trim();
    const normC = normalizeCourseKey(cRaw);
    if (!normC) return false;
    if (hasSubCourseDash !== /\s+-\s+/.test(cRaw)) return false;
    return normC.includes(normTarget) || normTarget.includes(normC);
  });
  if (contains) return contains;

  return (
    coursesList.find((c) => {
      const normC = normalizeCourseKey(c.name);
      return normC && levenshtein(normC, normTarget) <= 2;
    }) || null
  );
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

function parseScheduleDateSpan(rawDateStr, seasonId) {
  const clean = String(rawDateStr || '').trim();
  if (!clean) return { startDate: '', endDate: '' };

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

const formatOrdinalPlace = (rawPlace) => {
  const s = String(rawPlace || '').trim();
  if (!s) return '';
  const match = s.match(/^(T-?)?(\d+)(st|nd|rd|th)?$/i);
  if (!match) return s;
  const prefix = match[1] ? 'T-' : '';
  const num = Number(match[2]);
  const mod100 = num % 100;
  let suffix = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (num % 10 === 1) suffix = 'st';
    else if (num % 10 === 2) suffix = 'nd';
    else if (num % 10 === 3) suffix = 'rd';
  }
  return `${prefix}${num}${suffix}`;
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

// ============================================================================
// 3. MAIN APPLICATION SHELL
// ============================================================================
export default function App() {
  const [gender, setGender] = useState('M'); // 'M' | 'W'
  const [activePillar, setActivePillar] = useState('home'); // 'home' | 'master' | 'ingest' | 'boxscores' | 'stats' | 'records'
  const [masterSection, setMasterSection] = useState('roster'); // 'roster' | 'schedule' | 'courses' | 'seasons'
  const [selectedSeason, setSelectedSeason] = useState('2026-27');
  const [termFilter, setTermFilter] = useState('ALL'); // 'ALL' | 'FALL' | 'SPRING'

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
  const [recordBookFocus, setRecordBookFocus] = useState(null);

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
        const mergedSeasonMap = new Map();
        [...INITIAL_SEASONS, ...cloudSeasons].forEach((s) => {
          if (s?.seasonId) {
            mergedSeasonMap.set(s.seasonId, {
              seasonId: s.seasonId,
              label: s.label || s.seasonId
            });
          }
        });
        setSeasons(
          Array.from(mergedSeasonMap.values()).sort((a, b) =>
            b.seasonId.localeCompare(a.seasonId)
          )
        );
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
  const availableSeasons = useMemo(() => {
    const map = new Map();
    seasons.forEach((s) => {
      if (s?.seasonId) map.set(s.seasonId, { seasonId: s.seasonId, label: s.label || s.seasonId });
    });
    tournaments.forEach((t) => {
      if (t?.season && !map.has(t.season)) map.set(t.season, { seasonId: t.season, label: t.season });
    });
    rounds.forEach((r) => {
      if (r?.season && !map.has(r.season)) map.set(r.season, { seasonId: r.season, label: r.season });
    });
    roster.forEach((p) => {
      (p?.seasons || []).forEach((sid) => {
        if (sid && !map.has(sid)) map.set(sid, { seasonId: sid, label: sid });
      });
    });
    return Array.from(map.values()).sort((a, b) => b.seasonId.localeCompare(a.seasonId));
  }, [seasons, tournaments, rounds, roster]);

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

  // --- MASTER DATA HANDLERS ---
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

  // Historical Google Sheets Bulk Commit (TournData + PlayerData across multiple seasons)
  const commitHistoricalBulkImport = async ({
    parsedTournaments,
    parsedPlayers,
    newCoursesToCreate = []
  }) => {
    if (
      (!parsedTournaments || parsedTournaments.length === 0) &&
      (!parsedPlayers || parsedPlayers.length === 0)
    ) {
      return { tournamentsCount: 0, roundsCount: 0, seasonsCount: 0 };
    }

    const detectedSeasonIds = Array.from(
      new Set([
        ...(parsedTournaments || []).map((t) => t.season).filter(Boolean),
        ...(parsedPlayers || []).map((p) => p.season).filter(Boolean)
      ])
    );
    const nextSeasons = [...seasons];
    const seasonsToSave = [];
    detectedSeasonIds.forEach((sid) => {
      if (!nextSeasons.some((s) => s.seasonId === sid)) {
        const createdSeason = { seasonId: sid, label: sid };
        nextSeasons.push(createdSeason);
        seasonsToSave.push(createdSeason);
      }
    });
    if (seasonsToSave.length > 0) {
      nextSeasons.sort((a, b) => b.seasonId.localeCompare(a.seasonId));
      setSeasons(nextSeasons);
    }

    const nextCourses = [...courses];
    const coursesToSave = [];
    for (const nc of newCoursesToCreate) {
      if (!nc.name?.trim()) continue;
      const existing = findMatchingCourse(nextCourses, nc.name.trim());
      if (!existing) {
        const cId = slugifyId('crs', `${nc.name}_${Date.now()}_${coursesToSave.length}`);
        const createdCourse = {
          id: cId,
          name: nc.name.trim(),
          city: (nc.city || '').trim(),
          menPar: gender === 'M' ? Number(nc.par) || 72 : 72,
          menYardage: gender === 'M' ? Number(nc.yardage) || 0 : 0,
          womenPar: gender === 'W' ? Number(nc.par) || 72 : 72,
          womenYardage: gender === 'W' ? Number(nc.yardage) || 0 : 0,
          menHoles: [],
          womenHoles: []
        };
        nextCourses.push(createdCourse);
        coursesToSave.push(createdCourse);
      }
    }
    if (coursesToSave.length > 0) {
      setCourses(nextCourses);
    }

    const nextSeries = [...eventSeries];
    const seriesToSaveMap = new Map();
    const ensureSeriesLocal = (rawTitle) => {
      const cTitle = canonicalizeEventTitle(rawTitle);
      const norm = normalizePersonKey(cTitle);
      let found = nextSeries.find(
        (s) =>
          s.gender === gender &&
          [s.title, ...(s.aliases || [])].map(normalizePersonKey).includes(norm)
      );
      if (!found) {
        found = nextSeries.find((s) => {
          if (s.gender !== gender) return false;
          const sNorm = normalizePersonKey(s.title);
          return levenshtein(norm, sNorm) <= 3 || sNorm.includes(norm) || norm.includes(sNorm);
        });
      }
      if (found) {
        if (!(found.aliases || []).includes(rawTitle)) {
          found = { ...found, aliases: Array.from(new Set([...(found.aliases || []), rawTitle])) };
          const idx = nextSeries.findIndex((s) => s.id === found.id);
          if (idx >= 0) nextSeries[idx] = found;
          seriesToSaveMap.set(found.id, found);
        }
        return found;
      }
      const createdSeries = {
        id: slugifyId(`series_${gender.toLowerCase()}`, `${cTitle}_${Date.now()}_${nextSeries.length}`),
        gender,
        title: cTitle || rawTitle,
        aliases: [rawTitle]
      };
      nextSeries.push(createdSeries);
      seriesToSaveMap.set(createdSeries.id, createdSeries);
      return createdSeries;
    };

    const nextTournaments = [...tournaments];
    const tournamentsToSaveMap = new Map();
    const eventKeyToTournament = new Map();

    const combinedEventSkeletons = new Map();
    (parsedTournaments || []).forEach((pt) => {
      combinedEventSkeletons.set(pt.eventKey, { ...pt });
    });
    (parsedPlayers || []).forEach((pp) => {
      if (!combinedEventSkeletons.has(pp.eventKey)) {
        combinedEventSkeletons.set(pp.eventKey, {
          eventKey: pp.eventKey,
          season: pp.season,
          startDate: pp.startDate,
          name: pp.tournamentName,
          courseName: pp.courseName,
          par: pp.par,
          yardage: pp.yardage,
          city: pp.city,
          totalRounds: pp.totalRounds || 1,
          teamPlace: '',
          bTeamPlace: '',
          cTeamPlace: '',
          totalTeams: 0,
          isIndOnly: true
        });
      }
    });

    let trnCounter = 0;
    for (const [evKey, skel] of combinedEventSkeletons.entries()) {
      const series = ensureSeriesLocal(skel.name);
      const matchedCourse = skel.courseName ? findMatchingCourse(nextCourses, skel.courseName) : null;
      const term = inferTermFromDate(skel.startDate);
      const maxPlayerRounds = (parsedPlayers || [])
        .filter((p) => p.eventKey === evKey)
        .reduce((m, p) => Math.max(m, (p.roundScores || []).length), 0);
      const totalRds = Math.max(Number(skel.totalRounds) || 1, maxPlayerRounds || 1);

      const existingIdx = nextTournaments.findIndex(
        (t) =>
          t.gender === gender &&
          t.season === skel.season &&
          (t.startDate || '') === (skel.startDate || '') &&
          (t.canonicalEventId === series.id ||
            normalizePersonKey(t.name) === normalizePersonKey(skel.name))
      );

      const baseExisting = existingIdx >= 0 ? nextTournaments[existingIdx] : null;
      const trnId =
        baseExisting?.id ||
        slugifyId(
          `trn_${gender.toLowerCase()}`,
          `${skel.season}_${skel.name}_${Date.now()}_${trnCounter++}`
        );

      const mergedTrn = {
        ...(baseExisting || {}),
        id: trnId,
        gender,
        season: skel.season,
        term,
        name: skel.name,
        startDate: skel.startDate || baseExisting?.startDate || '',
        endDate: baseExisting?.endDate || skel.startDate || '',
        totalRounds: totalRds,
        courseId: matchedCourse?.id || baseExisting?.courseId || '',
        venue: skel.courseName || baseExisting?.venue || '',
        isConference:
          Boolean(baseExisting?.isConference) || /centennial/i.test(skel.name),
        isPostseason:
          Boolean(baseExisting?.isPostseason) ||
          /(championship|regional|ncaa)/i.test(skel.name),
        format: 'stroke',
        teamPlace: skel.teamPlace || baseExisting?.teamPlace || '',
        bTeamPlace: skel.bTeamPlace || baseExisting?.bTeamPlace || '',
        cTeamPlace: skel.cTeamPlace || baseExisting?.cTeamPlace || '',
        totalTeams: Number(skel.totalTeams) || baseExisting?.totalTeams || 0,
        canonicalEventId: series.id,
        canonicalEventTitle: series.title
      };

      if (existingIdx >= 0) nextTournaments[existingIdx] = mergedTrn;
      else nextTournaments.push(mergedTrn);
      tournamentsToSaveMap.set(trnId, mergedTrn);
      eventKeyToTournament.set(evKey, { tournament: mergedTrn, skeleton: skel, matchedCourse });
    }

    if (seriesToSaveMap.size > 0) setEventSeries(nextSeries);
    if (tournamentsToSaveMap.size > 0) setTournaments(nextTournaments);

    const nextRoster = [...roster];
    const rosterToSaveMap = new Map();
    const playerKeyToId = new Map();

    (parsedPlayers || []).forEach((pp, pIdx) => {
      const cleanName = String(pp.playerName || '').trim().replace(/\s+/g, ' ');
      if (!cleanName) return;
      const norm = normalizePersonKey(cleanName);
      let existingIdx = pp.linkToAthleteId
        ? nextRoster.findIndex((r) => r.id === pp.linkToAthleteId)
        : nextRoster.findIndex(
            (r) =>
              r.gender === gender &&
              [r.name, ...(r.aliases || [])].map(normalizePersonKey).includes(norm)
          );

      if (existingIdx >= 0) {
        const existing = nextRoster[existingIdx];
        const updatedSeasons = Array.from(
          new Set([...(existing.seasons || []), pp.season].filter(Boolean))
        ).sort();
        const updatedMeta = { ...(existing.seasonMeta || {}) };
        if (pp.season && pp.classYear) {
          updatedMeta[pp.season] = { classYear: pp.classYear };
        }
        const updatedAthlete = {
          ...existing,
          classYear: pp.classYear || existing.classYear || '',
          seasons: updatedSeasons,
          seasonMeta: updatedMeta,
          aliases: Array.from(
            new Set([...(existing.aliases || []), ...generateAliases(cleanName)])
          )
        };
        nextRoster[existingIdx] = updatedAthlete;
        rosterToSaveMap.set(updatedAthlete.id, updatedAthlete);
        playerKeyToId.set(`${pp.season}__${norm}`, updatedAthlete.id);
      } else {
        const newId = slugifyId(
          `plr_${gender.toLowerCase()}`,
          `${cleanName}_${Date.now()}_${pIdx}`
        );
        const createdAthlete = {
          id: newId,
          gender,
          name: cleanName,
          classYear: pp.classYear || '',
          hometown: '',
          highSchool: '',
          major: '',
          pronunciation: '',
          seasons: pp.season ? [pp.season] : [],
          seasonMeta:
            pp.season && pp.classYear ? { [pp.season]: { classYear: pp.classYear } } : {},
          aliases: generateAliases(cleanName),
          active: true
        };
        nextRoster.push(createdAthlete);
        rosterToSaveMap.set(newId, createdAthlete);
        playerKeyToId.set(`${pp.season}__${norm}`, newId);
      }
    });

    if (rosterToSaveMap.size > 0) setRoster(nextRoster);

    const rawUnrolled = [];
    (parsedPlayers || []).forEach((pp) => {
      const evBundle = eventKeyToTournament.get(pp.eventKey);
      const pid = playerKeyToId.get(`${pp.season}__${normalizePersonKey(pp.playerName)}`);
      if (!evBundle || !pid) return;

      const { tournament: trn, skeleton: skel, matchedCourse } = evBundle;
      const coursePar =
        Number(pp.par) ||
        Number(skel.par) ||
        (gender === 'M' ? matchedCourse?.menPar : matchedCourse?.womenPar) ||
        72;

      const eventPlayersCount = (parsedPlayers || []).filter(
        (x) => x.eventKey === pp.eventKey
      ).length;
      const squad =
        pp.squad ||
        (!skel.isIndOnly && (Boolean(skel.teamPlace) || eventPlayersCount >= 4) ? 'A' : 'IND');
      const role = squad === 'IND' ? 'ind' : 'team';

      (pp.roundScores || []).forEach((rdItem) => {
        rawUnrolled.push({
          tournamentId: trn.id,
          gender,
          season: trn.season,
          term: trn.term,
          playerId: pid,
          roundNum: rdItem.roundNum,
          roundDate: trn.startDate || '',
          courseId: matchedCourse?.id || '',
          courseName: matchedCourse?.name || pp.courseName || skel.courseName || '',
          strokes: rdItem.status === 'OK' ? Number(rdItem.strokes) : null,
          par: coursePar,
          squad,
          role,
          counted: false,
          finishPos: pp.finishPos || '',
          status: rdItem.status || 'OK',
          holes: []
        });
      });
    });

    const withCounted = recalculateCount4Of5(rawUnrolled);
    const importedTournamentIds = new Set(withCounted.map((r) => r.tournamentId));
    const builtRoundDocs = withCounted.map((r, idx) => ({
      ...r,
      id: `rd_${gender.toLowerCase()}_${r.tournamentId}_r${r.roundNum}_${r.playerId}_${Date.now()}_${idx}`
    }));

    setRounds((prev) => [
      ...prev.filter(
        (existing) =>
          !(existing.gender === gender && importedTournamentIds.has(existing.tournamentId))
      ),
      ...builtRoundDocs
    ]);

    if (db) {
      try {
        await ensureSignedIn();
        const allWrites = [
          ...seasonsToSave.map((s) => setDoc(doc(db, GOLF_COLLECTIONS.seasons, s.seasonId), s)),
          ...coursesToSave.map((c) => setDoc(doc(db, GOLF_COLLECTIONS.courses, c.id), c)),
          ...Array.from(seriesToSaveMap.values()).map((s) =>
            setDoc(doc(db, GOLF_COLLECTIONS.eventSeries, s.id), s)
          ),
          ...Array.from(tournamentsToSaveMap.values()).map((t) =>
            setDoc(doc(db, GOLF_COLLECTIONS.tournaments, t.id), t)
          ),
          ...Array.from(rosterToSaveMap.values()).map((p) =>
            setDoc(doc(db, GOLF_COLLECTIONS.roster, p.id), p)
          ),
          ...builtRoundDocs.map((r) => setDoc(doc(db, GOLF_COLLECTIONS.rounds, r.id), r))
        ];
        for (let i = 0; i < allWrites.length; i += 150) {
          await withTimeout(Promise.all(allWrites.slice(i, i + 150)), 20000);
        }
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }

    setStatusBanner(
      `Historical Bulk Import complete: ${tournamentsToSaveMap.size} tournaments & ${builtRoundDocs.length} rounds across ${detectedSeasonIds.length} season(s).`
    );
    return {
      tournamentsCount: tournamentsToSaveMap.size,
      roundsCount: builtRoundDocs.length,
      seasonsCount: detectedSeasonIds.length
    };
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
      const matchedCourse = row.venue ? findMatchingCourse(courses, row.venue) : null;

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
    setStatusBanner(`Imported & linked ${toSave.length} tournaments to ${selectedSeason}.`);
  };

  const mergeCanonicalSeries = async (primaryId, duplicateId) => {
    const primary = eventSeries.find((s) => s.id === primaryId);
    const dup = eventSeries.find((s) => s.id === duplicateId);
    if (!primary || !dup || primary.id === dup.id) return;

    const merged = {
      ...primary,
      aliases: Array.from(
        new Set([...(primary.aliases || []), ...(dup.aliases || []), dup.title])
      )
    };

    setEventSeries((prev) =>
      prev.filter((s) => s.id !== dup.id).map((s) => (s.id === primary.id ? merged : s))
    );
    setTournaments((prev) =>
      prev.map((t) =>
        t.canonicalEventId === dup.id
          ? { ...t, canonicalEventId: merged.id, canonicalEventTitle: merged.title }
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

  const handleSaveCourse = async (courseObj) => {
    if (!courseObj.name.trim()) return null;
    const cleanName = courseObj.name.trim();

    const existingById = courseObj.id ? courses.find((c) => c.id === courseObj.id) : null;
    const existingByName = !existingById ? findMatchingCourse(courses, cleanName) : null;
    const existingCourse = existingById || existingByName || null;
    const existsInState = Boolean(existingCourse);
    const courseId = existingCourse?.id || courseObj.id || `crs-${Date.now()}`;

    const cleanHoles = (holesArr) => {
      if (!Array.isArray(holesArr) || holesArr.length !== 18) return [];
      const hasData = holesArr.some(
        (h) => (Number(h.yards) || 0) > 0 || (Number(h.par) && Number(h.par) !== 4)
      );
      if (!hasData && !courseObj.keepBlankHoles) return [];
      return holesArr.map((h, idx) => ({
        hole: idx + 1,
        par: Number(h.par) || 4,
        yards: Number(h.yards) || 0
      }));
    };

    const menHolesClean = cleanHoles(courseObj.menHoles);
    const womenHolesClean = cleanHoles(courseObj.womenHoles);

    const computedMenPar =
      menHolesClean.length === 18
        ? menHolesClean.reduce((s, h) => s + h.par, 0)
        : Number(courseObj.menPar) || existingCourse?.menPar || 72;
    const computedMenYds =
      menHolesClean.length === 18 && menHolesClean.some((h) => h.yards > 0)
        ? menHolesClean.reduce((s, h) => s + h.yards, 0)
        : Number(courseObj.menYardage) || existingCourse?.menYardage || 0;

    const computedWomenPar =
      womenHolesClean.length === 18
        ? womenHolesClean.reduce((s, h) => s + h.par, 0)
        : Number(courseObj.womenPar) || existingCourse?.womenPar || 72;
    const computedWomenYds =
      womenHolesClean.length === 18 && womenHolesClean.some((h) => h.yards > 0)
        ? womenHolesClean.reduce((s, h) => s + h.yards, 0)
        : Number(courseObj.womenYardage) || existingCourse?.womenYardage || 0;

    const savedEntry = {
      id: courseId,
      name: cleanName,
      city: (courseObj.city || existingCourse?.city || '').trim(),
      menPar: computedMenPar,
      menYardage: computedMenYds,
      womenPar: computedWomenPar,
      womenYardage: computedWomenYds,
      menHoles: menHolesClean.length === 18 ? menHolesClean : existingCourse?.menHoles || [],
      womenHoles:
        womenHolesClean.length === 18 ? womenHolesClean : existingCourse?.womenHoles || []
    };

    setCourses((prev) =>
      existsInState
        ? prev.map((c) => (c.id === courseId ? savedEntry : c))
        : [...prev, savedEntry]
    );
    await persistDocToFirestore(
      GOLF_COLLECTIONS.courses,
      savedEntry.id,
      savedEntry,
      `${existsInState ? 'Updated' : 'Saved'} course ${savedEntry.name}`
    );
    return savedEntry;
  };

  const handleDeleteCourse = async (courseId) => {
    if (!courseId) return;
    setCourses((prev) => prev.filter((c) => c.id !== courseId));
    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(deleteDoc(doc(db, GOLF_COLLECTIONS.courses, courseId)), 7000);
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner('Course removed from registry.');
  };

  const commitIngestedTournament = async ({
    tournamentId,
    tournamentUpdates,
    stagedRounds,
    courseHoleTemplate
  }) => {
    const targetTrn = tournaments.find((t) => t.id === tournamentId);
    if (!targetTrn) return;

    const updatedTrn = {
      ...targetTrn,
      ...(tournamentUpdates || {})
    };
    setTournaments((prev) => prev.map((t) => (t.id === tournamentId ? updatedTrn : t)));

    let updatedCourse = null;
    if (
      courseHoleTemplate &&
      Array.isArray(courseHoleTemplate) &&
      courseHoleTemplate.length === 18 &&
      updatedTrn.courseId
    ) {
      const existingCourse = courses.find((c) => c.id === updatedTrn.courseId);
      if (existingCourse) {
        const totalPar = courseHoleTemplate.reduce((s, h) => s + (Number(h.par) || 4), 0);
        const totalYards = courseHoleTemplate.reduce((s, h) => s + (Number(h.yards) || 0), 0);
        updatedCourse =
          gender === 'M'
            ? {
                ...existingCourse,
                menPar: totalPar || existingCourse.menPar,
                menYardage: totalYards || existingCourse.menYardage,
                menHoles: courseHoleTemplate
              }
            : {
                ...existingCourse,
                womenPar: totalPar || existingCourse.womenPar,
                womenYardage: totalYards || existingCourse.womenYardage,
                womenHoles: courseHoleTemplate
              };
        setCourses((prev) =>
          prev.map((c) => (c.id === existingCourse.id ? updatedCourse : c))
        );
      }
    }

    const nextRoster = [...roster];
    const newRosterDocs = [];
    const resolvedPlayerIdMap = {};

    for (const row of stagedRounds) {
      if (row.playerId) {
        resolvedPlayerIdMap[row.tempKey] = row.playerId;
        const rIdx = nextRoster.findIndex((p) => p.id === row.playerId);
        if (rIdx >= 0 && !(nextRoster[rIdx].seasons || []).includes(updatedTrn.season)) {
          const updatedGolfer = {
            ...nextRoster[rIdx],
            seasons: Array.from(new Set([...(nextRoster[rIdx].seasons || []), updatedTrn.season]))
          };
          nextRoster[rIdx] = updatedGolfer;
          newRosterDocs.push(updatedGolfer);
        }
      } else if (row.playerName?.trim()) {
        const cleanName = row.playerName.trim().replace(/\s+/g, ' ');
        const existingMatch = nextRoster.find(
          (p) =>
            p.gender === gender &&
            normalizePersonKey(p.name) === normalizePersonKey(cleanName)
        );
        if (existingMatch) {
          resolvedPlayerIdMap[row.tempKey] = existingMatch.id;
        } else {
          const newId = slugifyId(
            `plr_${gender.toLowerCase()}`,
            `${cleanName}_${Date.now()}_${Math.floor(Math.random() * 1000)}`
          );
          const createdGolfer = {
            id: newId,
            gender,
            name: cleanName,
            classYear: 'Fr.',
            hometown: '',
            highSchool: '',
            major: '',
            pronunciation: '',
            seasons: [updatedTrn.season],
            seasonMeta: { [updatedTrn.season]: { classYear: 'Fr.' } },
            aliases: generateAliases(cleanName),
            active: true
          };
          nextRoster.push(createdGolfer);
          newRosterDocs.push(createdGolfer);
          resolvedPlayerIdMap[row.tempKey] = newId;
        }
      }
    }

    if (newRosterDocs.length > 0) {
      setRoster(nextRoster);
    }

    const builtRounds = [];
    const seenStagedRoundKeys = new Set();
    const targetRoundNums = new Set();

    stagedRounds.forEach((row, idx) => {
      const pid = resolvedPlayerIdMap[row.tempKey];
      if (!pid) return;
      const rNum = Number(row.roundNum) || 1;
      const squad = row.squad || 'A';
      const role = squad === 'IND' ? 'ind' : 'team';
      const dedupeKey = `${tournamentId}__${rNum}__${pid}__${squad}`;
      if (seenStagedRoundKeys.has(dedupeKey)) return;
      seenStagedRoundKeys.add(dedupeKey);

      targetRoundNums.add(rNum);

      const inferredRoundDate =
        row.roundDate ||
        (rNum > 1 && updatedTrn.endDate ? updatedTrn.endDate : updatedTrn.startDate || '');

      const hasHoles = Array.isArray(row.holes) && row.holes.length === 18;
      const holeSum = hasHoles
        ? row.holes.reduce((s, h) => s + (Number(h.score) || 0), 0)
        : 0;
      const finalStrokes =
        row.status === 'OK'
          ? hasHoles && holeSum > 0
            ? holeSum
            : Number(row.strokes)
          : null;

      if (row.status === 'OK' && (!finalStrokes || Number.isNaN(finalStrokes))) return;

      const matchedRowCourse = row.courseName
        ? findMatchingCourse(courses, row.courseName)
        : null;

      builtRounds.push({
        id: `rd_${gender.toLowerCase()}_${tournamentId}_r${rNum}_${pid}_${Date.now()}_${idx}`,
        gender,
        season: updatedTrn.season || selectedSeason,
        term: updatedTrn.term || 'FALL',
        tournamentId,
        playerId: pid,
        roundNum: rNum,
        roundDate: inferredRoundDate,
        courseId: matchedRowCourse?.id || '',
        courseName: matchedRowCourse?.name || row.courseName || '',
        strokes: finalStrokes,
        par: Number(row.par) || 72,
        squad,
        role,
        counted: role === 'team' ? Boolean(row.counted) : false,
        finishPos: row.finishPos || '',
        status: row.status || 'OK',
        holes: hasHoles ? row.holes : []
      });
    });

    const derivedRoundCourses = { ...(updatedTrn.roundCourses || {}) };
    stagedRounds.forEach((row) => {
      const rNum = Number(row.roundNum) || 1;
      const cName = String(row.courseName || '').trim();
      if (cName) {
        const matched = findMatchingCourse(courses, cName);
        if (matched?.id) {
          derivedRoundCourses[rNum] = matched.id;
        }
      }
    });
    if (Object.keys(derivedRoundCourses).length > 0) {
      updatedTrn.roundCourses = derivedRoundCourses;
      if (!updatedTrn.courseId && derivedRoundCourses[1]) {
        updatedTrn.courseId = derivedRoundCourses[1];
      }
      setTournaments((prev) => prev.map((t) => (t.id === tournamentId ? updatedTrn : t)));
    }

    const replacedPlayerIds = new Set(builtRounds.map((r) => r.playerId));
    setRounds((prev) => {
      const filtered = prev.filter(
        (existing) =>
          !(
            existing.tournamentId === tournamentId &&
            targetRoundNums.has(Number(existing.roundNum)) &&
            replacedPlayerIds.has(existing.playerId)
          )
      );
      return [...filtered, ...builtRounds];
    });

    if (db) {
      try {
        await ensureSignedIn();
        const ops = [
          setDoc(doc(db, GOLF_COLLECTIONS.tournaments, updatedTrn.id), updatedTrn),
          ...newRosterDocs.map((g) => setDoc(doc(db, GOLF_COLLECTIONS.roster, g.id), g)),
          ...builtRounds.map((r) => setDoc(doc(db, GOLF_COLLECTIONS.rounds, r.id), r))
        ];
        if (updatedCourse) {
          ops.push(setDoc(doc(db, GOLF_COLLECTIONS.courses, updatedCourse.id), updatedCourse));
        }
        await withTimeout(Promise.all(ops), 12000);
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }

    const acesCount = builtRounds.reduce(
      (acc, r) => acc + (r.holes || []).filter((h) => Number(h.score) === 1).length,
      0
    );
    setStatusBanner(
      `Committed ${builtRounds.length} rounds for ${updatedTrn.name}${
        acesCount > 0 ? ` (including ${acesCount} Hole-in-One!)` : ''
      }.`
    );
  };

  const handleDeleteSingleRound = async (roundId) => {
    if (!roundId) return;
    setRounds((prev) => prev.filter((r) => r.id !== roundId));
    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(deleteDoc(doc(db, GOLF_COLLECTIONS.rounds, roundId)), 7000);
        setCloudStatus('synced');
        setCloudDetail(`Deleted round document ${roundId} from project golf-records.`);
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner('Deleted round result.');
  };

  const handleDeleteTournamentRounds = async (tournamentId, tournamentName = '') => {
    if (!tournamentId) return;
    const matchingIds = rounds
      .filter((r) => r.tournamentId === tournamentId)
      .map((r) => r.id);
    if (matchingIds.length === 0) return;

    const idSet = new Set(matchingIds);
    setRounds((prev) => prev.filter((r) => !idSet.has(r.id)));

    if (db) {
      try {
        await ensureSignedIn();
        await withTimeout(
          Promise.all(
            matchingIds.map((rid) => deleteDoc(doc(db, GOLF_COLLECTIONS.rounds, rid)))
          ),
          10000
        );
        setCloudStatus('synced');
        setCloudDetail(
          `Removed ${matchingIds.length} rounds for tournament ${tournamentId} from Firestore.`
        );
      } catch (err) {
        setCloudStatus('error');
        setCloudDetail(formatCloudError(err));
      }
    }
    setStatusBanner(
      `Cleared ${matchingIds.length} committed rounds${
        tournamentName ? ` from ${tournamentName}` : ''
      }.`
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
                        setRecordBookFocus({ athleteId: a.id, nonce: Date.now() });
                        setActivePillar('records');
                        setGlobalSearch('');
                      }}
                      className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs last:border-none hover:bg-emerald-50 cursor-pointer"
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

            {/* Cloud Sync Status Button */}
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
            seasons={availableSeasons}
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
            seasons={availableSeasons}
            selectedSeason={selectedSeason}
            setSelectedSeason={setSelectedSeason}
            seasonRoster={seasonRoster}
            genderRoster={genderRoster}
            seasonComps={seasonComps}
            seasonRounds={seasonRounds}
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
            onSaveCourse={handleSaveCourse}
            onDeleteCourse={handleDeleteCourse}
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
            existingRounds={seasonRounds}
            allGenderRounds={allGenderRounds}
            onCommitTournament={commitIngestedTournament}
            onCommitHistoricalBulk={commitHistoricalBulkImport}
            onSaveCourse={handleSaveCourse}
            onSaveComp={persistCompetitionItem}
            onDeleteRound={handleDeleteSingleRound}
            onDeleteTournamentRounds={handleDeleteTournamentRounds}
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
            onDeleteTournamentRounds={handleDeleteTournamentRounds}
            onNotify={setStatusBanner}
          />
        ) : activePillar === 'stats' ? (
          <SeasonCareerCompilerSection
            gender={gender}
            selectedSeason={selectedSeason}
            termFilter={termFilter}
            setTermFilter={setTermFilter}
            genderRoster={genderRoster}
            seasonRoster={seasonRoster}
            seasonComps={seasonComps}
            genderCompetitions={genderCompetitions}
            seasonRounds={seasonRounds}
            allGenderRounds={allGenderRounds}
            onNotify={setStatusBanner}
          />
        ) : (
          <RecordBookSection
            gender={gender}
            genderRoster={genderRoster}
            tournaments={tournaments}
            courses={courses}
            allGenderRounds={allGenderRounds}
            focusAthlete={recordBookFocus}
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
      subtitle: '7-Field Roster, Course Par/Yardage & Tournament Schedule',
      description:
        'Manage canonical student-athlete rosters, course tee-set pars/yardages, and multi-day tournament schedules with Google Sheets TSV bulk paste.',
      icon: Database,
      metric: `${seasonRoster.length} Golfers • ${seasonComps.length} Tournaments`,
      actionLabel: 'Open Master Data'
    },
    {
      id: 'ingest',
      step: 'PILLAR 2',
      title: 'Tournament & Round Ingestion',
      subtitle: 'Clippd Smart Paste, 18-Hole Scorecards & Historical Bulk Import',
      description:
        'Import Clippd expanded hole-by-hole scorecards, player leaderboards, or multi-season Google Sheets archives with automatic Count 4-of-5 team scoring.',
      icon: Upload,
      metric: `${seasonRounds.length} Rounds Ingested`,
      actionLabel: 'Open Tournament Ingestion'
    },
    {
      id: 'boxscores',
      step: 'PILLAR 3',
      title: 'Event Scorecards & Recaps',
      subtitle: 'Tournament Leaderboards & Expandable 18-Hole Cards',
      description:
        'Review round-by-round tournament standings for Gettysburg [A], Gettysburg [B], and Individuals with expandable Front-9/Back-9 hole cards.',
      icon: ClipboardList,
      metric: `${seasonComps.length} Events • ${golfStats.parOrBetterCount} Par-or-Better`,
      actionLabel: 'Open Event Scorecards'
    },
    {
      id: 'stats',
      step: 'PILLAR 4',
      title: 'Season & Career Compiler',
      subtitle: 'Stroke Averages, Low Rounds & InDesign Tab Export',
      description:
        'Compile individual season stroke averages, low 18-hole rounds, and par-or-better counts with one-click tab-delimited InDesign export.',
      icon: Layers,
      metric: `Avg: ${golfStats.scoringAvg} • Low: ${golfStats.lowRound ? golfStats.lowRound.strokes : '—'}`,
      actionLabel: 'Open Season & Career Stats'
    },
    {
      id: 'records',
      step: 'PILLAR 5',
      title: 'Record Book & Holes-in-One',
      subtitle: 'All-Time Low Rounds & Verified Aces Registry',
      description:
        'Explore program-separated Men’s and Women’s all-time low 18-hole rounds and auto-populated Holes-in-One with tournament, hole, and yardage details.',
      icon: BookOpen,
      metric: 'All-Time Top 10 & Aces',
      actionLabel: 'Open Record Book'
    }
  ];

  return (
    <div className="space-y-6">
      {/* SEASON SNAPSHOT BAR */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Season View
            </div>
            <select
              aria-label="Select Season"
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
              className="mt-1 bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-sm font-extrabold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-emerald-800"
            >
              {seasons.map((s) => (
                <option key={s.seasonId} value={s.seasonId}>
                  {s.label} Season
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Term Split
            </div>
            <div className="mt-1 inline-flex rounded-md border border-slate-300 overflow-hidden bg-slate-50">
              {['ALL', 'FALL', 'SPRING'].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setTermFilter(term)}
                  className={`px-2.5 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                    termFilter === term
                      ? 'bg-emerald-900 text-white'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {term}
                </button>
              ))}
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
              {golfStats.lowRound
                ? `${golfStats.lowRound.strokes} (${formatToPar(
                    golfStats.lowRound.strokes - golfStats.lowRound.par
                  )})`
                : '—'}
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
            Ingest Scores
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
                  {p.step} &bull; {gender === 'M' ? "MEN'S" : "WOMEN'S"}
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
// 5. PILLAR 1: MASTER DATA & SCHEDULE SECTION
// ============================================================================
function MasterDataSection({
  gender,
  seasons,
  selectedSeason,
  setSelectedSeason,
  seasonRoster,
  genderRoster,
  seasonComps,
  seasonRounds,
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
  onSaveCourse,
  onDeleteCourse,
  onSaveSeason,
  onNotify
}) {
  const [name, setName] = useState('');
  const [editingCourseId, setEditingCourseId] = useState('');
  const [courseTeeTab, setCourseTeeTab] = useState(gender);
  const [expandedCourseId, setExpandedCourseId] = useState('');
  const [newCourse, setNewCourse] = useState({
    name: '',
    city: '',
    menPar: 72,
    menYardage: '',
    womenPar: 72,
    womenYardage: '',
    menHoles: buildBlank18Holes(null, 72),
    womenHoles: buildBlank18Holes(null, 72),
    keepBlankHoles: false
  });

  const resetCourseForm = () => {
    setEditingCourseId('');
    setNewCourse({
      name: '',
      city: '',
      menPar: 72,
      menYardage: '',
      womenPar: 72,
      womenYardage: '',
      menHoles: buildBlank18Holes(null, 72),
      womenHoles: buildBlank18Holes(null, 72),
      keepBlankHoles: false
    });
  };

  const loadCourseIntoForm = (c) => {
    setEditingCourseId(c.id);
    const hasMen18 = Array.isArray(c.menHoles) && c.menHoles.length === 18;
    const hasWomen18 = Array.isArray(c.womenHoles) && c.womenHoles.length === 18;
    setNewCourse({
      name: c.name || '',
      city: c.city || '',
      menPar: c.menPar || 72,
      menYardage: c.menYardage || '',
      womenPar: c.womenPar || 72,
      womenYardage: c.womenYardage || '',
      menHoles: buildBlank18Holes(hasMen18 ? c.menHoles : null, c.menPar || 72),
      womenHoles: buildBlank18Holes(hasWomen18 ? c.womenHoles : null, c.womenPar || 72),
      keepBlankHoles: hasMen18 || hasWomen18
    });
  };

  const updateCourseHoleField = (teeGender, holeIdx, field, rawValue) => {
    const key = teeGender === 'M' ? 'menHoles' : 'womenHoles';
    const parKey = teeGender === 'M' ? 'menPar' : 'womenPar';
    const ydsKey = teeGender === 'M' ? 'menYardage' : 'womenYardage';
    const numVal = Number(rawValue) || 0;

    setNewCourse((prev) => {
      const updatedHoles = prev[key].map((h, i) =>
        i === holeIdx ? { ...h, [field]: field === 'par' ? numVal || 4 : numVal } : h
      );
      const sumPar = updatedHoles.reduce((s, h) => s + (Number(h.par) || 4), 0);
      const sumYds = updatedHoles.reduce((s, h) => s + (Number(h.yards) || 0), 0);
      return {
        ...prev,
        [key]: updatedHoles,
        [parKey]: sumPar,
        [ydsKey]: sumYds > 0 ? sumYds : prev[ydsKey],
        keepBlankHoles: true
      };
    });
  };

  const tournamentScheduleResults = useMemo(() => {
    const map = {};
    seasonComps.forEach((t) => {
      const tRounds = seasonRounds.filter(
        (r) => r.tournamentId === t.id && r.status === 'OK' && typeof r.strokes === 'number'
      );

      const computeSquadTotal = (sqCode) => {
        const sqRounds = tRounds.filter(
          (r) => (r.squad || (r.role === 'ind' ? 'IND' : 'A')) === sqCode
        );
        if (sqRounds.length === 0) return null;

        const byRound = {};
        sqRounds.forEach((r) => {
          const rn = Number(r.roundNum) || 1;
          if (!byRound[rn]) byRound[rn] = {};
          const prev = byRound[rn][r.playerId];
          const hasHoles = Array.isArray(r.holes) && r.holes.length === 18;
          const prevHoles = Array.isArray(prev?.holes) && prev.holes.length === 18;
          if (!prev || (hasHoles && !prevHoles)) {
            byRound[rn][r.playerId] = r;
          }
        });

        let totalStrokes = 0;
        let totalPar = 0;
        let roundCount = 0;

        Object.values(byRound).forEach((playersObj) => {
          const list = Object.values(playersObj);
          const counted = list.filter((r) => r.counted);
          const active =
            counted.length > 0
              ? counted
              : [...list].sort((a, b) => a.strokes - b.strokes).slice(0, 4);
          totalStrokes += active.reduce((s, r) => s + Number(r.strokes), 0);
          totalPar += active.reduce((s, r) => s + Number(r.par), 0);
          roundCount += 1;
        });

        return roundCount > 0 ? { strokes: totalStrokes, toPar: totalStrokes - totalPar } : null;
      };

      map[t.id] = {
        aScore: computeSquadTotal('A'),
        bScore: computeSquadTotal('B'),
        cScore: computeSquadTotal('C')
      };
    });
    return map;
  }, [seasonComps, seasonRounds]);

  const seriesUsageCounts = useMemo(() => {
    const counts = {};
    genderCompetitions.forEach((c) => {
      if (c.canonicalEventId) {
        counts[c.canonicalEventId] = (counts[c.canonicalEventId] || 0) + 1;
      }
    });
    return counts;
  }, [genderCompetitions]);

  // Roster form & modal state
  const [classYear, setClassYear] = useState('Fr.');
  const [hometown, setHometown] = useState('');
  const [highSchool, setHighSchool] = useState('');
  const [major, setMajor] = useState('');
  const [pronunciation, setPronunciation] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [overrideLinkId, setOverrideLinkId] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');
  const [bulkLines, setBulkLines] = useState('');
  const [pendingPasteQueue, setPendingPasteQueue] = useState(null);
  const [showCarryOverModal, setShowCarryOverModal] = useState(false);
  const [carryOverSourceSeason, setCarryOverSourceSeason] = useState('');
  const [carryOverSelectedIds, setCarryOverSelectedIds] = useState([]);
  const [carryOverBumpClass, setCarryOverBumpClass] = useState(true);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergePrimaryId, setMergePrimaryId] = useState('');
  const [mergeDuplicateId, setMergeDuplicateId] = useState('');

  // Schedule form & modal state
  const [editingCompId, setEditingCompId] = useState('');
  const [compDate, setCompDate] = useState('');
  const [compEndDate, setCompEndDate] = useState('');
  const [compTotalRounds, setCompTotalRounds] = useState(2);
  const [compName, setCompName] = useState('');
  const [compCourseId, setCompCourseId] = useState(courses[0]?.id || '');
  const [locationType, setLocationType] = useState('neutral');
  const [venue, setVenue] = useState('');
  const [isConference, setIsConference] = useState(false);
  const [isPostseason, setIsPostseason] = useState(false);
  const [overrideSeriesId, setOverrideSeriesId] = useState('');
  const [bulkScheduleLines, setBulkScheduleLines] = useState('');
  const [pendingScheduleQueue, setPendingScheduleQueue] = useState(null);
  const [showSeriesMergeModal, setShowSeriesMergeModal] = useState(false);
  const [seriesPrimaryId, setSeriesPrimaryId] = useState('');
  const [seriesDuplicateId, setSeriesDuplicateId] = useState('');
  const [newSeasonId, setNewSeasonId] = useState('');

  const singleMatchPreview = useMemo(() => {
    if (!name.trim()) return null;
    return resolveAthleteIdentity(name, genderRoster);
  }, [name, genderRoster]);

  const singleSeriesPreview = useMemo(() => {
    if (!compName.trim()) return null;
    return resolveCanonicalEventSeries(compName, genderSeries);
  }, [compName, genderSeries]);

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
    return genderRoster.filter(
      (w) =>
        Array.isArray(w.seasons) &&
        w.seasons.includes(src) &&
        !(w.seasons || []).includes(selectedSeason)
    );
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
      hometown: hometown.trim(),
      highSchool: highSchool.trim(),
      major: major.trim(),
      pronunciation: pronunciation.trim(),
      seasons: mergedSeasons,
      aliases: [...(existing?.aliases || []), ...extraAliases, name.trim()]
    });
    setName('');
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
        /^(name|golfer|athlete|player|full\s*name)$/i.test(rawName) &&
        /^(class|yr|year|hometown)/i.test((cols[1] || '').trim())
      ) {
        return;
      }

      const identity = resolveAthleteIdentity(rawName, genderRoster);
      staged.push({
        key: `${idx}_${rawName}`,
        name: rawName,
        classYear: (cols[1] || '').trim(),
        hometown: (cols[2] || '').trim(),
        highSchool: (cols[3] || '').trim(),
        major: (cols[4] || '').trim(),
        pronunciation: (cols[5] || '').trim(),
        matchType: identity.matchType,
        matchedAthlete: identity.athlete,
        linkToAthleteId: identity.athlete?.id || ''
      });
    });

    if (!staged.length) return;
    if (staged.some((r) => r.matchType === 'fuzzy')) {
      setPendingPasteQueue(staged);
    } else {
      await onCommitBulkRoster(staged);
      setBulkLines('');
    }
  }

  function handleExportRoster(format) {
    if (!filteredRoster.length) return;
    const headers = ['Name', 'Class', 'Hometown', 'High School', 'Major', 'Pronunciation'];
    const sep = format === 'csv' ? ',' : '\t';
    const enc = (v) =>
      format === 'csv' ? `"${String(v ?? '').replace(/"/g, '""')}"` : String(v ?? '');
    const rows = [
      headers.map(enc).join(sep),
      ...filteredRoster.map((w) =>
        [
          w.name,
          w.displayClassYear || '',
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
      `gettysburg_${gender === 'M' ? 'mens' : 'womens'}_golf_roster_${selectedSeason}.${format}`,
      rows,
      format === 'csv' ? 'text/csv;charset=utf-8;' : 'text/plain;charset=utf-8;'
    );
    onNotify?.(`Exported ${filteredRoster.length} golfers (${format.toUpperCase()}).`);
  }

  function loadCompIntoForm(c) {
    setEditingCompId(c.id || '');
    setCompDate(c.startDate || '');
    setCompEndDate(c.endDate || c.startDate || '');
    setCompTotalRounds(Number(c.totalRounds) || 2);
    setCompName(c.name || '');
    setCompCourseId(c.courseId || courses[0]?.id || '');
    setLocationType(c.locationType || 'neutral');
    setVenue(c.venue || '');
    setIsConference(Boolean(c.isConference));
    setIsPostseason(Boolean(c.isPostseason));
    setOverrideSeriesId(c.canonicalEventId || '');
  }

  function resetCompForm() {
    setEditingCompId('');
    setCompDate('');
    setCompEndDate('');
    setCompTotalRounds(2);
    setCompName('');
    setCompCourseId(courses[0]?.id || '');
    setLocationType('neutral');
    setVenue('');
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
    await onSaveComp(
      {
        ...existingComp,
        ...(editingCompId ? { id: editingCompId } : {}),
        season: selectedSeason,
        startDate: compDate,
        endDate: compEndDate || compDate,
        totalRounds: Number(compTotalRounds) || 1,
        name: compName.trim(),
        courseId: compCourseId,
        locationType,
        venue: venue.trim(),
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
        /^(date|day)$/i.test(col0) &&
        /^(event|tournament|meet|title|name)/i.test(col1)
      ) {
        return;
      }

      const rawDate = col0;
      const rawEvent = col1 || col0;
      const rawSite = (cols[2] || '').trim().toLowerCase();
      const venueCol = (cols[3] || '').trim();
      const roundsCol = (cols[4] || '').trim();
      const ccCol = (cols[5] || '').trim().toLowerCase();
      const postCol = (cols[6] || '').trim().toLowerCase();

      let inferredSite = 'neutral';
      if (rawSite.startsWith('h') || /gettysburg/i.test(rawEvent)) inferredSite = 'home';
      else if (rawSite.startsWith('a')) inferredSite = 'away';

      const isConf =
        ['y', 'yes', 'true', '1', 'cc', 'conf'].includes(ccCol) ||
        /centennial/i.test(rawEvent);
      const isPost =
        ['y', 'yes', 'true', '1', 'post'].includes(postCol) ||
        /(championship|regional|ncaa)/i.test(rawEvent);

      const span = parseScheduleDateSpan(rawDate, selectedSeason);
      const inferredRounds = Number(roundsCol) || (span.endDate && span.endDate !== span.startDate ? 2 : 1);
      const resolvedSeries = resolveCanonicalEventSeries(rawEvent, genderSeries);

      staged.push({
        key: `${idx}_${rawEvent}`,
        startDate: span.startDate,
        endDate: span.endDate,
        totalRounds: inferredRounds,
        name: rawEvent,
        locationType: inferredSite,
        venue: venueCol,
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
      label: newSeasonId.trim()
    });
    setNewSeasonId('');
  }

  return (
    <div className="space-y-5">
      {/* PILLAR TOOLBAR WITH SEASON SELECTOR + SUB-TABS */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'roster', label: `Season Roster (${seasonRoster.length})`, icon: Users },
            { id: 'schedule', label: `Schedule & Events (${seasonComps.length})`, icon: Calendar },
            { id: 'courses', label: `Course & Tee Registry (${courses.length})`, icon: MapPin },
            { id: 'seasons', label: `Seasons (${seasons.length})`, icon: Flag }
          ].map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setMasterSection(sub.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
                masterSection === sub.id
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {renderLucideIcon(sub.icon, 'h-4 w-4')}
              {sub.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase text-slate-500">Season:</span>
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
                {renderLucideIcon(UserPlus, 'h-3.5 w-3.5 text-amber-700')}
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
                {renderLucideIcon(GitMerge, 'h-3.5 w-3.5')}
                Merge Duplicate Golfer
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              {/* Tab-Separated Excel/Sheets Bulk Paste */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                    Paste Roster from Excel / Sheets
                  </h2>
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                    6-COL TSV
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Copy 6 columns directly from Excel/Sheets (automatically matches returning
                  golfers across seasons):
                </p>
                <div className="bg-slate-900 text-amber-300 rounded-md px-2.5 py-2 text-[11px] font-mono overflow-x-auto whitespace-nowrap">
                  Name &rarr; Class &rarr; Hometown &rarr; High School &rarr; Major &rarr;
                  Pronunciation
                </div>
                <textarea
                  rows={5}
                  value={bulkLines}
                  onChange={(e) => setBulkLines(e.target.value)}
                  placeholder={
                    'Daniel Casanta\tSr.\tSouthbury, Conn.\tPomperaug\tBusiness\tkuh-SAN-tuh\nPatrick Kilcoyne\tJr.\tBelmont, Mass.\tBelmont Hill\tEconomics\tkill-COYN'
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
                          ? 'Linked to existing golfer:'
                          : 'Possible returning golfer:'}{' '}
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
                    <label className="block text-xs font-bold text-slate-700 mb-1">Hometown</label>
                    <input
                      type="text"
                      value={hometown}
                      onChange={(e) => setHometown(e.target.value)}
                      placeholder="Gettysburg, Pa."
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      High School
                    </label>
                    <input
                      type="text"
                      value={highSchool}
                      onChange={(e) => setHighSchool(e.target.value)}
                      placeholder="Gettysburg Area"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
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
                </div>

                <div className="grid grid-cols-2 gap-2.5">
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
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Scoreboard Aliases
                    </label>
                    <input
                      type="text"
                      value={aliasesInput}
                      onChange={(e) => setAliasesInput(e.target.value)}
                      placeholder="D. Casanta"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
                >
                  Save Golfer
                </button>
              </form>
            </div>

            {/* Roster Table + TXT/TSV/CSV Export Bar */}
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
                      {renderLucideIcon(Search, 'h-3.5 w-3.5')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleExportRoster('txt')}
                    className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold px-2.5 py-1.5 rounded-md cursor-pointer"
                  >
                    {renderLucideIcon(Download, 'h-3.5 w-3.5')}
                    TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportRoster('tsv')}
                    className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold px-2.5 py-1.5 rounded-md cursor-pointer"
                  >
                    {renderLucideIcon(Download, 'h-3.5 w-3.5')}
                    TSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportRoster('csv')}
                    className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold px-2.5 py-1.5 rounded-md cursor-pointer"
                  >
                    {renderLucideIcon(Download, 'h-3.5 w-3.5')}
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
                        <td colSpan={7} className="py-6 text-center text-slate-500">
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
                              {renderLucideIcon(Trash2, 'h-3.5 w-3.5')}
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
      {/* SCHEDULE SUB-SECTION (TOURNAMENT-FIRST)                           */}
      {/* ================================================================= */}
      {masterSection === 'schedule' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <strong className="text-slate-900">Canonical Tournament Series:</strong> Annual
              tournaments link automatically across seasons ({genderSeries.length} canonical
              series tracked).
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
              {renderLucideIcon(GitMerge, 'h-3.5 w-3.5')}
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
                  Paste rows from Excel/Sheets (supports single dates or multi-day ranges like{' '}
                  <code className="font-mono">9/12-13/2026</code>):
                </p>
                <div className="bg-slate-900 text-amber-300 rounded-md px-2.5 py-2 text-[11px] font-mono overflow-x-auto whitespace-nowrap">
                  Date(s) &rarr; Tournament &rarr; Site &rarr; Course/Venue &rarr; Rds &rarr; CC
                  &rarr; Post
                </div>
                <textarea
                  rows={5}
                  value={bulkScheduleLines}
                  onChange={(e) => setBulkScheduleLines(e.target.value)}
                  placeholder={
                    '9/12-13/2026\tGettysburg Fall Invitational\tHome\tHanover Country Club\t2\tNo\tNo\n4/24-26/2027\tCentennial Conference Championship\tNeutral\tWaynesboro CC\t3\tYes\tYes'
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
                      : `Add Tournament (${selectedSeason})`}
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

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={compDate}
                      onChange={(e) => {
                        setCompDate(e.target.value);
                        if (!compEndDate) setCompEndDate(e.target.value);
                      }}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">End Date</label>
                    <input
                      type="date"
                      value={compEndDate}
                      onChange={(e) => setCompEndDate(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Rounds</label>
                    <select
                      value={compTotalRounds}
                      onChange={(e) => setCompTotalRounds(Number(e.target.value))}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                    >
                      <option value={1}>1R (18)</option>
                      <option value={2}>2R (36)</option>
                      <option value={3}>3R (54)</option>
                      <option value={4}>4R (72)</option>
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
                    <label className="block text-xs font-bold text-slate-700 mb-1">Host Course</label>
                    <select
                      value={compCourseId}
                      onChange={(e) => setCompCourseId(e.target.value)}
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
                    {selectedSeason} Schedule ({seasonComps.length} Tournaments)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any row to edit date, site, or CC / Postseason flags &bull; Committed results auto-display
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 uppercase text-slate-500">
                        <th className="py-2 px-2 text-left">Date</th>
                        <th className="py-2 px-1.5 text-center">Order</th>
                        <th className="py-2 px-3 text-left">Tournament</th>
                        <th className="py-2 px-2 text-center">Rds</th>
                        <th className="py-2 px-2 text-center">Site</th>
                        <th className="py-2 px-3 text-left">Result / Team Score</th>
                        <th className="py-2 px-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {seasonComps.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-500">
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
                          const resInfo = tournamentScheduleResults[c.id] || {};
                          const aPlaceFmt = formatOrdinalPlace(c.teamPlace);
                          const bPlaceFmt = formatOrdinalPlace(c.bTeamPlace);
                          const cPlaceFmt = formatOrdinalPlace(c.cTeamPlace);
                          const hasAnyResult =
                            Boolean(aPlaceFmt) ||
                            Boolean(bPlaceFmt) ||
                            Boolean(cPlaceFmt) ||
                            Boolean(resInfo.aScore) ||
                            Boolean(resInfo.bScore) ||
                            Boolean(resInfo.cScore);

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
                                      className="text-slate-700 hover:text-emerald-900 disabled:opacity-30 font-bold px-0.5 cursor-pointer"
                                    >
                                      ↑
                                    </button>
                                    <button
                                      type="button"
                                      disabled={posInDay === sameDayGroup.length - 1}
                                      onClick={() => onReorderComp?.(c.id, 'down')}
                                      className="text-slate-700 hover:text-emerald-900 disabled:opacity-30 font-bold px-0.5 cursor-pointer"
                                    >
                                      ↓
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">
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
                                </div>
                                {c.canonicalEventTitle && c.canonicalEventTitle !== c.name && (
                                  <div className="text-[10px] text-slate-500">
                                    Series: {c.canonicalEventTitle}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-center font-semibold text-slate-700 whitespace-nowrap">
                                {Number(c.totalRounds) || 1}R ({(Number(c.totalRounds) || 1) * 18})
                              </td>
                              <td className="py-2.5 px-2 text-center uppercase text-slate-600">
                                {c.locationType || 'neutral'}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {!hasAnyResult ? (
                                  <span className="text-slate-400">—</span>
                                ) : (
                                  <div className="space-y-1">
                                    {(aPlaceFmt || resInfo.aScore) && (
                                      <div className="flex items-center gap-1.5">
                                        {aPlaceFmt && (
                                          <span className="text-[11px] font-black bg-emerald-900 text-white px-1.5 py-0.5 rounded">
                                            {aPlaceFmt}
                                            {c.totalTeams ? `/${c.totalTeams}` : ''}
                                          </span>
                                        )}
                                        {resInfo.aScore && (
                                          <span className="font-extrabold text-slate-900">
                                            {resInfo.aScore.strokes}{' '}
                                            <span
                                              className={
                                                resInfo.aScore.toPar < 0
                                                  ? 'text-red-600 font-black'
                                                  : 'text-slate-600 font-bold'
                                              }
                                            >
                                              ({formatToPar(resInfo.aScore.toPar)})
                                            </span>
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    {(bPlaceFmt || resInfo.bScore) && (
                                      <div className="flex items-center gap-1.5 text-[11px]">
                                        <span className="font-extrabold bg-amber-100 text-amber-950 px-1.5 py-0.2 rounded">
                                          [B] {bPlaceFmt || 'Team'}
                                        </span>
                                        {resInfo.bScore && (
                                          <span className="font-bold text-slate-700">
                                            {resInfo.bScore.strokes}{' '}
                                            <span
                                              className={
                                                resInfo.bScore.toPar < 0
                                                  ? 'text-red-600 font-black'
                                                  : 'text-slate-500'
                                              }
                                            >
                                              ({formatToPar(resInfo.bScore.toPar)})
                                            </span>
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    {(cPlaceFmt || resInfo.cScore) && (
                                      <div className="flex items-center gap-1.5 text-[11px]">
                                        <span className="font-extrabold bg-cyan-100 text-cyan-950 px-1.5 py-0.2 rounded">
                                          [C] {cPlaceFmt || 'Team'}
                                        </span>
                                        {resInfo.cScore && (
                                          <span className="font-bold text-slate-700">
                                            {resInfo.cScore.strokes}{' '}
                                            <span
                                              className={
                                                resInfo.cScore.toPar < 0
                                                  ? 'text-red-600 font-black'
                                                  : 'text-slate-500'
                                              }
                                            >
                                              ({formatToPar(resInfo.cScore.toPar)})
                                            </span>
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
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
                                  {renderLucideIcon(Trash2, 'h-3.5 w-3.5')}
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
                            Series populate automatically as you add or import tournaments.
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
      {/* COURSES SUB-SECTION (WITH EDITING, DELETE & 18-HOLE LAYOUTS)      */}
      {/* ================================================================= */}
      {masterSection === 'courses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveCourse({
                ...(editingCourseId ? { id: editingCourseId } : {}),
                ...newCourse
              });
              resetCourseForm();
            }}
            className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                {editingCourseId ? 'Edit Course & Tee-Set Profile' : 'Add Course & Tee-Set Profile'}
              </h2>
              {editingCourseId && (
                <button
                  type="button"
                  onClick={resetCourseForm}
                  className="text-[11px] font-bold text-slate-500 hover:text-emerald-900 underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Course Name *</label>
              <input
                type="text"
                value={newCourse.name}
                onChange={(e) => setNewCourse({ ...newCourse, name: e.target.value })}
                placeholder="e.g., Hanover Country Club"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">City, State</label>
              <input
                type="text"
                value={newCourse.city}
                onChange={(e) => setNewCourse({ ...newCourse, city: e.target.value })}
                placeholder="Abbottstown, Pa."
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Men&apos;s Par</label>
                <input
                  type="number"
                  value={newCourse.menPar}
                  onChange={(e) => setNewCourse({ ...newCourse, menPar: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Men&apos;s Yardage
                </label>
                <input
                  type="number"
                  value={newCourse.menYardage}
                  onChange={(e) => setNewCourse({ ...newCourse, menYardage: e.target.value })}
                  placeholder="6650"
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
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
                  value={newCourse.womenPar}
                  onChange={(e) => setNewCourse({ ...newCourse, womenPar: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Women&apos;s Yardage
                </label>
                <input
                  type="number"
                  value={newCourse.womenYardage}
                  onChange={(e) => setNewCourse({ ...newCourse, womenYardage: e.target.value })}
                  placeholder="5820"
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            {/* 18-Hole Par & Yardage Tee-Set Editor */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  18-Hole Par &amp; Yardage Layout
                </span>
                <div className="inline-flex rounded-md border border-slate-300 overflow-hidden text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setCourseTeeTab('M')}
                    className={`px-2 py-0.5 cursor-pointer ${
                      courseTeeTab === 'M'
                        ? 'bg-emerald-900 text-white'
                        : 'bg-slate-50 text-slate-600'
                    }`}
                  >
                    Men&apos;s Tees
                  </button>
                  <button
                    type="button"
                    onClick={() => setCourseTeeTab('W')}
                    className={`px-2 py-0.5 cursor-pointer ${
                      courseTeeTab === 'W'
                        ? 'bg-emerald-900 text-white'
                        : 'bg-slate-50 text-slate-600'
                    }`}
                  >
                    Women&apos;s Tees
                  </button>
                </div>
              </div>

              {(() => {
                const activeHoles =
                  courseTeeTab === 'M' ? newCourse.menHoles : newCourse.womenHoles;
                const renderNineBlock = (sliceStart, sliceEnd, label) => {
                  const nine = activeHoles.slice(sliceStart, sliceEnd);
                  const ninePar = nine.reduce((s, h) => s + (Number(h.par) || 4), 0);
                  const nineYds = nine.reduce((s, h) => s + (Number(h.yards) || 0), 0);
                  return (
                    <div className="overflow-x-auto border border-slate-200 rounded-md">
                      <table className="w-full text-[10px] border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-600">
                            <th className="p-1 text-left">Hole</th>
                            {nine.map((h) => (
                              <th key={h.hole} className="p-1 text-center">
                                {h.hole}
                              </th>
                            ))}
                            <th className="p-1 text-center font-extrabold bg-slate-200">{label}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b border-slate-100">
                            <td className="p-1 font-bold text-slate-600">Par</td>
                            {nine.map((h, i) => (
                              <td key={h.hole} className="p-0.5 text-center">
                                <input
                                  type="number"
                                  min="3"
                                  max="6"
                                  value={h.par}
                                  onChange={(e) =>
                                    updateCourseHoleField(
                                      courseTeeTab,
                                      sliceStart + i,
                                      'par',
                                      e.target.value
                                    )
                                  }
                                  className="w-7 text-center border border-slate-300 rounded py-0.5 bg-white font-bold"
                                />
                              </td>
                            ))}
                            <td className="p-1 text-center font-extrabold bg-slate-50 text-emerald-900">
                              {ninePar}
                            </td>
                          </tr>
                          <tr>
                            <td className="p-1 font-bold text-slate-600">Yds</td>
                            {nine.map((h, i) => (
                              <td key={h.hole} className="p-0.5 text-center">
                                <input
                                  type="number"
                                  value={h.yards || ''}
                                  placeholder="—"
                                  onChange={(e) =>
                                    updateCourseHoleField(
                                      courseTeeTab,
                                      sliceStart + i,
                                      'yards',
                                      e.target.value
                                    )
                                  }
                                  className="w-9 text-center border border-slate-300 rounded py-0.5 bg-white"
                                />
                              </td>
                            ))}
                            <td className="p-1 text-center font-bold bg-slate-50 text-slate-700">
                              {nineYds || '—'}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  );
                };

                return (
                  <div className="space-y-2">
                    {renderNineBlock(0, 9, 'OUT')}
                    {renderNineBlock(9, 18, 'IN')}
                  </div>
                );
              })()}
            </div>

            <button
              type="submit"
              className="w-full bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-xs py-2.5 rounded-md transition cursor-pointer"
            >
              {editingCourseId ? 'Update Course Profile' : 'Save Course Profile'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                Shared Course &amp; Tee-Set Registry ({courses.length})
              </h2>
              <p className="text-xs text-slate-500">
                Click any course row to edit or inspect 18-hole pars &amp; yardages
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 px-3 text-left">Course</th>
                    <th className="py-2 px-3 text-left">Location</th>
                    <th className="py-2 px-3 text-center">Men&apos;s Par / Yds</th>
                    <th className="py-2 px-3 text-center">Women&apos;s Par / Yds</th>
                    <th className="py-2 px-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {courses.map((c) => {
                    const hasMenHoles = Array.isArray(c.menHoles) && c.menHoles.length === 18;
                    const hasWomenHoles =
                      Array.isArray(c.womenHoles) && c.womenHoles.length === 18;
                    const isEditing = editingCourseId === c.id;
                    const isCardOpen = expandedCourseId === c.id;

                    return (
                      <React.Fragment key={c.id}>
                        <tr
                          onClick={() => loadCourseIntoForm(c)}
                          className={
                            isEditing
                              ? 'bg-amber-50/80 cursor-pointer'
                              : 'hover:bg-emerald-50/50 cursor-pointer'
                          }
                        >
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            {c.name}
                            {hasMenHoles && (
                              <span className="ml-2 text-[10px] font-bold bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">
                                18H M
                              </span>
                            )}
                            {hasWomenHoles && (
                              <span className="ml-1 text-[10px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">
                                18H W
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{c.city || '—'}</td>
                          <td className="py-2.5 px-3 text-center font-semibold">
                            Par {c.menPar} {c.menYardage ? `• ${c.menYardage} yds` : ''}
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold">
                            Par {c.womenPar} {c.womenYardage ? `• ${c.womenYardage} yds` : ''}
                          </td>
                          <td
                            className="py-2.5 px-2 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-2">
                              {(hasMenHoles || hasWomenHoles) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCourseId(isCardOpen ? '' : c.id)
                                  }
                                  className="text-[11px] font-bold text-emerald-900 hover:underline cursor-pointer"
                                >
                                  {isCardOpen ? 'Hide' : 'View 18H'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingCourseId === c.id) resetCourseForm();
                                  onDeleteCourse?.(c.id);
                                }}
                                title="Delete course"
                                className="inline-flex items-center text-rose-700 hover:text-rose-900 p-1 rounded hover:bg-rose-50 cursor-pointer"
                              >
                                {renderLucideIcon(Trash2, 'h-3.5 w-3.5')}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isCardOpen && (hasMenHoles || hasWomenHoles) && (
                          <tr className="bg-slate-50">
                            <td colSpan={5} className="p-3 space-y-2">
                              {[
                                { label: "Men's Tee Layout", holes: hasMenHoles ? c.menHoles : null },
                                {
                                  label: "Women's Tee Layout",
                                  holes: hasWomenHoles ? c.womenHoles : null
                                }
                              ]
                                .filter((tItem) => tItem.holes)
                                .map((tItem) => {
                                  const outPar = tItem.holes
                                    .slice(0, 9)
                                    .reduce((s, h) => s + (Number(h.par) || 0), 0);
                                  const inPar = tItem.holes
                                    .slice(9, 18)
                                    .reduce((s, h) => s + (Number(h.par) || 0), 0);
                                  const outYds = tItem.holes
                                    .slice(0, 9)
                                    .reduce((s, h) => s + (Number(h.yards) || 0), 0);
                                  const inYds = tItem.holes
                                    .slice(9, 18)
                                    .reduce((s, h) => s + (Number(h.yards) || 0), 0);
                                  return (
                                    <div
                                      key={tItem.label}
                                      className="overflow-x-auto bg-white border border-slate-200 rounded-md p-2"
                                    >
                                      <div className="text-[10px] font-extrabold uppercase text-emerald-900 mb-1">
                                        {tItem.label} (Par {outPar + inPar}
                                        {outYds + inYds > 0 ? ` • ${outYds + inYds} yds` : ''})
                                      </div>
                                      <table className="w-full text-[10px] border-collapse">
                                        <thead>
                                          <tr className="bg-slate-100 text-slate-600">
                                            <th className="p-1 text-left">Hole</th>
                                            {tItem.holes.slice(0, 9).map((h) => (
                                              <th key={h.hole} className="p-1 text-center">
                                                {h.hole}
                                              </th>
                                            ))}
                                            <th className="p-1 text-center font-bold bg-slate-200">
                                              OUT
                                            </th>
                                            {tItem.holes.slice(9, 18).map((h) => (
                                              <th key={h.hole} className="p-1 text-center">
                                                {h.hole}
                                              </th>
                                            ))}
                                            <th className="p-1 text-center font-bold bg-slate-200">
                                              IN
                                            </th>
                                            <th className="p-1 text-center font-extrabold bg-emerald-100 text-emerald-950">
                                              TOT
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          <tr className="border-b border-slate-100">
                                            <td className="p-1 font-bold text-slate-700">Par</td>
                                            {tItem.holes.slice(0, 9).map((h) => (
                                              <td key={h.hole} className="p-1 text-center font-bold">
                                                {h.par}
                                              </td>
                                            ))}
                                            <td className="p-1 text-center font-bold bg-slate-50">
                                              {outPar}
                                            </td>
                                            {tItem.holes.slice(9, 18).map((h) => (
                                              <td key={h.hole} className="p-1 text-center font-bold">
                                                {h.par}
                                              </td>
                                            ))}
                                            <td className="p-1 text-center font-bold bg-slate-50">
                                              {inPar}
                                            </td>
                                            <td className="p-1 text-center font-extrabold bg-emerald-50">
                                              {outPar + inPar}
                                            </td>
                                          </tr>
                                          {outYds + inYds > 0 && (
                                            <tr className="text-slate-500">
                                              <td className="p-1 font-semibold">Yds</td>
                                              {tItem.holes.slice(0, 9).map((h) => (
                                                <td key={h.hole} className="p-1 text-center">
                                                  {h.yards || '—'}
                                                </td>
                                              ))}
                                              <td className="p-1 text-center font-bold bg-slate-50">
                                                {outYds || '—'}
                                              </td>
                                              {tItem.holes.slice(9, 18).map((h) => (
                                                <td key={h.hole} className="p-1 text-center">
                                                  {h.yards || '—'}
                                                </td>
                                              ))}
                                              <td className="p-1 text-center font-bold bg-slate-50">
                                                {inYds || '—'}
                                              </td>
                                              <td className="p-1 text-center font-bold bg-emerald-50/60">
                                                {outYds + inYds}
                                              </td>
                                            </tr>
                                          )}
                                        </tbody>
                                      </table>
                                    </div>
                                  );
                                })}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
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
              Add Academic Golf Season
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Season ID (e.g., 2023-24) *
              </label>
              <input
                type="text"
                value={newSeasonId}
                onChange={(e) => setNewSeasonId(e.target.value)}
                placeholder="2023-24"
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
                  <th className="py-2 px-3 text-left">Terms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {seasons.map((s) => (
                  <tr key={s.seasonId}>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{s.label}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      Fall &amp; Spring Championship Segments
                    </td>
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
                  Confirm Cross-Season Golfer Matches ({selectedSeason})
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
                {renderLucideIcon(X, 'h-4 w-4')}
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
                          <option value="">Create New Career Golfer ({row.name})</option>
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
                {renderLucideIcon(Check, 'h-3.5 w-3.5')}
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
                {renderLucideIcon(X, 'h-4 w-4')}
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
                      <td className="py-2 px-2 text-slate-600">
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
                {renderLucideIcon(Check, 'h-3.5 w-3.5')}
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
                {renderLucideIcon(X, 'h-4 w-4')}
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
              <h3 className="text-base font-extrabold text-emerald-950">Merge Duplicate Golfer</h3>
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                {renderLucideIcon(X, 'h-4 w-4')}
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
              <h3 className="text-base font-extrabold text-emerald-950">Merge Tournament Series</h3>
              <button
                type="button"
                onClick={() => setShowSeriesMergeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                {renderLucideIcon(X, 'h-4 w-4')}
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
// 6. PILLAR 2: TOURNAMENT & ROUND INGESTION (CLIPPD / HOLE-BY-HOLE / HISTORICAL)
// ============================================================================
function buildBlank18Holes(template, fallbackPar = 72) {
  if (Array.isArray(template) && template.length === 18) {
    return template.map((h, i) => ({
      hole: i + 1,
      par: Number(h.par) || 4,
      yards: Number(h.yards) || 0,
      score: ''
    }));
  }
  const perHole = Math.round((Number(fallbackPar) || 72) / 18) || 4;
  return Array.from({ length: 18 }, (_, i) => ({
    hole: i + 1,
    par: perHole,
    yards: 0,
    score: ''
  }));
}

function recalculateCount4Of5(rows) {
  const groups = {};
  rows.forEach((row, idx) => {
    const sq = row.squad || 'A';
    if (sq !== 'A' && sq !== 'B' && sq !== 'C') return;
    if (row.status !== 'OK' || !Number(row.strokes)) return;
    const key = `${sq}__R${Number(row.roundNum) || 1}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push({ idx, strokes: Number(row.strokes) });
  });

  const countedIndices = new Set();
  Object.values(groups).forEach((list) => {
    list
      .sort((a, b) => a.strokes - b.strokes)
      .slice(0, 4)
      .forEach((item) => countedIndices.add(item.idx));
  });

  return rows.map((row, idx) => {
    const sq = row.squad || 'A';
    if (sq === 'IND' || row.status !== 'OK') {
      return { ...row, counted: false };
    }
    return { ...row, counted: countedIndices.has(idx) };
  });
}

function TournamentIngestionSection({
  gender,
  selectedSeason,
  seasonComps,
  genderRoster,
  courses,
  existingRounds,
  allGenderRounds = [],
  onCommitTournament,
  onCommitHistoricalBulk,
  onSaveCourse,
  onSaveComp,
  onDeleteRound,
  onDeleteTournamentRounds,
  onGoToSchedule
}) {
  const [selectedTournamentId, setSelectedTournamentId] = useState(seasonComps[0]?.id || '');
  const [targetRoundNum, setTargetRoundNum] = useState(1);
  const [ingestMode, setIngestMode] = useState('clippd'); // 'clippd' | 'manual' | 'historical'
  const [clippdUrl, setClippdUrl] = useState('');
  const [clippdFetching, setClippdFetching] = useState(false);
  const [rawPaste, setRawPaste] = useState('');
  const [parseFeedback, setParseFeedback] = useState('');

  const [teamPlace, setTeamPlace] = useState('');
  const [bTeamPlace, setBTeamPlace] = useState('');
  const [cTeamPlace, setCTeamPlace] = useState('');
  const [totalTeams, setTotalTeams] = useState('');

  const [stagedRows, setStagedRows] = useState([]);
  const [expandedRowKey, setExpandedRowKey] = useState('');
  const [showHoleTemplateEditor, setShowHoleTemplateEditor] = useState(false);
  const [saveHolesToCourse, setSaveHolesToCourse] = useState(true);
  const [missingCoursePrompt, setMissingCoursePrompt] = useState(null);
  const [savingMissingCourse, setSavingMissingCourse] = useState(false);
  const [pulledRoundCourses, setPulledRoundCourses] = useState([]);

  // Historical Google Sheets Bulk Importer State (TournData + PlayerData)
  const [histTournPaste, setHistTournPaste] = useState('');
  const [histPlayerPaste, setHistPlayerPaste] = useState('');
  const [histPreview, setHistPreview] = useState(null);
  const [histCommitting, setHistCommitting] = useState(false);
  const [histFeedback, setHistFeedback] = useState('');

  const [postCommitSummary, setPostCommitSummary] = useState(null);

  useEffect(() => {
    if (seasonComps.length > 0 && !seasonComps.some((t) => t.id === selectedTournamentId)) {
      setSelectedTournamentId(seasonComps[0].id);
    }
  }, [seasonComps, selectedTournamentId]);

  const activeTournament = useMemo(() => {
    return (
      seasonComps.find((t) => t.id === selectedTournamentId) ||
      seasonComps[0] ||
      null
    );
  }, [seasonComps, selectedTournamentId]);

  const activeCourse = useMemo(() => {
    if (!activeTournament) return courses[0] || null;

    const venueRaw = String(activeTournament.venue || '').trim();
    const byId = courses.find((c) => c.id === activeTournament.courseId) || null;

    if (venueRaw) {
      const venuePart = venueRaw.split('/')[0].trim();
      const byVenue = findMatchingCourse(courses, venuePart);
      if (byVenue) return byVenue;
    }

    return byId || courses[0] || null;
  }, [courses, activeTournament]);

  const [holeTemplate, setHoleTemplate] = useState(() =>
    buildBlank18Holes(
      gender === 'M' ? activeCourse?.menHoles : activeCourse?.womenHoles,
      gender === 'M' ? activeCourse?.menPar || 72 : activeCourse?.womenPar || 72
    )
  );

  useEffect(() => {
    if (!activeTournament) return;
    setTeamPlace(activeTournament.teamPlace || '');
    setBTeamPlace(activeTournament.bTeamPlace || '');
    setCTeamPlace(activeTournament.cTeamPlace || '');
    setTotalTeams(activeTournament.totalTeams ? String(activeTournament.totalTeams) : '');
    const savedHoles = gender === 'M' ? activeCourse?.menHoles : activeCourse?.womenHoles;
    const defaultPar = gender === 'M' ? activeCourse?.menPar || 72 : activeCourse?.womenPar || 72;
    setHoleTemplate(buildBlank18Holes(savedHoles, defaultPar));
  }, [activeTournament, activeCourse, gender]);

  const defaultRoundPar = useMemo(() => {
    const sum = holeTemplate.reduce((s, h) => s + (Number(h.par) || 0), 0);
    if (sum >= 65 && sum <= 76) return sum;
    return gender === 'M' ? activeCourse?.menPar || 72 : activeCourse?.womenPar || 72;
  }, [holeTemplate, activeCourse, gender]);

  // --- DIRECT CLIPPD URL FETCHER ---
  async function handleFetchFromClippdUrl() {
    const match = String(clippdUrl || '').match(/tournaments\/(\d+)/i);
    if (!match) {
      setParseFeedback(
        'Enter a valid Clippd tournament URL (e.g., https://scoreboard.clippd.com/tournaments/245586/scoring/team).'
      );
      return;
    }

    const tournamentNum = match[1];
    setClippdFetching(true);
    setParseFeedback(`Querying /api/clippd for Tournament #${tournamentNum}...`);

    try {
      const res = await withTimeout(
        fetch(`/api/clippd?tournamentId=${encodeURIComponent(tournamentNum)}&_t=${Date.now()}`, {
          cache: 'no-store'
        }),
        14000
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        setParseFeedback(
          `Endpoint /api/clippd returned HTTP ${res.status}${
            errText ? `: ${errText.slice(0, 140)}` : ''
          }. Make sure api/clippd.js is deployed on Vercel, or use Smart Paste below.`
        );
        return;
      }

      const payload = await res.json();

      if (payload.error) {
        setParseFeedback(`Clippd API notice: ${payload.error}`);
        return;
      }

      if (payload.teamPlace) setTeamPlace(String(payload.teamPlace));
      if (payload.bTeamPlace) setBTeamPlace(String(payload.bTeamPlace));
      if (payload.cTeamPlace) setCTeamPlace(String(payload.cTeamPlace));
      if (payload.totalTeams) setTotalTeams(String(payload.totalTeams));

      let activeTemplateForCourse = holeTemplate;
      if (Array.isArray(payload.holeTemplate) && payload.holeTemplate.length === 18) {
        activeTemplateForCourse = payload.holeTemplate.map((h, i) => ({
          hole: i + 1,
          par: Number(h.par) || 4,
          yards: Number(h.yards) || 0,
          score: ''
        }));
        setHoleTemplate(activeTemplateForCourse);
      }

      const pulledCourseName = String(payload.courseName || '').trim();
      const rawRoundCourses =
        Array.isArray(payload.roundCourses) && payload.roundCourses.length > 0
          ? payload.roundCourses
          : pulledCourseName
          ? [
              {
                roundNum: 1,
                courseName: pulledCourseName,
                city: String(payload.courseCity || '').trim(),
                par: activeTemplateForCourse.reduce((s, h) => s + (Number(h.par) || 4), 0) || 72,
                yardage: activeTemplateForCourse.reduce((s, h) => s + (Number(h.yards) || 0), 0) || '',
                holes: activeTemplateForCourse.map((h, i) => ({
                  hole: i + 1,
                  par: Number(h.par) || 4,
                  yards: Number(h.yards) || 0
                }))
              }
            ]
          : [];

      setPulledRoundCourses(rawRoundCourses);

      const seenCourseKeys = new Set();
      const missingList = [];
      const matchedRoundMap = {};

      rawRoundCourses.forEach((rc) => {
        const rcName = String(rc.courseName || '').trim();
        if (!rcName) return;
        const existingMatch = findMatchingCourse(courses, rcName);
        if (existingMatch) {
          matchedRoundMap[rc.roundNum] = existingMatch.id;
        } else {
          const normKey = normalizeCourseKey(rcName);
          if (!seenCourseKeys.has(normKey)) {
            seenCourseKeys.add(normKey);
            missingList.push({
              roundNum: rc.roundNum,
              name: rcName,
              city: String(rc.city || payload.courseCity || '').trim(),
              par: Number(rc.par) || 72,
              yardage: Number(rc.yardage) || '',
              holes: Array.isArray(rc.holes) && rc.holes.length === 18 ? rc.holes : []
            });
          }
        }
      });

      if (missingList.length > 0) {
        setMissingCoursePrompt({
          courses: missingList,
          matchedRoundMap
        });
      } else {
        setMissingCoursePrompt(null);
      }

      const primaryMatchedId =
        matchedRoundMap[1] || Object.values(matchedRoundMap)[0] || '';
      const hasRoundCourses = Object.keys(matchedRoundMap).length > 0;
      if (activeTournament && (primaryMatchedId || hasRoundCourses)) {
        await onSaveComp?.({
          ...activeTournament,
          courseId: primaryMatchedId || activeTournament.courseId,
          roundCourses: {
            ...(activeTournament.roundCourses || {}),
            ...matchedRoundMap
          },
          teamPlace: payload.teamPlace ? String(payload.teamPlace) : activeTournament.teamPlace || '',
          bTeamPlace: payload.bTeamPlace ? String(payload.bTeamPlace) : activeTournament.bTeamPlace || '',
          cTeamPlace: payload.cTeamPlace ? String(payload.cTeamPlace) : activeTournament.cTeamPlace || '',
          totalTeams: Number(payload.totalTeams) || activeTournament.totalTeams || 0
        });
      }

      if (Array.isArray(payload.entries) && payload.entries.length > 0) {
        const mapped = payload.entries.map((item, idx) => {
          const identity = resolveAthleteIdentity(item.playerName, genderRoster);
          return {
            tempKey: `clippd_${tournamentNum}_${Date.now()}_${idx}`,
            playerName: identity.athlete?.name || item.playerName,
            playerId: identity.athlete?.id || '',
            matchType: identity.matchType,
            roundNum: Number(item.roundNum) || targetRoundNum,
            courseName: item.courseName || '',
            strokes: Number(item.strokes) || defaultRoundPar,
            par: Number(item.par) || defaultRoundPar,
            squad: item.squad || 'A',
            counted: item.squad !== 'IND',
            finishPos: item.finishPos || '',
            status: item.status || 'OK',
            holes: Array.isArray(item.holes) ? item.holes : []
          };
        });
        setStagedRows(recalculateCount4Of5(mapped));
      }

      setParseFeedback(
        payload.debugNote ||
          `Server reached Clippd #${tournamentNum}, but no Gettysburg rows matched yet. Use Smart Paste below.`
      );
    } catch (err) {
      setParseFeedback(
        `Unable to reach /api/clippd (${err?.message || 'network error'}). Deploy api/clippd.js to Vercel or use Smart Paste below.`
      );
    } finally {
      setClippdFetching(false);
    }
  }

  // --- HISTORICAL GOOGLE SHEETS PARSER (TournData + PlayerData) ---
  function handlePreviewHistoricalSheets() {
    const tournLines = String(histTournPaste || '')
      .replace(/\r/g, '')
      .split('\n')
      .filter((l) => l.trim().length > 0);
    const playerLines = String(histPlayerPaste || '')
      .replace(/\r/g, '')
      .split('\n')
      .filter((l) => l.trim().length > 0);

    if (tournLines.length === 0 && playerLines.length === 0) {
      setHistFeedback('Paste rows from TournData and/or PlayerData first.');
      return;
    }

    const normalizeSeasonLabel = (raw) => {
      const s = String(raw || '').trim();
      const m = s.match(/^(\d{4})[-/](\d{2,4})$/);
      if (!m) return s;
      return `${m[1]}-${m[2].slice(-2)}`;
    };

    const buildEventKey = (season, isoDate, rawTournName) =>
      `${season}__${isoDate || 'nodate'}__${normalizePersonKey(
        canonicalizeEventTitle(rawTournName) || rawTournName
      )}`;

    const eventMap = new Map();
    tournLines.forEach((line, idx) => {
      const cols = line.split('\t').map((c) => c.trim());
      if (idx === 0 && /^season$/i.test(cols[0] || '') && /^date$/i.test(cols[1] || '')) return;
      const season = normalizeSeasonLabel(cols[0]);
      const rawDate = cols[1] || '';
      const squadFlag = (cols[2] || '').toUpperCase();
      const place = cols[3] || '';
      const numTeams = Number(cols[4]) || 0;
      const tournName = cols[5] || '';
      if (!season || !tournName) return;

      const startDate = normalizeScheduleDate(rawDate, season);
      const courseName = cols[6] || '';
      const par = Number(cols[7]) || 0;
      const yardage = Number(cols[8]) || 0;
      const city = [cols[9], cols[10]].filter(Boolean).join(', ');
      const rds = Number(cols[11]) || 1;
      const rd1Raw = (cols[12] || '').trim().toLowerCase();
      const isDnc = /^(dnc|dns|wd|dq)$/.test(rd1Raw);

      const evKey = buildEventKey(season, startDate, tournName);
      const existing = eventMap.get(evKey) || {
        eventKey: evKey,
        season,
        startDate,
        name: tournName,
        courseName,
        par,
        yardage,
        city,
        totalRounds: rds,
        teamPlace: '',
        bTeamPlace: '',
        cTeamPlace: '',
        totalTeams: numTeams,
        isIndOnly: true
      };

      if (!existing.courseName && courseName) existing.courseName = courseName;
      if (!existing.par && par) existing.par = par;
      if (!existing.yardage && yardage) existing.yardage = yardage;
      if (!existing.city && city) existing.city = city;
      if (numTeams > existing.totalTeams) existing.totalTeams = numTeams;

      if (squadFlag === 'B') {
        existing.bTeamPlace = place || existing.bTeamPlace;
        if (!isDnc) existing.isIndOnly = false;
      } else if (squadFlag === 'C') {
        existing.cTeamPlace = place || existing.cTeamPlace;
        if (!isDnc) existing.isIndOnly = false;
      } else if (squadFlag === 'A' || (place && !isDnc)) {
        existing.teamPlace = place || existing.teamPlace;
        if (!isDnc) existing.isIndOnly = false;
      }

      eventMap.set(evKey, existing);
    });

    const parsedPlayers = [];
    playerLines.forEach((line, idx) => {
      const cols = line.split('\t').map((c) => c.trim());
      if (idx === 0 && /^season$/i.test(cols[0] || '') && /^date$/i.test(cols[1] || '')) return;
      const season = normalizeSeasonLabel(cols[0]);
      const rawDate = cols[1] || '';
      const tournName = cols[2] || '';
      const courseName = cols[3] || '';
      const par = Number(cols[4]) || 0;
      const yardage = Number(cols[5]) || 0;
      const city = [cols[6], cols[7]].filter(Boolean).join(', ');
      const rds = Number(cols[8]) || 1;
      const finishPos = cols[9] || '';
      const playerName = cols[10] || '';
      const classYear = cols[11] || '';
      if (!season || !tournName || !playerName) return;

      const startDate = normalizeScheduleDate(rawDate, season);
      const evKey = buildEventKey(season, startDate, tournName);

      const roundScores = [];
      [cols[12], cols[13], cols[14], cols[15]].forEach((rawSc, rIdx) => {
        const token = String(rawSc || '').trim();
        if (!token) return;
        if (/^(wd|dq|dnc|dns)$/i.test(token)) {
          roundScores.push({ roundNum: rIdx + 1, strokes: null, status: token.toUpperCase() });
        } else {
          const num = Number(token);
          if (!Number.isNaN(num) && num >= 50 && num <= 220) {
            roundScores.push({ roundNum: rIdx + 1, strokes: num, status: 'OK' });
          }
        }
      });

      if (roundScores.length === 0) return;

      const identity = resolveAthleteIdentity(playerName, genderRoster);
      parsedPlayers.push({
        tempKey: `hp_${idx}_${playerName}`,
        eventKey: evKey,
        season,
        startDate,
        tournamentName: tournName,
        courseName,
        par,
        yardage,
        city,
        totalRounds: rds,
        finishPos,
        playerName,
        classYear,
        matchType: identity.matchType,
        linkToAthleteId: identity.athlete?.id || '',
        matchedAthleteName: identity.athlete?.name || '',
        roundScores
      });
    });

    const newCoursesMap = new Map();
    const inspectCourseCandidate = (cName, city, par, yardage) => {
      const clean = String(cName || '').trim();
      if (!clean) return;
      if (findMatchingCourse(courses, clean)) return;
      const norm = normalizeCourseKey(clean);
      if (!newCoursesMap.has(norm)) {
        newCoursesMap.set(norm, {
          name: clean,
          city: city || '',
          par: Number(par) || 72,
          yardage: Number(yardage) || ''
        });
      } else {
        const prev = newCoursesMap.get(norm);
        if (!prev.city && city) prev.city = city;
        if ((!prev.par || prev.par === 72) && Number(par)) prev.par = Number(par);
        if (!prev.yardage && Number(yardage)) prev.yardage = Number(yardage);
      }
    };

    eventMap.forEach((ev) => inspectCourseCandidate(ev.courseName, ev.city, ev.par, ev.yardage));
    parsedPlayers.forEach((pp) =>
      inspectCourseCandidate(pp.courseName, pp.city, pp.par, pp.yardage)
    );

    const seasonsDetected = Array.from(
      new Set([
        ...Array.from(eventMap.values()).map((e) => e.season),
        ...parsedPlayers.map((p) => p.season)
      ])
    ).sort();

    const totalRoundsCount = parsedPlayers.reduce((s, p) => s + p.roundScores.length, 0);
    const uniqueGolfers = Array.from(
      new Map(
        parsedPlayers.map((p) => [
          normalizePersonKey(p.playerName),
          {
            playerName: p.playerName,
            matchType: p.matchType,
            linkToAthleteId: p.linkToAthleteId,
            matchedAthleteName: p.matchedAthleteName
          }
        ])
      ).values()
    );

    setHistFeedback('');
    setHistPreview({
      parsedTournaments: Array.from(eventMap.values()),
      parsedPlayers,
      newCourses: Array.from(newCoursesMap.values()),
      seasonsDetected,
      totalRoundsCount,
      uniqueGolfers
    });
  }

  // --- SMART CLIPPD / LEADERBOARD / HOLE-BY-HOLE PARSER ---
  function handleParseScoreboard() {
    const text = String(rawPaste || '').replace(/\r/g, '');
    if (!text.trim()) return;

    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let currentSquad = 'A';
    let parsedCourseHoles = [...holeTemplate];
    let detectedParRow = null;
    let detectedYardsRow = null;
    const extracted = [];

    const extract18ScoresFromTokens = (tokens) => {
      const nums = tokens
        .map((t) => Number(String(t).replace(/[^0-9]/g, '')))
        .filter((n) => n >= 1 && n <= 15);
      if (nums.length === 18) return nums;
      if (nums.length >= 20) {
        const front9 = nums.slice(0, 9);
        const back9 = nums.slice(10, 19);
        if (front9.length === 9 && back9.length === 9) {
          return [...front9, ...back9];
        }
      }
      return null;
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (/gettysburg\s*[\[(]?\s*c\s*[\])]?/i.test(line)) {
        currentSquad = 'C';
      } else if (/gettysburg\s*[\[(]?\s*b\s*[\])]?/i.test(line) || /gettysburg\s*-\s*blue/i.test(line)) {
        currentSquad = 'B';
      } else if (/gettysburg\s*[\[(]?\s*a\s*[\])]?/i.test(line)) {
        currentSquad = 'A';
      } else if (/gettysburg.*\(ind/i.test(line)) {
        currentSquad = 'IND';
      }

      const cols = line.includes('\t')
        ? line.split('\t').map((c) => c.trim())
        : line.split(/\s{2,}/).map((c) => c.trim());

      if (/^(yards|yardage|yds)\b/i.test(cols[0] || '')) {
        const yNums = cols
          .slice(1)
          .map((c) => Number(String(c).replace(/[^0-9]/g, '')))
          .filter((n) => n >= 70 && n <= 700);
        if (yNums.length === 18) detectedYardsRow = yNums;
        else if (yNums.length >= 20) detectedYardsRow = [...yNums.slice(0, 9), ...yNums.slice(10, 19)];
        continue;
      }

      if (/^par\b/i.test(cols[0] || '')) {
        const pNums = cols
          .slice(1)
          .map((c) => Number(String(c).replace(/[^0-9]/g, '')))
          .filter((n) => n >= 3 && n <= 6);
        if (pNums.length === 18) detectedParRow = pNums;
        else if (pNums.length >= 20) detectedParRow = [...pNums.slice(0, 9), ...pNums.slice(10, 19)];
        continue;
      }

      if (/^(#|pos|rank|player|golfer|hole|1\s+2\s+3)/i.test(cols[0] || '')) {
        continue;
      }

      const isGettysburgLine = /gettysburg/i.test(line);
      const hasOtherSchool =
        !isGettysburgLine &&
        /(dickinson|alvernia|millersville|stevenson|albright|catholic|juniata|goucher|salisbury|susquehanna|lycoming|lancaster|lebanon|washington|ursinus|wilson|franklin|muhlenberg|mcdaniel|swarthmore)/i.test(
          line
        );
      if (hasOtherSchool) continue;

      const holeScores = extract18ScoresFromTokens(cols.slice(1));
      if (holeScores && cols[0] && /[a-zA-Z]{2,}/.test(cols[0])) {
        let rawName = cols[0]
          .replace(/gettysburg\s*[\[(]?[abcind]*[\])]?/gi, '')
          .replace(/\((ind|i)\)/gi, '')
          .trim();
        let rowSquad = currentSquad;
        if (/\(c\)|\[c\]/i.test(cols[0])) rowSquad = 'C';
        else if (/\(b\)|\[b\]/i.test(cols[0])) rowSquad = 'B';
        if (/\(ind\)|\(i\)/i.test(cols[0])) rowSquad = 'IND';

        const identity = resolveAthleteIdentity(rawName, genderRoster);
        const activePars = detectedParRow || parsedCourseHoles.map((h) => h.par);
        const activeYards = detectedYardsRow || parsedCourseHoles.map((h) => h.yards);
        const holesBuilt = holeScores.map((sc, hIdx) => ({
          hole: hIdx + 1,
          par: activePars[hIdx] || 4,
          yards: activeYards[hIdx] || 0,
          score: sc
        }));
        const totalStrokes = holeScores.reduce((s, n) => s + n, 0);
        const totalPar = holesBuilt.reduce((s, h) => s + h.par, 0);

        extracted.push({
          tempKey: `st_${Date.now()}_${extracted.length}`,
          playerName: identity.athlete?.name || rawName,
          playerId: identity.athlete?.id || '',
          matchType: identity.matchType,
          roundNum: targetRoundNum,
          strokes: totalStrokes,
          par: totalPar,
          squad: rowSquad,
          counted: rowSquad !== 'IND',
          finishPos: '',
          status: 'OK',
          holes: holesBuilt
        });
        continue;
      }

      if (isGettysburgLine || cols.length >= 3) {
        let rowSquad = currentSquad;
        if (/gettysburg\s*[\[(]c[\])]/i.test(line)) rowSquad = 'C';
        else if (/gettysburg\s*[\[(]b[\])]/i.test(line)) rowSquad = 'B';
        else if (/gettysburg\s*[\[(]a[\])]/i.test(line)) rowSquad = 'A';
        else if (/\(ind\)|\[ind\]/i.test(line)) rowSquad = 'IND';

        const posToken = /^(T?\d+|\d+(st|nd|rd|th))$/i.test(cols[0]) ? cols[0] : '';

        const nameCol = cols.find(
          (c) =>
            /[a-zA-Z]{2,}\s+[a-zA-Z]{2,}/.test(c) &&
            !/gettysburg/i.test(c) &&
            !/^[+-]?\d+$/.test(c)
        );

        if (nameCol) {
          const cleanPlayerName = nameCol.replace(/\((ind|i)\)/gi, '').trim();
          const identity = resolveAthleteIdentity(cleanPlayerName, genderRoster);

          const numericCols = cols.filter((c) => /^[+-]?\d+$/.test(c) || c === 'E');
          const grossScores = numericCols
            .map((c) => Number(c))
            .filter((n) => !Number.isNaN(n) && n >= 58 && n <= 125);

          if (grossScores.length > 0) {
            const roundScores =
              grossScores.length >= 3 &&
              grossScores[grossScores.length - 1] ===
                grossScores.slice(0, -1).reduce((s, n) => s + n, 0)
                ? grossScores.slice(0, -1)
                : grossScores;

            roundScores.forEach((sc, rIdx) => {
              extracted.push({
                tempKey: `st_${Date.now()}_${extracted.length}_${rIdx}`,
                playerName: identity.athlete?.name || cleanPlayerName,
                playerId: identity.athlete?.id || '',
                matchType: identity.matchType,
                roundNum: roundScores.length > 1 ? rIdx + 1 : targetRoundNum,
                strokes: sc,
                par: defaultRoundPar,
                squad: rowSquad,
                counted: rowSquad !== 'IND',
                finishPos: posToken,
                status: 'OK',
                holes: []
              });
            });
          } else {
            const parRelTokens = cols.filter((c) => /^[+-]\d+$/.test(c) || c === 'E');
            const perRoundRel =
              parRelTokens.length >= 2 ? parRelTokens.slice(1) : parRelTokens;
            perRoundRel.forEach((tok, rIdx) => {
              const diff = tok === 'E' ? 0 : Number(tok);
              if (!Number.isNaN(diff) && diff >= -15 && diff <= 55) {
                extracted.push({
                  tempKey: `st_${Date.now()}_${extracted.length}_${rIdx}`,
                  playerName: identity.athlete?.name || cleanPlayerName,
                  playerId: identity.athlete?.id || '',
                  matchType: identity.matchType,
                  roundNum: perRoundRel.length > 1 ? rIdx + 1 : targetRoundNum,
                  strokes: defaultRoundPar + diff,
                  par: defaultRoundPar,
                  squad: rowSquad,
                  counted: rowSquad !== 'IND',
                  finishPos: posToken,
                  status: 'OK',
                  holes: []
                });
              }
            });
          }
        }
      }
    }

    if (detectedParRow || detectedYardsRow) {
      parsedCourseHoles = holeTemplate.map((h, idx) => ({
        hole: idx + 1,
        par: detectedParRow ? detectedParRow[idx] : h.par,
        yards: detectedYardsRow ? detectedYardsRow[idx] : h.yards,
        score: ''
      }));
      setHoleTemplate(parsedCourseHoles);
    }

    if (extracted.length === 0) {
      setParseFeedback(
        'No Gettysburg player rows matched yet. Try copying the expanded team table (Player + 1..18 + RD) or player leaderboard rows, or add rows manually below.'
      );
      return;
    }

    const withCounted = recalculateCount4Of5(extracted);
    setStagedRows(withCounted);
    const holeCount = withCounted.filter((r) => r.holes?.length === 18).length;
    setParseFeedback(
      `Parsed ${withCounted.length} player-round entries (${holeCount} with full 18-hole scorecards). Auto-calculated Count 4-of-5 for A & B squads.`
    );
  }

  function handleAddManualRow(with18Holes = false) {
    const newRow = {
      tempKey: `man_${Date.now()}_${stagedRows.length}`,
      playerName: genderRoster[0]?.name || '',
      playerId: genderRoster[0]?.id || '',
      matchType: genderRoster[0] ? 'exact' : 'new',
      roundNum: targetRoundNum,
      strokes: defaultRoundPar,
      par: defaultRoundPar,
      squad: 'A',
      counted: true,
      finishPos: '',
      status: 'OK',
      holes: with18Holes ? buildBlank18Holes(holeTemplate, defaultRoundPar) : []
    };
    const updated = recalculateCount4Of5([...stagedRows, newRow]);
    setStagedRows(updated);
    if (with18Holes) {
      setExpandedRowKey(newRow.tempKey);
    }
  }

  function handleHoleScoreChange(rowKey, holeIdx, rawVal) {
    const nextRows = stagedRows.map((row) => {
      if (row.tempKey !== rowKey) return row;
      const baseHoles =
        row.holes && row.holes.length === 18
          ? row.holes
          : buildBlank18Holes(holeTemplate, row.par);
      const updatedHoles = baseHoles.map((h, idx) =>
        idx === holeIdx
          ? { ...h, score: rawVal === '' ? '' : Number(rawVal) }
          : h
      );
      const completedSum = updatedHoles.reduce((s, h) => s + (Number(h.score) || 0), 0);
      const totalPar = updatedHoles.reduce((s, h) => s + (Number(h.par) || 4), 0);
      return {
        ...row,
        holes: updatedHoles,
        par: totalPar,
        strokes: completedSum > 0 ? completedSum : row.strokes
      };
    });
    setStagedRows(recalculateCount4Of5(nextRows));
  }

  const stagingSummary = useMemo(() => {
    const aCounted = stagedRows.filter((r) => r.squad === 'A' && r.counted && r.status === 'OK');
    const bCounted = stagedRows.filter((r) => r.squad === 'B' && r.counted && r.status === 'OK');
    const cCounted = stagedRows.filter((r) => r.squad === 'C' && r.counted && r.status === 'OK');
    const aTotal = aCounted.reduce((s, r) => s + (Number(r.strokes) || 0), 0);
    const aPar = aCounted.reduce((s, r) => s + (Number(r.par) || 0), 0);
    const bTotal = bCounted.reduce((s, r) => s + (Number(r.strokes) || 0), 0);
    const bPar = bCounted.reduce((s, r) => s + (Number(r.par) || 0), 0);
    const cTotal = cCounted.reduce((s, r) => s + (Number(r.strokes) || 0), 0);
    const cPar = cCounted.reduce((s, r) => s + (Number(r.par) || 0), 0);

    const aces = [];
    let eagles = 0;
    let birdies = 0;
    stagedRows.forEach((r) => {
      (r.holes || []).forEach((h) => {
        const sc = Number(h.score);
        const p = Number(h.par);
        if (sc === 1) {
          aces.push({ player: r.playerName, hole: h.hole, yards: h.yards, roundNum: r.roundNum });
        }
        if (sc > 0 && p > 0) {
          if (sc - p <= -2) eagles++;
          else if (sc - p === -1) birdies++;
        }
      });
    });

    return {
      aCount: aCounted.length,
      aTotal,
      aToPar: aTotal - aPar,
      bCount: bCounted.length,
      bTotal,
      bToPar: bTotal - bPar,
      cCount: cCounted.length,
      cTotal,
      cToPar: cTotal - cPar,
      aces,
      eagles,
      birdies
    };
  }, [stagedRows]);

  const computeSuperlativeBadges = (candidateRows, baselineRounds, tournamentMeta) => {
    const validCandidates = (candidateRows || []).filter(
      (r) => r.status === 'OK' && Number(r.strokes) > 0
    );
    if (validCandidates.length === 0) return [];

    const badges = [];
    const trnId = tournamentMeta?.id || '';
    const trnSeason = tournamentMeta?.season || selectedSeason;

    const priorAllRounds = (baselineRounds || []).filter(
      (r) => r.status === 'OK' && typeof r.strokes === 'number' && r.tournamentId !== trnId
    );
    const priorSeasonRounds = priorAllRounds.filter((r) => r.season === trnSeason);

    const priorCareerLow18 =
      priorAllRounds.length > 0 ? Math.min(...priorAllRounds.map((r) => r.strokes)) : null;
    const priorSeasonLow18 =
      priorSeasonRounds.length > 0 ? Math.min(...priorSeasonRounds.map((r) => r.strokes)) : null;

    validCandidates.forEach((r) => {
      (r.holes || []).forEach((h) => {
        if (Number(h.score) === 1) {
          badges.push({
            id: `ace_${r.playerName}_${r.roundNum}_${h.hole}`,
            tier: 'gold',
            category: 'Hole-in-One',
            title: `${r.playerName} — Ace on Hole #${h.hole}`,
            detail: `Rd ${r.roundNum}${h.yards ? ` • ${h.yards} yds` : ''}`
          });
        }
      });
    });

    const isFirst = (raw) => /^(?:T-?)?1(?:st)?$/i.test(String(raw || '').trim());
    if (isFirst(tournamentMeta?.teamPlace)) {
      badges.push({
        id: 'team_win_a',
        tier: 'gold',
        category: 'Team Champion',
        title: `Gettysburg [A] — ${formatOrdinalPlace(tournamentMeta.teamPlace)} Place`,
        detail: tournamentMeta.totalTeams ? `Out of ${tournamentMeta.totalTeams} teams` : 'Tournament Victory'
      });
    }
    if (isFirst(tournamentMeta?.bTeamPlace)) {
      badges.push({
        id: 'team_win_b',
        tier: 'gold',
        category: 'B-Team Champion',
        title: `Gettysburg [B] — ${formatOrdinalPlace(tournamentMeta.bTeamPlace)} Place`,
        detail: 'Squad B Victory'
      });
    }

    const seenMedallists = new Set();
    validCandidates.forEach((r) => {
      if (isFirst(r.finishPos) && !seenMedallists.has(r.playerName)) {
        seenMedallists.add(r.playerName);
        badges.push({
          id: `medallist_${r.playerName}`,
          tier: 'gold',
          category: 'Individual Medallist',
          title: `${r.playerName} — Tournament Champion`,
          detail: `Finished ${formatOrdinalPlace(r.finishPos)}`
        });
      }
    });

    const minCandidateStroke = Math.min(...validCandidates.map((r) => Number(r.strokes)));
    const bestRoundRows = validCandidates.filter((r) => Number(r.strokes) === minCandidateStroke);

    if (priorCareerLow18 !== null && minCandidateStroke <= priorCareerLow18) {
      bestRoundRows.forEach((r) => {
        const isNew = minCandidateStroke < priorCareerLow18;
        badges.push({
          id: `career_low18_${r.playerName}_${r.roundNum}`,
          tier: 'gold',
          category: isNew ? 'All-Time Record 18' : 'Ties All-Time Record 18',
          title: `${r.playerName} — ${r.strokes} (${formatToPar(Number(r.strokes) - Number(r.par || 72))})`,
          detail: `Rd ${r.roundNum} • ${isNew ? `Broke prev. best (${priorCareerLow18})` : `Ties all-time best (${priorCareerLow18})`}`
        });
      });
    } else if (priorSeasonLow18 !== null && minCandidateStroke <= priorSeasonLow18) {
      bestRoundRows.forEach((r) => {
        const isNew = minCandidateStroke < priorSeasonLow18;
        badges.push({
          id: `season_low18_${r.playerName}_${r.roundNum}`,
          tier: 'emerald',
          category: isNew ? `${trnSeason} Season-Best 18` : `Ties ${trnSeason} Best 18`,
          title: `${r.playerName} — ${r.strokes} (${formatToPar(Number(r.strokes) - Number(r.par || 72))})`,
          detail: `Rd ${r.roundNum} • ${isNew ? `Tops prev. season low (${priorSeasonLow18})` : `Matches season best (${priorSeasonLow18})`}`
        });
      });
    }

    const seenPlayerBest = new Set();
    validCandidates.forEach((r) => {
      if (!r.playerId || seenPlayerBest.has(r.playerId)) return;
      const pHistory = priorAllRounds.filter((pr) => pr.playerId === r.playerId);
      if (pHistory.length === 0) return;
      const prevPersonalBest = Math.min(...pHistory.map((pr) => pr.strokes));
      const pCurrentRows = validCandidates.filter((cr) => cr.playerId === r.playerId);
      const currPersonalBest = Math.min(...pCurrentRows.map((cr) => Number(cr.strokes)));
      if (currPersonalBest < prevPersonalBest) {
        seenPlayerBest.add(r.playerId);
        const bestCard = pCurrentRows.find((cr) => Number(cr.strokes) === currPersonalBest);
        badges.push({
          id: `pb_18_${r.playerId}`,
          tier: 'cyan',
          category: 'Career-Best Round (PB)',
          title: `${bestCard.playerName} — ${currPersonalBest} (${formatToPar(
            currPersonalBest - Number(bestCard.par || 72)
          )})`,
          detail: `Rd ${bestCard.roundNum} • Previous career low: ${prevPersonalBest}`
        });
      }
    });

    const byPlayerTourney = {};
    validCandidates.forEach((r) => {
      const sq = r.squad || 'A';
      const k = `${r.playerId || r.playerName}__${sq}`;
      if (!byPlayerTourney[k]) {
        byPlayerTourney[k] = {
          playerId: r.playerId || '',
          playerName: r.playerName,
          rounds: []
        };
      }
      byPlayerTourney[k].rounds.push(r);
    });

    const priorByEvent = {};
    priorAllRounds.forEach((r) => {
      const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
      const k = `${r.tournamentId}__${r.playerId}__${sq}`;
      if (!priorByEvent[k]) priorByEvent[k] = { season: r.season, playerId: r.playerId, rounds: [] };
      priorByEvent[k].rounds.push(r);
    });

    Object.values(byPlayerTourney).forEach((entry) => {
      const rCount = entry.rounds.length;
      if (rCount < 2 || rCount > 4) return;
      const holesLabel = rCount * 18;
      const totalStrokes = entry.rounds.reduce((s, r) => s + Number(r.strokes), 0);
      const totalPar = entry.rounds.reduce((s, r) => s + Number(r.par || 72), 0);

      const matchingPriorTotals = Object.values(priorByEvent)
        .filter((pe) => pe.rounds.length === rCount)
        .map((pe) => pe.rounds.reduce((s, r) => s + r.strokes, 0));

      const matchingSeasonTotals = Object.values(priorByEvent)
        .filter((pe) => pe.season === trnSeason && pe.rounds.length === rCount)
        .map((pe) => pe.rounds.reduce((s, r) => s + r.strokes, 0));

      const prevCareerFormatLow =
        matchingPriorTotals.length > 0 ? Math.min(...matchingPriorTotals) : null;
      const prevSeasonFormatLow =
        matchingSeasonTotals.length > 0 ? Math.min(...matchingSeasonTotals) : null;

      if (prevCareerFormatLow !== null && totalStrokes <= prevCareerFormatLow) {
        badges.push({
          id: `career_fmt_${holesLabel}_${entry.playerName}`,
          tier: 'gold',
          category:
            totalStrokes < prevCareerFormatLow
              ? `All-Time Low ${holesLabel}-Hole`
              : `Ties All-Time Low ${holesLabel}`,
          title: `${entry.playerName} — ${totalStrokes} (${formatToPar(totalStrokes - totalPar)})`,
          detail: `${rCount}-Round Total • Prev. best: ${prevCareerFormatLow}`
        });
      } else if (prevSeasonFormatLow !== null && totalStrokes <= prevSeasonFormatLow) {
        badges.push({
          id: `season_fmt_${holesLabel}_${entry.playerName}`,
          tier: 'emerald',
          category:
            totalStrokes < prevSeasonFormatLow
              ? `${trnSeason} Low ${holesLabel}-Hole`
              : `Ties Season Low ${holesLabel}`,
          title: `${entry.playerName} — ${totalStrokes} (${formatToPar(totalStrokes - totalPar)})`,
          detail: `${rCount}-Round Total • Prev. season low: ${prevSeasonFormatLow}`
        });
      }
    });

    const teamGroups = {};
    validCandidates.forEach((r) => {
      const sq = r.squad || 'A';
      if (sq !== 'A' && sq !== 'B' && sq !== 'C') return;
      const gk = `${sq}__R${Number(r.roundNum) || 1}`;
      if (!teamGroups[gk]) teamGroups[gk] = { squad: sq, roundNum: Number(r.roundNum) || 1, rows: [] };
      teamGroups[gk].rows.push(r);
    });

    const priorTeamGroups = {};
    priorAllRounds.forEach((r) => {
      const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
      if (sq !== 'A' && sq !== 'B' && sq !== 'C') return;
      const gk = `${sq}__${r.tournamentId}__R${Number(r.roundNum) || 1}`;
      if (!priorTeamGroups[gk]) priorTeamGroups[gk] = { season: r.season, rows: [] };
      priorTeamGroups[gk].rows.push(r);
    });

    const calcTeamScore = (rowsList) => {
      const counted = rowsList.filter((r) => r.counted);
      const active =
        counted.length > 0
          ? counted
          : [...rowsList].sort((a, b) => Number(a.strokes) - Number(b.strokes)).slice(0, 4);
      if (active.length < 4) return null;
      return {
        strokes: active.reduce((s, r) => s + Number(r.strokes), 0),
        par: active.reduce((s, r) => s + Number(r.par || 72), 0)
      };
    };

    const priorAllTeamScores = Object.values(priorTeamGroups)
      .map((g) => calcTeamScore(g.rows)?.strokes)
      .filter((v) => typeof v === 'number');
    const priorSeasonTeamScores = Object.values(priorTeamGroups)
      .filter((g) => g.season === trnSeason)
      .map((g) => calcTeamScore(g.rows)?.strokes)
      .filter((v) => typeof v === 'number');

    const prevCareerTeamLow =
      priorAllTeamScores.length > 0 ? Math.min(...priorAllTeamScores) : null;
    const prevSeasonTeamLow =
      priorSeasonTeamScores.length > 0 ? Math.min(...priorSeasonTeamScores) : null;

    Object.values(teamGroups).forEach((tg) => {
      const res = calcTeamScore(tg.rows);
      if (!res) return;
      if (prevCareerTeamLow !== null && res.strokes <= prevCareerTeamLow) {
        badges.push({
          id: `team_career_low_${tg.squad}_r${tg.roundNum}`,
          tier: 'gold',
          category:
            res.strokes < prevCareerTeamLow ? 'All-Time Low Team 18' : 'Ties All-Time Team 18',
          title: `Gettysburg [${tg.squad}] — ${res.strokes} (${formatToPar(res.strokes - res.par)})`,
          detail: `Rd ${tg.roundNum} • Prev. best: ${prevCareerTeamLow}`
        });
      } else if (prevSeasonTeamLow !== null && res.strokes <= prevSeasonTeamLow) {
        badges.push({
          id: `team_season_low_${tg.squad}_r${tg.roundNum}`,
          tier: 'emerald',
          category:
            res.strokes < prevSeasonTeamLow
              ? `${trnSeason} Low Team 18`
              : `Ties ${trnSeason} Team 18`,
          title: `Gettysburg [${tg.squad}] — ${res.strokes} (${formatToPar(res.strokes - res.par)})`,
          detail: `Rd ${tg.roundNum} • Prev. season low: ${prevSeasonTeamLow}`
        });
      }
    });

    validCandidates.forEach((r) => {
      const diff = Number(r.strokes) - Number(r.par || 72);
      if (diff < 0) {
        badges.push({
          id: `subpar_${r.playerName}_${r.roundNum}`,
          tier: 'red',
          category: 'Under-Par Round',
          title: `${r.playerName} — ${r.strokes} (${formatToPar(diff)})`,
          detail: `Rd ${r.roundNum} (Par ${r.par || 72})`
        });
      } else if (diff === 0) {
        badges.push({
          id: `evenpar_${r.playerName}_${r.roundNum}`,
          tier: 'slate',
          category: 'Even-Par Round',
          title: `${r.playerName} — ${r.strokes} (E)`,
          detail: `Rd ${r.roundNum} (Par ${r.par || 72})`
        });
      }
    });

    return badges;
  };

  const stagedSuperlatives = useMemo(() => {
    if (!activeTournament || stagedRows.length === 0) return [];
    return computeSuperlativeBadges(stagedRows, allGenderRounds, {
      id: activeTournament.id,
      season: activeTournament.season || selectedSeason,
      teamPlace,
      bTeamPlace
    });
  }, [stagedRows, allGenderRounds, activeTournament, selectedSeason, teamPlace, bTeamPlace]);

  const renderSuperlativeBadgeGrid = (badgesList) => {
    if (!badgesList || badgesList.length === 0) return null;
    const tierStyles = {
      gold: 'bg-amber-50 border-amber-300 text-amber-950',
      emerald: 'bg-emerald-50 border-emerald-300 text-emerald-950',
      cyan: 'bg-cyan-50 border-cyan-300 text-cyan-950',
      red: 'bg-rose-50 border-rose-300 text-rose-950',
      slate: 'bg-slate-50 border-slate-300 text-slate-900'
    };
    const pillStyles = {
      gold: 'bg-amber-400 text-emerald-950',
      emerald: 'bg-emerald-800 text-white',
      cyan: 'bg-cyan-700 text-white',
      red: 'bg-red-600 text-white',
      slate: 'bg-slate-700 text-white'
    };

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {badgesList.map((b) => (
          <div
            key={b.id}
            className={`rounded-lg border p-2.5 flex flex-col justify-between gap-1 ${
              tierStyles[b.tier] || tierStyles.slate
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span
                className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                  pillStyles[b.tier] || pillStyles.slate
                }`}
              >
                {b.category}
              </span>
              {renderLucideIcon(Trophy, 'w-3.5 h-3.5 opacity-60 shrink-0')}
            </div>
            <div className="text-xs font-extrabold leading-snug mt-0.5">{b.title}</div>
            <div className="text-[11px] opacity-75">{b.detail}</div>
          </div>
        ))}
      </div>
    );
  };

  const hasStagedCSquad = useMemo(
    () => Boolean(cTeamPlace) || stagedRows.some((r) => r.squad === 'C'),
    [cTeamPlace, stagedRows]
  );

  const clippdIdMatch = String(clippdUrl || '').match(/tournaments\/(\d+)/i);

  return (
    <div className="space-y-6">
      {/* TOP TARGET TOURNAMENT & SQUAD METADATA BAR */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
              {renderLucideIcon(Upload, 'w-3.5 h-3.5')} Pillar 2 &bull; Clippd, Hole-by-Hole &amp; Historical Ingestion
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 mt-1">
              Ingest {gender === 'M' ? "Men's Golf" : "Women's Golf"} Tournament Results (
              {selectedSeason})
            </h2>
            <p className="text-xs text-slate-500">
              Supports 18-hole hole-by-hole scorecards, Gettysburg [A] &amp; [B] squads, Count
              4-of-5 auto-scoring, and multi-season Google Sheets bulk imports.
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

        {seasonComps.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
            <div>
              No tournaments scheduled for {selectedSeason} yet. Click{' '}
              <strong>+ Add Tournament to Schedule First</strong> above, or use{' '}
              <strong>3. Historical Google Sheets Bulk Import</strong> below to import entire past
              seasons at once.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Target Tournament *
              </label>
              <select
                value={activeTournament?.id || ''}
                onChange={(e) => setSelectedTournamentId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-bold text-emerald-950 bg-white"
              >
                {seasonComps.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({formatTournamentDateRange(t.startDate, t.endDate)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Target Round
              </label>
              <select
                value={targetRoundNum}
                onChange={(e) => setTargetRoundNum(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
              >
                {[1, 2, 3, 4].map((r) => (
                  <option key={r} value={r}>
                    Round {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                A-Team Finish
              </label>
              <input
                type="text"
                value={teamPlace}
                onChange={(e) => setTeamPlace(e.target.value)}
                placeholder="e.g., 1st or T-2nd"
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                B-Team Finish
              </label>
              <input
                type="text"
                value={bTeamPlace}
                onChange={(e) => setBTeamPlace(e.target.value)}
                placeholder="e.g., T-4th (optional)"
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>

            {hasStagedCSquad && (
              <div>
                <label className="block text-xs font-bold text-cyan-800 mb-1">
                  C-Team Finish
                </label>
                <input
                  type="text"
                  value={cTeamPlace}
                  onChange={(e) => setCTeamPlace(e.target.value)}
                  placeholder="e.g., 12th"
                  className="w-full rounded-md border border-cyan-300 bg-cyan-50/40 px-2.5 py-1.5 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Total Teams
              </label>
              <input
                type="number"
                value={totalTeams}
                onChange={(e) => setTotalTeams(e.target.value)}
                placeholder="e.g., 26"
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* SOURCE INPUT CARD: CLIPPD SMART PASTE + MANUAL + HISTORICAL SHEETS */}
      {(activeTournament || ingestMode === 'historical') && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          {missingCoursePrompt &&
            Array.isArray(missingCoursePrompt.courses) &&
            missingCoursePrompt.courses.length > 0 && (
              <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-900">
                      {renderLucideIcon(MapPin, 'w-3.5 h-3.5 text-amber-700')}
                      {missingCoursePrompt.courses.length > 1
                        ? `${missingCoursePrompt.courses.length} New Courses Detected on Import — Confirmation Required`
                        : 'New Course Detected on Import — Confirmation Required'}
                    </div>
                    <p className="text-xs text-slate-700 mt-0.5">
                      Confirm details below to add{' '}
                      {missingCoursePrompt.courses.length > 1 ? 'these courses' : 'this course'} to
                      your Course &amp; Tee Registry and link{' '}
                      {missingCoursePrompt.courses.length > 1 ? 'each round' : 'it'} to{' '}
                      <strong>{activeTournament.name}</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMissingCoursePrompt(null)}
                    className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                    title="Dismiss"
                  >
                    {renderLucideIcon(X, 'w-4 h-4')}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {missingCoursePrompt.courses.map((mc, mcIdx) => (
                    <div
                      key={`${mc.roundNum}_${mcIdx}`}
                      className="bg-white/90 border border-amber-200 rounded-lg p-3 space-y-2"
                    >
                      <div className="text-[10px] font-black uppercase tracking-wider text-emerald-900">
                        Round {mc.roundNum} Course
                        {mc.holes?.length === 18 ? ' • Includes 18-Hole Par & Yardage Layout' : ''}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Course Name *</label>
                          <input
                            type="text"
                            value={mc.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMissingCoursePrompt((prev) => ({
                                ...prev,
                                courses: prev.courses.map((item, i) =>
                                  i === mcIdx ? { ...item, name: val } : item
                                )
                              }));
                            }}
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">City, State</label>
                          <input
                            type="text"
                            value={mc.city}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMissingCoursePrompt((prev) => ({
                                ...prev,
                                courses: prev.courses.map((item, i) =>
                                  i === mcIdx ? { ...item, city: val } : item
                                )
                              }));
                            }}
                            placeholder="e.g., Howey-in-the-Hills, FL"
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            {gender === 'M' ? "Men's Par" : "Women's Par"}
                          </label>
                          <input
                            type="number"
                            value={mc.par}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 72;
                              setMissingCoursePrompt((prev) => ({
                                ...prev,
                                courses: prev.courses.map((item, i) =>
                                  i === mcIdx ? { ...item, par: val } : item
                                )
                              }));
                            }}
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            {gender === 'M' ? "Men's Yardage" : "Women's Yardage"}
                          </label>
                          <input
                            type="number"
                            value={mc.yardage}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMissingCoursePrompt((prev) => ({
                                ...prev,
                                courses: prev.courses.map((item, i) =>
                                  i === mcIdx ? { ...item, yardage: val } : item
                                )
                              }));
                            }}
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={savingMissingCourse}
                    onClick={() => setMissingCoursePrompt(null)}
                    className="px-3 py-1.5 rounded-md text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                  >
                    Skip / Keep Existing Course
                  </button>
                  <button
                    type="button"
                    disabled={savingMissingCourse}
                    onClick={async () => {
                      if (savingMissingCourse) return;
                      setSavingMissingCourse(true);
                      try {
                        const updatedRoundCourses = {
                          ...(activeTournament.roundCourses || {}),
                          ...(missingCoursePrompt.matchedRoundMap || {})
                        };
                        let firstSavedId = '';

                        for (const mc of missingCoursePrompt.courses) {
                          if (!mc.name?.trim()) continue;
                          const cleanHoles =
                            Array.isArray(mc.holes) && mc.holes.length === 18 ? mc.holes : [];
                          const savedCourse = await onSaveCourse?.({
                            name: mc.name.trim(),
                            city: (mc.city || '').trim(),
                            menPar: gender === 'M' ? Number(mc.par) || 72 : 72,
                            menYardage: gender === 'M' ? Number(mc.yardage) || 0 : 0,
                            womenPar: gender === 'W' ? Number(mc.par) || 72 : 72,
                            womenYardage: gender === 'W' ? Number(mc.yardage) || 0 : 0,
                            menHoles: gender === 'M' ? cleanHoles : [],
                            womenHoles: gender === 'W' ? cleanHoles : [],
                            keepBlankHoles: cleanHoles.length === 18
                          });
                          if (savedCourse?.id) {
                            if (!firstSavedId) firstSavedId = savedCourse.id;
                            pulledRoundCourses.forEach((prc) => {
                              if (
                                normalizeCourseKey(prc.courseName) ===
                                normalizeCourseKey(mc.name)
                              ) {
                                updatedRoundCourses[prc.roundNum] = savedCourse.id;
                              }
                            });
                            updatedRoundCourses[mc.roundNum] = savedCourse.id;
                          }
                        }

                        const primaryId =
                          updatedRoundCourses[1] || firstSavedId || activeTournament.courseId;
                        await onSaveComp?.({
                          ...activeTournament,
                          courseId: primaryId,
                          roundCourses: updatedRoundCourses,
                          teamPlace: teamPlace.trim() || activeTournament.teamPlace || '',
                          bTeamPlace: bTeamPlace.trim() || activeTournament.bTeamPlace || '',
                          cTeamPlace: cTeamPlace.trim() || activeTournament.cTeamPlace || '',
                          totalTeams: Number(totalTeams) || activeTournament.totalTeams || 0
                        });
                        setMissingCoursePrompt(null);
                      } finally {
                        setSavingMissingCourse(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-extrabold bg-emerald-900 hover:bg-emerald-800 disabled:opacity-50 text-white shadow-xs cursor-pointer"
                  >
                    {renderLucideIcon(Check, 'w-3.5 h-3.5 text-amber-400')}
                    {savingMissingCourse
                      ? 'Adding Course(s)...'
                      : missingCoursePrompt.courses.length > 1
                      ? `Confirm & Add ${missingCoursePrompt.courses.length} Courses`
                      : 'Confirm & Add Course to Registry'}
                  </button>
                </div>
              </div>
            )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setIngestMode('clippd')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition ${
                  ingestMode === 'clippd'
                    ? 'bg-emerald-950 text-white border-emerald-950'
                    : 'bg-slate-50 text-slate-700 border-slate-300'
                }`}
              >
                1. Clippd / Leaderboard Smart Paste
              </button>
              <button
                type="button"
                onClick={() => setIngestMode('manual')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition ${
                  ingestMode === 'manual'
                    ? 'bg-emerald-950 text-white border-emerald-950'
                    : 'bg-slate-50 text-slate-700 border-slate-300'
                }`}
              >
                2. Manual 18-Hole / Round Entry Grid
              </button>
              <button
                type="button"
                onClick={() => setIngestMode('historical')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition ${
                  ingestMode === 'historical'
                    ? 'bg-amber-500 text-emerald-950 border-amber-600 shadow-xs'
                    : 'bg-amber-50/70 text-amber-950 border-amber-300 hover:bg-amber-100'
                }`}
              >
                3. Historical Google Sheets Bulk Import
              </button>
            </div>

            {activeTournament && ingestMode !== 'historical' && (
              <button
                type="button"
                onClick={() => setShowHoleTemplateEditor((prev) => !prev)}
                className="text-xs font-bold text-emerald-900 hover:underline cursor-pointer"
              >
                {showHoleTemplateEditor
                  ? 'Hide Course 18-Hole Par/Yardage Layout'
                  : `Course Layout: ${activeCourse?.name || 'Default'} (Par ${defaultRoundPar})`}
              </button>
            )}
          </div>

          {showHoleTemplateEditor && ingestMode !== 'historical' && (
            <div className="bg-slate-50 rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800">
                  18-Hole Tee-Set Template ({gender === 'M' ? "Men's Tees" : "Women's Tees"}) —
                  Auto-updates from Clippd Par/Yards rows
                </span>
                <label className="inline-flex items-center gap-1.5 font-semibold text-emerald-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveHolesToCourse}
                    onChange={(e) => setSaveHolesToCourse(e.target.checked)}
                  />
                  Save layout to {activeCourse?.name || 'Course'} on commit
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-200/70 text-slate-700">
                      <th className="p-1 text-left">Hole</th>
                      {holeTemplate.map((h) => (
                        <th key={h.hole} className="p-1 text-center min-w-[34px]">
                          {h.hole}
                        </th>
                      ))}
                      <th className="p-1 text-center font-extrabold">TOT</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <td className="p-1 font-bold text-slate-600">Par</td>
                      {holeTemplate.map((h, idx) => (
                        <td key={h.hole} className="p-0.5 text-center">
                          <input
                            type="number"
                            min="3"
                            max="6"
                            value={h.par}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 4;
                              setHoleTemplate((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, par: val } : item))
                              );
                            }}
                            className="w-8 text-center border border-slate-300 rounded bg-white py-0.5"
                          />
                        </td>
                      ))}
                      <td className="p-1 text-center font-extrabold text-emerald-900">
                        {defaultRoundPar}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-1 font-bold text-slate-600">Yds</td>
                      {holeTemplate.map((h, idx) => (
                        <td key={h.hole} className="p-0.5 text-center">
                          <input
                            type="number"
                            value={h.yards || ''}
                            placeholder="—"
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setHoleTemplate((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, yards: val } : item))
                              );
                            }}
                            className="w-10 text-center border border-slate-300 rounded bg-white py-0.5"
                          />
                        </td>
                      ))}
                      <td className="p-1 text-center font-bold text-slate-700">
                        {holeTemplate.reduce((s, h) => s + (Number(h.yards) || 0), 0) || '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {ingestMode === 'clippd' ? (
            <div className="space-y-3">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3 space-y-2">
                <div className="text-xs font-extrabold text-emerald-950">
                  Direct Clippd Link Auto-Pull
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={clippdUrl}
                    onChange={(e) => setClippdUrl(e.target.value)}
                    placeholder="Paste Clippd URL (e.g., https://scoreboard.clippd.com/tournaments/245586/scoring/team)"
                    className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={clippdFetching || !clippdIdMatch}
                    onClick={handleFetchFromClippdUrl}
                    className="inline-flex items-center justify-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-40 text-white px-4 py-1.5 rounded-md text-xs font-extrabold shrink-0 cursor-pointer"
                  >
                    {clippdFetching
                      ? renderLucideIcon(RefreshCw, 'w-3.5 h-3.5 animate-spin')
                      : renderLucideIcon(Download, 'w-3.5 h-3.5')}
                    {clippdFetching ? 'Pulling Clippd...' : 'Pull Scores from Clippd Link'}
                  </button>
                  {clippdIdMatch && (
                    <a
                      href={`https://scoreboard.clippd.com/tournaments/${clippdIdMatch[1]}/scoring/team`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-3 py-1.5 rounded-md text-xs font-bold shrink-0"
                    >
                      Open #{clippdIdMatch[1]} {renderLucideIcon(ExternalLink, 'w-3.5 h-3.5')}
                    </a>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                <strong>Hole-by-Hole Backup / Expanded Card Paste:</strong> If you expand{' '}
                <strong>Gettysburg [A]</strong> or <strong>Gettysburg [B]</strong> on Clippd to grab
                18-hole hole-by-hole scores (<code className="font-mono">1..18 OUT IN RD</code>),
                paste that table below to attach every hole score and detect Holes-in-One:
              </p>

              <textarea
                rows={6}
                value={rawPaste}
                onChange={(e) => setRawPaste(e.target.value)}
                placeholder={
                  'Gettysburg [A]\nYards\t412\t385\t178\t520\t405\t430\t165\t395\t410\t3300\t415\t510\t390\t185\t425\t400\t170\t535\t3030\t6330\nPar\t4\t4\t3\t5\t4\t4\t3\t4\t4\t35\t4\t5\t4\t3\t4\t4\t3\t5\t36\t71\nAndrew Ekstrom\t4\t3\t3\t4\t4\t4\t3\t4\t4\t33\t4\t4\t4\t3\t4\t4\t3\t5\t35\t68'
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono whitespace-pre overflow-x-auto"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleParseScoreboard}
                  className="bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-xs px-4 py-2.5 rounded-md transition cursor-pointer"
                >
                  Parse Scoreboard into Staging Table
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddManualRow(false)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-bold text-xs px-3 py-2 rounded-md cursor-pointer"
                  >
                    + Add Round Total Row
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddManualRow(true)}
                    className="bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs px-3 py-2 rounded-md cursor-pointer"
                  >
                    + Add 18-Hole Scorecard Row
                  </button>
                </div>
              </div>

              {parseFeedback && (
                <div className="rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-950">
                  {parseFeedback}
                </div>
              )}
            </div>
          ) : ingestMode === 'manual' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div className="text-xs text-slate-600">
                Build a custom scorecard row-by-row for Round {targetRoundNum} (choose 18-hole
                hole-by-hole entry or quick round totals).
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleAddManualRow(false)}
                  className="bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs px-3.5 py-2 rounded-md cursor-pointer"
                >
                  + Add Round Total Row
                </button>
                <button
                  type="button"
                  onClick={() => handleAddManualRow(true)}
                  className="bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-xs px-3.5 py-2 rounded-md cursor-pointer"
                >
                  + Add 18-Hole Scorecard Row
                </button>
              </div>
            </div>
          ) : (
            /* MODE 3: HISTORICAL GOOGLE SHEETS BULK IMPORTER (TournData + PlayerData) */
            <div className="space-y-4 bg-amber-50/40 border border-amber-200 rounded-xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-900">
                    {renderLucideIcon(Layers, 'w-3.5 h-3.5 text-amber-700')}
                    Multi-Season Historical Bulk Importer ({gender === 'M' ? "Men's" : "Women's"})
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Paste your 16-column <strong>TournData</strong> and <strong>PlayerData</strong>{' '}
                    tabs straight from Google Sheets (with or without headers). Automatically
                    creates missing seasons, courses, golfers, A/B/C/IND squads, and Count 4-of-5
                    team scores.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-extrabold text-slate-800">
                      Sheet 1: TournData (16 Columns TSV)
                    </label>
                    <span className="text-[10px] font-mono text-slate-500">
                      Season | Date | A/B? | Pl | #Tms | Tournament | Course | Par | Yards | City | State | Rds | Rd1..Rd4
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    value={histTournPaste}
                    onChange={(e) => setHistTournPaste(e.target.value)}
                    placeholder={
                      '2001-02\t9/27/2001\tA\t1\t3\tGettysburg Fall Invitational\tGettysburg Country Club\t\t\tGettysburg\tPA\t1\t467'
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono whitespace-pre overflow-x-auto"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-extrabold text-slate-800">
                      Sheet 2: PlayerData (16 Columns TSV)
                    </label>
                    <span className="text-[10px] font-mono text-slate-500">
                      Season | Date | Tournament | Course | Par | Yards | City | State | Rds | Pl | Player | Cl | Rd1..Rd4
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    value={histPlayerPaste}
                    onChange={(e) => setHistPlayerPaste(e.target.value)}
                    placeholder={
                      '2001-02\t9/27/2001\tGettysburg Fall Invitational\tGettysburg Country Club\t\t\tGettysburg\tPA\t1\t\tChristine Champey\t\t102'
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono whitespace-pre overflow-x-auto"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePreviewHistoricalSheets}
                  className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 text-white font-extrabold text-xs px-4 py-2.5 rounded-md cursor-pointer transition"
                >
                  {renderLucideIcon(Search, 'w-3.5 h-3.5 text-amber-400')}
                  Parse &amp; Preview Historical Import
                </button>
                {(histTournPaste || histPlayerPaste || histPreview) && (
                  <button
                    type="button"
                    onClick={() => {
                      setHistTournPaste('');
                      setHistPlayerPaste('');
                      setHistPreview(null);
                      setHistFeedback('');
                    }}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 px-3 py-2 cursor-pointer"
                  >
                    Clear Sheets
                  </button>
                )}
              </div>

              {histFeedback && (
                <div className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-900">
                  {histFeedback}
                </div>
              )}

              {histPreview && (
                <div className="bg-white border-2 border-emerald-800 rounded-xl p-4 space-y-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-wider text-emerald-900">
                        Historical Reconciliation Summary
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        <strong>{histPreview.seasonsDetected.length}</strong> Season(s) (
                        {histPreview.seasonsDetected.join(', ')}) &bull;{' '}
                        <strong>{histPreview.parsedTournaments.length}</strong> Tournaments &bull;{' '}
                        <strong>{histPreview.uniqueGolfers.length}</strong> Golfers &bull;{' '}
                        <strong>{histPreview.totalRoundsCount}</strong> Rounds
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={histCommitting}
                      onClick={async () => {
                        if (histCommitting || !onCommitHistoricalBulk) return;
                        setHistCommitting(true);
                        try {
                          const res = await onCommitHistoricalBulk({
                            parsedTournaments: histPreview.parsedTournaments,
                            parsedPlayers: histPreview.parsedPlayers,
                            newCoursesToCreate: histPreview.newCourses
                          });
                          setHistPreview(null);
                          setHistTournPaste('');
                          setHistPlayerPaste('');
                          setHistFeedback(
                            `Committed ${res?.tournamentsCount || 0} tournaments and ${
                              res?.roundsCount || 0
                            } rounds across ${res?.seasonsCount || 0} season(s)!`
                          );
                        } finally {
                          setHistCommitting(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-50 text-white font-extrabold text-xs px-4 py-2.5 rounded-lg shadow-xs cursor-pointer"
                    >
                      {renderLucideIcon(Check, 'w-4 h-4 text-amber-400')}
                      {histCommitting
                        ? 'Committing Historical Archive...'
                        : `Commit ${histPreview.parsedTournaments.length} Tournaments & ${histPreview.totalRoundsCount} Rounds`}
                    </button>
                  </div>

                  {histPreview.newCourses.length > 0 && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 space-y-2">
                      <div className="text-[11px] font-extrabold uppercase text-amber-950">
                        New Courses Auto-Detected ({histPreview.newCourses.length}) — Will Add to
                        Registry
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                        {histPreview.newCourses.map((nc, i) => (
                          <div
                            key={nc.name}
                            className="bg-white border border-amber-200 rounded px-2.5 py-1.5 flex items-center justify-between gap-2"
                          >
                            <div className="truncate">
                              <div className="font-bold text-slate-900 truncate">{nc.name}</div>
                              <div className="text-[10px] text-slate-500">
                                {[nc.city, `Par ${nc.par}`, nc.yardage ? `${nc.yardage} yds` : '']
                                  .filter(Boolean)
                                  .join(' • ')}
                              </div>
                            </div>
                            <input
                              type="number"
                              value={nc.par}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 72;
                                setHistPreview((prev) => ({
                                  ...prev,
                                  newCourses: prev.newCourses.map((item, idx) =>
                                    idx === i ? { ...item, par: val } : item
                                  )
                                }));
                              }}
                              title="Course Par"
                              className="w-12 text-center border border-slate-300 rounded py-0.5 text-xs font-bold shrink-0"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {histPreview.uniqueGolfers.some((g) => g.matchType === 'fuzzy') && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                      <div className="text-[11px] font-extrabold uppercase text-slate-700">
                        Verify Probable Returning Golfer Matches
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {histPreview.uniqueGolfers
                          .filter((g) => g.matchType === 'fuzzy')
                          .map((g) => (
                            <div
                              key={g.playerName}
                              className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-2.5 py-1.5"
                            >
                              <span className="font-bold text-slate-900">{g.playerName}</span>
                              <select
                                value={g.linkToAthleteId}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setHistPreview((prev) => ({
                                    ...prev,
                                    parsedPlayers: prev.parsedPlayers.map((pp) =>
                                      normalizePersonKey(pp.playerName) ===
                                      normalizePersonKey(g.playerName)
                                        ? { ...pp, linkToAthleteId: val }
                                        : pp
                                    ),
                                    uniqueGolfers: prev.uniqueGolfers.map((ug) =>
                                      ug.playerName === g.playerName
                                        ? { ...ug, linkToAthleteId: val }
                                        : ug
                                    )
                                  }));
                                }}
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                              >
                                <option value="">Create New ({g.playerName})</option>
                                {genderRoster.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    Link to {r.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* STAGING REVIEW & VERIFICATION TABLE */}
      {stagedRows.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white px-4 py-3 rounded-xl">
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <div>
                <span className="text-emerald-300 font-bold uppercase block text-[10px]">
                  Gettysburg [A] (Count {Math.min(stagingSummary.aCount, 4)}/5)
                </span>
                <span className="text-base font-black">
                  {stagingSummary.aCount > 0
                    ? `${stagingSummary.aTotal} (${formatToPar(stagingSummary.aToPar)})`
                    : '—'}
                </span>
              </div>
              {stagingSummary.bCount > 0 && (
                <div>
                  <span className="text-amber-300 font-bold uppercase block text-[10px]">
                    Gettysburg [B] (Count {Math.min(stagingSummary.bCount, 4)}/5)
                  </span>
                  <span className="text-base font-black">
                    {stagingSummary.bTotal} ({formatToPar(stagingSummary.bToPar)})
                  </span>
                </div>
              )}
              {stagingSummary.cCount > 0 && (
                <div>
                  <span className="text-cyan-300 font-bold uppercase block text-[10px]">
                    Gettysburg [C] (Count {Math.min(stagingSummary.cCount, 4)}/5)
                  </span>
                  <span className="text-base font-black">
                    {stagingSummary.cTotal} ({formatToPar(stagingSummary.cToPar)})
                  </span>
                </div>
              )}
              {(stagingSummary.eagles > 0 || stagingSummary.birdies > 0) && (
                <div className="text-emerald-200 font-semibold">
                  Hole Stats: <strong>{stagingSummary.eagles}</strong> Eagles &bull;{' '}
                  <strong>{stagingSummary.birdies}</strong> Birdies
                </div>
              )}
            </div>

            {stagingSummary.aces.length > 0 && (
              <div className="bg-amber-400 text-emerald-950 px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 animate-pulse">
                {renderLucideIcon(Award, 'w-4 h-4')}
                HOLE-IN-ONE DETECTED:{' '}
                {stagingSummary.aces
                  .map((a) => `${a.player} (Hole #${a.hole}${a.yards ? `, ${a.yards} yds` : ''})`)
                  .join(' • ')}
              </div>
            )}
          </div>

          {stagedSuperlatives.length > 0 && (
            <div className="bg-amber-50/50 border border-amber-200/80 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-950">
                  {renderLucideIcon(Award, 'w-4 h-4 text-amber-600')}
                  Detected Superlatives &amp; Milestones ({stagedSuperlatives.length})
                </span>
                <span className="text-[10px] font-semibold text-slate-500">
                  Will lock in as Post-Import Badges upon commit
                </span>
              </div>
              {renderSuperlativeBadgeGrid(stagedSuperlatives)}
            </div>
          )}

          {(() => {
            const stagedRoundNums = Array.from(
              new Set(stagedRows.map((r) => Number(r.roundNum) || 1))
            ).sort((a, b) => a - b);
            if (stagedRoundNums.length <= 1) return null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/80 border border-amber-200 rounded-lg px-3.5 py-2 text-xs">
                <span className="font-semibold text-amber-950">
                  Staged Rounds Detected:{' '}
                  {stagedRoundNums.map((rn) => `Rd ${rn}`).join(', ')}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {stagedRoundNums.map((rn) => {
                    const countForRn = stagedRows.filter(
                      (r) => (Number(r.roundNum) || 1) === rn
                    ).length;
                    return (
                      <button
                        key={rn}
                        type="button"
                        onClick={() => {
                          const remaining = stagedRows.filter(
                            (r) => (Number(r.roundNum) || 1) !== rn
                          );
                          setStagedRows(recalculateCount4Of5(remaining));
                        }}
                        className="inline-flex items-center gap-1 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold px-2.5 py-1 rounded cursor-pointer transition"
                      >
                        {renderLucideIcon(Trash2, 'w-3 h-3')}
                        <span>
                          Remove Rd {rn} ({countForRn})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-slate-500">
                  <th className="py-2 px-2 text-left">Golfer (Roster Link)</th>
                  <th className="py-2 px-2 text-center">Squad</th>
                  <th className="py-2 px-2 text-center">Finish</th>
                  <th className="py-2 px-2 text-center">Rd</th>
                  <th className="py-2 px-2 text-center">Strokes</th>
                  <th className="py-2 px-2 text-center">Par</th>
                  <th className="py-2 px-2 text-center">vs Par</th>
                  <th className="py-2 px-2 text-center">Counted (4/5)</th>
                  <th className="py-2 px-2 text-center">Status</th>
                  <th className="py-2 px-2 text-center">18-Hole Card</th>
                  <th className="py-2 px-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stagedRows.map((row, idx) => {
                  const has18 = Array.isArray(row.holes) && row.holes.length === 18;
                  const isExpanded = expandedRowKey === row.tempKey;
                  const front9 = has18
                    ? row.holes.slice(0, 9).reduce((s, h) => s + (Number(h.score) || 0), 0)
                    : 0;
                  const back9 = has18
                    ? row.holes.slice(9, 18).reduce((s, h) => s + (Number(h.score) || 0), 0)
                    : 0;
                  const hasAce =
                    has18 && row.holes.some((h) => Number(h.score) === 1);

                  return (
                    <React.Fragment key={row.tempKey}>
                      <tr className={hasAce ? 'bg-amber-50/80' : 'hover:bg-slate-50'}>
                        <td className="py-2 px-2 min-w-[210px]">
                          <select
                            value={row.playerId}
                            onChange={(e) => {
                              const val = e.target.value;
                              const found = genderRoster.find((p) => p.id === val);
                              setStagedRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? {
                                        ...r,
                                        playerId: val,
                                        playerName: found ? found.name : r.playerName
                                      }
                                    : r
                                )
                              );
                            }}
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-bold bg-white"
                          >
                            <option value="">
                              + Create New Golfer: {row.playerName || 'Unnamed'}
                            </option>
                            {genderRoster.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.classYear})
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-2 px-2 text-center">
                          <select
                            value={row.squad}
                            onChange={(e) => {
                              const val = e.target.value;
                              const next = stagedRows.map((r, i) =>
                                i === idx ? { ...r, squad: val } : r
                              );
                              setStagedRows(recalculateCount4Of5(next));
                            }}
                            className={`rounded border px-2 py-1 text-xs font-extrabold ${
                              row.squad === 'A'
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                : row.squad === 'B'
                                ? 'bg-amber-50 border-amber-300 text-amber-950'
                                : row.squad === 'C'
                                ? 'bg-cyan-50 border-cyan-300 text-cyan-950'
                                : 'bg-slate-100 border-slate-300 text-slate-700'
                            }`}
                          >
                            <option value="A">A-Team</option>
                            <option value="B">B-Team</option>
                            <option value="C">C-Team</option>
                            <option value="IND">Ind.</option>
                          </select>
                        </td>

                        <td className="py-2 px-2 text-center">
                          <input
                            type="text"
                            value={row.finishPos || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setStagedRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, finishPos: val } : r
                                )
                              );
                            }}
                            placeholder="—"
                            className="w-14 text-center rounded border border-slate-300 px-1.5 py-1 text-xs font-bold text-slate-800"
                          />
                        </td>

                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            min="1"
                            max="4"
                            value={row.roundNum}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 1;
                              const next = stagedRows.map((r, i) =>
                                i === idx ? { ...r, roundNum: val } : r
                              );
                              setStagedRows(recalculateCount4Of5(next));
                            }}
                            className="w-12 text-center rounded border border-slate-300 px-1 py-1 text-xs font-bold text-slate-800"
                          />
                        </td>

                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            min="45"
                            max="150"
                            disabled={row.status !== 'OK'}
                            value={row.status === 'OK' ? row.strokes : ''}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              const next = stagedRows.map((r, i) =>
                                i === idx ? { ...r, strokes: val } : r
                              );
                              setStagedRows(recalculateCount4Of5(next));
                            }}
                            className="w-14 text-center rounded border border-slate-300 px-1.5 py-1 text-xs font-extrabold text-emerald-950 disabled:bg-slate-100"
                          />
                        </td>

                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            min="60"
                            max="80"
                            value={row.par || defaultRoundPar}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 72;
                              setStagedRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, par: val } : r))
                              );
                            }}
                            className="w-14 text-center rounded border border-slate-300 px-1.5 py-1 text-xs text-slate-700"
                          />
                        </td>

                        <td className="py-2 px-2 text-center font-bold">
                          {row.status === 'OK' && Number(row.strokes) > 0
                            ? formatToPar(Number(row.strokes) - (Number(row.par) || 72))
                            : '—'}
                        </td>

                        <td className="py-2 px-2 text-center">
                          {row.squad === 'IND' || row.status !== 'OK' ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <input
                              type="checkbox"
                              checked={Boolean(row.counted)}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setStagedRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, counted: checked } : r
                                  )
                                );
                              }}
                              title="Counted toward 4-of-5 team score"
                              className="cursor-pointer"
                            />
                          )}
                        </td>

                        <td className="py-2 px-2 text-center">
                          <select
                            value={row.status}
                            onChange={(e) => {
                              const val = e.target.value;
                              const next = stagedRows.map((r, i) =>
                                i === idx ? { ...r, status: val } : r
                              );
                              setStagedRows(recalculateCount4Of5(next));
                            }}
                            className="rounded border border-slate-300 px-1.5 py-1 text-xs bg-white"
                          >
                            <option value="OK">OK</option>
                            <option value="WD">WD</option>
                            <option value="DQ">DQ</option>
                          </select>
                        </td>

                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              if (!has18) {
                                setStagedRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? {
                                          ...r,
                                          holes: buildBlank18Holes(holeTemplate, r.par)
                                        }
                                      : r
                                  )
                                );
                              }
                              setExpandedRowKey(isExpanded ? '' : row.tempKey);
                            }}
                            className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                              has18
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                : 'bg-slate-100 text-slate-600 border-slate-300'
                            }`}
                          >
                            {has18
                              ? `${front9 || '?'}-${back9 || '?'} (${isExpanded ? 'Hide' : 'Edit'})`
                              : '+ 18 Holes'}
                          </button>
                        </td>

                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              const next = stagedRows.filter((_, i) => i !== idx);
                              setStagedRows(recalculateCount4Of5(next));
                            }}
                            className="text-rose-700 hover:text-rose-900 p-1 cursor-pointer"
                          >
                            {renderLucideIcon(Trash2, 'h-3.5 w-3.5')}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50">
                          <td colSpan={11} className="p-3">
                            <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white p-2">
                              <table className="w-full text-[11px] border-collapse">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-600">
                                    <th className="p-1 text-left">Hole</th>
                                    {(row.holes || []).slice(0, 9).map((h) => (
                                      <th key={h.hole} className="p-1 text-center">
                                        {h.hole}
                                      </th>
                                    ))}
                                    <th className="p-1 text-center font-extrabold bg-slate-200">
                                      OUT
                                    </th>
                                    {(row.holes || []).slice(9, 18).map((h) => (
                                      <th key={h.hole} className="p-1 text-center">
                                        {h.hole}
                                      </th>
                                    ))}
                                    <th className="p-1 text-center font-extrabold bg-slate-200">
                                      IN
                                    </th>
                                    <th className="p-1 text-center font-extrabold bg-emerald-100 text-emerald-950">
                                      TOT
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className="border-b border-slate-100 text-slate-500">
                                    <td className="p-1 font-bold">Par</td>
                                    {(row.holes || []).slice(0, 9).map((h) => (
                                      <td key={h.hole} className="p-1 text-center">
                                        {h.par}
                                      </td>
                                    ))}
                                    <td className="p-1 text-center font-bold bg-slate-50">
                                      {(row.holes || [])
                                        .slice(0, 9)
                                        .reduce((s, h) => s + (Number(h.par) || 0), 0)}
                                    </td>
                                    {(row.holes || []).slice(9, 18).map((h) => (
                                      <td key={h.hole} className="p-1 text-center">
                                        {h.par}
                                      </td>
                                    ))}
                                    <td className="p-1 text-center font-bold bg-slate-50">
                                      {(row.holes || [])
                                        .slice(9, 18)
                                        .reduce((s, h) => s + (Number(h.par) || 0), 0)}
                                    </td>
                                    <td className="p-1 text-center font-bold bg-emerald-50">
                                      {row.par}
                                    </td>
                                  </tr>
                                  <tr>
                                    <td className="p-1 font-bold text-slate-800">Score</td>
                                    {(row.holes || []).slice(0, 9).map((h, hIdx) => {
                                      const sc = Number(h.score);
                                      const diff = sc > 0 ? sc - Number(h.par) : 0;
                                      return (
                                        <td key={h.hole} className="p-0.5 text-center">
                                          <input
                                            type="number"
                                            min="1"
                                            max="15"
                                            value={h.score}
                                            onChange={(e) =>
                                              handleHoleScoreChange(
                                                row.tempKey,
                                                hIdx,
                                                e.target.value
                                              )
                                            }
                                            className={`w-8 text-center border rounded py-0.5 font-extrabold ${
                                              sc === 1
                                                ? 'bg-amber-300 border-amber-600 text-emerald-950'
                                                : diff <= -2
                                                ? 'bg-amber-100 border-amber-400 text-amber-950'
                                                : diff === -1
                                                ? 'bg-emerald-100 border-emerald-400 text-emerald-950'
                                                : diff >= 1
                                                ? 'bg-rose-50 border-rose-200 text-rose-900'
                                                : 'border-slate-300'
                                            }`}
                                          />
                                        </td>
                                      );
                                    })}
                                    <td className="p-1 text-center font-extrabold bg-slate-100">
                                      {front9 || '—'}
                                    </td>
                                    {(row.holes || []).slice(9, 18).map((h, bIdx) => {
                                      const hIdx = bIdx + 9;
                                      const sc = Number(h.score);
                                      const diff = sc > 0 ? sc - Number(h.par) : 0;
                                      return (
                                        <td key={h.hole} className="p-0.5 text-center">
                                          <input
                                            type="number"
                                            min="1"
                                            max="15"
                                            value={h.score}
                                            onChange={(e) =>
                                              handleHoleScoreChange(
                                                row.tempKey,
                                                hIdx,
                                                e.target.value
                                              )
                                            }
                                            className={`w-8 text-center border rounded py-0.5 font-extrabold ${
                                              sc === 1
                                                ? 'bg-amber-300 border-amber-600 text-emerald-950'
                                                : diff <= -2
                                                ? 'bg-amber-100 border-amber-400 text-amber-950'
                                                : diff === -1
                                                ? 'bg-emerald-100 border-emerald-400 text-emerald-950'
                                                : diff >= 1
                                                ? 'bg-rose-50 border-rose-200 text-rose-900'
                                                : 'border-slate-300'
                                            }`}
                                          />
                                        </td>
                                      );
                                    })}
                                    <td className="p-1 text-center font-extrabold bg-slate-100">
                                      {back9 || '—'}
                                    </td>
                                    <td className="p-1 text-center font-black bg-emerald-100 text-emerald-950">
                                      {row.strokes}
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => {
                setStagedRows([]);
                setParseFeedback('');
              }}
              className="px-3.5 py-2 rounded-md text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Clear Staging
            </button>
            <button
              type="button"
              onClick={async () => {
                const earnedBadges = computeSuperlativeBadges(stagedRows, allGenderRounds, {
                  id: activeTournament.id,
                  season: activeTournament.season || selectedSeason,
                  teamPlace,
                  bTeamPlace
                });
                const res = await onCommitTournament({
                  tournamentId: activeTournament.id,
                  tournamentUpdates: {
                    teamPlace: teamPlace.trim(),
                    bTeamPlace: bTeamPlace.trim(),
                    cTeamPlace: cTeamPlace.trim(),
                    totalTeams: Number(totalTeams) || 0
                  },
                  stagedRounds: stagedRows,
                  courseHoleTemplate: saveHolesToCourse ? holeTemplate : null
                });
                setPostCommitSummary({
                  tournamentName: res?.tournamentName || activeTournament.name,
                  season: res?.season || activeTournament.season || selectedSeason,
                  roundsCount: stagedRows.length,
                  badges: earnedBadges
                });
                setStagedRows([]);
                setRawPaste('');
                setParseFeedback('');
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-xs font-extrabold bg-emerald-900 hover:bg-emerald-800 text-white shadow-sm cursor-pointer"
            >
              {renderLucideIcon(Check, 'w-4 h-4 text-amber-400')}
              Confirm &amp; Commit {stagedRows.length} Rounds to Firestore
            </button>
          </div>
        </div>
      )}

      {/* POST-IMPORT COMMITTED SUPERLATIVE BADGES BANNER */}
      {postCommitSummary && (
        <div className="bg-white rounded-xl border-2 border-emerald-700 p-5 shadow-md space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-900">
                {renderLucideIcon(CheckCircle2, 'w-4 h-4 text-emerald-700')}
                Import Committed &bull; {postCommitSummary.season}
              </div>
              <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                {postCommitSummary.tournamentName} ({postCommitSummary.roundsCount} Rounds Saved)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setPostCommitSummary(null)}
              className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              title="Dismiss summary"
            >
              {renderLucideIcon(X, 'w-4 h-4')}
            </button>
          </div>

          {postCommitSummary.badges.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                Earned Superlatives &amp; Record Book Highlights ({postCommitSummary.badges.length})
              </div>
              {renderSuperlativeBadgeGrid(postCommitSummary.badges)}
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              All rounds were saved cleanly to Firestore. No new season/career lows or sub-par rounds were triggered on this import.
            </p>
          )}
        </div>
      )}

      {/* EXISTING ROUNDS LOGGED FOR SELECTED TOURNAMENT */}
      {activeTournament && ingestMode !== 'historical' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Already Committed Rounds for {activeTournament.name} (
              {existingRounds.filter((r) => r.tournamentId === activeTournament.id).length})
            </h3>
            {existingRounds.filter((r) => r.tournamentId === activeTournament.id).length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onDeleteTournamentRounds?.(activeTournament.id, activeTournament.name)
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 rounded-md cursor-pointer"
              >
                {renderLucideIcon(Trash2, 'h-3.5 w-3.5')}
                Clear All Tournament Rounds
              </button>
            )}
          </div>
          {existingRounds.filter((r) => r.tournamentId === activeTournament.id).length === 0 ? (
            <p className="text-xs text-slate-500">
              No rounds committed to Firestore for this tournament yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 px-2 text-left">Golfer</th>
                    <th className="py-2 px-2 text-center">Squad</th>
                    <th className="py-2 px-2 text-center">Round</th>
                    <th className="py-2 px-2 text-center">Strokes</th>
                    <th className="py-2 px-2 text-center">vs Par</th>
                    <th className="py-2 px-2 text-center">Counted</th>
                    <th className="py-2 px-2 text-center">18-Hole Card</th>
                    <th className="py-2 px-2 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {existingRounds
                    .filter((r) => r.tournamentId === activeTournament.id)
                    .sort(
                      (a, b) =>
                        String(a.squad || 'A').localeCompare(String(b.squad || 'A')) ||
                        (a.roundNum || 1) - (b.roundNum || 1) ||
                        (a.strokes || 999) - (b.strokes || 999)
                    )
                    .map((r) => {
                      const golfer = genderRoster.find((p) => p.id === r.playerId);
                      return (
                        <tr key={r.id}>
                          <td className="py-2 px-2 font-bold text-slate-900">
                            {golfer?.name || r.playerId}
                          </td>
                          <td className="py-2 px-2 text-center font-bold">
                            {r.squad || (r.role === 'ind' ? 'IND' : 'A')}
                          </td>
                          <td className="py-2 px-2 text-center">Rd {r.roundNum}</td>
                          <td className="py-2 px-2 text-center font-extrabold text-emerald-900">
                            {r.strokes}
                          </td>
                          <td className="py-2 px-2 text-center font-semibold">
                            {formatToPar(r.strokes - r.par)}
                          </td>
                          <td className="py-2 px-2 text-center">
                            {r.counted ? 'Yes' : '—'}
                          </td>
                          <td className="py-2 px-2 text-center text-slate-500">
                            {Array.isArray(r.holes) && r.holes.length === 18
                              ? '18 Holes Saved'
                              : 'Round Total Only'}
                          </td>
                          <td className="py-2 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteRound?.(r.id)}
                              title="Delete this round"
                              className="inline-flex items-center text-rose-700 hover:text-rose-900 p-1 rounded hover:bg-rose-50 cursor-pointer"
                            >
                              {renderLucideIcon(Trash2, 'h-3.5 w-3.5')}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 7. PILLAR 3: EVENT SCORECARDS & EXPANDABLE 18-HOLE CARDS
// ============================================================================
function EventScorecardsSection({
  gender,
  seasonComps,
  seasonRounds,
  genderRoster,
  courses,
  onDeleteTournamentRounds,
  onNotify
}) {
  const [expandedCardKey, setExpandedCardKey] = useState('');
  const [squadFilter, setSquadFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('total');
  const [eventScopeFilter, setEventScopeFilter] = useState('ALL');
  const [collapsedTournaments, setCollapsedTournaments] = useState({});
  const [copiedSidearmId, setCopiedSidearmId] = useState('');

  const playerMap = useMemo(
    () => Object.fromEntries(genderRoster.map((p) => [p.id, p])),
    [genderRoster]
  );
  const courseMap = useMemo(
    () => Object.fromEntries(courses.map((c) => [c.id, c])),
    [courses]
  );

  const visibleTournaments = useMemo(() => {
    if (eventScopeFilter === 'ALL') return seasonComps;
    if (eventScopeFilter === 'FALL' || eventScopeFilter === 'SPRING') {
      return seasonComps.filter((t) => (t.term || 'FALL') === eventScopeFilter);
    }
    return seasonComps.filter((t) => t.id === eventScopeFilter);
  }, [seasonComps, eventScopeFilter]);

  const areAllCollapsed =
    visibleTournaments.length > 0 &&
    visibleTournaments.every((t) => Boolean(collapsedTournaments[t.id]));

  const toggleAllTournaments = () => {
    if (areAllCollapsed) {
      setCollapsedTournaments({});
    } else {
      const next = {};
      visibleTournaments.forEach((t) => {
        next[t.id] = true;
      });
      setCollapsedTournaments(next);
    }
  };

  const renderHoleScoreNotation = (score, par) => {
    const sc = Number(score);
    const p = Number(par);
    if (!sc) return <span className="text-slate-400">—</span>;
    const diff = sc - p;

    if (sc === 1) {
      return (
        <span
          title="Hole-in-One!"
          className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-400 text-emerald-950 font-black ring-2 ring-amber-600 ring-offset-1 shadow-xs"
        >
          {sc}
        </span>
      );
    }
    if (diff <= -2) {
      return (
        <span
          title="Eagle (-2 or better)"
          className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-100 text-amber-950 font-black border border-amber-500 ring-2 ring-amber-400 ring-offset-1"
        >
          {sc}
        </span>
      );
    }
    if (diff === -1) {
      return (
        <span
          title="Birdie (-1)"
          className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-900 font-extrabold border-2 border-emerald-600"
        >
          {sc}
        </span>
      );
    }
    if (diff === 1) {
      return (
        <span
          title="Bogey (+1)"
          className="inline-flex items-center justify-center w-6 h-6 rounded-xs bg-rose-50 text-rose-800 font-bold border border-rose-400"
        >
          {sc}
        </span>
      );
    }
    if (diff >= 2) {
      return (
        <span
          title="Double Bogey or Worse (+2+)"
          className="inline-flex items-center justify-center w-6 h-6 rounded-xs bg-rose-100 text-rose-950 font-extrabold border border-rose-600 ring-1 ring-rose-500 ring-offset-1"
        >
          {sc}
        </span>
      );
    }
    return <span className="inline-flex items-center justify-center w-6 h-6 font-semibold text-slate-800">{sc}</span>;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {gender === 'M' ? "Men's Golf" : "Women's Golf"} Tournament Scorecards &amp; Team Results
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Filter by event or segment, inspect team &amp; individual round totals, and expand full hole-by-hole scorecards.
            </p>
          </div>

          {visibleTournaments.length > 0 && (
            <button
              type="button"
              onClick={toggleAllTournaments}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition cursor-pointer"
            >
              {areAllCollapsed ? 'Expand All Tournaments' : 'Collapse All Tournaments'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase text-slate-500">Event View:</span>
            <select
              value={eventScopeFilter}
              onChange={(e) => setEventScopeFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-emerald-950 cursor-pointer max-w-xs"
            >
              <option value="ALL">All Season Tournaments ({seasonComps.length})</option>
              <option value="FALL">
                Fall Segment Only ({seasonComps.filter((t) => (t.term || 'FALL') === 'FALL').length})
              </option>
              <option value="SPRING">
                Spring Segment Only ({seasonComps.filter((t) => t.term === 'SPRING').length})
              </option>
              {seasonComps.length > 0 && (
                <optgroup label="Single Tournament">
                  {seasonComps.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({formatTournamentDateRange(t.startDate, t.endDate)})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
              {[
                { id: 'ALL', label: 'All Entries' },
                { id: 'A', label: 'Team A' },
                { id: 'B', label: 'Team B' },
                { id: 'IND', label: 'Ind.' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSquadFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                    squadFilter === tab.id
                      ? 'bg-emerald-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase text-slate-500">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <option value="total">Total Score / Finish</option>
                <option value="r1">Round 1 Low</option>
                <option value="r2">Round 2 Low</option>
                <option value="squad">Squad (A / B / Ind)</option>
                <option value="name">Golfer Last Name</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {visibleTournaments.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 text-center text-xs text-slate-500">
          No tournaments match the selected season/segment filter yet.
        </div>
      ) : (
        visibleTournaments.map((t) => {
          const isTournamentCollapsed = Boolean(collapsedTournaments[t.id]);
          const tRounds = seasonRounds.filter((r) => r.tournamentId === t.id);
          const crs = courseMap[t.courseId];
          const roundCourseObjs = {};
          if (t.roundCourses && typeof t.roundCourses === 'object') {
            Object.entries(t.roundCourses).forEach(([rKey, cid]) => {
              if (courseMap[cid]) roundCourseObjs[Number(rKey)] = courseMap[cid];
            });
          }

          const uniqueCourseNames = Array.from(
            new Set(
              Object.values(roundCourseObjs)
                .map((c) => c.name)
                .filter(Boolean)
            )
          );

          let sharedResortPrefix = '';
          let headerCourseDisplay = crs?.name || t.venue || 'Course TBD';
          if (uniqueCourseNames.length > 1) {
            const splitParts = uniqueCourseNames.map((n) => n.split(/\s+-\s+/));
            const candidatePrefix = splitParts[0][0]?.trim() || '';
            if (
              candidatePrefix &&
              splitParts.every((parts) => parts.length > 1 && parts[0].trim() === candidatePrefix)
            ) {
              sharedResortPrefix = candidatePrefix;
              headerCourseDisplay = candidatePrefix;
            } else {
              headerCourseDisplay = uniqueCourseNames.join(' / ');
            }
          } else if (uniqueCourseNames.length === 1) {
            headerCourseDisplay = uniqueCourseNames[0];
          }

          const getRoundShortCourseLabel = (rn) => {
            if (uniqueCourseNames.length <= 1) return '';
            const fullName = roundCourseObjs[rn]?.name || '';
            if (!fullName) return '';
            if (sharedResortPrefix && fullName.startsWith(sharedResortPrefix)) {
              return fullName.slice(sharedResortPrefix.length).replace(/^\s*-\s*/, '').trim();
            }
            return fullName;
          };

          const byEntry = {};
          tRounds.forEach((r) => {
            const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
            const key = `${r.playerId}__${sq}`;
            if (!byEntry[key]) {
              byEntry[key] = {
                key,
                player: playerMap[r.playerId],
                squad: sq,
                roundsByNum: {}
              };
            }
            const rNum = Number(r.roundNum) || 1;
            const prevForRound = byEntry[key].roundsByNum[rNum];
            const rHasHoles = Array.isArray(r.holes) && r.holes.length === 18;
            const prevHasHoles =
              Array.isArray(prevForRound?.holes) && prevForRound.holes.length === 18;
            if (!prevForRound || (rHasHoles && !prevHasHoles)) {
              byEntry[key].roundsByNum[rNum] = r;
            }
          });

          const presentRoundNums = Array.from(
            new Set(
              Object.values(byEntry).flatMap((e) =>
                Object.keys(e.roundsByNum).map((n) => Number(n) || 1)
              )
            )
          ).sort((a, b) => a - b);
          const scheduledRoundsCount = Math.max(
            Number(t.totalRounds) || 1,
            presentRoundNums.length > 0 ? Math.max(...presentRoundNums) : 1
          );
          const roundColumns =
            presentRoundNums.length > 0
              ? presentRoundNums
              : Array.from({ length: scheduledRoundsCount }, (_, i) => i + 1);

          const allRows = Object.values(byEntry).map((entry) => {
            const sorted = Object.values(entry.roundsByNum).sort(
              (a, b) => (Number(a.roundNum) || 1) - (Number(b.roundNum) || 1)
            );
            const total = sorted.reduce((s, r) => s + r.strokes, 0);
            const totalPar = sorted.reduce((s, r) => s + r.par, 0);
            const holeCards = sorted.filter(
              (r) => Array.isArray(r.holes) && r.holes.length === 18
            );
            const finishPos =
              sorted.find((r) => String(r.finishPos || '').trim() !== '')?.finishPos || '';

            let eagles = 0;
            let birdies = 0;
            let pars = 0;
            let bogeysPlus = 0;
            holeCards.forEach((rd) => {
              rd.holes.forEach((h) => {
                const diff = Number(h.score) - Number(h.par);
                if (diff <= -2) eagles++;
                else if (diff === -1) birdies++;
                else if (diff === 0) pars++;
                else bogeysPlus++;
              });
            });

            return {
              ...entry,
              rounds: sorted,
              finishPos,
              total,
              toPar: total - totalPar,
              holeCards,
              holeSummary:
                holeCards.length > 0 ? { eagles, birdies, pars, bogeysPlus } : null
            };
          });

          const squadRank = { A: 1, B: 2, C: 3, IND: 4 };
          const rows = allRows
            .filter((row) => (squadFilter === 'ALL' ? true : row.squad === squadFilter))
            .sort((a, b) => {
              if (sortBy === 'r1') {
                const a1 = a.roundsByNum[1]?.strokes ?? 999;
                const b1 = b.roundsByNum[1]?.strokes ?? 999;
                return a1 - b1 || a.total - b.total;
              }
              if (sortBy === 'r2') {
                const a2 = a.roundsByNum[2]?.strokes ?? 999;
                const b2 = b.roundsByNum[2]?.strokes ?? 999;
                return a2 - b2 || a.total - b.total;
              }
              if (sortBy === 'squad') {
                return (
                  (squadRank[a.squad] || 9) - (squadRank[b.squad] || 9) ||
                  a.total - b.total
                );
              }
              if (sortBy === 'name') {
                return getSortLastName(a.player?.name).localeCompare(
                  getSortLastName(b.player?.name)
                );
              }
              return a.total - b.total;
            });

          const buildSquadSummary = (squadCode) => {
            const squadEntries = Object.values(byEntry).filter((e) => e.squad === squadCode);
            if (squadEntries.length === 0) return null;

            const perRound = roundColumns
              .map((rn) => {
                const rList = squadEntries
                  .map((e) => ({
                    ...e.roundsByNum[rn],
                    playerName: e.player?.name || 'Golfer'
                  }))
                  .filter((r) => r && r.status === 'OK' && typeof r.strokes === 'number');
                if (rList.length === 0) return null;

                const countedList = rList.filter((r) => r.counted);
                const activeCounted =
                  countedList.length > 0
                    ? countedList
                    : [...rList].sort((a, b) => a.strokes - b.strokes).slice(0, 4);

                const strokes = activeCounted.reduce((s, r) => s + Number(r.strokes), 0);
                const par = activeCounted.reduce((s, r) => s + Number(r.par), 0);
                const lowPlayer = [...activeCounted].sort((a, b) => a.strokes - b.strokes)[0];

                return {
                  roundNum: rn,
                  strokes,
                  par,
                  toPar: strokes - par,
                  countedNum: activeCounted.length,
                  totalPlayers: rList.length,
                  lowPlayer
                };
              })
              .filter(Boolean);

            if (perRound.length === 0) return null;

            const totalStrokes = perRound.reduce((s, r) => s + r.strokes, 0);
            const totalPar = perRound.reduce((s, r) => s + r.par, 0);
            const place =
              squadCode === 'A'
                ? t.teamPlace
                : squadCode === 'B'
                ? t.bTeamPlace
                : t.cTeamPlace;
            return {
              squad: squadCode,
              place,
              perRound,
              totalStrokes,
              toPar: totalStrokes - totalPar
            };
          };

          const squadASummary = buildSquadSummary('A');
          const squadBSummary = buildSquadSummary('B');
          const squadCSummary = buildSquadSummary('C');
          const visibleSquadSummaries = [squadASummary, squadBSummary, squadCSummary]
            .filter(Boolean)
            .filter((sq) => squadFilter === 'ALL' || squadFilter === sq.squad);

          const hasSquadBInTournament = Object.values(byEntry).some((e) => e.squad === 'B');
          const hasSquadCInTournament = Object.values(byEntry).some((e) => e.squad === 'C');
          const hasIndInTournament = Object.values(byEntry).some((e) => e.squad === 'IND');
          const totalColSpan = 6 + roundColumns.length;
          const formattedAPlace = formatOrdinalPlace(t.teamPlace);
          const formattedBPlace = formatOrdinalPlace(t.bTeamPlace);
          const formattedCPlace = formatOrdinalPlace(t.cTeamPlace);

          const buildSidearmBoxScoreHtml = () => {
            const esc = (v) =>
              String(v ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
            const dateDisplay = formatTournamentDateRange(t.startDate, t.endDate);
            const metaParts = [dateDisplay, headerCourseDisplay];
            if (t.totalTeams) metaParts.push(`${t.totalTeams} Teams`);

            const standingBadges = [
              formattedAPlace
                ? `<span style="display:inline-block;background:#CC4E00;color:#ffffff;font-weight:800;font-size:11px;padding:3px 9px;border-radius:4px;margin-right:6px;">Gettysburg [A]: ${esc(
                    formattedAPlace
                  )}${t.totalTeams ? ` of ${t.totalTeams}` : ''}</span>`
                : '',
              formattedBPlace
                ? `<span style="display:inline-block;background:rgba(255,255,255,0.14);color:#ffffff;border:1px solid rgba(255,255,255,0.35);font-weight:700;font-size:11px;padding:3px 9px;border-radius:4px;margin-right:6px;">Gettysburg [B]: ${esc(
                    formattedBPlace
                  )}${t.totalTeams ? ` of ${t.totalTeams}` : ''}</span>`
                : '',
              formattedCPlace
                ? `<span style="display:inline-block;background:rgba(255,255,255,0.14);color:#ffffff;border:1px solid rgba(255,255,255,0.35);font-weight:700;font-size:11px;padding:3px 9px;border-radius:4px;">Gettysburg [C]: ${esc(
                    formattedCPlace
                  )}${t.totalTeams ? ` of ${t.totalTeams}` : ''}</span>`
                : ''
            ]
              .filter(Boolean)
              .join('');

            const squadBlocks = [squadASummary, squadBSummary, squadCSummary]
              .filter(Boolean)
              .map((sq) => {
                const sqPlace = formatOrdinalPlace(sq.place);
                const rdParts = sq.perRound
                  .map((rd) => {
                    const rdCourse = getRoundShortCourseLabel(rd.roundNum);
                    const rdColor = rd.toPar < 0 ? '#dc2626' : '#0f172a';
                    return `<span style="display:inline-block;background:#f8fafc;border:1px solid #cbd5e1;border-radius:5px;padding:4px 8px;margin:2px 6px 2px 0;font-size:12px;"><strong>Rd ${
                      rd.roundNum
                    }${rdCourse ? ` (${esc(rdCourse)})` : ''}:</strong> <span style="color:${rdColor};font-weight:800;">${
                      rd.strokes
                    } (${esc(formatToPar(rd.toPar))})</span></span>`;
                  })
                  .join('');
                const totColor = sq.toPar < 0 ? '#dc2626' : '#043371';
                return `<div style="background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid ${
                  sq.squad === 'A' ? '#043371' : '#CC4E00'
                };border-radius:6px;padding:10px 12px;margin-bottom:8px;">
  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
    <span style="font-weight:800;font-size:13px;color:#043371;">Gettysburg [${esc(sq.squad)}]${
                  sqPlace ? ` &mdash; ${esc(sqPlace)} Place` : ''
                }</span>
    <span style="font-weight:900;font-size:13px;color:${totColor};">Team Total: ${
                  sq.totalStrokes
                } (${esc(formatToPar(sq.toPar))})</span>
  </div>
  <div>${rdParts}</div>
</div>`;
              })
              .join('\n');

            const roundHeaders = roundColumns
              .map((rn) => {
                const colCourse = getRoundShortCourseLabel(rn);
                return `<th style="padding:8px 10px;text-align:center;font-size:11px;letter-spacing:0.04em;text-transform:uppercase;border-bottom:2px solid #CC4E00;">R${rn}${
                  colCourse
                    ? `<div style="font-size:9px;font-weight:600;text-transform:none;color:#cbd5e1;">${esc(
                        colCourse
                      )}</div>`
                    : ''
                }</th>`;
              })
              .join('');

            const sortedForExport = [...allRows].sort(
              (a, b) =>
                (squadRank[a.squad] || 9) - (squadRank[b.squad] || 9) ||
                a.total - b.total
            );

            const bodyRows = sortedForExport
              .map((row, idx) => {
                const rowBg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
                const sqLabel = row.squad === 'IND' ? 'Ind.' : `Team ${row.squad}`;
                const sqBadgeStyle =
                  row.squad === 'A'
                    ? 'background:#e6eef8;color:#043371;'
                    : row.squad === 'B'
                    ? 'background:#fff1e8;color:#CC4E00;'
                    : 'background:#f1f5f9;color:#475569;';

                const rdCells = roundColumns
                  .map((rn) => {
                    const rdObj = row.roundsByNum[rn];
                    if (!rdObj) {
                      return `<td style="padding:8px 10px;text-align:center;color:#94a3b8;border-bottom:1px solid #e2e8f0;">&mdash;</td>`;
                    }
                    const diff = rdObj.strokes - rdObj.par;
                    const isSubPar = diff < 0;
                    const dropped = row.squad !== 'IND' && !rdObj.counted;
                    const cellBg = dropped ? '#f1f5f9' : 'transparent';
                    const scoreColor = isSubPar ? '#dc2626' : '#0f172a';
                    return `<td style="padding:8px 10px;text-align:center;background:${cellBg};border-bottom:1px solid #e2e8f0;white-space:nowrap;">
  <strong style="color:${scoreColor};">${rdObj.strokes}</strong>
  <span style="font-size:11px;color:${isSubPar ? '#dc2626' : '#64748b'};">(${esc(
                      formatToPar(diff)
                    )})</span>${
                      dropped ? '<sup style="color:#64748b;font-weight:700;">*</sup>' : ''
                    }
</td>`;
                  })
                  .join('');

                const totSubPar = row.toPar < 0;
                const totColor = totSubPar ? '#dc2626' : '#0f172a';
                const toParBadge = totSubPar
                  ? 'background:#fef2f2;color:#dc2626;font-weight:800;'
                  : row.toPar === 0
                  ? 'background:#f1f5f9;color:#1e293b;font-weight:700;'
                  : 'color:#334155;font-weight:700;';

                const expandableCardHtml =
                  row.holeCards.length > 0
                    ? `<details style="margin-top:4px;">
  <summary style="cursor:pointer;font-size:11px;font-weight:700;color:#043371;list-style:none;">&#9656; View 18-Hole Scorecard (${
    row.holeCards.length
  } Rd${row.holeCards.length > 1 ? 's' : ''})</summary>
  <div style="margin-top:6px;overflow-x:auto;">
    ${row.holeCards
      .map((rd) => {
        const out = rd.holes.slice(0, 9).reduce((s, h) => s + (Number(h.score) || 0), 0);
        const inn = rd.holes.slice(9, 18).reduce((s, h) => s + (Number(h.score) || 0), 0);
        const outPar = rd.holes.slice(0, 9).reduce((s, h) => s + (Number(h.par) || 0), 0);
        const inPar = rd.holes.slice(9, 18).reduce((s, h) => s + (Number(h.par) || 0), 0);
        const rdDiff = rd.strokes - rd.par;
        const holeHeaders = [
          ...rd.holes.slice(0, 9).map((h) => `<th style="padding:3px 5px;text-align:center;">${h.hole}</th>`),
          `<th style="padding:3px 6px;text-align:center;background:#e2e8f0;">OUT</th>`,
          ...rd.holes.slice(9, 18).map((h) => `<th style="padding:3px 5px;text-align:center;">${h.hole}</th>`),
          `<th style="padding:3px 6px;text-align:center;background:#e2e8f0;">IN</th>`,
          `<th style="padding:3px 6px;text-align:center;background:#043371;color:#ffffff;">TOT</th>`
        ].join('');
        const parCells = [
          ...rd.holes.slice(0, 9).map((h) => `<td style="padding:3px 5px;text-align:center;">${h.par}</td>`),
          `<td style="padding:3px 6px;text-align:center;font-weight:700;background:#f8fafc;">${outPar}</td>`,
          ...rd.holes.slice(9, 18).map((h) => `<td style="padding:3px 5px;text-align:center;">${h.par}</td>`),
          `<td style="padding:3px 6px;text-align:center;font-weight:700;background:#f8fafc;">${inPar}</td>`,
          `<td style="padding:3px 6px;text-align:center;font-weight:700;background:#e6eef8;">${rd.par}</td>`
        ].join('');
        const scoreCells = [
          ...rd.holes.slice(0, 9).map((h) => {
            const sc = Number(h.score);
            const d = sc - Number(h.par);
            const st =
              d <= -2
                ? 'background:#ffedd5;color:#9a3412;font-weight:900;border-radius:999px;'
                : d === -1
                ? 'background:#fee2e2;color:#dc2626;font-weight:800;border-radius:999px;'
                : d >= 1
                ? 'color:#475569;'
                : 'font-weight:700;color:#0f172a;';
            return `<td style="padding:3px 5px;text-align:center;"><span style="display:inline-block;min-width:18px;padding:1px 3px;${st}">${sc || '-'}</span></td>`;
          }),
          `<td style="padding:3px 6px;text-align:center;font-weight:800;background:#f8fafc;">${out}</td>`,
          ...rd.holes.slice(9, 18).map((h) => {
            const sc = Number(h.score);
            const d = sc - Number(h.par);
            const st =
              d <= -2
                ? 'background:#ffedd5;color:#9a3412;font-weight:900;border-radius:999px;'
                : d === -1
                ? 'background:#fee2e2;color:#dc2626;font-weight:800;border-radius:999px;'
                : d >= 1
                ? 'color:#475569;'
                : 'font-weight:700;color:#0f172a;';
            return `<td style="padding:3px 5px;text-align:center;"><span style="display:inline-block;min-width:18px;padding:1px 3px;${st}">${sc || '-'}</span></td>`;
          }),
          `<td style="padding:3px 6px;text-align:center;font-weight:800;background:#f8fafc;">${inn}</td>`,
          `<td style="padding:3px 6px;text-align:center;font-weight:900;background:#e6eef8;color:${
            rdDiff < 0 ? '#dc2626' : '#043371'
          };">${rd.strokes}</td>`
        ].join('');

        return `<div style="margin-bottom:6px;border:1px solid #cbd5e1;border-radius:5px;padding:6px;background:#ffffff;">
  <div style="font-size:11px;font-weight:800;color:#043371;margin-bottom:4px;">Round ${rd.roundNum}: ${out}-${inn}&mdash;<span style="color:${
          rdDiff < 0 ? '#dc2626' : '#0f172a'
        };">${rd.strokes} (${esc(formatToPar(rdDiff))})</span></div>
  <table style="width:100%;border-collapse:collapse;font-size:10px;">
    <thead><tr style="background:#f1f5f9;color:#475569;"><th style="padding:3px 5px;text-align:left;">Hole</th>${holeHeaders}</tr></thead>
    <tbody>
      <tr style="border-bottom:1px solid #e2e8f0;color:#64748b;"><td style="padding:3px 5px;font-weight:700;">Par</td>${parCells}</tr>
      <tr><td style="padding:3px 5px;font-weight:800;color:#0f172a;">Score</td>${scoreCells}</tr>
    </tbody>
  </table>
</div>`;
      })
      .join('')}
  </div>
</details>`
                    : '';

                return `<tr style="background:${rowBg};">
  <td style="padding:8px 10px;text-align:center;font-weight:700;color:#475569;border-bottom:1px solid #e2e8f0;">${esc(
    row.finishPos || '-'
  )}</td>
  <td style="padding:8px 10px;text-align:left;border-bottom:1px solid #e2e8f0;">
    <div style="font-weight:800;color:#0f172a;">${esc(row.player?.name || 'Unknown')}</div>
    ${expandableCardHtml}
  </td>
  <td style="padding:8px 10px;text-align:center;border-bottom:1px solid #e2e8f0;">
    <span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:800;${sqBadgeStyle}">${esc(
                  sqLabel
                )}</span>
  </td>
  ${rdCells}
  <td style="padding:8px 10px;text-align:center;font-weight:900;color:${totColor};border-bottom:1px solid #e2e8f0;">${
                  row.total
                }</td>
  <td style="padding:8px 10px;text-align:center;border-bottom:1px solid #e2e8f0;">
    <span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:11px;${toParBadge}">${esc(
                  formatToPar(row.toPar)
                )}</span>
  </td>
</tr>`;
              })
              .join('\n');

            return `<div class="sidearm-golf-boxscore" style="font-family:Inter,system-ui,-apple-system,sans-serif;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#ffffff;margin:16px 0;color:#0f172a;">
  <div style="background:#043371;color:#ffffff;padding:14px 18px;border-bottom:3px solid #CC4E00;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
    <div>
      <h3 style="margin:0;font-size:17px;font-weight:800;letter-spacing:-0.01em;color:#ffffff;">${esc(
        t.name
      )}</h3>
      <div style="margin-top:4px;font-size:12px;color:#dbeafe;">${esc(
        metaParts.join(' • ')
      )}</div>
    </div>
    ${standingBadges ? `<div>${standingBadges}</div>` : ''}
  </div>
  <div style="padding:12px 16px;background:#f8fafc;border-bottom:1px solid #e2e8f0;">
    ${squadBlocks}
  </div>
  <div style="overflow-x:auto;">
    <table style="width:100%;border-collapse:collapse;font-size:12px;">
      <thead>
        <tr style="background:#043371;color:#ffffff;">
          <th style="padding:8px 10px;text-align:center;font-size:11px;letter-spacing:0.04em;text-transform:uppercase;border-bottom:2px solid #CC4E00;">Pos.</th>
          <th style="padding:8px 10px;text-align:left;font-size:11px;letter-spacing:0.04em;text-transform:uppercase;border-bottom:2px solid #CC4E00;">Golfer</th>
          <th style="padding:8px 10px;text-align:center;font-size:11px;letter-spacing:0.04em;text-transform:uppercase;border-bottom:2px solid #CC4E00;">Squad</th>
          ${roundHeaders}
          <th style="padding:8px 10px;text-align:center;font-size:11px;letter-spacing:0.04em;text-transform:uppercase;border-bottom:2px solid #CC4E00;">Total</th>
          <th style="padding:8px 10px;text-align:center;font-size:11px;letter-spacing:0.04em;text-transform:uppercase;border-bottom:2px solid #CC4E00;">vs. Par</th>
        </tr>
      </thead>
      <tbody>
        ${bodyRows}
      </tbody>
    </table>
  </div>
  <div style="padding:8px 16px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
    * Dropped score (Count 4-of-5 team format) &bull; Sub-par scores shown in red
  </div>
</div>`;
          };

          const handleCopySidearmBoxScore = () => {
            const html = buildSidearmBoxScoreHtml();
            const ta = document.createElement('textarea');
            ta.value = html;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            try {
              document.execCommand('copy');
            } catch {
              // fallback ignored
            }
            document.body.removeChild(ta);
            setCopiedSidearmId(t.id);
            onNotify?.(`Copied Sidearm HTML box score for ${t.name} to clipboard.`);
            setTimeout(() => setCopiedSidearmId(''), 2200);
          };

          const handleDownloadSidearmBoxScore = () => {
            const html = buildSidearmBoxScoreHtml();
            downloadTextFile(
              `${slugifyId('sidearm_golf', t.name)}.html`,
              html,
              'text/html;charset=utf-8;'
            );
            onNotify?.(`Downloaded Sidearm box score HTML for ${t.name}.`);
          };

          return (
            <div
              key={t.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
            >
              {/* Upgraded Collapsible Tournament Header */}
              <div
                style={{ backgroundColor: '#0B2E1E' }}
                onClick={() =>
                  setCollapsedTournaments((prev) => ({
                    ...prev,
                    [t.id]: !prev[t.id]
                  }))
                }
                className="text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-amber-500 cursor-pointer select-none hover:brightness-105 transition"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-white/10 text-amber-300 text-xs font-black">
                      {isTournamentCollapsed ? '+' : '−'}
                    </span>
                    <h3 className="text-base font-extrabold tracking-tight">{t.name}</h3>
                    {t.isConference && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40">
                        Centennial Conf.
                      </span>
                    )}
                    {t.isPostseason && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-400/20 text-emerald-200 border border-emerald-400/40">
                        Postseason
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-emerald-200 pl-7">
                    <span className="inline-flex items-center gap-1">
                      {renderLucideIcon(Calendar, 'w-3.5 h-3.5 text-amber-400')}
                      {formatTournamentDateRange(t.startDate, t.endDate)}
                    </span>
                    <span>&bull;</span>
                    <span className="inline-flex items-center gap-1">
                      {renderLucideIcon(MapPin, 'w-3.5 h-3.5 text-amber-400')}
                      {headerCourseDisplay}
                    </span>
                    <span>&bull;</span>
                    <span className="font-semibold text-white">
                      {roundColumns.length} {roundColumns.length === 1 ? 'Round' : 'Rounds'} (
                      {roundColumns.length * 18} Holes)
                    </span>
                  </div>
                </div>

                {/* Clean Team Standings & Field Badges */}
                <div
                  className="flex flex-wrap items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="bg-amber-400 text-emerald-950 px-3 py-1.5 rounded-lg shadow-xs">
                    <div className="text-[9px] font-black uppercase tracking-wider opacity-80">
                      Gettysburg [A] Standing
                    </div>
                    <div className="text-xs font-black">
                      {formattedAPlace ? `${formattedAPlace} Place` : 'Finish N/A'}
                      {t.totalTeams ? ` of ${t.totalTeams} Teams` : ''}
                    </div>
                  </div>

                  {formattedBPlace && (
                    <div className="bg-emerald-900 text-white border border-emerald-600 px-3 py-1.5 rounded-lg">
                      <div className="text-[9px] font-black uppercase tracking-wider text-emerald-300">
                        Gettysburg [B] Standing
                      </div>
                      <div className="text-xs font-black">
                        {formattedBPlace} Place
                        {t.totalTeams ? ` of ${t.totalTeams}` : ''}
                      </div>
                    </div>
                  )}

                  {formattedCPlace && (
                    <div className="bg-cyan-900 text-white border border-cyan-600 px-3 py-1.5 rounded-lg">
                      <div className="text-[9px] font-black uppercase tracking-wider text-cyan-200">
                        Gettysburg [C] Standing
                      </div>
                      <div className="text-xs font-black">
                        {formattedCPlace} Place
                        {t.totalTeams ? ` of ${t.totalTeams}` : ''}
                      </div>
                    </div>
                  )}

                  {allRows.length > 0 && (
                    <div className="inline-flex items-center rounded-lg overflow-hidden border border-emerald-500/50 bg-emerald-900/90">
                      <button
                        type="button"
                        onClick={handleCopySidearmBoxScore}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-100 hover:bg-emerald-800 px-2.5 py-2 cursor-pointer transition"
                        title="Copy Sidearm-ready HTML table & team summary"
                      >
                        {copiedSidearmId === t.id
                          ? renderLucideIcon(Check, 'w-3.5 h-3.5 text-amber-400')
                          : renderLucideIcon(Copy, 'w-3.5 h-3.5 text-amber-400')}
                        <span>{copiedSidearmId === t.id ? 'Copied Sidearm' : 'Sidearm Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadSidearmBoxScore}
                        className="inline-flex items-center text-emerald-200 hover:bg-emerald-800 border-l border-emerald-700/80 px-2 py-2 cursor-pointer transition"
                        title="Download Sidearm HTML file"
                      >
                        {renderLucideIcon(Download, 'w-3.5 h-3.5')}
                      </button>
                    </div>
                  )}

                  {tRounds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onDeleteTournamentRounds?.(t.id, t.name)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-700/70 px-2.5 py-2 rounded-lg cursor-pointer transition"
                      title="Remove all committed rounds for this tournament"
                    >
                      {renderLucideIcon(Trash2, 'w-3.5 h-3.5')}
                      <span>Delete Results</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedTournaments((prev) => ({
                        ...prev,
                        [t.id]: !prev[t.id]
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-white/10 hover:bg-white/20 text-white px-2.5 py-2 rounded-lg cursor-pointer transition"
                  >
                    {isTournamentCollapsed ? 'Expand' : 'Collapse'}
                  </button>
                </div>
              </div>

              {!isTournamentCollapsed && (
                <>
                  {visibleSquadSummaries.length > 0 && (
                    <div className="bg-slate-50 border-b border-slate-200 px-5 py-4 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                      {visibleSquadSummaries.map((sq) => {
                        const formattedSqPlace = formatOrdinalPlace(sq.place);
                        return (
                          <div
                            key={sq.squad}
                            className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between gap-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-[11px] font-black uppercase px-2 py-0.5 rounded ${
                                    sq.squad === 'A'
                                      ? 'bg-emerald-900 text-white'
                                      : sq.squad === 'B'
                                      ? 'bg-amber-300 text-emerald-950'
                                      : 'bg-cyan-700 text-white'
                                  }`}
                                >
                                  Gettysburg [{sq.squad}]
                                </span>
                                <span className="text-xs font-bold text-slate-600">
                                  Team Summary
                                  {formattedSqPlace ? ` • ${formattedSqPlace} Place` : ''}
                                </span>
                              </div>
                              <div className="text-sm font-black text-slate-900 bg-slate-100 border border-slate-200 px-3 py-1 rounded-md">
                                Total: <span className="text-base">{sq.totalStrokes}</span>{' '}
                                <span
                                  className={`font-black ${
                                    sq.toPar < 0 ? 'text-red-600' : 'text-slate-700'
                                  }`}
                                >
                                  ({formatToPar(sq.toPar)})
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 text-xs">
                              {sq.perRound.map((rd) => {
                                const rdCourseLabel = getRoundShortCourseLabel(rd.roundNum);
                                return (
                                  <div
                                    key={rd.roundNum}
                                    className="flex-1 min-w-[140px] bg-slate-50 border border-slate-200/90 rounded-md px-3 py-2"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] font-extrabold uppercase text-slate-500">
                                        Rd {rd.roundNum} ({rd.countedNum}/{rd.totalPlayers})
                                      </span>
                                      <span className="text-sm font-black text-slate-900">
                                        {rd.strokes}{' '}
                                        <span
                                          className={`text-xs font-black ${
                                            rd.toPar < 0 ? 'text-red-600' : 'text-slate-600'
                                          }`}
                                        >
                                          ({formatToPar(rd.toPar)})
                                        </span>
                                      </span>
                                    </div>
                                    {rdCourseLabel && (
                                      <div className="text-[10px] font-bold text-emerald-800 truncate mt-0.5">
                                        {rdCourseLabel}
                                      </div>
                                    )}
                                    {rd.lowPlayer && (
                                      <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                        Low:{' '}
                                        <strong className="text-slate-700">
                                          {rd.lowPlayer.playerName}
                                        </strong>{' '}
                                        ({rd.lowPlayer.strokes})
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(hasSquadBInTournament || hasSquadCInTournament || hasIndInTournament) && (
                    <div className="px-5 py-2 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500 font-semibold">
                        Showing <strong>{rows.length}</strong> of {allRows.length} entries
                        {squadFilter !== 'ALL' ? ` (Filtered: Squad ${squadFilter})` : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {[
                          'ALL',
                          'A',
                          ...(hasSquadBInTournament ? ['B'] : []),
                          ...(hasSquadCInTournament ? ['C'] : []),
                          ...(hasIndInTournament ? ['IND'] : [])
                        ].map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setSquadFilter(code)}
                            className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                              squadFilter === code
                                ? 'bg-emerald-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {code === 'ALL' ? 'All' : code === 'IND' ? 'Ind.' : `Team ${code}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-4 overflow-x-auto">
                    {rows.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {allRows.length === 0
                          ? 'No player rounds logged for this tournament yet.'
                          : 'No golfers match the active squad filter for this tournament.'}
                      </p>
                    ) : (
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                          <tr>
                            <th className="py-2 px-2 text-center">Pos</th>
                            <th className="py-2 px-3">Golfer</th>
                            <th className="py-2 px-2 text-center">Squad</th>
                            {roundColumns.map((rn) => {
                              const colCourse = getRoundShortCourseLabel(rn);
                              return (
                                <th key={rn} className="py-2 px-3 text-center">
                                  <div>R{rn}</div>
                                  {colCourse && (
                                    <div className="text-[9px] font-bold normal-case text-emerald-800">
                                      {colCourse}
                                    </div>
                                  )}
                                </th>
                              );
                            })}
                            <th className="py-2 px-3 text-center">Total</th>
                            <th className="py-2 px-3 text-center">vs Par</th>
                            <th className="py-2 px-3 text-right">Scorecard</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {rows.map((row) => {
                            const isOpen = expandedCardKey === row.key;
                            return (
                              <React.Fragment key={row.key}>
                                <tr className="hover:bg-slate-50">
                                  <td className="py-2.5 px-2 text-center font-extrabold text-slate-600">
                                    {row.finishPos || '—'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold text-slate-900">
                                      {row.player?.name || 'Unknown'}
                                    </div>
                                    {row.holeSummary && (
                                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                                        {row.holeSummary.eagles > 0 && (
                                          <span className="font-bold text-amber-800">
                                            {row.holeSummary.eagles} Eagle
                                            {row.holeSummary.eagles > 1 ? 's' : ''}
                                          </span>
                                        )}
                                        <span className="font-bold text-red-600">
                                          {row.holeSummary.birdies} Birdie
                                          {row.holeSummary.birdies !== 1 ? 's' : ''}
                                        </span>
                                        <span>{row.holeSummary.pars} Pars</span>
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    <span
                                      className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                                        row.squad === 'A'
                                          ? 'bg-emerald-100 text-emerald-900'
                                          : row.squad === 'B'
                                          ? 'bg-amber-100 text-amber-900'
                                          : row.squad === 'C'
                                          ? 'bg-cyan-100 text-cyan-900'
                                          : 'bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      {row.squad === 'IND' ? 'Ind.' : `Team ${row.squad}`}
                                    </span>
                                  </td>
                                  {roundColumns.map((rn) => {
                                    const rdObj = row.roundsByNum[rn];
                                    const rdDiff =
                                      rdObj && typeof rdObj.strokes === 'number'
                                        ? rdObj.strokes - rdObj.par
                                        : null;
                                    const isUnderPar = rdDiff !== null && rdDiff < 0;
                                    return (
                                      <td key={rn} className="py-2.5 px-3 text-center">
                                        {rdObj ? (
                                          <span className="inline-flex items-center gap-1">
                                            <strong
                                              className={
                                                isUnderPar
                                                  ? 'text-red-600 font-black'
                                                  : 'text-slate-900'
                                              }
                                            >
                                              {rdObj.strokes}
                                            </strong>
                                            <span
                                              className={`text-[10px] font-bold ${
                                                isUnderPar
                                                  ? 'text-red-600'
                                                  : rdDiff > 0
                                                  ? 'text-slate-500'
                                                  : 'text-slate-600'
                                              }`}
                                            >
                                              ({formatToPar(rdDiff)})
                                            </span>
                                            {row.squad !== 'IND' && !rdObj.counted && (
                                              <span
                                                title="Dropped (5th score)"
                                                className="text-[9px] text-slate-400 font-semibold"
                                              >
                                                *
                                              </span>
                                            )}
                                          </span>
                                        ) : (
                                          '—'
                                        )}
                                      </td>
                                    );
                                  })}
                                  <td
                                    className={`py-2.5 px-3 text-center font-extrabold ${
                                      row.toPar < 0 ? 'text-red-600' : 'text-slate-900'
                                    }`}
                                  >
                                    {row.total}
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-bold">
                                    <span
                                      className={`px-2 py-0.5 rounded ${
                                        row.toPar < 0
                                          ? 'bg-red-50 text-red-600 font-black'
                                          : row.toPar === 0
                                          ? 'bg-slate-100 text-slate-800'
                                          : 'text-slate-700'
                                      }`}
                                    >
                                      {formatToPar(row.toPar)}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    {row.holeCards.length > 0 ? (
                                      <button
                                        type="button"
                                        onClick={() => setExpandedCardKey(isOpen ? '' : row.key)}
                                        className="text-[11px] font-bold text-emerald-900 hover:text-emerald-700 underline cursor-pointer"
                                      >
                                        {isOpen ? 'Hide Card' : 'Full Card'}
                                      </button>
                                    ) : (
                                      <span className="text-slate-400">—</span>
                                    )}
                                  </td>
                                </tr>

                                {isOpen && (
                                  <tr className="bg-slate-50">
                                    <td colSpan={totalColSpan} className="p-3.5 space-y-3">
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600 px-1">
                                        <span className="font-bold uppercase tracking-wider text-slate-500">
                                          Hole-by-Hole Scorecard Breakdown
                                        </span>
                                        <div className="flex flex-wrap items-center gap-3">
                                          <span className="inline-flex items-center gap-1">
                                            <span className="w-3.5 h-3.5 rounded-full bg-amber-100 border border-amber-500 ring-1 ring-amber-400 inline-block" />
                                            Eagle (-2)
                                          </span>
                                          <span className="inline-flex items-center gap-1">
                                            <span className="w-3.5 h-3.5 rounded-full bg-emerald-100 border-2 border-emerald-600 inline-block" />
                                            Birdie (-1)
                                          </span>
                                          <span className="inline-flex items-center gap-1">
                                            <span className="w-3.5 h-3.5 rounded-xs bg-rose-50 border border-rose-400 inline-block" />
                                            Bogey (+1)
                                          </span>
                                          <span className="inline-flex items-center gap-1">
                                            <span className="w-3.5 h-3.5 rounded-xs bg-rose-100 border border-rose-600 ring-1 ring-rose-500 inline-block" />
                                            Double+ (+2)
                                          </span>
                                        </div>
                                      </div>

                                      {row.holeCards.map((rd) => {
                                        const out = rd.holes
                                          .slice(0, 9)
                                          .reduce((s, h) => s + (Number(h.score) || 0), 0);
                                        const inn = rd.holes
                                          .slice(9, 18)
                                          .reduce((s, h) => s + (Number(h.score) || 0), 0);
                                        const outPar = rd.holes
                                          .slice(0, 9)
                                          .reduce((s, h) => s + (Number(h.par) || 0), 0);
                                        const inPar = rd.holes
                                          .slice(9, 18)
                                          .reduce((s, h) => s + (Number(h.par) || 0), 0);
                                        const hasYards = rd.holes.some((h) => Number(h.yards) > 0);
                                        const outYards = rd.holes
                                          .slice(0, 9)
                                          .reduce((s, h) => s + (Number(h.yards) || 0), 0);
                                        const inYards = rd.holes
                                          .slice(9, 18)
                                          .reduce((s, h) => s + (Number(h.yards) || 0), 0);

                                        const rdEagles = rd.holes.filter(
                                          (h) => Number(h.score) - Number(h.par) <= -2
                                        ).length;
                                        const rdBirdies = rd.holes.filter(
                                          (h) => Number(h.score) - Number(h.par) === -1
                                        ).length;
                                        const rdPars = rd.holes.filter(
                                          (h) => Number(h.score) - Number(h.par) === 0
                                        ).length;
                                        const rdBogeys = rd.holes.filter(
                                          (h) => Number(h.score) - Number(h.par) === 1
                                        ).length;
                                        const rdDoubles = rd.holes.filter(
                                          (h) => Number(h.score) - Number(h.par) >= 2
                                        ).length;
                                        const rdToPar = rd.strokes - rd.par;
                                        const rdFullCourseName =
                                          roundCourseObjs[rd.roundNum]?.name ||
                                          rd.courseName ||
                                          courseMap[rd.courseId]?.name ||
                                          '';

                                        return (
                                          <div
                                            key={rd.id}
                                            className="overflow-x-auto bg-white border border-slate-200 rounded-lg p-3 shadow-2xs space-y-2"
                                          >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                              <div className="text-xs font-extrabold text-slate-900">
                                                Round {rd.roundNum}
                                                {rdFullCourseName ? ` (${rdFullCourseName})` : ''}:{' '}
                                                {out}-{inn}&mdash;
                                                <span
                                                  className={
                                                    rdToPar < 0 ? 'text-red-600 font-black' : ''
                                                  }
                                                >
                                                  {rd.strokes} ({formatToPar(rdToPar)})
                                                </span>
                                              </div>
                                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                                                {rdEagles > 0 && (
                                                  <span className="bg-amber-100 text-amber-950 px-2 py-0.5 rounded font-bold">
                                                    {rdEagles} Eagle{rdEagles > 1 ? 's' : ''}
                                                  </span>
                                                )}
                                                <span className="bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded font-bold">
                                                  {rdBirdies} Birdie{rdBirdies !== 1 ? 's' : ''}
                                                </span>
                                                <span>{rdPars} Pars</span>
                                                <span>{rdBogeys} Bogeys</span>
                                                {rdDoubles > 0 && <span>{rdDoubles} Double+</span>}
                                              </div>
                                            </div>

                                            <table className="w-full text-[11px] border-collapse">
                                              <thead>
                                                <tr className="bg-slate-100 text-slate-600">
                                                  <th className="p-1.5 text-left">Hole</th>
                                                  {rd.holes.slice(0, 9).map((h) => (
                                                    <th key={h.hole} className="p-1.5 text-center">
                                                      {h.hole}
                                                    </th>
                                                  ))}
                                                  <th className="p-1.5 text-center font-extrabold bg-slate-200">
                                                    OUT
                                                  </th>
                                                  {rd.holes.slice(9, 18).map((h) => (
                                                    <th key={h.hole} className="p-1.5 text-center">
                                                      {h.hole}
                                                    </th>
                                                  ))}
                                                  <th className="p-1.5 text-center font-extrabold bg-slate-200">
                                                    IN
                                                  </th>
                                                  <th className="p-1.5 text-center font-extrabold bg-emerald-100 text-emerald-950">
                                                    TOT
                                                  </th>
                                                </tr>
                                              </thead>
                                              <tbody>
                                                {hasYards && (
                                                  <tr className="text-slate-400 border-b border-slate-100 text-[10px]">
                                                    <td className="p-1 font-semibold">Yards</td>
                                                    {rd.holes.slice(0, 9).map((h) => (
                                                      <td key={h.hole} className="p-1 text-center">
                                                        {h.yards || '—'}
                                                      </td>
                                                    ))}
                                                    <td className="p-1 text-center font-bold bg-slate-50">
                                                      {outYards || '—'}
                                                    </td>
                                                    {rd.holes.slice(9, 18).map((h) => (
                                                      <td key={h.hole} className="p-1 text-center">
                                                        {h.yards || '—'}
                                                      </td>
                                                    ))}
                                                    <td className="p-1 text-center font-bold bg-slate-50">
                                                      {inYards || '—'}
                                                    </td>
                                                    <td className="p-1 text-center font-bold bg-emerald-50/60">
                                                      {outYards + inYards || '—'}
                                                    </td>
                                                  </tr>
                                                )}
                                                <tr className="text-slate-500 border-b">
                                                  <td className="p-1.5 font-bold">Par</td>
                                                  {rd.holes.slice(0, 9).map((h) => (
                                                    <td key={h.hole} className="p-1.5 text-center">
                                                      {h.par}
                                                    </td>
                                                  ))}
                                                  <td className="p-1.5 text-center font-bold bg-slate-50">
                                                    {outPar}
                                                  </td>
                                                  {rd.holes.slice(9, 18).map((h) => (
                                                    <td key={h.hole} className="p-1.5 text-center">
                                                      {h.par}
                                                    </td>
                                                  ))}
                                                  <td className="p-1.5 text-center font-bold bg-slate-50">
                                                    {inPar}
                                                  </td>
                                                  <td className="p-1.5 text-center font-bold bg-emerald-50">
                                                    {rd.par}
                                                  </td>
                                                </tr>
                                                <tr>
                                                  <td className="p-1.5 font-bold text-slate-900">
                                                    Score
                                                  </td>
                                                  {rd.holes.slice(0, 9).map((h) => (
                                                    <td key={h.hole} className="p-1 text-center">
                                                      {renderHoleScoreNotation(h.score, h.par)}
                                                    </td>
                                                  ))}
                                                  <td className="p-1.5 text-center font-extrabold bg-slate-50">
                                                    {out}
                                                  </td>
                                                  {rd.holes.slice(9, 18).map((h) => (
                                                    <td key={h.hole} className="p-1 text-center">
                                                      {renderHoleScoreNotation(h.score, h.par)}
                                                    </td>
                                                  ))}
                                                  <td className="p-1.5 text-center font-extrabold bg-slate-50">
                                                    {inn}
                                                  </td>
                                                  <td
                                                    className={`p-1.5 text-center font-black bg-emerald-100 ${
                                                      rdToPar < 0
                                                        ? 'text-red-600'
                                                        : 'text-emerald-950'
                                                    }`}
                                                  >
                                                    {rd.strokes}
                                                  </td>
                                                </tr>
                                              </tbody>
                                            </table>
                                          </div>
                                        );
                                      })}
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </>
              )}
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
  termFilter,
  setTermFilter,
  genderRoster,
  seasonRoster,
  seasonComps,
  genderCompetitions,
  seasonRounds,
  allGenderRounds,
  onNotify
}) {
  const [scopeMode, setScopeMode] = useState('season'); // 'season' | 'career'
  const [minRoundsFilter, setMinRoundsFilter] = useState(0);
  const [sortField, setSortField] = useState('avg');
  const [sortDir, setSortDir] = useState('asc'); // 'asc' | 'desc'
  const [expandedGolferId, setExpandedGolferId] = useState('');
  const [statsSubTab, setStatsSubTab] = useState('overview'); // 'overview' | 'holeScoring'
  const [copiedMode, setCopiedMode] = useState('');

  const handleSortColumn = (field, defaultDirection = 'asc') => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(defaultDirection);
    }
  };

  const renderSortIndicator = (field) => {
    if (sortField !== field) {
      return <span className="ml-1 text-slate-300 font-normal">↕</span>;
    }
    return (
      <span className="ml-1 text-emerald-800 font-black">
        {sortDir === 'asc' ? '▲' : '▼'}
      </span>
    );
  };

  const activeComps = useMemo(() => {
    return scopeMode === 'season'
      ? seasonComps
      : genderCompetitions.filter((t) => (termFilter === 'ALL' ? true : t.term === termFilter));
  }, [scopeMode, seasonComps, genderCompetitions, termFilter]);

  const activeRounds = useMemo(() => {
    return scopeMode === 'season'
      ? seasonRounds
      : allGenderRounds.filter((r) => (termFilter === 'ALL' ? true : r.term === termFilter));
  }, [scopeMode, seasonRounds, allGenderRounds, termFilter]);

  const compMap = useMemo(
    () => Object.fromEntries(activeComps.map((t) => [t.id, t])),
    [activeComps]
  );

  const teamCompiler = useMemo(() => {
    const squadTotals = {
      A: { squad: 'A', rounds: 0, strokes: 0, par: 0, low18: null, wins: 0, top3: 0 },
      B: { squad: 'B', rounds: 0, strokes: 0, par: 0, low18: null, wins: 0, top3: 0 },
      C: { squad: 'C', rounds: 0, strokes: 0, par: 0, low18: null, wins: 0, top3: 0 }
    };

    const parseRank = (raw) => {
      const m = String(raw || '').match(/(\d+)/);
      return m ? Number(m[1]) : null;
    };

    activeComps.forEach((t) => {
      const aRank = parseRank(t.teamPlace);
      if (aRank === 1) squadTotals.A.wins += 1;
      if (aRank !== null && aRank <= 3) squadTotals.A.top3 += 1;

      const bRank = parseRank(t.bTeamPlace);
      if (bRank === 1) squadTotals.B.wins += 1;
      if (bRank !== null && bRank <= 3) squadTotals.B.top3 += 1;

      const cRank = parseRank(t.cTeamPlace);
      if (cRank === 1) squadTotals.C.wins += 1;
      if (cRank !== null && cRank <= 3) squadTotals.C.top3 += 1;
    });

    const roundBuckets = {};
    activeRounds.forEach((r) => {
      const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
      if (sq !== 'A' && sq !== 'B' && sq !== 'C') return;
      const bKey = `${sq}__${r.tournamentId}__R${Number(r.roundNum) || 1}`;
      if (!roundBuckets[bKey]) roundBuckets[bKey] = { squad: sq, players: {} };
      const prev = roundBuckets[bKey].players[r.playerId];
      const rHoles = Array.isArray(r.holes) && r.holes.length === 18;
      const pHoles = Array.isArray(prev?.holes) && prev.holes.length === 18;
      if (!prev || (rHoles && !pHoles)) {
        roundBuckets[bKey].players[r.playerId] = r;
      }
    });

    Object.values(roundBuckets).forEach((bucket) => {
      const list = Object.values(bucket.players);
      const counted = list.filter((r) => r.counted);
      const active =
        counted.length > 0
          ? counted
          : [...list].sort((a, b) => a.strokes - b.strokes).slice(0, 4);
      if (active.length === 0) return;

      const roundStrokes = active.reduce((s, r) => s + Number(r.strokes), 0);
      const roundPar = active.reduce((s, r) => s + Number(r.par), 0);
      const target = squadTotals[bucket.squad];
      if (!target) return;

      target.rounds += 1;
      target.strokes += roundStrokes;
      target.par += roundPar;
      if (target.low18 === null || roundStrokes < target.low18) {
        target.low18 = roundStrokes;
      }
    });

    return [squadTotals.A, squadTotals.B, squadTotals.C].filter(
      (s) => s.rounds > 0 || s.wins > 0
    );
  }, [activeComps, activeRounds]);

  const playerStats = useMemo(() => {
    const targetPool =
      scopeMode === 'season'
        ? seasonRoster
        : genderRoster.map((p) => ({ ...p, displayClassYear: p.classYear || '' }));

    const parseFinishRank = (raw) => {
      const m = String(raw || '').match(/(\d+)/);
      return m ? Number(m[1]) : null;
    };

    return targetPool
      .map((p) => {
        const rawPlayerRounds = activeRounds.filter((r) => r.playerId === p.id);
        const dedupedMap = {};
        rawPlayerRounds.forEach((r) => {
          const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
          const dKey = `${r.tournamentId}__R${Number(r.roundNum) || 1}__${sq}`;
          const prev = dedupedMap[dKey];
          const rHoles = Array.isArray(r.holes) && r.holes.length === 18;
          const pHoles = Array.isArray(prev?.holes) && prev.holes.length === 18;
          if (!prev || (rHoles && !pHoles)) {
            dedupedMap[dKey] = r;
          }
        });

        const pRounds = Object.values(dedupedMap).sort(
          (a, b) =>
            String(a.roundDate || '').localeCompare(String(b.roundDate || '')) ||
            (Number(a.roundNum) || 1) - (Number(b.roundNum) || 1)
        );

        const byEvent = {};
        pRounds.forEach((r) => {
          if (!byEvent[r.tournamentId]) {
            byEvent[r.tournamentId] = {
              tournamentId: r.tournamentId,
              tournament: compMap[r.tournamentId] || null,
              squad: r.squad || (r.role === 'ind' ? 'IND' : 'A'),
              finishPos: '',
              rounds: []
            };
          }
          if (r.finishPos && !byEvent[r.tournamentId].finishPos) {
            byEvent[r.tournamentId].finishPos = r.finishPos;
          }
          byEvent[r.tournamentId].rounds.push(r);
        });

        const eventLogs = Object.values(byEvent)
          .map((ev) => {
            const rdsSorted = [...ev.rounds].sort(
              (a, b) => (Number(a.roundNum) || 1) - (Number(b.roundNum) || 1)
            );
            const evStrokes = rdsSorted.reduce((s, r) => s + r.strokes, 0);
            const evPar = rdsSorted.reduce((s, r) => s + r.par, 0);
            return {
              ...ev,
              rounds: rdsSorted,
              totalStrokes: evStrokes,
              toPar: evStrokes - evPar
            };
          })
          .sort((a, b) => compareEventsChronological(a.tournament || {}, b.tournament || {}));

        let low36 = null;
        let low54 = null;
        let low72 = null;
        let wins = 0;
        let top5 = 0;
        let top10 = 0;

        eventLogs.forEach((ev) => {
          if (ev.rounds.length === 2) {
            if (low36 === null || ev.totalStrokes < low36) {
              low36 = ev.totalStrokes;
            }
          } else if (ev.rounds.length === 3) {
            const first36 = ev.rounds[0].strokes + ev.rounds[1].strokes;
            if (low36 === null || first36 < low36) low36 = first36;
            if (low54 === null || ev.totalStrokes < low54) {
              low54 = ev.totalStrokes;
            }
          } else if (ev.rounds.length >= 4) {
            const first36 = ev.rounds[0].strokes + ev.rounds[1].strokes;
            const first54 = first36 + ev.rounds[2].strokes;
            const first72 = first54 + ev.rounds[3].strokes;
            if (low36 === null || first36 < low36) low36 = first36;
            if (low54 === null || first54 < low54) low54 = first54;
            if (low72 === null || first72 < low72) low72 = first72;
          }

          const rankNum = parseFinishRank(ev.finishPos);
          if (rankNum === 1) wins += 1;
          if (rankNum !== null && rankNum <= 5) top5 += 1;
          if (rankNum !== null && rankNum <= 10) top10 += 1;
        });

        let eagles = 0;
        let birdies = 0;
        let par3Strokes = 0;
        let par3Holes = 0;
        let par4Strokes = 0;
        let par4Holes = 0;
        let par5Strokes = 0;
        let par5Holes = 0;
        pRounds.forEach((r) => {
          if (Array.isArray(r.holes) && r.holes.length === 18) {
            r.holes.forEach((h) => {
              const sc = Number(h.score);
              const par = Number(h.par);
              if (sc > 0 && par > 0) {
                if (sc - par <= -2) eagles += 1;
                else if (sc - par === -1) birdies += 1;
                if (par === 3) {
                  par3Strokes += sc;
                  par3Holes += 1;
                } else if (par === 4) {
                  par4Strokes += sc;
                  par4Holes += 1;
                } else if (par === 5) {
                  par5Strokes += sc;
                  par5Holes += 1;
                }
              }
            });
          }
        });

        const par3Avg = par3Holes > 0 ? par3Strokes / par3Holes : null;
        const par4Avg = par4Holes > 0 ? par4Strokes / par4Holes : null;
        const par5Avg = par5Holes > 0 ? par5Strokes / par5Holes : null;

        if (pRounds.length === 0) {
          return {
            player: p,
            events: 0,
            rounds: 0,
            strokes: 0,
            avg: null,
            vsParAvg: null,
            low18: null,
            low36: null,
            low54: null,
            low72: null,
            parOrBetter: 0,
            wins: 0,
            top5: 0,
            top10: 0,
            eagles: 0,
            birdies: 0,
            par3Avg: null,
            par4Avg: null,
            par5Avg: null,
            eventLogs: []
          };
        }

        const strokes = pRounds.reduce((sum, r) => sum + r.strokes, 0);
        const totalPar = pRounds.reduce((sum, r) => sum + r.par, 0);
        const low18 = Math.min(...pRounds.map((r) => r.strokes));
        const parOrBetter = pRounds.filter((r) => r.strokes <= r.par).length;

        return {
          player: p,
          events: eventLogs.length,
          rounds: pRounds.length,
          strokes,
          avg: strokes / pRounds.length,
          vsParAvg: (strokes - totalPar) / pRounds.length,
          low18,
          low36,
          low54,
          low72,
          parOrBetter,
          wins,
          top5,
          top10,
          eagles,
          birdies,
          par3Avg,
          par4Avg,
          par5Avg,
          eventLogs
        };
      })
      .filter((row) => row.rounds >= minRoundsFilter)
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        const compareNullsLast = (valA, valB) => {
          const aNull = valA === null || valA === undefined || Number.isNaN(valA);
          const bNull = valB === null || valB === undefined || Number.isNaN(valB);
          if (aNull && bNull) return 0;
          if (aNull) return 1;
          if (bNull) return -1;
          return (valA - valB) * dir;
        };

        if (sortField === 'name') {
          return (
            getSortLastName(a.player.name).localeCompare(getSortLastName(b.player.name)) * dir
          );
        }
        if (sortField === 'classYear') {
          const rankClass = (row) => {
            if (scopeMode === 'career') return (row.player.seasons || []).length;
            const cy = String(row.player.displayClassYear || row.player.classYear || '').toLowerCase();
            if (cy.startsWith('fr')) return 1;
            if (cy.startsWith('so')) return 2;
            if (cy.startsWith('jr')) return 3;
            if (cy.startsWith('sr')) return 4;
            if (cy.startsWith('gr')) return 5;
            return 0;
          };
          return (rankClass(a) - rankClass(b)) * dir || getSortLastName(a.player.name).localeCompare(getSortLastName(b.player.name));
        }
        if (sortField === 'events') return (a.events - b.events) * dir || compareNullsLast(a.avg, b.avg);
        if (sortField === 'rounds') return (a.rounds - b.rounds) * dir || compareNullsLast(a.avg, b.avg);
        if (sortField === 'strokes') return compareNullsLast(a.rounds > 0 ? a.strokes : null, b.rounds > 0 ? b.strokes : null);
        if (sortField === 'avg') return compareNullsLast(a.avg, b.avg) || b.rounds - a.rounds;
        if (sortField === 'vsParAvg') return compareNullsLast(a.vsParAvg, b.vsParAvg) || b.rounds - a.rounds;
        if (sortField === 'low') return compareNullsLast(a.low18, b.low18) || compareNullsLast(a.avg, b.avg);
        if (sortField === 'low36') return compareNullsLast(a.low36, b.low36) || compareNullsLast(a.avg, b.avg);
        if (sortField === 'low54') return compareNullsLast(a.low54, b.low54) || compareNullsLast(a.avg, b.avg);
        if (sortField === 'low72') return compareNullsLast(a.low72, b.low72) || compareNullsLast(a.avg, b.avg);
        if (sortField === 'parOrBetter') return (a.parOrBetter - b.parOrBetter) * dir || compareNullsLast(a.avg, b.avg);
        if (sortField === 'wins') return (a.wins - b.wins) * dir || (a.top5 - b.top5) * dir || compareNullsLast(a.avg, b.avg);
        if (sortField === 'par3Avg') return compareNullsLast(a.par3Avg, b.par3Avg);
        if (sortField === 'par4Avg') return compareNullsLast(a.par4Avg, b.par4Avg);
        if (sortField === 'par5Avg') return compareNullsLast(a.par5Avg, b.par5Avg);
        if (sortField === 'eagles') return (a.eagles - b.eagles) * dir || compareNullsLast(a.avg, b.avg);
        if (sortField === 'birdies') return (a.birdies - b.birdies) * dir || compareNullsLast(a.avg, b.avg);
        return compareNullsLast(a.avg, b.avg) || b.rounds - a.rounds;
      });
  }, [scopeMode, seasonRoster, genderRoster, activeRounds, compMap, minRoundsFilter, sortField, sortDir]);

  const inDesignTabText = useMemo(() => {
    const header = [
      'Student-Athlete',
      scopeMode === 'season' ? 'Cl.' : 'Yrs',
      'Ev.',
      'Rds.',
      'Strokes',
      'Avg.',
      'Low 18',
      'Low 36',
      'Low 54',
      'Low 72',
      'Par or Better',
      'Par 3 Avg',
      'Par 4 Avg',
      'Par 5 Avg',
      'Wins',
      'Top 5',
      'Top 10'
    ].join('\t');

    const lines = playerStats.map((s) =>
      [
        s.player.name,
        scopeMode === 'season'
          ? s.player.displayClassYear || s.player.classYear || '-'
          : (s.player.seasons || []).length > 0
          ? `${(s.player.seasons || []).length}Y`
          : '-',
        String(s.events),
        String(s.rounds),
        s.rounds > 0 ? String(s.strokes) : '-',
        s.avg !== null ? s.avg.toFixed(2) : '-',
        s.low18 !== null ? String(s.low18) : '-',
        s.low36 !== null ? String(s.low36) : '-',
        s.low54 !== null ? String(s.low54) : '-',
        s.low72 !== null ? String(s.low72) : '-',
        String(s.parOrBetter),
        s.par3Avg !== null ? s.par3Avg.toFixed(2) : '-',
        s.par4Avg !== null ? s.par4Avg.toFixed(2) : '-',
        s.par5Avg !== null ? s.par5Avg.toFixed(2) : '-',
        String(s.wins),
        String(s.top5),
        String(s.top10)
      ].join('\t')
    );
    return [header, ...lines].join('\n');
  }, [playerStats, scopeMode]);

  const handleCopyInDesign = () => {
    const ta = document.createElement('textarea');
    ta.value = inDesignTabText;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // ignore
    }
    document.body.removeChild(ta);
    setCopiedMode('indesign');
    onNotify(
      `Copied tab-delimited ${
        scopeMode === 'season' ? `${selectedSeason} season` : 'career'
      } stats table for InDesign.`
    );
    setTimeout(() => setCopiedMode(''), 2000);
  };

  const handleDownloadCsv = () => {
    const csvLines = inDesignTabText
      .split('\n')
      .map((line) =>
        line
          .split('\t')
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const tag = scopeMode === 'season' ? selectedSeason : 'career';
    downloadTextFile(
      `gettysburg_${gender === 'M' ? 'mens' : 'womens'}_golf_stats_${tag}.csv`,
      csvLines,
      'text/csv;charset=utf-8;'
    );
    onNotify(`Downloaded ${tag} statistics CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* HEADER & SCOPE CONTROLS */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 mt-1">
              {gender === 'M' ? "Men's Golf" : "Women's Golf"}{' '}
              {scopeMode === 'season'
                ? `${selectedSeason} Season Statistics`
                : 'All-Time Career Statistics'}
            </h2>
            <p className="text-xs text-slate-500">
              Compile team and individual stroke averages, par-or-better rounds, birdies/eagles, and click any golfer to inspect their tournament log.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyInDesign}
              className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-extrabold px-3.5 py-2 rounded-lg cursor-pointer transition"
            >
              {copiedMode === 'indesign'
                ? renderLucideIcon(Check, 'w-3.5 h-3.5 text-amber-400')
                : renderLucideIcon(Copy, 'w-3.5 h-3.5')}
              {copiedMode === 'indesign' ? 'Copied InDesign Table!' : 'Copy InDesign Tab Table'}
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-extrabold px-3 py-2 rounded-lg cursor-pointer transition"
            >
              {renderLucideIcon(Download, 'w-3.5 h-3.5')}
              Export CSV
            </button>
          </div>
        </div>

        {/* FILTER & SORT TOOLBAR */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
              <button
                type="button"
                onClick={() => setScopeMode('season')}
                className={`px-3 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                  scopeMode === 'season'
                    ? 'bg-emerald-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                {selectedSeason} Season
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('career')}
                className={`px-3 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                  scopeMode === 'career'
                    ? 'bg-emerald-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Career Totals
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
              {['ALL', 'FALL', 'SPRING'].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setTermFilter?.(term)}
                  className={`px-2.5 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                    termFilter === term
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase text-slate-500">Min Rds:</span>
              <select
                value={minRoundsFilter}
                onChange={(e) => setMinRoundsFilter(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <option value={0}>All Roster (0+)</option>
                <option value={1}>1+ Rounds</option>
                <option value={4}>4+ Rounds</option>
                <option value={8}>8+ Rounds</option>
                <option value={12}>12+ Rounds</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase text-slate-500">Sort By:</span>
              <select
                value={sortField}
                onChange={(e) => {
                  const nextField = e.target.value;
                  const descDefaults = new Set(['rounds', 'parOrBetter', 'wins', 'eagles', 'birdies']);
                  setSortField(nextField);
                  setSortDir(descDefaults.has(nextField) ? 'desc' : 'asc');
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <option value="avg">Scoring Average</option>
                <option value="vsParAvg">vs. Par Avg</option>
                <option value="rounds">Rounds Played</option>
                <option value="events">Events Played</option>
                <option value="low">Low 18-Hole Round</option>
                <option value="low36">Low 36-Hole Total</option>
                <option value="low54">Low 54-Hole Total</option>
                <option value="low72">Low 72-Hole Total</option>
                <option value="parOrBetter">Par or Better Rounds</option>
                <option value="wins">Wins / Top-5s</option>
                <option value="par3Avg">Par-3 Average</option>
                <option value="par4Avg">Par-4 Average</option>
                <option value="par5Avg">Par-5 Average</option>
                <option value="eagles">Eagles</option>
                <option value="birdies">Birdies</option>
                <option value="name">Golfer Last Name</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* TEAM SCORING SUMMARY STRIP */}
      {teamCompiler.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teamCompiler.map((sq) => {
            const teamAvg = sq.rounds > 0 ? (sq.strokes / sq.rounds).toFixed(2) : '—';
            const teamVsParAvg =
              sq.rounds > 0 ? ((sq.strokes - sq.par) / sq.rounds).toFixed(2) : null;
            return (
              <div
                key={sq.squad}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span
                    className={`text-xs font-black uppercase px-2.5 py-0.5 rounded ${
                      sq.squad === 'A'
                        ? 'bg-emerald-900 text-white'
                        : sq.squad === 'B'
                        ? 'bg-amber-300 text-emerald-950'
                        : 'bg-cyan-700 text-white'
                    }`}
                  >
                    Gettysburg [{sq.squad}] Team Summary
                  </span>
                  <span className="text-xs font-bold text-slate-500">{sq.rounds} Team Rds</span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center pt-1">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Team Avg</div>
                    <div className="text-base font-black text-emerald-950">{teamAvg}</div>
                    {teamVsParAvg !== null && (
                      <div className="text-[10px] font-semibold text-slate-500">
                        ({Number(teamVsParAvg) >= 0 ? `+${teamVsParAvg}` : teamVsParAvg})
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Low Team 18</div>
                    <div className="text-base font-black text-slate-900">{sq.low18 ?? '—'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Wins</div>
                    <div className="text-base font-black text-amber-700">{sq.wins}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Top-3s</div>
                    <div className="text-base font-black text-slate-900">{sq.top3}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* INDIVIDUAL STATISTICS TABLE WITH SUB-TABS & EXPANDABLE TOURNAMENT LOGS */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              Individual Player Statistics ({playerStats.length} Golfers)
            </h3>
            <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
              <button
                type="button"
                onClick={() => setStatsSubTab('overview')}
                className={`px-3 py-1 text-[11px] font-extrabold cursor-pointer transition ${
                  statsSubTab === 'overview'
                    ? 'bg-emerald-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Scoring Overview
              </button>
              <button
                type="button"
                onClick={() => setStatsSubTab('holeScoring')}
                className={`px-3 py-1 text-[11px] font-extrabold cursor-pointer transition ${
                  statsSubTab === 'holeScoring'
                    ? 'bg-emerald-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Par 3/4/5 &amp; Birdies
              </button>
            </div>
          </div>
          <span className="text-[11px] text-slate-500">
            Click any golfer row to inspect tournament-by-tournament scores
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs text-left">
            {statsSubTab === 'overview' ? (
              <thead className="bg-slate-50 text-slate-600 uppercase border-b select-none">
                <tr>
                  <th
                    onClick={() => handleSortColumn('name', 'asc')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Student-Athlete{renderSortIndicator('name')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('classYear', 'desc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    {scopeMode === 'season' ? 'Cl.' : 'Yrs'}{renderSortIndicator('classYear')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('events', 'desc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Ev.{renderSortIndicator('events')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('rounds', 'desc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Rds.{renderSortIndicator('rounds')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('strokes', 'asc')}
                    className="py-2.5 px-2.5 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Strokes{renderSortIndicator('strokes')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('avg', 'asc')}
                    className="py-2.5 px-2.5 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Avg.{renderSortIndicator('avg')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('vsParAvg', 'asc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    vs Par{renderSortIndicator('vsParAvg')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('low', 'asc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Low 18{renderSortIndicator('low')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('low36', 'asc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Low 36{renderSortIndicator('low36')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('low54', 'asc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Low 54{renderSortIndicator('low54')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('low72', 'asc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Low 72{renderSortIndicator('low72')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('parOrBetter', 'desc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                    title="Par or Better Rounds"
                  >
                    Par or Better{renderSortIndicator('parOrBetter')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('wins', 'desc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    W / T5 / T10{renderSortIndicator('wins')}
                  </th>
                </tr>
              </thead>
            ) : (
              <thead className="bg-slate-50 text-slate-600 uppercase border-b select-none">
                <tr>
                  <th
                    onClick={() => handleSortColumn('name', 'asc')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Student-Athlete{renderSortIndicator('name')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('classYear', 'desc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    {scopeMode === 'season' ? 'Cl.' : 'Yrs'}{renderSortIndicator('classYear')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('rounds', 'desc')}
                    className="py-2.5 px-2 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Rds.{renderSortIndicator('rounds')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('par3Avg', 'asc')}
                    className="py-2.5 px-3 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Par-3 Avg.{renderSortIndicator('par3Avg')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('par4Avg', 'asc')}
                    className="py-2.5 px-3 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Par-4 Avg.{renderSortIndicator('par4Avg')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('par5Avg', 'asc')}
                    className="py-2.5 px-3 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Par-5 Avg.{renderSortIndicator('par5Avg')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('eagles', 'desc')}
                    className="py-2.5 px-3 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Eagles{renderSortIndicator('eagles')}
                  </th>
                  <th
                    onClick={() => handleSortColumn('birdies', 'desc')}
                    className="py-2.5 px-3 text-center cursor-pointer hover:bg-slate-100 hover:text-emerald-900 transition whitespace-nowrap"
                  >
                    Birdies{renderSortIndicator('birdies')}
                  </th>
                </tr>
              </thead>
            )}
            <tbody className="divide-y">
              {playerStats.length === 0 ? (
                <tr>
                  <td
                    colSpan={statsSubTab === 'overview' ? 13 : 8}
                    className="py-6 text-center text-slate-500"
                  >
                    No golfer rounds match the active filters yet.
                  </td>
                </tr>
              ) : (
                playerStats.map((s) => {
                  const isExpanded = expandedGolferId === s.player.id;
                  return (
                    <React.Fragment key={s.player.id}>
                      {statsSubTab === 'overview' ? (
                        <tr
                          onClick={() =>
                            setExpandedGolferId(isExpanded ? '' : s.player.id)
                          }
                          className={`cursor-pointer transition ${
                            isExpanded ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                            <span className="inline-block w-4 text-emerald-800 font-black">
                              {s.eventLogs.length > 0 ? (isExpanded ? '▾' : '▸') : ''}
                            </span>
                            {s.player.name}
                          </td>
                          <td className="py-2.5 px-2 text-center text-slate-600 whitespace-nowrap">
                            {scopeMode === 'season'
                              ? s.player.displayClassYear || s.player.classYear || '—'
                              : (s.player.seasons || []).length > 0
                              ? `${(s.player.seasons || []).length}Y`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center text-slate-700">{s.events}</td>
                          <td className="py-2.5 px-2 text-center font-semibold">{s.rounds}</td>
                          <td className="py-2.5 px-2.5 text-center text-slate-700">
                            {s.rounds > 0 ? s.strokes : '—'}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-black text-emerald-900">
                            {s.avg !== null ? s.avg.toFixed(2) : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-slate-600">
                            {s.vsParAvg !== null
                              ? s.vsParAvg >= 0
                                ? `+${s.vsParAvg.toFixed(2)}`
                                : s.vsParAvg.toFixed(2)
                              : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-extrabold text-slate-900">
                            {s.low18 ?? '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-slate-700">
                            {s.low36 ?? '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-slate-700">
                            {s.low54 ?? '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-slate-700">
                            {s.low72 ?? '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-emerald-800">
                            {s.parOrBetter}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-slate-700 whitespace-nowrap">
                            {s.wins} / {s.top5} / {s.top10}
                          </td>
                        </tr>
                      ) : (
                        <tr
                          onClick={() =>
                            setExpandedGolferId(isExpanded ? '' : s.player.id)
                          }
                          className={`cursor-pointer transition ${
                            isExpanded ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                            <span className="inline-block w-4 text-emerald-800 font-black">
                              {s.eventLogs.length > 0 ? (isExpanded ? '▾' : '▸') : ''}
                            </span>
                            {s.player.name}
                          </td>
                          <td className="py-2.5 px-2 text-center text-slate-600 whitespace-nowrap">
                            {scopeMode === 'season'
                              ? s.player.displayClassYear || s.player.classYear || '—'
                              : (s.player.seasons || []).length > 0
                              ? `${(s.player.seasons || []).length}Y`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold">{s.rounds}</td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                            {s.par3Avg !== null ? s.par3Avg.toFixed(2) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                            {s.par4Avg !== null ? s.par4Avg.toFixed(2) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-emerald-900">
                            {s.par5Avg !== null ? s.par5Avg.toFixed(2) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-extrabold text-amber-800">
                            {s.eagles}
                          </td>
                          <td className="py-2.5 px-3 text-center font-extrabold text-red-600">
                            {s.birdies}
                          </td>
                        </tr>
                      )}

                      {isExpanded && s.eventLogs.length > 0 && (
                        <tr className="bg-slate-50">
                          <td colSpan={statsSubTab === 'overview' ? 13 : 8} className="p-3.5">
                            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-950">
                                {s.player.name} — Tournament Log ({s.eventLogs.length} Events)
                              </div>
                              <div className="overflow-x-auto">
                                <table className="w-full text-xs border-collapse">
                                  <thead>
                                    <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                                      <th className="py-1.5 px-2 text-left">Date</th>
                                      <th className="py-1.5 px-2 text-left">Tournament</th>
                                      <th className="py-1.5 px-2 text-center">Squad</th>
                                      <th className="py-1.5 px-2 text-center">Rounds</th>
                                      <th className="py-1.5 px-2 text-center">Total</th>
                                      <th className="py-1.5 px-2 text-center">vs Par</th>
                                      <th className="py-1.5 px-2 text-center">Finish</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {s.eventLogs.map((ev) => (
                                      <tr key={ev.tournamentId}>
                                        <td className="py-1.5 px-2 text-slate-500 whitespace-nowrap">
                                          {formatTournamentDateRange(
                                            ev.tournament?.startDate,
                                            ev.tournament?.endDate
                                          )}
                                        </td>
                                        <td className="py-1.5 px-2 font-bold text-slate-900">
                                          {ev.tournament?.name || ev.tournamentId}
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-bold">
                                          {ev.squad === 'IND' ? 'Ind.' : `Team ${ev.squad}`}
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-semibold">
                                          {ev.rounds.map((r, idx) => (
                                            <span key={r.id}>
                                              {idx > 0 ? '-' : ''}
                                              <span
                                                className={
                                                  r.strokes < r.par
                                                    ? 'text-red-600 font-extrabold'
                                                    : ''
                                                }
                                              >
                                                {r.strokes}
                                              </span>
                                            </span>
                                          ))}
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-black text-slate-900">
                                          {ev.totalStrokes}
                                        </td>
                                        <td
                                          className={`py-1.5 px-2 text-center font-bold ${
                                            ev.toPar < 0 ? 'text-red-600' : 'text-slate-600'
                                          }`}
                                        >
                                          {formatToPar(ev.toPar)}
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-bold text-emerald-900">
                                          {ev.finishPos || '—'}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 9. PILLAR 5: RECORD BOOK, MULTI-FORMAT / PAR-SPECIFIC & HISTORICAL LOOKUP
// ============================================================================
function RecordBookSection({
  gender,
  genderRoster,
  tournaments,
  courses = [],
  allGenderRounds,
  focusAthlete
}) {
  const [recordTab, setRecordTab] = useState('lowRounds'); // 'lowRounds' | 'milestones' | 'tournaments' | 'series' | 'courses' | 'wins' | 'aces' | 'athlete'
  const [milestoneScope, setMilestoneScope] = useState('career'); // 'career' | 'season'
  const [formatFilter, setFormatFilter] = useState('any18'); // 'any18' | '18' | '36' | '54' | '72'
  const [parFilter, setParFilter] = useState('ALL'); // 'ALL' | '70' | '71' | '72'
  const [classScope, setClassScope] = useState('ALL'); // 'ALL' | 'FR'
  const [selectedAthleteId, setSelectedAthleteId] = useState(genderRoster[0]?.id || '');
  const [athleteLookupQuery, setAthleteLookupQuery] = useState('');
  const [expandedSeriesId, setExpandedSeriesId] = useState('');
  const [expandedCourseStatId, setExpandedCourseStatId] = useState('');

  useEffect(() => {
    if (focusAthlete?.athleteId) {
      setSelectedAthleteId(focusAthlete.athleteId);
      setAthleteLookupQuery('');
      setRecordTab('athlete');
    }
  }, [focusAthlete]);

  useEffect(() => {
    if (genderRoster.length > 0 && !genderRoster.some((p) => p.id === selectedAthleteId)) {
      setSelectedAthleteId(genderRoster[0].id);
    }
  }, [genderRoster, selectedAthleteId]);

  const playerMap = useMemo(
    () => Object.fromEntries(genderRoster.map((p) => [p.id, p])),
    [genderRoster]
  );

  const genderComps = useMemo(
    () =>
      tournaments
        .filter((t) => t.gender === gender)
        .sort((a, b) => compareEventsChronological(b, a)),
    [tournaments, gender]
  );

  const compMap = useMemo(
    () => Object.fromEntries(genderComps.map((t) => [t.id, t])),
    [genderComps]
  );

  const courseMap = useMemo(
    () => Object.fromEntries((courses || []).map((c) => [c.id, c])),
    [courses]
  );

  const dedupedAllRounds = useMemo(() => {
    const map = {};
    allGenderRounds.forEach((r) => {
      if (r.status !== 'OK' || typeof r.strokes !== 'number') return;
      const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
      const key = `${r.tournamentId}__R${Number(r.roundNum) || 1}__${r.playerId}__${sq}`;
      const prev = map[key];
      const rHoles = Array.isArray(r.holes) && r.holes.length === 18;
      const pHoles = Array.isArray(prev?.holes) && prev.holes.length === 18;
      if (!prev || (rHoles && !pHoles)) {
        map[key] = r;
      }
    });
    return Object.values(map);
  }, [allGenderRounds]);

  const isFreshmanRound = (r) => {
    const plr = playerMap[r.playerId];
    if (!plr) return false;
    const seasonClass = plr.seasonMeta?.[r.season]?.classYear || plr.classYear || '';
    return /^fr/i.test(String(seasonClass).trim());
  };

  const tournamentEntries = useMemo(() => {
    const groups = {};
    dedupedAllRounds.forEach((r) => {
      const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
      const key = `${r.tournamentId}__${r.playerId}__${sq}`;
      if (!groups[key]) {
        groups[key] = {
          key,
          tournamentId: r.tournamentId,
          tournament: compMap[r.tournamentId] || null,
          playerId: r.playerId,
          player: playerMap[r.playerId] || null,
          season: r.season,
          squad: sq,
          finishPos: '',
          rounds: []
        };
      }
      if (r.finishPos && !groups[key].finishPos) {
        groups[key].finishPos = r.finishPos;
      }
      groups[key].rounds.push(r);
    });

    return Object.values(groups).map((entry) => {
      const sortedRounds = [...entry.rounds].sort(
        (a, b) => (Number(a.roundNum) || 1) - (Number(b.roundNum) || 1)
      );
      const totalStrokes = sortedRounds.reduce((s, r) => s + r.strokes, 0);
      const totalPar = sortedRounds.reduce((s, r) => s + r.par, 0);
      const isFreshman = sortedRounds.some((r) => isFreshmanRound(r));
      return {
        ...entry,
        rounds: sortedRounds,
        totalStrokes,
        totalPar,
        toPar: totalStrokes - totalPar,
        isFreshman
      };
    });
  }, [dedupedAllRounds, compMap, playerMap]);

  const lowFormatRecords = useMemo(() => {
    if (formatFilter === 'any18') {
      return dedupedAllRounds
        .filter((r) => (classScope === 'FR' ? isFreshmanRound(r) : true))
        .filter((r) => (parFilter === 'ALL' ? true : Number(r.par) === Number(parFilter)))
        .map((r) => {
          const plr = playerMap[r.playerId];
          const trn = compMap[r.tournamentId];
          const eventRoundsCount =
            Number(trn?.totalRounds) ||
            dedupedAllRounds.filter(
              (x) =>
                x.tournamentId === r.tournamentId &&
                x.playerId === r.playerId &&
                (x.squad || (x.role === 'ind' ? 'IND' : 'A')) ===
                  (r.squad || (r.role === 'ind' ? 'IND' : 'A'))
            ).length ||
            1;
          return {
            id: r.id,
            playerId: r.playerId,
            playerName: plr?.name || r.playerId,
            classYear: plr?.seasonMeta?.[r.season]?.classYear || plr?.classYear || '—',
            season: r.season,
            tournamentName: trn?.name || r.tournamentId,
            eventFormatTag: `${eventRoundsCount * 18}-Hole Event`,
            date: r.roundDate || trn?.startDate || '',
            roundLabel: `Rd ${r.roundNum}${eventRoundsCount > 1 ? ` of ${eventRoundsCount}` : ''}`,
            par: r.par,
            strokes: r.strokes,
            toPar: r.strokes - r.par
          };
        })
        .sort((a, b) => a.strokes - b.strokes || a.toPar - b.toPar)
        .slice(0, 25);
    }

    const reqRounds =
      formatFilter === '18' ? 1 : formatFilter === '36' ? 2 : formatFilter === '54' ? 3 : 4;
    return tournamentEntries
      .filter((ev) =>
        formatFilter === '18' ? ev.rounds.length === 1 : ev.rounds.length >= reqRounds
      )
      .filter((ev) => (classScope === 'FR' ? ev.isFreshman : true))
      .map((ev) => {
        const slice = ev.rounds.slice(0, reqRounds);
        const strokes = slice.reduce((s, r) => s + r.strokes, 0);
        const par = slice.reduce((s, r) => s + r.par, 0);
        const avgPerRoundPar = Math.round(par / reqRounds);
        return {
          id: ev.key,
          playerId: ev.playerId,
          playerName: ev.player?.name || ev.playerId,
          classYear:
            ev.player?.seasonMeta?.[ev.season]?.classYear || ev.player?.classYear || '—',
          season: ev.season,
          tournamentName: ev.tournament?.name || ev.tournamentId,
          date: ev.tournament?.startDate || '',
          roundLabel:
            reqRounds === 1
              ? `Rd ${slice[0]?.roundNum || 1} (1R Event)`
              : slice.map((r) => r.strokes).join('-'),
          par,
          avgPar: avgPerRoundPar,
          strokes,
          toPar: strokes - par
        };
      })
      .filter((item) => (parFilter === 'ALL' ? true : item.avgPar === Number(parFilter)))
      .sort((a, b) => a.strokes - b.strokes || a.toPar - b.toPar)
      .slice(0, 25);
  }, [formatFilter, parFilter, classScope, dedupedAllRounds, tournamentEntries, playerMap, compMap]);

  const rankedLowFormatRecords = useMemo(() => {
    const isTie = (a, b) =>
      parFilter === 'ALL'
        ? a.strokes === b.strokes && a.toPar === b.toPar
        : a.strokes === b.strokes;

    let currentRank = 1;
    return lowFormatRecords.map((rec, idx) => {
      if (idx > 0 && !isTie(rec, lowFormatRecords[idx - 1])) {
        currentRank = idx + 1;
      }
      const prevSame = idx > 0 && isTie(rec, lowFormatRecords[idx - 1]);
      const nextSame =
        idx < lowFormatRecords.length - 1 && isTie(rec, lowFormatRecords[idx + 1]);
      const rankDisplay = prevSame || nextSame ? `T-#${currentRank}` : `#${currentRank}`;
      return { ...rec, rankDisplay };
    });
  }, [lowFormatRecords, parFilter]);

  const allTimeTournamentLedger = useMemo(() => {
    return genderComps.map((t) => {
      const tRounds = dedupedAllRounds.filter((r) => r.tournamentId === t.id);
      const bySquadRound = {};
      tRounds.forEach((r) => {
        const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
        if (sq !== 'A' && sq !== 'B' && sq !== 'C') return;
        const k = `${sq}__R${Number(r.roundNum) || 1}`;
        if (!bySquadRound[k]) bySquadRound[k] = { squad: sq, list: [] };
        bySquadRound[k].list.push(r);
      });

      const squadTotals = { A: null, B: null, C: null };
      ['A', 'B', 'C'].forEach((sq) => {
        const sqBuckets = Object.values(bySquadRound).filter((b) => b.squad === sq);
        if (sqBuckets.length === 0) return;
        let strokes = 0;
        let par = 0;
        sqBuckets.forEach((b) => {
          const counted = b.list.filter((r) => r.counted);
          const active =
            counted.length > 0
              ? counted
              : [...b.list].sort((a, b2) => a.strokes - b2.strokes).slice(0, 4);
          strokes += active.reduce((s, r) => s + r.strokes, 0);
          par += active.reduce((s, r) => s + r.par, 0);
        });
        squadTotals[sq] = { strokes, toPar: strokes - par };
      });

      const lowIndEntry = tournamentEntries
        .filter((e) => e.tournamentId === t.id)
        .sort((a, b) => a.totalStrokes - b.totalStrokes)[0];

      return {
        tournament: t,
        squadTotals,
        lowIndEntry
      };
    });
  }, [genderComps, dedupedAllRounds, tournamentEntries]);

  const seriesSummaries = useMemo(() => {
    const map = {};
    allTimeTournamentLedger.forEach(({ tournament: t, squadTotals, lowIndEntry }) => {
      const sKey = t.canonicalEventId || slugifyId('ser', t.name);
      const sTitle = t.canonicalEventTitle || canonicalizeEventTitle(t.name);
      if (!map[sKey]) {
        map[sKey] = {
          id: sKey,
          title: sTitle,
          appearances: 0,
          seasons: new Set(),
          bestTeamPlace: null,
          bestTeamPlaceNum: 999,
          lowTeamScore: null,
          lowIndividual: null,
          editions: []
        };
      }
      const bucket = map[sKey];
      bucket.appearances += 1;
      if (t.season) bucket.seasons.add(t.season);
      bucket.editions.push({
        tournament: t,
        squadA: squadTotals.A,
        lowInd: lowIndEntry
      });

      const placeMatch = String(t.teamPlace || '').match(/(\d+)/);
      if (placeMatch) {
        const num = Number(placeMatch[1]);
        if (num < bucket.bestTeamPlaceNum) {
          bucket.bestTeamPlaceNum = num;
          bucket.bestTeamPlace = `${formatOrdinalPlace(t.teamPlace)}${
            t.totalTeams ? `/${t.totalTeams}` : ''
          } (${t.season})`;
        }
      }

      if (squadTotals.A) {
        if (
          !bucket.lowTeamScore ||
          squadTotals.A.strokes < bucket.lowTeamScore.strokes
        ) {
          bucket.lowTeamScore = {
            strokes: squadTotals.A.strokes,
            toPar: squadTotals.A.toPar,
            season: t.season
          };
        }
      }

      if (lowIndEntry) {
        if (
          !bucket.lowIndividual ||
          lowIndEntry.totalStrokes < bucket.lowIndividual.strokes
        ) {
          bucket.lowIndividual = {
            playerName: lowIndEntry.player?.name || lowIndEntry.playerId,
            strokes: lowIndEntry.totalStrokes,
            toPar: lowIndEntry.toPar,
            season: t.season
          };
        }
      }
    });

    return Object.values(map).sort((a, b) => b.appearances - a.appearances || a.title.localeCompare(b.title));
  }, [allTimeTournamentLedger]);

  const courseHistoryStats = useMemo(() => {
    const map = {};

    const ensureBucket = (courseObj, fallbackName = '') => {
      const cName = String(courseObj?.name || fallbackName || '').trim();
      if (!cName) return null;
      const key = courseObj?.id || slugifyId('crs_hist', normalizeCourseKey(cName));
      if (!map[key]) {
        map[key] = {
          id: key,
          name: cName,
          city: courseObj?.city || '',
          par: gender === 'M' ? courseObj?.menPar || null : courseObj?.womenPar || null,
          yardage:
            gender === 'M' ? courseObj?.menYardage || null : courseObj?.womenYardage || null,
          tournaments: new Set(),
          rounds: [],
          teamRoundBuckets: {}
        };
      }
      return map[key];
    };

    dedupedAllRounds.forEach((r) => {
      const trn = compMap[r.tournamentId];
      const roundSpecificCourseId =
        r.courseId || trn?.roundCourses?.[Number(r.roundNum) || 1] || trn?.courseId || '';
      const courseObj =
        courseMap[roundSpecificCourseId] ||
        (r.courseName ? findMatchingCourse(courses, r.courseName) : null) ||
        (trn?.venue ? findMatchingCourse(courses, trn.venue.split('/')[0].trim()) : null);
      const bucket = ensureBucket(courseObj, r.courseName || trn?.venue || '');
      if (!bucket) return;

      if (!bucket.par && r.par) bucket.par = r.par;
      if (r.tournamentId) bucket.tournaments.add(r.tournamentId);
      bucket.rounds.push(r);

      const sq = r.squad || (r.role === 'ind' ? 'IND' : 'A');
      if (sq === 'A' || sq === 'B' || sq === 'C') {
        const tk = `${sq}__${r.tournamentId}__R${Number(r.roundNum) || 1}`;
        if (!bucket.teamRoundBuckets[tk]) bucket.teamRoundBuckets[tk] = [];
        bucket.teamRoundBuckets[tk].push(r);
      }
    });

    return Object.values(map)
      .map((b) => {
        const rdsCount = b.rounds.length;
        const totalStrokes = b.rounds.reduce((s, r) => s + r.strokes, 0);
        const avg = rdsCount > 0 ? totalStrokes / rdsCount : null;
        const parOrBetter = b.rounds.filter((r) => r.strokes <= r.par).length;

        const sortedInd = [...b.rounds].sort(
          (a, b2) => a.strokes - b2.strokes || a.strokes - a.par - (b2.strokes - b2.par)
        );
        const lowIndRound = sortedInd[0] || null;
        const lowIndPlayer = lowIndRound ? playerMap[lowIndRound.playerId] : null;
        const lowIndTrn = lowIndRound ? compMap[lowIndRound.tournamentId] : null;

        let lowTeam18 = null;
        Object.values(b.teamRoundBuckets).forEach((list) => {
          const counted = list.filter((r) => r.counted);
          const active =
            counted.length > 0
              ? counted
              : [...list].sort((x, y) => x.strokes - y.strokes).slice(0, 4);
          if (active.length === 0) return;
          const teamSum = active.reduce((s, r) => s + r.strokes, 0);
          const teamPar = active.reduce((s, r) => s + r.par, 0);
          const sampleTrn = compMap[active[0].tournamentId];
          if (!lowTeam18 || teamSum < lowTeam18.strokes) {
            lowTeam18 = {
              strokes: teamSum,
              toPar: teamSum - teamPar,
              season: active[0].season,
              tournamentName: sampleTrn?.name || ''
            };
          }
        });

        return {
          ...b,
          eventsCount: b.tournaments.size,
          roundsCount: rdsCount,
          avg,
          parOrBetter,
          lowInd: lowIndRound
            ? {
                strokes: lowIndRound.strokes,
                toPar: lowIndRound.strokes - lowIndRound.par,
                playerId: lowIndRound.playerId,
                playerName: lowIndPlayer?.name || lowIndRound.playerId,
                season: lowIndRound.season,
                tournamentName: lowIndTrn?.name || ''
              }
            : null,
          lowTeam18,
          topRounds: sortedInd.slice(0, 10)
        };
      })
      .sort((a, b) => b.roundsCount - a.roundsCount || a.name.localeCompare(b.name));
  }, [dedupedAllRounds, compMap, courseMap, courses, gender, playerMap]);

  const winsLedger = useMemo(() => {
    const isFirstPlace = (raw) => {
      const m = String(raw || '').trim().match(/^(?:T-?)?(\d+)(?:st)?$/i);
      return m ? Number(m[1]) === 1 : false;
    };

    const teamWins = [];
    genderComps.forEach((t) => {
      if (isFirstPlace(t.teamPlace)) {
        teamWins.push({
          id: `${t.id}_A`,
          type: 'Team [A]',
          winner: 'Gettysburg [A]',
          tournament: t.name,
          season: t.season,
          date: t.startDate,
          field: t.totalTeams ? `${t.totalTeams} Teams` : '—'
        });
      }
      if (isFirstPlace(t.bTeamPlace)) {
        teamWins.push({
          id: `${t.id}_B`,
          type: 'Team [B]',
          winner: 'Gettysburg [B]',
          tournament: t.name,
          season: t.season,
          date: t.startDate || '',
          field: t.totalTeams ? `${t.totalTeams} Teams` : '—'
        });
      }
    });

    teamWins.sort(
      (a, b) =>
        String(b.date || '').localeCompare(String(a.date || '')) ||
        String(b.season || '').localeCompare(String(a.season || '')) ||
        a.tournament.localeCompare(b.tournament)
    );

    const medallistWins = tournamentEntries
      .filter((e) => isFirstPlace(e.finishPos))
      .map((e) => ({
        id: e.key,
        type: 'Medallist',
        winner: e.player?.name || e.playerId,
        playerId: e.playerId,
        tournament: e.tournament?.name || e.tournamentId,
        season: e.season,
        date: e.tournament?.startDate || '',
        score: `${e.totalStrokes} (${formatToPar(e.toPar)})`
      }))
      .sort(
        (a, b) =>
          String(b.date || '').localeCompare(String(a.date || '')) ||
          String(b.season || '').localeCompare(String(a.season || '')) ||
          a.winner.localeCompare(b.winner)
      );

    return { teamWins, medallistWins };
  }, [genderComps, tournamentEntries]);

  const milestoneLeaderboards = useMemo(() => {
    const parseFinishRank = (raw) => {
      const m = String(raw || '').trim().match(/^(?:T-?)?(\d+)/i);
      return m ? Number(m[1]) : null;
    };

    const buckets = {};
    const ensureBucket = (playerId, season = '') => {
      const plr = playerMap[playerId];
      const key = milestoneScope === 'career' ? playerId : `${playerId}__${season}`;
      if (!buckets[key]) {
        buckets[key] = {
          key,
          playerId,
          playerName: plr?.name || playerId,
          season: milestoneScope === 'career' ? '' : season,
          seasonsSet: new Set(),
          classYear:
            milestoneScope === 'season'
              ? plr?.seasonMeta?.[season]?.classYear || plr?.classYear || '—'
              : plr?.classYear || '—',
          wins: 0,
          top5: 0,
          top10: 0,
          parOrBetter: 0,
          underPar: 0,
          rounds: 0,
          events: 0
        };
      }
      if (season) buckets[key].seasonsSet.add(season);
      return buckets[key];
    };

    dedupedAllRounds.forEach((r) => {
      const b = ensureBucket(r.playerId, r.season || '');
      b.rounds += 1;
      if (r.strokes <= r.par) b.parOrBetter += 1;
      if (r.strokes < r.par) b.underPar += 1;
    });

    tournamentEntries.forEach((ev) => {
      const b = ensureBucket(ev.playerId, ev.season || '');
      b.events += 1;
      const rk = parseFinishRank(ev.finishPos);
      if (rk === 1) b.wins += 1;
      if (rk !== null && rk <= 5) b.top5 += 1;
      if (rk !== null && rk <= 10) b.top10 += 1;
    });

    const allRows = Object.values(buckets).map((b) => ({
      ...b,
      seasonsLabel:
        milestoneScope === 'career'
          ? Array.from(b.seasonsSet).sort().join(', ') || '—'
          : b.season || '—'
    }));

    const buildRankedBoard = (metricKey) => {
      const filtered = allRows
        .filter((r) => r[metricKey] > 0)
        .sort(
          (a, b) =>
            b[metricKey] - a[metricKey] ||
            a.rounds - b.rounds ||
            a.playerName.localeCompare(b.playerName)
        )
        .slice(0, 15);

      let rank = 1;
      return filtered.map((item, idx) => {
        if (idx > 0 && item[metricKey] !== filtered[idx - 1][metricKey]) {
          rank = idx + 1;
        }
        const prevSame = idx > 0 && item[metricKey] === filtered[idx - 1][metricKey];
        const nextSame =
          idx < filtered.length - 1 && item[metricKey] === filtered[idx + 1][metricKey];
        return {
          ...item,
          value: item[metricKey],
          rankDisplay: prevSame || nextSame ? `T-#${rank}` : `#${rank}`
        };
      });
    };

    return {
      wins: buildRankedBoard('wins'),
      top5: buildRankedBoard('top5'),
      top10: buildRankedBoard('top10'),
      parOrBetter: buildRankedBoard('parOrBetter'),
      underPar: buildRankedBoard('underPar')
    };
  }, [milestoneScope, dedupedAllRounds, tournamentEntries, playerMap]);

  const holesInOne = useMemo(() => {
    const aces = [];
    dedupedAllRounds.forEach((r) => {
      if (!Array.isArray(r.holes)) return;
      r.holes.forEach((h) => {
        if (Number(h.score) === 1) {
          const plr = playerMap[r.playerId];
          const trn = compMap[r.tournamentId];
          aces.push({
            id: `${r.id}_h${h.hole}`,
            playerId: r.playerId,
            playerName: plr?.name || r.playerId,
            tournamentName: trn?.name || r.tournamentId,
            season: r.season,
            date: r.roundDate || trn?.startDate || '',
            roundNum: r.roundNum,
            hole: h.hole,
            yards: h.yards || 0
          });
        }
      });
    });
    return aces.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [dedupedAllRounds, playerMap, compMap]);

  const athleteProfile = useMemo(() => {
    const plr = playerMap[selectedAthleteId] || genderRoster[0] || null;
    if (!plr) return null;

    const pRounds = dedupedAllRounds
      .filter((r) => r.playerId === plr.id)
      .sort(
        (a, b) =>
          String(a.roundDate || '').localeCompare(String(b.roundDate || '')) ||
          (Number(a.roundNum) || 1) - (Number(b.roundNum) || 1)
      );

    const pEvents = tournamentEntries
      .filter((e) => e.playerId === plr.id)
      .sort((a, b) => compareEventsChronological(b.tournament || {}, a.tournament || {}));

    const bySeason = {};
    pRounds.forEach((r) => {
      const s = r.season || 'Unknown';
      if (!bySeason[s]) {
        bySeason[s] = {
          season: s,
          classYear: plr.seasonMeta?.[s]?.classYear || plr.classYear || '—',
          rounds: 0,
          strokes: 0,
          par: 0,
          low18: 999,
          parOrBetter: 0
        };
      }
      const b = bySeason[s];
      b.rounds += 1;
      b.strokes += r.strokes;
      b.par += r.par;
      if (r.strokes < b.low18) b.low18 = r.strokes;
      if (r.strokes <= r.par) b.parOrBetter += 1;
    });

    const totalStrokes = pRounds.reduce((s, r) => s + r.strokes, 0);
    const totalPar = pRounds.reduce((s, r) => s + r.par, 0);
    const low18 = pRounds.length > 0 ? Math.min(...pRounds.map((r) => r.strokes)) : null;
    const parOrBetter = pRounds.filter((r) => r.strokes <= r.par).length;

    return {
      player: plr,
      totalEvents: pEvents.length,
      totalRounds: pRounds.length,
      totalStrokes,
      careerAvg: pRounds.length > 0 ? (totalStrokes / pRounds.length).toFixed(2) : '—',
      careerVsPar:
        pRounds.length > 0
          ? ((totalStrokes - totalPar) / pRounds.length).toFixed(2)
          : null,
      low18,
      parOrBetter,
      seasonBreakdown: Object.values(bySeason).sort((a, b) =>
        b.season.localeCompare(a.season)
      ),
      eventHistory: pEvents
    };
  }, [selectedAthleteId, playerMap, genderRoster, dedupedAllRounds, tournamentEntries]);

  const jumpToAthleteHistory = (pid) => {
    if (!pid) return;
    setSelectedAthleteId(pid);
    setRecordTab('athlete');
  };

  return (
    <div className="space-y-6">
      {/* HEADER & RECORD BOOK SUB-NAVIGATION */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 mt-1">
              {gender === 'M' ? "Men's Golf" : "Women's Golf"} All-Time Record Book &amp; Historical Search
            </h2>
            <p className="text-xs text-slate-500">
              Explore 18/36/54/72-hole records, Par 70/71/72 splits, Freshman records, tournament series history, wins, and verified Holes-in-One.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
          {[
            { id: 'lowRounds', label: 'Low Scores (18/36/54/72)', icon: TrendingDown },
            { id: 'milestones', label: 'Career & Season Milestones', icon: Award },
            { id: 'tournaments', label: `All-Time Results (${allTimeTournamentLedger.length})`, icon: Calendar },
            { id: 'series', label: `Tournament Series (${seriesSummaries.length})`, icon: Layers },
            { id: 'courses', label: `Course Records (${courseHistoryStats.length})`, icon: MapPin },
            {
              id: 'wins',
              label: `Wins (${winsLedger.teamWins.length}T / ${winsLedger.medallistWins.length}I)`,
              icon: Trophy
            },
            { id: 'aces', label: `Holes-in-One (${holesInOne.length})`, icon: Award },
            { id: 'athlete', label: 'Golfer Historical Lookup', icon: Search }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRecordTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                recordTab === tab.id
                  ? 'bg-emerald-900 text-white border-emerald-900 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {renderLucideIcon(tab.icon, 'w-3.5 h-3.5')}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: LOW ROUNDS & MULTI-ROUND FORMATS + PAR 70/71/72 + FRESHMAN */}
      {recordTab === 'lowRounds' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase text-slate-500">Category:</span>
              <div className="inline-flex flex-wrap rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
                {[
                  { id: 'any18', label: 'Low 18-Hole Round (Any Event)' },
                  { id: '18', label: '18-Hole Tournament (1R)' },
                  { id: '36', label: '36-Hole Tournament (2R)' },
                  { id: '54', label: '54-Hole Tournament (3R)' },
                  { id: '72', label: '72-Hole Tournament (4R)' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormatFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                      formatFilter === f.id
                        ? 'bg-emerald-900 text-white'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
                {[
                  { id: 'ALL', label: 'All-Time' },
                  { id: 'FR', label: 'Freshman (Fr.)' }
                ].map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setClassScope(sc.id)}
                    className={`px-2.5 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                      classScope === sc.id
                        ? 'bg-amber-400 text-emerald-950'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
                {[
                  { id: 'ALL', label: 'All Pars' },
                  { id: '70', label: 'Par 70' },
                  { id: '71', label: 'Par 71' },
                  { id: '72', label: 'Par 72' }
                ].map((pf) => (
                  <button
                    key={pf.id}
                    type="button"
                    onClick={() => setParFilter(pf.id)}
                    className={`px-2.5 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                      parFilter === pf.id
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {pf.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                <tr>
                  <th className="py-2.5 px-3 text-center">Rank</th>
                  <th className="py-2.5 px-3">Student-Athlete</th>
                  <th className="py-2.5 px-2 text-center">Cl.</th>
                  <th className="py-2.5 px-3 text-center">Score</th>
                  <th className="py-2.5 px-3 text-center">vs Par</th>
                  <th className="py-2.5 px-3 text-center">
                    {formatFilter === 'any18' || formatFilter === '18' ? 'Round' : 'Cards'}
                  </th>
                  <th className="py-2.5 px-3">Tournament</th>
                  <th className="py-2.5 px-3 text-center">Season</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rankedLowFormatRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500">
                      {formatFilter === 'any18'
                        ? 'No 18-hole rounds match the active Par / Class filter yet.'
                        : `No ${formatFilter}-hole tournament totals match the active Par / Class filter yet.`}
                    </td>
                  </tr>
                ) : (
                  rankedLowFormatRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-center font-extrabold text-slate-500 whitespace-nowrap">
                        {rec.rankDisplay}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => jumpToAthleteHistory(rec.playerId)}
                          className="font-bold text-emerald-950 hover:text-emerald-700 hover:underline cursor-pointer text-left"
                        >
                          {rec.playerName}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-center text-slate-600">{rec.classYear}</td>
                      <td
                        className={`py-2.5 px-3 text-center font-black ${
                          rec.toPar < 0 ? 'text-red-600' : 'text-slate-900'
                        }`}
                      >
                        {rec.strokes}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-center font-extrabold ${
                          rec.toPar < 0 ? 'text-red-600' : 'text-slate-600'
                        }`}
                      >
                        {formatToPar(rec.toPar)} (Par {rec.par})
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-600">
                        {rec.roundLabel}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        <span>{rec.tournamentName}</span>
                        {formatFilter === 'any18' && rec.eventFormatTag && (
                          <span className="ml-2 text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                            {rec.eventFormatTag}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-600">
                        {rec.season}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 1B: CAREER & SINGLE-SEASON MILESTONE LEADERBOARDS */}
      {recordTab === 'milestones' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-emerald-950">
                {milestoneScope === 'career'
                  ? 'All-Time Career Milestone Leaderboards'
                  : 'Single-Season Milestone Leaderboards'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranked leaders for tournament wins, top-5 &amp; top-10 finishes, rounds at par or better, and rounds under par.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
              <button
                type="button"
                onClick={() => setMilestoneScope('career')}
                className={`px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                  milestoneScope === 'career'
                    ? 'bg-emerald-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                All-Time Career
              </button>
              <button
                type="button"
                onClick={() => setMilestoneScope('season')}
                className={`px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                  milestoneScope === 'season'
                    ? 'bg-emerald-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Single-Season
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[
              {
                key: 'wins',
                title: 'Most Individual Tournament Wins',
                unitLabel: 'Wins',
                rows: milestoneLeaderboards.wins,
                emptyText: 'No individual tournament wins recorded yet.'
              },
              {
                key: 'top5',
                title: 'Most Top-5 Finishes',
                unitLabel: 'Top 5s',
                rows: milestoneLeaderboards.top5,
                emptyText: 'No Top-5 finishes recorded yet.'
              },
              {
                key: 'top10',
                title: 'Most Top-10 Finishes',
                unitLabel: 'Top 10s',
                rows: milestoneLeaderboards.top10,
                emptyText: 'No Top-10 finishes recorded yet.'
              },
              {
                key: 'parOrBetter',
                title: 'Most Rounds at Par or Better',
                unitLabel: 'Par/Btr',
                rows: milestoneLeaderboards.parOrBetter,
                emptyText: 'No rounds at par or better recorded yet.'
              },
              {
                key: 'underPar',
                title: 'Most Rounds Under Par',
                unitLabel: 'Under Par',
                rows: milestoneLeaderboards.underPar,
                emptyText: 'No sub-par rounds recorded yet.'
              }
            ].map((board) => (
              <div
                key={board.key}
                className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                    {board.title}
                  </h4>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    {milestoneScope === 'career' ? 'Career Total' : 'Single Season'}
                  </span>
                </div>

                {board.rows.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">{board.emptyText}</p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                        <tr>
                          <th className="py-2 px-2.5 text-center">Rank</th>
                          <th className="py-2 px-3">Student-Athlete</th>
                          <th className="py-2 px-2.5 text-center">
                            {milestoneScope === 'career' ? 'Seasons' : 'Season'}
                          </th>
                          <th className="py-2 px-2.5 text-center">{board.unitLabel}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {board.rows.map((row) => (
                          <tr key={row.key} className="hover:bg-slate-50">
                            <td className="py-2 px-2.5 text-center font-extrabold text-slate-500 whitespace-nowrap">
                              {row.rankDisplay}
                            </td>
                            <td className="py-2 px-3">
                              <button
                                type="button"
                                onClick={() => jumpToAthleteHistory(row.playerId)}
                                className="font-bold text-emerald-950 hover:text-emerald-700 hover:underline cursor-pointer text-left"
                              >
                                {row.playerName}
                              </button>
                            </td>
                            <td className="py-2 px-2.5 text-center text-slate-600">
                              {row.seasonsLabel}
                            </td>
                            <td className="py-2 px-2.5 text-center font-black text-emerald-900">
                              {row.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: ALL-TIME TOURNAMENT-BY-TOURNAMENT RESULTS LEDGER */}
      {recordTab === 'tournaments' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
            All-Time Tournament-by-Tournament Results ({allTimeTournamentLedger.length} Events)
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                <tr>
                  <th className="py-2.5 px-3">Season</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Tournament</th>
                  <th className="py-2.5 px-3 text-center">Team Finish</th>
                  <th className="py-2.5 px-3 text-center">Team Score</th>
                  <th className="py-2.5 px-3">Low Gettysburg Golfer</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {allTimeTournamentLedger.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No tournaments recorded yet.
                    </td>
                  </tr>
                ) : (
                  allTimeTournamentLedger.map(({ tournament: t, squadTotals, lowIndEntry }) => {
                    const placeFmt = formatOrdinalPlace(t.teamPlace);
                    return (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-600 whitespace-nowrap">
                          {t.season}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                          {formatTournamentDateRange(t.startDate, t.endDate)}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{t.name}</td>
                        <td className="py-2.5 px-3 text-center font-extrabold text-emerald-900">
                          {placeFmt
                            ? `${placeFmt}${t.totalTeams ? `/${t.totalTeams}` : ''}`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold">
                          {squadTotals.A ? (
                            <span>
                              {squadTotals.A.strokes}{' '}
                              <span
                                className={
                                  squadTotals.A.toPar < 0 ? 'text-red-600 font-black' : 'text-slate-600'
                                }
                              >
                                ({formatToPar(squadTotals.A.toPar)})
                              </span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {lowIndEntry ? (
                            <button
                              type="button"
                              onClick={() => jumpToAthleteHistory(lowIndEntry.playerId)}
                              className="text-left hover:underline cursor-pointer"
                            >
                              <strong className="text-slate-900">
                                {lowIndEntry.player?.name || lowIndEntry.playerId}
                              </strong>{' '}
                              <span className="text-slate-600">
                                — {lowIndEntry.totalStrokes} ({formatToPar(lowIndEntry.toPar)})
                              </span>
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CANONICAL TOURNAMENT SERIES SUMMARIES */}
      {recordTab === 'series' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              Canonical Tournament Series History ({seriesSummaries.length} Annual Events)
            </h3>
            <span className="text-[11px] text-slate-500">
              Click any series row to view year-by-year editions
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                <tr>
                  <th className="py-2.5 px-3">Tournament Series</th>
                  <th className="py-2.5 px-2 text-center">Appearances</th>
                  <th className="py-2.5 px-3 text-center">Best Team Finish</th>
                  <th className="py-2.5 px-3 text-center">Low Team Score</th>
                  <th className="py-2.5 px-3">Low Individual Score</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {seriesSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      No tournament series data logged yet.
                    </td>
                  </tr>
                ) : (
                  seriesSummaries.map((ser) => {
                    const isOpen = expandedSeriesId === ser.id;
                    return (
                      <React.Fragment key={ser.id}>
                        <tr
                          onClick={() => setExpandedSeriesId(isOpen ? '' : ser.id)}
                          className={`cursor-pointer transition ${
                            isOpen ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            <span className="inline-block w-4 text-emerald-800 font-black">
                              {isOpen ? '▾' : '▸'}
                            </span>
                            {ser.title}
                          </td>
                          <td className="py-2.5 px-2 text-center font-extrabold text-emerald-900">
                            {ser.appearances}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                            {ser.bestTeamPlace || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold">
                            {ser.lowTeamScore
                              ? `${ser.lowTeamScore.strokes} (${formatToPar(
                                  ser.lowTeamScore.toPar
                                )}) • ${ser.lowTeamScore.season}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {ser.lowIndividual
                              ? `${ser.lowIndividual.playerName} — ${
                                  ser.lowIndividual.strokes
                                } (${formatToPar(ser.lowIndividual.toPar)}) • ${
                                  ser.lowIndividual.season
                                }`
                              : '—'}
                          </td>
                        </tr>
                        {isOpen && ser.editions.length > 0 && (
                          <tr className="bg-slate-50">
                            <td colSpan={5} className="p-3">
                              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-950">
                                  {ser.title} — Year-by-Year Results ({ser.editions.length})
                                </div>
                                <table className="w-full text-xs border-collapse">
                                  <thead>
                                    <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                                      <th className="py-1.5 px-2 text-left">Season</th>
                                      <th className="py-1.5 px-2 text-left">Date</th>
                                      <th className="py-1.5 px-2 text-center">Finish</th>
                                      <th className="py-1.5 px-2 text-center">Team Score</th>
                                      <th className="py-1.5 px-2 text-left">Low Golfer</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {ser.editions.map((ed) => (
                                      <tr key={ed.tournament.id}>
                                        <td className="py-1.5 px-2 font-bold text-slate-700">
                                          {ed.tournament.season}
                                        </td>
                                        <td className="py-1.5 px-2 text-slate-500">
                                          {formatTournamentDateRange(
                                            ed.tournament.startDate,
                                            ed.tournament.endDate
                                          )}
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-extrabold text-emerald-900">
                                          {ed.tournament.teamPlace
                                            ? `${formatOrdinalPlace(ed.tournament.teamPlace)}${
                                                ed.tournament.totalTeams
                                                  ? `/${ed.tournament.totalTeams}`
                                                  : ''
                                              }`
                                            : '—'}
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-bold">
                                          {ed.squadA
                                            ? `${ed.squadA.strokes} (${formatToPar(
                                                ed.squadA.toPar
                                              )})`
                                            : '—'}
                                        </td>
                                        <td className="py-1.5 px-2">
                                          {ed.lowInd ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                jumpToAthleteHistory(ed.lowInd.playerId)
                                              }
                                              className="hover:underline cursor-pointer"
                                            >
                                              <strong>{ed.lowInd.player?.name}</strong> —{' '}
                                              {ed.lowInd.totalStrokes} (
                                              {formatToPar(ed.lowInd.toPar)})
                                            </button>
                                          ) : (
                                            '—'
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3B: COURSE HISTORY, RECORDS & STATS */}
      {recordTab === 'courses' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              Course History, Records &amp; Scoring Stats ({courseHistoryStats.length} Courses)
            </h3>
            <span className="text-[11px] text-slate-500">
              Click any course row to view top 10 individual rounds at that venue
            </span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                <tr>
                  <th className="py-2.5 px-3">Golf Course</th>
                  <th className="py-2.5 px-2 text-center">Events</th>
                  <th className="py-2.5 px-2 text-center">Rds.</th>
                  <th className="py-2.5 px-2.5 text-center">Scoring Avg</th>
                  <th className="py-2.5 px-2 text-center">Par or Better</th>
                  <th className="py-2.5 px-3 text-center">Low Team 18</th>
                  <th className="py-2.5 px-3">Low Individual 18</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {courseHistoryStats.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      No course scoring records logged yet.
                    </td>
                  </tr>
                ) : (
                  courseHistoryStats.map((crs) => {
                    const isOpen = expandedCourseStatId === crs.id;
                    return (
                      <React.Fragment key={crs.id}>
                        <tr
                          onClick={() => setExpandedCourseStatId(isOpen ? '' : crs.id)}
                          className={`cursor-pointer transition ${
                            isOpen ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">
                              <span className="inline-block w-4 text-emerald-800 font-black">
                                {isOpen ? '▾' : '▸'}
                              </span>
                              {crs.name}
                            </div>
                            {(crs.city || crs.par) && (
                              <div className="text-[10px] text-slate-500 pl-4">
                                {[
                                  crs.city,
                                  crs.par ? `Par ${crs.par}` : '',
                                  crs.yardage ? `${crs.yardage} yds` : ''
                                ]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold">
                            {crs.eventsCount}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold">
                            {crs.roundsCount}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-black text-emerald-900">
                            {crs.avg !== null ? crs.avg.toFixed(2) : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-emerald-800">
                            {crs.parOrBetter}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold">
                            {crs.lowTeam18 ? (
                              <span>
                                <span
                                  className={
                                    crs.lowTeam18.toPar < 0
                                      ? 'text-red-600 font-black'
                                      : 'text-slate-900 font-extrabold'
                                  }
                                >
                                  {crs.lowTeam18.strokes}
                                </span>{' '}
                                ({formatToPar(crs.lowTeam18.toPar)}) &bull; {crs.lowTeam18.season}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {crs.lowInd ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  jumpToAthleteHistory(crs.lowInd.playerId);
                                }}
                                className="text-left hover:underline cursor-pointer"
                              >
                                <strong className="text-slate-900">{crs.lowInd.playerName}</strong>{' '}
                                —{' '}
                                <span
                                  className={
                                    crs.lowInd.toPar < 0
                                      ? 'text-red-600 font-black'
                                      : 'font-extrabold text-slate-800'
                                  }
                                >
                                  {crs.lowInd.strokes} ({formatToPar(crs.lowInd.toPar)})
                                </span>{' '}
                                <span className="text-slate-500">&bull; {crs.lowInd.season}</span>
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                        {isOpen && crs.topRounds.length > 0 && (
                          <tr className="bg-slate-50">
                            <td colSpan={7} className="p-3">
                              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-950">
                                  Top Individual Rounds at {crs.name}
                                </div>
                                <table className="w-full text-xs border-collapse">
                                  <thead>
                                    <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                                      <th className="py-1.5 px-2 text-left">Golfer</th>
                                      <th className="py-1.5 px-2 text-center">Score</th>
                                      <th className="py-1.5 px-2 text-center">vs Par</th>
                                      <th className="py-1.5 px-2 text-center">Round</th>
                                      <th className="py-1.5 px-2 text-left">Tournament</th>
                                      <th className="py-1.5 px-2 text-center">Season</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {crs.topRounds.map((rd) => {
                                      const diff = rd.strokes - rd.par;
                                      const plr = playerMap[rd.playerId];
                                      const trn = compMap[rd.tournamentId];
                                      return (
                                        <tr key={rd.id}>
                                          <td className="py-1.5 px-2 font-bold text-slate-900">
                                            {plr?.name || rd.playerId}
                                          </td>
                                          <td
                                            className={`py-1.5 px-2 text-center font-black ${
                                              diff < 0 ? 'text-red-600' : 'text-slate-900'
                                            }`}
                                          >
                                            {rd.strokes}
                                          </td>
                                          <td
                                            className={`py-1.5 px-2 text-center font-bold ${
                                              diff < 0 ? 'text-red-600' : 'text-slate-600'
                                            }`}
                                          >
                                            {formatToPar(diff)}
                                          </td>
                                          <td className="py-1.5 px-2 text-center text-slate-600">
                                            Rd {rd.roundNum}
                                          </td>
                                          <td className="py-1.5 px-2 text-slate-700">
                                            {trn?.name || rd.tournamentId}
                                          </td>
                                          <td className="py-1.5 px-2 text-center text-slate-600">
                                            {rd.season}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: TEAM & INDIVIDUAL WINS */}
      {recordTab === 'wins' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              Team Tournament Championships ({winsLedger.teamWins.length})
            </h3>
            {winsLedger.teamWins.length === 0 ? (
              <p className="text-xs text-slate-500">No 1st-place team finishes logged yet.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                    <tr>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Season</th>
                      <th className="py-2 px-3">Squad</th>
                      <th className="py-2 px-3">Tournament</th>
                      <th className="py-2 px-3 text-center">Field</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {winsLedger.teamWins.map((w) => (
                      <tr key={w.id}>
                        <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                          {w.date ? formatDateMDYYYY(w.date) : '—'}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-600 whitespace-nowrap">
                          {w.season}
                        </td>
                        <td className="py-2 px-3 font-extrabold text-emerald-900 whitespace-nowrap">
                          {w.winner}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">{w.tournament}</td>
                        <td className="py-2 px-3 text-center text-slate-600 whitespace-nowrap">
                          {w.field}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              Individual Tournament Medallists ({winsLedger.medallistWins.length})
            </h3>
            {winsLedger.medallistWins.length === 0 ? (
              <p className="text-xs text-slate-500">
                No individual 1st-place finishes logged yet (enter Finish = 1 or T-1 during ingestion).
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                    <tr>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Season</th>
                      <th className="py-2 px-3">Medallist</th>
                      <th className="py-2 px-3">Tournament</th>
                      <th className="py-2 px-3 text-center">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {winsLedger.medallistWins.map((w) => (
                      <tr key={w.id}>
                        <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                          {w.date ? formatDateMDYYYY(w.date) : '—'}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-600 whitespace-nowrap">
                          {w.season}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => jumpToAthleteHistory(w.playerId)}
                            className="font-extrabold text-emerald-900 hover:underline cursor-pointer"
                          >
                            {w.winner}
                          </button>
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">{w.tournament}</td>
                        <td className="py-2 px-3 text-center font-bold whitespace-nowrap">
                          {w.score}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: VERIFIED HOLES-IN-ONE REGISTRY */}
      {recordTab === 'aces' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800">
            Verified Program Holes-in-One ({holesInOne.length})
          </h3>
          {holesInOne.length === 0 ? (
            <p className="text-xs text-slate-500">
              No Holes-in-One recorded yet. Any score of 1 entered on an 18-hole scorecard automatically appears here.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-amber-50 text-amber-950 uppercase border-b border-amber-200">
                  <tr>
                    <th className="py-2.5 px-3">Golfer</th>
                    <th className="py-2.5 px-3">Tournament</th>
                    <th className="py-2.5 px-3 text-center">Season / Round</th>
                    <th className="py-2.5 px-3 text-center">Hole</th>
                    <th className="py-2.5 px-3 text-center">Yardage</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {holesInOne.map((ace) => (
                    <tr key={ace.id} className="hover:bg-amber-50/40">
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => jumpToAthleteHistory(ace.playerId)}
                          className="font-extrabold text-emerald-950 hover:underline cursor-pointer"
                        >
                          {ace.playerName}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-800">{ace.tournamentName}</td>
                      <td className="py-2.5 px-3 text-center text-slate-600">
                        {ace.season} &bull; Rd {ace.roundNum}
                      </td>
                      <td className="py-2.5 px-3 text-center font-black text-amber-800">
                        #{ace.hole}
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold">
                        {ace.yards ? `${ace.yards} yds` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: ATHLETE HISTORICAL RECORD & BIO LOOKUP */}
      {recordTab === 'athlete' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Select Student-Athlete
                </label>
                <select
                  value={selectedAthleteId}
                  onChange={(e) => setSelectedAthleteId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-emerald-950"
                >
                  {genderRoster
                    .filter((p) =>
                      athleteLookupQuery.trim()
                        ? p.name.toLowerCase().includes(athleteLookupQuery.trim().toLowerCase())
                        : true
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({(p.seasons || []).join(', ') || p.classYear || '—'})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Quick Filter Name
                </label>
                <input
                  type="text"
                  value={athleteLookupQuery}
                  onChange={(e) => setAthleteLookupQuery(e.target.value)}
                  placeholder="Type golfer name..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>

          {athleteProfile ? (
            <div className="space-y-5">
              {/* Bio & Career Summary Banner */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-black text-emerald-950">
                    {athleteProfile.player.name}
                  </h3>
                  <div className="text-xs text-slate-600 mt-0.5 space-x-2">
                    <span>
                      <strong>Class:</strong> {athleteProfile.player.classYear || '—'}
                    </span>
                    <span>&bull;</span>
                    <span>
                      <strong>Hometown:</strong> {athleteProfile.player.hometown || '—'}
                    </span>
                    <span>&bull;</span>
                    <span>
                      <strong>High School:</strong> {athleteProfile.player.highSchool || '—'}
                    </span>
                    {athleteProfile.player.major && (
                      <>
                        <span>&bull;</span>
                        <span>
                          <strong>Major:</strong> {athleteProfile.player.major}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-center">
                  <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Career Avg</div>
                    <div className="text-base font-black text-emerald-900">
                      {athleteProfile.careerAvg}
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Events / Rds</div>
                    <div className="text-base font-black text-slate-900">
                      {athleteProfile.totalEvents} / {athleteProfile.totalRounds}
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Career Low 18</div>
                    <div className="text-base font-black text-slate-900">
                      {athleteProfile.low18 ?? '—'}
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Par or Better</div>
                    <div className="text-base font-black text-emerald-800">
                      {athleteProfile.parOrBetter}
                    </div>
                  </div>
                </div>
              </div>

              {/* Season-by-Season Breakdown */}
              {athleteProfile.seasonBreakdown.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    Season-by-Season Career Breakdown
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                        <tr>
                          <th className="py-2 px-3">Season</th>
                          <th className="py-2 px-2 text-center">Class</th>
                          <th className="py-2 px-2 text-center">Rounds</th>
                          <th className="py-2 px-2 text-center">Strokes</th>
                          <th className="py-2 px-2 text-center">Avg.</th>
                          <th className="py-2 px-2 text-center">Low 18</th>
                          <th className="py-2 px-2 text-center">Par or Better</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {athleteProfile.seasonBreakdown.map((sb) => (
                          <tr key={sb.season}>
                            <td className="py-2 px-3 font-bold text-slate-900">{sb.season}</td>
                            <td className="py-2 px-2 text-center text-slate-600">{sb.classYear}</td>
                            <td className="py-2 px-2 text-center font-semibold">{sb.rounds}</td>
                            <td className="py-2 px-2 text-center">{sb.strokes}</td>
                            <td className="py-2 px-2 text-center font-black text-emerald-900">
                              {(sb.strokes / sb.rounds).toFixed(2)}
                            </td>
                            <td className="py-2 px-2 text-center font-extrabold">
                              {sb.low18 < 999 ? sb.low18 : '—'}
                            </td>
                            <td className="py-2 px-2 text-center font-bold text-emerald-800">
                              {sb.parOrBetter}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Full Career Tournament Log */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Complete Career Tournament History ({athleteProfile.eventHistory.length} Events)
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 uppercase border-b">
                      <tr>
                        <th className="py-2 px-3">Season</th>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Tournament</th>
                        <th className="py-2 px-2 text-center">Rounds</th>
                        <th className="py-2 px-2 text-center">Total</th>
                        <th className="py-2 px-2 text-center">vs Par</th>
                        <th className="py-2 px-2 text-center">Finish</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {athleteProfile.eventHistory.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-4 text-center text-slate-500">
                            No tournament rounds recorded for this golfer yet.
                          </td>
                        </tr>
                      ) : (
                        athleteProfile.eventHistory.map((ev) => (
                          <tr key={ev.key}>
                            <td className="py-2 px-3 font-semibold text-slate-600">{ev.season}</td>
                            <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                              {formatTournamentDateRange(
                                ev.tournament?.startDate,
                                ev.tournament?.endDate
                              )}
                            </td>
                            <td className="py-2 px-3 font-bold text-slate-900">
                              {ev.tournament?.name || ev.tournamentId}
                            </td>
                            <td className="py-2 px-2 text-center font-semibold">
                              {ev.rounds.map((r, i) => (
                                <span key={r.id}>
                                  {i > 0 ? '-' : ''}
                                  <span
                                    className={
                                      r.strokes < r.par ? 'text-red-600 font-extrabold' : ''
                                    }
                                  >
                                    {r.strokes}
                                  </span>
                                </span>
                              ))}
                            </td>
                            <td className="py-2 px-2 text-center font-black">{ev.totalStrokes}</td>
                            <td
                              className={`py-2 px-2 text-center font-bold ${
                                ev.toPar < 0 ? 'text-red-600' : 'text-slate-600'
                              }`}
                            >
                              {formatToPar(ev.toPar)}
                            </td>
                            <td className="py-2 px-2 text-center font-bold text-emerald-900">
                              {ev.finishPos || '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">No golfers in roster yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
