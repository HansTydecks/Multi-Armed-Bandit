// Reine Logik für das Multi-Armed-Bandit-Problem (ohne DOM).
// Wird von der Website und von test/bandit.test.mjs verwendet.

/** Kleiner, schneller Pseudozufallsgenerator mit Startwert (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Zufälliger Startwert (für neue Spielrunden). */
export function randomSeed() {
  return (Math.random() * 2 ** 32) >>> 0;
}

/**
 * Würfelt k Gewinnchancen aus [min, max] in 5-%-Schritten.
 * Bedingungen: alle verschieden, der beste Automat ist mindestens `minGap`
 * und höchstens `maxGap` besser als der zweitbeste (nicht trivial, aber fair).
 */
export function makeProbs(k, rng, { min = 0.2, max = 0.8, step = 0.05, minGap = 0.1, maxGap = 0.25 } = {}) {
  const levels = Math.round((max - min) / step) + 1;
  for (let attempt = 0; attempt < 1000; attempt++) {
    const p = [];
    while (p.length < k) {
      const v = Math.round((min + Math.floor(rng() * levels) * step) * 100) / 100;
      if (!p.includes(v)) p.push(v);
    }
    const s = [...p].sort((x, y) => y - x);
    const gap = Math.round((s[0] - s[1]) * 100) / 100;
    if (gap >= minGap - 1e-9 && gap <= maxGap + 1e-9) return p;
  }
  return [0.3, 0.45, 0.6, 0.75].slice(0, k);
}

/** Bernoulli-Belohnung: 1 (Münze) mit Wahrscheinlichkeit p, sonst 0 (Niete). */
export function pull(p, rng) {
  return rng() < p ? 1 : 0;
}

export function argmax(values, rng) {
  let best = -Infinity;
  let count = 0;
  let choice = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v > best + 1e-12) {
      best = v;
      choice = i;
      count = 1;
    } else if (Math.abs(v - best) <= 1e-12) {
      // zufälliger Tie-Break (Reservoir-Sampling)
      count++;
      if (rng() * count < 1) choice = i;
    }
  }
  return choice;
}

/** Statistik pro Automat: n (gezogen), g (Gewinne), q (Schätzwert). */
export function createStats(k) {
  return { k, t: 0, n: new Float64Array(k), g: new Float64Array(k), q: new Float64Array(k) };
}

/**
 * Inkrementelles Update: q ← q + α·(r − q) mit α = 1/n (Mittelwert)
 * oder einer konstanten Schrittweite α (für sich ändernde Gewinnchancen).
 */
export function update(stats, arm, reward, alpha = null) {
  stats.t++;
  stats.n[arm]++;
  stats.g[arm] += reward;
  const a = alpha ?? 1 / stats.n[arm];
  stats.q[arm] += a * (reward - stats.q[arm]);
}

function firstUntried(stats, rng) {
  const untried = [];
  for (let i = 0; i < stats.k; i++) if (stats.n[i] === 0) untried.push(i);
  if (!untried.length) return -1;
  return untried[Math.floor(rng() * untried.length)];
}

/**
 * Strategien. Jede liefert { arm, kind, ... }:
 * kind = 'explore' | 'exploit' | 'init' (jeden Automaten einmal testen)
 */
export const STRATEGIES = {
  random: {
    name: 'Zufällig',
    choose(stats, rng) {
      return { arm: Math.floor(rng() * stats.k), kind: 'explore' };
    },
  },
  greedy: {
    name: 'Greedy',
    choose(stats, rng) {
      const u = firstUntried(stats, rng);
      if (u >= 0) return { arm: u, kind: 'init' };
      return { arm: argmax(stats.q, rng), kind: 'exploit' };
    },
  },
  epsGreedy: {
    name: 'ε-Greedy',
    choose(stats, rng, { epsilon = 0.1 } = {}) {
      const u = firstUntried(stats, rng);
      if (u >= 0) return { arm: u, kind: 'init' };
      if (rng() < epsilon) return { arm: Math.floor(rng() * stats.k), kind: 'explore' };
      return { arm: argmax(stats.q, rng), kind: 'exploit' };
    },
  },
  ucb: {
    name: 'UCB1',
    choose(stats, rng, { c = 1 } = {}) {
      const u = firstUntried(stats, rng);
      if (u >= 0) return { arm: u, kind: 'init' };
      const t = stats.t + 1;
      const lnT = Math.log(t);
      const scores = new Float64Array(stats.k);
      const bonus = new Float64Array(stats.k);
      for (let i = 0; i < stats.k; i++) {
        bonus[i] = c * Math.sqrt(lnT / stats.n[i]);
        scores[i] = stats.q[i] + bonus[i];
      }
      const arm = argmax(scores, rng);
      const greedyArm = argmax(stats.q, () => 0);
      const kind = stats.q[arm] >= stats.q[greedyArm] - 1e-12 ? 'exploit' : 'explore';
      return { arm, kind, scores, bonus };
    },
  },
};

/** UCB-Bonus für Anzeige-Zwecke. */
export function ucbBonus(n, t, c) {
  if (n === 0) return Infinity;
  return c * Math.sqrt(Math.log(Math.max(t, 1)) / n);
}

/** Regret einer gespielten Runde: T·p* − Σ r_t. */
export function regret(probs, totalReward, T) {
  return T * Math.max(...probs) - totalReward;
}

/** Erwarteter Regret der gewählten Züge: Σ n_a · (p* − p_a). */
export function expectedRegret(probs, counts) {
  const pStar = Math.max(...probs);
  let r = 0;
  for (let i = 0; i < probs.length; i++) r += counts[i] * (pStar - probs[i]);
  return r;
}

/**
 * Monte-Carlo-Simulation.
 * Jeder Lauf bekommt neue, zufällige Gewinnchancen (makeProbs). Alle Strategien
 * sehen dieselben Automaten und dieselben Zufallszahlen für die Automaten
 * (gleicher Startwert pro Lauf) – so ist der Vergleich fair.
 *
 * Rückgabe pro Zeitschritt t (0 … T−1), gemittelt über alle Läufe:
 *   regret[t]  kumulierter Regret Σ_{s≤t} (p*_s − r_s)
 *   reward[t]  Ø Belohnung im Zug t
 *   best[t]    Anteil der Läufe, die im Zug t den (aktuell) besten Automaten gewählt haben
 */
export function simulate({
  strategy,
  params = {},
  runs = 200,
  steps = 1000,
  k = 4,
  seed = 12345,
  drift = 0,
  alpha = null,
}) {
  const strat = typeof strategy === 'string' ? STRATEGIES[strategy] : strategy;
  const regretAcc = new Float64Array(steps);
  const rewardAcc = new Float64Array(steps);
  const bestAcc = new Float64Array(steps);
  for (let run = 0; run < runs; run++) {
    const envRng = mulberry32((seed + run * 7919) >>> 0);
    const agentRng = mulberry32((seed * 31 + run * 104729 + 17) >>> 0);
    const probs = makeProbs(k, envRng);
    const stats = createStats(k);
    let cum = 0;
    for (let t = 0; t < steps; t++) {
      let pStar = probs[0];
      let bestArm = 0;
      for (let i = 1; i < k; i++) if (probs[i] > pStar) { pStar = probs[i]; bestArm = i; }
      const { arm } = strat.choose(stats, agentRng, params);
      const r = envRng() < probs[arm] ? 1 : 0;
      update(stats, arm, r, alpha);
      cum += pStar - r;
      regretAcc[t] += cum;
      rewardAcc[t] += r;
      if (arm === bestArm) bestAcc[t] += 1;
      if (drift > 0) {
        for (let i = 0; i < k; i++) {
          // Zufallsbewegung (Gauß-Näherung über Summe von Gleichverteilungen)
          const z = envRng() + envRng() + envRng() - 1.5;
          probs[i] = Math.min(0.95, Math.max(0.05, probs[i] + drift * 2 * z));
        }
      }
    }
  }
  for (let t = 0; t < steps; t++) {
    regretAcc[t] /= runs;
    rewardAcc[t] /= runs;
    bestAcc[t] /= runs;
  }
  return { regret: regretAcc, reward: rewardAcc, best: bestAcc, runs, steps };
}

/** Gleitender Mittelwert (für glattere Kurven „Ø Gewinn pro Zug“). */
export function smooth(arr, window) {
  if (window <= 1) return Float64Array.from(arr);
  const out = new Float64Array(arr.length);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i];
    if (i >= window) sum -= arr[i - window];
    out[i] = sum / Math.min(i + 1, window);
  }
  return out;
}
