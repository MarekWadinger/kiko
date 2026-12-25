// XP, levels, streaks and badges. Pure (no DOM) so test.mjs can check it.

export const GOAL = 100; // XP a day to keep the streak: about one Today session
export const iso = (d = new Date()) => d.toLocaleDateString('sv'); // local YYYY-MM-DD

// Fills in fields missing from older saves; the first version stored only days, notes and ear.
export const fresh = (s = {}) => ({ xp: 0, days: {}, notes: {}, lessons: {}, breath: [], steady: [], ranges: [], ear: [0, 0], badges: {}, bestCombo: 0, sessions: 0, ...s });
export const day = (s, d = iso()) => (s.days[d] ??= { sec: 0 });

export function addXP(s, n, d) {
  s.xp += n;
  const x = day(s, d);
  x.xp = (x.xp ?? 0) + n;
}

// cents: average distance from the target while singing, or null when nothing was heard.
export function recordNote(s, midi, score, cents, d) {
  const r = (s.notes[midi] ??= [0, 0]);
  r[0] += score;
  r[1]++;
  const x = day(s, d);
  x.n = (x.n ?? 0) + 1;
  x.sum = (x.sum ?? 0) + score;
  if (cents !== null) { x.cents = (x.cents ?? 0) + cents; x.cn = (x.cn ?? 0) + 1; }
}

const TITLES = ['Shower singer', 'Hummer', 'Campfire singer', 'Choir newbie', 'Chorister', 'Section lead', 'Soloist', 'Lead vocalist', 'Virtuoso', 'Maestro'];
const need = (level) => 50 * level * (level - 1); // XP to reach a level: 0, 100, 300, 600, 1000…
export function levelOf(xp) {
  let level = 1;
  while (need(level + 1) <= xp) level++;
  return { level, title: TITLES[Math.min(level, TITLES.length) - 1], from: need(level), to: need(level + 1) };
}

// sec >= 300 keeps streaks from the first version, which only counted minutes sung.
const done = (x) => (x?.xp ?? 0) >= GOAL || (x?.sec ?? 0) >= 300;
// A frozen day (a missed day a streak freeze covered) keeps the streak going without adding to it.
const kept = (x) => done(x) || !!x?.frozen;
export function streak(s, today = new Date()) {
  const d = new Date(today);
  if (!done(s.days[iso(d)])) d.setDate(d.getDate() - 1); // today not done yet doesn't break it
  let n = 0;
  while (kept(s.days[iso(d)])) { if (done(s.days[iso(d)])) n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function bestStreak(s) {
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(s.days).filter((k) => kept(s.days[k])).sort()) {
    const t = Date.parse(k); // UTC midnight, so consecutive days are exactly 86 400 000 ms apart
    run = (prev !== null && t - prev === 864e5 ? run : 0) + (done(s.days[k]) ? 1 : 0);
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

// ---------- streak freezes ----------
// Both counts live on the days themselves (fe: a freeze earned that day, frozen: a day one covered), so a
// sync merge, which takes the larger value of every day field, never loses or duplicates a freeze.
export const MAX_FREEZES = 2, FREEZE_EVERY = 7;
export const freezes = (s) => {
  const all = Object.values(s.days);
  // A frozen day that another device practised after all gives its freeze back.
  return Math.min(MAX_FREEZES, Math.max(0, all.filter((x) => x.fe).length - all.filter((x) => x.frozen && !done(x)).length));
};
// Covers the days missed since the last practice, if the freezes held are enough for all of them.
// Returns how many were used (0 when there is no streak to save or too few freezes).
export function useFreezes(s, today = new Date()) {
  const have = freezes(s), gap = [], d = new Date(today);
  d.setDate(d.getDate() - 1);
  while (!kept(s.days[iso(d)]) && gap.length <= have) { gap.push(iso(d)); d.setDate(d.getDate() - 1); }
  if (!gap.length || gap.length > have || !kept(s.days[iso(d)])) return 0;
  for (const k of gap) day(s, k).frozen = 1;
  return gap.length;
}
// Called once today's goal is reached: every 7th streak day earns a freeze, up to MAX_FREEZES held.
export function earnFreeze(s, today = new Date()) {
  const x = s.days[iso(today)], n = streak(s, today);
  if (!done(x) || x.fe || !n || n % FREEZE_EVERY || freezes(s) >= MAX_FREEZES) return false;
  x.fe = 1;
  return true;
}

// Full XP for a new best score or a new star (25 XP a star); a replay pays a fifth, at least 5 (a score of 0 pays nothing), so
// replaying an easy lesson can't level you up.
export const REPLAY = 0.2;
export function lessonXP(prev, score, st) {
  if (!score) return 0; // nothing sung or answered right: no pay for sitting through it
  const full = Math.round(score * 100) + 25 * Math.max(0, st - (prev?.stars ?? 0));
  return !prev?.plays || score > prev.best || st > prev.stars ? full : Math.max(5, Math.round(full * REPLAY));
}

const lessons = (s) => Object.values(s.lessons);
const maxBreath = (s) => Math.max(0, ...s.breath.map((b) => b[1]));
// Each badge is a ladder: value(s, c) climbs through five steps, Bronze to Diamond (the TIERS below).
// c: facts the app computes, { streak, span, level }
const starred = (s, f) => Object.entries(s.lessons).filter(([id, l]) => f(id) && l.stars > 0).length;
export const BADGES = [
  { id: 'lessons', icon: '🎵', name: 'Student', desc: 'Finish {n} lessons', steps: [1, 5, 10, 20, 28], value: (s) => starred(s, (id) => !id.startsWith('song:')) },
  { id: 'songs', icon: '🎤', name: 'Songbird', desc: 'Sing {n} songs along', one: 'Sing {n} song along', steps: [1, 5, 15, 30, 46], value: (s) => starred(s, (id) => /^song:[^:]+$/.test(id)) },
  { id: 'sessions', icon: '☀️', name: 'Warmed up', desc: 'Finish {n} Today sessions', steps: [1, 5, 14, 30, 60], value: (s) => s.sessions },
  { id: 'streak', icon: '🔥', name: 'On fire', desc: 'A {n}-day streak', steps: [3, 7, 14, 30, 60], value: (s, c) => Math.max(c.streak, bestStreak(s)) },
  { id: 'stars', icon: '⭐', name: 'Three stars', desc: 'Three stars on {n} lessons or songs', steps: [1, 5, 15, 30, 60], value: (s) => lessons(s).filter((l) => l.stars === 3).length },
  { id: 'perfect', icon: '💯', name: 'Flawless', desc: '100% {n} times', steps: [1, 3, 10, 20, 40], value: (s) => lessons(s).filter((l) => l.best >= 0.995).length },
  { id: 'combo', icon: '⚡', name: 'Combo', desc: '{n} in-tune notes in a row', steps: [10, 25, 50, 100, 200], value: (s) => s.bestCombo },
  { id: 'breath', icon: '🌬️', name: 'Long breath', desc: 'Hiss for {n} seconds', steps: [10, 20, 30, 40, 50], value: (s) => maxBreath(s) },
  { id: 'ear', icon: '👂', name: 'Good ear', desc: '{n} ear questions right', steps: [10, 25, 100, 250, 500], value: (s) => s.ear[0] },
  { id: 'range', icon: '📏', name: 'Wide range', desc: 'A range of {n} half steps', steps: [12, 18, 24, 30, 36], value: (s, c) => c.span },
  { id: 'level', icon: '👑', name: 'Rising star', desc: 'Reach level {n}', steps: [3, 5, 10, 15, 20], value: (s, c) => c.level },
];
// How far a badge has climbed: 0 none, 1 Bronze … 5 Diamond.
export const badgeTier = (b, s, c) => b.steps.filter((n) => b.value(s, c) >= n).length;

// Stamps and returns the tiers reached since the last check: [{ ...badge, tier }].
// The first check after tiers arrived stamps quietly, so old progress doesn't fire a burst of toasts.
export function newBadges(s, c, d = iso()) {
  const quiet = !s.badgeTiers && Object.keys(s.badges).some((k) => !k.includes(':')); // only a save from before tiers
  s.badgeTiers = 1;
  const won = [];
  for (const b of BADGES) {
    let top = 0; // several tiers at once (a big jump) announce only the highest
    for (let k = 1; k <= badgeTier(b, s, c); k++) {
      const key = `${b.id}:${k}`;
      if (s.badges[key]) continue;
      s.badges[key] = d;
      top = k;
    }
    if (top) won.push({ ...b, tier: top });
  }
  return quiet ? [] : won;
}

export const TIERS = [
  { name: 'Bronze', from: 1, icon: '🥉', color: '#c98b5a' },
  { name: 'Silver', from: 5, icon: '🥈', color: '#c3cad6' },
  { name: 'Gold', from: 10, icon: '🥇', color: '#ffcf5c' },
  { name: 'Platinum', from: 15, icon: '💠', color: '#7fe0e0' },
  { name: 'Diamond', from: 20, icon: '💎', color: '#9d9bff' },
];
export const tierOf = (level) => TIERS.findLast((t) => level >= t.from);
export const levelXP = need;

// Difficulty scales how close counts as in tune, and pays more XP for stricter singing.
export const DIFFICULTY = {
  easy: { name: 'Easy', tol: 1.5, xp: 0.75, about: 'Wider target: within about half a half step counts.' },
  normal: { name: 'Normal', tol: 1, xp: 1, about: 'The standard targets of each lesson.' },
  hard: { name: 'Hard', tol: 0.7, xp: 1.25, about: 'Tighter targets, 25% more XP.' },
  pro: { name: 'Pro', tol: 0.5, xp: 1.5, about: 'Half the target width, 50% more XP.' },
};
// Full-credit cents: a lesson's tol, at most 25 (a quarter of a half step), times the difficulty's factor.
// Pro keeps a 10-cent floor so it stays humanly reachable. Normal 50 -> 25, Easy 50 -> 38, Hard 50 -> 18.
export const FULL_MAX = 25;
export const scaleTol = (tol, diff = 'normal') => Math.round(Math.max(10, Math.min(tol, FULL_MAX) * DIFFICULTY[diff].tol));

// Three quests a day, picked from the date so they're the same on every device and all day.
const QUEST_POOL = [
  { id: 'xp', text: 'Earn 60 XP', goal: 60, of: (d) => d.xp ?? 0 },
  { id: 'song', text: 'Sing a song', goal: 1, of: (d) => d.songs ?? 0 },
  { id: 'perfect', text: 'Hit 15 Perfect notes', goal: 15, of: (d) => d.perfect ?? 0 },
  { id: 'lessons', text: 'Finish 2 lessons', goal: 2, of: (d) => d.lessons ?? 0 },
  { id: 'steady', text: 'Hold a steady tone', goal: 1, of: (d) => d.steady ?? 0 },
  { id: 'combo', text: 'Reach a 12-note combo', goal: 12, of: (d) => d.combo ?? 0 },
  { id: 'minutes', text: 'Sing for 5 minutes', goal: 300, of: (d) => d.sec ?? 0, show: (v) => `${Math.floor(v / 60)} / 5 min` },
];
export const CHEST_XP = 50;
export function dailyQuests(dateIso) {
  let h = [...dateIso].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const pool = [...QUEST_POOL], out = [];
  while (out.length < 3) { out.push(pool.splice(h % pool.length, 1)[0]); h = Math.floor(h / 7) + 13; }
  return out;
}
export const questsDone = (qs, d) => qs.every((q) => q.of(d) >= q.goal);

// Matches sung onsets (seconds) to the beats t0 + k*beat, k < n. An onset counts for the nearest beat
// within half a beat. Returns per-beat errors in ms (null = missed), the average push or drag, the
// typical miss, and the tempo you actually sang: the median gap between onsets, which keeps working after
// a singer has drifted so far that onsets land nearer the wrong beat.
export function beatTiming(onsets, t0, beat, n) {
  const errs = [];
  for (let k = 0; k < n; k++) {
    const want = t0 + k * beat;
    const near = onsets.reduce((b, o) => (Math.abs(o - want) < Math.abs(b - want) ? o : b), Infinity);
    if (Math.abs(near - want) <= beat / 2) { errs.push(Math.round((near - want) * 1000)); }
    else errs.push(null);
  }
  const got = errs.filter((e) => e !== null), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const gaps = onsets.slice(1).map((o, i) => o - onsets[i]).filter((d) => d > beat / 2 && d < beat * 1.5).sort((a, b) => a - b);
  const bpm = gaps.length >= 2 ? Math.round(60 / gaps[gaps.length >> 1]) : null;
  return { errs, hits: got.length, push: got.length ? Math.round(mean(got)) : 0,
    miss: got.length ? Math.round(mean(got.map(Math.abs))) : 0, bpm };
}

// ---------- sync between devices ----------
// Two devices never see each other's counters, so a merge can't add them without double counting
// when the same progress comes back. Every rule below is a max or a union instead: merging twice,
// or A→B then B→A, gives the same result (idempotent and commutative).

const SAFE_KEY = (k) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const DATE = /^\d{4}-\d\d-\d\d$/;
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const sumXP = (days) => Object.values(days).reduce((s, d) => s + (d.xp ?? 0), 0);
// A pair of counters that belong together, e.g. [sum, n]: take the pair with more samples, then the larger sum.
const pick = (a, b, n, sum) => ((a?.[n] ?? 0) !== (b?.[n] ?? 0) ? ((a?.[n] ?? 0) > (b?.[n] ?? 0) ? a : b) : (a?.[sum] ?? 0) >= (b?.[sum] ?? 0) ? a : b);
const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);

function mergeDay(a = {}, b = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === 'chest') { if (a.chest || b.chest) out.chest = true; continue; }
    if (k === 'n' || k === 'sum' || k === 'cents' || k === 'cn') continue;
    out[k] = Math.max(a[k] ?? 0, b[k] ?? 0);
  }
  const s = pick(a, b, 'n', 'sum'), c = pick(a, b, 'cn', 'cents');
  if (s.n !== undefined) { out.n = s.n; out.sum = s.sum ?? 0; }
  if (c.cn !== undefined) { out.cn = c.cn; out.cents = c.cents ?? 0; }
  return out;
}

// Dated records like [day, value]: keep each distinct record as many times as either device has it.
function unionRecords(a, b) {
  const count = (arr) => arr.reduce((m, r) => m.set(JSON.stringify(r), (m.get(JSON.stringify(r)) ?? 0) + 1), new Map());
  const ca = count(a), cb = count(b), out = [];
  for (const k of new Set([...ca.keys(), ...cb.keys()])) for (let i = Math.max(ca.get(k) ?? 0, cb.get(k) ?? 0); i > 0; i--) out.push(JSON.parse(k));
  return out.sort((x, y) => cmp(x[0], y[0]) || cmp(JSON.stringify(x), JSON.stringify(y)));
}

const mergeMap = (a, b, f) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map((k) => [k, f(a[k], b[k])]));

// XP is the sum of the merged days plus the larger of the two devices' XP not tied to any day
// (saves from before daily XP existed), so it can never count a day twice.
export function mergeStats(a, b) {
  a = fresh(a); b = fresh(b);
  const days = mergeMap(a.days, b.days, mergeDay);
  const loose = Math.max(0, a.xp - sumXP(a.days), b.xp - sumXP(b.days));
  return {
    ...a, // keeps this device's fields that sync doesn't know about
    xp: Math.round((sumXP(days) + loose) * 1000) / 1000,
    days,
    notes: mergeMap(a.notes, b.notes, (x = [0, 0], y = [0, 0]) => (x[1] !== y[1] ? (x[1] > y[1] ? x : y) : x[0] >= y[0] ? x : y).slice()),
    lessons: mergeMap(a.lessons, b.lessons, (x = {}, y = {}) => mergeMap(x, y, (p, q) => Math.max(p ?? 0, q ?? 0))),
    breath: unionRecords(a.breath, b.breath),
    steady: unionRecords(a.steady, b.steady),
    ranges: unionRecords(a.ranges, b.ranges),
    ear: (a.ear[1] !== b.ear[1] ? (a.ear[1] > b.ear[1] ? a.ear : b.ear) : a.ear[0] >= b.ear[0] ? a.ear : b.ear).slice(), // [right, asked]
    // A badge earned on either device stays earned, dated by whichever device got it first.
    badges: mergeMap(a.badges, b.badges, (x, y) => (x && y ? (x < y ? x : y) : x ?? y)),
    bestCombo: Math.max(a.bestCombo, b.bestCombo),
    sessions: Math.max(a.sessions, b.sessions),
    ...(a.badgeTiers || b.badgeTiers ? { badgeTiers: 1 } : {}),
  };
}

// Settings the other device may share; microphone calibration, sound delay and headphones stay per device.
export const DEVICE_KEYS = ['micMode', 'centsOffset', 'singThr', 'hissThr', 'setupDone', 'audioLag', 'headphones', 'hpTip'];
// This device keeps its own choices; it only fills gaps, and takes the other's range if it never measured one.
export function mergeSettings(local, remote) {
  const out = { ...local };
  for (const [k, v] of Object.entries(remote)) {
    if (DEVICE_KEYS.includes(k) || k === 'fresh') continue;
    if (k === 'kShift') out.kShift = { ...v, ...local.kShift };
    else if (!(k in local) || (local.fresh && (k === 'low' || k === 'high'))) out[k] = v;
  }
  if (local.fresh && 'low' in remote && 'high' in remote && !remote.fresh) delete out.fresh;
  return out;
}

// SECURITY: a sync link or backup comes from outside, so rebuild it from allowed keys only, with
// bounded sizes and types, and throw on anything else. Nothing in it is ever evaluated.
const MAX = 5000;
function obj(v, max) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object');
  const e = Object.keys(v);
  if (e.length > max) throw new Error('too many entries');
  return e.filter(SAFE_KEY).map((k) => [k, v[k]]);
}
function arr(v, max) {
  if (!Array.isArray(v) || v.length > max) throw new Error('bad list');
  return v;
}
const must = (ok, what) => { if (!ok) throw new Error(`bad ${what}`); };
const records = (v, shape) => arr(v ?? [], MAX).map((r) => {
  must(Array.isArray(r) && r.length === shape.length && DATE.test(r[0]) && shape.every((f, i) => i === 0 || f(r[i])), 'record');
  return r.slice();
});
const anyNum = (v) => num(v, -1e7, 1e7);

export function cleanStats(raw) {
  const s = Object.fromEntries(obj(raw, 64));
  const out = {};
  if ('xp' in s) { must(num(s.xp, 0, 1e9), 'xp'); out.xp = s.xp; }
  out.days = Object.fromEntries(obj(s.days ?? {}, MAX).map(([k, d]) => {
    must(DATE.test(k), 'day');
    return [k, Object.fromEntries(obj(d, 32).map(([f, v]) => {
      must(/^[a-z]\w{0,15}$/i.test(f) && (f === 'chest' ? typeof v === 'boolean' : num(v, -1e7, 1e7)), 'day field');
      return [f, v];
    }))];
  }));
  out.notes = Object.fromEntries(obj(s.notes ?? {}, 128).map(([k, r]) => {
    must(/^\d{1,3}$/.test(k) && +k <= 127 && Array.isArray(r) && r.length === 2 && num(r[0], 0, 1e7) && num(r[1], 0, 1e7), 'note');
    return [k, [r[0], r[1]]];
  }));
  out.lessons = Object.fromEntries(obj(s.lessons ?? {}, MAX).map(([k, l]) => {
    must(/^[\w:.-]{1,80}$/.test(k), 'lesson id');
    return [k, Object.fromEntries(obj(l, 16).map(([f, v]) => { must(/^[a-z]\w{0,15}$/i.test(f) && num(v, 0, 1e7), 'lesson'); return [f, v]; }))];
  }));
  out.breath = records(s.breath, [0, (v) => num(v, 0, 600)]);
  out.ranges = records(s.ranges, [0, (v) => num(v, 0, 127), (v) => num(v, 0, 127)]);
  out.steady = records(s.steady, [0, anyNum, (v) => typeof v === 'string' && v.length <= 24]);
  if ('ear' in s) { must(Array.isArray(s.ear) && s.ear.length === 2 && num(s.ear[0], 0, 1e7) && num(s.ear[1], 0, 1e7), 'ear'); out.ear = [s.ear[0], s.ear[1]]; }
  out.badges = Object.fromEntries(obj(s.badges ?? {}, 256).map(([k, v]) => { must(/^[a-z]{1,16}(:\d)?$/.test(k) && typeof v === 'string' && v.length <= 32, 'badge'); return [k, v]; }));
  for (const k of ['bestCombo', 'sessions']) if (k in s) { must(num(s[k], 0, 1e7), k); out[k] = s[k]; }
  if (s.badgeTiers) out.badgeTiers = 1;
  return fresh(out);
}

const SETTINGS = {
  low: (v) => Number.isInteger(v) && v >= 21 && v <= 108,
  high: (v) => Number.isInteger(v) && v >= 21 && v <= 108,
  tol: (v) => num(v, 1, 200),
  diff: (v) => Object.hasOwn(DIFFICULTY, v),
  kGuide: (v) => typeof v === 'boolean',
  kBacking: (v) => typeof v === 'boolean',
  kSpeed: (v) => num(v, 0.1, 4),
  fresh: (v) => v === true,
  kShift: (v) => obj(v, 500).every(([k, x]) => /^[\w:.-]{1,80}$/.test(k) && Number.isInteger(x) && Math.abs(x) <= 24),
};
// Unknown and device settings are dropped rather than rejected, so a newer app's link still works.
export function cleanSettings(raw) {
  const out = {};
  for (const [k, v] of obj(raw, 64)) if (Object.hasOwn(SETTINGS, k) && SETTINGS[k](v)) out[k] = k === 'kShift' ? { ...v } : v;
  return out;
}

// What a merge brought in, for the "+120 XP, 3 lessons, 5 days" summary.
export function mergeSummary(before, after) {
  // Key order differs after a merge, so compare with keys sorted.
  const canon = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
  const changed = (a, b) => Object.keys(b).filter((k) => JSON.stringify(canon(a[k])) !== JSON.stringify(canon(b[k]))).length;
  return { xp: Math.round(after.xp - before.xp), lessons: changed(before.lessons, after.lessons), days: changed(before.days, after.days) };
}

// Link payload: 'z' + base64url of deflate-raw JSON, or 'j' + base64url of plain JSON where the
// browser can't compress. The size caps stop a crafted link from inflating into hundreds of megabytes.
const MAX_LINK = 400_000, MAX_JSON = 2_000_000;
const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function pipe(bytes, stream, limit) {
  const chunks = [], reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { reader.cancel(); throw new Error('too large'); }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

export async function encodeSync(stats, settings) {
  const shared = Object.fromEntries(Object.entries(settings).filter(([k]) => !DEVICE_KEYS.includes(k)));
  const json = new TextEncoder().encode(JSON.stringify({ app: 'sing', v: 1, stats, settings: shared }));
  if (typeof CompressionStream === 'function') {
    try { return `z${b64(await pipe(json, new CompressionStream('deflate-raw'), Infinity))}`; } catch { /* fall through to plain */ }
  }
  return `j${b64(json)}`;
}

// Returns { stats, settings } cleaned, or throws (NewerData for a newer app's link): the caller
// changes nothing on a throw.
export async function decodeSync(code) {
  must(typeof code === 'string' && code.length > 1 && code.length <= MAX_LINK && /^[zj][\w-]+$/.test(code), 'link');
  const bytes = unb64(code.slice(1));
  let json;
  if (code[0] === 'z') {
    must(typeof DecompressionStream === 'function', 'browser: cannot unpack');
    json = await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_JSON);
  } else json = bytes;
  const p = JSON.parse(new TextDecoder().decode(json));
  must(p?.app === 'sing' && p.v === 1, 'payload');
  const up = upgrade({ stats: p.stats, settings: p.settings ?? {} });
  return { stats: cleanStats(up.stats), settings: cleanSettings(up.settings) };
}

// ---------- saved data versions ----------
// Saved progress carries its schema version in stats.v; a save without one is version 0, the
// unversioned shape. Settings are saved beside stats and migrate with them.
// To change the saved shape: append a pure step { stats, settings } → { stats, settings } to STEPS
// (CURRENT follows its length), and add a test in test.mjs that migrates a fixture of the old shape.
const STEPS = [
  // 0 → 1: today's shape, versioned. The first saves held only days, notes and ear.
  ({ stats, settings }) => ({ stats: { ...fresh(stats), v: 1 }, settings }),
];
export const CURRENT = STEPS.length;
export class NewerData extends Error {}
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export const versionOf = (stats) => (Number.isInteger(stats?.v) && stats.v > 0 ? stats.v : 0);

// Runs the steps from the data's version up to CURRENT, without cleaning. Throws NewerData for a
// save from a newer app, which this version can't read without losing what it doesn't know.
export function upgrade(data) {
  const from = versionOf(data.stats);
  if (from > CURRENT) throw new NewerData(`saved by version ${from}, this app knows ${CURRENT}`);
  if (!isObj(data.stats)) return data; // left for cleanStats to reject
  return STEPS.slice(from).reduce((d, step) => step(d), data);
}

// Keeps what passes cleanStats field by field, then entry by entry inside a map or list, then field
// by field inside an entry, so a bad record costs that record and not the whole save.
// Fields cleanStats doesn't know (a newer feature's) are kept as they are.
const STATS_KEYS = new Set([...Object.keys(fresh()), 'badgeTiers']);
const passes = (k, v) => { try { return cleanStats({ [k]: v })[k]; } catch { return undefined; } };
const safeEntries = (o) => Object.entries(o).filter(([k]) => SAFE_KEY(k));
function salvageField(k, v) {
  const whole = passes(k, v);
  if (whole !== undefined || !(Array.isArray(v) || isObj(v))) return whole;
  if (Array.isArray(v)) return passes(k, v.filter((r) => passes(k, [r]) !== undefined).slice(-MAX));
  const entry = ([e, r]) => {
    if (passes(k, { [e]: r }) !== undefined) return [e, r];
    if (!isObj(r)) return null;
    const inner = Object.fromEntries(safeEntries(r).filter(([f, x]) => passes(k, { [e]: { [f]: x } }) !== undefined));
    return passes(k, { [e]: inner }) !== undefined ? [e, inner] : null;
  };
  return passes(k, Object.fromEntries(safeEntries(v).map(entry).filter(Boolean)));
}
function salvageStats(raw) {
  const out = {};
  for (const [k, v] of safeEntries(isObj(raw) ? raw : {})) {
    if (k === 'v') continue;
    const got = STATS_KEYS.has(k) ? salvageField(k, v) : v;
    if (got !== undefined) out[k] = got;
  }
  return { ...fresh(out), v: CURRENT };
}

// Settings that only this device saves; the shared ones are checked by SETTINGS above.
const LOCAL_SETTINGS = {
  ...SETTINGS,
  micMode: (v) => typeof v === 'string' && v.length <= 16,
  centsOffset: (v) => num(v, -1200, 1200),
  singThr: (v) => num(v, 0, 1),
  hissThr: (v) => num(v, 0, 1),
  setupDone: (v) => typeof v === 'boolean',
  audioLag: (v) => num(v, 0, 5),
  rel: (v) => Number.isInteger(v) && v >= 0 && v < 100,
  beatBpm: (v) => num(v, 20, 400),
};
// Before the first range test: a middle range, marked fresh so the voice test may replace it.
export const DEFAULT_SETTINGS = { low: 48, high: 67, tol: 25, fresh: true };
const valid = (check, v) => { try { return check(v); } catch { return false; } };
function salvageSettings(raw) {
  const out = Object.fromEntries(safeEntries(isObj(raw) ? raw : {}).filter(([k, v]) => !Object.hasOwn(LOCAL_SETTINGS, k) || valid(LOCAL_SETTINGS[k], v)));
  if (out.kShift) out.kShift = { ...out.kShift };
  if (!('low' in out && 'high' in out && out.low < out.high)) Object.assign(out, { low: DEFAULT_SETTINGS.low, high: DEFAULT_SETTINGS.high, fresh: true });
  return { tol: DEFAULT_SETTINGS.tol, ...out };
}

// { stats, settings } from any version up to CURRENT, upgraded and cleaned; never throws on bad
// data (it drops it), only NewerData.
export function migrate(data) {
  const up = upgrade({ stats: isObj(data?.stats) ? data.stats : {}, settings: isObj(data?.settings) ? data.settings : {} });
  return { stats: salvageStats(up.stats), settings: salvageSettings(up.settings) };
}

// Startup. A save from a newer app is shown as far as this version understands it, and `newer`
// tells the caller never to write it back, so updating the app finds it intact.
export function openSave(saved) {
  try { return { ...migrate(saved), newer: false }; } catch (e) {
    if (!(e instanceof NewerData)) throw e;
    return { stats: salvageStats(saved.stats), settings: salvageSettings(saved.settings), newer: true };
  }
}

// Restoring a backup replaces progress and shared settings. This device's calibration stays, and a
// backup without settings keeps this device's settings. Throws on a file without stats, and NewerData.
export function restoreBackup(localSettings, b) {
  if (!isObj(b?.stats)) throw new Error('no stats');
  const m = migrate(b);
  const device = Object.fromEntries(DEVICE_KEYS.filter((k) => k in localSettings).map((k) => [k, localSettings[k]]));
  const shared = isObj(b.settings) ? Object.fromEntries(Object.entries(m.settings).filter(([k]) => !DEVICE_KEYS.includes(k))) : localSettings;
  return { stats: m.stats, settings: { ...shared, ...device } };
}
