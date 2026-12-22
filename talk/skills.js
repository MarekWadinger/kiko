// "Sounds to work on": which units of the course score lowest lately, from the per-lesson take
// results that game.js::recordTake keeps in stats.skills ({ 'sk:4.1': { '2026-12-22': { n, sum } } }).

import { courseOf } from './course.js';
import { iso } from './game.js';
import { t, tn, pct } from './i18n.js';

export const RECENT_DAYS = 30;

// Units of the course with their recent average, weakest first: [{ unit, avg, n, weakest }].
// weakest: the unit's lesson with the lowest recent average. Units without takes are left out.
export function weakUnits(stats, lang, today = iso()) {
  const from = new Date(`${today}T12:00`);
  from.setDate(from.getDate() - RECENT_DAYS);
  const since = iso(from), out = [];
  const recent = (id) => Object.entries(stats.skills?.[id] ?? {}).filter(([d]) => d > since && d <= today)
    .reduce((a, [, e]) => ({ n: a.n + e.n, sum: a.sum + e.sum }), { n: 0, sum: 0 });
  for (const unit of courseOf(lang).units) {
    let n = 0, sum = 0, weakest = null;
    for (const l of unit.lessons) {
      const r = recent(l.id);
      if (!r.n) continue;
      n += r.n; sum += r.sum;
      if (!weakest || r.sum / r.n < weakest.avg) weakest = { lesson: l, avg: r.sum / r.n };
    }
    if (n) out.push({ unit, avg: sum / n, n, weakest: weakest.lesson });
  }
  return out.sort((a, b) => a.avg - b.avg || b.n - a.n);
}

// The Progress card: the three weakest units and a button for the weakest lesson of the weakest.
// open(lesson) starts a lesson; it comes from app.js.
export function soundsCard(stats, lang, open) {
  const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const weak = weakUnits(stats, lang).slice(0, 3);
  const box = h('div', { className: 'card sounds' }, h('div', { className: 'chart-head' }, h('span', {}, t('Sounds to work on'))));
  if (!weak.length) { box.append(h('p', { className: 'hint' }, t('Finish a few lessons to see which sounds need work.'))); return box; }
  box.append(h('div', { className: 'hint' }, t('Your weakest units over the last 30 days, from the average score of their takes.')));
  for (const w of weak) {
    box.append(h('div', { className: 'quest' }, h('span', {}, w.unit.icon),
      h('div', {}, h('b', {}, w.unit.title), h('div', { className: 'bar' }, h('div', { style: `width:${Math.round(w.avg * 100)}%` }))),
      h('small', {}, `${pct(w.avg)} · ${tn(w.n, '{n} take', '{n} takes')}`)));
  }
  const l = weak[0].weakest;
  box.append(h('div', { className: 'row' }, h('button', { className: 'go', onclick: () => open(l) }, t('Practise: {title}', { title: `${l.id.split(':')[1]} ${l.title}` }))));
  return box;
}
