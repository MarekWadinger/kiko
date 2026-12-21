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
// c: facts the app computes, { streak, allDone, span, level }
export const BADGES = [
  { id: 'first-lesson', icon: '🎵', name: 'First lesson', desc: 'Finish any lesson', test: (s) => lessons(s).length > 0 },
  { id: 'first-session', icon: '☀️', name: 'Warmed up', desc: 'Finish a Today session', test: (s) => s.sessions > 0 },
  { id: 'streak-3', icon: '🔥', name: 'On fire', desc: 'A 3-day streak', test: (s, c) => c.streak >= 3 },
  { id: 'streak-7', icon: '🏅', name: 'One week', desc: 'A 7-day streak', test: (s, c) => c.streak >= 7 },
  { id: 'streak-14', icon: '🎄', name: 'Holiday hero', desc: 'A 14-day streak', test: (s, c) => c.streak >= 14 },
  { id: 'stars-3', icon: '⭐', name: 'Three stars', desc: 'Three stars on a lesson', test: (s) => lessons(s).some((l) => l.stars === 3) },
  { id: 'perfect', icon: '💯', name: 'Flawless', desc: '100% on a lesson', test: (s) => lessons(s).some((l) => l.best >= 0.995) },
  { id: 'combo-10', icon: '⚡', name: 'Combo ×10', desc: '10 in-tune notes in a row', test: (s) => s.bestCombo >= 10 },
  { id: 'combo-25', icon: '🌩️', name: 'Combo ×25', desc: '25 in-tune notes in a row', test: (s) => s.bestCombo >= 25 },
  { id: 'breath-20', icon: '🌬️', name: 'Long breath', desc: 'Hiss for 20 seconds', test: (s) => maxBreath(s) >= 20 },
  { id: 'breath-30', icon: '🫁', name: 'Iron lungs', desc: 'Hiss for 30 seconds', test: (s) => maxBreath(s) >= 30 },
  { id: 'ear-25', icon: '👂', name: 'Good ear', desc: '25 ear questions right', test: (s) => s.ear[0] >= 25 },
  { id: 'range-18', icon: '📏', name: 'Octave and a half', desc: 'A range of 18 half steps', test: (s, c) => c.span >= 18 },
  { id: 'range-24', icon: '🎢', name: 'Two octaves', desc: 'A range of 24 half steps', test: (s, c) => c.span >= 24 },
  { id: 'level-5', icon: '🎤', name: 'Chorister', desc: 'Reach level 5', test: (s, c) => c.level >= 5 },
  { id: 'graduate', icon: '👑', name: 'Graduate', desc: 'A star on every lesson', test: (s, c) => c.allDone },
];

// Stamps and returns the badges earned since the last check.
export function newBadges(s, c, d = iso()) {
  const won = BADGES.filter((b) => !s.badges[b.id] && b.test(s, c));
  for (const b of won) s.badges[b.id] = d;
  return won;
}

// Tiers group levels so progress shows from afar: Bronze at level 1, Diamond from level 20.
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
