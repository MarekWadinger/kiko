// Pip in 3D: a European robin (Erithacus rubecula) built from signed distance fields.
//
// Model contract: what pip3d-rig.js, pip3d-render.js and every clip in pip3d-anim.js need
// from a model. A new bird that keeps this contract reuses all the animations unchanged.
//
//   Space     metres-ish model units, y up, the bird faces +z, its left wing is on +x.
//             It stands on y = 0 at x = z = 0 and is about 1.2 tall without the hat.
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
//   glsl      GLSL ES 1.0 defining
//               float map(vec3 p)                          distance to the bird
//               float mapMat(vec3 p, out vec4 mat)         same, plus mat = (albedo rgb, kind)
//               float mapShadow(vec3 p)                    the parts that cast soft shadows
//             kind: 0 feathers, 1 eye, 2 beak, 3 legs, 4 hat. Parts are drawn in their own joint
//             space: JP(J_HEAD) maps a world point into the head's rest space, and so on for each
//             joint (J_<NAME> upper-cased). The renderer supplies the helpers (sdEllipsoid,
//             sdRoundCone, sdCapsule, smin, sminK, rotX/Y/Z) and the uniforms uLid, uTilt, uJoy, uHat.
//   anchors   { joint, p } points the effects hang on: beakTip, beakBase (notes leave along this
//             line), headTop ("?", confetti, sparkles), eyeL, eyeR (tear), centre.
//   bound     sphere { c, r } in root space that holds every pose; rays that miss it are skipped.

export const MODEL = {
  name: 'Pip, European robin (3D)',
  beakOpen: 30,
  bound: { c: [0, 0.68, -0.08], r: 1.08 },
  joints: [
    { name: 'root', parent: null, pivot: [0, 0, 0] },
    { name: 'body', parent: 'root', pivot: [0, 0.28, 0] },
    { name: 'head', parent: 'body', pivot: [0, 0.76, 0.06] },
    { name: 'beakLo', parent: 'head', pivot: [0, 0.885, 0.33] },
    { name: 'hat', parent: 'head', pivot: [0, 1.12, 0.08] },
    { name: 'wingL', parent: 'body', pivot: [0.25, 0.74, 0.04], sign: [1, -1, 1] },
    { name: 'wingR', parent: 'body', pivot: [-0.25, 0.74, 0.04], sign: [1, 1, -1] },
    { name: 'tail', parent: 'body', pivot: [0, 0.36, -0.36] },
    { name: 'legL', parent: 'root', pivot: [0.1, 0.3, 0.03] },
    { name: 'legR', parent: 'root', pivot: [-0.1, 0.3, 0.03] },
  ],
  anchors: {
    beakTip: { joint: 'head', p: [0, 0.885, 0.575] },
    beakBase: { joint: 'head', p: [0, 0.9, 0.34] },
    headTop: { joint: 'head', p: [0, 1.2, 0.1] },
    eyeL: { joint: 'head', p: [0.15, 0.93, 0.3] },
    eyeR: { joint: 'head', p: [-0.15, 0.93, 0.3] },
    centre: { joint: 'body', p: [0, 0.6, 0] },
  },

  glsl: /* glsl */ `
// ---- colours (sRGB) ----
const vec3 C_ORANGE = vec3(0.84, 0.36, 0.13);
const vec3 C_ORANGE_HI = vec3(0.93, 0.50, 0.22);
const vec3 C_BAND = vec3(0.50, 0.56, 0.62);
const vec3 C_OLIVE = vec3(0.45, 0.39, 0.29);
const vec3 C_CROWN = vec3(0.49, 0.44, 0.35);
const vec3 C_BELLY = vec3(0.96, 0.93, 0.87);
const vec3 C_FLANK = vec3(0.80, 0.74, 0.63);
const vec3 C_WING = vec3(0.44, 0.36, 0.25);
const vec3 C_WING_DK = vec3(0.27, 0.21, 0.15);
const vec3 C_WING_BAR = vec3(0.86, 0.77, 0.58);
const vec3 C_TAIL = vec3(0.36, 0.29, 0.21);
const vec3 C_BEAK = vec3(0.16, 0.12, 0.10);
const vec3 C_MOUTH = vec3(0.45, 0.10, 0.12);
const vec3 C_LEG = vec3(0.62, 0.45, 0.39);
const vec3 C_EYE = vec3(0.03, 0.02, 0.02);
const vec3 C_HAT = vec3(0.82, 0.10, 0.16);
const vec3 C_FUR = vec3(0.97, 0.97, 0.98);

const vec3 HEAD_C = vec3(0.0, 0.94, 0.11);
const vec3 HEAD_R = vec3(0.272, 0.26, 0.275);
const float EYE_R = 0.074;
const vec3 EYE_L = vec3(0.158, 0.985, 0.286);

// Plumage by rest-space position, shared by head and body so the neck joins without a seam:
// an orange face-and-breast bib, a blue-grey band round its upper edge, a white belly, olive above.
vec3 plumage(vec3 q) {
  vec3 o = (q - vec3(0.0, 0.72, 0.31)) / vec3(0.33, 0.36, 0.31);
  float e = length(o);
  float orange = 1.0 - smoothstep(0.96, 1.02, e);
  // The band frames the bib from the forehead down the sides of the neck and fades by the breast.
  float band = (1.0 - smoothstep(1.08, 1.14, e)) * (1.0 - orange) * smoothstep(0.42, 0.62, q.y);
  float belly = smoothstep(0.56, 0.4, q.y) * smoothstep(-0.48, -0.12, q.z);
  float bellyCore = smoothstep(0.24, 0.0, abs(q.x)) * smoothstep(-0.2, 0.15, q.z);
  vec3 under = mix(C_FLANK, C_BELLY, 0.45 + 0.55 * bellyCore);
  vec3 upper = mix(C_OLIVE, C_CROWN, smoothstep(0.85, 1.12, q.y));
  vec3 c = mix(upper, under, belly);
  c = mix(c, C_BAND, band * 0.85);
  vec3 orangeC = mix(C_ORANGE, C_ORANGE_HI, smoothstep(0.9, 0.2, e) * 0.55);
  return mix(c, orangeC, orange);
}

float dBody(vec3 q) {
  float back = sdEllipsoid(rotX(q - vec3(0.0, 0.5, -0.1), 0.45), vec3(0.36, 0.31, 0.44));
  float breast = sdEllipsoid(q - vec3(0.0, 0.6, 0.1), vec3(0.33, 0.33, 0.29));
  float belly = sdEllipsoid(q - vec3(0.0, 0.42, 0.0), vec3(0.31, 0.24, 0.3));
  return smin(smin(back, breast, 0.12), belly, 0.1);
}

float dHead(vec3 q) {
  float h = sdEllipsoid(q - HEAD_C, HEAD_R);
  // Cheeks puff out a little below the eyes, which reads as soft and round from the front.
  float cheek = sdEllipsoid(vec3(abs(q.x), q.y, q.z) - vec3(0.09, 0.86, 0.22), vec3(0.15, 0.13, 0.14));
  return smin(h, cheek, 0.06);
}

float dBeakUp(vec3 q) {
  vec3 s = q; s.x *= 1.25;
  return sdRoundCone(s, vec3(0.0, 0.905, 0.33), vec3(0.0, 0.886, 0.575), 0.046, 0.005);
}
float dBeakLo(vec3 q) {
  vec3 s = q; s.x *= 1.3;
  return sdRoundCone(s, vec3(0.0, 0.872, 0.33), vec3(0.0, 0.874, 0.54), 0.034, 0.004);
}
float dMouth(vec3 q) { return sdEllipsoid(q - vec3(0.0, 0.885, 0.36), vec3(0.036, 0.02, 0.06)); }

vec3 eyeCentre(vec3 q) { return vec3(sign(q.x) * EYE_L.x, EYE_L.yz); }
float dEyes(vec3 q) { return length(q - eyeCentre(q)) - EYE_R; }

// Wing in the wing joint's rest space, drawn for the left side; the right one mirrors x.
// A flat leaf from the shoulder back over the rump, tapering to the primaries' tip.
const vec3 WING_A = vec3(0.27, 0.7, 0.04);
const vec3 WING_B = vec3(0.21, 0.42, -0.52);
float dWing(vec3 q, float side) {
  q.x *= side;
  vec3 w = rotX(q - (WING_A + WING_B) * 0.5, -0.46);
  w.x -= 0.03 * smoothstep(0.1, -0.3, w.z); // the tip tucks in over the back
  float taper = mix(1.0, 1.9, smoothstep(0.0, -0.32, w.z));
  float leaf = sdEllipsoid(vec3(w.x, w.y * taper, w.z), vec3(0.055, 0.17, 0.34)) / taper;
  float cover = sdEllipsoid(rotX(q - vec3(0.28, 0.66, -0.02), -0.55), vec3(0.07, 0.15, 0.2));
  return smin(leaf, cover, 0.05);
}
vec3 wingCol(vec3 q, float side) {
  q.x *= side;
  // Along the wing from shoulder (0) to tip (1); the primaries are darker with pale edges.
  vec3 a = WING_A, b = WING_B;
  float u = clamp(dot(q - a, b - a) / dot(b - a, b - a), 0.0, 1.0);
  vec3 c = mix(C_WING, C_WING_DK, smoothstep(0.45, 0.95, u));
  float bar = smoothstep(0.03, 0.0, abs(u - 0.34)) * 0.6;
  c = mix(c, C_WING_BAR, bar);
  float lines = smoothstep(0.55, 0.65, u) * (0.5 + 0.5 * sin((q.y - q.z * 0.5) * 120.0));
  c = mix(c, C_WING_BAR * 0.8, lines * 0.18);
  return c;
}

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
  float d = sdCapsule(q, vec3(0.1, 0.3, 0.03), vec3(0.115, 0.03, 0.06), 0.021);
  vec3 f = vec3(0.115, 0.016, 0.06);
  d = min(d, sdCapsule(q, f, vec3(0.06, 0.012, 0.16), 0.013));
  d = min(d, sdCapsule(q, f, vec3(0.12, 0.012, 0.18), 0.013));
  d = min(d, sdCapsule(q, f, vec3(0.18, 0.012, 0.15), 0.013));
  d = min(d, sdCapsule(q, f, vec3(0.11, 0.012, -0.05), 0.013));
  return d;
}

// Hat in head rest space: a floppy red cone that bends back, a fur brim and a pom-pom.
float dHatRed(vec3 q) {
  float c1 = sdRoundCone(q, vec3(0.0, 1.1, 0.07), vec3(0.0, 1.36, -0.08), 0.2, 0.07);
  float c2 = sdRoundCone(q, vec3(0.0, 1.36, -0.08), vec3(0.06, 1.3, -0.32), 0.07, 0.03);
  return smin(c1, c2, 0.04);
}
float dHatFur(vec3 q) {
  vec3 b = rotX(q - vec3(0.0, 1.08, 0.08), 0.35);
  vec2 t = vec2(length(b.xz) - 0.215, b.y);
  float brim = length(t) - 0.055;
  float pom = length(q - vec3(0.07, 1.27, -0.37)) - 0.075;
  return min(brim, pom);
}

float map(vec3 p) {
  vec3 qb = JP(J_BODY), qh = JP(J_HEAD);
  float d = smin(dBody(qb), dHead(qh), 0.13);
  d = smin(d, dTail(JP(J_TAIL)), 0.05);
  d = smin(d, dWing(JP(J_WINGL), 1.0), 0.02);
  d = smin(d, dWing(JP(J_WINGR), -1.0), 0.02);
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
  d = min(d, min(dWing(JP(J_WINGL), 1.0), dWing(JP(J_WINGR), -1.0)));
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
    vec3 shut = mix(plumage(q) * 0.92, C_EYE, smoothstep(0.32, 0.18, arc) * step(abs(u), 0.95));
    kind = mix(1.0, 0.0, step(0.5, uJoy));
    return mix(col, shut, step(0.5, uJoy));
  }
  if (r.y > edge) { kind = 0.0; return mix(plumage(q) * 0.9, C_EYE, smoothstep(0.012, 0.0, r.y - edge) * 0.8); }
  return col;
}

float mapMat(vec3 p, out vec4 mat) {
  vec3 qb = JP(J_BODY), qh = JP(J_HEAD), qt = JP(J_TAIL), qwl = JP(J_WINGL), qwr = JP(J_WINGR);
  vec3 qbl = JP(J_BEAKLO), qll = JP(J_LEGL), qlr = JP(J_LEGR);
  float db = dBody(qb), dh = dHead(qh);
  float h = sminK(db, dh, 0.13);
  float d = mix(dh, db, h) - 0.13 * h * (1.0 - h);
  vec3 col = mix(plumage(qh), plumage(qb), h);
  float kind = 0.0;

  float dt = dTail(qt);
  h = sminK(d, dt, 0.05); col = mix(C_TAIL * mix(1.0, 0.75, smoothstep(-0.5, -0.8, qt.z)), col, h); d = mix(dt, d, h) - 0.05 * h * (1.0 - h);

  float dw = dWing(qwl, 1.0);
  h = sminK(d, dw, 0.02); col = mix(wingCol(qwl, 1.0), col, h); d = mix(dw, d, h) - 0.02 * h * (1.0 - h);
  dw = dWing(qwr, -1.0);
  h = sminK(d, dw, 0.02); col = mix(wingCol(qwr, -1.0), col, h); d = mix(dw, d, h) - 0.02 * h * (1.0 - h);

  float dl = min(dLeg(qll, 1.0), dLeg(qlr, -1.0));
  h = sminK(d, dl, 0.03); col = mix(C_LEG, col, h); kind = h < 0.5 ? 3.0 : kind; d = mix(dl, d, h) - 0.03 * h * (1.0 - h);

  float dbk = min(dBeakUp(qh), dBeakLo(qbl));
  if (dbk < d) { d = dbk; col = C_BEAK; kind = 2.0; }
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
  mat = vec4(col, kind);
  return d;
}
`,
};
