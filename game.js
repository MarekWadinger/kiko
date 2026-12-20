// XP, levels, streaks and badges. Pure (no DOM) so test.mjs can check it.

export const GOAL = 100; // XP a day to keep the streak: about one Today session
export const iso = (d = new Date()) => d.toLocaleDateString('sv'); // local YYYY-MM-DD

// Fills in fields missing from older saves; the first version stored only days, notes and ear.
export const fresh = (s = {}) => ({ xp: 0, days: {}, notes: {}, lessons: {}, breath: [], ranges: [], ear: [0, 0], badges: {}, bestCombo: 0, sessions: 0, ...s });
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
