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

const lessons = (s) => Object.values(s.lessons);
const maxBreath = (s) => Math.max(0, ...s.breath.map((b) => b[1]));
// Each badge is a ladder: value(s, c) climbs through five steps, Bronze to Diamond (the TIERS below).
// c: facts the app computes, { streak, span, level }
const starred = (s, f) => Object.entries(s.lessons).filter(([id, l]) => f(id) && l.stars > 0).length;
export const BADGES = [
  { id: 'lessons', icon: '🎵', name: 'Student', desc: 'Finish {n} lessons', steps: [1, 5, 10, 20, 28], value: (s) => starred(s, (id) => !id.startsWith('song:')) },
  { id: 'songs', icon: '🎤', name: 'Songbird', desc: 'Sing {n} songs along', steps: [1, 5, 15, 30, 46], value: (s) => starred(s, (id) => /^song:[^:]+$/.test(id)) },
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
// tol in cents, clamped so Easy never accepts a whole half step and Pro stays humanly reachable
export const scaleTol = (tol, diff = 'normal') => Math.round(Math.min(60, Math.max(10, tol * DIFFICULTY[diff].tol)));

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
