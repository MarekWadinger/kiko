// One WebGL context that raymarches the model's distance field for every <sing-bird> on the page.
// Each bird owns a plain 2D canvas; a frame renders into the shared canvas and is copied across
// at once, so the page needs one GL context and one compiled shader however many birds it shows.

import { MODEL } from './pip3d-model.js';

// The bird's box maps onto the world like this: a box is BOX_UNITS model units wide, and the
// camera target sits at TARGET, drawn at TARGET_BOX (fractions of the box from its top left).
export const FRAME = {
  boxUnits: 1.5,
  target: [0, 0.55, 0],
  targetBox: [0.5, 0.58],
  // The canvas reaches past the box so hops, raised wings and the hat are not clipped.
  canvas: { left: -0.25, top: -0.5, width: 1.5, height: 1.62 },
  camDist: 8,
  pitch: 9,
};

const VIEWS = { front: 0, 'three-quarter': 52, side: 90 };
export const viewYaw = (v) => (v in VIEWS ? VIEWS[v] : Number.isFinite(parseFloat(v)) ? parseFloat(v) : VIEWS['three-quarter']);

export function camera(yawDeg, pitchDeg = FRAME.pitch) {
  const y = (yawDeg * Math.PI) / 180, p = (pitchDeg * Math.PI) / 180;
  const dir = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  const T = FRAME.target;
  const pos = T.map((t, i) => t + FRAME.camDist * dir[i]);
  const f = dir.map((d) => -d);
  const r = norm([-f[2], 0, f[0]]); // cross(f, up)
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { pos, f, r, u };
}
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// World point -> fraction of the bird's box (x from the left, y from the top) and depth.
export function project(cam, P) {
  const v = P.map((x, i) => x - cam.pos[i]);
  const depth = dot(v, cam.f);
  const k = FRAME.camDist / depth;
  return [FRAME.targetBox[0] + (dot(v, cam.r) * k) / FRAME.boxUnits, FRAME.targetBox[1] - (dot(v, cam.u) * k) / FRAME.boxUnits, depth];
}

const VERT = `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const jointDefines = MODEL.joints.map((j, i) => `#define J_${j.name.toUpperCase()} ${i}`).join('\n');

const FRAG = `
precision highp float;
#define NJ ${MODEL.joints.length}
${jointDefines}
uniform mat4 uJ[NJ];
uniform vec3 uCamPos, uCamR, uCamU, uCamF;
uniform vec4 uView;    // canvas px per box, canvas height px, box x of canvas left, box y of canvas top
uniform vec4 uBound;   // world centre xyz, radius
uniform vec4 uShadow;  // ground x, z, radius, strength
uniform float uLid, uTilt, uJoy, uHat, uQuality;
uniform vec2 uWing;    // lift of the left and right wing, degrees
#define JP(J) ((uJ[J] * vec4(p, 1.0)).xyz)

float sdEllipsoid(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1.0 / l2;
  vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2;
  vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv); float y2 = y * y * l2; float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
// Blend factor h of the smooth union of a and b: d = mix(b, a, h) - k h (1 - h).
float sminK(float a, float b, float k) { return clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); }
float smin(float a, float b, float k) { float h = sminK(a, b, k); return mix(b, a, h) - k * h * (1.0 - h); }
vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }

${MODEL.glsl}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.0015, -0.0015);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}
float ao(vec3 p, vec3 n) {
  float o = 0.0, w = 1.0;
  for (int i = 1; i <= 4; i++) { float h = 0.03 * float(i); o += w * (h - map(p + n * h)); w *= 0.6; }
  return clamp(1.0 - 2.2 * o, 0.0, 1.0);
}
float softShadow(vec3 ro, vec3 rd) {
  float res = 1.0, t = 0.02;
  for (int i = 0; i < 14; i++) {
    if (float(i) >= uQuality * 14.0) break;
    float h = mapShadow(ro + rd * t);
    res = min(res, 5.0 * h / t);
    t += clamp(h, 0.02, 0.12);
    if (res < 0.02 || t > 1.2) break;
  }
  return clamp(res, 0.0, 1.0);
}
vec3 toLin(vec3 c) { return c * c; }
vec3 toSrgb(vec3 c) { return sqrt(max(c, 0.0)); }

vec3 shade(vec3 p, vec3 rd) {
  vec4 m; mapMat(p, m);
  vec3 n0 = calcNormal(p);
  vec3 n = fluffNormal(p, n0, ${FRAME.boxUnits.toFixed(3)} / uView.x);
  vec3 v = -rd;
  vec3 alb = toLin(m.rgb);
  float kind = m.a;
  // Lights hang off the camera so the bird is always lit like a product shot, from any angle.
  vec3 key = normalize(-0.4 * uCamR + 0.8 * uCamU - 0.85 * uCamF);
  vec3 fill = normalize(0.8 * uCamR + 0.1 * uCamU - 0.4 * uCamF);
  vec3 rimDir = normalize(0.35 * uCamR + 0.5 * uCamU + 0.9 * uCamF);
  float occ = ao(p, n0);
  float sh = uQuality > 0.0 ? softShadow(p + n * 0.01, key) : 1.0;
  float wrap = clamp((dot(n, key) + 0.45) / 1.45, 0.0, 1.0);
  vec3 col = alb * vec3(1.05, 0.98, 0.9) * 1.25 * wrap * mix(0.7, 1.0, sh);
  col += alb * vec3(0.55, 0.62, 0.8) * 0.32 * clamp(0.5 + 0.5 * dot(n, fill), 0.0, 1.0);
  // Sky from above and warm bounce from below fill the shadows softly.
  col += alb * mix(vec3(0.22, 0.17, 0.12), vec3(0.42, 0.46, 0.55), 0.5 + 0.5 * n.y) * 0.55 * occ;
  col *= mix(0.55, 1.0, occ);
  float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
  float rim = fres * clamp(0.3 + dot(n, rimDir), 0.0, 1.0);
  vec3 hv = normalize(key + v);
  if (kind < 0.5) {
    // Feathers: a soft fuzz of light caught at grazing angles, tinted by the plumage, and only a
    // broad, faint sheen, so the bird reads as down rather than plastic.
    col += rim * mix(vec3(0.75, 0.82, 1.0), alb * 2.5 + 0.2, 0.5) * 0.45;
    col += alb * fres * 0.45 * occ;
    col += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, hv), 0.0), 6.0) * 0.025 * sh;
  } else if (kind < 1.5) {
    // Eye: a glossy black bead with a big catch-light and a small second one.
    vec3 r = reflect(rd, n);
    vec3 cl1 = normalize(-0.5 * uCamR + 0.7 * uCamU - 0.9 * uCamF);
    vec3 cl2 = normalize(0.5 * uCamR - 0.45 * uCamU - 0.9 * uCamF);
    col = alb * 0.4 + vec3(0.05, 0.06, 0.08) * (0.5 + 0.5 * n.y);
    col += vec3(1.0) * smoothstep(0.88, 0.9, dot(r, cl1)) * 1.6;
    col += vec3(1.0) * smoothstep(0.975, 0.982, dot(r, cl2)) * 0.9;
    col += rim * vec3(0.3, 0.35, 0.45) * 0.6;
  } else if (kind < 2.5 || kind < 3.5) {
    // Beak and legs: smooth keratin with a modest highlight.
    col += vec3(1.0) * pow(max(dot(n, hv), 0.0), 40.0) * (kind < 2.5 ? 0.35 : 0.15) * sh;
    col += rim * vec3(0.6, 0.65, 0.8) * 0.35;
  } else {
    // Hat: plush felt and fur.
    col += rim * vec3(1.0, 0.9, 0.9) * 0.5;
    col += alb * fres * 0.3;
  }
  return toSrgb(col);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 box = vec2(uView.z + fc.x / uView.x, uView.w + (uView.y - fc.y) / uView.x);
  vec2 o = vec2(box.x - ${FRAME.targetBox[0].toFixed(3)}, ${FRAME.targetBox[1].toFixed(3)} - box.y) * ${FRAME.boxUnits.toFixed(3)};
  vec3 target = vec3(${FRAME.target.map((x) => x.toFixed(3)).join(', ')});
  vec3 ro = uCamPos;
  vec3 rd = normalize(target + uCamR * o.x + uCamU * o.y - ro);
  float pix = ${FRAME.boxUnits.toFixed(3)} / uView.x / ${FRAME.camDist.toFixed(1)}; // radians per pixel

  // Contact shadow: a soft blob on the ground under the bird.
  vec4 outc = vec4(0.0);
  if (rd.y < 0.0) {
    vec3 g = ro + rd * (-ro.y / rd.y);
    vec2 dg = (g.xz - uShadow.xy) / uShadow.z;
    float s = exp(-3.2 * dot(dg * vec2(1.0, 1.25), dg * vec2(1.0, 1.25)));
    outc = vec4(0.0, 0.0, 0.0, 0.5 * s * uShadow.w);
  }

  // Only march inside the bounding sphere.
  vec3 oc = ro - uBound.xyz;
  float b = dot(oc, rd), c = dot(oc, oc) - uBound.w * uBound.w, disc = b * b - c;
  if (disc > 0.0) {
    float sq = sqrt(disc);
    float t = max(-b - sq, 0.0), tEnd = -b + sq;
    float best = 1e9, bestT = t;
    bool hit = false;
    for (int i = 0; i < 90; i++) {
      float d = map(ro + rd * t);
      float ratio = d / (t * pix);
      if (ratio < best) { best = ratio; bestT = t; }
      if (d < 0.0004 * t) { hit = true; break; }
      t += d * 0.85;
      if (t > tEnd) break;
    }
    // Rays that just miss still cover part of their pixel: that keeps the silhouette smooth.
    float cover = hit ? 1.0 : clamp(1.0 - best, 0.0, 1.0);
    if (cover > 0.0) {
      vec3 col = shade(ro + rd * bestT, rd);
      // Premultiplied alpha over the shadow, whose colour is black.
      outc = vec4(col * cover, cover + outc.a * (1.0 - cover));
    }
  }
  gl_FragColor = outc;
}
`;

let shared;

// Returns the renderer, or null when WebGL or the shader is not available.
export function getRenderer() {
  if (shared !== undefined) return shared;
  shared = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    for (const n of ['uJ', 'uCamPos', 'uCamR', 'uCamU', 'uCamF', 'uView', 'uBound', 'uShadow', 'uLid', 'uTilt', 'uJoy', 'uHat', 'uQuality', 'uWing'])
      U[n] = gl.getUniformLocation(prog, n);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    shared = { gl, canvas, U, draw };
  } catch (err) {
    console.warn('sing-bird: 3D unavailable, using the flat bird.', err);
    shared = null;
  }
  return shared;
}

// Draws one bird into ctx (a 2D context on the bird's own canvas, sized w × h device px).
// f: { inv (joint inverse matrices), cam, bound [x,y,z,r], shadow [x,z,r,s], lid, tilt, joy, hat, quality,
//      wing [left, right] lift in degrees }
function draw(ctx, w, h, pxPerBox, f) {
  const { gl, canvas, U } = shared;
  if (gl.isContextLost()) return;
  if (canvas.width < w || canvas.height < h) {
    canvas.width = Math.max(canvas.width, w);
    canvas.height = Math.max(canvas.height, h);
  }
  // Render into the bottom-left w × h corner; gl_FragCoord.y counts from the bottom.
  gl.viewport(0, 0, w, h);
  gl.uniformMatrix4fv(U.uJ, false, f.inv);
  gl.uniform3fv(U.uCamPos, f.cam.pos);
  gl.uniform3fv(U.uCamR, f.cam.r);
  gl.uniform3fv(U.uCamU, f.cam.u);
  gl.uniform3fv(U.uCamF, f.cam.f);
  gl.uniform4f(U.uView, pxPerBox, h, FRAME.canvas.left, FRAME.canvas.top);
  gl.uniform4fv(U.uBound, f.bound);
  gl.uniform4fv(U.uShadow, f.shadow);
  gl.uniform1f(U.uLid, f.lid);
  gl.uniform1f(U.uTilt, f.tilt);
  gl.uniform1f(U.uJoy, f.joy);
  gl.uniform1f(U.uHat, f.hat ? 1 : 0);
  gl.uniform1f(U.uQuality, f.quality);
  gl.uniform2fv(U.uWing, f.wing ?? [0, 0]);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
}
