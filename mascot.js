// <sing-bird>: Pip, the robin mascot. Inline SVG in a shadow root so the app
// can drop it anywhere without styles leaking either way.
//
//   <sing-bird mood="sing" size="96" festive bubble="left"></sing-bird>
//
// Attributes
//   mood     idle | sing | happy | sad | think | wave   (looping pose, default idle)
//            idle  breathes, blinks, now and then glances, tilts its head or flicks its tail
//            sing  bobs to the beat, sways its head, notes float from the beak
//            happy hops on the spot, flaps, eyes squeeze shut, sparkles twinkle
//            sad   droops, wings and tail hang, heavy lids, a tear rolls now and then
//            think head tilted, wing on the chin, eyes up, a "?" bobs above
//            wave  right wing waves hello
//   size     edge of the square box in px (default 120); the bird reads from 48 px up
//   festive  Santa hat
//   bubble   "left" puts the speech bubble on the left side
//
// Properties and methods
//   bird.level = 0.7;            // 0..1 mic loudness, opens the beak while mood="sing" (feed ~60×/s)
//   bird.say('Nice pitch!', 2500);
//   await bird.play('hop');      // one-shot action on top of the current mood, resolves when done
//   SingBird.ACTIONS             // hop flap wave cheer spin nod shake dance fly-in
//
// play() cancels an action still running (its promise resolves early). The bird
// leaves its box during hops and fly-in, so keep ancestors overflow-visible.
// With prefers-reduced-motion every pose is static and play() resolves at once.

const MOODS = ['idle', 'sing', 'happy', 'sad', 'think', 'wave'];
const LABELS = {
  idle: 'Pip the robin',
  sing: 'Pip the robin, singing',
  happy: 'Pip the robin, cheering',
  sad: 'Pip the robin, looking sad',
  think: 'Pip the robin, thinking',
  wave: 'Pip the robin, waving hello',
};
// Length of each one-shot action in ms; must match its CSS keyframes.
const ACTIONS = { hop: 700, flap: 1300, wave: 1700, cheer: 1500, spin: 1150, nod: 900, shake: 900, dance: 2400, 'fly-in': 1900 };
// How open the beak rests in moods that are not driven by the voice.
const REST_OPEN = { idle: 0, happy: 0.5, sad: 0, think: 0, wave: 0.35 };
// A level older than this means nobody is feeding the mic in, so the beak falls back to its own rhythm.
const LEVEL_STALE_MS = 400;

// One egg-shaped path is the whole body, head included, so the outline reads as a bird rather than a ball in a ring.
const BODY = 'M100 36C136 36 162 62 165 104C168 146 146 181 100 181C54 181 32 146 35 104C38 62 64 36 100 36Z';
// Where the brown crown and nape meet the orange face: low on the sides so the brown runs on into the wings.
const CAP_EDGE = 'M26 116C40 98 50 80 70 71C88 64 112 64 130 71C150 80 160 98 174 116';
// A feather pointing down +y from its quill at the origin, with a blunt rounded tip.
const feather = (len, w) =>
  `M0 0C${w} ${len * 0.12} ${w} ${len * 0.72} ${w * 0.5} ${len * 0.96}Q0 ${len * 1.04} ${-w * 0.5} ${len * 0.96}`
  + `C${-w} ${len * 0.72} ${-w} ${len * 0.12} 0 0Z`;

// Left wing in shoulder space (origin = shoulder, +y down, outward = -x); the right wing mirrors it.
const WING = `
  ${[[16, 44, 'url(#gPrim1)'], [7, 48, 'url(#gPrim2)'], [-2, 45, 'url(#gPrim3)']]
    .map(([a, l, f]) => `<path d="${feather(l, 7.5)}" transform="translate(-6 13) rotate(${a})" fill="${f}"/>`).join('')}
  <path d="M8-13C-5-15-17-6-17 9C-18 20-17 27-16 31Q-13 40-7 36Q-2 42 3 34Q9 35 10 24C11 12 11 0 8-13Z" fill="url(#gWing)"/>
  <path d="M-15 16Q-11 23-6 19Q-2 25 3 19" fill="none" stroke="#f0cfa6" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity=".35"/>
  <path d="M3-13C-6-13-13-6-15 4" fill="none" stroke="#f3d3ad" stroke-width="2" stroke-linecap="round" opacity=".45"/>`;

// A fan of five feathers hinged on the lower back, cocked up and out behind the right wing, as robins do.
const TAIL = [[-140, 44, '#4f301c'], [-127, 52, '#5d3922'], [-114, 56, '#6c4429'], [-101, 52, '#7a4f30'], [-88, 44, '#86593a']]
  .map(([a, l, f]) => `<path d="${feather(l, 10)}" transform="rotate(${a})" fill="${f}"/>`).join('');

const NOTE = '<ellipse rx="5.2" ry="4" transform="rotate(-22)"/><rect x="3.4" y="-17" width="2.2" height="17" rx="1"/><path d="M5.6-17q8 3 5 11" fill="none" stroke-width="2.4" stroke-linecap="round"/>';
const STAR = '<path d="M0-8Q1.6-1.6 8 0Q1.6 1.6 0 8Q-1.6 1.6-8 0Q-1.6-1.6 0-8Z"/>';
const CONFETTI = ['#ffcf5c', '#9d9bff', '#ff7aa2', '#6ee7b7', '#ffcf5c', '#a78bfa', '#ff9f5a', '#6ee7b7'];

// The blinker wraps each eye in root coordinates so a blink can squash it about the eye's own centre.
const eye = (x, side) => `
  <g class="blinker" style="transform-origin: ${x}px 104px"><g transform="translate(${x} 104)">
    <g class="eye">
      <ellipse rx="14.5" ry="16.5" fill="url(#gWhite)"/>
      <g class="pupil">
        <ellipse cx="1.2" cy="2.2" rx="10.8" ry="12.4" fill="url(#gPupil)"/>
        <ellipse cx="-3" cy="-3.4" rx="4.6" ry="5" fill="#fff"/>
        <circle cx="5" cy="7.2" r="2" fill="#fff" opacity=".85"/>
      </g>
      <g clip-path="url(#clipEye)"><g class="lid ${side}">
        <rect x="-20" y="-60" width="40" height="42" fill="url(#gLid${side})"/>
        <rect x="-20" y="-20" width="40" height="2.4" fill="#a8401c" opacity=".75"/>
      </g></g>
      <ellipse rx="14.5" ry="16.5" fill="none" stroke="#9c3a16" stroke-opacity=".4" stroke-width="1.3"/>
    </g>
  </g></g>
  <path class="joy" transform="translate(${x} 104)" d="M-10 4Q0-9 10 4" fill="none" stroke="#2a1a14" stroke-width="5" stroke-linecap="round"/>`;

const TEMPLATE = `
<style>
  :host { display: inline-block; position: relative; width: var(--size, 120px); height: var(--size, 120px); line-height: 0; vertical-align: middle; }
  svg { width: 100%; height: 100%; overflow: visible; }
  .actor, .rig { transform-origin: 100px 190px; }
  .spinner { transform-origin: 100px 112px; }
  .shadow { transform-origin: 100px 192px; transition: transform .35s ease; }
  .rig { transition: transform .4s cubic-bezier(.3,1.4,.5,1); }
  .head { transform-origin: 100px 124px; transition: transform .4s cubic-bezier(.3,1.3,.5,1); }
  .wingL { transform-origin: 46px 120px; transition: transform .35s cubic-bezier(.3,1.3,.5,1); }
  .wingR { transform-origin: 154px 120px; transition: transform .35s cubic-bezier(.3,1.3,.5,1); }
  .tail { transform-origin: 150px 156px; transition: transform .4s ease; }
  .pupil { transform: translate(var(--lx, 0px), var(--ly, 0px)); transition: transform .25s ease; }
  .lid { transform: translateY(var(--lid, 0px)) rotate(var(--lidRot, 0deg)); transition: transform .12s ease-in; }
  .lid.r { --lidRot: calc(var(--lidTilt, 0deg) * -1); }
  .lid.l { --lidRot: var(--lidTilt, 0deg); }
  .blinker { transition: transform .07s ease-in; }
  .blink .blinker { transform: scaleY(.1); }
  .slowblink .blinker { transition-duration: .28s; }
  .eye { transition: opacity .15s; }
  .joy, .notes, .sparks, .hat, .ask, .tear, .burst { opacity: 0; transition: opacity .2s; }
  .festive .hat { opacity: 1; }
  .festive .tuft { opacity: 0; }
  .beakLo { transform: translateY(calc(var(--open, 0) * 12px)); }
  .mouth { transform-origin: 100px 118px; transform: scaleY(var(--open, 0)); }
  .note, .spark, .bit, .tearDrop, .askMark { transform-box: fill-box; transform-origin: center; }
  .note, .spark, .bit { opacity: 0; }

  /* idle: slow breathing; JS adds x-tilt / x-flick now and then */
  .m-idle .rig, .m-think .rig, .m-wave .rig { animation: breathe 3.4s ease-in-out infinite; }
  @keyframes breathe { 50% { transform: scale(1.012, 1.03); } }
  .x-tilt .head { transform: rotate(9deg) translateY(-1px); }
  .x-tilt2 .head { transform: rotate(-8deg); }
  .x-flick .tail { animation: flick .55s ease-in-out; }
  @keyframes flick { 30% { transform: rotate(-16deg); } 60% { transform: rotate(6deg); } }

  /* sing: bob on the beat, head sways, wings keep time, notes drift up from the beak */
  .m-sing .rig { animation: bob .8s ease-in-out infinite; }
  .m-sing .head { animation: sway 1.6s ease-in-out infinite; }
  .m-sing .wingL { animation: keepL .8s ease-in-out infinite; }
  .m-sing .wingR { animation: keepR .8s ease-in-out infinite; }
  .m-sing .tail { animation: wag 1.6s ease-in-out infinite; }
  .m-sing .notes { opacity: 1; }
  .m-sing .note { animation: float 2.4s ease-out infinite; }
  .m-sing .n2 { animation-delay: .8s; }
  .m-sing .n3 { animation-delay: 1.6s; }
  @keyframes bob { 0%, 100% { transform: none; } 50% { transform: translateY(-4px) scale(.985, 1.025); } }
  @keyframes sway { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
  @keyframes keepL { 50% { transform: rotate(10deg); } }
  @keyframes keepR { 50% { transform: rotate(-10deg); } }
  @keyframes wag { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
  @keyframes float {
    0% { opacity: 0; transform: translate(0, 0) scale(.4); }
    20% { opacity: 1; }
    100% { opacity: 0; transform: translate(28px, -60px) rotate(18deg) scale(1.1); }
  }

  /* happy: hops with squash and stretch, flapping, sparkles */
  .m-happy .rig { animation: hopLoop 1s cubic-bezier(.4,0,.4,1) infinite; }
  .m-happy .shadow { animation: hopShadow 1s cubic-bezier(.4,0,.4,1) infinite; }
  .m-happy .wingL { animation: flapL .24s ease-in-out infinite alternate; }
  .m-happy .wingR { animation: flapR .24s ease-in-out infinite alternate; }
  .m-happy .tail { animation: wag .5s ease-in-out infinite; }
  .m-happy .eye { opacity: 0; }
  .m-happy .joy, .m-happy .sparks { opacity: 1; }
  .m-happy .spark { animation: twinkle 1.2s ease-in-out infinite; }
  .m-happy .s2 { animation-delay: .4s; }
  .m-happy .s3 { animation-delay: .8s; }
  @keyframes hopLoop {
    0%, 92%, 100% { transform: none; }
    14% { transform: scale(1.08, .91); }
    38% { transform: translateY(-24px) scale(.95, 1.06); }
    56% { transform: translateY(-27px); }
    78% { transform: scale(1.06, .93); }
  }
  @keyframes hopShadow { 38%, 56% { transform: scale(.7); opacity: .55; } }
  @keyframes flapL { from { transform: rotate(10deg); } to { transform: rotate(62deg); } }
  @keyframes flapR { from { transform: rotate(-10deg); } to { transform: rotate(-62deg); } }
  @keyframes twinkle { 0%, 100% { opacity: 0; transform: scale(.2) rotate(0); } 50% { opacity: 1; transform: scale(1) rotate(45deg); } }

  /* sad: slump, droopy lids, wings and tail hang, a tear rolls */
  .m-sad .rig { transform: translateY(3px) scale(1.03, .96); }
  .m-sad .head { transform: translateY(2px) rotate(-3deg); }
  .m-sad .wingL { transform: rotate(-7deg); }
  .m-sad .wingR { transform: rotate(7deg); }
  .m-sad .tail { transform: rotate(28deg); }
  .m-sad { --lid: 15px; --lidTilt: -16deg; --ly: 3px; }
  .m-sad .tear { opacity: 1; }
  .m-sad .tearDrop { animation: tear 3.2s ease-in infinite; }
  @keyframes tear {
    0%, 30% { opacity: 0; transform: translateY(0) scale(.3); }
    40% { opacity: .95; transform: translateY(0) scale(1); }
    85% { opacity: .9; transform: translateY(20px) scale(1); }
    100% { opacity: 0; transform: translateY(26px) scale(.8); }
  }

  /* think: head tilt, wing on the chin, eyes up and aside, a question mark bobs */
  .m-think .head { transform: rotate(-10deg); }
  .m-think { --lx: -3px; --ly: -6px; --lid: 8px; }
  .m-think .wingR { animation: chin 2.4s ease-in-out infinite; }
  .m-think .ask { opacity: 1; }
  .m-think .askMark { animation: ask 2.4s ease-in-out infinite; }
  @keyframes chin { 0%, 100% { transform: rotate(78deg); } 50% { transform: rotate(84deg); } }
  @keyframes ask { 0%, 100% { transform: translateY(0) rotate(-6deg); } 50% { transform: translateY(-5px) rotate(8deg); } }

  /* wave: right wing raised and swinging, body leans into it */
  .m-wave .wingR { animation: waveWing .42s ease-in-out infinite alternate; }
  .m-wave .head { transform: rotate(6deg); }
  .m-wave .tail { animation: wag 1.2s ease-in-out infinite; }
  @keyframes waveWing { from { transform: rotate(-112deg); } to { transform: rotate(-152deg); } }

  /* one-shot actions from play(); "svg.a-x" outranks the mood rules above */
  svg.a-hop .actor { animation: aHop .7s cubic-bezier(.35,0,.45,1); }
  svg.a-hop .shadow { animation: aHopSh .7s cubic-bezier(.35,0,.45,1); }
  svg.a-hop .wingL { animation: aHopWL .7s ease-in-out; }
  svg.a-hop .wingR { animation: aHopWR .7s ease-in-out; }
  @keyframes aHop {
    0%, 100% { transform: none; }
    16% { transform: scale(1.1, .88); }
    45% { transform: translateY(-36px) scale(.94, 1.08); }
    62% { transform: translateY(-34px) scale(1); }
    84% { transform: scale(1.1, .9); }
  }
  @keyframes aHopSh { 45%, 62% { transform: scale(.62); opacity: .5; } }
  @keyframes aHopWL { 40%, 60% { transform: rotate(55deg); } }
  @keyframes aHopWR { 40%, 60% { transform: rotate(-55deg); } }

  svg.a-flap .actor { animation: aFlap 1.3s ease-in-out; }
  svg.a-flap .shadow { animation: aFlapSh 1.3s ease-in-out; }
  svg.a-flap .wingL { animation: flapL .13s ease-in-out 10 alternate; }
  svg.a-flap .wingR { animation: flapR .13s ease-in-out 10 alternate; }
  svg.a-flap .tail { animation: wag .26s ease-in-out 5; }
  @keyframes aFlap { 0%, 100% { transform: none; } 12% { transform: scale(1.06, .93); } 35%, 75% { transform: translateY(-16px); } 55% { transform: translateY(-20px); } 92% { transform: scale(1.05, .95); } }
  @keyframes aFlapSh { 35%, 75% { transform: scale(.78); opacity: .6; } }

  svg.a-wave .wingR { animation: aWave 1.7s ease-in-out; }
  svg.a-wave .head { animation: aWaveHead 1.7s ease-in-out; }
  svg.a-wave .actor { animation: aWaveBody 1.7s ease-in-out; }
  @keyframes aWave {
    0%, 100% { transform: none; }
    18% { transform: rotate(-125deg); }
    32% { transform: rotate(-155deg); } 46% { transform: rotate(-118deg); }
    60% { transform: rotate(-155deg); } 74% { transform: rotate(-120deg); }
  }
  @keyframes aWaveHead { 15%, 80% { transform: rotate(7deg); } }
  @keyframes aWaveBody { 15%, 80% { transform: rotate(-2.5deg); } }

  svg.a-cheer .actor { animation: aCheer 1.5s cubic-bezier(.35,0,.45,1); }
  svg.a-cheer .shadow { animation: aCheerSh 1.5s cubic-bezier(.35,0,.45,1); }
  svg.a-cheer .wingL { animation: aCheerWL 1.5s ease-in-out; }
  svg.a-cheer .wingR { animation: aCheerWR 1.5s ease-in-out; }
  svg.a-cheer .tail { animation: wag .3s ease-in-out 5; }
  svg.a-cheer .eye { opacity: 0; }
  svg.a-cheer .joy, svg.a-cheer .burst { opacity: 1; }
  svg.a-cheer .bit { animation: burst 1.1s ease-out .3s; }
  @keyframes aCheer {
    0%, 100% { transform: none; }
    18% { transform: scale(1.12, .86); }
    40% { transform: translateY(-46px) scale(.93, 1.1); }
    55% { transform: translateY(-44px) scale(1); }
    72% { transform: scale(1.1, .9); }
    84% { transform: translateY(-8px); }
  }
  @keyframes aCheerSh { 40%, 55% { transform: scale(.55); opacity: .45; } 84% { transform: scale(.9); } }
  @keyframes aCheerWL { 0%, 100% { transform: none; } 30%, 50% { transform: rotate(132deg); } 40% { transform: rotate(112deg); } 62%, 78% { transform: rotate(126deg); } 70% { transform: rotate(104deg); } }
  @keyframes aCheerWR { 0%, 100% { transform: none; } 30%, 50% { transform: rotate(-132deg); } 40% { transform: rotate(-112deg); } 62%, 78% { transform: rotate(-126deg); } 70% { transform: rotate(-104deg); } }
  @keyframes burst {
    0% { opacity: 0; transform: translateY(0) scale(.3) rotate(0); }
    15% { opacity: 1; }
    100% { opacity: 0; transform: translateY(-62px) scale(1) rotate(200deg); }
  }

  svg.a-spin .actor { animation: aSpinJump 1.15s cubic-bezier(.35,0,.45,1); }
  svg.a-spin .spinner { animation: aSpin 1.15s cubic-bezier(.45,0,.35,1); }
  svg.a-spin .shadow { animation: aSpinSh 1.15s cubic-bezier(.35,0,.45,1); }
  svg.a-spin .wingL { animation: aHopWL 1.15s ease-in-out; }
  svg.a-spin .wingR { animation: aHopWR 1.15s ease-in-out; }
  @keyframes aSpinJump { 0%, 100% { transform: none; } 14% { transform: scale(1.12, .86); } 46% { transform: translateY(-58px); } 80% { transform: scale(1.1, .9); } 90% { transform: none; } }
  @keyframes aSpin { 0%, 18% { transform: rotate(0); } 72%, 100% { transform: rotate(360deg); } }
  @keyframes aSpinSh { 46% { transform: scale(.5); opacity: .4; } }

  svg.a-nod .head { animation: aNod .9s ease-in-out; }
  svg.a-nod .rig { animation: aNodBody .9s ease-in-out; }
  @keyframes aNod { 0%, 50%, 100% { transform: none; } 22%, 72% { transform: translateY(7px) scale(1, .95); } }
  @keyframes aNodBody { 22%, 72% { transform: scale(1.02, .98); } }

  svg.a-shake .head { animation: aShake .9s ease-in-out; }
  svg.a-shake .tail { animation: wag .3s ease-in-out 3; }
  @keyframes aShake { 0%, 100% { transform: none; } 15%, 55% { transform: rotate(-11deg) translateX(-3px); } 35%, 75% { transform: rotate(11deg) translateX(3px); } }

  svg.a-dance .actor { animation: aDance 2.4s ease-in-out; }
  svg.a-dance .head { animation: sway .6s ease-in-out 4; }
  svg.a-dance .wingL { animation: aDanceWL .6s ease-in-out 4; }
  svg.a-dance .wingR { animation: aDanceWR .6s ease-in-out 4; }
  svg.a-dance .tail { animation: wag .3s ease-in-out 8; }
  svg.a-dance .notes { opacity: 1; }
  svg.a-dance .note { animation: float 1.2s ease-out 2; }
  svg.a-dance .n2 { animation-delay: .4s; }
  svg.a-dance .n3 { animation-delay: .8s; }
  @keyframes aDance {
    0%, 100% { transform: none; }
    12.5% { transform: translate(-12px, -10px) rotate(-8deg); } 25% { transform: translate(-12px, 0) scale(1.06, .94); }
    37.5% { transform: translate(0, -10px) rotate(8deg); } 50% { transform: scale(1.06, .94); }
    62.5% { transform: translate(12px, -10px) rotate(8deg); } 75% { transform: translate(12px, 0) scale(1.06, .94); }
    87.5% { transform: translate(0, -10px) rotate(-8deg); }
  }
  @keyframes aDanceWL { 0%, 100% { transform: rotate(20deg); } 50% { transform: rotate(80deg); } }
  @keyframes aDanceWR { 0%, 100% { transform: rotate(-80deg); } 50% { transform: rotate(-20deg); } }

  svg.a-fly-in .actor { animation: aFlyIn 1.9s cubic-bezier(.3,.1,.3,1) both; }
  svg.a-fly-in .shadow { animation: aFlyInSh 1.9s ease-out both; }
  svg.a-fly-in .wingL { animation: flapL .12s ease-in-out 10 alternate; }
  svg.a-fly-in .wingR { animation: flapR .12s ease-in-out 10 alternate; }
  svg.a-fly-in .tail { animation: aFlyTail 1.9s ease-out; }
  @keyframes aFlyIn {
    0% { transform: translate(-260px, -170px) rotate(-14deg) scale(.7); opacity: 0; }
    10% { opacity: 1; }
    45% { transform: translate(-90px, -110px) rotate(-6deg) scale(.88); }
    66% { transform: translate(0, -34px) rotate(4deg) scale(.98); }
    76% { transform: scale(1.12, .86); }
    86% { transform: translateY(-6px) scale(.97, 1.04); }
    100% { transform: none; }
  }
  @keyframes aFlyInSh { 0%, 55% { transform: scale(.2); opacity: 0; } 76% { transform: scale(1.05); opacity: 1; } }
  @keyframes aFlyTail { 0%, 60% { transform: rotate(-24deg); } 78% { transform: rotate(10deg); } }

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
    .rig, .actor, .spinner, .shadow, .head, .wingL, .wingR, .tail, .note, .spark, .bit, .tearDrop, .askMark { animation: none !important; }
    .m-sing .note { opacity: 1; }
    .m-sing .n1 { transform: translate(26px, -4px); }
    .m-sing .n2 { transform: translate(36px, -40px); }
    .m-sing .n3 { opacity: 0; }
    .m-happy .spark { opacity: 1; }
    .m-happy .wingL { transform: rotate(40deg); }
    .m-happy .wingR { transform: rotate(-40deg); }
    .m-wave .wingR { transform: rotate(-135deg); }
    .m-think .wingR { transform: rotate(80deg); }
    .m-sad .tearDrop { opacity: .9; transform: translateY(8px); }
  }
</style>
<svg viewBox="2 8 196 196" aria-hidden="true">
  <defs>
    <radialGradient id="gFace" gradientUnits="userSpaceOnUse" cx="94" cy="112" r="82">
      <stop offset="0" stop-color="#ffbf8f"/><stop offset=".42" stop-color="#ff8a4c"/><stop offset=".8" stop-color="#ec5f2c"/><stop offset="1" stop-color="#c94a22"/>
    </radialGradient>
    <!-- Lids sit in each eye's local space, so these repeat gFace's centre shifted by the eye offset to match the face. -->
    <radialGradient id="gLidl" href="#gFace" cx="16" cy="8"/>
    <radialGradient id="gLidr" href="#gFace" cx="-28" cy="8"/>
    <radialGradient id="gCap" gradientUnits="userSpaceOnUse" cx="84" cy="44" r="110">
      <stop offset="0" stop-color="#c3946a"/><stop offset=".45" stop-color="#9a6b44"/><stop offset="1" stop-color="#6e4629"/>
    </radialGradient>
    <radialGradient id="gBelly" cx=".5" cy=".55" r=".55">
      <stop offset="0" stop-color="#fffaf1"/><stop offset=".7" stop-color="#f6e6cf"/><stop offset=".88" stop-color="#efd6b8" stop-opacity=".9"/><stop offset="1" stop-color="#efd6b8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gShade" gradientUnits="userSpaceOnUse" cx="88" cy="86" r="104">
      <stop offset=".55" stop-color="#5a2408" stop-opacity="0"/><stop offset="1" stop-color="#5a2408" stop-opacity=".32"/>
    </radialGradient>
    <linearGradient id="gWing" x1=".2" y1="0" x2=".6" y2="1">
      <stop offset="0" stop-color="#b8875b"/><stop offset=".6" stop-color="#946440"/><stop offset="1" stop-color="#74492b"/>
    </linearGradient>
    <linearGradient id="gPrim1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3720"/><stop offset="1" stop-color="#3d2414"/></linearGradient>
    <linearGradient id="gPrim2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6c4429"/><stop offset="1" stop-color="#4a2c19"/></linearGradient>
    <linearGradient id="gPrim3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7e5433"/><stop offset="1" stop-color="#593621"/></linearGradient>
    <radialGradient id="gWhite" cx=".45" cy=".6" r=".65">
      <stop offset=".6" stop-color="#fffaf4"/><stop offset="1" stop-color="#e9ddd2"/>
    </radialGradient>
    <radialGradient id="gPupil" cx=".4" cy=".35" r=".7">
      <stop offset="0" stop-color="#5a3c2e"/><stop offset=".6" stop-color="#24150f"/><stop offset="1" stop-color="#0d0705"/>
    </radialGradient>
    <linearGradient id="gBeak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6e5241"/><stop offset="1" stop-color="#2b1c14"/>
    </linearGradient>
    <radialGradient id="gShine" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gShadow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gHat" x1="0" y1="0" x2=".8" y2="1">
      <stop offset="0" stop-color="#ff5d62"/><stop offset=".6" stop-color="#d8233a"/><stop offset="1" stop-color="#9e1027"/>
    </linearGradient>
    <linearGradient id="gFur" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe3ea"/>
    </linearGradient>
    <clipPath id="clipBody"><path d="${BODY}"/></clipPath>
    <clipPath id="clipEye"><ellipse rx="14.5" ry="16.5"/></clipPath>
  </defs>

  <ellipse class="shadow" cx="100" cy="192" rx="46" ry="6.5" fill="url(#gShadow)"/>
  <g class="actor"><g class="spinner"><g class="rig">
    <g class="tail"><g transform="translate(150 156)">${TAIL}</g></g>
    <g stroke="#c27a52" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M88 174V189M81.5 192L88 188.5L94.5 192M88 188.5V193"/><path d="M112 174V189M105.5 192L112 188.5L118.5 192M112 188.5V193"/>
    </g>
    <path d="${BODY}" fill="url(#gFace)"/>
    <g clip-path="url(#clipBody)">
      <path d="${CAP_EDGE}L190 0H10Z" fill="url(#gCap)"/>
      <ellipse cx="100" cy="172" rx="50" ry="34" fill="url(#gBelly)"/>
      <rect x="20" y="20" width="160" height="170" fill="url(#gShade)"/>
    </g>
    <ellipse cx="74" cy="56" rx="20" ry="9" transform="rotate(-30 74 56)" fill="url(#gShine)"/>
    <g class="head">
      <path class="tuft" d="M97 40C93 28 98 20 107 19C101 25 102 30 105 33C108 27 114 25 119 28C112 30 108 34 106 40Z" fill="#8a5d38"/>
      <ellipse cx="62" cy="124" rx="8.5" ry="5" fill="#ff5f87" opacity=".4"/>
      <ellipse cx="138" cy="124" rx="8.5" ry="5" fill="#ff5f87" opacity=".4"/>
      ${eye(78, 'l')}
      ${eye(122, 'r')}
      <ellipse class="mouth" cx="100" cy="127" rx="8" ry="10" fill="#5a1620"/>
      <path class="beakLo" d="M93 120Q100 118 107 120Q103 127 100 131Q97 127 93 120Z" fill="#3a271d"/>
      <path d="M89.5 115Q100 107 110.5 115Q105 121 100 127Q95 121 89.5 115Z" fill="url(#gBeak)"/>
      <path d="M94 113Q99 110.5 104 112" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.6" stroke-linecap="round"/>
      <g class="tear"><path class="tearDrop" d="M72 122C75 127 77 130 77 132.5A5 5 0 0 1 67 132.5C67 130 69 127 72 122Z" fill="#8fd3ff"/></g>
      <g class="hat">
        <path d="M62 66C58 34 86 12 118 14C150 16 170 38 174 70C166 60 158 54 150 54C146 50 140 52 138 60Z" fill="url(#gHat)"/>
        <path d="M116 18C138 20 156 32 164 50" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3" stroke-linecap="round"/>
        <path d="M86 26C78 34 74 44 74 56" fill="none" stroke="#7d0a1f" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
        <path d="M53 72C55 52 140 40 150 54C156 62 153 74 144 75C124 65 84 67 63 82C55 84 50 79 53 72Z" fill="url(#gFur)"/>
        <path d="M60 78C80 66 122 62 144 70" fill="none" stroke="#c9ced8" stroke-width="2" stroke-linecap="round" opacity=".7"/>
        <circle cx="174" cy="74" r="10" fill="url(#gFur)"/>
        <circle cx="171" cy="71" r="4" fill="#fff"/>
      </g>
    </g>
    <g class="wingL"><g transform="translate(46 120) rotate(6)">${WING}</g></g>
    <g class="wingR"><g transform="translate(154 120) scale(-1 1) rotate(6)">${WING}</g></g>
    <g class="notes">
      <g transform="translate(120 122)"><g class="note n1" fill="#ffcf5c" stroke="#ffcf5c">${NOTE}</g></g>
      <g transform="translate(128 114)"><g class="note n2" fill="#a78bfa" stroke="#a78bfa">${NOTE}</g></g>
      <g transform="translate(116 118)"><g class="note n3" fill="#9d9bff" stroke="#9d9bff">${NOTE}</g></g>
    </g>
    <g class="ask"><g transform="translate(160 28)"><g class="askMark">
      <path d="M-7-6C-7-15 7-16 7-7C7-1 0 0 0 6" fill="none" stroke="#c9c8ff" stroke-width="4.4" stroke-linecap="round"/>
      <circle cy="13" r="2.8" fill="#c9c8ff"/>
    </g></g></g>
    <g class="sparks" fill="#ffcf5c">
      <g transform="translate(28 74)"><g class="spark s1">${STAR}</g></g>
      <g transform="translate(174 66)"><g class="spark s2">${STAR}</g></g>
      <g transform="translate(168 150) scale(.7)"><g class="spark s3">${STAR}</g></g>
    </g>
  </g></g></g>
  <g class="burst">${CONFETTI.map((c, i) => `<g transform="rotate(${i * 45 - 157.5} 100 100)"><g transform="translate(100 60)"><rect class="bit" x="-4" y="-6.5" width="8" height="13" rx="2" fill="${c}"/></g></g>`).join('')}</g>
</svg>
<div class="bubble" role="status" aria-live="polite"></div>`;

class SingBird extends HTMLElement {
  static observedAttributes = ['mood', 'size', 'festive'];
  static ACTIONS = Object.keys(ACTIONS);

  #svg; #bubble; #raf = 0; #blinkTimer = 0; #sayTimer = 0; #fidgetTimer = 0;
  #level = 0; #levelAt = 0; #open = 0;
  #action = null; // { cls, timer, resolve } of the one-shot running now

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
    clearTimeout(this.#blinkTimer); clearTimeout(this.#sayTimer); clearTimeout(this.#fidgetTimer);
    this.#finish();
  }

  attributeChangedCallback() { if (this.isConnected) this.#apply(); }

  say(text, ms = 3000) {
    clearTimeout(this.#sayTimer);
    this.#bubble.textContent = text;
    this.#bubble.classList.add('show');
    this.#sayTimer = setTimeout(() => this.#bubble.classList.remove('show'), ms);
  }

  play(name) {
    this.#finish();
    if (!(name in ACTIONS) || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    const cls = `a-${name}`;
    // Re-adding the class without a style flush would not restart the keyframes.
    void this.#svg.getBoundingClientRect();
    this.#svg.classList.add(cls);
    return new Promise((resolve) => {
      this.#action = { cls, resolve, timer: setTimeout(() => this.#finish(), ACTIONS[name]) };
    });
  }

  #finish() {
    if (!this.#action) return;
    const { cls, resolve, timer } = this.#action;
    this.#action = null;
    clearTimeout(timer);
    this.#svg.classList.remove(cls);
    resolve();
  }

  #apply() {
    const mood = this.mood;
    const size = parseFloat(this.getAttribute('size'));
    this.style.setProperty('--size', `${size > 0 ? size : 120}px`);
    const cls = this.#svg.classList;
    for (const m of MOODS) cls.toggle(`m-${m}`, m === mood);
    cls.toggle('festive', this.hasAttribute('festive'));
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
    const target = live ? this.#level : still ? 0.4 : 0.15 + 0.6 * Math.max(0, Math.sin(t / 1000 * Math.PI * 2.5));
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
      if (mood === 'idle' && !this.#action) this.#fidget();
      this.#scheduleBlink();
    }, 2200 + Math.random() * 3000);
  }

  // A resting bird that never moves looks frozen, so idle Pip glances, tilts its head or flicks its tail.
  #fidget() {
    const r = Math.random();
    const cls = this.#svg.classList;
    clearTimeout(this.#fidgetTimer);
    if (r < 0.25) {
      this.#svg.style.setProperty('--lx', `${Math.random() < 0.5 ? -4 : 4}px`);
      this.#fidgetTimer = setTimeout(() => this.#svg.style.removeProperty('--lx'), 1400);
    } else if (r < 0.5) {
      const tilt = Math.random() < 0.5 ? 'x-tilt' : 'x-tilt2';
      cls.add(tilt);
      this.#fidgetTimer = setTimeout(() => cls.remove(tilt), 1500);
    } else if (r < 0.7) {
      cls.add('x-flick');
      this.#fidgetTimer = setTimeout(() => cls.remove('x-flick'), 600);
    }
  }
}

if (!customElements.get('sing-bird')) customElements.define('sing-bird', SingBird);
export { SingBird };
