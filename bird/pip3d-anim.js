// Kiko's animations as data: one clip per mood (looping) and per one-shot action.
// They only name joints and channels from the model contract (see pip3d-model.js and
// pip3d-rig.js), so a new model with the same joints plays them unchanged.
//
// clip = {
//   dur      seconds; a mood loops over it, an action ends after it
//   tracks   { '<joint>.<channel>': [[t, value, ease?], ...] or { keys, period, delay } }
//            ease is the curve into that key: lin in out io (default) sine back step
//   fx       overlays to show: notes sparkles ask tear confetti
//   still    (moods) the moment shown when the user prefers reduced motion
//   mood     (actions) how much of the mood keeps playing underneath, 0..1 (default 0)
// }
// Actions must end at value 0 on every track, so the mood can take over without a jump.

const loop = (period, keys) => ({ period, keys });
const breathe = (period, amp) => ({
  'body.sy': loop(period, [[0, 0], [period / 2, amp, 'sine'], [period, 0, 'sine']]),
  'body.sx': loop(period, [[0, 0], [period / 2, amp * 0.5, 'sine'], [period, 0, 'sine']]),
  'body.sz': loop(period, [[0, 0], [period / 2, amp * 0.5, 'sine'], [period, 0, 'sine']]),
});
const flapping = (period, lo, hi) => loop(period, [[0, lo], [period / 2, hi, 'sine'], [period, lo, 'sine']]);

export const MOODS = {
  // Breathes; glances left and right, cocks its head the way Kiko does and flicks its tail.
  idle: {
    dur: 8, still: 0,
    tracks: {
      ...breathe(3.2, 0.025),
      'head.ry': [[0, 0], [1.2, 0], [1.45, 24, 'out'], [2.6, 24], [2.85, 0], [5.0, 0], [5.25, -20, 'out'], [6.2, -20], [6.45, 0], [8, 0]],
      'head.rz': [[0, 0], [3.3, 0], [3.6, 15, 'back'], [4.5, 15], [4.8, 0], [8, 0]],
      'head.rx': [[0, 0], [3.3, 0], [3.6, -8], [4.5, -8], [4.8, 0], [8, 0]],
      'tail.rx': [[0, 0], [2.0, 0], [2.12, 24, 'out'], [2.35, -4], [2.55, 0], [6.9, 0], [7.02, 26, 'out'], [7.25, -5], [7.45, 0], [8, 0]],
      'wings.rz': [[0, 0], [2.0, 0], [2.1, 6], [2.35, 0], [8, 0]],
    },
  },
  // Chats: small nods on the syllables, the head rocks side to side and the near wing gestures
  // now and then. mascot.js opens and closes the beak in a speaking rhythm (or from the voice).
  talk: {
    dur: 3.2, still: 0.9,
    tracks: {
      ...breathe(1.6, 0.02),
      'head.rx': loop(0.4, [[0, -3], [0.2, 3, 'sine'], [0.4, -3, 'sine']]),
      'head.rz': loop(3.2, [[0, -8], [1.6, 8, 'sine'], [3.2, -8, 'sine']]),
      'head.ry': loop(3.2, [[0, 6], [0.8, 12, 'sine'], [2.0, -4, 'sine'], [3.2, 6, 'sine']]),
      'body.ty': loop(0.4, [[0, 0], [0.2, 0.012, 'sine'], [0.4, 0, 'sine']]),
      'body.rz': loop(3.2, [[0, -2], [1.6, 2, 'sine'], [3.2, -2, 'sine']]),
      'wingL.ry': [[0, 0], [0.5, 0], [0.75, 24, 'out'], [1.6, 24], [1.9, 0], [3.2, 0]],
      'wingL.rz': [[0, 0], [0.5, 0], [0.75, 34, 'out'], [1.0, 24], [1.25, 34], [1.6, 26], [1.9, 0], [3.2, 0]],
      'tail.ry': loop(1.6, [[0, -6], [0.8, 6, 'sine'], [1.6, -6, 'sine']]),
    },
  },
  // Bobs to the beat with the beak raised; the near wing keeps time. The voice opens the beak.
  sing: {
    dur: 1.6, still: 0.4, fx: ['notes'],
    tracks: {
      'body.ty': loop(0.8, [[0, 0], [0.4, 0.035, 'sine'], [0.8, 0, 'sine']]),
      'body.sy': loop(0.8, [[0, 0], [0.4, 0.03, 'sine'], [0.8, 0, 'sine']]),
      'head.rx': loop(1.6, [[0, -14], [0.8, -22, 'sine'], [1.6, -14, 'sine']]),
      'head.rz': loop(1.6, [[0, -7], [0.8, 7, 'sine'], [1.6, -7, 'sine']]),
      'wingL.rz': loop(0.8, [[0, 2], [0.4, 22, 'sine'], [0.8, 2, 'sine']]),
      'wingL.ry': [[0, 12]],
      'tail.ry': loop(1.6, [[0, -10], [0.8, 10, 'sine'], [1.6, -10, 'sine']]),
      'tail.rx': loop(0.8, [[0, 4], [0.4, 12, 'sine'], [0.8, 4, 'sine']]),
    },
  },
  // Bounces on the spot flapping, eyes squeezed into happy arcs, bobbing the head the way a happy
  // lovebird does.
  happy: {
    dur: 1, still: 0.5, fx: ['sparkles'],
    tracks: {
      'root.ty': [[0, 0], [0.14, 0], [0.38, 0.22, 'out'], [0.56, 0.24], [0.8, 0, 'in'], [1, 0]],
      'root.sy': [[0, 0], [0.12, -0.1], [0.34, 0.07], [0.56, 0], [0.8, 0], [0.88, -0.08], [1, 0]],
      'root.sx': [[0, 0], [0.12, 0.06], [0.34, -0.035], [0.56, 0], [0.8, 0], [0.88, 0.05], [1, 0]],
      'root.sz': [[0, 0], [0.12, 0.06], [0.34, -0.035], [0.56, 0], [0.8, 0], [0.88, 0.05], [1, 0]],
      'wings.ry': [[0, 70]],
      'wings.rz': flapping(0.25, 10, 75),
      'legs.rx': [[0, 0], [0.3, 0], [0.45, 30], [0.65, 30], [0.8, 0], [1, 0]],
      'head.rx': loop(0.25, [[0, -12], [0.12, -4, 'sine'], [0.25, -12, 'sine']]),
      'head.ty': loop(0.25, [[0, 0], [0.12, -0.045, 'sine'], [0.25, 0, 'sine']]),
      'tail.rx': flapping(0.5, -4, 16),
      'eyes.joy': [[0, 1]],
      beak: [[0, 0.55]],
    },
  },
  // Slumps, beak down, wings and tail hang, heavy slanted lids; a slow sigh.
  sad: {
    dur: 4, still: 0, fx: ['tear'],
    tracks: {
      ...breathe(4, 0.035),
      'root.sy': [[0, -0.04]],
      'root.sx': [[0, 0.02]],
      'root.sz': [[0, 0.02]],
      'body.rx': [[0, 6]],
      'head.rx': loop(4, [[0, 22], [2, 26, 'sine'], [4, 22, 'sine']]),
      'head.ty': [[0, -0.03]],
      'head.ry': loop(4, [[0, -6], [2, 6, 'sine'], [4, -6, 'sine']]),
      'wings.rz': [[0, -2]],
      'wings.rx': [[0, -4]],
      'tail.rx': [[0, -20]],
      'eyes.lid': [[0, 0.42]],
      'eyes.tilt': [[0, 0.55]],
    },
  },
  // Fluffed up and sleepy, as Kiko sits on the perch: round and wide, head sunk and tilted, eyes
  // half shut, breathing slowly.
  cozy: {
    dur: 5, still: 0,
    tracks: {
      ...breathe(5, 0.03),
      'root.sx': [[0, 0.07]],
      'root.sz': [[0, 0.07]],
      'root.sy': [[0, -0.05]],
      'head.ty': [[0, -0.06]],
      'head.rz': loop(5, [[0, 14], [2.5, 19, 'sine'], [5, 14, 'sine']]),
      'head.rx': [[0, 6]],
      'wings.rz': [[0, -2]],
      'tail.rx': [[0, -6]],
      'eyes.lid': loop(5, [[0, 0.55], [2.5, 0.68, 'sine'], [5, 0.55, 'sine']]),
    },
  },
  // Cross, cartoon style, as Kiko squares up to the rubber duck: leaning in, head low and forward,
  // wings flared out in short flapping bursts, the beak gaping and snapping with quick pecks at the air, eyes narrowed and
  // feathers ruffled, with a little anger mark.
  angry: {
    dur: 1.6, still: 0.8, fx: ['mad'],
    tracks: {
      'body.rx': [[0, 14]],
      'head.rx': [[0, -4]],
      'head.ty': [[0, -0.03]],
      'head.tz': [[0, 0.03], [0.2, 0.03], [0.3, 0.09, 'out'], [0.42, 0.03], [0.55, 0.09, 'out'], [0.67, 0.03], [1.6, 0.03]],
      'root.tz': [[0, 0], [0.2, 0], [0.3, 0.04, 'out'], [0.42, 0], [0.55, 0.04, 'out'], [0.67, 0], [1.6, 0]],
      // A threatening gape held open, snapping shut and wide again with each lunge.
      beak: [[0, 1.3], [0.2, 1.3], [0.25, 0.1, 'in'], [0.32, 1.7, 'out'], [0.42, 1.3], [0.5, 0.1, 'in'], [0.57, 1.7, 'out'], [0.67, 1.3],
        [1.05, 1.3], [1.1, 0.1, 'in'], [1.17, 1.6, 'out'], [1.3, 1.3], [1.6, 1.3]],
      // The jaw drops as well as swinging open, so the gape shows below the hook from any side.
      'beakLo.ty': [[0, -0.035], [0.2, -0.035], [0.25, 0, 'in'], [0.32, -0.05, 'out'], [0.42, -0.035], [0.5, 0, 'in'], [0.57, -0.05, 'out'], [0.67, -0.035],
        [1.05, -0.035], [1.1, 0, 'in'], [1.17, -0.05, 'out'], [1.3, -0.035], [1.6, -0.035]],
      'wings.ry': [[0, 55]],
      'wings.rz': [[0, 30], [0.8, 30], ...[0, 1, 2].flatMap((i) => [[0.88 + i * 0.16, 72, 'sine'], [0.96 + i * 0.16, 30, 'sine']]), [1.6, 30]],
      'root.sx': loop(0.16, [[0, 0.03], [0.08, 0.05, 'sine'], [0.16, 0.03, 'sine']]),
      'root.sz': loop(0.16, [[0, 0.03], [0.08, 0.05, 'sine'], [0.16, 0.03, 'sine']]),
      'tail.rx': [[0, 12]],
      'tail.ry': loop(0.4, [[0, -8], [0.2, 8, 'sine'], [0.4, -8, 'sine']]),
      'eyes.lid': [[0, 0.18]],
      'eyes.tilt': [[0, -0.9]],
    },
  },
  // Asleep as Kiko sleeps on the perch: fluffed round, leaning back, head turned over the shoulder and
  // tucked into the back feathers, eyes shut, standing on one foot with the other drawn up into the
  // belly feathers. mascot.js adds the odd dream chirp.
  sleep: {
    dur: 6, still: 0, fx: ['dream'],
    tracks: {
      ...breathe(6, 0.035),
      'root.sx': [[0, 0.08]],
      'root.sz': [[0, 0.08]],
      'root.sy': [[0, -0.04]],
      'root.tx': [[0, 0.03]],
      'body.rx': [[0, -9]],
      'head.ry': [[0, 150]],
      'head.rx': loop(6, [[0, 22], [3, 25, 'sine'], [6, 22, 'sine']]),
      'head.rz': [[0, -8]],
      'head.ty': [[0, -0.04]],
      'legR.ty': [[0, 0.2]],
      'legR.rx': [[0, 25]],
      'wings.rz': [[0, -2]],
      'tail.rx': [[0, -4]],
      'eyes.lid': [[0, 1]],
    },
  },
  // Head cocked up and to one side, a "?" bobs; the tail flicks while it ponders.
  think: {
    dur: 2.4, still: 0, fx: ['ask'],
    tracks: {
      ...breathe(2.4, 0.02),
      'head.rz': loop(2.4, [[0, 17], [1.2, 21, 'sine'], [2.4, 17, 'sine']]),
      'head.rx': [[0, -16]],
      'head.ry': [[0, 14]],
      'eyes.lid': [[0, 0.18]],
      'tail.rx': [[0, 0], [1.6, 0], [1.72, 22, 'out'], [1.95, -3], [2.15, 0], [2.4, 0]],
      'wingL.rz': [[0, 4]],
    },
  },
  // Near wing raised high and turned to show its fanned feathers, waving hello.
  wave: {
    dur: 0.84, still: 0.42,
    tracks: {
      'wingL.ry': [[0, 40]],
      'wingL.rz': loop(0.84, [[0, 78], [0.42, 122, 'sine'], [0.84, 78, 'sine']]),
      'head.rz': [[0, 9]],
      'head.rx': [[0, -7]],
      'head.ry': [[0, 8]],
      'body.rz': loop(0.84, [[0, -2], [0.42, 2, 'sine'], [0.84, -2, 'sine']]),
      'tail.ry': loop(0.84, [[0, -8], [0.42, 8, 'sine'], [0.84, -8, 'sine']]),
      beak: [[0, 0.3]],
    },
  },
};

// Squash, jump to height h (rising till up, landing at down), squash again: the base of every hop.
const jump = (t0, up, hang, down, h) => ({
  'root.ty': [[0, 0], [t0, 0], [up, h, 'out'], [hang, h * 1.04, 'sine'], [down, 0, 'in']],
  'root.sy': [[0, 0], [t0, -0.13], [t0 + (up - t0) * 0.6, 0.09, 'out'], [up, 0], [down, 0], [down + 0.08, -0.11, 'out'], [down + 0.22, 0.02], [down + 0.3, 0]],
  'root.sx': [[0, 0], [t0, 0.08], [t0 + (up - t0) * 0.6, -0.05, 'out'], [up, 0], [down, 0], [down + 0.08, 0.07, 'out'], [down + 0.22, -0.01], [down + 0.3, 0]],
  'root.sz': [[0, 0], [t0, 0.08], [t0 + (up - t0) * 0.6, -0.05, 'out'], [up, 0], [down, 0], [down + 0.08, 0.07, 'out'], [down + 0.22, -0.01], [down + 0.3, 0]],
  'legs.rx': [[0, 0], [t0 + 0.05, 0], [up, 32], [hang, 32], [down, 0]],
});
const env = (a, b, c, d, v) => [[0, 0], [a, 0], [b, v], [c, v], [d, 0]];

// Sings along to music in its headphones: the sing bob with happy closed eyes.
MOODS.groove = { ...MOODS.sing, tracks: { ...MOODS.sing.tracks, 'eyes.joy': [[0, 1]] } };

export const ACTIONS = {
  hop: {
    dur: 0.75,
    tracks: {
      ...jump(0.11, 0.32, 0.43, 0.6, 0.32),
      'wings.ry': env(0.1, 0.28, 0.45, 0.62, 60),
      'wings.rz': env(0.1, 0.28, 0.45, 0.62, 55),
      'head.rx': env(0.05, 0.3, 0.45, 0.65, -10),
      'tail.rx': env(0.05, 0.3, 0.45, 0.65, 18),
    },
  },
  // Lovebirds beat their wings fast: about ten beats a second, cartoon style, with whoosh marks.
  flap: {
    dur: 1.3, fx: ['whoosh'],
    tracks: {
      'root.ty': [[0, 0], [0.12, 0], [0.4, 0.2, 'out'], [0.7, 0.24, 'sine'], [1.0, 0.2, 'sine'], [1.2, 0, 'in'], [1.3, 0]],
      'root.sy': [[0, 0], [0.12, -0.08], [0.3, 0.03], [0.45, 0], [1.2, 0], [1.25, -0.06], [1.3, 0]],
      'legs.rx': env(0.15, 0.4, 1.0, 1.2, 30),
      'wings.ry': env(0, 0.15, 1.1, 1.3, 70),
      'wings.rz': loop(0.1, [[0, 0], [0.05, 85, 'sine'], [0.1, 0, 'sine']]),
      'tail.rx': loop(0.1, [[0, 0], [0.05, 10, 'sine'], [0.1, 0, 'sine']]),
      'body.ty': loop(0.1, [[0, 0], [0.05, 0.018, 'sine'], [0.1, 0, 'sine']]),
      'head.rx': env(0.1, 0.3, 1.0, 1.25, -10),
    },
  },
  wave: {
    dur: 1.7, mood: 0.3,
    tracks: {
      'wingL.ry': env(0, 0.25, 1.4, 1.7, 40),
      'wingL.rz': [[0, 0], [0.3, 85, 'out'], [0.48, 125], [0.66, 85], [0.84, 125], [1.02, 85], [1.2, 120], [1.38, 85], [1.7, 0]],
      'head.rz': env(0, 0.3, 1.4, 1.7, 10),
      'head.ry': env(0, 0.3, 1.4, 1.7, 10),
      'head.rx': env(0, 0.3, 1.4, 1.7, -8),
      'body.rz': env(0, 0.3, 1.4, 1.7, -3),
      beak: env(0.1, 0.3, 1.3, 1.6, 0.5),
    },
  },
  cheer: {
    dur: 1.5, fx: ['confetti'],
    tracks: {
      ...jump(0.2, 0.55, 0.75, 1.05, 0.48),
      'wings.ry': env(0.1, 0.35, 1.15, 1.4, 80),
      'wings.rz': [[0, 0], [0.35, 120, 'out'], [0.5, 80], [0.65, 125], [0.8, 80], [0.95, 120], [1.4, 0]],
      'head.rx': env(0.1, 0.35, 1.1, 1.4, -16),
      'tail.rx': loop(0.3, [[0, 0], [0.15, 18, 'sine'], [0.3, 0, 'sine']]),
      'eyes.joy': [[0, 0], [0.12, 0, 'step'], [0.14, 1, 'step'], [1.36, 1], [1.38, 0, 'step']],
      beak: env(0.2, 0.4, 1.1, 1.35, 0.7),
    },
  },
  // A full 3D pirouette in the air.
  spin: {
    dur: 1.25,
    tracks: {
      ...jump(0.14, 0.45, 0.62, 0.92, 0.5),
      'root.ry': [[0, 0], [0.16, 0], [0.92, 360, 'io'], [1.25, 360]],
      'wings.ry': env(0.1, 0.35, 0.8, 1.0, 80),
      'wings.rz': env(0.1, 0.35, 0.8, 1.0, 70),
      'tail.rx': env(0.1, 0.35, 0.8, 1.0, 15),
      'head.rx': env(0.1, 0.35, 0.8, 1.0, -10),
      'eyes.joy': [[0, 0], [0.3, 0, 'step'], [0.32, 1, 'step'], [0.9, 1], [0.92, 0, 'step']],
    },
  },
  // Two quick dips of the beak towards you: yes.
  nod: {
    dur: 0.9, mood: 0.5,
    tracks: {
      'head.rx': [[0, 0], [0.2, 26], [0.42, -6], [0.64, 24], [0.9, 0]],
      'head.ty': [[0, 0], [0.2, -0.02], [0.42, 0.01], [0.64, -0.02], [0.9, 0]],
      'body.sy': [[0, 0], [0.2, -0.03], [0.42, 0.01], [0.64, -0.03], [0.9, 0]],
      'body.rx': [[0, 0], [0.2, 5], [0.42, 0], [0.64, 5], [0.9, 0]],
    },
  },
  // Head turned to and fro: no.
  shake: {
    dur: 0.9, mood: 0.5,
    tracks: {
      'head.ry': [[0, 0], [0.15, -32], [0.34, 30], [0.53, -28], [0.72, 22], [0.9, 0]],
      'head.rz': [[0, 0], [0.15, 5], [0.34, -5], [0.53, 5], [0.72, -3], [0.9, 0]],
      'tail.ry': [[0, 0], [0.15, 14], [0.34, -14], [0.53, 12], [0.72, -8], [0.9, 0]],
      'eyes.lid': [[0, 0], [0.2, 0.25], [0.7, 0.25], [0.9, 0]],
    },
  },
  dance: {
    dur: 2.4, fx: ['notes'],
    tracks: {
      'root.tx': [[0, 0], [0.3, -0.14], [0.6, -0.14], [0.9, 0], [1.2, 0], [1.5, 0.14], [1.8, 0.14], [2.1, 0], [2.4, 0]],
      'root.ty': loop(0.6, [[0, 0], [0.15, 0.1, 'out'], [0.3, 0, 'in'], [0.6, 0]]),
      'root.rz': [[0, 0], [0.3, 9], [0.6, 0], [0.9, -9], [1.2, 0], [1.5, -9], [1.8, 0], [2.1, 9], [2.4, 0]],
      'root.ry': [[0, 0], [0.6, 30], [1.2, 0], [1.8, -30], [2.4, 0]],
      'root.sy': loop(0.6, [[0, 0], [0.3, 0], [0.38, -0.08, 'out'], [0.5, 0.02], [0.6, 0]]),
      'head.rz': loop(0.6, [[0, -10], [0.3, 10, 'sine'], [0.6, -10, 'sine']]),
      'head.rx': [[0, 0], [0.3, -12], [2.1, -12], [2.4, 0]],
      'wings.ry': env(0, 0.2, 2.2, 2.4, 70),
      'wingL.rz': [[0, 0], [0.3, 90], [0.6, 10], [0.9, 90], [1.2, 10], [1.5, 90], [1.8, 10], [2.1, 90], [2.4, 0]],
      'wingR.rz': [[0, 0], [0.3, 10], [0.6, 90], [0.9, 10], [1.2, 90], [1.5, 10], [1.8, 90], [2.1, 10], [2.4, 0]],
      'tail.ry': loop(0.3, [[0, -12], [0.15, 12, 'sine'], [0.3, -12, 'sine']]),
      'eyes.joy': [[0, 0], [0.1, 0, 'step'], [0.12, 1, 'step'], [2.28, 1], [2.3, 0, 'step']],
      beak: env(0, 0.2, 2.2, 2.4, 0.6),
    },
  },
  // Swoops in from high on its beak side, flapping, then lands with a squash.
  'fly-in': {
    dur: 1.9, fx: ['whoosh'],
    tracks: {
      'screen.x': [[0, 1.4], [0.6, 0.75, 'lin'], [1.15, 0.12, 'out'], [1.35, 0, 'out']],
      'screen.y': [[0, -1.0], [0.6, -0.6, 'lin'], [1.15, -0.1, 'out'], [1.35, 0, 'in']],
      'screen.fade': [[0, -1], [0.2, 0, 'out']],
      'root.sx': [[0, -0.35], [1.2, 0, 'out'], [1.35, 0], [1.42, 0.12, 'out'], [1.6, -0.02], [1.75, 0]],
      'root.sy': [[0, -0.35], [1.2, 0, 'out'], [1.35, 0], [1.42, -0.15, 'out'], [1.6, 0.04], [1.75, 0]],
      'root.sz': [[0, -0.35], [1.2, 0, 'out'], [1.35, 0], [1.42, 0.12, 'out'], [1.6, -0.02], [1.75, 0]],
      'root.rx': [[0, 22], [1.0, 16], [1.3, -8, 'out'], [1.5, 0]],
      'root.rz': [[0, -10], [1.0, -4], [1.3, 0]],
      'wings.ry': [[0, 75], [1.15, 75], [1.45, 0]],
      // Rapid wingbeats, ten a second with a little body bob on each, then the wings settle as it lands.
      'wings.rz': [...Array.from({ length: 12 }, (_, i) => [[i * 0.1, -10, 'sine'], [i * 0.1 + 0.05, 85, 'sine']]).flat(), [1.2, 20, 'sine'], [1.45, 0]],
      'body.ty': [...Array.from({ length: 12 }, (_, i) => [[i * 0.1, 0, 'sine'], [i * 0.1 + 0.05, 0.02, 'sine']]).flat(), [1.2, 0]],
      'legs.rx': [[0, 45], [1.0, 45], [1.3, 0]],
      'tail.rx': [[0, 18], [1.1, 18], [1.4, -6], [1.6, 0]],
      'head.rx': [[0, -18], [1.1, -10], [1.4, 8], [1.65, 0]],
    },
  },
};
// Kiko's own habits, from the photos; idle plays them now and then (see mascot.js).
Object.assign(ACTIONS, {
  // Neck stretched up tall, chin raised, held a beat; the near wing stretches out and back meanwhile.
  stretch: {
    dur: 2.6, mood: 0.2,
    tracks: {
      'head.ty': env(0.1, 0.55, 1.6, 2.1, 0.09),
      'head.rx': env(0.1, 0.55, 1.6, 2.1, -30),
      'body.sy': env(0.1, 0.55, 1.6, 2.1, 0.06),
      'body.rx': env(0.1, 0.55, 1.6, 2.1, -5),
      'wingL.ry': env(0.6, 0.95, 1.5, 1.9, 55),
      'wingL.rz': env(0.6, 0.95, 1.5, 1.9, 25),
      'tail.rx': env(0.1, 0.55, 1.6, 2.1, -10),
      'eyes.lid': env(0.3, 0.6, 1.5, 1.8, 0.45),
      beak: env(0.5, 0.8, 1.2, 1.5, 0.35),
    },
  },
  // Turns the head back over the shoulder and nibbles the feathers on the back; they fluff a little.
  preen: {
    dur: 3, mood: 0,
    tracks: {
      'head.ry': env(0.1, 0.6, 2.4, 2.9, 145),
      'head.rx': [[0, 0], [0.6, 24], ...[0, 1, 2, 3, 4, 5].flatMap((i) => [[0.8 + i * 0.26, 16, 'sine'], [0.93 + i * 0.26, 26, 'sine']]), [2.4, 22], [2.9, 0]],
      'head.rz': env(0.1, 0.6, 2.4, 2.9, -12),
      beak: [[0, 0], [0.7, 0], ...[0, 1, 2, 3, 4, 5].flatMap((i) => [[0.8 + i * 0.26, 0.35, 'sine'], [0.93 + i * 0.26, 0, 'sine']]), [3, 0]],
      'root.sx': env(0.5, 0.9, 2.3, 2.9, 0.04),
      'root.sz': env(0.5, 0.9, 2.3, 2.9, 0.04),
      'wingL.rz': env(0.5, 0.9, 2.3, 2.8, 8),
      'tail.ry': env(0.6, 1.0, 2.2, 2.8, 10),
      'eyes.lid': env(0.5, 0.7, 2.3, 2.6, 0.35),
    },
  },
  // "Let me look": leans forward and down, the head stretches out and drops below the shoulders,
  // tilted to bring one eye round, with a little curious bob, then comes back up.
  look: {
    dur: 2.6, mood: 0,
    tracks: {
      'body.rx': env(0.05, 0.5, 1.9, 2.4, 22),
      'body.tz': env(0.05, 0.5, 1.9, 2.4, 0.04),
      'head.tz': env(0.05, 0.5, 1.9, 2.4, 0.1),
      'head.ty': [[0, 0], [0.5, -0.09], [0.9, -0.07, 'sine'], [1.2, -0.1, 'sine'], [1.5, -0.075, 'sine'], [1.9, -0.09, 'sine'], [2.4, 0]],
      'head.rx': env(0.05, 0.5, 1.9, 2.4, 14),
      'head.rz': [[0, 0], [0.5, 30, 'back'], [1.2, 34, 'sine'], [1.9, 30, 'sine'], [2.4, 0]],
      'head.ry': env(0.05, 0.5, 1.9, 2.4, 14),
      'tail.rx': env(0.05, 0.5, 1.9, 2.4, 16),
      'wings.rz': env(0.05, 0.5, 1.9, 2.4, 4),
    },
  },
  // "Self love": bows right down and rubs the side of the head along the perch (here the ground line),
  // crown puffed and eyes half shut, a few slow rubs, then sits up and shakes the feathers flat.
  headrub: {
    dur: 4.4, mood: 0,
    tracks: {
      'body.rx': env(0.1, 0.8, 3.0, 3.5, 44),
      'root.sy': env(0.1, 0.8, 3.0, 3.5, -0.08),
      'head.rx': env(0.2, 0.9, 3.0, 3.5, 40),
      'head.rz': env(0.2, 0.9, 3.0, 3.5, 62),
      'head.ty': env(0.2, 0.9, 3.0, 3.5, -0.06),
      'head.tz': [[0, 0], [0.9, 0], ...[0, 1, 2, 3].flatMap((i) => [[1.15 + i * 0.5, 0.06, 'sine'], [1.4 + i * 0.5, -0.04, 'sine']]), [3.0, 0], [4.4, 0]],
      'head.sx': env(0.6, 1.0, 3.0, 3.6, 0.07),
      'head.sy': env(0.6, 1.0, 3.0, 3.6, 0.06),
      'head.sz': env(0.6, 1.0, 3.0, 3.6, 0.05),
      'tail.rx': env(0.1, 0.8, 3.0, 3.5, 28),
      'eyes.lid': env(0.6, 1.0, 3.0, 3.4, 0.55),
      // The feather shake as it sits back up.
      'root.ry': [[0, 0], [3.5, 0], [3.6, 12], [3.7, -12], [3.8, 10], [3.9, -8], [4.0, 5], [4.15, 0], [4.4, 0]],
      'root.sx': [[0, 0], [3.5, 0], [3.6, 0.06], [3.75, 0.02], [3.9, 0.05], [4.15, 0], [4.4, 0]],
      'root.sz': [[0, 0], [3.5, 0], [3.6, 0.06], [3.75, 0.02], [3.9, 0.05], [4.15, 0], [4.4, 0]],
    },
  },
  // The happy lovebird head-bob: quick up-and-down bobs of the head and neck with a little bounce,
  // for a correct answer or to the beat.
  bob: {
    dur: 1.6, mood: 0.4,
    tracks: {
      'head.ty': [[0, 0], ...Array.from({ length: 6 }, (_, i) => [[0.1 + i * 0.22, -0.055, 'sine'], [0.21 + i * 0.22, 0.01, 'sine']]).flat(), [1.6, 0]],
      'head.rx': [[0, 0], ...Array.from({ length: 6 }, (_, i) => [[0.1 + i * 0.22, 10, 'sine'], [0.21 + i * 0.22, -4, 'sine']]).flat(), [1.6, 0]],
      'body.sy': [[0, 0], ...Array.from({ length: 6 }, (_, i) => [[0.1 + i * 0.22, -0.025, 'sine'], [0.21 + i * 0.22, 0.01, 'sine']]).flat(), [1.6, 0]],
      'tail.rx': [[0, 0], ...Array.from({ length: 6 }, (_, i) => [[0.1 + i * 0.22, 8, 'sine'], [0.21 + i * 0.22, 0, 'sine']]).flat(), [1.6, 0]],
    },
  },
  // Curious: a quick snap into the loved 'think' tilt, one eye turned to the viewer, held, then back.
  // Its alt switches sides halfway, and play() picks the alt now and then.
  tilt: {
    dur: 1.9, mood: 0.3,
    tracks: {
      'head.rz': [[0, 0], [0.22, 21, 'back'], [1.4, 19], [1.9, 0]],
      'head.rx': env(0, 0.22, 1.4, 1.9, -16),
      'head.ry': env(0, 0.22, 1.4, 1.9, 14),
      'eyes.lid': env(0, 0.22, 1.4, 1.9, 0.15),
    },
  },
  // Cold: a shake fluffs every feather out at once, "poof", a round ball with the head sunk in and eyes
  // wide open; a shiver, then a second shake snaps the feathers flat again.
  poof: {
    dur: 3.2, mood: 0,
    tracks: {
      fluff: [[0, 0], [0.4, 0], [0.55, 1.1, 'out'], [0.65, 1], [1.9, 1], [2.05, 0.9], [2.4, 0, 'out'], [3.2, 0]],
      'root.sx': [[0, 0], [0.4, 0], [0.55, 0.17, 'back'], [1.9, 0.16], [2.4, 0, 'out'], [3.2, 0]],
      'root.sz': [[0, 0], [0.4, 0], [0.55, 0.17, 'back'], [1.9, 0.16], [2.4, 0, 'out'], [3.2, 0]],
      'root.sy': [[0, 0], [0.4, 0], [0.55, 0.05, 'back'], [1.9, 0.04], [2.4, 0, 'out'], [3.2, 0]],
      'head.ty': [[0, 0], [0.4, 0], [0.55, -0.09, 'out'], [1.9, -0.09], [2.3, 0, 'out'], [3.2, 0]],
      'head.sx': env(0.4, 0.55, 1.9, 2.4, 0.07),
      'head.sy': env(0.4, 0.55, 1.9, 2.4, 0.05),
      'head.sz': env(0.4, 0.55, 1.9, 2.4, 0.07),
      'tail.rx': env(0.4, 0.55, 1.9, 2.3, -12),
      // The shiver: a fast small rock while puffed.
      'root.rz': [[0, 0], [0.65, 0], ...Array.from({ length: 9 }, (_, i) => [[0.71 + i * 0.12, 2.2, 'sine'], [0.77 + i * 0.12, -2.2, 'sine']]).flat(), [1.85, 0], [3.2, 0]],
      // Two whole-body shakes, the head whipping a beat behind: the first puffs him up, the second flattens him.
      'root.ry': [[0, 0], [0.08, 14], [0.16, -14], [0.24, 11], [0.32, -8], [0.42, 4], [0.55, 0],
        [1.9, 0], [1.98, 16], [2.06, -16], [2.14, 13], [2.22, -10], [2.32, 6], [2.44, -3], [2.6, 0], [3.2, 0]],
      'head.ry': [[0, 0], [0.05, 0], [0.13, 20], [0.21, -20], [0.29, 15], [0.37, -10], [0.5, 0],
        [1.95, 0], [2.03, 22], [2.11, -22], [2.19, 18], [2.27, -14], [2.37, 8], [2.5, 0], [3.2, 0]],
    },
  },
});
// n quick pulses between lo and hi from t0, period per pulse, as keys (no closing key).
const pulses = (t0, n, period, lo, hi) => Array.from({ length: n }, (_, i) => [[t0 + i * period, hi, 'sine'], [t0 + (i + 0.5) * period, lo, 'sine']]).flat();

// Peck times of the eat clip: two runs of three with a pause between.
const PECKS = [0.62, 0.9, 1.18, 1.6, 1.88, 2.16];

Object.assign(ACTIONS, {
  // Pecking at a pile of seeds (sunflower, linseed and pumpkin) on the ground: bows over it and pecks
  // in two quick runs, each peck throwing husks and bits out to all sides, then sits back up.
  // mascot.js draws the pile (pile: fade in from, in by, fade out from, gone by) and the bits (bits:
  // launch time and velocity from the pile, in boxes per second).
  eat: {
    dur: 3.2, mood: 0,
    pile: [0, 0.25, 2.75, 3.1],
    bits: { from: 'pile', kind: 'husk', list: PECKS.flatMap((t, i) => [
      [t, -0.55 - 0.1 * (i % 3), -0.95 + 0.08 * (i % 2)],
      [t + 0.01, 0.5 + 0.12 * (i % 2), -1.05 + 0.1 * (i % 3)],
      [t + 0.02, i % 2 ? 0.16 : -0.2, -1.35],
    ]) },
    tracks: {
      'body.rx': env(0.05, 0.45, 2.3, 2.7, 38),
      'root.sy': env(0.05, 0.45, 2.3, 2.7, -0.04),
      'tail.rx': env(0.05, 0.45, 2.3, 2.7, 18),
      'head.rx': [[0, 0], [0.45, 28], ...PECKS.flatMap((t) => [[t - 0.1, 26], [t, 56, 'in'], [t + 0.14, 26, 'out']]), [2.3, 26], [2.7, 0], [3.2, 0]],
      'head.ty': [[0, 0], [0.45, -0.03], ...PECKS.flatMap((t) => [[t - 0.1, -0.03], [t, -0.09, 'in'], [t + 0.14, -0.03, 'out']]), [2.3, -0.03], [2.7, 0], [3.2, 0]],
      beak: [[0, 0], [0.45, 0], ...PECKS.flatMap((t) => [[t - 0.1, 0], [t - 0.03, 0.35], [t + 0.06, 0]]), [3.2, 0]],
      'eyes.lid': env(0.4, 0.5, 2.3, 2.45, 0.2),
    },
  },
  // Bath: a dish of water appears, Kiko hops in, dips head and chest, flaps and shakes wildly with
  // the wings half open while drops fly, hops out wet and scruffy (fluff below 0), then a big
  // shake-off leaves him clean and sleek. bowl: fade in from, in by, fade out from, gone by; it
  // is drawn over the bird, so it is gone before he lands outside it.
  bath: {
    dur: 5.4, mood: 0,
    bowl: [0, 0.25, 3.05, 3.3],
    bits: { from: 'centre', kind: 'drop', list: [[1.0, -0.35, -0.9], [1.25, 0.4, -0.8], [1.6, -0.55, -1.0], [1.7, 0.6, -1.1], [1.9, -0.25, -1.2], [2.1, 0.5, -0.9], [2.3, -0.6, -0.8], [2.45, 0.3, -1.15], [2.65, -0.45, -1.05], [2.85, 0.55, -0.85]] },
    tracks: {
      ...jump(0.15, 0.32, 0.4, 0.58, 0.22),
      // Sunk to the ankles in the water between hopping in and hopping out.
      'root.ty': [[0, 0], [0.15, 0], [0.32, 0.22, 'out'], [0.4, 0.23, 'sine'], [0.58, -0.07, 'in'], [3.05, -0.07], [3.2, 0.12, 'out'], [3.38, 0, 'in'], [5.4, 0]],
      'legs.rx': [[0, 0], [0.2, 0], [0.32, 32], [0.4, 32], [0.58, 0], [3.05, 0], [3.15, 30], [3.3, 30], [3.4, 0], [5.4, 0]],
      'body.rx': [[0, 0], [0.6, 0], [0.85, 36, 'out'], [1.05, 20], [1.25, 38, 'out'], [1.45, 12], [2.9, 12], [3.05, 0], [5.4, 0]],
      'head.rx': [[0, 0], [0.6, 0], [0.85, 34, 'out'], [1.05, 14], [1.25, 36, 'out'], [1.45, 0], [5.4, 0]],
      'head.ty': [[0, 0], [0.6, 0], [0.85, -0.06], [1.05, 0], [1.25, -0.06], [1.45, 0], [5.4, 0]],
      'wings.ry': [[0, 0], [1.4, 0], [1.55, 45, 'out'], [2.9, 45], [3.05, 0], [5.4, 0]],
      'wings.rz': [[0, 0], [1.5, 0], ...pulses(1.5, 12, 0.12, 8, 55), [2.95, 0], [5.4, 0]],
      'root.ry': [[0, 0], [1.5, 0], ...pulses(1.5, 6, 0.24, -10, 10), [2.95, 0],
        [4.0, 0], [4.08, 16], [4.16, -16], [4.24, 14], [4.32, -12], [4.4, 8], [4.5, -4], [4.65, 0], [5.4, 0]],
      'head.ry': [[0, 0], [4.04, 0], [4.12, 24], [4.2, -24], [4.28, 18], [4.36, -14], [4.46, 8], [4.6, 0], [5.4, 0]],
      'tail.rx': [[0, 0], [1.5, 0], ...pulses(1.5, 12, 0.12, -6, 16), [2.95, 0], [5.4, 0]],
      // Wet from the first dip: slicked, darker and ragged; the shake-off leaves him sleek again.
      fluff: [[0, 0], [0.85, 0], [1.3, -1], [4.05, -1], [4.5, 0, 'out'], [5.4, 0]],
      'eyes.lid': [[0, 0], [0.8, 0], [0.9, 0.7], [1.45, 0.7], [1.6, 0.3], [2.95, 0.3], [3.1, 0], [5.4, 0]],
    },
  },
});
// The app names it without the hyphen.
ACTIONS.flyin = ACTIONS['fly-in'];

// Mirror a clip's head tilt to the other side after time t, snapping across in gap seconds: the
// curious switch. Holds the value of the last key before t, close enough for a held tilt.
const switchSides = (clip, t, gap) => {
  const tracks = { ...clip.tracks };
  for (const k of ['head.rz', 'head.ry']) {
    const keys = tracks[k];
    const v = keys.findLast(([kt]) => kt <= t)[1];
    tracks[k] = [...keys.filter(([kt]) => kt < t), [t, v], [t + gap, -v, 'back'], ...keys.filter(([kt]) => kt > t + gap).map(([kt, x, e]) => [kt, -x, e])];
  }
  return { ...clip, tracks };
};
ACTIONS.tilt.alt = switchSides(ACTIONS.tilt, 0.8, 0.2);
ACTIONS.look.alt = switchSides(ACTIONS.look, 1.2, 0.25);
