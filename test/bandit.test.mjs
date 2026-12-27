// Tests ohne Abhängigkeiten:  node test/bandit.test.mjs
import assert from 'node:assert/strict';
import {
  mulberry32, makeProbs, createStats, update, simulate, regret, expectedRegret, STRATEGIES,
} from '../src/bandit.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('✓', name);
  } catch (err) {
    console.error('✗', name);
    console.error(err);
    process.exitCode = 1;
  }
}

test('PRNG ist reproduzierbar und liegt in [0, 1)', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 1000; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});

test('inkrementeller Mittelwert entspricht g/n', () => {
  const rng = mulberry32(7);
  const stats = createStats(4);
  for (let i = 0; i < 5000; i++) {
    const arm = Math.floor(rng() * 4);
    update(stats, arm, rng() < 0.3 + 0.1 * arm ? 1 : 0);
  }
  for (let a = 0; a < 4; a++) {
    assert.ok(stats.n[a] > 0);
    assert.ok(Math.abs(stats.q[a] - stats.g[a] / stats.n[a]) < 1e-9, `Automat ${a}`);
  }
});

test('makeProbs: verschieden, im Bereich, Abstand Bester–Zweitbester ≥ 0,1', () => {
  const rng = mulberry32(99);
  for (let i = 0; i < 500; i++) {
    const p = makeProbs(4, rng);
    assert.equal(new Set(p).size, 4);
    for (const v of p) assert.ok(v >= 0.2 - 1e-9 && v <= 0.8 + 1e-9);
    const s = [...p].sort((x, y) => y - x);
    assert.ok(s[0] - s[1] >= 0.1 - 1e-9);
  }
});

test('Regret-Formeln', () => {
  assert.ok(Math.abs(regret([0.35, 0.6, 0.45, 0.7], 28, 50) - 7) < 1e-9);
  assert.ok(Math.abs(expectedRegret([0.35, 0.6, 0.45, 0.7], [8, 24, 6, 12]) - 6.7) < 1e-9);
});

test('Greedy probiert zuerst jeden Automaten einmal', () => {
  const rng = mulberry32(3);
  const stats = createStats(4);
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    const { arm, kind } = STRATEGIES.greedy.choose(stats, rng);
    assert.equal(kind, 'init');
    seen.add(arm);
    update(stats, arm, 0);
  }
  assert.equal(seen.size, 4);
});

const RUNS = 500;
const STEPS = 1000;
const t0 = performance.now();
const res = {
  random: simulate({ strategy: 'random', runs: RUNS, steps: STEPS }),
  greedy: simulate({ strategy: 'greedy', runs: RUNS, steps: STEPS }),
  eps: simulate({ strategy: 'epsGreedy', params: { epsilon: 0.1 }, runs: RUNS, steps: STEPS }),
  ucb: simulate({ strategy: 'ucb', params: { c: 1 }, runs: RUNS, steps: STEPS }),
};
const final = Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.regret[STEPS - 1]]));
console.log(`  Simulation ${RUNS} × ${STEPS} × 4 Strategien in ${(performance.now() - t0).toFixed(0)} ms`);
console.log('  Ø Regret nach 1000 Zügen:', Object.entries(final).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));

test('ε-Greedy(0,1) und UCB haben weniger Regret als Greedy und Zufall', () => {
  for (const s of ['eps', 'ucb']) {
    assert.ok(final[s] < final.greedy, `${s} < greedy`);
    assert.ok(final[s] < final.random, `${s} < random`);
  }
});

test('Zufall: Regret ≈ T·(p* − mittleres p)', () => {
  // Erwartungswert über dieselben zufälligen Automaten wie in simulate() berechnen
  let expected = 0;
  for (let run = 0; run < RUNS; run++) {
    const envRng = mulberry32((12345 + run * 7919) >>> 0);
    const p = makeProbs(4, envRng);
    const mean = p.reduce((a, b) => a + b, 0) / p.length;
    expected += STEPS * (Math.max(...p) - mean);
  }
  expected /= RUNS;
  const rel = Math.abs(final.random - expected) / expected;
  console.log(`  Zufall: simuliert ${final.random.toFixed(1)}, erwartet ${expected.toFixed(1)} (Abweichung ${(rel * 100).toFixed(1)} %)`);
  assert.ok(rel < 0.05);
});

console.log(process.exitCode ? 'Tests fehlgeschlagen.' : `Alle ${passed} Tests bestanden.`);
