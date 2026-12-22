// Kiko's drawing: a Fischer's lovebird (Agapornis fischeri) in three-quarter profile, facing left.
//
// Rig contract: what mascot.js needs from any model, so a new drawing can be dropped in
// without touching the animations.
//
//   viewBox   always "0 0 200 200"; the bird stands on y = pivots.base[1] and fits the box at rest.
//             Draw it facing left (beak towards -x): the keyframes assume that.
//   defs      <defs> content (gradients, clip paths); ids must not clash with mascot.js's (fx*).
//   body      SVG markup of the whole bird. It must contain these classed groups, in any nesting
//             that keeps each part's children moving with it:
//               .head                       turns, nods and tilts about pivots.head
//               .eye                        squashed flat to blink, about pivots.eye
//                 .bead                     the pupil, shifted by --lx / --ly to glance
//                 .lid                      slides down by --lid and tilts by --lidTilt (sad, think)
//               .joy                        happy-eye arc, hidden unless a mood shows it
//               .beakUp, .beakLo            mandibles, rotated by --open × beak.upper / beak.lower deg
//               .mouth                      inside of the mouth, scaled by --open
//               .wingNear, .wingFar         folded wings, lifted by negative rotations about their pivots
//               .tail                       negative rotation cocks it up, positive lets it droop
//               .legs                       squashed towards pivots.legs to tuck the feet in flight
//               .hat                        Santa hat, shown with the festive attribute
//   pivots    [x, y] in viewBox units for each moving part above, plus
//               base    where the feet touch the ground (squash, hop and the shadow scale about it)
//               center  middle of the bird, for the somersault
//   anchors   [x, y] where mascot.js attaches its effects: beakTip (notes), headTop ("?" and
//             confetti), tear (just under the eye), ground [x, y, rx] (the drop shadow).
//   beak      { upper, lower } degrees each mandible turns when the beak is fully open (--open = 1).


// Torso from the nape down the back to the rump, round the belly and up the breast into the head.
const TORSO = 'M64 74C90 50 122 52 142 72C158 88 168 108 167 126C166 142 156 152 142 158C124 167 108 170 94 168C70 166 52 154 47 134C42 114 44 96 50 86C54 80 58 76 64 74Z';
const HEAD = { cx: 80, cy: 60, rx: 36, ry: 34 };

// Feather colours: lime under the wing to the rump, green only high on the back, and down the front
// an orange patch on the front of the neck, a yellow breast and a lime belly, each border curving with
// the body. The yellow runs on up the back of the neck into the nape.
const FRONT = `
  <rect x="0" y="0" width="200" height="200" fill="url(#pLime)"/>
  <path d="M60 60C90 56 130 60 160 80C150 96 130 104 108 104C90 102 74 92 60 80Z" fill="url(#pGreen)"/>
  <path d="M40 40C60 40 80 44 100 52C96 66 86 76 72 80L40 80Z" fill="url(#pYellow)"/>
  <path d="M30 60C70 60 104 76 111 114C82 124 56 130 30 136Z" fill="url(#pYellow)"/>
  <ellipse cx="58" cy="84" rx="26" ry="16" fill="url(#pOrange)"/>`;

// Folded wing in shoulder space (origin = shoulder, tip back and down towards +x +y): green coverts
// over darker green flight feathers; only the last feather's tip is grey-green with a pale edge.
const WING = `
  <path d="M-8 0C6-12 30-8 46 6C58 18 64 34 66 52C50 46 32 38 18 30C2 20-12 10-8 0Z" fill="url(#pFlight)"/>
  <path d="M52 41C58 45 62 48 66 52C58 50 52 47 46 44Z" fill="#6b7866"/>
  <path d="M52 44L64 51" stroke="#d6dbd4" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M-8 0C6-12 30-8 44 6C50 14 52 24 50 32C36 32 20 26 8 18C-2 12-10 8-8 0Z" fill="url(#pGreen)"/>`;

export const MODEL = {
  name: "Kiko, Fischer's lovebird",
  viewBox: '0 0 200 200',
  pivots: {
    base: [104, 190],
    center: [104, 112],
    head: [90, 92],
    eye: [66, 54],
    beak: [46, 60],
    wingNear: [110, 94],
    wingFar: [116, 80],
    tail: [146, 140],
    legs: [104, 160],
  },
  anchors: {
    beakTip: [28, 64],
    headTop: [82, 24],
    tear: [64, 66],
    ground: [104, 190, 50],
  },
  beak: { upper: 6, lower: -26 },

  // Flat colours, the same palette as the 3D bird in pip3d-model.js. The ids stay gradients so
  // the markup can point at them unchanged; each holds one stop.
  defs: `
    <linearGradient id="pGreen"><stop stop-color="#3db345"/></linearGradient>
    <linearGradient id="pFlight"><stop stop-color="#21853f"/></linearGradient>
    <linearGradient id="pLime"><stop stop-color="#b3de3d"/></linearGradient>
    <linearGradient id="pYellow"><stop stop-color="#ffcf2e"/></linearGradient>
    <linearGradient id="pOrange"><stop stop-color="#fa852e"/></linearGradient>
    <linearGradient id="pMask"><stop stop-color="#8f5e30"/></linearGradient>
    <linearGradient id="pRing"><stop stop-color="#fcfaf5"/></linearGradient>
    <linearGradient id="pBeak"><stop stop-color="#eb2b33"/></linearGradient>
    <linearGradient id="pHat"><stop stop-color="#e02933"/></linearGradient>
    <linearGradient id="pFur"><stop stop-color="#fafafa"/></linearGradient>
    <clipPath id="pClipTorso"><path d="${TORSO}"/></clipPath>
    <clipPath id="pClipHead"><ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}"/></clipPath>
    <clipPath id="pClipEye"><circle cx="66" cy="54" r="9"/></clipPath>`,

  body: `
    <g class="wingFar"><g transform="translate(116 80) rotate(10) scale(.9)" opacity=".9">${WING}</g></g>
    <g class="tail">
      <g fill="#6fb5a5">
        <ellipse fill="#54998a" cx="152" cy="152" rx="21" ry="6.5" transform="rotate(33 152 152)"/>
        <ellipse fill="#54998a" cx="152" cy="141" rx="21" ry="6.5" transform="rotate(21 152 141)"/>
        <ellipse cx="157" cy="147" rx="26" ry="7" transform="rotate(27 157 147)"/>
      </g>
    </g>
    <g class="legs" fill="none" stroke="#a3a6b8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M112 160L114 186M114 186L104 188M114 186L106 191M114 186L122 188M114 186L120 191"/>
      <path d="M94 160L92 186M92 186L82 188M92 186L84 191M92 186L100 188M92 186L98 191"/>
    </g>
    <g clip-path="url(#pClipTorso)">${FRONT}</g>
    <g class="wingNear"><g transform="translate(110 94)">${WING}</g></g>
    <g class="head">
      <g clip-path="url(#pClipHead)">
        <rect x="0" y="0" width="200" height="200" fill="url(#pYellow)"/>
        <ellipse cx="54" cy="88" rx="22" ry="12" fill="url(#pOrange)"/>
        <ellipse cx="60" cy="55" rx="28" ry="28" fill="url(#pMask)"/>
      </g>
      <ellipse cx="74" cy="70" rx="6" ry="4" fill="#c4614d"/>
      <circle class="ring" cx="66" cy="54" r="14.5" fill="url(#pRing)"/>
      <g class="mouth"><path d="M46 62L34 68L46 72Z" fill="#73293a"/></g>
      <path d="M52.5 42V64" stroke="#f7f2eb" stroke-width="2.6" stroke-linecap="round"/>
      <path class="beakLo" d="M50 62C44 62 38 64 35 69C39 74 46 74 50 71Z" fill="url(#pBeak)"/>
      <path class="beakUp" d="M51 42C41 38 29 44 28 56C27 64 30 70 34 74C34 68 37 64 42 64L51 64Z" fill="url(#pBeak)"/>
      <g class="eye">
        <g class="bead">
          <circle cx="66" cy="54" r="8.5" fill="#0a0809"/>
          <circle cx="63.2" cy="50.8" r="3.2" fill="#fff"/>
          <circle cx="69.2" cy="57.6" r="1.3" fill="#fff" opacity=".8"/>
        </g>
        <g clip-path="url(#pClipEye)"><path class="lid" d="M50 26H80V45H50Z" fill="url(#pRing)"/></g>
      </g>
      <path class="joy" d="M58 57Q66 46 74 57" fill="none" stroke="#0a0809" stroke-width="4.2" stroke-linecap="round"/>
      <g class="hat">
        <path d="M50 40C54 14 82 0 108 6C126 10 140 24 146 42C138 36 128 34 120 36C114 38 110 40 108 44Z" fill="url(#pHat)"/>
        <path d="M44 44C48 30 100 24 112 36C116 42 113 50 105 49C88 41 66 42 54 50C46 53 42 50 44 44Z" fill="url(#pFur)"/>
        <circle cx="147" cy="46" r="8.5" fill="url(#pFur)"/>
      </g>
    </g>`,
};
