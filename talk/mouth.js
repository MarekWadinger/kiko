// Side-view (sagittal) mouth diagrams: where the tongue, lips and jaw go for each articulation.
// The face looks left. One base drawing; each key moves the jaw and swaps the tongue and lip shapes.
// Labels stay outside the SVG because the text around it is translated.

const TONGUE = '#ff8aa0', LIPS = '#e0587e', TEETH = '#f6f3ec', CAVITY = '#4a1f31', SKIN = '#363c4c', MARK = '#ffc53d', AIR = '#9fdcff';

// Upper lip and lower lip shapes, in the frame of a closed jaw (the lower lip moves with the jaw).
const UP = {
  rest: 'M21 38 Q13 43 14 50 Q15 57 21 58.5 L28 58 L29 42 Z',
  spread: 'M23 39 Q18 44 18.5 50 Q19 56 23 57.5 L28 57 L29 42 Z',
  round: 'M20 38 Q8 42 7 50 Q7 56 12 57.5 L22 56 L29 44 Z',
};
const LO = {
  rest: 'M22 64 Q14 65 15 72 Q16 80 23 80 L30 79 L30 64 Z',
  spread: 'M24 64 Q18 66 18.5 71 Q19 78 24 79 L30 79 L30 64 Z',
  round: 'M12 62.5 Q6 64 7 70 Q9 78 20 79 L30 79 L29 66 Z',
  closed: 'M22 59.5 Q14 61 15 69 Q16 79 23 79 L30 79 L30 64 Z',
  closedRound: 'M14 59 Q7 61 8 68 Q10 77 20 78 L30 79 L29 65 Z',
  tucked: 'M26 61 Q19 62 18 68 Q18 78 24 79.5 L30 79 L31 64 Z',
};

// The tongue in the jaw's frame: tip first, along the top surface, then down the root into the throat.
const tongue = (top) => `M${top} L101 132 L60 132 L40 96 Z`;
const NEUTRAL = '34 70 Q38 62 50 58 Q68 52 84 56 Q96 64 98 86';

// Each key: jaw drop, lip shapes, tongue surface, and a ring with an arrow at the key spot:
// mark [x, y, angle the arrow comes from: 0 right, 90 below, 180 left, 270 above].
const KEYS = {
  open: { jaw: 15, up: 'rest', lo: 'rest', t: '33 74 Q38 70 50 69 Q70 67 86 72 Q97 80 99 98', jawArrow: true },
  spread: { jaw: 1, up: 'spread', lo: 'spread', t: '33 65 Q38 55 48 47 Q60 40.5 74 43 Q90 52 98 86', mark: [54, 41, 270] },
  round: { jaw: 4, up: 'round', lo: 'round', t: '35 72 Q44 68 54 62 Q66 48 80 43 Q94 45 98 60 Q100 72 99 86', mark: [10, 57, 0] },
  lips: { jaw: 0, up: 'rest', lo: 'closed', t: NEUTRAL, mark: [16, 59, 180, 9] },
  tip: { jaw: 2, up: 'rest', lo: 'rest', t: '35 44 Q36.5 40 39.5 40 Q46 43 52 47 Q68 46 84 52 Q97 62 98 86', mark: [38.5, 42, 270] },
  back: { jaw: 3, up: 'rest', lo: 'rest', t: '33 70 Q40 66 52 62 Q66 52 76 36 Q86 29 94 44 Q100 60 99 86', mark: [85, 34, 270, 11] },
  s: { jaw: 0, up: 'spread', lo: 'spread', t: '33 52 Q34.5 46.5 39 46.5 Q46 47.5 54 48 Q70 46 86 52 Q97 62 98 86', mark: [38, 44.5, 270],
    air: 'M41 46 Q34 50 31.5 60 Q29 63 14 62' },
  sh: { jaw: 2, up: 'round', lo: 'round', t: '38 56 Q41 47 48 43 Q58 39.5 70 41.5 Q88 48 98 86', mark: [52, 40, 270],
    air: 'M50 44 Q38 48 33 58 Q30 63 9 60' },
  soft: { jaw: 2, up: 'rest', lo: 'rest', t: '33 65 Q38 52 44 41 Q50 31 64 29 Q76 29 86 38 Q96 50 98 86',
    span: 'M42 41.5 Q46 38 50 36.5 Q62 31 76 32' },
  th: { jaw: 3, up: 'rest', lo: 'rest', t: '24 59.5 Q24.5 57.2 30 57.2 Q40 57 52 55 Q70 51 86 56 Q97 64 98 86', mark: [23, 61, 180, 10] },
  v: { jaw: 0, up: 'rest', lo: 'tucked', t: NEUTRAL, mark: [26, 61, 180, 12] },
  w: { jaw: 2, up: 'round', lo: 'closedRound', t: '35 72 Q44 68 54 62 Q66 48 80 43 Q94 45 98 60 Q100 72 99 86', mark: [10, 59, 0] },
  r: { jaw: 4, up: 'rest', lo: 'rest', t: '34 58 Q36 48 40 44.5 Q43.5 43.5 45 47 Q52 56 64 58 Q82 57 92 65 Q98 75 98 90', mark: [40, 44.5, 270],
    flick: 'M48 51 Q51 43 45 37' },
  l: { jaw: 4, up: 'rest', lo: 'rest', t: '35 42 Q36.5 38 39.5 38 Q44 43 47 52 Q55 61 68 60 Q82 59 92 67 Q98 76 98 90', mark: [38.5, 42, 270] },
};

// Upper head: nose tip, upper lip root, the gum behind the teeth, then the palate back to the throat wall.
const PALATE = 'M30 42 L34 46 Q36 43 39 42 Q42 41.5 45 39 Q62 31 80 33 Q91 36 96 46 Q98 53 101 50';
const HEAD = `M30 10 Q22 18 13 26 Q9 30 11 33 Q14 36 21 37 ${PALATE.replace('M', 'L')} L104 44 L106.5 130 L120 130 L120 10 Z`;
const JAW = 'M29 66 L35 68 L37 84 Q55 96 80 100 Q92 104 96 116 L97 140 L40 140 L40 118 Q22 114 16 104 Q12 94 18 85 L24 78 Z';
const UPPER_TOOTH = 'M27 43 L34 45 Q34 53 29 61.5 Q26.5 56 27 43 Z';
const LOWER_TOOTH = 'M28.5 64 Q30.5 61.5 33.5 63.5 L35 79 L31 80 Q28.5 72 28.5 64 Z';

const f = (n) => n.toFixed(1);
const line = (d, w = 2.6, extra = '') => `<path d="${d}" fill="none" stroke="${MARK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

// An arrow ending a few units short of [x, y], coming from the direction deg.
function arrow([x, y, deg, len = 14], gap = 6) {
  const a = (deg * Math.PI) / 180, at = (r, da = 0) => `${f(x + Math.cos(a + da) * r)} ${f(y + Math.sin(a + da) * r)}`;
  const tip = at(gap), head = (da) => `${f(x + Math.cos(a) * gap + Math.cos(a + da) * 4.5)} ${f(y + Math.sin(a) * gap + Math.sin(a + da) * 4.5)}`;
  return line(`M${at(gap + len)} L${tip} M${head(0.6)} L${tip} L${head(-0.6)}`);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// mouthSvg('tip', 'Tongue tip on the ridge') -> '<svg ...>...</svg>'; an unknown key gives ''.
export function mouthSvg(key, label = '') {
  const k = KEYS[key];
  if (!k) return '';
  const j = k.jaw;
  // The mouth's inside: under the palate, down the throat, above the floor of the dropped jaw.
  const cavity = `M27 40 L104 40 L106.5 130 L86 130 L84 ${100 + j} L37 ${84 + j} L29 ${64 + j} Z`;
  let marks = '';
  if (k.mark) marks += arrow(k.mark) + `<circle cx="${k.mark[0]}" cy="${k.mark[1]}" r="3" fill="none" stroke="${MARK}" stroke-width="1.8"/>`;
  if (k.span) marks += line(k.span, 3) + arrow([60, 33, 270, 10]); // soft: the blade presses along the hard palate
  if (k.flick) marks += line(k.flick, 1.6, ' stroke-dasharray="2 2.2"'); // r: the tip flicks up to the ridge
  // s, sh: the air stream squeezed through the narrow gap and out over the teeth.
  if (k.air) marks += `<path d="${k.air}" fill="none" stroke="${AIR}" stroke-width="1.6" stroke-dasharray="3 2.4" stroke-linecap="round"/>`;
  if (k.jawArrow) marks += line('M9 84 L9 100 M5.5 96 L9 100 L12.5 96'); // open: the jaw drops
  return `<svg class="mouth" xmlns="http://www.w3.org/2000/svg" viewBox="0 16 112 112" role="img" aria-label="${esc(label)}">`
    + `<path d="${cavity}" fill="${CAVITY}"/>`
    + `<g transform="translate(0 ${j})">`
    + `<path d="${tongue(k.t)}" fill="${TONGUE}"/>`
    + `<path d="${JAW}" fill="${SKIN}"/><path d="${LOWER_TOOTH}" fill="${TEETH}"/><path d="${LO[k.lo]}" fill="${LIPS}"/>`
    + '</g>'
    + `<path d="${HEAD}" fill="${SKIN}"/>`
    + `<path d="${PALATE}" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.2" stroke-linejoin="round"/>`
    + `<path d="${UPPER_TOOTH}" fill="${TEETH}"/><path d="${UP[k.up]}" fill="${LIPS}"/>`
    + marks
    + '</svg>';
}

export const MOUTH_KEYS = Object.keys(KEYS);
