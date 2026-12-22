// Kiko as flat inline SVG: the fallback <kiko-bird> that mascot.js defines when WebGL is missing.
// Same public API as the 3D bird; the drawing lives in pip-model.js.
//
//   <kiko-bird mood="sing" size="96" festive bubble="left"></kiko-bird>
//
// Attributes
//   mood     idle | talk | sing | happy | sad | think | wave | cozy | sleep | angry   (looping pose, default idle)
//            idle  breathes, blinks, now and then glances, tilts its head or flicks its tail
//            talk  nods on the syllables, beak chattering, the near wing gestures
//            sing  bobs to the beat, beak raised, notes float from the beak
//            happy hops on the spot, flaps, eye squeezes shut, sparkles twinkle
//            sad   droops, wing and tail hang, heavy lid, a tear rolls now and then
//            think head cocked up, eye up, a "?" bobs above
//            wave  near wing raised and waving hello
//            cozy  fluffed up and sleepy, head sunk and tilted, eyes half shut
//            sleep fluffed, head turned back, eyes shut; fires a 'chirp' event now and then
//            angry leaning in, wings flared, pecking with an open beak, eyes narrowed
//   size     edge of the square box in px (default 120); the bird reads from 48 px up
//   festive  Santa hat
//   calm     no random idle habits
//   bubble   "left" puts the speech bubble on the left side
//
// Properties and methods
//   bird.level = 0.7;            // 0..1 voice loudness, opens the beak while mood is talk or sing (feed ~60×/s)
//   bird.say('Nice pitch!', 2500);
//   await bird.play('hop');      // one-shot action on top of the current mood, resolves when done
//   KikoBird.ACTIONS             // hop flap wave cheer spin nod shake dance fly-in (alias flyin)
//
// play() cancels an action still running (its promise resolves early). The bird
// leaves its box during hops and fly-in, so keep ancestors overflow-visible.
// With prefers-reduced-motion every pose is static and play() resolves at once.
//
// The drawing lives in pip-model.js. This file only animates the parts and pivots
// that the model's rig contract names, so swapping the model needs no change here.

import { MODEL } from './pip-model.js';

const MOODS = ['idle', 'talk', 'sing', 'happy', 'sad', 'think', 'wave', 'cozy', 'sleep', 'angry'];
const LABELS = {
  idle: 'Kiko the lovebird',
  talk: 'Kiko the lovebird, talking',
  sing: 'Kiko the lovebird, singing',
  happy: 'Kiko the lovebird, cheering',
  sad: 'Kiko the lovebird, looking sad',
  think: 'Kiko the lovebird, thinking',
  wave: 'Kiko the lovebird, waving hello',
  cozy: 'Kiko the lovebird, fluffed up and cozy',
  sleep: 'Kiko the lovebird, asleep',
  angry: 'Kiko the lovebird, cross',
};
// Length of each one-shot action in ms; must match its CSS keyframes.
const ACTIONS = { hop: 700, flap: 1300, wave: 1700, cheer: 1500, spin: 1150, nod: 900, shake: 900, dance: 2400, 'fly-in': 1900, flyin: 1900, stretch: 2600, preen: 3000, tilt: 1900, look: 2600, headrub: 4400, bob: 1600, poof: 3200, eat: 3200, bath: 5400 };
// How open the beak rests in moods that are not driven by the voice.
const REST_OPEN = { idle: 0, happy: 0.6, sad: 0, think: 0, wave: 0.3, cozy: 0, sleep: 0, angry: 0.9 };
// A level older than this means nobody is feeding the mic in, so the beak falls back to its own rhythm.
const LEVEL_STALE_MS = 400;

// One filled outline for stem and flag, so the note has no joins or kinks.
const NOTE = '<ellipse rx="5.2" ry="4" transform="rotate(-22)"/><path d="M3.3 -1V-17.5Q3.3-18.6 4.4-18.4Q5.6-18.2 6.1-17C7.2-14.4 11.8-12.6 11.6-7.4C11.5-5.4 10.6-3.9 9.6-3.1Q9.1-2.8 9.3-3.4C10.2-6.6 8.6-9.6 5.7-10.6V-1Z" stroke="none"/>';
const STAR = '<path d="M0-8Q1.6-1.6 8 0Q1.6 1.6 0 8Q-1.6 1.6-8 0Q-1.6-1.6 0-8Z"/>';
const CONFETTI = ['#ffcf5c', '#9d9bff', '#ff7aa2', '#6ee7b7', '#ffcf5c', '#a78bfa', '#ff9f5a', '#6ee7b7'];

// Pivots become CSS custom properties (--pv-head: 90px 92px) that the transform-origin rules below read.
const PIVOT_VARS = Object.entries(MODEL.pivots).map(([k, [x, y]]) => `--pv-${k}: ${x}px ${y}px;`).join(' ');
const at = ([x, y], dx = 0, dy = 0) => `translate(${x + dx} ${y + dy})`;
const { beakTip, headTop, tear, ground } = MODEL.anchors;

const TEMPLATE = `
<style>
  :host { display: inline-block; position: relative; width: var(--size, 120px); height: var(--size, 120px); line-height: 0; vertical-align: middle; }
  svg { width: 100%; height: 100%; overflow: visible; ${PIVOT_VARS} --beak-up: ${MODEL.beak.upper}deg; --beak-lo: ${MODEL.beak.lower}deg; }
  .actor, .rig, .shadow { transform-origin: var(--pv-base); }
  .spinner { transform-origin: var(--pv-center); }
  .head { transform-origin: var(--pv-head); transition: transform .4s cubic-bezier(.3,1.3,.5,1); }
  .eye, .lid { transform-origin: var(--pv-eye); }
  .beakUp, .beakLo, .mouth { transform-origin: var(--pv-beak); }
  .wingNear { transform-origin: var(--pv-wingNear); transition: transform .35s cubic-bezier(.3,1.3,.5,1); }
  .wingFar { transform-origin: var(--pv-wingFar); transition: transform .35s cubic-bezier(.3,1.3,.5,1); }
  .tail { transform-origin: var(--pv-tail); transition: transform .4s ease; }
  .legs { transform-origin: var(--pv-legs); }
  .shadow { transition: transform .35s ease; }
  .rig { transition: transform .4s cubic-bezier(.3,1.4,.5,1); }
  .bead { transform: translate(var(--lx, 0px), var(--ly, 0px)); transition: transform .25s ease; }
  .lid { transform: translateY(var(--lid, 0px)) rotate(var(--lidTilt, 0deg)); transition: transform .12s ease-in; }
  .eye { transition: transform .07s ease-in, opacity .15s; }
  .blink .eye { transform: scaleY(.1); }
  .slowblink .eye { transition-duration: .28s; }
  .joy, .notes, .sparks, .hat, .ask, .tear, .burst { opacity: 0; transition: opacity .2s; }
  .festive .hat { opacity: 1; }
  .beakUp { transform: rotate(calc(var(--open, 0) * var(--beak-up))); }
  .beakLo { transform: rotate(calc(var(--open, 0) * var(--beak-lo))); }
  .mouth { transform: scale(1, var(--open, 0)); }
  .note, .spark, .bit, .tearDrop, .askMark { transform-box: fill-box; transform-origin: center; }
  .note, .spark, .bit { opacity: 0; }

  /* Rotation signs, for a model facing left: a negative turn lifts a wing or cocks the tail up,
     a positive one lets them droop; on the head, negative dips the beak and positive raises it. */

  /* idle: slow breathing; JS adds x-tilt / x-flick now and then */
  .m-idle .rig, .m-think .rig, .m-wave .rig { animation: breathe 3.4s ease-in-out infinite; }

  /* talk: small nods on the syllables, the near wing gestures now and then */
  .m-talk .rig { animation: breathe 1.6s ease-in-out infinite; }
  .m-talk .head { animation: talkHead .4s ease-in-out infinite; }
  .m-talk .wingNear { animation: gesture 3.2s ease-in-out infinite; }
  .m-talk .tail { animation: wag 1.6s ease-in-out infinite; }
  @keyframes talkHead { 0%, 100% { transform: rotate(2deg); } 50% { transform: rotate(-2deg) translateY(1px); } }
  @keyframes gesture { 0%, 15%, 60%, 100% { transform: none; } 24%, 50% { transform: rotate(-30deg); } 37% { transform: rotate(-20deg); } }
  @keyframes breathe { 50% { transform: scale(1.012, 1.03); } }
  .x-tilt .head { transform: rotate(10deg); }
  .x-tilt2 .head { transform: rotate(-9deg) translateX(-2px); }
  .x-flick .tail { animation: flick .55s ease-in-out; }
  @keyframes flick { 30% { transform: rotate(-22deg); } 60% { transform: rotate(6deg); } }

  /* sing: bob on the beat, beak raised and swaying, wing keeps time, notes drift up from the beak */
  .m-sing .rig { animation: bob .8s ease-in-out infinite; }
  .m-sing .head { animation: singHead 1.6s ease-in-out infinite; }
  .m-sing .wingNear { animation: keep .8s ease-in-out infinite; }
  .m-sing .tail { animation: wag 1.6s ease-in-out infinite; }
  .m-sing .notes { opacity: 1; }
  .m-sing .note { animation: float 2.4s ease-out infinite; }
  .m-sing .n2 { animation-delay: .8s; }
  .m-sing .n3 { animation-delay: 1.6s; }
  @keyframes bob { 0%, 100% { transform: none; } 50% { transform: translateY(-4px) scale(.985, 1.025); } }
  @keyframes singHead { 0%, 100% { transform: rotate(6deg); } 50% { transform: rotate(13deg); } }
  @keyframes keep { 50% { transform: rotate(-9deg); } }
  @keyframes wag { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(5deg); } }
  @keyframes float {
    0% { opacity: 0; transform: translate(0, 0) scale(.4); }
    20% { opacity: 1; }
    100% { opacity: 0; transform: translate(-26px, -60px) rotate(-18deg) scale(1.1); }
  }

  /* happy: hops with squash and stretch, flapping, sparkles */
  .m-happy .rig { animation: hopLoop 1s cubic-bezier(.4,0,.4,1) infinite; }
  .m-happy .shadow { animation: hopShadow 1s cubic-bezier(.4,0,.4,1) infinite; }
  .m-happy .wingNear { animation: flapNear .24s ease-in-out infinite alternate; }
  .m-happy .wingFar { animation: flapFar .24s ease-in-out infinite alternate; }
  .m-happy .tail { animation: wag .5s ease-in-out infinite; }
  .m-happy .head { transform: rotate(6deg); }
  .m-happy .eye, .m-happy .ring { opacity: 0; }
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
  @keyframes flapNear { from { transform: rotate(-8deg); } to { transform: rotate(-78deg); } }
  @keyframes flapFar { from { transform: rotate(-6deg); } to { transform: rotate(-66deg); } }
  @keyframes twinkle { 0%, 100% { opacity: 0; transform: scale(.2) rotate(0); } 50% { opacity: 1; transform: scale(1) rotate(45deg); } }

  /* sad: slump, beak down, heavy lid, wing and tail hang, a tear rolls */
  .m-sad .rig { transform: translateY(3px) scale(1.03, .96); }
  .m-sad .head { transform: translateY(2px) rotate(-8deg); }
  .m-sad .wingNear { transform: rotate(7deg); }
  .m-sad .tail { transform: rotate(18deg); }
  .m-sad { --lid: 9px; --lidTilt: 14deg; --ly: 2px; }
  .m-sad .tear { opacity: 1; }
  .m-sad .tearDrop { animation: tear 3.2s ease-in infinite; }
  @keyframes tear {
    0%, 30% { opacity: 0; transform: translateY(0) scale(.3); }
    40% { opacity: .95; transform: translateY(0) scale(1); }
    85% { opacity: .9; transform: translateY(20px) scale(1); }
    100% { opacity: 0; transform: translateY(26px) scale(.8); }
  }

  /* cozy: fluffed round, head sunk and tilted, eyes half shut, slow breaths */
  .m-cozy .rig { transform: scale(1.07, .95); animation: none; }
  .m-cozy .head { transform: translateY(5px) rotate(12deg); }
  .m-cozy .tail { transform: rotate(8deg); }
  .m-cozy { --lid: 10px; }

  /* think: head cocked up, eye up and back, a question mark bobs, the tail flicks now and then */
  .m-think .head { transform: rotate(14deg); }
  .m-think { --lx: 1.5px; --ly: -2.5px; --lid: 3px; }
  .m-think .tail { animation: flick 2.4s ease-in-out infinite; }
  .m-think .ask { opacity: 1; }
  /* The Santa hat covers the spot over the head, so the "?" moves in front of the brim, above the beak. */
  .festive .askSpot { transform: translate(-76px, 4px); }
  .m-think .askMark { animation: ask 2.4s ease-in-out infinite; }
  @keyframes ask { 0%, 100% { transform: translateY(0) rotate(-6deg); } 50% { transform: translateY(-5px) rotate(8deg); } }

  /* wave: near wing lifted out and fluttering hello, head up */
  .m-wave .wingNear { animation: waveWing .42s ease-in-out infinite alternate; }
  .m-wave .head { transform: rotate(7deg); }
  .m-wave .tail { animation: wag 1.2s ease-in-out infinite; }
  @keyframes waveWing { from { transform: rotate(-50deg); } to { transform: rotate(-92deg); } }

  /* one-shot actions from play(); "svg.a-x" outranks the mood rules above */
  svg.a-hop .actor { animation: aHop .7s cubic-bezier(.35,0,.45,1); }
  svg.a-hop .shadow { animation: aHopSh .7s cubic-bezier(.35,0,.45,1); }
  svg.a-hop .wingNear { animation: aLiftNear .7s ease-in-out; }
  svg.a-hop .wingFar { animation: aLiftFar .7s ease-in-out; }
  svg.a-hop .legs { animation: aTuck .7s ease-in-out; }
  @keyframes aHop {
    0%, 100% { transform: none; }
    16% { transform: scale(1.1, .88); }
    45% { transform: translateY(-36px) scale(.94, 1.08); }
    62% { transform: translateY(-34px) scale(1); }
    84% { transform: scale(1.1, .9); }
  }
  @keyframes aHopSh { 45%, 62% { transform: scale(.62); opacity: .5; } }
  @keyframes aLiftNear { 40%, 60% { transform: rotate(-60deg); } }
  @keyframes aLiftFar { 40%, 60% { transform: rotate(-50deg); } }
  @keyframes aTuck { 35%, 65% { transform: scale(1, .7); } }

  svg.a-flap .actor { animation: aFlap 1.3s ease-in-out; }
  svg.a-flap .shadow { animation: aFlapSh 1.3s ease-in-out; }
  svg.a-flap .wingNear { animation: flapNear .13s ease-in-out 10 alternate; }
  svg.a-flap .wingFar { animation: flapFar .13s ease-in-out 10 alternate; }
  svg.a-flap .tail { animation: wag .26s ease-in-out 5; }
  svg.a-flap .legs { animation: aTuck 1.3s ease-in-out; }
  @keyframes aFlap { 0%, 100% { transform: none; } 12% { transform: scale(1.06, .93); } 35%, 75% { transform: translateY(-16px); } 55% { transform: translateY(-20px); } 92% { transform: scale(1.05, .95); } }
  @keyframes aFlapSh { 35%, 75% { transform: scale(.78); opacity: .6; } }

  svg.a-wave .wingNear { animation: aWave 1.7s ease-in-out; }
  svg.a-wave .head { animation: aWaveHead 1.7s ease-in-out; }
  svg.a-wave .actor { animation: aWaveBody 1.7s ease-in-out; }
  @keyframes aWave {
    0%, 100% { transform: none; }
    18% { transform: rotate(-56deg); }
    32% { transform: rotate(-96deg); } 46% { transform: rotate(-52deg); }
    60% { transform: rotate(-96deg); } 74% { transform: rotate(-54deg); }
  }
  @keyframes aWaveHead { 15%, 80% { transform: rotate(8deg); } }
  @keyframes aWaveBody { 15%, 80% { transform: rotate(2deg); } }

  svg.a-cheer .actor { animation: aCheer 1.5s cubic-bezier(.35,0,.45,1); }
  svg.a-cheer .shadow { animation: aCheerSh 1.5s cubic-bezier(.35,0,.45,1); }
  svg.a-cheer .wingNear { animation: aCheerNear 1.5s ease-in-out; }
  svg.a-cheer .wingFar { animation: aCheerFar 1.5s ease-in-out; }
  svg.a-cheer .head { animation: aCheerHead 1.5s ease-in-out; }
  svg.a-cheer .legs { animation: aTuck 1.5s ease-in-out; }
  svg.a-cheer .tail { animation: wag .3s ease-in-out 5; }
  svg.a-cheer .eye, svg.a-cheer .ring { opacity: 0; }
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
  @keyframes aCheerNear { 0%, 100% { transform: none; } 30%, 50% { transform: rotate(-96deg); } 40% { transform: rotate(-62deg); } 62%, 78% { transform: rotate(-90deg); } 70% { transform: rotate(-58deg); } }
  @keyframes aCheerFar { 0%, 100% { transform: none; } 30%, 50% { transform: rotate(-80deg); } 40% { transform: rotate(-50deg); } 62%, 78% { transform: rotate(-74deg); } 70% { transform: rotate(-46deg); } }
  @keyframes aCheerHead { 20%, 80% { transform: rotate(12deg); } }
  @keyframes burst {
    0% { opacity: 0; transform: translateY(0) scale(.3) rotate(0); }
    15% { opacity: 1; }
    100% { opacity: 0; transform: translateY(-62px) scale(1) rotate(200deg); }
  }

  svg.a-spin .actor { animation: aSpinJump 1.15s cubic-bezier(.35,0,.45,1); }
  svg.a-spin .spinner { animation: aSpin 1.15s cubic-bezier(.45,0,.35,1); }
  svg.a-spin .shadow { animation: aSpinSh 1.15s cubic-bezier(.35,0,.45,1); }
  svg.a-spin .wingNear { animation: aLiftNear 1.15s ease-in-out; }
  svg.a-spin .wingFar { animation: aLiftFar 1.15s ease-in-out; }
  svg.a-spin .legs { animation: aTuck 1.15s ease-in-out; }
  @keyframes aSpinJump { 0%, 100% { transform: none; } 14% { transform: scale(1.12, .86); } 46% { transform: translateY(-58px); } 80% { transform: scale(1.1, .9); } 90% { transform: none; } }
  @keyframes aSpin { 0%, 18% { transform: rotate(0); } 72%, 100% { transform: rotate(-360deg); } }
  @keyframes aSpinSh { 46% { transform: scale(.5); opacity: .4; } }

  /* nod: two quick dips of the beak */
  svg.a-nod .head { animation: aNod .9s ease-in-out; }
  svg.a-nod .rig { animation: aNodBody .9s ease-in-out; }
  @keyframes aNod { 0%, 50%, 100% { transform: none; } 22%, 72% { transform: translateY(3px) rotate(-16deg); } }
  @keyframes aNodBody { 22%, 72% { transform: scale(1.02, .98); } }

  /* shake: in profile "no" reads as the head turning to and fro, narrowing as it turns away */
  svg.a-shake .head { animation: aShake .9s ease-in-out; }
  svg.a-shake .tail { animation: wag .3s ease-in-out 3; }
  @keyframes aShake { 0%, 100% { transform: none; } 15%, 55% { transform: translateX(-4px) rotate(-5deg); } 35%, 75% { transform: translateX(5px) rotate(4deg) scale(.86, 1); } }

  svg.a-dance .actor { animation: aDance 2.4s ease-in-out; }
  svg.a-dance .head { animation: singHead .6s ease-in-out 4; }
  svg.a-dance .wingNear { animation: aDanceNear .6s ease-in-out 4; }
  svg.a-dance .wingFar { animation: aDanceFar .6s ease-in-out 4; }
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
  @keyframes aDanceNear { 0%, 100% { transform: rotate(-10deg); } 50% { transform: rotate(-70deg); } }
  @keyframes aDanceFar { 0%, 100% { transform: rotate(-60deg); } 50% { transform: rotate(-6deg); } }

  /* fly-in: arrives beak first, so from the right for a bird facing left */
  /* sleep: fluffed and leaning back, head turned back into the shoulder, eyes shut */
  .m-sleep .rig { transform: scale(1.08, .94) rotate(5deg); animation: none; }
  .m-sleep .head { transform: translate(14px, 8px) rotate(34deg); }
  .m-sleep .eye { opacity: 0; }
  .m-sleep .joy { opacity: 1; transform: scaleY(-1); transform-box: fill-box; transform-origin: center; }

  /* angry: leaning in, wings flared and flapping, head forward, eyes narrowed */
  .m-angry .rig { transform: rotate(-8deg); }
  .m-angry .head { animation: peck .5s ease-in-out infinite; }
  .m-angry .wingNear { animation: flapNear .16s ease-in-out infinite alternate; }
  .m-angry .wingFar { animation: flapFar .16s ease-in-out infinite alternate; }
  .m-angry { --lid: 6px; --lidTilt: -16deg; }
  @keyframes peck { 0%, 100% { transform: translateX(-2px); } 40% { transform: translateX(-9px) rotate(-6deg); } }

  /* Kiko's habits: stretch tall, preen the back, tilt, peer down ("let me look"), rub the head */
  svg.a-bob .head { animation: aBob .22s ease-in-out 7; }
  @keyframes aBob { 50% { transform: translateY(6px) rotate(-8deg); } }
  .m-happy .head { animation: aBob .25s ease-in-out infinite; }
  svg.a-stretch .head { animation: aStretch 2.6s ease-in-out; }
  svg.a-stretch .wingNear { animation: aLiftNear 2.6s ease-in-out; }
  @keyframes aStretch { 20%, 70% { transform: translateY(-10px) rotate(14deg); } }
  svg.a-preen .head { animation: aPreen 3s ease-in-out; }
  @keyframes aPreen { 20%, 80% { transform: translate(40px, 10px) scaleX(-1) rotate(20deg); } }
  svg.a-tilt .head { animation: aTilt 1.9s ease-in-out; }
  @keyframes aTilt { 12%, 40% { transform: rotate(16deg); } 52%, 75% { transform: rotate(-15deg); } }
  /* poof: a shake puffs him round with the head sunk, a shiver, then a second shake back to slim */
  svg.a-poof .rig { animation: aPoof 3.2s ease-out; transform-origin: 50% 90%; }
  svg.a-poof .head { animation: aPoofHead 3.2s ease-out; }
  @keyframes aPoof { 3% { transform: skewX(8deg); } 6% { transform: skewX(-8deg); } 9% { transform: skewX(6deg); } 12% { transform: skewX(-4deg); }
    17%, 60% { transform: scale(1.18, 1.06); } 26%, 36%, 46% { transform: scale(1.18, 1.06) rotate(2deg); } 31%, 41%, 51% { transform: scale(1.18, 1.06) rotate(-2deg); }
    63% { transform: scale(1.14, 1.04) skewX(8deg); } 66% { transform: scale(1.08, 1.02) skewX(-8deg); } 69% { transform: skewX(5deg); } 76% { transform: none; } }
  /* eat: bow over a pile of seeds and peck into it, two runs of three; bath: hop, dip, a wild shake, then the shake-off */
  svg.a-eat .head { animation: aEat 3.2s ease-in-out; }
  @keyframes aEat { 14%, 16%, 25%, 34%, 47%, 56%, 65%, 72% { transform: translateY(10px) rotate(20deg); }
    19%, 28%, 37%, 50%, 59%, 68% { transform: translateY(16px) rotate(30deg); } 84% { transform: none; } }
  svg.a-bath .rig { animation: aBath 5.4s ease-in-out; transform-origin: 50% 90%; }
  @keyframes aBath { 5% { transform: translateY(-14px); } 11% { transform: translateY(4px); } 16%, 22% { transform: translateY(4px) rotate(14deg); } 19% { transform: translateY(4px); }
    30%, 38%, 46% { transform: translateY(4px) skewX(10deg); } 34%, 42%, 50% { transform: translateY(4px) skewX(-10deg); } 56% { transform: none; }
    76% { transform: skewX(9deg); } 79% { transform: skewX(-9deg); } 82% { transform: skewX(5deg); } 88% { transform: none; } }
  @keyframes aPoofHead { 0%, 12% { transform: none; } 17%, 60% { transform: translateY(6px) scale(1.08); } 74% { transform: none; } }
  svg.a-look .rig { animation: aLook 2.6s ease-in-out; }
  svg.a-look .head { animation: aLookHead 2.6s ease-in-out; }
  @keyframes aLook { 20%, 75% { transform: rotate(-14deg); } }
  @keyframes aLookHead { 20%, 75% { transform: translate(-8px, 10px) rotate(-24deg); } }
  svg.a-headrub .rig { animation: aRub 4.4s ease-in-out; }
  svg.a-headrub .head { animation: aRubHead 4.4s ease-in-out; }
  @keyframes aRub { 20%, 70% { transform: rotate(-32deg); } }
  @keyframes aRubHead { 20%, 70% { transform: translate(-6px, 18px) rotate(-50deg); } 30%, 50% { transform: translate(-12px, 18px) rotate(-54deg); } 40%, 60% { transform: translate(-2px, 18px) rotate(-46deg); } }

  svg.a-fly-in .actor, svg.a-flyin .actor { animation: aFlyIn 1.9s cubic-bezier(.3,.1,.3,1) both; }
  svg.a-fly-in .shadow, svg.a-flyin .shadow { animation: aFlyInSh 1.9s ease-out both; }
  svg.a-fly-in .wingNear, svg.a-flyin .wingNear { animation: flapNear .12s ease-in-out 10 alternate; }
  svg.a-fly-in .wingFar, svg.a-flyin .wingFar { animation: flapFar .12s ease-in-out 10 alternate; }
  svg.a-fly-in .tail, svg.a-flyin .tail { animation: aFlyTail 1.9s ease-out; }
  svg.a-fly-in .legs, svg.a-flyin .legs { animation: aFlyLegs 1.9s ease-out; }
  @keyframes aFlyIn {
    0% { transform: translate(260px, -170px) rotate(14deg) scale(.7); opacity: 0; }
    10% { opacity: 1; }
    45% { transform: translate(90px, -110px) rotate(6deg) scale(.88); }
    66% { transform: translate(0, -34px) rotate(-4deg) scale(.98); }
    76% { transform: scale(1.12, .86); }
    86% { transform: translateY(-6px) scale(.97, 1.04); }
    100% { transform: none; }
  }
  @keyframes aFlyInSh { 0%, 55% { transform: scale(.2); opacity: 0; } 76% { transform: scale(1.05); opacity: 1; } }
  @keyframes aFlyTail { 0%, 60% { transform: rotate(-20deg); } 78% { transform: rotate(8deg); } }
  @keyframes aFlyLegs { 0%, 55% { transform: scale(1, .6); } 72% { transform: none; } }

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
    .rig, .actor, .spinner, .shadow, .head, .wingNear, .wingFar, .tail, .legs, .note, .spark, .bit, .tearDrop, .askMark { animation: none !important; }
    .m-sing .head { transform: rotate(9deg); }
    .m-talk .wingNear { transform: rotate(-24deg); }
    .m-sing .note { opacity: 1; }
    .m-sing .n1 { transform: translate(-16px, -6px); }
    .m-sing .n2 { transform: translate(-30px, -40px); }
    .m-sing .n3 { opacity: 0; }
    .m-happy .spark { opacity: 1; }
    .m-happy .wingNear { transform: rotate(-50deg); }
    .m-happy .wingFar { transform: rotate(-40deg); }
    .m-wave .wingNear { transform: rotate(-70deg); }
    .m-sad .tearDrop { opacity: .9; transform: translateY(8px); }
  }
</style>
<svg viewBox="${MODEL.viewBox}" aria-hidden="true">
  <defs>
    ${MODEL.defs}
    <radialGradient id="fxShadow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <ellipse class="shadow" cx="${ground[0]}" cy="${ground[1]}" rx="${ground[2]}" ry="${ground[2] * 0.13}" fill="url(#fxShadow)"/>
  <g class="actor"><g class="spinner"><g class="rig">
    ${MODEL.body}
    <g class="tear"><g transform="${at(tear)}"><path class="tearDrop" d="M0 0C3 5 5 8 5 10.5A5 5 0 0 1-5 10.5C-5 8-3 5 0 0Z" fill="#8fd3ff"/></g></g>
    <g class="notes">
      <g transform="${at(beakTip, -4, -4)}"><g class="note n1" fill="#ffcf5c" stroke="#ffcf5c">${NOTE}</g></g>
      <g transform="${at(beakTip, -10, -12)}"><g class="note n2" fill="#a78bfa" stroke="#a78bfa">${NOTE}</g></g>
      <g transform="${at(beakTip, 2, -8)}"><g class="note n3" fill="#9d9bff" stroke="#9d9bff">${NOTE}</g></g>
    </g>
    <g class="ask"><g class="askSpot"><g transform="${at(headTop, 26, -8)}"><g class="askMark">
      <path d="M-7-6C-7-15 7-16 7-7C7-1 0 0 0 6" fill="none" stroke="#c9c8ff" stroke-width="4.4" stroke-linecap="round"/>
      <circle cy="13" r="2.8" fill="#c9c8ff"/>
    </g></g></g></g>
    <g class="sparks" fill="#ffcf5c">
      <g transform="${at(headTop, -50, 20)}"><g class="spark s1">${STAR}</g></g>
      <g transform="${at(headTop, 70, 8)}"><g class="spark s2">${STAR}</g></g>
      <g transform="${at(headTop, 4, 110)} scale(.7)"><g class="spark s3">${STAR}</g></g>
    </g>
  </g></g></g>
  <g class="burst">${CONFETTI.map((c, i) => `<g transform="rotate(${i * 45 - 157.5} ${headTop[0]} ${headTop[1] + 50})"><g transform="${at(headTop, 0, 10)}"><rect class="bit" x="-4" y="-6.5" width="8" height="13" rx="2" fill="${c}"/></g></g>`).join('')}</g>
</svg>
<div class="bubble" role="status" aria-live="polite"></div>`;

class KikoBird2D extends HTMLElement {
  static observedAttributes = ['mood', 'size', 'festive', 'calm'];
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
    if (mood === 'sing' || mood === 'talk') {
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
    const s = t / 1000;
    let target;
    if (this.mood === 'talk') {
      // Quick small syllables, with a short pause between words.
      const word = Math.sin(s * Math.PI * 0.9) > -0.55 ? 1 : 0;
      target = live ? this.#level * 0.75 : still ? 0.45 : word * (0.1 + 0.5 * Math.max(0, Math.sin(s * Math.PI * 9.4)));
    } else {
      target = live ? this.#level : still ? 0.4 : 0.15 + 0.6 * Math.max(0, Math.sin(s * Math.PI * 2.5));
    }
    const k = this.mood === 'talk' ? 0.55 : 0.35;
    this.#open += (target - this.#open) * (target > this.#open ? k : k * 0.45);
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
      if (mood === 'idle' && !this.#action && !this.hasAttribute('calm')) this.#fidget();
      // Now and then a dream chirp while asleep, for the app to give a sound.
      if (mood === 'sleep' && Math.random() < 0.3) this.dispatchEvent(new CustomEvent('chirp', { bubbles: true, composed: true }));
      this.#scheduleBlink();
    }, 2200 + Math.random() * 3000);
  }

  // A resting bird that never moves looks frozen, so idle Kiko glances, tilts its head or flicks its tail.
  #fidget() {
    const r = Math.random();
    const cls = this.#svg.classList;
    clearTimeout(this.#fidgetTimer);
    if (r < 0.25) {
      this.#svg.style.setProperty('--lx', `${Math.random() < 0.5 ? -2 : 2}px`);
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

export { KikoBird2D };
