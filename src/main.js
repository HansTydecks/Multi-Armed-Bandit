import 'katex/dist/katex.min.css';
import katex from 'katex';
import './style.css';
import {
  mulberry32, randomSeed, makeProbs, pull, createStats, update, STRATEGIES, ucbBonus,
  regret, expectedRegret, simulate, smooth,
} from './bandit.js';
import { createMachine, SYMBOL_DEFS, LETTERS, HUES } from './machine.js';
import { drawLineChart, renderLegend } from './chart.js';
import { initFormelhilfe, texHtml } from './formelhilfe.js';

// ---------------------------------------------------------------- Hilfsfunktionen
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const fmt = (v, d = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtMax = (v, d = 2) => Number(v).toLocaleString('de-DE', { maximumFractionDigits: d });
const tn = (v, d = 2) => fmt(v, d).replace(/\./g, '\\,').replace(',', '{,}');
const tnMax = (v, d = 2) => fmtMax(v, d).replace(/\./g, '\\,').replace(',', '{,}');
const pct = (v) => `${fmt(v * 100)} %`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Formelhilfe: Erklär-Karte zu den Symbolen jeder Formel (Hover, Fokus, Antippen)
const formelhilfe = initFormelhilfe(katex);
const tex = (src, display = false) => texHtml(katex, src, display);
function renderTex(root = document) {
  for (const el of $$('.tex[data-tex]', root)) {
    if (el.dataset.done) continue;
    katex.render(el.dataset.tex, el, { displayMode: el.classList.contains('display'), throwOnError: false });
    el.dataset.done = '1';
  }
  formelhilfe.enhance(root);
}

document.body.insertAdjacentHTML('afterbegin', SYMBOL_DEFS);

// ---------------------------------------------------------------- Hero-Grafik
function heroArt() {
  const machine = (x, i) => {
    const h = HUES[i];
    return `<g transform="translate(${x} 0)">
      <rect x="0" y="62" width="92" height="160" rx="14" fill="${h}"/>
      <rect x="6" y="40" width="80" height="34" rx="10" fill="${h}"/>
      <rect x="13" y="46" width="66" height="22" rx="6" fill="#1d1534"/>
      <text x="46" y="63" text-anchor="middle" font-size="17" font-weight="800" fill="#ffd95a">${LETTERS[i]}</text>
      <rect x="10" y="86" width="72" height="52" rx="8" fill="#1d1534"/>
      <rect x="16" y="92" width="60" height="40" rx="5" fill="#fff"/>
      <use href="#sym-q" x="26" y="96" width="40" height="32"/>
      <rect x="18" y="182" width="56" height="26" rx="7" fill="#120c24"/>
      <line x1="100" y1="128" x2="100" y2="74" stroke="#bdb7cf" stroke-width="5" stroke-linecap="round"/>
      <rect x="91" y="118" width="11" height="22" rx="4" fill="#d9d5e4"/>
      <circle cx="100" cy="72" r="8" fill="#e53e3e"/>
      <text x="46" y="160" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" opacity=".9">p = ?</text>
    </g>`;
  };
  const coins = [[30, 18, 30, -12], [196, 8, 26, 8], [330, 20, 22, -6], [430, 4, 30, 14], [262, 250, 22, 0]]
    .map(([x, y, s, r]) => `<g transform="translate(${x} ${y}) rotate(${r})" class="hero-coin"><use href="#sym-coin" width="${s}" height="${s}"/></g>`).join('');
  return `<svg viewBox="0 0 470 270" role="img" aria-label="Vier Spielautomaten A bis D mit unbekannter Gewinnchance">
    <ellipse cx="235" cy="232" rx="225" ry="14" fill="rgba(20,10,50,.12)"/>
    ${[0, 1, 2, 3].map((i) => machine(8 + i * 116, i)).join('')}
    ${coins}
  </svg>`;
}
$('#hero-art').innerHTML = heroArt();

// ---------------------------------------------------------------- Statistik-Anzeige unter einem Automaten
function attachStats(machine, { button, keyHint } = {}) {
  const div = document.createElement('div');
  div.className = 'mstats';
  div.innerHTML = `
    <div class="mrow"><span>gezogen <i>n</i></span><b class="v-n">0</b></div>
    <div class="mrow"><span>Gewinne <i>g</i></span><b class="v-g">0</b></div>
    <div class="mrow mrow-q"><span><span class="lbl-long">Schätzung </span><i>q̂</i></span><b class="v-q">–</b></div>
    <div class="qbar" aria-hidden="true"><div class="qfill"></div><div class="qbonus"></div><div class="ptrue"></div></div>
    ${button ? `<button class="pull-btn" type="button">Ziehen <kbd>${keyHint}</kbd></button>` : ''}`;
  machine.el.appendChild(div);
  const refs = {
    n: $('.v-n', div), g: $('.v-g', div), q: $('.v-q', div), fill: $('.qfill', div), bonus: $('.qbonus', div),
    ptrue: $('.ptrue', div), btn: $('.pull-btn', div),
  };
  return {
    refs,
    set(n, g, q, bonus = null) {
      refs.n.textContent = fmt(n);
      refs.g.textContent = fmt(g);
      if (n === 0) {
        refs.q.textContent = '–';
        refs.fill.style.width = '0%';
      } else {
        refs.q.textContent = fmt(q, 2);
        refs.fill.style.width = `${(q * 100).toFixed(1)}%`;
      }
      if (bonus != null) {
        const b = n === 0 ? 1 : Math.min(1 - Math.min(q, 1), bonus);
        refs.bonus.style.left = n === 0 ? '0%' : `${(q * 100).toFixed(1)}%`;
        refs.bonus.style.width = `${(b * 100).toFixed(1)}%`;
        refs.bonus.hidden = false;
        refs.q.textContent = n === 0 ? '– + ∞' : `${fmt(q, 2)} + ${fmt(bonus, 2)}`;
      } else {
        refs.bonus.hidden = true;
      }
    },
    showTrue(p) {
      refs.ptrue.style.left = `${(p * 100).toFixed(1)}%`;
      refs.ptrue.hidden = false;
      refs.ptrue.title = `wahre Chance p = ${fmt(p, 2)}`;
    },
    hideTrue() { refs.ptrue.hidden = true; },
  };
}

// ---------------------------------------------------------------- Spiel
const K = 4;
const T = 50;
const game = {
  probs: [],
  stats: createStats(K),
  rng: mulberry32(randomSeed()),
  coins: 0,
  busy: false,
  done: false,
};

const playBank = $('#play-bank');
const playMachines = [];
const playStats = [];
for (let i = 0; i < K; i++) {
  const m = createMachine(playBank, { index: i, onPull: playerPull });
  playMachines.push(m);
  const s = attachStats(m, { button: true, keyHint: i + 1 });
  s.refs.btn.addEventListener('click', () => playerPull(i));
  playStats.push(s);
}

function newRound() {
  game.probs = makeProbs(K, mulberry32(randomSeed()));
  game.stats = createStats(K);
  game.rng = mulberry32(randomSeed());
  game.coins = 0;
  game.busy = false;
  game.done = false;
  playMachines.forEach((m) => m.reset());
  playStats.forEach((s) => { s.set(0, 0, 0); s.hideTrue(); });
  $('#play-result').hidden = true;
  playBank.classList.remove('finished');
  updatePlayStatus();
  renderExample();
  bot.resetAll();
}

function updatePlayStatus() {
  $('#play-turn').textContent = `${game.stats.t} / ${T}`;
  $('#play-coins').textContent = fmt(game.coins);
  $('#play-progress').style.width = `${(game.stats.t / T) * 100}%`;
  playStats.forEach((s) => { if (s.refs.btn) s.refs.btn.disabled = game.done; });
}

async function playerPull(i) {
  if (game.done || game.busy) return;
  game.busy = true;
  playBank.classList.add('busy');
  const r = pull(game.probs[i], game.rng);
  await playMachines[i].play(r, { duration: 420 });
  update(game.stats, i, r);
  game.coins += r;
  playStats[i].set(game.stats.n[i], game.stats.g[i], game.stats.q[i]);
  updatePlayStatus();
  game.busy = false;
  playBank.classList.remove('busy');
  if (game.stats.t >= T) finishGame();
}

function finishGame() {
  game.done = true;
  playBank.classList.add('finished');
  updatePlayStatus();
  const { probs, stats, coins } = game;
  const pStar = Math.max(...probs);
  const best = probs.indexOf(pStar);
  playMachines.forEach((m, i) => m.reveal(probs[i], i === best));
  playStats.forEach((s, i) => s.showTrue(probs[i]));
  const R = regret(probs, coins, T);
  const ER = expectedRegret(probs, stats.n);
  $('#res-coins').textContent = fmt(coins);
  $('#res-opt').textContent = `${fmtMax(T * pStar, 1)}`;
  $('#res-regret').textContent = fmtMax(R, 1);
  $('#res-best').textContent = `${fmt(stats.n[best])} von ${T}`;
  const tbody = $('#res-table tbody');
  tbody.innerHTML = probs.map((p, i) => `<tr class="${i === best ? 'is-best' : ''}">
      <td><span class="dot" style="--c:${HUES[i]}"></span>${LETTERS[i]}${i === best ? ' <span class="best-tag">bester</span>' : ''}</td>
      <td>${fmt(p, 2)}</td><td>${fmt(stats.n[i])}</td><td>${fmt(stats.g[i])}</td>
      <td>${stats.n[i] ? fmt(stats.q[i], 2) : '–'}</td></tr>`).join('');
  let text = `Der beste Automat war <b>${LETTERS[best]}</b> mit <b>p* = ${fmt(pStar, 2)}</b>. Du hast ihn <b>${fmt(stats.n[best])}-mal</b> gezogen (${pct(stats.n[best] / T)} deiner Züge). `;
  text += `Der <b>erwartete Regret</b> deiner Wahl beträgt <span class="tex" data-tex="\\sum_a n_a\\,\\Delta_a"></span> = <b>${fmtMax(ER, 2)}</b> Münzen. `;
  if (R < 0) text += 'Dein tatsächlicher Regret ist negativ: Du hattest mehr Glück als im Durchschnitt zu erwarten war.';
  else if (ER < 2) text += 'Sehr gut – du hast den besten Automaten schnell gefunden und konsequent genutzt.';
  else if (stats.n[best] < T / 3) text += 'Den besten Automaten hast du eher selten gezogen. Hast du ihn zu früh abgeschrieben – oder zu lange andere getestet?';
  else text += 'Ein Teil deiner Züge ging an schwächere Automaten – der Preis fürs Erkunden.';
  text += ' <span class="small">Der senkrechte Strich auf den Balken zeigt die wahre Chance <i>p</i>.</span>';
  $('#res-text').innerHTML = text;
  renderTex($('#play-result'));
  $('#play-result').hidden = false;
  renderExample();
  bot.onPlayerFinished();
}

$('#play-new').addEventListener('click', newRound);
$('#res-again').addEventListener('click', () => { newRound(); $('#spielen').scrollIntoView({ behavior: 'smooth' }); });

document.addEventListener('keydown', (ev) => {
  if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const tag = (ev.target.tagName || '').toLowerCase();
  if (['input', 'select', 'textarea'].includes(tag)) return;
  const k = Number(ev.key);
  if (k >= 1 && k <= K) playerPull(k - 1);
});

// ---------------------------------------------------------------- Rechenbeispiel
function renderExample() {
  const box = $('#ex-body');
  let probs, n, g, own;
  if (game.done) {
    probs = game.probs; n = [...game.stats.n]; g = [...game.stats.g]; own = true;
  } else {
    probs = [0.4, 0.55, 0.3, 0.65]; n = [6, 20, 4, 20]; g = [2, 11, 1, 13]; own = false;
  }
  $('#ex-title').textContent = own ? 'Rechenbeispiel mit deinen Zahlen' : 'Rechenbeispiel (Beispielwerte)';
  const total = g.reduce((a, b) => a + b, 0);
  const pStar = Math.max(...probs);
  const best = probs.indexOf(pStar);
  const m = n.indexOf(Math.max(...n));
  const L = LETTERS[m];
  const q = g[m] / n[m];
  const qNew = q + (1 - q) / (n[m] + 1);
  const terms = probs.map((p, i) => ({ i, d: pStar - p })).filter(({ i, d }) => d > 1e-9 && n[i] > 0);
  const ER = expectedRegret(probs, n);
  const R = T * pStar - total;
  box.innerHTML = `
    <p>${own ? 'In deiner Runde' : 'Angenommen, in einer Runde'} wurde Automat <b>${L}</b> am häufigsten gezogen: <i>n</i> = ${n[m]}-mal mit <i>g</i> = ${g[m]} Gewinnen.</p>
    <div class="ex-steps">
      <div class="ex-step"><span class="ex-label">Schätzwert</span>${tex(`\\hat q_{${L}} = \\frac{g_{${L}}}{n_{${L}}} = \\frac{${g[m]}}{${n[m]}} \\approx ${tn(q)}`, true)}</div>
      <div class="ex-step"><span class="ex-label">Ein weiterer Zug an ${L} bringt eine Münze (<i>r</i> = 1)</span>${tex(`\\hat q_{${L}} \\leftarrow ${tn(q, 3)} + \\frac{1}{${n[m] + 1}}\\,(1 - ${tn(q, 3)}) \\approx ${tn(qNew, 3)} = \\frac{${g[m] + 1}}{${n[m] + 1}}`, true)}</div>
      <div class="ex-step"><span class="ex-label">Regret der Runde (${fmt(total)} Münzen, bester Automat ${LETTERS[best]} mit p* = ${fmt(pStar, 2)})</span>${tex(`R_{${T}} = ${T} \\cdot ${tnMax(pStar)} - ${total} = ${tnMax(R, 2)}`, true)}</div>
      <div class="ex-step"><span class="ex-label">Erwarteter Regret der gewählten Züge</span>${tex(`\\mathbb{E}[R] = \\sum_a n_a\\,\\Delta_a = ${terms.length ? terms.map(({ i, d }) => `${n[i]} \\cdot ${tnMax(d)}`).join(' + ') : '0'} = ${tnMax(ER, 2)}`, true)}</div>
    </div>
    ${own ? '' : '<p class="small">Sobald du oben eine Runde zu Ende gespielt hast, erscheinen hier deine eigenen Zahlen.</p>'}`;
}

// ---------------------------------------------------------------- Bot-Arena
const SPEEDS = [1, 2, 4, 8, 15, 30, 60];
const bot = (() => {
  const bank = $('#bot-bank');
  const machines = [];
  const stats = [];
  for (let i = 0; i < K; i++) {
    const m = createMachine(bank, { index: i, interactive: false, label: `Automat ${LETTERS[i]} (Bot)` });
    machines.push(m);
    stats.push(attachStats(m));
  }
  const timeline = $('#bot-timeline');
  const state = {
    strategy: 'epsGreedy', steps: 50, s: createStats(K), coins: 0, explore: 0, running: false, finished: false,
    agentRng: mulberry32(randomSeed()), envRng: mulberry32(randomSeed()), token: 0,
  };

  const params = () => ({ epsilon: Number($('#bot-eps').value), c: Number($('#bot-c').value) });
  const interval = () => 1000 / SPEEDS[Number($('#bot-speed').value) - 1];

  function refreshStats() {
    const s = state.s;
    const c = params().c;
    for (let i = 0; i < K; i++) {
      const bonus = state.strategy === 'ucb' ? ucbBonus(s.n[i], s.t + 1, c) : null;
      stats[i].set(s.n[i], s.g[i], s.q[i], bonus);
    }
    $('#bot-turn').textContent = `${s.t} / ${state.steps}`;
    $('#bot-coins').textContent = fmt(state.coins);
    $('#bot-explore').textContent = s.t ? pct(state.explore / s.t) : '0 %';
  }

  function reset() {
    state.token++;
    state.running = false;
    state.finished = false;
    state.s = createStats(K);
    state.coins = 0;
    state.explore = 0;
    state.agentRng = mulberry32(randomSeed());
    state.envRng = mulberry32(randomSeed());
    state.steps = Number($('#bot-steps').value);
    machines.forEach((m) => m.reset());
    stats.forEach((s) => s.hideTrue());
    timeline.replaceChildren();
    timeline.classList.toggle('dense', state.steps > 60);
    $('#bot-result').hidden = true;
    $('#bot-decision').textContent = 'Wähle eine Strategie und starte den Bot.';
    $('#bot-start').textContent = '▶ Bot starten';
    refreshStats();
  }

  function describe(choice, t) {
    const L = LETTERS[choice.arm];
    const s = state.s;
    const q = (i) => fmt(s.q[i], 2);
    if (choice.kind === 'init') return `Zug ${t}: Automat ${L} wird zum ersten Mal getestet.`;
    if (state.strategy === 'random') return `Zug ${t}: zufällig Automat ${L} – reine Exploration.`;
    if (state.strategy === 'ucb') {
      const i = choice.arm;
      const val = `${q(i)} + ${fmt(choice.bonus[i], 2)} = ${fmt(choice.scores[i], 2)}`;
      return choice.kind === 'exploit'
        ? `Zug ${t}: ${L} hat den höchsten UCB-Wert (${val}) und die höchste Schätzung → Exploitation.`
        : `Zug ${t}: ${L} hat den höchsten UCB-Wert (${val}), obwohl seine Schätzung nicht die beste ist → Exploration dank Unsicherheits-Bonus.`;
    }
    if (choice.kind === 'explore') return `Zug ${t}: Zufallszug (Wahrscheinlichkeit ε) → Exploration an Automat ${L}.`;
    return `Zug ${t}: ${L} hat die höchste Schätzung q̂ = ${q(choice.arm)} → Exploitation.`;
  }

  function addCell(arm, kind, r) {
    const c = document.createElement('span');
    c.className = `tl tl-${kind}${r ? ' tl-win' : ''}`;
    c.textContent = LETTERS[arm];
    c.title = `${LETTERS[arm]}: ${r ? 'Münze' : 'Niete'}`;
    timeline.appendChild(c);
  }

  async function step(animMs) {
    const s = state.s;
    const choice = STRATEGIES[state.strategy].choose(s, state.agentRng, params());
    const r = pull(game.probs[choice.arm], state.envRng);
    const t = s.t + 1;
    if (animMs !== null) {
      $('#bot-decision').textContent = describe(choice, t);
      await machines[choice.arm].play(r, { duration: animMs, lever: animMs > 0 });
    }
    update(s, choice.arm, r);
    state.coins += r;
    if (choice.kind !== 'exploit') state.explore++;
    addCell(choice.arm, choice.kind, r);
  }

  async function run() {
    const token = ++state.token;
    state.running = true;
    $('#bot-start').textContent = '❚❚ Pause';
    while (state.running && token === state.token && state.s.t < state.steps) {
      const iv = interval();
      const t0 = performance.now();
      const anim = iv >= 300 ? Math.min(420, iv * 0.8) : iv >= 120 ? iv * 0.7 : 0;
      await step(anim);
      if (token !== state.token) return;
      refreshStats();
      const rest = iv - (performance.now() - t0);
      if (rest > 0) await sleep(rest);
    }
    if (token !== state.token) return;
    state.running = false;
    $('#bot-start').textContent = '▶ Weiter';
    if (state.s.t >= state.steps) finish();
  }

  function finish() {
    state.running = false;
    state.finished = true;
    state.token++;
    $('#bot-start').textContent = '▶ Nochmal';
    refreshStats();
    const probs = game.probs;
    const pStar = Math.max(...probs);
    const best = probs.indexOf(pStar);
    const R = regret(probs, state.coins, state.steps);
    const ER = expectedRegret(probs, state.s.n);
    const name = STRATEGIES[state.strategy].name + (state.strategy === 'epsGreedy' ? ` (ε = ${fmt(params().epsilon, 2)})` : state.strategy === 'ucb' ? ` (c = ${fmt(params().c, 2)})` : '');
    let html = `<h3>Ergebnis: ${name}</h3><div class="result-grid">
      <div class="kpi"><span class="kpi-label">Münzen</span><span class="kpi-value">${fmt(state.coins)}</span></div>
      <div class="kpi"><span class="kpi-label">Erwartetes Optimum</span><span class="kpi-value">${fmtMax(state.steps * pStar, 1)}</span></div>
      <div class="kpi kpi-accent"><span class="kpi-label">Regret</span><span class="kpi-value">${fmtMax(R, 1)}</span></div>
      <div class="kpi"><span class="kpi-label">Erwarteter Regret</span><span class="kpi-value">${fmtMax(ER, 1)}</span></div></div>`;
    if (game.done) {
      machines.forEach((m, i) => m.reveal(probs[i], i === best));
      stats.forEach((s, i) => s.showTrue(probs[i]));
      html += `<p class="result-text">Der Bot hat den besten Automaten <b>${LETTERS[best]}</b> ${fmt(state.s.n[best])}-mal von ${state.steps} Zügen gewählt.`;
      if (state.steps === T) {
        html += ` Zum Vergleich du: <b>${fmt(game.coins)} Münzen</b>, Regret ${fmtMax(regret(probs, game.coins, T), 1)}, erwarteter Regret ${fmtMax(expectedRegret(probs, game.stats.n), 1)}.`;
      }
      html += ' Eine einzelne Runde ist aber Glückssache – mehr zeigt die Simulation unten.</p>';
    } else {
      html += '<p class="result-text">Die wahren Gewinnchancen werden aufgedeckt, sobald du oben deine eigene Runde beendet hast.</p>';
    }
    $('#bot-result').innerHTML = html;
    $('#bot-result').hidden = false;
  }

  $('#bot-start').addEventListener('click', () => {
    if (state.finished) reset();
    if (state.running) {
      state.running = false;
      state.token++;
      $('#bot-start').textContent = '▶ Weiter';
    } else {
      run();
    }
  });
  $('#bot-finish').addEventListener('click', async () => {
    if (state.finished) reset();
    state.token++;
    state.running = false;
    while (state.s.t < state.steps) await step(null);
    const last = timeline.lastElementChild;
    $('#bot-decision').textContent = last ? `Zug ${state.s.t}: fertig gespielt.` : '';
    finish();
  });
  $('#bot-reset').addEventListener('click', reset);
  $$('#bot-strategy input').forEach((inp) => inp.addEventListener('change', () => {
    state.strategy = inp.value;
    $('#bot-eps-wrap').hidden = inp.value !== 'epsGreedy';
    $('#bot-c-wrap').hidden = inp.value !== 'ucb';
    reset();
  }));
  $('#bot-steps').addEventListener('change', reset);
  const syncSliders = () => {
    $('#bot-eps-out').textContent = fmt(Number($('#bot-eps').value), 2);
    $('#bot-c-out').textContent = fmt(Number($('#bot-c').value), 2);
    $('#bot-speed-out').textContent = `${SPEEDS[Number($('#bot-speed').value) - 1]} Züge/s`;
    if (!state.running) refreshStats();
  };
  ['#bot-eps', '#bot-c', '#bot-speed'].forEach((id) => $(id).addEventListener('input', syncSliders));
  syncSliders();

  return {
    resetAll: reset,
    onPlayerFinished() {
      $('#bot-hint').innerHTML = 'Der Bot spielt <b>dieselben vier Automaten</b> wie du in deiner Runde. Wer holt mehr heraus?';
      if (state.finished) finish();
    },
  };
})();

// ---------------------------------------------------------------- Simulation
const SIM_SERIES = {
  random: { name: 'Zufällig', short: 'Zufällig', color: 1, dash: '2 5' },
  greedy: { name: 'Greedy', short: 'Greedy', color: 2, dash: '10 5' },
  epsGreedy: { name: 'ε-Greedy', short: 'ε-Greedy', color: 3, dash: '' },
  ucb: { name: 'UCB1', short: 'UCB1', color: 4, dash: '14 4 3 4' },
};
const EPS_SERIES = [
  { eps: 0, name: 'ε = 0 (Greedy)', short: 'ε = 0', color: 2, dash: '10 5' },
  { eps: 0.01, name: 'ε = 0,01', short: 'ε = 0,01', color: 5, dash: '3 4' },
  { eps: 0.1, name: 'ε = 0,1', short: 'ε = 0,1', color: 3, dash: '' },
  { eps: 0.3, name: 'ε = 0,3', short: 'ε = 0,3', color: 7, dash: '14 4 3 4' },
];

let simSeed = 12345;
let simResult = null;

function seriesColor(n) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--s${n}`).trim() || '#257de0';
}

function simConfig() {
  return {
    mode: $('#sim-mode input:checked').value,
    strats: $$('#sim-strats input:checked').map((i) => i.value),
    epsilon: Number($('#sim-eps').value),
    c: Number($('#sim-c').value),
    steps: Number($('#sim-steps').value),
    runs: Number($('#sim-runs').value),
    drift: $('#sim-drift').checked ? 0.01 : 0,
    alpha: $('#sim-alpha').checked ? 0.1 : null,
  };
}

function runSimulation() {
  const cfg = simConfig();
  const t0 = performance.now();
  const base = { runs: cfg.runs, steps: cfg.steps, k: K, seed: simSeed, drift: cfg.drift, alpha: cfg.alpha };
  let list;
  if (cfg.mode === 'eps') {
    list = EPS_SERIES.map((e) => ({ ...e, res: simulate({ ...base, strategy: 'epsGreedy', params: { epsilon: e.eps } }) }));
  } else {
    list = cfg.strats.map((key) => {
      const d = SIM_SERIES[key];
      const name = key === 'epsGreedy' ? `ε-Greedy (ε = ${fmt(cfg.epsilon, 2)})` : key === 'ucb' ? `UCB1 (c = ${fmt(cfg.c, 2)})` : d.name;
      return { ...d, name, res: simulate({ ...base, strategy: key, params: { epsilon: cfg.epsilon, c: cfg.c } }) };
    });
  }
  const ms = performance.now() - t0;
  simResult = { cfg, list };
  $('#sim-info').textContent = list.length
    ? `${fmt(cfg.runs)} Läufe × ${fmt(cfg.steps)} Züge × ${list.length} ${list.length === 1 ? 'Strategie' : 'Strategien'} in ${fmt(ms)} ms`.replace('Strategien', cfg.mode === 'eps' ? 'ε-Werte' : 'Strategien')
    : 'Bitte mindestens eine Strategie auswählen.';
  drawSim();
}

function metricData(entry, metric, steps) {
  if (metric === 'regret') return entry.res.regret;
  const w = Math.max(1, Math.round(steps / 40));
  return smooth(metric === 'reward' ? entry.res.reward : entry.res.best, w);
}

function drawSim() {
  if (!simResult) return;
  const { cfg, list } = simResult;
  const metric = $('#sim-metric input:checked').value;
  const series = list.map((e) => ({ name: e.name, short: e.short, color: seriesColor(e.color), dash: e.dash, values: metricData(e, metric, cfg.steps) }));
  const labels = {
    regret: 'Ø kumulierter Regret (Münzen)',
    reward: 'Ø Gewinn pro Zug',
    best: 'Anteil Züge am besten Automaten',
  };
  const box = $('#sim-chart');
  if (!series.length) {
    box.innerHTML = '<p class="chart-empty">Keine Strategie ausgewählt.</p>';
    $('#sim-legend').replaceChildren();
    $('#sim-table').replaceChildren();
    $('#sim-note').textContent = '';
    return;
  }
  renderLegend($('#sim-legend'), series);
  drawLineChart(box, series, {
    xLabel: 'Zug t',
    yLabel: labels[metric],
    percent: metric === 'best',
    digits: metric === 'regret' ? 1 : 3,
    ariaLabel: `Liniendiagramm: ${labels[metric]} für ${series.map((s) => s.name).join(', ')}`,
  });

  // Tabelle
  const cps = { 100: [10, 25, 50, 100], 1000: [10, 50, 100, 500, 1000], 5000: [10, 100, 500, 1000, 5000] }[cfg.steps];
  const cell = (v) => (metric === 'best' ? `${fmt(v * 100, 1)} %` : fmt(v, metric === 'regret' ? 1 : 3));
  $('#sim-table').innerHTML = `<thead><tr><th>${labels[metric]}</th>${cps.map((c) => `<th>t = ${fmt(c)}</th>`).join('')}</tr></thead>
    <tbody>${series.map((s) => `<tr><td><span class="dot" style="--c:${s.color}"></span>${s.name}</td>${cps.map((c) => `<td>${cell(s.values[c - 1])}</td>`).join('')}</tr>`).join('')}</tbody>`;

  // Kurzfazit
  const finals = list.map((e) => ({ name: e.name, v: e.res.regret[cfg.steps - 1] })).sort((a, b) => a.v - b.v);
  let note = `Nach ${fmt(cfg.steps)} Zügen hat ${finals[0].name} den kleinsten Ø Regret (${fmt(finals[0].v, 1)} Münzen)`;
  if (finals.length > 1) note += `, ${finals[finals.length - 1].name} den größten (${fmt(finals[finals.length - 1].v, 1)}).`;
  else note += '.';
  if (cfg.drift) note += ' Mit Drift ändern sich die Gewinnchancen in jedem Zug ein wenig; der Regret bezieht sich auf den jeweils aktuell besten Automaten.';
  $('#sim-note').textContent = note;
}

let simTimer = 0;
const scheduleSim = () => { clearTimeout(simTimer); simTimer = setTimeout(runSimulation, 120); };

$('#sim-run').addEventListener('click', () => { simSeed = (simSeed * 1103515245 + 12345) >>> 0; runSimulation(); });
$$('#sim-mode input').forEach((i) => i.addEventListener('change', () => {
  const eps = $('#sim-mode input:checked').value === 'eps';
  $('#sim-strats').hidden = eps;
  $('#sim-eps-wrap').hidden = eps;
  $('#sim-c-wrap').hidden = eps;
  scheduleSim();
}));
$$('#sim-strats input, #sim-steps, #sim-runs, #sim-drift, #sim-alpha').forEach((i) => i.addEventListener('change', scheduleSim));
['#sim-eps', '#sim-c'].forEach((id) => $(id).addEventListener('input', () => {
  $('#sim-eps-out').textContent = fmt(Number($('#sim-eps').value), 2);
  $('#sim-c-out').textContent = fmt(Number($('#sim-c').value), 2);
  scheduleSim();
}));
$$('#sim-metric input').forEach((i) => i.addEventListener('change', drawSim));

let resizeTimer = 0;
let lastWidth = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const w = $('#sim-chart').clientWidth;
    if (w !== lastWidth) { lastWidth = w; drawSim(); }
  }, 150);
});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawSim);

// ---------------------------------------------------------------- Navigation: aktiven Abschnitt markieren
const navLinks = $$('.nav a');
const sections = navLinks.map((a) => $(a.getAttribute('href')));
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
      const active = $('.nav a.active');
      const nav = $('.nav');
      if (active && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: active.offsetLeft - nav.clientWidth / 2 + active.offsetWidth / 2, behavior: 'smooth' });
    }
  }
}, { rootMargin: '-45% 0px -50% 0px' });
sections.forEach((s) => s && io.observe(s));

// ---------------------------------------------------------------- Start
renderTex();
newRound();
runSimulation();
lastWidth = $('#sim-chart').clientWidth;
