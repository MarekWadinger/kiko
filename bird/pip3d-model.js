// Kiko in 3D: a Fischer's lovebird (Agapornis fischeri) shaped like a vinyl toy, built from signed
// distance fields. Kiko is modelled on a real pet lovebird and is the mascot of the Kiko apps, drawn
// in the same flat style as Sing's robin Pip so either model drops into the other's animations.
//
// Model contract: what pip3d-rig.js, pip3d-render.js and every clip in pip3d-anim.js need
// from a model. A new bird that keeps this contract reuses all the animations unchanged.
//
//   Space     metres-ish model units, y up, the bird faces +z, its left wing is on +x.
//             It stands on y = 0 at x = z = 0 and is about 1.3 tall without the hat.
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
//             kind: 0 feathers, 1 eye, 2 beak, 3 legs, 4 hat. Parts are drawn in their own joint
//             space: JP(J_HEAD) maps a world point into the head's rest space, and so on for each
//             joint (J_<NAME> upper-cased). The renderer supplies the helpers (sdEllipsoid,
//             sdRoundCone, sdCapsule, smin, sminK, rotX/Y/Z) and the uniforms uLid, uTilt, uJoy,
//             uHat, uPhones, uWing, uFluff.
//   anchors   { joint, p } points the effects hang on: beakTip, beakBase (notes leave along this
//             line), headTop ("?", confetti, sparkles), hatTop ("?" when festive), eyeL, eyeR (tear),
//             centre, wingL, wingR (whoosh marks of a fast wingbeat).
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
  name: "Kiko, Fischer's lovebird (3D)",
  beakOpen: 38,
  bound: { c: [0, 0.68, -0.08], r: 1.12 },
  joints: [
    { name: 'root', parent: null, pivot: [0, 0, 0] },
    { name: 'body', parent: 'root', pivot: [0, 0.28, 0] },
    { name: 'head', parent: 'body', pivot: [0, 0.76, 0.06] },
    { name: 'beakLo', parent: 'head', pivot: [0, 0.82, 0.4] },
    { name: 'hat', parent: 'head', pivot: [0, 1.21, 0.075] },
    { name: 'wingL', parent: 'body', pivot: [0.27, 0.74, 0.04], sign: [1, -1, 1] },
    { name: 'wingR', parent: 'body', pivot: [-0.27, 0.74, 0.04], sign: [1, 1, -1] },
    { name: 'tail', parent: 'body', pivot: [0, 0.38, -0.34] },
    { name: 'legL', parent: 'root', pivot: [0.1, 0.3, 0.03] },
    { name: 'legR', parent: 'root', pivot: [-0.1, 0.3, 0.03] },
  ],
  anchors: {
    beakTip: { joint: 'head', p: [0, 0.82, 0.6] },
    beakBase: { joint: 'head', p: [0, 0.86, 0.4] },
    headTop: { joint: 'head', p: [0, 1.3, 0.1] },
    hatTop: { joint: 'hat', p: [0, 1.6, 0] },
    eyeL: { joint: 'head', p: [0.2, 0.985, 0.33] },
    eyeR: { joint: 'head', p: [-0.2, 0.985, 0.33] },
    centre: { joint: 'body', p: [0, 0.6, 0] },
    wingL: { joint: 'wingL', p: [0.31, 0.56, -0.24] },
    wingR: { joint: 'wingR', p: [-0.31, 0.56, -0.24] },
  },

  glsl: /* glsl */ `
// ---- colours (sRGB) ----
// A small flat palette, like a vinyl toy, taken from the real Kiko: green back and wings, the last
// flight feathers a muted grey-green with pale edges, a lime belly, a yellow breast with an orange
// throat, one yellow over the crown, nape and neck to the shoulders, one round olive-brown mask over
// the face taking in both eyes and the beak base, one red beak with a thin line of bare white skin at its base,
// a bare white ring round each eye and a flat seafoam-teal tail. Every region has a hard edge.
const vec3 C_GREEN = vec3(0.24, 0.70, 0.27);
const vec3 C_FLIGHT = vec3(0.13, 0.52, 0.25);
const vec3 C_FLIGHT2 = vec3(0.16, 0.58, 0.27);
const vec3 C_LIME = vec3(0.70, 0.87, 0.24);
const vec3 C_YELLOW = vec3(1.0, 0.81, 0.18);
const vec3 C_ORANGE = vec3(0.98, 0.52, 0.18);
const vec3 C_MASK = vec3(0.56, 0.37, 0.19);
const vec3 C_TEAL = vec3(0.435, 0.71, 0.647);
const vec3 C_TEAL2 = vec3(0.33, 0.60, 0.54);
const vec3 C_PRIMARY = vec3(0.42, 0.47, 0.40);
const vec3 C_EDGE = vec3(0.84, 0.86, 0.83);
const vec3 C_RING = vec3(0.99, 0.98, 0.96);
const vec3 C_BLUSH = vec3(1.0, 0.40, 0.30);
const vec3 C_BEAK = vec3(0.92, 0.17, 0.20);
const vec3 C_CERE = vec3(0.97, 0.95, 0.92);
const vec3 C_MOUTH = vec3(0.45, 0.16, 0.20);
const vec3 C_LEG = vec3(0.64, 0.65, 0.72);
const vec3 C_EYE = vec3(0.04, 0.03, 0.04);
const vec3 C_HAT = vec3(0.88, 0.16, 0.20);
const vec3 C_FUR = vec3(0.98, 0.98, 0.98);
const vec3 C_PHONE = vec3(0.9, 0.9, 0.92);
const vec3 C_PAD = vec3(0.95, 0.95, 0.95);
const vec3 C_STEEL = vec3(0.74, 0.76, 0.8);
const vec3 C_MESH = vec3(0.86, 0.86, 0.88);

const vec3 HEAD_C = vec3(0.0, 0.97, 0.1);
const vec3 HEAD_R = vec3(0.345, 0.325, 0.33);
const float EYE_R = 0.088;
const float RING = 0.052;              // width of the bare white skin round the eye
const vec3 EYE_L = vec3(0.205, 1.0, 0.3);
// The brown face mask: one ellipsoid over the front of the head taking in both eyes, the forehead
// between them, the beak base and the chin under it.
// Centred well forward, so from the front its edge arcs over the forehead and under the chin.
const vec3 MASK_C = vec3(0.0, 0.97, 0.4);
const vec3 MASK_R = vec3(0.47, 0.23, 0.58);

// A hard step about edge, about one pixel wide on a mid-sized bird: colour regions never blend.
float crisp(float edge, float x) { return smoothstep(edge - 0.004, edge + 0.004, x); }

vec3 eyeCentre(vec3 q) { return vec3(sign(q.x) * EYE_L.x, EYE_L.yz); }
// Plumage by rest-space position, one design over head and body alike, so the colours run on across
// the neck without a seam. Down the front: an orange throat under the beak, the yellow breast and the
// lime belly, the borders curving up towards the sides. Behind: one yellow from the nape over the
// back of the neck and over the crown, down to the green back between the wings, lime below them
// to the tail.
vec3 plumage(vec3 q) {
  float front = crisp(0.0, q.z + 0.06 - 0.35 * max(0.0, 0.45 - q.y));
  float y = q.y - 0.9 * q.x * q.x;
  vec3 fr = mix(C_LIME, C_YELLOW, crisp(0.46, y + 0.05 * q.z));
  float throat = 1.0 - crisp(1.0, length((q - vec3(0.0, 0.76, 0.3)) / vec3(0.27, 0.15, 0.3)));
  fr = mix(fr, C_ORANGE, throat);
  // The back is green only up between the wings; the flanks and rump under them are lime.
  vec3 back = mix(C_LIME, C_GREEN, crisp(0.5, q.y - 0.9 * q.x * q.x));
  back = mix(back, C_YELLOW, crisp(0.78, q.y - 0.8 * q.x * q.x));
  return mix(back, fr, front);
}
// Happy closed eyes: a dark "^" in the eye's own units (u forward, v up), an arc of a circle with
// round ends, the same thickness all along.
float joyLine(vec3 r) {
  vec2 p = vec2(r.z, r.y) / EYE_R - vec2(0.0, -0.55);
  const float R = 0.95;
  vec2 e = R * vec2(0.88, 0.47);       // the arc's ends, 62 degrees either side of the top
  float d = p.y > 0.47 * length(p) ? abs(length(p) - R) : min(length(p - e), length(p - vec2(-e.x, e.y)));
  return smoothstep(0.25, 0.2, d);
}
// The head: the plumage under one round olive-brown mask over both eyes and the beak base, the white
// eye-rings inside it and a small blush below each eye. Happy, the rings close and the "^" shows.
vec3 headPlumage(vec3 q, vec3 qp) {
  vec3 c = plumage(qp);
  // (length - 1) times the smallest radius is close to a distance, so the edge stays one pixel wide.
  // The mask ends just under the beak, above the neck, so no head pose cuts it on the seam.
  // Over the forehead the top rises in the middle, so from the front the mask reads as one round disc.
  vec3 mr = MASK_R + vec3(0.0, step(MASK_C.y, q.y) * (0.06 + 0.05 * max(0.0, 1.0 - q.x * q.x / 0.1)), 0.0);
  c = mix(c, C_MASK, 1.0 - crisp(0.0, (length((q - MASK_C) / mr) - 1.0) * 0.24));
  vec3 r = q - eyeCentre(q);
  float dr = length(r);
  vec3 a = vec3(abs(q.x), q.y, q.z);
  float blush = 1.0 - crisp(0.045, length((a - vec3(0.25, 0.875, 0.27)) / vec3(1.0, 0.75, 1.0)));
  c = mix(c, C_BLUSH, blush * 0.7);
  if (uJoy > 0.5) return mix(c, C_EYE, joyLine(r));
  return mix(c, C_RING, smoothstep(0.004, -0.004, dr - EYE_R - RING));
}

// Puffed feathers: the surface swells into one smooth round ball, no tufts or dents.
// w fades it out where it should stay sleek (the face, so the eyes are not buried).
float fluffed(float d, vec3 q, float w) {
  return uFluff <= 0.0 ? d : d - uFluff * w * 0.05;
}

float dBody(vec3 q) {
  float back = sdEllipsoid(rotX(q - vec3(0.0, 0.5, -0.1), 0.45), vec3(0.37, 0.31, 0.43));
  float breast = sdEllipsoid(q - vec3(0.0, 0.57, 0.1), vec3(0.365, 0.36, 0.33));
  float belly = sdEllipsoid(q - vec3(0.0, 0.41, 0.01), vec3(0.35, 0.27, 0.32));
  return fluffed(smin(smin(back, breast, 0.12), belly, 0.1), q, 1.0);
}

float dHead(vec3 q) {
  float h = sdEllipsoid(q - HEAD_C, HEAD_R);
  // Cheeks puff out a little below the eyes, which reads as soft and round from the front.
  float cheek = sdEllipsoid(vec3(abs(q.x), q.y, q.z) - vec3(0.1, 0.85, 0.23), vec3(0.17, 0.13, 0.15));
  return fluffed(smin(h, cheek, 0.07), q, smoothstep(0.24, 0.06, q.z));
}

// ---- beak ----
// The upper mandible is an arc over a solid core: thick where it leaves the face, it curves
// forward and down into a thin hook that tucks back under, the parrot's signature at any size.
const vec2 BK_C = vec2(0.41, 0.82);   // (z, y) centre of the hook's curve
const float BK_R = 0.12;
const float BK_SWEEP = 2.3;            // radians from straight up round to the tip
// Position along the hook, 0 at the forehead to 1 at the tip, and the distance to its centre line.
float beakArc(vec3 q, out float t) {
  vec2 v = vec2(q.z - BK_C.x, q.y - BK_C.y);
  float th = atan(v.x, v.y);           // 0 up, pi/2 forward, pi down
  if (th < -1.6) th += 6.2832;         // behind and below the centre belongs to the tip end
  t = clamp(th / BK_SWEEP, 0.0, 1.0);
  float a = t * BK_SWEEP;
  float r = mix(0.07, 0.01, t * t);
  // Broad at the base and narrowing to the tip, so from the front it is a tapering wedge.
  return length(vec3(q.x * mix(0.85, 1.6, t), v - vec2(sin(a), cos(a)) * BK_R)) - r;
}
float dBeakUp(vec3 q) {
  // Far from the beak a sphere round it is enough, and saves the atan on most march steps.
  float far = length(q - vec3(0.0, 0.83, 0.47)) - 0.19;
  if (far > 0.05) return far;
  float t;
  float arc = beakArc(q, t);
  // The solid of the upper mandible ends on the cutting edge, a line from the gape down to the
  // tip, so the hook reads as a point with the lower mandible tucked in behind it.
  float core = sdEllipsoid(q - vec3(0.0, 0.86, 0.44), vec3(0.075, 0.08, 0.075));
  float above = dot(vec2(q.z - 0.4, q.y - 0.8), vec2(0.51, 0.86));
  return smin(arc, max(core, -above), 0.02);
}
// The lower mandible: a short deep scoop that sits inside the hook.
float dBeakLo(vec3 q) {
  vec3 s = q; s.y = 0.79 + (s.y - 0.79) * 1.2;
  return sdRoundCone(s, vec3(0.0, 0.79, 0.395), vec3(0.0, 0.768, 0.47), 0.06, 0.026) / 1.2;
}
float dMouth(vec3 q) { return sdEllipsoid(q - vec3(0.0, 0.8, 0.41), vec3(0.05, 0.04, 0.055)); }
// The tongue sits inside the lower mandible, so a half-open beak (talk, sing) never shows it; it shows
// as a dark gape when the beak opens wide.
float dTongue(vec3 q) { return sdEllipsoid(q - vec3(0.0, 0.815, 0.415), vec3(0.036, 0.026, 0.04)); }

// Happy eyes shut flush with the face, which then draws the "^" (headPlumage), so no bulge shows.
float dEyes(vec3 q) { return length(q - eyeCentre(q)) - EYE_R * (uJoy > 0.5 ? 0.3 : 1.0); }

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
  // Green coverts like the back; the flight feathers alternate two darker greens so each reads. Only
  // the last feather, the longest, is grey-green with a thin pale edge where it reaches past the rest.
  if (id < 0.5) return C_GREEN;
  vec3 v = vec3(q.x * side, q.yz) - W_SHOULDER;
  vec3 c = mod(id, 2.0) < 0.5 ? C_FLIGHT2 : C_FLIGHT;
  float tip = crisp(0.42, dot(v, W_ALONG)) * step(id, 1.5);
  c = mix(c, C_PRIMARY, tip);
  return mix(c, C_EDGE, smoothstep(0.5, 0.62, across) * tip);
}
float wingSpread(float lift) { return smoothstep(15.0, 75.0, lift); }

// ---- tail ----
// Three feathers, the same flat rounded-point blades as the wing's flight feathers, grow out of the
// rump and slope down along the back, converging, the middle one longest so the tips step.
vec3 tailS(vec3 q) { return rotX(q - vec3(0.0, 0.54, -0.3), 0.55); }
// 0 where the tail leaves the body, 1 at its tip.
float tailT(vec3 q) { return clamp((-tailS(q).z - 0.04) / 0.6, 0.0, 1.0); }
// One feather of half length l and half width hw running back along -z, built like dFeather: it
// narrows towards its rounded point and bows by bow half widths along +x.
float dTailFeather(vec3 s, float l, float hw, float bow) {
  float t = clamp(-s.z / (2.0 * l), 0.0, 1.0);
  return sdEllipsoid(vec3(s.x - bow * hw * t, s.y, s.z + l), vec3(hw * mix(1.15, 0.75, t), 0.03, l));
}
// outer is 1 where the outer pair is nearer than the middle feather, so they can take a darker teal.
float dTailId(vec3 q, out float outer) {
  vec3 s = tailS(q);
  float dm = dTailFeather(s, 0.33, 0.09, 0.0);
  // The outer pair sit just under the middle one, bowed in towards it and a step shorter.
  vec3 o = rotY(vec3(abs(s.x), s.y + 0.02, s.z) - vec3(0.13, 0.0, 0.0), -0.05);
  float dp = dTailFeather(o, 0.28, 0.08, -0.5);
  outer = crisp(0.0, dm - dp);
  return min(dm, dp) * 0.85;
}
float dTail(vec3 q) { float outer; return dTailId(q, outer); }

// Zygodactyl feet: two toes forward and two back, curled round the ground like a perch.
float dLeg(vec3 q, float side) {
  q.x *= side;
  float d = sdCapsule(q, vec3(0.1, 0.3, 0.03), vec3(0.11, 0.05, 0.05), 0.026);
  vec3 f = vec3(0.11, 0.03, 0.05);
  d = min(d, sdCapsule(q, f, vec3(0.07, 0.02, 0.16), 0.02));
  d = min(d, sdCapsule(q, f, vec3(0.15, 0.02, 0.16), 0.02));
  d = min(d, sdCapsule(q, f, vec3(0.075, 0.02, -0.05), 0.019));
  d = min(d, sdCapsule(q, f, vec3(0.145, 0.02, -0.05), 0.019));
  return d;
}

// Hat in head rest space: a floppy red cone that bends back, a fur brim and a pom-pom,
// modelled for a smaller head and drawn HAT_S times larger.
const float HAT_S = 1.16;
vec3 hatQ(vec3 q) { return (q - vec3(0.0, 1.21, 0.075)) / HAT_S + vec3(0.0, 1.12, 0.08); }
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

// White over-ear headphones in head rest space: big rounded-rectangle cups (taller than wide) on
// thick cushions, a steel frame whose ends drop straight into the cup tops, a wide mesh canopy
// resting on the crown, and a crown dial on top of the right cup (-x).
const vec3 PH_C = vec3(0.0, 0.95, 0.02);
float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
// A yz rounded rectangle extruded along x, its x edges rounded by e.
float sdSlab(vec3 q, vec2 b, float r, float h, float e) {
  vec2 w = vec2(sdRoundRect(q.yz, b - e, r - e), abs(q.x) - h + e);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - e;
}
vec3 phA(vec3 q) { return vec3(abs(q.x), q.y, q.z) - PH_C; }
float dPhoneShell(vec3 q) {
  float cup = sdSlab(phA(q) - vec3(0.46, 0.0, 0.0), vec2(0.165, 0.135), 0.09, 0.05, 0.02);
  vec3 c = q - PH_C - vec3(-0.47, 0.18, 0.07);
  vec2 dc = abs(vec2(length(c.xz), c.y)) - vec2(0.026, 0.02);
  return min(cup, min(max(dc.x, dc.y), 0.0) + length(max(dc, 0.0)) - 0.004);
}
float dPhonePad(vec3 q) {
  return sdSlab(phA(q) - vec3(0.37, 0.0, 0.0), vec2(0.155, 0.125), 0.085, 0.042, 0.03);
}
// The frame and canopy are elliptic arcs; scaling by the smaller radius keeps the tube near round.
float dPhoneFrame(vec3 q) {
  vec3 a = phA(q);
  float e = (length(a.xy / vec2(0.46, 0.47)) - 1.0) * 0.46;
  return max(length(vec2(e, a.z + 0.01)) - 0.014, 0.15 - a.y);
}
float dPhoneMesh(vec3 q) {
  vec3 a = phA(q);
  float e = (length(a.xy / vec2(0.385, 0.415)) - 1.0) * 0.385;
  return max(sdRoundRect(vec2(e, a.z + 0.01), vec2(0.008, 0.075), 0.008), 0.17 - a.y);
}
float dPhones(vec3 q) { return min(min(dPhoneShell(q), dPhonePad(q)), min(dPhoneFrame(q), dPhoneMesh(q))); }

float map(vec3 p) {
  vec3 qb = JP(J_BODY), qh = JP(J_HEAD);
  float d = smin(dBody(qb), dHead(qh), 0.13);
  d = smin(d, dTail(JP(J_TAIL)), 0.1);
  d = smin(d, dWing(JP(J_WINGL), 1.0, wingSpread(uWing.x)), 0.035);
  d = smin(d, dWing(JP(J_WINGR), -1.0, wingSpread(uWing.y)), 0.035);
  d = min(d, dBeakUp(qh));
  vec3 qbl = JP(J_BEAKLO);
  d = min(d, min(dBeakLo(qbl), dTongue(qbl)));
  d = min(d, dEyes(qh));
  d = smin(d, dLeg(JP(J_LEGL), 1.0), 0.03);
  d = smin(d, dLeg(JP(J_LEGR), -1.0), 0.03);
  if (uPhones > 0.5) d = min(d, dPhones(qh));
  else if (uHat > 0.5) { vec3 qt = JP(J_HAT); d = min(d, min(dHatRed(qt), dHatFur(qt))); }
  return d;
}

// Closed-lid colour over an eye: the white of the eye-ring, with a dark lash line on the lid's edge.
vec3 eyeMat(vec3 q, out float kind) {
  vec3 r = q - eyeCentre(q);
  // The lid line drops with lid, and tilt slants it down towards the back of the eye (sad).
  float edge = EYE_R * (1.05 - 2.2 * clamp(uLid, 0.0, 1.0)) + uTilt * r.z * 1.2;
  kind = 1.0;
  vec3 col = C_EYE;
  if (uJoy > 0.5) { kind = 0.0; return headPlumage(q, q); }
  if (r.y > edge) { kind = 0.0; return mix(C_RING, C_EYE, smoothstep(0.014, 0.004, r.y - edge)); }
  return col;
}

float mapMat(vec3 p, out vec4 mat) {
  vec3 qb = JP(J_BODY), qh = JP(J_HEAD), qt = JP(J_TAIL), qwl = JP(J_WINGL), qwr = JP(J_WINGR);
  vec3 qbl = JP(J_BEAKLO), qll = JP(J_LEGL), qlr = JP(J_LEGR);
  float sl = wingSpread(uWing.x), sr = wingSpread(uWing.y);
  float db = dBody(qb), dh = dHead(qh);
  float h = sminK(db, dh, 0.13);
  float d = mix(dh, db, h) - 0.13 * h * (1.0 - h);
  // The plumage is looked up at a position that slides from head space to body space across the
  // neck, so when the head moves the colour borders bend there instead of breaking into a notch.
  vec3 qn = mix(qh, qb, smoothstep(0.2, 0.8, h));
  vec3 col = mix(headPlumage(qh, qn), plumage(qn), smoothstep(0.46, 0.54, h));
  // A thin line of bare white skin where the upper beak meets the face, above the gape.
  float du = dBeakUp(qh);
  col = mix(col, C_CERE, smoothstep(0.016, 0.012, du) * step(0.8, qh.y) * (1.0 - smoothstep(0.4, 0.6, h)));
  float kind = 0.0;

  float outer;
  float dt = dTailId(qt, outer);
  h = sminK(d, dt, 0.1); col = mix(mix(col, mix(C_TEAL, C_TEAL2, outer), crisp(0.45, tailT(qt))), col, smoothstep(0.47, 0.53, h)); d = mix(dt, d, h) - 0.1 * h * (1.0 - h);

  // The wing's colours meet the body on a crisp line, so a folded wing does not look see-through.
  float dw = dWing(qwl, 1.0, sl);
  h = sminK(d, dw, 0.035); col = mix(wingCol(qwl, 1.0, sl), col, smoothstep(0.42, 0.58, h)); d = mix(dw, d, h) - 0.035 * h * (1.0 - h);
  dw = dWing(qwr, -1.0, sr);
  h = sminK(d, dw, 0.035); col = mix(wingCol(qwr, -1.0, sr), col, smoothstep(0.42, 0.58, h)); d = mix(dw, d, h) - 0.035 * h * (1.0 - h);

  float dl = min(dLeg(qll, 1.0), dLeg(qlr, -1.0));
  h = sminK(d, dl, 0.03); col = mix(C_LEG, col, h); kind = h < 0.5 ? 3.0 : kind; d = mix(dl, d, h) - 0.03 * h * (1.0 - h);

  float dlo = dBeakLo(qbl);
  if (du < d) { d = du; col = C_BEAK; kind = 2.0; }
  if (dlo < d) { d = dlo; col = C_BEAK; kind = 2.0; }
  float dto = dTongue(qbl);
  if (dto < d) { d = dto; col = C_MOUTH; kind = 2.0; }
  float dm = dMouth(qh);
  if (dm < d) { d = dm; col = C_MOUTH; kind = 2.0; }
  float de = dEyes(qh);
  if (de < d) { d = de; col = eyeMat(qh, kind); }
  if (uPhones > 0.5) {
    float ds = dPhoneShell(qh), dp = dPhonePad(qh), df = dPhoneFrame(qh), dm = dPhoneMesh(qh);
    if (ds < d) { d = ds; col = C_PHONE; kind = 3.0; }
    if (dp < d) { d = dp; col = C_PAD; kind = 4.0; }
    if (df < d) { d = df; col = C_STEEL; kind = 3.0; }
    if (dm < d) { d = dm; col = C_MESH; kind = 4.0; }
  } else if (uHat > 0.5) {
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
