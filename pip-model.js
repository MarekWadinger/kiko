// Pip's drawing: a European robin (Erithacus rubecula) in three-quarter profile, facing left.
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

const OLIVE = '#8d7b5f';

// Torso from the nape down the back to the rump, round the belly and up the breast into the head.
const TORSO = 'M64 74C90 50 122 52 142 72C158 88 168 108 167 126C166 142 156 152 142 158C124 167 108 170 94 168C70 166 52 154 47 134C42 114 44 96 50 86C54 80 58 76 64 74Z';
const HEAD = { cx: 78, cy: 62, rx: 35, ry: 33 };

// Feather colours painted the same way into the torso and the head, so the two meet seamlessly at rest.
// The orange runs from the forehead round the eye down to the breast; a blue-grey band borders it.
const ORANGE_EDGE = 'M28 44C46 40 66 41 82 46C98 54 104 76 104 98C104 122 98 142 82 154C66 164 44 162 26 152';
const patches = (clip) => `
  <g clip-path="url(#${clip})">
    <rect x="0" y="0" width="200" height="200" fill="url(#pUpper)"/>
    <ellipse cx="112" cy="168" rx="62" ry="36" fill="url(#pBelly)"/>
    <path d="${ORANGE_EDGE}" fill="none" stroke="url(#pBand)" stroke-width="13" stroke-linejoin="round"/>
    <path d="${ORANGE_EDGE}Z" fill="url(#pOrange)"/>
    <rect x="0" y="0" width="200" height="200" fill="url(#pShade)"/>
  </g>`;

// Folded wing in shoulder space (origin = shoulder, tip back and down towards +x +y).
const WING = `
  <path d="M-8 0C6-12 30-8 44 6C54 16 60 32 62 48C48 44 30 36 16 28C2 20-12 10-8 0Z" fill="url(#pWing)"/>
  <path d="M14 22C30 28 48 36 62 48C46 46 28 40 14 32C10 28 10 24 14 22Z" fill="#5a4a3a"/>
  <path d="M26 30C38 35 50 41 60 47" fill="none" stroke="#3f3328" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>
  <path d="M30 12C40 20 48 30 54 40" fill="none" stroke="#b09a76" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>
  <path d="M2 12Q8 17 13 16Q18 21 23 20" fill="none" stroke="#e3cf9f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`;

export const MODEL = {
  name: 'Pip, European robin',
  viewBox: '0 0 200 200',
  pivots: {
    base: [104, 190],
    center: [104, 112],
    head: [90, 92],
    eye: [64, 56],
    beak: [46, 64],
    wingNear: [110, 94],
    wingFar: [116, 80],
    tail: [150, 140],
    legs: [104, 160],
  },
  anchors: {
    beakTip: [24, 64],
    headTop: [80, 26],
    tear: [62, 68],
    ground: [104, 190, 50],
  },
  beak: { upper: 8, lower: -26 },

  defs: `
    <linearGradient id="pUpper" gradientUnits="userSpaceOnUse" x1="70" y1="28" x2="140" y2="170">
      <stop offset="0" stop-color="#a39276"/><stop offset=".5" stop-color="${OLIVE}"/><stop offset="1" stop-color="#776650"/>
    </linearGradient>
    <radialGradient id="pBelly" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fbf7f0"/><stop offset=".6" stop-color="#efe5d5"/><stop offset=".85" stop-color="#e2d3bb" stop-opacity=".9"/><stop offset="1" stop-color="#e2d3bb" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="pBand" gradientUnits="userSpaceOnUse" x1="0" y1="34" x2="0" y2="160">
      <stop offset="0" stop-color="#a9b4be"/><stop offset=".7" stop-color="#aab3ba"/><stop offset="1" stop-color="#c3c7c8" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="pOrange" gradientUnits="userSpaceOnUse" cx="62" cy="92" r="70">
      <stop offset="0" stop-color="#f48d4c"/><stop offset=".55" stop-color="#e2652c"/><stop offset="1" stop-color="#c44d1f"/>
    </radialGradient>
    <radialGradient id="pShade" gradientUnits="userSpaceOnUse" cx="86" cy="84" r="100">
      <stop offset=".6" stop-color="#2b1d10" stop-opacity="0"/><stop offset="1" stop-color="#2b1d10" stop-opacity=".28"/>
    </radialGradient>
    <linearGradient id="pWing" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9c8868"/><stop offset=".6" stop-color="#857153"/><stop offset="1" stop-color="#6c5a43"/>
    </linearGradient>
    <linearGradient id="pTail" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#6f5c45"/><stop offset="1" stop-color="#4f4134"/>
    </linearGradient>
    <linearGradient id="pBeak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4a3d36"/><stop offset="1" stop-color="#1e1815"/>
    </linearGradient>
    <linearGradient id="pHat" x1="0" y1="0" x2=".8" y2="1">
      <stop offset="0" stop-color="#ff5d62"/><stop offset=".6" stop-color="#d8233a"/><stop offset="1" stop-color="#9e1027"/>
    </linearGradient>
    <linearGradient id="pFur" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe3ea"/>
    </linearGradient>
    <clipPath id="pClipTorso"><path d="${TORSO}"/></clipPath>
    <clipPath id="pClipHead"><ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}"/></clipPath>
    <clipPath id="pClipEye"><circle cx="64" cy="56" r="9.5"/></clipPath>`,

  body: `
    <g class="wingFar"><g transform="translate(116 80) rotate(10) scale(.9)" opacity=".9">${WING}</g></g>
    <g class="tail">
      <path d="M140 130C158 136 178 150 196 170C194 176 189 178 185 176C170 166 152 156 136 148Z" fill="url(#pTail)"/>
      <path d="M150 140C166 150 180 160 192 172" fill="none" stroke="#3a2f26" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>
    </g>
    <g class="legs" fill="none" stroke="#b88672" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M110 160L114 188M114 188H104M114 188L108 191M114 188L119 189"/>
      <path d="M94 160L92 188M92 188H81M92 188L86 191M92 188L97 189"/>
    </g>
    ${patches('pClipTorso')}
    <g class="wingNear"><g transform="translate(110 94)">${WING}</g></g>
    <g class="head">
      ${patches('pClipHead')}
      <g class="mouth"><path d="M46 62L27 65L46 69Z" fill="#5a1a1e"/></g>
      <path class="beakLo" d="M47 64C40 65 32 65.6 26 66.2C33 67.4 40 68.6 47 70Z" fill="#2a211d"/>
      <path class="beakUp" d="M47 57C40 59 31 62 23 65C31 65.4 39 65.2 47 65Z" fill="url(#pBeak)"/>
      <g class="eye">
        <g class="bead">
          <circle cx="64" cy="56" r="9" fill="#130d0a"/>
          <circle cx="61" cy="52.6" r="3.4" fill="#fff"/>
          <circle cx="67.6" cy="60" r="1.4" fill="#fff" opacity=".8"/>
        </g>
        <g clip-path="url(#pClipEye)"><path class="lid" d="M50 26H78V46.5H50Z" fill="#e66a2d"/></g>
      </g>
      <path class="joy" d="M55 59Q64 47 73 59" fill="none" stroke="#130d0a" stroke-width="4.5" stroke-linecap="round"/>
      <g class="hat">
        <path d="M50 42C54 16 82 2 108 8C126 12 140 26 146 44C138 38 128 36 120 38C114 40 110 42 108 46Z" fill="url(#pHat)"/>
        <path d="M106 11C122 15 134 26 140 38" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3" stroke-linecap="round"/>
        <path d="M44 46C48 32 100 26 112 38C116 44 113 52 105 51C88 43 66 44 54 52C46 55 42 52 44 46Z" fill="url(#pFur)"/>
        <circle cx="147" cy="48" r="8.5" fill="url(#pFur)"/>
        <circle cx="144.5" cy="45.5" r="3.4" fill="#fff"/>
      </g>
    </g>`,
};
