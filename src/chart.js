// Kleines, eigenes Liniendiagramm (SVG) mit Achsen, Legende, Direktbeschriftung und Fadenkreuz.

const NS = 'http://www.w3.org/2000/svg';

function el(name, attrs = {}, parent) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

export function niceTicks(min, max, count = 5) {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const start = Math.ceil(min / step - 1e-9) * step;
  const ticks = [];
  for (let v = start; v <= max + step * 1e-6; v += step) ticks.push(Math.round(v / step) * step + 0);
  return { ticks, step };
}

const fmt = (v, digits = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/**
 * series: [{ name, color, dash, values }]
 * opts: { xLabel, yLabel, percent, digits }
 */
export function drawLineChart(container, series, opts = {}) {
  container.replaceChildren();
  container.classList.add('chart');
  const W = Math.max(300, container.clientWidth || 600);
  const narrow = W < 560;
  const H = Math.round(Math.min(420, Math.max(260, W * 0.52)));
  const m = { l: narrow ? 44 : 58, r: narrow ? 14 : 118, t: narrow ? 30 : 16, b: 46 };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;
  const n = series[0]?.values.length ?? 0;
  const xMax = n;

  let yMax = 0;
  let yMin = 0;
  for (const s of series) for (const v of s.values) { if (v > yMax) yMax = v; if (v < yMin) yMin = v; }
  if (opts.percent) { yMin = 0; yMax = 1; }
  if (opts.yMax != null) yMax = Math.max(yMax, opts.yMax);
  if (yMax === yMin) yMax = yMin + 1;
  const yt = niceTicks(yMin, yMax, narrow ? 4 : 5);
  if (!opts.percent && yt.ticks[yt.ticks.length - 1] < yMax - 1e-9) yt.ticks.push(yt.ticks[yt.ticks.length - 1] + yt.step);
  const yTop = opts.percent ? 1 : yt.ticks[yt.ticks.length - 1];
  const xt = niceTicks(0, xMax, narrow ? 4 : 6);

  const sx = (x) => m.l + (x / xMax) * iw;
  const sy = (y) => m.t + ih - ((y - yMin) / (yTop - yMin)) * ih;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': opts.ariaLabel ?? 'Liniendiagramm' });
  container.appendChild(svg);

  // Hilfslinien + y-Achse
  const grid = el('g', { class: 'grid' }, svg);
  for (const v of yt.ticks) {
    if (v > yTop + 1e-9) continue;
    el('line', { x1: m.l, x2: m.l + iw, y1: sy(v), y2: sy(v) }, grid);
    const t = el('text', { x: m.l - 8, y: sy(v) + 4, 'text-anchor': 'end', class: 'tick' }, svg);
    t.textContent = opts.percent ? `${fmt(v * 100)} %` : fmt(v, yt.step < 1 ? (yt.step < 0.1 ? 2 : 1) : 0);
  }
  el('line', { x1: m.l, x2: m.l + iw, y1: sy(yMin), y2: sy(yMin), class: 'axis' }, svg);
  for (const v of xt.ticks) {
    const x = sx(v);
    el('line', { x1: x, x2: x, y1: m.t + ih, y2: m.t + ih + 5, class: 'axis' }, svg);
    const t = el('text', { x, y: m.t + ih + 19, 'text-anchor': 'middle', class: 'tick' }, svg);
    t.textContent = fmt(v);
  }
  const xl = el('text', { x: m.l + iw / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis-label' }, svg);
  xl.textContent = opts.xLabel ?? 'Zug t';
  const yl = narrow
    ? el('text', { x: 4, y: 14, 'text-anchor': 'start', class: 'axis-label' }, svg)
    : el('text', { x: 12, y: m.t + ih / 2, 'text-anchor': 'middle', class: 'axis-label', transform: `rotate(-90 12 ${m.t + ih / 2})` }, svg);
  yl.textContent = opts.yLabel ?? '';

  // Linien (heruntergerechnet auf ≤ 2 Punkte pro Pixel)
  const maxPts = Math.max(50, Math.floor(iw * 1.5));
  const stride = Math.max(1, Math.ceil(n / maxPts));
  const lines = el('g', { class: 'lines' }, svg);
  for (const s of series) {
    let d = '';
    for (let i = 0; i < n; i += stride) d += `${i === 0 ? 'M' : 'L'}${sx(i + 1).toFixed(1)} ${sy(s.values[i]).toFixed(1)}`;
    d += `L${sx(n).toFixed(1)} ${sy(s.values[n - 1]).toFixed(1)}`;
    el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2.25, 'stroke-dasharray': s.dash ?? '', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'series-line' }, lines);
  }

  // Direktbeschriftung am Linienende (mit einfacher Kollisionsvermeidung)
  if (!narrow) {
    const labels = series.map((s) => ({ s, y: sy(s.values[n - 1]) })).sort((a, b) => a.y - b.y);
    const gap = 15;
    for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < gap) labels[i].y = labels[i - 1].y + gap;
    const overflow = labels.length ? labels[labels.length - 1].y - (m.t + ih) : 0;
    if (overflow > 0) labels.forEach((l) => { l.y -= overflow; });
    for (const l of labels) {
      el('circle', { cx: sx(n), cy: sy(l.s.values[n - 1]), r: 3.5, fill: l.s.color, class: 'end-dot' }, svg);
      const t = el('text', { x: sx(n) + 9, y: l.y + 4, class: 'direct-label' }, svg);
      t.textContent = l.s.short ?? l.s.name;
    }
  }

  // Fadenkreuz + Tooltip
  const cross = el('g', { class: 'crosshair', opacity: 0 }, svg);
  const vline = el('line', { y1: m.t, y2: m.t + ih }, cross);
  const dots = series.map((s) => el('circle', { r: 4.5, fill: s.color, stroke: 'var(--surface)', 'stroke-width': 2 }, cross));
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.hidden = true;
  container.appendChild(tip);
  const overlay = el('rect', { x: m.l, y: m.t, width: iw, height: ih, fill: 'transparent', class: 'overlay' }, svg);
  const move = (ev) => {
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((px - m.l) / iw) * xMax) - 1));
    const x = sx(i + 1);
    vline.setAttribute('x1', x); vline.setAttribute('x2', x);
    series.forEach((s, k) => { dots[k].setAttribute('cx', x); dots[k].setAttribute('cy', sy(s.values[i])); });
    cross.setAttribute('opacity', 1);
    const rows = series
      .map((s) => ({ s, v: s.values[i] }))
      .sort((a, b) => b.v - a.v)
      .map(({ s, v }) => `<div class="tip-row"><span class="sw" style="--c:${s.color}"></span>${s.name}<b>${opts.percent ? `${fmt(v * 100, 1)} %` : fmt(v, opts.digits ?? 1)}</b></div>`)
      .join('');
    tip.innerHTML = `<div class="tip-head">Zug ${fmt(i + 1)}</div>${rows}`;
    tip.hidden = false;
    const left = (x / W) * r.width;
    const tw = tip.offsetWidth;
    tip.style.left = `${Math.min(Math.max(4, left + 14 + tw > r.width ? left - tw - 14 : left + 14), r.width - tw - 4)}px`;
    tip.style.top = `${m.t + 6}px`;
  };
  const leave = () => { cross.setAttribute('opacity', 0); tip.hidden = true; };
  overlay.addEventListener('pointermove', move);
  overlay.addEventListener('pointerdown', move);
  overlay.addEventListener('pointerleave', leave);
  return svg;
}

/** HTML-Legende mit Strichart-Muster. */
export function renderLegend(container, series) {
  container.innerHTML = series
    .map((s) => `<span class="legend-item"><svg width="30" height="10" aria-hidden="true"><line x1="1" y1="5" x2="29" y2="5" stroke="${s.color}" stroke-width="2.5" stroke-dasharray="${s.dash ?? ''}" stroke-linecap="round"/></svg>${s.name}</span>`)
    .join('');
}
