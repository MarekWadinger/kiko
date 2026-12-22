// Turns animation clips into joint matrices for a model that keeps the pip3d-model.js contract.
//
// A pose is a flat object of channels, all deltas from the rest pose, so layers simply add:
//   '<joint>.rx|ry|rz'   degrees          '<joint>.tx|ty|tz'   model units
//   '<joint>.sx|sy|sz'   scale - 1        'beak'               0..1 open
//   'eyes.lid|tilt|joy'  see the model    'screen.x|y'         offset of the whole picture, in box sizes
//   'fluff'              0..1 feathers puffed out, -1..0 wet and slicked
// 'wings.*' and 'legs.*' address both sides at once; the model's sign arrays mirror them.

const EASE = {
  lin: (u) => u,
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  io: (u) => u * u * (3 - 2 * u),
  sine: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u),
  back: (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2,
  step: () => 0,
};

const PAIRS = { wings: ['wingL', 'wingR'], legs: ['legL', 'legR'] };

// A track is [[t, value, ease?], ...] or { keys, period, delay }; t in seconds, ease names the
// curve into that key (default io). Looping tracks wrap at period (the clip's dur by default).
export function compile(clip) {
  if (clip.compiled) return clip;
  const tracks = [];
  for (const [key, spec] of Object.entries(clip.tracks ?? {})) {
    const t = Array.isArray(spec) ? { keys: spec } : { ...spec };
    t.period ??= clip.dur;
    t.delay ??= 0;
    t.keys = t.keys.map(([at, v, e]) => [at, v, EASE[e ?? 'io']]);
    const [joint, ch] = key.split('.');
    for (const j of PAIRS[joint] ?? [joint]) tracks.push({ ...t, key: ch ? `${j}.${ch}` : j });
  }
  clip.compiled = tracks;
  return clip;
}

function sample({ keys, period, delay }, time, loop) {
  let t = time - delay;
  if (loop) t = ((t % period) + period) % period;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, ease] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0));
    }
  }
  return keys[keys.length - 1][1];
}

// Adds clip at `time` seconds, weighted, into pose.
export function addClip(pose, clip, time, weight = 1, loop = clip.loop) {
  if (weight <= 0) return pose;
  for (const tr of compile(clip).compiled) pose[tr.key] = (pose[tr.key] ?? 0) + weight * sample(tr, time, loop);
  return pose;
}

// ---- 4×4 column-major affine matrices ----
const D2R = Math.PI / 180;
function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
// T(pivot + offset) · Rz · Ry · Rx · S · T(-pivot)
function local([px, py, pz], [tx, ty, tz], [rx, ry, rz], [sx, sy, sz]) {
  const [cx, sxn, cy, syn, cz, szn] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  // Rotation R = Rz·Ry·Rx, columns
  const r00 = cz * cy, r10 = szn * cy, r20 = -syn;
  const r01 = cz * syn * sxn - szn * cx, r11 = szn * syn * sxn + cz * cx, r21 = cy * sxn;
  const r02 = cz * syn * cx + szn * sxn, r12 = szn * syn * cx - cz * sxn, r22 = cy * cx;
  const m = new Float32Array([
    r00 * sx, r10 * sx, r20 * sx, 0,
    r01 * sy, r11 * sy, r21 * sy, 0,
    r02 * sz, r12 * sz, r22 * sz, 0,
    0, 0, 0, 1,
  ]);
  m[12] = px + tx - (m[0] * px + m[4] * py + m[8] * pz);
  m[13] = py + ty - (m[1] * px + m[5] * py + m[9] * pz);
  m[14] = pz + tz - (m[2] * px + m[6] * py + m[10] * pz);
  return m;
}
function invert(m) {
  // Affine inverse: the 3×3 part by cofactors, then the translation. M[r][c] = m[c * 4 + r].
  const M = (r, c) => m[c * 4 + r];
  const o = new Float32Array(16);
  const cof = (r, c) => {
    const [r0, r1] = [0, 1, 2].filter((k) => k !== r);
    const [c0, c1] = [0, 1, 2].filter((k) => k !== c);
    return ((r + c) % 2 ? -1 : 1) * (M(r0, c0) * M(r1, c1) - M(r0, c1) * M(r1, c0));
  };
  const det = M(0, 0) * cof(0, 0) + M(0, 1) * cof(0, 1) + M(0, 2) * cof(0, 2);
  // inverse[r][c] = cof(c, r) / det
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[c * 4 + r] = cof(c, r) / det;
  o[15] = 1;
  for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]);
  return o;
}
export const apply = (m, [x, y, z]) => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];

// World matrices of every joint, and their inverses packed for the shader.
export function solve(model, pose) {
  const world = {};
  const inv = new Float32Array(16 * model.joints.length);
  model.joints.forEach((j, n) => {
    const g = (ch) => pose[`${j.name}.${ch}`] ?? 0;
    const sign = j.sign ?? [1, 1, 1];
    const rest = j.rest ?? {};
    const rot = ['rx', 'ry', 'rz'].map((ch, k) => (g(ch) * sign[k] + (rest[ch] ?? 0)) * D2R);
    const off = [g('tx') * (sign[1] * sign[2]), g('ty'), g('tz')];
    const scl = [1 + g('sx'), 1 + g('sy'), 1 + g('sz')];
    const m = local(j.pivot, off, rot, scl);
    world[j.name] = j.parent ? mul(world[j.parent], m) : m;
    inv.set(invert(world[j.name]), 16 * n);
  });
  return { world, inv };
}

export function anchor(model, solved, name) {
  const a = model.anchors[name];
  return apply(solved.world[a.joint], a.p);
}
