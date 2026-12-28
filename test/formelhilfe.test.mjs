// Tests der Formelhilfe:  node test/formelhilfe.test.mjs
// Prüft, dass jede Formel der Seite erklärbare Symbole hat und kein Symbol ohne Glossareintrag bleibt.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyzeTex, GLOSSAR } from '../src/formelhilfe.js';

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

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

// Statische Formeln aus index.html
const html = read('../index.html');
const staticTex = [...html.matchAll(/data-tex="([^"]*)"/g)].map((m) => decode(m[1]));

// Formeln, die main.js als data-tex in HTML-Strings einsetzt (JS-Escapes auflösen)
const mainJs = read('../src/main.js');
const jsDataTex = [...mainJs.matchAll(/data-tex="([^"$]*)"/g)].map((m) => m[1].replace(/\\\\/g, '\\'));

// Typische dynamische Formeln aus dem Rechenbeispiel (wie in renderExample erzeugt)
const dynamicTex = [];
for (const L of ['A', 'B', 'C', 'D']) {
  dynamicTex.push(
    `\\hat q_{${L}} = \\frac{g_{${L}}}{n_{${L}}} = \\frac{13}{20} \\approx 0{,}65`,
    `\\hat q_{${L}} \\leftarrow 0{,}650 + \\frac{1}{21}\\,(1 - 0{,}650) \\approx 0{,}667 = \\frac{14}{21}`,
  );
}
dynamicTex.push(
  'R_{50} = 50 \\cdot 0{,}65 - 27 = 5{,}5',
  'R_{50} = 50 \\cdot 0{,}7 - 38 = -3',
  '\\mathbb{E}[R] = \\sum_a n_a\\,\\Delta_a = 6 \\cdot 0{,}25 + 20 \\cdot 0{,}1 + 4 \\cdot 0{,}35 = 4{,}9',
  '\\mathbb{E}[R] = \\sum_a n_a\\,\\Delta_a = 0 = 0',
);

test('index.html enthält Formeln', () => {
  assert.ok(staticTex.length >= 20, `nur ${staticTex.length} Formeln gefunden`);
  assert.ok(jsDataTex.length >= 1, 'keine data-tex-Formel in main.js gefunden');
});

for (const [label, list] of [['statisch', staticTex], ['main.js', jsDataTex], ['dynamisch', dynamicTex]]) {
  test(`jede Formel (${label}) hat erkannte Symbole und keine unbekannten`, () => {
    for (const src of list) {
      const { symbols, unknown } = analyzeTex(src);
      assert.ok(symbols.length >= 1, `keine Symbole erkannt in: ${src}`);
      assert.deepEqual(unknown, [], `ohne Glossareintrag in „${src}“: ${unknown.join(', ')}`);
      for (const s of symbols) {
        assert.ok(s.desc && s.desc.length > 5, `leere Erklärung für ${s.tex}`);
        assert.ok(GLOSSAR[s.key], `Schlüssel ${s.key} fehlt im Glossar`);
      }
    }
  });
}

test('Indizes und Automatennamen werden passend erklärt', () => {
  const pick = (src) => Object.fromEntries(analyzeTex(src).symbols.map((s) => [s.tex.replace(/\s+/g, ''), s]));
  const a = pick('\\hat q_{B} = \\frac{g_{B}}{n_{B}}');
  assert.match(a['\\hatq_{B}'].desc, /Automat B/);
  assert.match(a['g_{B}'].desc, /Automat B/);
  assert.match(a['n_{B}'].desc, /Automat B/);
  const b = pick('\\hat q_a = \\frac{g_a}{n_a}');
  assert.match(b['\\hatq_a'].desc, /Automat <i>a<\/i>/);
  const c = pick('R_T = T \\cdot p^* - \\sum_{t=1}^{T} r_t');
  assert.ok(c['R_T'] && c['T'] && c['p^*'] && c['\\sum_{t=1}^{T}'] && c['r_t'] && c['t']);
  assert.match(pick('R_{50} = 1')['R_{50}'].desc, /50 Zügen/);
  const d = pick('a_t = \\arg\\max_a \\Big(\\hat q_a + c\\sqrt{\\tfrac{\\ln t}{n_a}}\\Big)');
  assert.ok(d['a_t'] && d['\\arg\\max_a'] && d['c'] && d['\\ln'] && d['n_a'] && d['t'] && d['a']);
  assert.equal(d['\\arg\\max_a'].key, 'argmax');
  assert.ok(Object.values(d).some((s) => s.key === 'sqrt'));
});

test('Symbole werden pro Formel nur einmal gelistet', () => {
  const { symbols } = analyzeTex('\\hat q_n = \\hat q_{n-1} + \\frac{1}{n}\\big(r_n - \\hat q_{n-1}\\big)');
  const ids = symbols.map((s) => s.tex.replace(/\s+/g, ''));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('\\hatq_{n-1}') && ids.includes('\\hatq_n') && ids.includes('r_n'));
});

test('unbekannte Symbole werden gemeldet', () => {
  assert.deepEqual(analyzeTex('x + \\beta').unknown, ['x', '\\beta']);
  assert.deepEqual(analyzeTex('p_{Z}').unknown, ['p_{Z}']);
});

console.log(process.exitCode ? "Tests fehlgeschlagen." : `Alle ${passed} Tests bestanden.`);
