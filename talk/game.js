// XP, levels, streaks, badges, quests and sync. Pure (no DOM) so test.mjs can check it.
// Texts are English keys; app.js translates them with t() and tn().

export const GOAL = 100; // XP a day to keep the streak: about one Today session
export const iso = (d = new Date()) => d.toLocaleDateString('sv'); // local YYYY-MM-DD

// Fills in fields missing from older saves.
export const fresh = (s = {}) => ({ xp: 0, days: {}, lessons: {}, badges: {}, skills: {}, talks: [], words: 0, clean: 0, fast: 0, sessions: 0, ...s });
export const day = (s, d = iso()) => (s.days[d] ??= { sec: 0 });

export function addXP(s, n, d) {
  s.xp += n;
  const x = day(s, d);
  x.xp = (x.xp ?? 0) + n;
}

// One scored utterance. score 0..1; acc: word accuracy 0..1, or null without speech recognition;
// rate: syllables a second, or null when too short to tell; hits: words said right.
// skill: the course lesson the take belongs to ("sk:4.1"), booked per day in s.skills for
// "Sounds to work on"; days older than SKILL_DAYS drop out of that lesson so it stays small.
// Trends, booked per day as [count, sum] like acc and rate: drop, how many dB the ending faded
// (as dn, drop); tempo, the rate over the target rate (tn, tempo); sib, whether the s and sh
// contrast came out clear (sn, sib: the clear ones). Each is null when the take did not measure it.
export const SKILL_DAYS = 60;

// Speech analyzer takes, newest last: { at: '2026-12-23T10:15:02', lang, score, pace, conf, pause,
// struct } as whole percentages (an area is null when it couldn't be measured) and fill, the filler
// count (null without a transcript). Only the last TALKS_MAX are kept.
export const TALKS_MAX = 50;
const TALK_AREAS = ['pace', 'conf', 'pause', 'struct'];
export function recordTalk(s, { at, lang, score, pace = null, conf = null, pause = null, struct = null, fill = null }) {
  const pc = (x) => (x === null ? null : Math.round(x * 100));
  s.talks = [...(s.talks ?? []), { at, lang, score, pace: pc(pace), conf: pc(conf), pause: pc(pause), struct: pc(struct), fill }].slice(-TALKS_MAX);
}
// The previous take in this language, to compare with ("+8 vs last time").
export const lastTalk = (s, lang) => (s.talks ?? []).findLast((x) => x.lang === lang) ?? null;
export function recordTake(s, { score, acc = null, rate = null, hits = 0, skill = null, drop = null, tempo = null, sib = null }, d) {
  const x = day(s, d);
  if (skill) {
    const dk = d ?? iso(), m = (s.skills ??= {})[skill] ??= {}, e = m[dk] ??= { n: 0, sum: 0 };
    e.n++;
    e.sum += score;
    const old = new Date(`${dk}T12:00`);
    old.setDate(old.getDate() - SKILL_DAYS);
    const cut = iso(old);
    for (const k of Object.keys(m)) if (k < cut) delete m[k];
  }
  x.n = (x.n ?? 0) + 1;
  x.sum = (x.sum ?? 0) + score;
  if (acc !== null) {
    x.an = (x.an ?? 0) + 1;
    x.acc = (x.acc ?? 0) + acc;
    if (acc >= 0.999) { x.clean = (x.clean ?? 0) + 1; s.clean++; }
  }
  if (rate !== null) { x.rn = (x.rn ?? 0) + 1; x.rate = (x.rate ?? 0) + rate; }
  if (drop !== null) { x.dn = (x.dn ?? 0) + 1; x.drop = (x.drop ?? 0) + drop; }
  if (tempo !== null) { x.tn = (x.tn ?? 0) + 1; x.tempo = (x.tempo ?? 0) + tempo; }
  if (sib !== null) { x.sn = (x.sn ?? 0) + 1; x.sib = (x.sib ?? 0) + (sib ? 1 : 0); }
  x.words = (x.words ?? 0) + hits;
  s.words += hits;
}

const TITLES = ['Fledgling', 'Whisperer', 'Storyteller', 'Announcer', 'Reciter', 'Presenter', 'Speaker', 'Actor', 'Diction master', 'Golden voice'];
const need = (level) => 50 * level * (level - 1); // XP to reach a level: 0, 100, 300, 600, 1000…
export function levelOf(xp) {
  let level = 1;
  while (need(level + 1) <= xp) level++;
  return { level, title: TITLES[Math.min(level, TITLES.length) - 1], from: need(level), to: need(level + 1) };
}

const done = (x) => (x?.xp ?? 0) >= GOAL;
export function streak(s, today = new Date()) {
  const d = new Date(today);
  if (!done(s.days[iso(d)])) d.setDate(d.getDate() - 1); // today not done yet doesn't break it
  let n = 0;
  while (done(s.days[iso(d)])) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function bestStreak(s) {
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(s.days).filter((k) => done(s.days[k])).sort()) {
    const t = Date.parse(k); // UTC midnight, so consecutive days are exactly 86 400 000 ms apart
    run = prev !== null && t - prev === 864e5 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

// Lesson ids carry their course: "sk:3.2", "en:7.1"; free practice uses "tw:sk:strc" and the like.
const lessons = (s) => Object.entries(s.lessons).filter(([id]) => /^(sk|en):\d/.test(id)).map(([, l]) => l);
const minutes = (s) => Math.floor(Object.values(s.days).reduce((a, d) => a + (d.sec ?? 0), 0) / 60);
// Each badge is a ladder: value(s, c) climbs through five steps, Bronze to Diamond (the TIERS below).
// c: facts the app computes, { streak, level }. one and desc are tn() keys for n = 1 and otherwise.
export const BADGES = [
  { id: 'lessons', icon: '🎓', name: 'Student', one: 'Finish {n} lesson', desc: 'Finish {n} lessons', steps: [1, 5, 10, 20, 30], value: (s) => lessons(s).filter((l) => l.stars > 0).length },
  { id: 'sessions', icon: '☀️', name: 'Warmed up', one: 'Finish {n} Today session', desc: 'Finish {n} Today sessions', steps: [1, 5, 14, 30, 60], value: (s) => s.sessions },
  { id: 'streak', icon: '🔥', name: 'On fire', one: 'A {n}-day streak', desc: 'A {n}-day streak', steps: [3, 7, 14, 30, 60], value: (s, c) => Math.max(c.streak, bestStreak(s)) },
  { id: 'stars', icon: '⭐', name: 'Three stars', one: 'Three stars on {n} lesson', desc: 'Three stars on {n} lessons', steps: [1, 5, 10, 20, 30], value: (s) => lessons(s).filter((l) => l.stars === 3).length },
  { id: 'clean', icon: '💯', name: 'Flawless', one: '{n} sentence without a slip', desc: '{n} sentences without a slip', steps: [1, 10, 30, 100, 250], value: (s) => s.clean },
  { id: 'words', icon: '🗣️', name: 'Well spoken', one: 'Say {n} word clearly', desc: 'Say {n} words clearly', steps: [50, 200, 500, 1500, 5000], value: (s) => s.words },
  { id: 'fast', icon: '🌀', name: 'Twister', one: 'A tongue twister at {n} syllable a second', desc: 'A tongue twister at {n} syllables a second', steps: [3, 4, 5, 6, 7], value: (s) => s.fast },
  { id: 'minutes', icon: '⏱️', name: 'Stamina', one: 'Practise for {n} minute', desc: 'Practise for {n} minutes', steps: [10, 30, 60, 180, 600], value: minutes },
  { id: 'level', icon: '👑', name: 'Rising star', one: 'Reach level {n}', desc: 'Reach level {n}', steps: [3, 5, 10, 15, 20], value: (s, c) => c.level },
];
// How far a badge has climbed: 0 none, 1 Bronze … 5 Diamond.
export const badgeTier = (b, s, c) => b.steps.filter((n) => b.value(s, c) >= n).length;

// Stamps and returns the tiers reached since the last check: [{ ...badge, tier }].
export function newBadges(s, c, d = iso()) {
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
  return won;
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

// Difficulty scales the tempo targets, and pays more XP for faster ones.
export const DIFFICULTY = {
  easy: { name: 'Easy', rate: 0.85, xp: 0.75, about: 'Tempo targets 15% slower.' },
  normal: { name: 'Normal', rate: 1, xp: 1, about: 'The standard targets of each lesson.' },
  hard: { name: 'Hard', rate: 1.15, xp: 1.25, about: 'Tempo targets 15% faster, 25% more XP.' },
};

// Three quests a day, picked from the date so they're the same on every device and all day.
const QUEST_POOL = [
  { id: 'xp', text: 'Earn 60 XP', goal: 60, of: (d) => d.xp ?? 0 },
  { id: 'lessons', text: 'Finish 2 lessons', goal: 2, of: (d) => d.lessons ?? 0 },
  { id: 'tw', text: 'Say 2 tongue twisters', goal: 2, of: (d) => d.tw ?? 0 },
  { id: 'words', text: 'Say 40 words clearly', goal: 40, of: (d) => d.words ?? 0 },
  { id: 'clean', text: 'Say 3 sentences without a slip', goal: 3, of: (d) => d.clean ?? 0 },
  { id: 'warm', text: 'Do a warm-up', goal: 1, of: (d) => d.warm ?? 0 },
  { id: 'minutes', text: 'Practise for 5 minutes', goal: 300, of: (d) => d.sec ?? 0, show: (v) => `${Math.floor(v / 60)} / 5 min` },
];
export const CHEST_XP = 50;
export function dailyQuests(dateIso) {
  let h = [...dateIso].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const pool = [...QUEST_POOL], out = [];
  while (out.length < 3) { out.push(pool.splice(h % pool.length, 1)[0]); h = Math.floor(h / 7) + 13; }
  return out;
}
export const questsDone = (qs, d) => qs.every((q) => q.of(d) >= q.goal);

// ---------- sync between devices ----------
// Two devices never see each other's counters, so a merge can't add them without double counting
// when the same progress comes back. Every rule below is a max or a union instead: merging twice,
// or A→B then B→A, gives the same result (idempotent and commutative).

const SAFE_KEY = (k) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const DATE = /^\d{4}-\d\d-\d\d$/;
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const sumXP = (days) => Object.values(days).reduce((s, d) => s + (d.xp ?? 0), 0);
// Counters that belong together, [count, sum]: take the pair with more samples, then the larger sum.
const PAIRS = [['n', 'sum'], ['an', 'acc'], ['rn', 'rate'], ['dn', 'drop'], ['tn', 'tempo'], ['sn', 'sib']];
const pick = (a, b, n, sum) => ((a?.[n] ?? 0) !== (b?.[n] ?? 0) ? ((a?.[n] ?? 0) > (b?.[n] ?? 0) ? a : b) : (a?.[sum] ?? 0) >= (b?.[sum] ?? 0) ? a : b);

function mergeDay(a = {}, b = {}) {
  const out = {}, paired = new Set(PAIRS.flat());
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === 'chest') { if (a.chest || b.chest) out.chest = true; continue; }
    if (paired.has(k)) continue;
    out[k] = Math.max(a[k] ?? 0, b[k] ?? 0);
  }
  for (const [n, sum] of PAIRS) {
    const p = pick(a, b, n, sum);
    if (p[n] !== undefined) { out[n] = p[n]; out[sum] = p[sum] ?? 0; }
  }
  return out;
}

const mergeMap = (a, b, f) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map((k) => [k, f(a[k], b[k])]));

// XP is the sum of the merged days plus the larger of the two devices' XP not tied to any day,
// so it can never count a day twice.
export function mergeStats(a, b) {
  a = fresh(a); b = fresh(b);
  const days = mergeMap(a.days, b.days, mergeDay);
  const loose = Math.max(0, a.xp - sumXP(a.days), b.xp - sumXP(b.days));
  return {
    ...a, // keeps this device's fields that sync doesn't know about
    xp: Math.round((sumXP(days) + loose) * 1000) / 1000,
    days,
    // Per field max: lesson stars and bests, and each twister rung's stars, best score, best rate and
    // capped count of good takes (bookTwister in course.js).
    lessons: mergeMap(a.lessons, b.lessons, (x = {}, y = {}) => mergeMap(x, y, (p, q) => Math.max(p ?? 0, q ?? 0))),
    // Per lesson and day, the [n, sum] pair with more takes, like the day tallies above.
    skills: mergeMap(a.skills, b.skills, (x = {}, y = {}) => mergeMap(x, y, (p, q) => { const w = pick(p, q, 'n', 'sum'); return { n: w.n, sum: w.sum }; })),
    // A badge earned on either device stays earned, dated by whichever device got it first.
    badges: mergeMap(a.badges, b.badges, (x, y) => (x && y ? (x < y ? x : y) : x ?? y)),
    words: Math.max(a.words, b.words),
    clean: Math.max(a.clean, b.clean),
    fast: Math.max(a.fast, b.fast),
    sessions: Math.max(a.sessions, b.sessions),
    // A take is the same take on both devices when its time and language match.
    talks: [...new Map([...a.talks, ...b.talks].map((x) => [`${x.at} ${x.lang}`, x])).values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0)).slice(-TALKS_MAX),
  };
}

// Settings that stay with each device: the microphone mode, and the speech recognition choice
// (it depends on the browser, and Safari's may send audio to Apple).
export const DEVICE_KEYS = ['micMode', 'asr', 'asrSeen'];
// This device keeps its own choices; it only fills gaps.
export function mergeSettings(local, remote) {
  const out = { ...local };
  for (const [k, v] of Object.entries(remote)) if (!DEVICE_KEYS.includes(k) && !(k in local)) out[k] = v;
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
const must = (ok, what) => { if (!ok) throw new Error(`bad ${what}`); };

export function cleanStats(raw) {
  const s = Object.fromEntries(obj(raw, 64));
  const out = {};
  if ('xp' in s) { must(num(s.xp, 0, 1e9), 'xp'); out.xp = s.xp; }
  out.days = Object.fromEntries(obj(s.days ?? {}, MAX).map(([k, d]) => {
    must(DATE.test(k), 'day');
    const day = Object.fromEntries(obj(d, 32).map(([f, v]) => {
      must(/^[a-z]\w{0,15}$/i.test(f) && (f === 'chest' ? typeof v === 'boolean' : num(v, -1e7, 1e7)), 'day field');
      return [f, v];
    }));
    // The trend charts divide by these counts, and a clear-contrast count can never pass its takes.
    for (const n of ['dn', 'tn', 'sn']) if (n in day) must(Number.isInteger(day[n]) && day[n] >= 0, 'trend count');
    if ('sib' in day) must(day.sib >= 0 && day.sib <= (day.sn ?? 0), 'trend sib');
    return [k, day];
  }));
  out.lessons = Object.fromEntries(obj(s.lessons ?? {}, MAX).map(([k, l]) => {
    must(/^[\w:.-]{1,80}$/.test(k), 'lesson id');
    return [k, Object.fromEntries(obj(l, 32).map(([f, v]) => { must(/^[a-z]\w{0,15}$/i.test(f) && num(v, 0, 1e7), 'lesson'); return [f, v]; }))];
  }));
  out.skills = Object.fromEntries(obj(s.skills ?? {}, MAX).map(([k, m]) => {
    must(/^[\w:.-]{1,80}$/.test(k), 'skill id');
    return [k, Object.fromEntries(obj(m, MAX).map(([d, e]) => {
      must(DATE.test(d) && num(e?.n, 1, 1e6) && num(e?.sum, 0, e.n), 'skill day');
      return [d, { n: e.n, sum: e.sum }];
    }))];
  }));
  out.badges = Object.fromEntries(obj(s.badges ?? {}, 256).map(([k, v]) => { must(/^[a-z]{1,16}(:\d)?$/.test(k) && typeof v === 'string' && v.length <= 32, 'badge'); return [k, v]; }));
  for (const k of ['words', 'clean', 'fast', 'sessions']) if (k in s) { must(num(s[k], 0, 1e7), k); out[k] = s[k]; }
  if ('talks' in s) {
    must(Array.isArray(s.talks) && s.talks.length <= TALKS_MAX, 'talks');
    const pcOk = (v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 100);
    out.talks = s.talks.map((x) => {
      must(x && typeof x.at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(x.at) && ['sk', 'en'].includes(x.lang) && pcOk(x.score) && x.score !== null
        && TALK_AREAS.every((k) => pcOk(x[k] ?? null)) && (x.fill === null || x.fill === undefined || (Number.isInteger(x.fill) && x.fill >= 0 && x.fill <= 1000)), 'talk');
      return { at: x.at, lang: x.lang, score: x.score, ...Object.fromEntries(TALK_AREAS.map((k) => [k, x[k] ?? null])), fill: x.fill ?? null };
    });
  }
  return fresh(out);
}

const SETTINGS = {
  diff: (v) => Object.hasOwn(DIFFICULTY, v),
};
// Unknown and device settings are dropped rather than rejected, so a newer app's link still works.
export function cleanSettings(raw) {
  const out = {};
  for (const [k, v] of obj(raw, 64)) if (Object.hasOwn(SETTINGS, k) && SETTINGS[k](v)) out[k] = v;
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
  const json = new TextEncoder().encode(JSON.stringify({ app: 'hovor', v: 1, stats, settings: shared }));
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
  must(p?.app === 'hovor' && p.v === 1, 'payload');
  const up = upgrade({ stats: p.stats, settings: p.settings ?? {} });
  return { stats: cleanStats(up.stats), settings: cleanSettings(up.settings) };
}

// ---------- saved data versions ----------
// Saved progress carries its schema version in stats.v; a save without one is version 0, the
// unversioned shape. Settings are saved beside stats and migrate with them.
// To change the saved shape: append a pure step { stats, settings } → { stats, settings } to STEPS
// (CURRENT follows its length), and add a test in test.mjs that migrates a fixture of the old shape.
const STEPS = [
  // 0 → 1: today's shape, versioned. Older saves lack skills, talks and other later fields.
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
const STATS_KEYS = new Set(Object.keys(fresh()));
const passes = (k, v) => { try { return cleanStats({ [k]: v })[k]; } catch { return undefined; } };
const safeEntries = (o) => Object.entries(o).filter(([k]) => SAFE_KEY(k));
function salvageField(k, v) {
  const whole = passes(k, v);
  if (whole !== undefined || !(Array.isArray(v) || isObj(v))) return whole;
  if (Array.isArray(v)) return passes(k, v.filter((r) => passes(k, [r]) !== undefined).slice(-TALKS_MAX));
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
  asr: (v) => typeof v === 'boolean',
  asrSeen: (v) => typeof v === 'boolean',
};
const salvageSettings = (raw) => Object.fromEntries(safeEntries(isObj(raw) ? raw : {}).filter(([k, v]) => !Object.hasOwn(LOCAL_SETTINGS, k) || LOCAL_SETTINGS[k](v)));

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

// Restoring a backup replaces progress and shared settings. This device's microphone and speech
// recognition choices stay, and a backup without settings keeps this device's settings.
// Throws on a file without stats, and NewerData.
export function restoreBackup(localSettings, b) {
  if (!isObj(b?.stats)) throw new Error('no stats');
  const m = migrate(b);
  const device = Object.fromEntries(DEVICE_KEYS.filter((k) => k in localSettings).map((k) => [k, localSettings[k]]));
  const shared = isObj(b.settings) ? Object.fromEntries(Object.entries(m.settings).filter(([k]) => !DEVICE_KEYS.includes(k))) : localSettings;
  return { stats: m.stats, settings: { ...shared, ...device } };
}
