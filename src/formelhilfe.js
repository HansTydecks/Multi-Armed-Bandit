// Formelhilfe: erklärt beim Überfahren, Fokussieren oder Antippen einer Formel,
// was die einzelnen mathematischen Zeichen bedeuten.
//
// Der erste Teil (Glossar + Symbolerkennung) ist reine Logik ohne DOM und wird
// auch von test/formelhilfe.test.mjs genutzt. Der zweite Teil (initFormelhilfe)
// baut die Erklär-Karte im Browser.

// ---------------------------------------------------------------- Glossar
// Jeder Eintrag liefert zu Index (sub) und Exponent (sup) eine Erklärung –
// oder null, wenn diese Variante nicht bekannt ist (dann meldet der Test sie).
const AUTOMAT = /^[A-D]$/;
const NUM = /^\d+$/;

const ofArm = (s) => (s === 'a' ? 'Automat <i>a</i>' : AUTOMAT.test(s) ? `Automat ${s}` : null);

export const GLOSSAR = {
  qhat: (sub, sup) => {
    if (sup) return null;
    if (sub == null) return 'Schätzwert: die aus den bisherigen Zügen geschätzte Gewinnchance (Anteil der Gewinne an allen Zügen).';
    if (sub === 'n') return 'Neue Schätzung, nachdem <i>n</i> Belohnungen eingeflossen sind.';
    if (sub === 'n-1') return 'Alte Schätzung: Mittelwert der ersten <i>n</i> − 1 Belohnungen.';
    const arm = ofArm(sub);
    return arm ? `Schätzwert für ${arm}: Anteil der Gewinne an allen bisherigen Zügen an diesem Automaten. Er nähert sich mit der Zeit der wahren Chance.` : null;
  },
  p: (sub, sup) => {
    if (sup === '*' && sub == null) return 'Gewinnchance des besten Automaten – die größte aller Gewinnchancen.';
    if (sup) return null;
    const arm = ofArm(sub);
    return arm ? `Wahre, geheime Gewinnchance von ${arm}: die Wahrscheinlichkeit, bei einem Zug eine Münze zu bekommen.` : null;
  },
  g: (sub, sup) => {
    const arm = !sup && ofArm(sub);
    return arm ? `Anzahl der Gewinne (Münzen) an ${arm} bisher.` : null;
  },
  n: (sub, sup) => {
    if (sup) return null;
    if (sub == null) return 'Anzahl der Belohnungen, die schon in die Schätzung eingeflossen sind – also wie oft dieser Automat gezogen wurde.';
    const arm = ofArm(sub);
    return arm ? `Anzahl der Züge an ${arm} bisher.` : null;
  },
  r: (sub, sup) => {
    if (sup) return null;
    if (sub == null) return 'Belohnung eines Zugs: 1 für eine Münze, 0 für eine Niete.';
    if (sub === 't') return 'Belohnung im Zug <i>t</i>: 1 (Münze) oder 0 (Niete).';
    if (sub === 'n') return 'Die <i>n</i>-te, also neueste Belohnung (1 oder 0).';
    if (sub === 'i') return 'Die <i>i</i>-te Belohnung (1 oder 0).';
    return null;
  },
  R: (sub, sup) => {
    if (sup) return null;
    if (sub == null) return 'Regret (engl. „Bedauern“): Verlust an Münzen gegenüber jemandem, der den besten Automaten von Anfang an kennt.';
    if (sub === 'T') return 'Regret nach <i>T</i> Zügen: so viele Münzen hätte man im Mittel mit dem besten Automaten mehr bekommen, als man tatsächlich gewonnen hat.';
    if (NUM.test(sub)) return `Regret nach ${sub} Zügen: so viele Münzen hätte man im Mittel mit dem besten Automaten mehr bekommen, als man tatsächlich gewonnen hat.`;
    return null;
  },
  a: (sub, sup) => {
    if (sub == null && sup == null) return 'Ein Automat – <i>a</i> steht stellvertretend für A, B, C oder D.';
    if (sup === '*' && sub == null) return 'Der beste Automat: der mit der größten Gewinnchance <i>p</i>*.';
    if (sub === 't' && !sup) return 'Der Automat, den die Strategie im Zug <i>t</i> wählt.';
    return null;
  },
  t: (sub, sup) => (sub || sup ? null : 'Nummer eines Zugs: 1, 2, 3, … – in der UCB1-Formel die Nummer des aktuellen Zugs (alle Automaten zusammen gezählt).'),
  T: (sub, sup) => (sub || sup ? null : 'Anzahl aller Züge einer Runde (im Spiel oben ist <i>T</i> = 50).'),
  i: (sub, sup) => (sub || sup ? null : 'Zählvariable der Summe: nimmt nacheinander die Werte 1, 2, …, <i>n</i> an.'),
  c: (sub, sup) => (sub || sup ? null : 'Erkundungs-Regler von UCB1: Je größer <i>c</i>, desto stärker zählt der Bonus für selten gezogene Automaten.'),
  Delta: (sub, sup) => {
    const arm = !sup && ofArm(sub);
    const ix = sub === 'a' ? '<i>a</i>' : sub;
    return arm ? `Lücke von ${arm}: um so viel ist seine Gewinnchance kleiner als die des besten Automaten (Δ<sub>${ix}</sub> = <i>p</i>* − <i>p</i><sub>${ix}</sub>). Beim besten Automaten ist sie 0.` : null;
  },
  sigma: (sub, sup) => {
    if (sup) return null;
    if (sub == null) return 'Typische Abweichung (Standardabweichung) der Schätzung von der wahren Gewinnchance.';
    const arm = ofArm(sub);
    return arm ? `Typische Abweichung des Schätzwerts von ${arm} von der wahren Gewinnchance (Standardabweichung der Schätzung). Je kleiner, desto verlässlicher die Schätzung.` : null;
  },
  varepsilon: (sub, sup) => (sub || sup ? null : 'Epsilon: Wahrscheinlichkeit für einen Zufallszug bei ε-Greedy (z. B. ε = 0,1: im Mittel jeder zehnte Zug).'),
  alpha: (sub, sup) => (sub || sup ? null : 'Alpha: feste Schrittweite (z. B. α = 0,1). Neue Belohnungen zählen immer gleich stark, alte werden nach und nach „vergessen“.'),
  E: (sub, sup) => (sub || sup ? null : 'Erwartungswert: der Wert, der sich im Mittel über sehr viele Wiederholungen ergibt.'),
  mid: () => '„unter der Bedingung“: 𝔼[<i>r</i> ∣ <i>a</i>] ist die mittlere Belohnung, wenn man Automat <i>a</i> zieht.',
  sum: (sub, sup) => {
    if (sub == null && sup == null) return 'Summenzeichen: alle folgenden Werte zusammenzählen (z. B. alle Belohnungen einer Runde).';
    if (sub === 'a' && sup == null) return 'Summe über alle Automaten <i>a</i>: den Ausdruck für A, B, C und D ausrechnen und addieren.';
    if (sub === 't=1' && sup === 'T') return 'Summe über alle Züge: für <i>t</i> = 1, 2, …, <i>T</i> addieren – also alle Belohnungen der Runde zusammenzählen.';
    if (sub === 'i=1' && sup === 'n') return 'Summe für <i>i</i> = 1, 2, …, <i>n</i>: die ersten <i>n</i> Belohnungen zusammenzählen.';
    return null;
  },
  max: (sub, sup) => (sub === 'a' && !sup ? 'Maximum über alle Automaten <i>a</i>: der größte dieser Werte.' : null),
  argmax: (sub, sup) => (sub === 'a' && !sup ? 'arg max: nicht der größte Wert selbst, sondern der Automat <i>a</i>, bei dem der Ausdruck am größten ist.' : null),
  ln: () => 'Natürlicher Logarithmus: wächst mit <i>t</i>, aber immer langsamer.',
  sqrt: () => 'Quadratwurzel.',
  step: () => '1/<i>n</i>: durch die Anzahl <i>n</i> teilen. Beim Mittelwert ergibt das den Durchschnitt, in der Update-Regel ist es die Schrittweite: Je mehr Belohnungen schon in der Schätzung stecken, desto weniger verschiebt eine neue sie.',
  leftarrow: () => '„wird ersetzt durch“: Der Wert links wird mit dem Ergebnis rechts überschrieben – wie eine Zuweisung im Programm.',
  approx: () => 'ungefähr gleich (gerundeter Wert).',
  geq: () => 'größer oder gleich.',
  sim: () => '„wird zufällig gewählt“ – gleichverteilt heißt: Jeder der vier Automaten kommt mit derselben Wahrscheinlichkeit 1/4 dran.',
  W: () => 'W. = Wahrscheinlichkeit.',
};

// Feste TeX-Darstellung in der Karte (sonst wird der Ausschnitt aus der Formel verwendet)
const SHOW = {
  sqrt: '\\sqrt{\\phantom{x}}',
  step: '\\tfrac{1}{n}',
  W: '\\text{W.}',
  mid: '\\mid',
};

// Zeichen bzw. Befehle, die keine Erklärung brauchen (Zahlen, Rechenzeichen, Abstände, Layout)
const IGNORE_CHARS = new Set('0123456789=+-()[],./*&|\'!:;'.split(''));
const IGNORE_CMDS = new Set([
  ',', ';', '!', ':', ' ', '\\', 'quad', 'qquad', 'cdot', 'big', 'Big', 'bigg', 'Bigg', 'left', 'right',
  'displaystyle', 'textstyle', 'limits', 'begin', 'end', 'phantom', 'cdots', 'ldots', 'dots',
]);
const GREEK = new Set(['Delta', 'sigma', 'varepsilon', 'alpha']);
const SINGLE = { ln: 'ln', leftarrow: 'leftarrow', gets: 'leftarrow', approx: 'approx', geq: 'geq', ge: 'geq', mid: 'mid', sim: 'sim' };
const ARG_CMDS = { hat: 1, sqrt: 1, frac: 2, tfrac: 2, dfrac: 2 };
const RAW_ARG_CMDS = new Set(['text', 'mathrm', 'mathbb', 'textbf', 'operatorname', 'begin', 'end']);

// ---------------------------------------------------------------- TeX zerlegen
function tokenize(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    const start = i;
    if (ch === '\\') {
      const m = /^\\([a-zA-Z]+|[\s\S])/.exec(src.slice(i));
      i += m[0].length;
      const name = m[1];
      if (RAW_ARG_CMDS.has(name)) {
        let j = i;
        while (src[j] === ' ') j++;
        if (src[j] === '{') {
          let depth = 1;
          let k = j + 1;
          while (k < src.length && depth) {
            if (src[k] === '{') depth++;
            else if (src[k] === '}') depth--;
            k++;
          }
          toks.push({ t: 'cmd', v: name, arg: src.slice(j + 1, k - 1), start, end: k });
          i = k;
          continue;
        }
      }
      toks.push({ t: 'cmd', v: name, start, end: i });
      continue;
    }
    i++;
    if (/\s/.test(ch)) continue;
    const t = ch === '{' ? 'open' : ch === '}' ? 'close' : ch === '_' ? 'sub' : ch === '^' ? 'sup' : 'char';
    toks.push({ t, v: ch, start, end: i });
  }
  return toks;
}

function parse(src) {
  const toks = tokenize(src);
  let pos = 0;

  function primary() {
    const tok = toks[pos++];
    if (!tok) return null;
    if (tok.t === 'open') {
      const ch = list(true);
      const close = toks[pos - 1];
      return { k: 'group', ch, start: tok.start, end: close ? close.end : src.length };
    }
    if (tok.t === 'cmd') {
      const node = { k: 'cmd', v: tok.v, arg: tok.arg, start: tok.start, end: tok.end, args: [] };
      const n = ARG_CMDS[tok.v] || 0;
      if (tok.v === 'sqrt' && toks[pos] && toks[pos].v === '[') {
        while (toks[pos] && toks[pos].v !== ']') pos++;
        pos++;
      }
      for (let a = 0; a < n && pos < toks.length; a++) {
        const arg = primary();
        if (!arg) break;
        node.args.push(arg);
        node.end = arg.end;
      }
      return node;
    }
    return { k: tok.t === 'char' ? 'char' : tok.t, v: tok.v, start: tok.start, end: tok.end };
  }

  function atom() {
    const node = primary();
    if (!node) return null;
    while (toks[pos] && (toks[pos].t === 'sub' || toks[pos].t === 'sup')) {
      const which = toks[pos++].t;
      const script = primary();
      if (!script) break;
      node[which] = script;
      node.end = script.end;
    }
    return node;
  }

  function list(untilClose) {
    const out = [];
    while (pos < toks.length) {
      if (toks[pos].t === 'close') {
        pos++;
        if (untilClose) return out;
        continue;
      }
      const n = atom();
      if (n) out.push(n);
    }
    return out;
  }

  return list(false);
}

function flat(node) {
  if (!node) return null;
  if (node.k === 'group') return node.ch.map(flat).join('');
  if (node.k === 'cmd') return node.v.length > 1 ? node.v : '';
  return node.v;
}
const scriptText = (node) => (node ? flat(node).replace(/\s+/g, '') : null);
const isLetter = (v) => /^[a-zA-Z]$/.test(v);

/**
 * Findet die Symbole einer TeX-Formel.
 * @returns {{ symbols: {key:string, tex:string, desc:string}[], unknown: string[] }}
 */
export function analyzeTex(src) {
  const symbols = [];
  const unknown = [];
  const seen = new Set();

  const add = (key, sub, sup, tex) => {
    const fn = GLOSSAR[key];
    const desc = fn ? fn(sub, sup) : null;
    const label = tex.replace(/\s+/g, ' ').trim();
    if (!desc) {
      unknown.push(label);
      return;
    }
    const id = label.replace(/\s+/g, '');
    if (seen.has(id)) return;
    seen.add(id);
    symbols.push({ key, tex: SHOW[key] || label, desc });
  };
  const slice = (n, from = n.start) => src.slice(from, n.end);

  function walk(nodes) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const sub = scriptText(n.sub);
      const sup = scriptText(n.sup);
      if (n.k === 'group') {
        walk(n.ch);
      } else if (n.k === 'char') {
        if (isLetter(n.v)) add(n.v, sub, sup, slice(n));
        else if (!IGNORE_CHARS.has(n.v)) unknown.push(n.v);
        else if (n.sub || n.sup) walk([n.sub, n.sup].filter(Boolean));
      } else if (n.k === 'cmd') {
        const v = n.v;
        if (v === 'hat') {
          const base = n.args[0] && flat(n.args[0]);
          if (base === 'q') add('qhat', sub, sup, slice(n));
          else unknown.push(slice(n));
        } else if (v === 'mathbb') {
          if (n.arg === 'E') add('E', sub, sup, slice(n));
          else unknown.push(slice(n));
        } else if (GREEK.has(v) || v === 'epsilon') {
          add(v === 'epsilon' ? 'varepsilon' : v, sub, sup, slice(n));
        } else if (v === 'sum' || v === 'max') {
          add(v, sub, sup, slice(n));
          walk([n.sub, n.sup].filter(Boolean));
        } else if (v === 'arg' && nodes[i + 1] && nodes[i + 1].k === 'cmd' && nodes[i + 1].v === 'max') {
          const m = nodes[++i];
          add('argmax', scriptText(m.sub), scriptText(m.sup), slice(m, n.start));
          walk([m.sub, m.sup].filter(Boolean));
        } else if (v === 'frac' || v === 'tfrac' || v === 'dfrac') {
          const [num, den] = n.args.map(flat);
          if (num === '1' && den === 'n') add('step', null, null, slice(n));
          else walk(n.args);
        } else if (v === 'sqrt') {
          add('sqrt', null, null, slice(n));
          walk(n.args);
        } else if (SINGLE[v]) {
          add(SINGLE[v], sub, sup, slice(n));
        } else if (v === 'text' || v === 'mathrm' || v === 'textbf') {
          if (/\bW\./.test(n.arg || '')) add('W', null, null, '\\text{W.}');
        } else if (!IGNORE_CMDS.has(v)) {
          unknown.push(`\\${v}`);
        }
      }
    }
  }

  walk(parse(src));
  return { symbols, unknown };
}

// ---------------------------------------------------------------- Browser-Teil
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Formel als HTML, die die Formelhilfe kennt (für dynamisch erzeugte Formeln). */
export function texHtml(katex, src, display = false) {
  const html = katex.renderToString(src, { displayMode: display, throwOnError: false, output: 'htmlAndMathml' });
  return `<span class="tex${display ? ' tex-block' : ''}" data-tex="${esc(src)}" data-done="1" tabindex="0">${html}</span>`;
}

export function initFormelhilfe(katex) {
  const SEL = '.tex[data-tex]';
  const card = document.createElement('div');
  card.id = 'formelhilfe';
  card.className = 'fh-card';
  card.setAttribute('role', 'tooltip');
  card.tabIndex = -1; // Antippen der Karte schließt sie nicht
  card.hidden = true;
  document.body.appendChild(card);

  const cache = new Map();
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  let current = null;
  let pinned = false;
  let hideTimer = 0;
  let showTimer = 0;
  let rafId = 0;

  function enhance(root = document) {
    for (const el of root.querySelectorAll(SEL)) {
      if (el.dataset.fh) continue;
      el.dataset.fh = '1';
      if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
    }
  }

  function content(src) {
    if (cache.has(src)) return cache.get(src);
    const { symbols } = analyzeTex(src);
    const rows = symbols.map((s) => `<div class="fh-row"><span class="fh-sym">${katex.renderToString(s.tex, { throwOnError: false, output: 'htmlAndMathml' })}</span><span class="fh-desc">${s.desc}</span></div>`).join('');
    const html = symbols.length
      ? `<div class="fh-head">Was bedeuten die Zeichen?</div><div class="fh-rows">${rows}</div>`
      : '';
    cache.set(src, html);
    return html;
  }

  function anchorRect(el) {
    const r = el.getBoundingClientRect();
    if (!el.classList.contains('display') && !el.classList.contains('tex-block')) return r;
    // Bei Blockformeln an der sichtbaren Formel ausrichten, nicht an der ganzen Box
    const inner = el.querySelector('.katex-html') || el;
    const ir = inner.getBoundingClientRect();
    const left = Math.max(r.left, ir.left);
    const right = Math.min(r.right, ir.right);
    return right > left ? { left, right, top: r.top, bottom: r.bottom } : r;
  }

  function place() {
    if (!current) return;
    if (!current.isConnected) { hide(); return; }
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const m = 8;
    const r = anchorRect(current);
    if (r.bottom < 0 || r.top > vh) { hide(); return; }
    card.style.maxHeight = '';
    card.style.left = '0px';
    card.style.top = '0px';
    const w = card.offsetWidth;
    let h = card.offsetHeight;
    const below = vh - r.bottom - m - 6;
    const above = r.top - m - 6 - 56; // Platz unter der festen Kopfzeile
    let top;
    if (h <= below || below >= above) {
      if (h > below) { card.style.maxHeight = `${Math.max(120, below)}px`; h = card.offsetHeight; }
      top = r.bottom + 6;
    } else {
      if (h > above) { card.style.maxHeight = `${Math.max(120, above)}px`; h = card.offsetHeight; }
      top = r.top - 6 - h;
    }
    const cx = (r.left + r.right) / 2;
    const left = Math.min(Math.max(m, cx - w / 2), vw - w - m);
    card.style.left = `${Math.round(Math.max(m, left))}px`;
    card.style.top = `${Math.round(top)}px`;
    card.dataset.side = top < r.top ? 'above' : 'below';
  }

  function show(el, pin = false) {
    clearTimeout(hideTimer);
    clearTimeout(showTimer);
    const html = content(el.dataset.tex);
    if (!html) return;
    if (current && current !== el) current.removeAttribute('aria-describedby');
    if (current !== el) {
      card.innerHTML = html;
      card.scrollTop = 0;
    }
    current = el;
    pinned = pin || pinned;
    el.setAttribute('aria-describedby', card.id);
    el.classList.add('fh-active');
    card.hidden = false;
    place();
    card.classList.add('is-open');
  }

  function hide() {
    clearTimeout(hideTimer);
    clearTimeout(showTimer);
    if (current) {
      current.removeAttribute('aria-describedby');
      current.classList.remove('fh-active');
    }
    current = null;
    pinned = false;
    card.classList.remove('is-open');
    card.hidden = true;
  }

  const scheduleHide = () => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if (!pinned) hide(); }, 180);
  };

  // Maus: Überfahren zeigt die Karte, Verlassen (auch der Karte) schließt sie.
  document.addEventListener('pointerover', (ev) => {
    if (ev.pointerType !== 'mouse') return;
    const el = ev.target.closest?.(SEL);
    if (el) {
      clearTimeout(hideTimer);
      if (el === current) return;
      if (pinned) pinned = false;
      clearTimeout(showTimer);
      showTimer = setTimeout(() => show(el), current ? 0 : 90);
    } else if (card.contains(ev.target)) {
      clearTimeout(hideTimer);
    }
  });
  document.addEventListener('pointerout', (ev) => {
    if (ev.pointerType !== 'mouse') return;
    const from = ev.target.closest?.(SEL) || (card.contains(ev.target) ? card : null);
    if (!from) return;
    const to = ev.relatedTarget;
    if (to && (from.contains(to) || card.contains(to) || (current && current.contains(to)))) return;
    clearTimeout(showTimer);
    if (current) scheduleHide();
  });

  // Antippen / Klicken: öffnet und fixiert die Karte, zweites Antippen schließt.
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest?.(SEL);
    if (el) {
      if (current === el && pinned) hide();
      else show(el, true);
      return;
    }
    if (current && !card.contains(ev.target)) hide();
  });

  // Tastatur: Fokus zeigt die Karte, Esc schließt.
  document.addEventListener('focusin', (ev) => {
    const el = ev.target.closest?.(SEL);
    if (el && el !== current) show(el);
  });
  document.addEventListener('focusout', (ev) => {
    const el = ev.target.closest?.(SEL);
    if (!el || el !== current) return;
    if (ev.relatedTarget && card.contains(ev.relatedTarget)) return;
    // Bei Maus-Hover bleibt die Karte bis zum Verlassen offen
    if (canHover.matches && el.matches(':hover')) return;
    hide();
  });
  card.addEventListener('focusout', (ev) => {
    const to = ev.relatedTarget;
    if (to && (card.contains(to) || to === current)) return;
    if (canHover.matches && card.matches(':hover')) return;
    hide();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && current) {
      if (document.activeElement === card) current.focus({ preventScroll: true });
      hide();
    } else if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.(SEL)) {
      ev.preventDefault();
      if (current === ev.target && pinned) hide();
      else show(ev.target, true);
    }
  });

  const onMove = () => {
    if (!current || rafId) return;
    rafId = requestAnimationFrame(() => { rafId = 0; place(); });
  };
  window.addEventListener('scroll', onMove, { passive: true, capture: true });
  window.addEventListener('resize', onMove);

  enhance();
  return { enhance, hide };
}
