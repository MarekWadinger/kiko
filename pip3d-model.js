// Pip in 3D: a European robin (Erithacus rubecula) built from signed distance fields.
//
// Model contract: what pip3d-rig.js, pip3d-render.js and every clip in pip3d-anim.js need
// from a model. A new bird that keeps this contract reuses all the animations unchanged.
//
//   Space     metres-ish model units, y up, the bird faces +z, its left wing is on +x.
//             It stands on y = 0 at x = z = 0 and is about 1.25 tall without the hat.
//   joints    the skeleton, parents before children. Every joint the clips move must exist:
//               root    whole bird; squashes about its pivot on the ground, hops, spins (ry)
//               body    torso; breathes and leans
//               head    turns (ry > 0 looks to its left), nods (rx > 0 dips the beak), tilts (rz)
//               beakLo  lower mandible; the "beak" channel (0..1) opens it by beakOpen degrees
//               hat     Santa hat on the head, drawn when the bird is festive
//               wingL, wingR   folded wings: spread (ry > 0) swings a wing out to the side,
//                              lift (rz > 0) raises it; the sign array makes both sides mirror
//               tail    rx > 0 cocks it up, ry wags it
//               legL, legR     rx > 0 swings the foot back, to tuck it in flight
//             pivot  [x, y, z] in rest space; rest  { rx, ry, rz } degrees always added;
//             sign   [rx, ry, rz] multipliers, so one number gives a mirrored pose on L and R.
//   eyes      scalars the shader reads, not joints: lid (0 open .. 1 shut, blinking adds to it),
//             tilt (lid slant, > 0 droops the outer corner: sad), joy (0..1 happy closed "^" eyes).
//   wing      uWing (x left, y right) is each wing's lift, its wing<L|R>.rz channel in degrees;
//             the model fans the flight feathers open as a wing rises.
//   glsl      GLSL ES 1.0 defining
//               float map(vec3 p)                          distance to the bird
//               float mapMat(vec3 p, out vec4 mat)         same, plus mat = (albedo rgb, kind)
//               float mapShadow(vec3 p)                    the parts that cast soft shadows
//               vec3 fluffNormal(vec3 p, vec3 n, float px) the normal n bent by the feather
//                                                          texture at p; px is model units per
//                                                          pixel, so the texture fades on small birds
//             kind: 0 feathers, 1 eye, 2 beak, 3 legs, 4 hat. Parts are drawn in their own joint
//             space: JP(J_HEAD) maps a world point into the head's rest space, and so on for each
//             joint (J_<NAME> upper-cased). The renderer supplies the helpers (sdEllipsoid,
//             sdRoundCone, sdCapsule, smin, sminK, rotX/Y/Z) and the uniforms uLid, uTilt, uJoy,
//             uHat, uWing. The renderer calls mapMat once per pixel right before fluffNormal, so
//             mapMat may leave notes for it in globals.
//   anchors   { joint, p } points the effects hang on: beakTip, beakBase (notes leave along this
//             line), headTop ("?", confetti, sparkles), eyeL, eyeR (tear), centre.
//   bound     sphere { c, r } in root space that holds every pose; rays that miss it are skipped.

// The folded wing's frame in the wing joint's rest space: from the shoulder, `along` runs back to
// the tip, `chord` runs down to the trailing edge, `out` faces away from the body.
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const W_ALONG = norm([-0.06, -0.28, -0.56]);
const W_OUT0 = [0.93, 0.35, 0];
const W_OUT = norm(W_OUT0.map((x, i) => x - W_ALONG[i] * dot(W_OUT0, W_ALONG)));
const W_CHORD = cross(W_ALONG, W_OUT);
const v3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`;

export const MODEL = {
  name: 'Pip, European robin (3D)',
  beakOpen: 32,
  bound: { c: [0, 0.68, -0.08], r: 1.1 },
  joints: [
    { name: 'root', parent: null, pivot: [0, 0, 0] },
    { name: 'body', parent: 'root', pivot: [0, 0.28, 0] },
    { name: 'head', parent: 'body', pivot: [0, 0.76, 0.06] },
    { name: 'beakLo', parent: 'head', pivot: [0, 0.872, 0.37] },
    { name: 'hat', parent: 'head', pivot: [0, 1.165, 0.075] },
    { name: 'wingL', parent: 'body', pivot: [0.27, 0.74, 0.04], sign: [1, -1, 1] },
    { name: 'wingR', parent: 'body', pivot: [-0.27, 0.74, 0.04], sign: [1, 1, -1] },
    { name: 'tail', parent: 'body', pivot: [0, 0.36, -0.36] },
    { name: 'legL', parent: 'root', pivot: [0.1, 0.3, 0.03] },
    { name: 'legR', parent: 'root', pivot: [-0.1, 0.3, 0.03] },
  ],
  anchors: {
    beakTip: { joint: 'head', p: [0, 0.885, 0.575] },
    beakBase: { joint: 'head', p: [0, 0.9, 0.38] },
    headTop: { joint: 'head', p: [0, 1.25, 0.1] },
    eyeL: { joint: 'head', p: [0.168, 0.97, 0.34] },
    eyeR: { joint: 'head', p: [-0.168, 0.97, 0.34] },
    centre: { joint: 'body', p: [0, 0.6, 0] },
  },

  glsl: /* glsl */ `
// ---- colours (sRGB) ----
const vec3 C_ORANGE = vec3(0.86, 0.37, 0.14);
const vec3 C_ORANGE_HI = vec3(0.95, 0.53, 0.25);
const vec3 C_BLUSH = vec3(0.96, 0.42, 0.36);
const vec3 C_BAND = vec3(0.55, 0.60, 0.66);
const vec3 C_OLIVE = vec3(0.47, 0.40, 0.29);
const vec3 C_CROWN = vec3(0.51, 0.45, 0.35);
const vec3 C_BELLY = vec3(0.97, 0.94, 0.89);
const vec3 C_FLANK = vec3(0.82, 0.76, 0.65);
const vec3 C_COVERT = vec3(0.47, 0.39, 0.27);
const vec3 C_FLIGHT = vec3(0.31, 0.24, 0.17);
const vec3 C_EDGE = vec3(0.80, 0.69, 0.50);
const vec3 C_TAIL = vec3(0.37, 0.30, 0.21);
const vec3 C_BEAK = vec3(0.26, 0.20, 0.17);
const vec3 C_BEAK_TIP = vec3(0.56, 0.47, 0.40);
const vec3 C_BEAK_LO = vec3(0.46, 0.35, 0.29);
const vec3 C_MOUTH = vec3(0.80, 0.33, 0.36);
const vec3 C_LEG = vec3(0.64, 0.47, 0.41);
const vec3 C_EYE = vec3(0.03, 0.02, 0.02);
const vec3 C_HAT = vec3(0.82, 0.10, 0.16);
const vec3 C_FUR = vec3(0.97, 0.97, 0.98);

const vec3 HEAD_C = vec3(0.0, 0.96, 0.1);
const vec3 HEAD_R = vec3(0.305, 0.288, 0.3);
const float EYE_R = 0.088;
const vec3 EYE_L = vec3(0.168, 0.975, 0.31);

// mapMat's note for fluffNormal: the part it hit (0 body, 1 head, 2 left wing, 3 right wing, 4 tail, -1 not feathers).
float gPart;

// Smooth value noise in 0..1 with about one bump per unit.
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

// Plumage by rest-space position, shared by head and body so the neck joins without a seam:
// an orange face-and-breast bib, a blue-grey band round its upper edge, a white belly, olive above.
// Low noise breaks every border up a little, so the colours meet like feathers, not paint.
vec3 plumage(vec3 q) {
  float n = vnoise(q * 14.0) - 0.5;
  vec3 o = (q - vec3(0.0, 0.71, 0.31)) / vec3(0.35, 0.39, 0.32);
  float e = length(o) + n * 0.07;
  float orange = 1.0 - smoothstep(0.93, 1.04, e);
  // The band frames the bib from the forehead down the sides of the neck and fades by the breast.
  float band = (1.0 - smoothstep(1.06, 1.2, e)) * (1.0 - orange) * smoothstep(0.42, 0.66, q.y);
  float belly = smoothstep(0.58, 0.38, q.y + n * 0.06) * smoothstep(-0.5, -0.1, q.z);
  float bellyCore = smoothstep(0.26, 0.0, abs(q.x)) * smoothstep(-0.2, 0.15, q.z);
  vec3 under = mix(C_FLANK, C_BELLY, 0.45 + 0.55 * bellyCore);
  vec3 upper = mix(C_OLIVE, C_CROWN, smoothstep(0.85, 1.15, q.y));
  vec3 c = mix(upper, under, belly);
  c = mix(c, C_BAND, band * 0.8);
  vec3 orangeC = mix(C_ORANGE, C_ORANGE_HI, smoothstep(0.95, 0.15, e) * 0.6);
  // A faint blush below and behind each eye.
  float blush = smoothstep(0.075, 0.0, length(vec3(abs(q.x), q.y, q.z) - vec3(0.2, 0.885, 0.27)) - 0.02);
  orangeC = mix(orangeC, C_BLUSH, blush * 0.45);
  return mix(c, orangeC, orange);
}

float dBody(vec3 q) {
  float back = sdEllipsoid(rotX(q - vec3(0.0, 0.5, -0.1), 0.45), vec3(0.37, 0.31, 0.44));
  float breast = sdEllipsoid(q - vec3(0.0, 0.58, 0.1), vec3(0.355, 0.35, 0.315));
  float belly = sdEllipsoid(q - vec3(0.0, 0.41, 0.01), vec3(0.335, 0.26, 0.31));
  float d = smin(smin(back, breast, 0.12), belly, 0.1);
  // Breast and belly feathers stand off in soft tufts, which shows mostly on the silhouette.
  if (d < 0.03) {
    float tuft = sin(q.x * 33.0 + sin(q.z * 19.0) * 1.7) * sin(q.y * 26.0 + sin(q.x * 15.0) * 1.3);
    d -= 0.0055 * tuft * smoothstep(0.6, 0.38, q.y) * smoothstep(-0.25, 0.05, q.z);
  }
  return d;
}

float dHead(vec3 q) {
  float h = sdEllipsoid(q - HEAD_C, HEAD_R);
  // Cheeks puff out a little below the eyes, which reads as soft and round from the front.
  float cheek = sdEllipsoid(vec3(abs(q.x), q.y, q.z) - vec3(0.1, 0.845, 0.23), vec3(0.16, 0.12, 0.15));
  return smin(h, cheek, 0.07);
}

// A short cone, wider than tall, so from the front it is a small wedge rather than a dot.
// The upper mandible overhangs the lower one, and the gape between them shows as a line.
float dBeakUp(vec3 q) {
  vec3 s = q; s.y = 0.902 + (s.y - 0.902) * 1.2;
  return sdRoundCone(s, vec3(0.0, 0.902, 0.37), vec3(0.0, 0.866, 0.57), 0.047, 0.007) / 1.2;
}
float dBeakLo(vec3 q) {
  vec3 s = q; s.y = 0.86 + (s.y - 0.86) * 1.35;
  return sdRoundCone(s, vec3(0.0, 0.86, 0.37), vec3(0.0, 0.858, 0.54), 0.038, 0.007) / 1.35;
}
float dMouth(vec3 q) { return sdEllipsoid(q - vec3(0.0, 0.872, 0.39), vec3(0.03, 0.016, 0.06)); }

vec3 eyeCentre(vec3 q) { return vec3(sign(q.x) * EYE_L.x, EYE_L.yz); }
float dEyes(vec3 q) { return length(q - eyeCentre(q)) - EYE_R; }

// ---- wings ----
// Drawn for the left side in the wing joint's rest space; the right one mirrors x. A rounded
// shoulder of coverts sits over five flight feathers. Folded, their tips step forward down the
// trailing edge; as the wing lifts (spread 0..1) the feathers fan apart like fingers.
const vec3 W_SHOULDER = vec3(0.34, 0.69, 0.03);
const vec3 W_ALONG = ${v3(W_ALONG)};
const vec3 W_CHORD = ${v3(W_CHORD)};
const vec3 W_OUT = ${v3(W_OUT)};

// One flight feather in wing coordinates w = (along, chord) and n = out: root, angle towards the
// trailing edge, length, half width and lift off the wing. It narrows to a rounded point.
float dFeather(vec2 w, float n, vec2 root, float ang, float len, float hw, float n0) {
  vec2 r = w - root;
  float c = cos(ang), s = sin(ang);
  r = vec2(c * r.x + s * r.y, -s * r.x + c * r.y);
  float t = clamp(r.x / len, 0.0, 1.0);
  return sdEllipsoid(vec3(r.x - len * 0.5, r.y + hw * 0.25 * t, n - n0), vec3(len * 0.5, hw * mix(1.0, 0.8, t), 0.02));
}

// Returns the distance; id is 0 on the coverts or 1..5 on a feather, and across runs -1..1 over
// that feather's width (+1 on its trailing side).
float dWingId(vec3 q, float side, float spread, out float id, out float across) {
  q.x *= side;
  vec3 v = q - W_SHOULDER;
  id = 0.0; across = 0.0;
  // Far from the wing the distance to a sphere round it is enough, and much cheaper.
  float far = length(v - W_ALONG * 0.28) - 0.75;
  if (far > 0.1) return far;
  vec2 w = vec2(dot(v, W_ALONG), dot(v, W_CHORD));
  float n = dot(v, W_OUT);
  float d = sdEllipsoid(vec3(w - vec2(0.15, 0.03), n + 0.004), vec3(0.2, 0.125, 0.04));
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    vec2 root = vec2(0.06 - 0.003 * k, -0.035 + 0.04 * k - 0.004 * k * k);
    float ang = 0.07 * k * (1.0 - spread) + 0.32 * spread * k;
    float hw = 0.07 + 0.012 * spread;
    float df = dFeather(w, n, root, ang, 0.6 - 0.075 * k, hw, -0.006 + 0.01 * k);
    if (df < d) {
      vec2 r = w - root;
      across = clamp((-sin(ang) * r.x + cos(ang) * r.y) / hw, -1.0, 1.0);
      id = k + 1.0;
    }
    d = min(d, df);
  }
  return d;
}
float dWing(vec3 q, float side, float spread) { float id, a; return dWingId(q, side, spread, id, a); }

vec3 wingCol(vec3 q, float side, float spread) {
  float id, across;
  dWingId(q, side, spread, id, across);
  q.x *= side;
  vec3 v = q - W_SHOULDER;
  vec2 w = vec2(dot(v, W_ALONG), dot(v, W_CHORD));
  if (id < 0.5) {
    // Coverts: olive brown, tipped buff along their trailing edge (the robin's faint wing bar).
    vec2 e = (w - vec2(0.15, 0.03)) / vec2(0.2, 0.125);
    float tip = smoothstep(0.7, 0.95, length(e)) * smoothstep(-0.2, 0.4, e.x + e.y);
    return mix(C_COVERT, C_EDGE, tip * 0.35);
  }
  // Flight feathers: darker brown, pale along the trailing edge, darkest on the outer primary.
  vec3 c = mix(C_FLIGHT * 0.85, C_FLIGHT * 1.1, (id - 1.0) / 4.0);
  return mix(c, C_EDGE, smoothstep(0.3, 0.8, across) * 0.9);
}
float wingSpread(float lift) { return smoothstep(15.0, 75.0, lift); }

float dTail(vec3 q) {
  // Flattened top to bottom and widening a little to a square tip.
  vec3 s = q - vec3(0.0, 0.36, -0.34);
  s = rotX(s, 0.3);
  s.y *= 2.4;
  s.x *= mix(1.0, 0.75, clamp(-s.z / 0.42, 0.0, 1.0));
  return sdRoundCone(s, vec3(0.0), vec3(0.0, 0.0, -0.44), 0.11, 0.11) / 2.1;
}

float dLeg(vec3 q, float side) {
  q.x *= side;
  float d = sdCapsule(q, vec3(0.1, 0.3, 0.03), vec3(0.112, 0.03, 0.06), 0.016);
  vec3 f = vec3(0.112, 0.014, 0.06);
  d = min(d, sdCapsule(q, f, vec3(0.065, 0.01, 0.15), 0.01));
  d = min(d, sdCapsule(q, f, vec3(0.118, 0.01, 0.17), 0.01));
  d = min(d, sdCapsule(q, f, vec3(0.17, 0.01, 0.14), 0.01));
  d = min(d, sdCapsule(q, f, vec3(0.108, 0.01, -0.04), 0.01));
  return d;
}

// Hat in head rest space: a floppy red cone that bends back, a fur brim and a pom-pom,
// modelled for a smaller head and drawn HAT_S times larger.
const float HAT_S = 1.1;
vec3 hatQ(vec3 q) { return (q - vec3(0.0, 1.165, 0.075)) / HAT_S + vec3(0.0, 1.12, 0.08); }
float dHatRed(vec3 q) {
  q = hatQ(q);
  float c1 = sdRoundCone(q, vec3(0.0, 1.1, 0.07), vec3(0.0, 1.36, -0.08), 0.2, 0.07);
  float c2 = sdRoundCone(q, vec3(0.0, 1.36, -0.08), vec3(0.06, 1.3, -0.32), 0.07, 0.03);
  return smin(c1, c2, 0.04) * HAT_S;
}
float dHatFur(vec3 q) {
  q = hatQ(q);
  vec3 b = rotX(q - vec3(0.0, 1.08, 0.08), 0.35);
  vec2 t = vec2(length(b.xz) - 0.215, b.y);
  float brim = length(t) - 0.055;
  float pom = length(q - vec3(0.07, 1.27, -0.37)) - 0.075;
  return min(brim, pom) * HAT_S;
}

float map(vec3 p) {
  vec3 qb = JP(J_BODY), qh = JP(J_HEAD);
  float d = smin(dBody(qb), dHead(qh), 0.13);
  d = smin(d, dTail(JP(J_TAIL)), 0.05);
  d = smin(d, dWing(JP(J_WINGL), 1.0, wingSpread(uWing.x)), 0.035);
  d = smin(d, dWing(JP(J_WINGR), -1.0, wingSpread(uWing.y)), 0.035);
  d = min(d, dBeakUp(qh));
  d = min(d, dBeakLo(JP(J_BEAKLO)));
  d = min(d, dEyes(qh));
  d = smin(d, dLeg(JP(J_LEGL), 1.0), 0.03);
  d = smin(d, dLeg(JP(J_LEGR), -1.0), 0.03);
  if (uHat > 0.5) { vec3 qt = JP(J_HAT); d = min(d, min(dHatRed(qt), dHatFur(qt))); }
  return d;
}

// Thin parts (beak, eyes, legs) would cast hard streaks across the breast, so they cast none.
float mapShadow(vec3 p) {
  float d = smin(dBody(JP(J_BODY)), dHead(JP(J_HEAD)), 0.13);
  d = min(d, dTail(JP(J_TAIL)));
  d = min(d, min(dWing(JP(J_WINGL), 1.0, wingSpread(uWing.x)), dWing(JP(J_WINGR), -1.0, wingSpread(uWing.y))));
  if (uHat > 0.5) { vec3 qt = JP(J_HAT); d = min(d, min(dHatRed(qt), dHatFur(qt))); }
  return d;
}

// Closed-lid colour over an eye: the plumage round it, with a dark lash line on the lid's edge.
vec3 eyeMat(vec3 q, out float kind) {
  vec3 r = q - eyeCentre(q);
  // The lid line drops with lid, and tilt slants it down towards the back of the eye (sad).
  float edge = EYE_R * (1.05 - 2.2 * clamp(uLid, 0.0, 1.0)) + uTilt * r.z * 1.2;
  kind = 1.0;
  vec3 col = C_EYE;
  if (uJoy > 0.01) {
    // Happy: the eye shuts into an upward arc, "^", drawn as a dark line on orange.
    float u = r.z / EYE_R, v = r.y / EYE_R;
    float arc = abs(v - (0.15 - 0.75 * u * u));
    vec3 shut = mix(plumage(q) * 0.92, C_EYE, smoothstep(0.3, 0.16, arc) * step(abs(u), 0.95));
    kind = mix(1.0, 0.0, step(0.5, uJoy));
    return mix(col, shut, step(0.5, uJoy));
  }
  if (r.y > edge) { kind = 0.0; return mix(plumage(q) * 0.9, C_EYE, smoothstep(0.012, 0.0, r.y - edge) * 0.8); }
  return col;
}

float mapMat(vec3 p, out vec4 mat) {
  vec3 qb = JP(J_BODY), qh = JP(J_HEAD), qt = JP(J_TAIL), qwl = JP(J_WINGL), qwr = JP(J_WINGR);
  vec3 qbl = JP(J_BEAKLO), qll = JP(J_LEGL), qlr = JP(J_LEGR);
  float sl = wingSpread(uWing.x), sr = wingSpread(uWing.y);
  float db = dBody(qb), dh = dHead(qh);
  float h = sminK(db, dh, 0.13);
  float d = mix(dh, db, h) - 0.13 * h * (1.0 - h);
  vec3 col = mix(plumage(qh), plumage(qb), h);
  float kind = 0.0;
  gPart = h > 0.5 ? 0.0 : 1.0;

  float dt = dTail(qt);
  h = sminK(d, dt, 0.05); col = mix(C_TAIL * mix(1.0, 0.75, smoothstep(-0.5, -0.8, qt.z)), col, h); d = mix(dt, d, h) - 0.05 * h * (1.0 - h);
  if (h < 0.5) gPart = 4.0;

  float dw = dWing(qwl, 1.0, sl);
  h = sminK(d, dw, 0.035); col = mix(wingCol(qwl, 1.0, sl), col, h); d = mix(dw, d, h) - 0.035 * h * (1.0 - h);
  if (h < 0.5) gPart = 2.0;
  dw = dWing(qwr, -1.0, sr);
  h = sminK(d, dw, 0.035); col = mix(wingCol(qwr, -1.0, sr), col, h); d = mix(dw, d, h) - 0.035 * h * (1.0 - h);
  if (h < 0.5) gPart = 3.0;

  float dl = min(dLeg(qll, 1.0), dLeg(qlr, -1.0));
  h = sminK(d, dl, 0.03); col = mix(C_LEG, col, h); kind = h < 0.5 ? 3.0 : kind; d = mix(dl, d, h) - 0.03 * h * (1.0 - h);

  float du = dBeakUp(qh), dlo = dBeakLo(qbl);
  if (min(du, dlo) < d) {
    // Dark at the base and horn-coloured at the tip, with a darker line along the gape.
    float tip = smoothstep(0.43, 0.57, du < dlo ? qh.z : qbl.z);
    col = du < dlo ? mix(C_BEAK, C_BEAK_TIP, tip) * mix(0.55, 1.0, smoothstep(0.0, 0.012, qh.y - 0.873))
                   : mix(C_BEAK_LO, C_BEAK_TIP, tip);
    d = min(du, dlo); kind = 2.0;
  }
  float dm = dMouth(qh);
  if (dm < d) { d = dm; col = C_MOUTH; kind = 2.0; }
  float de = dEyes(qh);
  if (de < d) { d = de; col = eyeMat(qh, kind); }
  if (uHat > 0.5) {
    vec3 qa = JP(J_HAT);
    float dr = dHatRed(qa), df = dHatFur(qa);
    if (dr < d) { d = dr; col = C_HAT; kind = 4.0; }
    if (df < d) { d = df; col = C_FUR; kind = 4.0; }
  }
  if (kind > 0.5) gPart = -1.0;
  mat = vec4(col, kind);
  return d;
}

// Soft fluff: noise in the part's rest space, so the texture rides with the bird.
float fluffAt(vec3 q) { return vnoise(q * 15.0) * 0.7 + vnoise(q * 29.0) * 0.3; }
vec3 restOf(vec3 p) {
  if (gPart < 0.5) return JP(J_BODY);
  if (gPart < 1.5) return JP(J_HEAD);
  if (gPart < 2.5) return JP(J_WINGL);
  if (gPart < 3.5) return JP(J_WINGR);
  return JP(J_TAIL);
}
vec3 fluffNormal(vec3 p, vec3 n, float px) {
  // Full from 150 px birds up, gone by 52 px ones, where a bump would be a pixel or two.
  float amp = smoothstep(0.012, 0.006, px);
  if (gPart < -0.5 || amp <= 0.0) return n;
  const float e = 0.004;
  float f0 = fluffAt(restOf(p));
  vec3 g = vec3(fluffAt(restOf(p + vec3(e, 0, 0))), fluffAt(restOf(p + vec3(0, e, 0))), fluffAt(restOf(p + vec3(0, 0, e)))) - f0;
  g /= e;
  g -= n * dot(n, g);
  return normalize(n - g * 0.011 * amp);
}
`,
};
