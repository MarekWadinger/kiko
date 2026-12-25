// <kiko-bird>: Kiko, the lovebird mascot, as a live 3D model (WebGL), with the flat SVG bird
// from mascot2d.js as the fallback when WebGL is missing (or the page URL has ?pip2d).
//
//   <kiko-bird mood="sing" size="96" festive bubble="left" view="front"></kiko-bird>
//
// Attributes
//   mood     idle | talk | sing | groove | happy | sad | think | wave | cozy | sleep | angry   (looping pose, default idle)
//   size     edge of the square box in px (default 120); the bird reads from 48 px up
//   festive  Santa hat
//   headphones  white over-ear headphones (in place of the hat); the flat fallback leaves them out
//   calm     no random idle habits (head tilt, look, preen, stretch, head rub, poof, seed, bath)
//   bubble   "left" puts the speech bubble on the left side
//   view     front | three-quarter (default) | side | a yaw in degrees (0 = front, 90 = side)
//   turn     slow turntable; the value is degrees per second (default 30)
//
// Properties and methods
//   bird.level = 0.7;            // 0..1 voice loudness, opens the beak while mood is talk or sing (feed ~60×/s)
//   bird.say('Nice pitch!', 2500);
//   await bird.play('hop');      // one-shot action on top of the current mood, resolves when done
//   KikoBird.ACTIONS             // hop flap wave cheer spin nod shake dance fly-in (alias flyin) stretch preen tilt look headrub bob poof eat bath
//   bird.addEventListener('chirp', ...)  // a dream chirp while asleep, every 8-20 s; play a sound here if wanted
//
// play() cancels an action still running (its promise resolves early). The bird draws past its
// box during hops and fly-in, so keep ancestors overflow-visible. With prefers-reduced-motion
// every mood is one still frame, play() resolves at once and idle and sleep stay still. Birds off screen or on a hidden
// page are not drawn.
//
// The shapes live in pip3d-model.js and the moves in pip3d-anim.js; this file only plays clips
// on the joints the model contract names, so either can be swapped without touching the other.

import { KikoBird2D } from './mascot2d.js';
import { MODEL } from './pip3d-model.js';
import { MOODS, ACTIONS } from './pip3d-anim.js';
import { addClip, solve, anchor, apply } from './pip3d-rig.js';
import { getRenderer, camera, project, viewYaw, FRAME } from './pip3d-render.js';

const LABELS = {
  idle: 'Kiko the lovebird',
  talk: 'Kiko the lovebird, talking',
  sing: 'Kiko the lovebird, singing',
  groove: 'Kiko the lovebird, singing along with headphones on',
  happy: 'Kiko the lovebird, cheering',
  sad: 'Kiko the lovebird, looking sad',
  think: 'Kiko the lovebird, thinking',
  wave: 'Kiko the lovebird, waving hello',
  cozy: 'Kiko the lovebird, fluffed up and cozy',
  sleep: 'Kiko the lovebird, asleep',
  angry: 'Kiko the lovebird, cross',
};
// A level older than this means nobody is feeding the mic in, so the beak falls back to its own rhythm.
const LEVEL_STALE_MS = 400;
const MOOD_BLEND_MS = 350;
const ACTION_FADE_MS = 140;
// Idle Kiko does one of its habits every so often; a dream chirp comes every so often in sleep.
const FIDGET_MS = [9000, 22000];
const CHIRP_MS = [8000, 20000];
const FIDGETS = ['tilt', 'tilt', 'tilt', 'look', 'look', 'preen', 'stretch', 'headrub', 'poof', 'eat', 'bath'];
const DREAM_MS = 1800;
const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
// The colours of the bits each kind of seed throws off when Kiko pecks the pile: husk, kernel.
const SEEDS = { sunflower: ['#2f2f33', '#e4e1d8'], linseed: ['#8a5a2b', '#a8743e'], pumpkin: ['#e9e4c4', '#c9d9a0'] };
const SEED_KINDS = Object.keys(SEEDS);
// A small heap of the three seeds, in fx units round its foot on the ground: [kind, x, y, angle].
const PILE = [
  ['pumpkin', -13, -2, 70], ['sunflower', -5, -1, 100], ['linseed', 3, -1, 80], ['pumpkin', 11, -2, 115], ['sunflower', 16, -1, 75],
  ['sunflower', -10, -5, 130], ['linseed', -2, -5, 60], ['pumpkin', 6, -6, 95], ['linseed', 12, -5, 140],
  ['linseed', -6, -9, 110], ['sunflower', 1, -9, 85], ['pumpkin', 4, -12, 50],
];
const SEED_SVG = {
  sunflower: '<ellipse rx="2.2" ry="4.2" fill="#2f2f33"/><path d="M-.9-3.3V3.3M.9-3.3V3.3" stroke="#e4e1d8" stroke-width=".7"/>',
  linseed: '<ellipse rx="1.5" ry="2.6" fill="#8a5a2b"/><ellipse cx="-.4" cy="-.7" rx=".4" ry=".9" fill="#c08a52"/>',
  pumpkin: '<ellipse rx="2.6" ry="4" fill="#c9d9a0" stroke="#eef3d8" stroke-width=".8"/>',
};
const HUSK = 'M-2.8-1.2L2.8-.5L2 1.4L-2.2 1Z';
const DROP = 'M0-4.5C2-1.5 3.2.6 3.2 2.2A3.2 3.2 0 0 1-3.2 2.2C-3.2.6-2-1.5 0-4.5Z';
const GRAVITY = 3; // boxes per second squared
const PILE_Z = 0.52; // how far in front of the feet the seed pile lies, in model units

// A thrown bit, u seconds after launch from (x, y) at (vx, vy): it arcs out, lands on the ground
// line with one small bounce and then rests. All in boxes, y down. Returns [x, y, airborne].
function toss(x, y, vx, vy, ground, u) {
  const a = GRAVITY / 2;
  const land = (-vy + Math.sqrt(Math.max(0, vy * vy - 4 * a * (y - ground)))) / (2 * a);
  if (u < land) return [x + vx * u, y + vy * u + a * u * u, true];
  const up = -0.3 * (vy + GRAVITY * land), w = u - land, hop = -2 * up / GRAVITY, x1 = x + vx * land;
  if (w < hop) return [x1 + vx * 0.4 * w, ground + up * w + a * w * w, true];
  return [x1 + vx * 0.4 * hop, ground, false];
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Effects are drawn in an SVG over the canvas, in units of 1/200 of the box.
const FX_BOX = 200;
const C = FRAME.canvas;
const FX_VIEW = `${C.left * FX_BOX} ${C.top * FX_BOX} ${C.width * FX_BOX} ${C.height * FX_BOX}`;
// One filled outline for stem and flag, so the note has no joins or kinks.
const NOTE = '<ellipse rx="5.2" ry="4" transform="rotate(-22)"/><path d="M3.3 -1V-17.5Q3.3-18.6 4.4-18.4Q5.6-18.2 6.1-17C7.2-14.4 11.8-12.6 11.6-7.4C11.5-5.4 10.6-3.9 9.6-3.1Q9.1-2.8 9.3-3.4C10.2-6.6 8.6-9.6 5.7-10.6V-1Z" stroke="none"/>';
const STAR = '<path d="M0-8Q1.6-1.6 8 0Q1.6 1.6 0 8Q-1.6 1.6-8 0Q-1.6-1.6 0-8Z"/>';
const CONFETTI = ['#ffcf5c', '#9d9bff', '#ff7aa2', '#6ee7b7', '#ffcf5c', '#a78bfa', '#ff9f5a', '#6ee7b7'];

const TEMPLATE = `
<style>
  :host { display: inline-block; position: relative; width: var(--size, 120px); height: var(--size, 120px); line-height: 0; vertical-align: middle; }
  .stage { position: absolute; left: ${C.left * 100}%; top: ${C.top * 100}%; width: ${C.width * 100}%; height: ${C.height * 100}%; pointer-events: none; }
  canvas, .fx { position: absolute; inset: 0; width: 100%; height: 100%; }
  .fx { overflow: visible; }
  .notes, .sparks, .ask, .tear, .burst, .dream, .mad, .whoosh { opacity: 0; transition: opacity .2s; }
  .fx-whoosh .whoosh { opacity: 1; transition: none; }
  .fx-whoosh .wh { animation: whoosh .1s steps(2) infinite; }
  .fx-whoosh .wh2 { animation-delay: .05s; }
  @keyframes whoosh { 0% { opacity: .9; } 100% { opacity: .15; } }
  .fx-mad .mad { opacity: 1; }
  .fx-mad .madMark { animation: mad .4s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: center; }
  @keyframes mad { from { transform: scale(.85) rotate(-8deg); } to { transform: scale(1.1) rotate(8deg); } }
  .fx-dream .dream { opacity: 1; }
  .fx-dream .dreamGlyph { animation: dream 1.8s ease-out forwards; }
  @keyframes dream { 0% { opacity: 0; transform: translate(0, 0) scale(.4); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(14px, -34px) rotate(12deg) scale(1); } }
  .dreamGlyph { transform-box: fill-box; transform-origin: center; }
  .fx-notes .notes, .fx-sparkles .sparks, .fx-ask .ask, .fx-tear .tear, .fx-confetti .burst { opacity: 1; }
  .note, .spark, .bit, .tearDrop, .askMark { transform-box: fill-box; transform-origin: center; }
  .note, .spark, .bit { opacity: 0; }
  .fx-notes .note { animation: float 2.4s ease-out infinite; }
  .fx-notes .n2 { animation-delay: .8s; }
  .fx-notes .n3 { animation-delay: 1.6s; }
  @keyframes float {
    0% { opacity: 0; transform: translate(0, 0) scale(.4); }
    20% { opacity: 1; }
    100% { opacity: 0; transform: translate(-26px, -60px) rotate(-18deg) scale(1.1); }
  }
  .fx-sparkles .spark { animation: twinkle 1.2s ease-in-out infinite; }
  .fx-sparkles .s2 { animation-delay: .4s; }
  .fx-sparkles .s3 { animation-delay: .8s; }
  @keyframes twinkle { 0%, 100% { opacity: 0; transform: scale(.2) rotate(0); } 50% { opacity: 1; transform: scale(1) rotate(45deg); } }
  .fx-tear .tearDrop { animation: tear 3.2s ease-in infinite; }
  @keyframes tear {
    0%, 30% { opacity: 0; transform: translateY(0) scale(.3); }
    40% { opacity: .95; transform: translateY(0) scale(1); }
    85% { opacity: .9; transform: translateY(20px) scale(1); }
    100% { opacity: 0; transform: translateY(26px) scale(.8); }
  }
  .fx-ask .askMark { animation: ask 2.4s ease-in-out infinite; }
  @keyframes ask { 0%, 100% { transform: translateY(0) rotate(-6deg); } 50% { transform: translateY(-5px) rotate(8deg); } }
  .fx-confetti .bit { animation: burst 1.1s ease-out .35s; }
  @keyframes burst {
    0% { opacity: 0; transform: translateY(0) scale(.3) rotate(0); }
    15% { opacity: 1; }
    100% { opacity: 0; transform: translateY(-62px) scale(1) rotate(200deg); }
  }

  .bubble { position: absolute; left: 82%; bottom: 80%; width: max-content; max-width: 220px; padding: 8px 12px;
    background: #1b202c; color: #eef0f5; border: 1px solid #313849; border-radius: 14px;
    font: 600 14px/1.35 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; box-shadow: 0 8px 24px #0008;
    opacity: 0; transform: translateY(6px) scale(.92); transform-origin: 0 100%; transition: opacity .2s, transform .25s cubic-bezier(.3,1.5,.5,1); pointer-events: none; z-index: 1; }
  .bubble::after { content: ""; position: absolute; left: 10px; bottom: -6px; width: 10px; height: 10px; background: inherit;
    border: inherit; border-width: 0 1px 1px 0; transform: rotate(45deg); }
  :host([bubble="left"]) .bubble { left: auto; right: 82%; transform-origin: 100% 100%; }
  :host([bubble="left"]) .bubble::after { left: auto; right: 10px; }
  .bubble.show { opacity: 1; transform: none; }

  @media (prefers-reduced-motion: reduce) {
    .note, .spark, .bit, .tearDrop, .askMark { animation: none !important; }
    .fx-notes .note, .fx-sparkles .spark { opacity: 1; }
    .fx-notes .n2 { transform: translate(-14px, -30px); }
    .fx-notes .n3 { opacity: 0; }
    .fx-tear .tearDrop { opacity: .9; transform: translateY(8px); }
  }
</style>
<div class="stage">
  <svg class="fx back" viewBox="${FX_VIEW}" aria-hidden="true"><g class="propsBack"></g></svg>
  <canvas></canvas>
  <svg class="fx" viewBox="${FX_VIEW}" aria-hidden="true">
    <g class="notes">
      <g data-at="beakTip" data-dx="-4" data-dy="-4"><g class="note n1" fill="#ffcf5c" stroke="#ffcf5c">${NOTE}</g></g>
      <g data-at="beakTip" data-dx="-10" data-dy="-14"><g class="note n2" fill="#a78bfa" stroke="#a78bfa">${NOTE}</g></g>
      <g data-at="beakTip" data-dx="2" data-dy="-8"><g class="note n3" fill="#9d9bff" stroke="#9d9bff">${NOTE}</g></g>
    </g>
    <g class="ask"><g data-at="askTop" data-dx="30" data-dy="-12"><g class="askMark">
      <path d="M-7-6C-7-15 7-16 7-7C7-1 0 0 0 6" fill="none" stroke="#c9c8ff" stroke-width="4.4" stroke-linecap="round"/>
      <circle cy="13" r="2.8" fill="#c9c8ff"/>
    </g></g></g>
    <g class="sparks" fill="#ffcf5c">
      <g data-at="headTop" data-dx="-58" data-dy="18"><g class="spark s1">${STAR}</g></g>
      <g data-at="headTop" data-dx="62" data-dy="4"><g class="spark s2">${STAR}</g></g>
      <g data-at="headTop" data-dx="80" data-dy="60"><g class="spark s3">${STAR}</g></g>
    </g>
    <g class="tear"><g data-at="eye" data-dx="0" data-dy="9"><path class="tearDrop" d="M0 0C3 5 5 8 5 10.5A5 5 0 0 1-5 10.5C-5 8-3 5 0 0Z" fill="#8fd3ff"/></g></g>
    <g class="whoosh" fill="none" stroke="#e8ecf5" stroke-width="2.4" stroke-linecap="round">
      ${['wingL', 'wingR'].map((w) => `<g data-at="${w}" data-dx="0" data-dy="0"><path class="wh" d="M-16-18Q0-28 16-18" opacity=".8"/><path class="wh wh2" d="M-16 20Q0 30 16 20" opacity=".8"/><path class="wh" d="M-10-26Q0-32 10-26" opacity=".5"/><path class="wh wh2" d="M-10 28Q0 34 10 28" opacity=".5"/></g>`).join('')}
    </g>
    <g class="mad"><g data-at="madTop" data-dx="34" data-dy="-4"><g class="madMark" fill="none" stroke="#ff6b6b" stroke-width="3.6" stroke-linecap="round">
      <path d="M-3-9Q-3-3-9-3M3-9Q3-3 9-3M-3 9Q-3 3-9 3M3 9Q3 3 9 3"/>
    </g></g></g>
    <g class="dream"><g data-at="headTop" data-dx="-6" data-dy="-6"><g class="dreamGlyph">
      <g fill="#c9c8ff" stroke="#c9c8ff" transform="scale(.8)">${NOTE}</g>
      <text x="14" y="-16" fill="#c9c8ff" font-size="15" font-weight="700" font-family="system-ui, sans-serif">z</text>
    </g></g></g>
    <g class="props">
      <g class="bowl" display="none"><path d="M-62-6Q-60 20 0 20Q60 20 62-6Z" fill="#e6ebf4" stroke="#b7c0d1" stroke-width="2"/><ellipse cy="-6" rx="60" ry="8" fill="#9fd8f0" opacity=".8"/><ellipse cx="-22" cy="-7" rx="14" ry="2.2" fill="#e8f7ff" opacity=".8"/></g>
      <g class="pile" display="none">${PILE.map(([k, x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${SEED_SVG[k]}</g>`).join('')}</g>
      ${Array.from({ length: 18 }, () => '<path class="crumb" display="none"/>').join('')}
    </g>
    <g class="burst"><g data-at="headTop" data-dx="0" data-dy="40">${CONFETTI.map((c, i) => `<g transform="rotate(${i * 45 - 157.5})"><g transform="translate(0 -30)"><rect class="bit" x="-4" y="-6.5" width="8" height="13" rx="2" fill="${c}"/></g></g>`).join('')}</g></g>
  </svg>
</div>
<div class="bubble" role="status" aria-live="polite"></div>`;

// ---- one render loop for every bird on the page ----
const birds = new Set();
let raf = 0;
// Slow GPUs step down: level 1 drops the ambient occlusion, level 2 also renders at 1.5× instead of 2×.
// ?pipHQ pins full quality, for recordings where a busy machine is not a slow phone.
let lastFrame = 0, slowAvg = 16.7, quality = 0;
const pinned = typeof location !== 'undefined' && new URLSearchParams(location.search).has('pipHQ');
function loop(now) {
  raf = 0;
  const dt = now - lastFrame;
  lastFrame = now;
  if (dt < 100) {
    slowAvg += (dt - slowAvg) * 0.05;
    if (slowAvg > 24 && quality < 2 && !pinned) { quality++; slowAvg = 16.7; }
  }
  let again = false;
  for (const b of birds) if (b.visible) again = b.frame(now, quality) || again;
  if (again) wake();
}
function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(loop); }
document.addEventListener('visibilitychange', wake);

class KikoBird3D extends HTMLElement {
  static observedAttributes = ['mood', 'size', 'festive', 'headphones', 'view', 'turn', 'calm'];
  static ACTIONS = Object.keys(ACTIONS);

  visible = false;
  #canvas; #ctx; #stage; #fx; #fxNodes; #bubble; #io; #bowl; #pile; #crumbs; #propsFront; #propsBack;
  #sayTimer = 0; #blinkTimer = 0; #habitTimer = 0; #chirpAt = -1e9;
  #mood = 'idle'; #moodAt = 0; #prev = null; #prevAt = 0; #switchAt = -1e9;
  #action = null; // { clip, at, timer, resolve }
  #actionEnd = -1e9; #lastActionMood = 1;
  #level = 0; #levelAt = -1e9; #open = 0;
  #blinkAt = -1e9; #blinkLen = 160;
  #turnAt = 0;
  #dirty = true;
  #px = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = TEMPLATE;
    this.#canvas = root.querySelector('canvas');
    this.#ctx = this.#canvas.getContext('2d');
    this.#stage = root.querySelector('.stage');
    this.#fx = root.querySelector('.fx:not(.back)');
    this.#propsFront = this.#fx.querySelector('.props');
    this.#propsBack = root.querySelector('.propsBack');
    this.#bowl = this.#fx.querySelector('.bowl');
    this.#pile = this.#fx.querySelector('.pile');
    this.#crumbs = [...this.#fx.querySelectorAll('.crumb')];
    this.#fxNodes = [...this.#fx.querySelectorAll('[data-at]')].map((el) => ({ el, at: el.dataset.at, dx: +el.dataset.dx, dy: +el.dataset.dy }));
    this.#bubble = root.querySelector('.bubble');
  }

  get mood() { return this.getAttribute('mood') in MOODS ? this.getAttribute('mood') : 'idle'; }
  set mood(v) { this.setAttribute('mood', v); }

  get level() { return this.#level; }
  set level(v) {
    this.#level = Math.min(1, Math.max(0, Number(v) || 0));
    this.#levelAt = performance.now();
  }

  connectedCallback() {
    this.setAttribute('role', 'img');
    this.#apply();
    birds.add(this);
    this.#io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.#dirty = true; wake(); }, { rootMargin: '50%' });
    this.#io.observe(this);
    this.#scheduleBlink();
    this.#scheduleHabit();
  }

  disconnectedCallback() {
    birds.delete(this);
    this.#io?.disconnect();
    clearTimeout(this.#sayTimer); clearTimeout(this.#blinkTimer); clearTimeout(this.#habitTimer);
    this.#finish();
  }

  attributeChangedCallback(name) {
    if (name === 'turn') this.#turnAt = performance.now();
    if (this.isConnected) this.#apply();
  }

  say(text, ms = 3000) {
    clearTimeout(this.#sayTimer);
    this.#bubble.textContent = text;
    this.#bubble.classList.add('show');
    this.#sayTimer = setTimeout(() => this.#bubble.classList.remove('show'), ms);
  }

  play(name) {
    this.#finish();
    if (!(name in ACTIONS) || still()) return Promise.resolve();
    // Some clips have a variant (the tilt that switches sides) to keep a habit from looking canned.
    const clip = ACTIONS[name].alt && Math.random() < 0.4 ? ACTIONS[name].alt : ACTIONS[name];
    return new Promise((resolve) => {
      // A timer, not the frame loop, ends the action, so it resolves even when the bird is off screen.
      this.#action = { clip, at: performance.now(), resolve, timer: setTimeout(() => this.#finish(), clip.dur * 1000) };
      this.#dirty = true;
      wake();
    });
  }

  #finish() {
    if (!this.#action) return;
    const { resolve, timer, clip } = this.#action;
    this.#action = null;
    clearTimeout(timer);
    this.#actionEnd = performance.now();
    this.#lastActionMood = clip.mood ?? 0;
    resolve();
  }

  #apply() {
    const mood = this.mood;
    const size = parseFloat(this.getAttribute('size'));
    this.style.setProperty('--size', `${size > 0 ? size : 120}px`);
    if (mood !== this.#mood) {
      const now = performance.now();
      this.#prev = this.#mood; this.#prevAt = this.#moodAt;
      this.#mood = mood; this.#moodAt = now; this.#switchAt = now;
      if (this.isConnected) this.#scheduleHabit();
    }
    this.setAttribute('aria-label', LABELS[mood] + (this.hasAttribute('festive') ? ' in a Santa hat' : ''));
    this.#dirty = true;
    wake();
  }

  // While idle, now and then a habit (tilt, look, preen, stretch, head rub, poof, a seed, a bath); while asleep, now and then a dream
  // chirp that twitches the beak, floats a note and fires a bubbling 'chirp' event for the app's sound.
  #scheduleHabit() {
    clearTimeout(this.#habitTimer);
    const sleeping = this.#mood === 'sleep';
    this.#habitTimer = setTimeout(() => {
      if (!this.isConnected) return;
      if (!still() && !this.#action) {
        if (this.#mood === 'sleep') {
          this.#chirpAt = performance.now();
          this.#dirty = true;
          wake();
          this.dispatchEvent(new CustomEvent('chirp', { bubbles: true, composed: true }));
        } else if (this.#mood === 'idle' && !this.hasAttribute('calm')) {
          this.play(FIDGETS[Math.floor(Math.random() * FIDGETS.length)]);
        }
      }
      this.#scheduleHabit();
    }, between(sleeping ? CHIRP_MS : FIDGET_MS));
  }

  #scheduleBlink() {
    clearTimeout(this.#blinkTimer);
    this.#blinkTimer = setTimeout(() => {
      if (!this.isConnected) return;
      this.#blinkLen = this.#mood === 'sad' ? 520 : 170;
      this.#blinkAt = performance.now();
      this.#scheduleBlink();
    }, 2200 + Math.random() * 3000);
  }

  // Draws one frame; returns whether the bird is still moving and wants another.
  frame(now, level = 0) {
    const reduce = still();
    if (reduce && !this.#dirty) return false;
    this.#dirty = false;
    const size = parseFloat(this.getAttribute('size')) > 0 ? parseFloat(this.getAttribute('size')) : 120;
    const ratio = Math.min(level > 1 ? 1.5 : 2, Math.max(devicePixelRatio || 1, size < 100 ? 2 : 1));
    const pxPerBox = Math.round(size * ratio);
    const w = Math.round(C.width * pxPerBox), h = Math.round(C.height * pxPerBox);
    if (this.#canvas.width !== w || this.#canvas.height !== h) { this.#canvas.width = w; this.#canvas.height = h; }

    const pose = this.#pose(now, reduce);
    const solved = solve(MODEL, pose);
    let yaw = viewYaw(this.getAttribute('view'));
    if (this.hasAttribute('turn') && !reduce) yaw += ((now - this.#turnAt) / 1000) * (parseFloat(this.getAttribute('turn')) || 30);
    const cam = camera(yaw);

    const rootW = solved.world.root;
    const ground = apply(rootW, [0, 0, 0]);
    const lift = Math.max(0, ground[1]);
    const bc = apply(rootW, MODEL.bound.c);
    const sMax = Math.max(1 + (pose['root.sx'] ?? 0), 1 + (pose['root.sy'] ?? 0), 1 + (pose['root.sz'] ?? 0), 1);
    getRenderer().draw(this.#ctx, w, h, pxPerBox, {
      inv: solved.inv,
      cam,
      bound: [...bc, MODEL.bound.r * sMax + 0.07 * Math.max(0, pose.fluff ?? 0)],
      shadow: [ground[0], ground[2], 0.4 * (1 + lift * 0.8), 1 / (1 + lift * 4)],
      lid: Math.min(1, (pose['eyes.lid'] ?? 0) + this.#blink(now, reduce)),
      tilt: pose['eyes.tilt'] ?? 0,
      joy: pose['eyes.joy'] ?? 0,
      hat: this.hasAttribute('festive'),
      phones: this.hasAttribute('headphones'),
      quality: level > 0 ? 0 : 1,
      wing: [pose['wingL.rz'] ?? 0, pose['wingR.rz'] ?? 0],
      fluff: Math.max(-1, Math.min(1.2, pose.fluff ?? 0)),
    });

    // Fly-in moves the whole picture, so it can start far outside the canvas.
    const sx = (pose['screen.x'] ?? 0) * size, sy = (pose['screen.y'] ?? 0) * size;
    this.#stage.style.transform = sx || sy ? `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)` : '';
    this.#stage.style.opacity = String(Math.max(0, 1 + (pose['screen.fade'] ?? 0)));
    this.#effects(pose, solved, cam);
    return !reduce;
  }

  #pose(now, reduce) {
    const pose = {};
    const moodT = (m, at) => (reduce ? MOODS[m].still ?? 0 : (now - at) / 1000);
    // Mood layer, cross-faded from the previous mood, and faded down under an action.
    let moodW = 1;
    if (this.#action) {
      const k = Math.min(1, (now - this.#action.at) / ACTION_FADE_MS);
      moodW = 1 - k * (1 - (this.#action.clip.mood ?? 0));
    } else {
      const k = Math.min(1, (now - this.#actionEnd) / (ACTION_FADE_MS * 2));
      moodW = this.#lastActionMood + (1 - this.#lastActionMood) * k;
    }
    const blend = reduce ? 1 : Math.min(1, (now - this.#switchAt) / MOOD_BLEND_MS);
    const eased = blend * blend * (3 - 2 * blend);
    if (this.#prev && eased < 1) addClip(pose, MOODS[this.#prev], moodT(this.#prev, this.#prevAt), moodW * (1 - eased), true);
    addClip(pose, MOODS[this.#mood], moodT(this.#mood, this.#moodAt), moodW * eased, true);
    if (this.#action) addClip(pose, this.#action.clip, (now - this.#action.at) / 1000, 1, false);

    // The voice drives the beak while talking or singing: fast to open, slower to close, so mic noise
    // doesn't flutter it. Without a voice the beak keeps its own rhythm: slow wide notes for singing,
    // quick small syllables with short pauses between words for talking.
    let target = 0;
    const live = now - this.#levelAt < LEVEL_STALE_MS;
    const s = now / 1000;
    if (this.#mood === 'sing') {
      target = live ? this.#level : reduce ? 0.4 : 0.15 + 0.6 * Math.max(0, Math.sin(s * Math.PI * 2.5));
    } else if (this.#mood === 'talk') {
      const word = Math.sin(s * Math.PI * 0.9) > -0.55 ? 1 : 0;
      target = live ? this.#level * 0.75 : reduce ? 0.45 : word * (0.1 + 0.5 * Math.max(0, Math.sin(s * Math.PI * 9.4)) * (0.75 + 0.25 * Math.sin(s * 3.1)));
    }
    const k = this.#mood === 'talk' ? 0.55 : 0.35;
    this.#open = reduce ? target : this.#open + (target - this.#open) * (target > this.#open ? k : k * 0.6);
    // A dream chirp: two quick little beak twitches.
    const chirp = (now - this.#chirpAt) / 420;
    const twitch = chirp > 0 && chirp < 1 ? 0.3 * Math.abs(Math.sin(chirp * Math.PI * 2)) : 0;
    const beak = Math.max(pose.beak ?? 0, this.#open, twitch);
    pose['beakLo.rx'] = (pose['beakLo.rx'] ?? 0) + beak * MODEL.beakOpen;
    return pose;
  }

  #blink(now, reduce) {
    if (reduce) return 0;
    const u = (now - this.#blinkAt) / this.#blinkLen;
    return u < 0 || u > 1 ? 0 : Math.sin(Math.PI * u);
  }

  // Things the action brings along, placed from the action's clock so recordings stay exact:
  // the water bowl, the seed pile and the thrown husks or drops.
  #props(solved, cam) {
    const clip = this.#action?.clip;
    const t = clip ? (performance.now() - this.#action.at) / 1000 : 0;
    const groundAt = (w) => project(cam, [w[0], 0, w[2]]);
    const place = (el, p, extra = '') => el.setAttribute('transform', `translate(${(p[0] * FX_BOX).toFixed(1)} ${(p[1] * FX_BOX).toFixed(1)})${extra}`);
    const root = solved.world.root;
    // Props farther from the camera than Kiko's body go on the layer under the canvas, so he hides them.
    const bodyDepth = project(cam, apply(root, [0, 0.45, 0]))[2];
    const layer = (el, depth) => {
      const to = depth > bodyDepth ? this.#propsBack : this.#propsFront;
      if (el.parentNode !== to) to.appendChild(el);
    };
    // A prop fades in over [f[0], f[1]] and out over [f[2], f[3]].
    const fade = (f) => String(Math.min(1, Math.max(0, (t - f[0]) / (f[1] - f[0])), Math.max(0, (f[3] - t) / (f[3] - f[2]))));
    const b = clip?.bowl;
    this.#bowl.setAttribute('display', b ? '' : 'none');
    if (b) {
      place(this.#bowl, groundAt(apply(root, [0, 0, 0])));
      this.#bowl.setAttribute('opacity', fade(b));
    }
    // The pile lies on the ground where the bowed head's beak reaches.
    const pl = clip?.pile;
    const pileW = apply(root, [0, 0, PILE_Z]);
    this.#pile.setAttribute('display', pl ? '' : 'none');
    if (pl) {
      const pp = groundAt(pileW);
      layer(this.#pile, pp[2]);
      place(this.#pile, pp, ' scale(1.5)');
      this.#pile.setAttribute('opacity', fade(pl));
    }
    const bits = clip?.bits;
    const fromW = bits && (bits.from === 'pile' ? pileW : anchor(MODEL, solved, bits.from));
    const from = bits && project(cam, fromW);
    const ground = bits && groundAt(bits.from === 'centre' ? apply(root, [0, 0, 0]) : fromW)[1];
    this.#crumbs.forEach((el, i) => {
      const spec = bits?.list[i];
      const u = spec ? t - spec[0] : -1;
      if (u < 0 || u > 1.9) { el.setAttribute('display', 'none'); return; }
      const [, vx, vy] = spec;
      const drop = bits.kind === 'drop';
      // Drops leave from the bowl's rim on the side they fly to; husks from the top of the pile and
      // settle a little in front of or behind it, so they scatter over the ground instead of on one line.
      const pile = bits.from === 'pile';
      const settle = ground + (pile ? ((i % 3) - 1) * 0.02 : 0);
      // Drops fly off the shaking body and are gone when they reach the ground.
      const [x, y, flying] = toss(from[0] + (drop ? Math.sign(vx) * 0.1 : 0), from[1] - (pile ? 0.04 : drop ? 0.05 : 0), vx, vy, settle, u);
      if (drop && y >= settle - 0.005) { el.setAttribute('display', 'none'); return; }
      layer(el, from[2] + (pile ? 0 : (i % 2 ? -0.1 : 0.1)));
      el.setAttribute('display', '');
      el.setAttribute('d', drop ? DROP : HUSK);
      el.setAttribute('fill', drop ? '#9fd8f0' : SEEDS[SEED_KINDS[i % 3]][Math.floor(i / 3) % 2]);
      el.setAttribute('opacity', String(Math.min(1, Math.max(0, (1.9 - u) / 0.5), Math.max(0, (clip.dur - t) / 0.35))));
      place(el, [x, y], ` rotate(${(drop ? (flying ? Math.atan2(vy + GRAVITY * u, vx) * 57.3 + 90 : 0) : u * 720 * Math.sign(vx)).toFixed(0)})${drop ? (flying ? ' scale(1.3)' : ' scale(1.8 .6)') : pile ? ' scale(2.2)' : ' scale(1.8)'}`);
    });
  }

  #effects(pose, solved, cam) {
    this.#props(solved, cam);
    const fx = new Set([...(MOODS[this.#mood].fx ?? []), ...(this.#action?.clip.fx ?? [])]);
    if (this.#action && (this.#action.clip.mood ?? 0) === 0) for (const f of MOODS[this.#mood].fx ?? []) fx.delete(f);
    if (performance.now() - this.#chirpAt < DREAM_MS) fx.add('dream');
    // Whoosh marks only while airborne, which the clips show with the feet tucked.
    if ((pose['legL.rx'] ?? 0) < 20) fx.delete('whoosh');
    for (const f of ['notes', 'sparkles', 'ask', 'tear', 'confetti', 'dream', 'mad', 'whoosh']) this.#fx.classList.toggle(`fx-${f}`, fx.has(f));
    if (!fx.size) return;
    const at = {};
    const proj = (name) => project(cam, anchor(MODEL, solved, name));
    if (fx.has('notes')) {
      // Notes leave a little past the beak tip and drift away on the side the beak points to;
      // seen from the front the beak points at you, so they rise off its left.
      const tip = proj('beakTip'), base = proj('beakBase');
      let [dx, dy] = [tip[0] - base[0], tip[1] - base[1]];
      const len = Math.hypot(dx, dy);
      [dx, dy] = len > 0.04 ? [dx / len, dy / len] : [-0.8, -0.6];
      at.beakTip = len > 0.04 ? [tip[0] + dx * 0.07, tip[1] + dy * 0.07 - 0.03] : [tip[0] - 0.2, tip[1] - 0.14];
      at.flip = dx > 0.2 ? -1 : 1;
    }
    if (fx.has('sparkles') || fx.has('confetti') || fx.has('dream')) at.headTop = proj('headTop');
    // With the Santa hat on, the "?" floats above the hat's tip instead of over the brim.
    if (fx.has('ask')) at.askTop = proj(this.hasAttribute('festive') ? 'hatTop' : 'headTop');
    if (fx.has('whoosh')) {
      // Only a wing on the camera's side of the body gets marks, so they never cross the face.
      const c = proj('centre')[2];
      for (const w of ['wingL', 'wingR']) { const q = proj(w); if (q[2] < c + 0.05) at[w] = q; }
    }
    if (fx.has('mad')) at.madTop = proj(this.hasAttribute('festive') ? 'hatTop' : 'headTop');
    if (fx.has('tear')) {
      const l = proj('eyeL'), r = proj('eyeR');
      at.eye = l[2] < r[2] ? l : r;
    }
    for (const n of this.#fxNodes) {
      const p = at[n.at];
      if (n.at === 'wingL' || n.at === 'wingR') n.el.style.display = p ? '' : 'none';
      if (!p) continue;
      const flip = n.at === 'beakTip' ? at.flip : 1;
      n.el.setAttribute('transform', `translate(${(p[0] * FX_BOX + n.dx * flip).toFixed(1)} ${(p[1] * FX_BOX + n.dy).toFixed(1)}) scale(${flip} 1)`);
    }
  }
}

const flat = typeof location !== 'undefined' && new URLSearchParams(location.search).has('pip2d');
const KikoBird = !flat && getRenderer() ? KikoBird3D : KikoBird2D;
if (!customElements.get('kiko-bird')) customElements.define('kiko-bird', KikoBird);
export { KikoBird };
