// <sing-bird>: Pip, the robin mascot. Inline SVG in a shadow root so the app
// can drop it anywhere without styles leaking either way.
//
//   <sing-bird mood="sing" size="96" festive></sing-bird>
//   bird.level = 0.7;            // 0..1 mic loudness, opens the beak while singing
//   bird.say('Nice pitch!', 2500);

const MOODS = ['idle', 'sing', 'happy', 'sad', 'think', 'wave'];
const LABELS = {
  idle: 'Pip the robin',
  sing: 'Pip the robin, singing',
  happy: 'Pip the robin, cheering',
  sad: 'Pip the robin, looking sad',
  think: 'Pip the robin, thinking',
  wave: 'Pip the robin, waving hello',
};
// How open the beak rests in moods that are not driven by the voice.
const REST_OPEN = { idle: 0, happy: 0.45, sad: 0, think: 0, wave: 0.3 };
// A level older than this means nobody is feeding the mic in, so the beak falls back to its own rhythm.
const LEVEL_STALE_MS = 400;

const NOTE = '<ellipse rx="5.2" ry="4" transform="rotate(-22)"/><rect x="3.4" y="-17" width="2.2" height="17" rx="1"/><path d="M5.6-17q8 3 5 11" fill="none" stroke-width="2.4" stroke-linecap="round"/>';
const STAR = '<path d="M0-8Q1.6-1.6 8 0Q1.6 1.6 0 8Q-1.6 1.6-8 0Q-1.6-1.6 0-8Z"/>';

const eye = (x, side) => `
  <g transform="translate(${x} 102)">
    <g class="eye">
      <ellipse rx="14.5" ry="16.5" fill="#fffaf4"/>
      <g class="pupil">
        <ellipse cx="1.5" cy="2.5" rx="10.5" ry="12" fill="url(#gPupil)"/>
        <circle cx="-2.5" cy="-2.5" r="4.2" fill="#fff"/>
        <circle cx="5" cy="7" r="1.8" fill="#fff" opacity=".85"/>
      </g>
      <g clip-path="url(#clipEye)"><g class="lid ${side}">
        <rect x="-20" y="-44" width="40" height="26" fill="url(#gLid${side})"/>
        <rect x="-20" y="-20" width="40" height="2.4" fill="#b8431f" opacity=".7"/>
      </g></g>
    </g>
    <path class="joy" d="M-10 4Q0-9 10 4" fill="none" stroke="#2a1a14" stroke-width="5" stroke-linecap="round"/>
  </g>`;

const TEMPLATE = `
<style>
  :host { display: inline-block; position: relative; width: var(--size, 120px); height: var(--size, 120px); line-height: 0; vertical-align: middle; }
  svg { width: 100%; height: 100%; overflow: visible; }
  .rig, .shadow { transform-origin: 100px 188px; transition: transform .35s cubic-bezier(.3,1.4,.5,1); }
  .head { transform-origin: 100px 124px; transition: transform .35s ease; }
  .wingL { transform-origin: 52px 108px; transition: transform .3s ease; }
  .wingR { transform-origin: 148px 108px; transition: transform .3s ease; }
  .pupil { transform: translate(var(--lx, 0px), var(--ly, 0px)); transition: transform .25s ease; }
  .lid { transform: translateY(var(--lid, 0px)) rotate(var(--lidRot, 0deg)); transition: transform .14s ease-in; }
  .lid.r { --lidRot: calc(var(--lidTilt, 0deg) * -1); }
  .lid.l { --lidRot: var(--lidTilt, 0deg); }
  .blink .lid { --lid: 36px; }
  .slowblink .lid { transition-duration: .45s; }
  .joy, .notes, .sparks, .hat { opacity: 0; transition: opacity .2s; }
  .beakLo { transform: translateY(calc(var(--open, 0) * 13px)); }
  .mouth { transform-origin: 100px 117px; transform: scaleY(var(--open, 0)); }
  .note, .spark { transform-box: fill-box; transform-origin: center; opacity: 0; }

  /* idle: slow breathing */
  .m-idle .rig, .m-think .rig, .m-wave .rig { animation: breathe 3.2s ease-in-out infinite; }
  @keyframes breathe { 50% { transform: scale(1.015, 1.035); } }

  /* sing: sway, notes drift up from the beak */
  .m-sing .rig { animation: sway 1.6s ease-in-out infinite; }
  .m-sing .head { transform: translateY(-2px); }
  .m-sing .notes { opacity: 1; }
  .m-sing .note { animation: float 2.4s ease-out infinite; }
  .m-sing .n2 { animation-delay: .8s; }
  .m-sing .n3 { animation-delay: 1.6s; }
  @keyframes sway { 0%, 100% { transform: rotate(-3.5deg); } 50% { transform: rotate(3.5deg) scale(1.01, 1.03); } }
  @keyframes float {
    0% { opacity: 0; transform: translate(0, 0) scale(.5); }
    20% { opacity: 1; }
    100% { opacity: 0; transform: translate(26px, -58px) rotate(18deg) scale(1.1); }
  }

  /* happy: hop with squash and stretch, flapping, sparkles */
  .m-happy .rig { animation: hop 1s cubic-bezier(.4,0,.4,1) infinite; }
  .m-happy .shadow { animation: hopShadow 1s cubic-bezier(.4,0,.4,1) infinite; }
  .m-happy .wingL { animation: flapL .22s ease-in-out infinite alternate; }
  .m-happy .wingR { animation: flapR .22s ease-in-out infinite alternate; }
  .m-happy .eye { opacity: 0; }
  .m-happy .joy, .m-happy .sparks { opacity: 1; }
  .m-happy .spark { animation: twinkle 1.2s ease-in-out infinite; }
  .m-happy .s2 { animation-delay: .4s; }
  .m-happy .s3 { animation-delay: .8s; }
  @keyframes hop {
    0%, 92%, 100% { transform: none; }
    14% { transform: scale(1.09, .9); }
    38% { transform: translateY(-28px) scale(.95, 1.07); }
    56% { transform: translateY(-31px); }
    78% { transform: scale(1.07, .92); }
  }
  @keyframes hopShadow { 38%, 56% { transform: scale(.68); opacity: .5; } }
  @keyframes flapL { from { transform: rotate(8deg); } to { transform: rotate(48deg); } }
  @keyframes flapR { from { transform: rotate(-8deg); } to { transform: rotate(-48deg); } }
  @keyframes twinkle { 0%, 100% { opacity: 0; transform: scale(.2) rotate(0); } 50% { opacity: 1; transform: scale(1) rotate(45deg); } }

  /* sad: slump, droopy lids, wings hang in */
  .m-sad .rig { transform: translateY(4px) scale(1.03, .95); animation: breathe 5s ease-in-out infinite; }
  .m-sad .head { transform: translateY(5px); }
  .m-sad .wingL { transform: rotate(-7deg); }
  .m-sad .wingR { transform: rotate(7deg); }
  .m-sad { --lid: 15px; --lidTilt: -16deg; --ly: 3px; }

  /* think: head tilt, eyes up and aside */
  .m-think .head { transform: rotate(-9deg); }
  .m-think { --lx: -3px; --ly: -6px; --lid: 7px; }
  .m-think .wingR { transform: rotate(-22deg); }

  /* wave: right wing raised and swinging */
  .m-wave .wingR { animation: wave .9s ease-in-out infinite alternate; }
  .m-wave .head { transform: rotate(4deg); }
  @keyframes wave { from { transform: rotate(-105deg); } to { transform: rotate(-150deg); } }

  .festive .hat { opacity: 1; }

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
    .rig, .shadow, .wingL, .wingR, .note, .spark { animation: none !important; }
    .m-sing .note { opacity: 1; }
    .m-sing .n2 { transform: translate(14px, -30px); }
    .m-sing .n3 { opacity: 0; }
    .m-happy .spark { opacity: 1; }
    .m-happy .wingL { transform: rotate(35deg); }
    .m-happy .wingR { transform: rotate(-35deg); }
    .m-wave .wingR { transform: rotate(-130deg); }
  }
</style>
<svg viewBox="6 12 188 188" aria-hidden="true">
  <defs>
    <radialGradient id="gBody" cx=".36" cy=".28" r=".78">
      <stop offset="0" stop-color="#d3a273"/><stop offset=".55" stop-color="#9a6a42"/><stop offset="1" stop-color="#5a3a22"/>
    </radialGradient>
    <radialGradient id="gFace" gradientUnits="userSpaceOnUse" cx="88" cy="100" r="78">
      <stop offset="0" stop-color="#ffb98a"/><stop offset=".45" stop-color="#ff8549"/><stop offset="1" stop-color="#d9502a"/>
    </radialGradient>
    <!-- Lids sit in each eye's local space, so these repeat gFace's centre shifted by the eye offset to match the face exactly. -->
    <radialGradient id="gLidl" href="#gFace" cx="10" cy="-2"/>
    <radialGradient id="gLidr" href="#gFace" cx="-34" cy="-2"/>
    <radialGradient id="gBelly" cx=".45" cy=".3" r=".8">
      <stop offset="0" stop-color="#fff8ec"/><stop offset="1" stop-color="#e6cdae"/>
    </radialGradient>
    <linearGradient id="gWing" x1="0" y1="0" x2=".7" y2="1">
      <stop offset="0" stop-color="#b0835a"/><stop offset="1" stop-color="#5f3d24"/>
    </linearGradient>
    <radialGradient id="gPupil" cx=".4" cy=".35" r=".7">
      <stop offset="0" stop-color="#4a3329"/><stop offset="1" stop-color="#140c09"/>
    </radialGradient>
    <linearGradient id="gBeak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7a5a45"/><stop offset="1" stop-color="#2e1f17"/>
    </linearGradient>
    <linearGradient id="gRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset=".55" stop-color="#9d9bff" stop-opacity="0"/><stop offset="1" stop-color="#b3b1ff" stop-opacity=".9"/>
    </linearGradient>
    <radialGradient id="gShine" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gShadow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gHat" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff5a5f"/><stop offset="1" stop-color="#b3132b"/>
    </linearGradient>
    <clipPath id="clipBody"><ellipse cx="100" cy="120" rx="66" ry="62"/></clipPath>
    <clipPath id="clipEye"><ellipse rx="14.5" ry="16.5"/></clipPath>
  </defs>

  <ellipse class="shadow" cx="100" cy="188" rx="54" ry="8" fill="url(#gShadow)"/>
  <g class="rig">
    <path d="M150 150Q178 140 192 120Q196 138 186 152Q194 154 196 166Q176 172 150 168Z" fill="url(#gWing)"/>
    <g stroke="#e8894a" stroke-width="4" stroke-linecap="round" fill="none">
      <path d="M86 172V186M80 189L86 185L92 189"/><path d="M114 172V186M108 189L114 185L120 189"/>
    </g>
    <ellipse cx="100" cy="120" rx="66" ry="62" fill="url(#gBody)"/>
    <g clip-path="url(#clipBody)">
      <ellipse cx="100" cy="128" rx="53" ry="55" fill="url(#gFace)"/>
      <ellipse cx="100" cy="176" rx="40" ry="24" fill="url(#gBelly)"/>
    </g>
    <ellipse cx="100" cy="120" rx="65" ry="61" fill="none" stroke="url(#gRim)" stroke-width="3"/>
    <ellipse cx="72" cy="74" rx="22" ry="11" transform="rotate(-28 72 74)" fill="url(#gShine)"/>
    <g class="wingL"><path d="M52 104Q26 118 30 148Q36 162 52 152Q62 128 52 104Z" fill="url(#gWing)"/></g>
    <g class="wingR"><path d="M148 104Q174 118 170 148Q164 162 148 152Q138 128 148 104Z" fill="url(#gWing)"/></g>
    <g class="head">
      <path d="M96 60Q92 44 104 40Q98 48 106 54Q112 46 116 50Q106 52 104 60Z" fill="#8a5d38"/>
      <ellipse cx="66" cy="122" rx="8" ry="4.5" fill="#ff5f87" opacity=".45"/>
      <ellipse cx="134" cy="122" rx="8" ry="4.5" fill="#ff5f87" opacity=".45"/>
      ${eye(78, 'l')}
      ${eye(122, 'r')}
      <ellipse class="mouth" cx="100" cy="126" rx="8.5" ry="10" fill="#5a1620"/>
      <path class="beakLo" d="M92 119Q100 117 108 119Q103 126 100 130Q97 126 92 119Z" fill="#3a271d"/>
      <path d="M88 113Q100 105 112 113Q105 119 100 126Q95 119 88 113Z" fill="url(#gBeak)"/>
      <path d="M93 112Q99 109 104 111" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"/>
      <g class="hat">
        <path d="M66 66Q70 22 112 12Q140 8 154 30Q132 24 128 62Z" fill="url(#gHat)"/>
        <rect x="60" y="56" width="80" height="16" rx="8" transform="rotate(-6 100 64)" fill="#f4f1ec"/>
        <circle cx="155" cy="32" r="9" fill="#f4f1ec"/>
      </g>
    </g>
    <g class="notes">
      <g transform="translate(130 96)"><g class="note n1" fill="#ffcf5c" stroke="#ffcf5c">${NOTE}</g></g>
      <g transform="translate(138 84)"><g class="note n2" fill="#a78bfa" stroke="#a78bfa">${NOTE}</g></g>
      <g transform="translate(124 90)"><g class="note n3" fill="#9d9bff" stroke="#9d9bff">${NOTE}</g></g>
    </g>
    <g class="sparks" fill="#ffcf5c">
      <g transform="translate(30 72)"><g class="spark s1">${STAR}</g></g>
      <g transform="translate(172 66)"><g class="spark s2">${STAR}</g></g>
      <g transform="translate(160 160) scale(.7)"><g class="spark s3">${STAR}</g></g>
    </g>
  </g>
</svg>
<div class="bubble" role="status" aria-live="polite"></div>`;

class SingBird extends HTMLElement {
  static observedAttributes = ['mood', 'size', 'festive'];

  #svg; #bubble; #raf = 0; #blinkTimer = 0; #sayTimer = 0;
  #level = 0; #levelAt = 0; #open = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = TEMPLATE;
    this.#svg = root.querySelector('svg');
    this.#bubble = root.querySelector('.bubble');
  }

  get mood() { return MOODS.includes(this.getAttribute('mood')) ? this.getAttribute('mood') : 'idle'; }
  set mood(v) { this.setAttribute('mood', v); }

  get level() { return this.#level; }
  set level(v) {
    this.#level = Math.min(1, Math.max(0, Number(v) || 0));
    this.#levelAt = performance.now();
  }

  connectedCallback() {
    this.setAttribute('role', 'img');
    this.#apply();
    this.#scheduleBlink();
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.#raf); this.#raf = 0;
    clearTimeout(this.#blinkTimer); clearTimeout(this.#sayTimer);
  }

  attributeChangedCallback() { if (this.isConnected) this.#apply(); }

  say(text, ms = 3000) {
    clearTimeout(this.#sayTimer);
    this.#bubble.textContent = text;
    this.#bubble.classList.add('show');
    this.#sayTimer = setTimeout(() => this.#bubble.classList.remove('show'), ms);
  }

  #apply() {
    const mood = this.mood;
    const size = parseFloat(this.getAttribute('size'));
    this.style.setProperty('--size', `${size > 0 ? size : 120}px`);
    this.#svg.setAttribute('class', `m-${mood}${this.hasAttribute('festive') ? ' festive' : ''}`);
    this.setAttribute('aria-label', LABELS[mood] + (this.hasAttribute('festive') ? ' in a Santa hat' : ''));
    if (mood === 'sing') {
      if (!this.#raf) this.#raf = requestAnimationFrame(t => this.#tick(t));
    } else {
      cancelAnimationFrame(this.#raf); this.#raf = 0;
      this.#open = REST_OPEN[mood];
      this.#svg.style.setProperty('--open', this.#open);
    }
  }

  // Eases the beak toward its target each frame: fast to open, slower to close, so mic noise doesn't flutter it.
  #tick(t) {
    const live = t - this.#levelAt < LEVEL_STALE_MS;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = live ? this.#level : still ? 0.4 : 0.15 + 0.6 * Math.max(0, Math.sin(t / 1000 * Math.PI * 3));
    this.#open += (target - this.#open) * (target > this.#open ? 0.35 : 0.15);
    this.#svg.style.setProperty('--open', this.#open.toFixed(3));
    this.#raf = requestAnimationFrame(n => this.#tick(n));
  }

  #scheduleBlink() {
    clearTimeout(this.#blinkTimer);
    this.#blinkTimer = setTimeout(() => {
      if (!this.isConnected) return;
      const mood = this.mood;
      const slow = mood === 'sad';
      const cls = this.#svg.classList;
      cls.toggle('slowblink', slow);
      cls.add('blink');
      setTimeout(() => cls.remove('blink'), slow ? 600 : 150);
      // An occasional sideways glance keeps the resting bird from looking frozen.
      if (mood === 'idle' && Math.random() < 0.3) {
        this.#svg.style.setProperty('--lx', `${Math.random() < 0.5 ? -4 : 4}px`);
        setTimeout(() => this.#svg.style.removeProperty('--lx'), 1400);
      }
      this.#scheduleBlink();
    }, 2200 + Math.random() * 3200);
  }
}

if (!customElements.get('sing-bird')) customElements.define('sing-bird', SingBird);
export { SingBird };
