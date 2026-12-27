// SVG-Spielautomat („einarmiger Bandit“) mit Hebel, Walzen und Münz-Animation.

const NS = 'http://www.w3.org/2000/svg';
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const HUES = ['#6d4ad8', '#0e8a94', '#c2417a', '#2f6fd6', '#b7791f', '#2f855a'];
const LOSE_SYMBOLS = ['sym-cherry', 'sym-seven', 'sym-lemon', 'sym-bar', 'sym-diamond'];

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let uid = 0;

const KNOB_TOP = 58;
const KNOB_BOTTOM = 232;
const PIVOT_Y = 150;

/**
 * Erzeugt einen Automaten.
 * opts: { index, onPull(index) → reward|null (null = Zug abgelehnt), interactive }
 */
export function createMachine(container, { index, onPull, interactive = true, label }) {
  const id = `m${uid++}`;
  const letter = LETTERS[index];
  const hue = HUES[index];
  const wrap = document.createElement('div');
  wrap.className = 'machine';
  wrap.style.setProperty('--m', hue);
  wrap.dataset.index = String(index);
  wrap.innerHTML = `
  <svg class="machine-svg" viewBox="0 0 210 300" role="${interactive ? 'button' : 'img'}" ${interactive ? 'tabindex="0"' : ''}
       aria-label="${label ?? `Automat ${letter}`}${interactive ? ` – ziehen mit Taste ${index + 1}` : ''}">
    <defs>
      <linearGradient id="${id}-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${hue}"/>
        <stop offset="1" stop-color="${shade(hue, -0.38)}"/>
      </linearGradient>
      <linearGradient id="${id}-chrome" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f4f2fa"/>
        <stop offset=".5" stop-color="#c9c4d8"/>
        <stop offset="1" stop-color="#ece9f4"/>
      </linearGradient>
      <linearGradient id="${id}-reel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#d9d5e4"/>
        <stop offset=".25" stop-color="#ffffff"/>
        <stop offset=".75" stop-color="#ffffff"/>
        <stop offset="1" stop-color="#d9d5e4"/>
      </linearGradient>
      <clipPath id="${id}-clip"><rect x="34" y="104" width="122" height="62" rx="6"/></clipPath>
    </defs>
    <!-- Schatten -->
    <ellipse cx="95" cy="292" rx="82" ry="6" fill="rgba(20,10,50,.18)"/>
    <!-- Hebel (hinter dem Gehäuse) -->
    <g class="lever">
      <rect x="168" y="132" width="18" height="36" rx="6" fill="url(#${id}-chrome)" stroke="#8d88a3" stroke-width="1.2"/>
      <line class="lever-stick" x1="190" y1="${PIVOT_Y}" x2="190" y2="${KNOB_TOP}" stroke="#bdb7cf" stroke-width="7" stroke-linecap="round"/>
      <line class="lever-stick-hi" x1="188.5" y1="${PIVOT_Y}" x2="188.5" y2="${KNOB_TOP}" stroke="#f6f4fb" stroke-width="2" stroke-linecap="round"/>
      <circle class="lever-knob" cx="190" cy="${KNOB_TOP}" r="13" fill="#e53e3e" stroke="#9b2c2c" stroke-width="1.5"/>
      <circle class="lever-knob-hi" cx="186" cy="${KNOB_TOP - 4}" r="4" fill="#fff" opacity=".55"/>
      <rect class="lever-hit" x="164" y="30" width="46" height="230" fill="transparent"/>
    </g>
    <!-- Kopf mit Buchstabe -->
    <rect x="22" y="14" width="146" height="62" rx="16" fill="url(#${id}-body)" stroke="${shade(hue, -0.5)}" stroke-width="2"/>
    <rect x="34" y="24" width="122" height="42" rx="10" fill="#1d1534" stroke="#f2c94c" stroke-width="2"/>
    <g class="bulbs">${bulbs()}</g>
    <text class="marquee" x="95" y="55" text-anchor="middle" font-size="27" font-weight="800" fill="#ffd95a" letter-spacing="1">${letter}</text>
    <!-- Gehäuse -->
    <path d="M14 86 Q14 76 24 76 H166 Q176 76 176 86 V270 Q176 282 164 282 H26 Q14 282 14 270 Z" fill="url(#${id}-body)" stroke="${shade(hue, -0.5)}" stroke-width="2"/>
    <rect x="24" y="94" width="142" height="84" rx="12" fill="#1d1534"/>
    <rect x="34" y="104" width="122" height="62" rx="6" fill="url(#${id}-reel)"/>
    <g clip-path="url(#${id}-clip)">
      ${[0, 1, 2].map((r) => `<g class="reel" data-reel="${r}" transform="translate(${54 + r * 41} 135)"><use class="reel-sym" href="#sym-q" x="-17" y="-17" width="34" height="34"/></g>`).join('')}
    </g>
    <line x1="75" y1="106" x2="75" y2="164" stroke="#cfcadb" stroke-width="1"/>
    <line x1="115" y1="106" x2="115" y2="164" stroke="#cfcadb" stroke-width="1"/>
    <line x1="30" y1="135" x2="160" y2="135" stroke="#e53e3e" stroke-width="1.2" opacity=".35"/>
    <!-- Anzeige -->
    <rect x="34" y="188" width="122" height="30" rx="8" fill="rgba(0,0,0,.28)"/>
    <text class="display" x="95" y="209" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">bereit</text>
    <!-- Ausgabeschacht -->
    <rect x="44" y="232" width="102" height="34" rx="9" fill="#120c24"/>
    <rect x="52" y="238" width="86" height="8" rx="4" fill="#2a2147"/>
    <g class="coin-fly" opacity="0"><use href="#sym-coin" x="78" y="230" width="34" height="34"/></g>
    <g class="tray-coins"></g>
    <!-- Auflösung -->
    <g class="reveal" opacity="0">
      <rect x="30" y="20" width="130" height="50" rx="10" fill="#fffbea" stroke="#f2c94c" stroke-width="2"/>
      <text class="reveal-text" x="95" y="53" text-anchor="middle" font-size="22" font-weight="800" fill="#1d1534">p = ?</text>
    </g>
    <g class="crown" opacity="0" transform="translate(95 9)">
      <path d="M-16 6 L-18 -10 L-8 -2 L0 -14 L8 -2 L18 -10 L16 6 Z" fill="#f2b705" stroke="#a87a00" stroke-width="1.5" stroke-linejoin="round"/>
    </g>
  </svg>`;
  container.appendChild(wrap);

  const svg = wrap.querySelector('svg');
  const stick = svg.querySelector('.lever-stick');
  const stickHi = svg.querySelector('.lever-stick-hi');
  const knob = svg.querySelector('.lever-knob');
  const knobHi = svg.querySelector('.lever-knob-hi');
  const display = svg.querySelector('.display');
  const reels = [...svg.querySelectorAll('.reel-sym')];
  const coinFly = svg.querySelector('.coin-fly');
  const trayCoins = svg.querySelector('.tray-coins');

  let busy = false;
  let trayCount = 0;

  function setKnob(y) {
    stick.setAttribute('y2', y);
    stickHi.setAttribute('y2', y);
    knob.setAttribute('cy', y);
    knobHi.setAttribute('cy', y - 4);
    // Knopf wirkt beim Herunterziehen etwas kleiner (Perspektive)
    const s = 1 - 0.18 * Math.abs(y - KNOB_TOP) / (KNOB_BOTTOM - KNOB_TOP);
    knob.setAttribute('r', (13 * s).toFixed(2));
  }

  function animateKnob(from, to, ms) {
    return new Promise((resolve) => {
      if (ms <= 0) { setKnob(to); resolve(); return; }
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        const e = 1 - (1 - k) ** 3;
        setKnob(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  function setReels(symbols) {
    reels.forEach((u, i) => u.setAttribute('href', `#${symbols[i]}`));
  }

  function outcomeSymbols(reward) {
    if (reward === 1) return ['sym-coin', 'sym-coin', 'sym-coin'];
    let s;
    do {
      s = [0, 1, 2].map(() => LOSE_SYMBOLS[Math.floor(Math.random() * LOSE_SYMBOLS.length)]);
    } while (s[0] === s[1] && s[1] === s[2]);
    return s;
  }

  function spin(reward, duration) {
    const final = outcomeSymbols(reward);
    if (duration <= 0 || reducedMotion()) {
      setReels(final);
      return Promise.resolve();
    }
    const all = [...LOSE_SYMBOLS, 'sym-coin'];
    const stops = [duration * 0.55, duration * 0.78, duration];
    reels.forEach((u) => u.classList.remove('stop'));
    svg.classList.add('spinning');
    return new Promise((resolve) => {
      const t0 = performance.now();
      let last = 0;
      const tick = (now) => {
        const el = now - t0;
        if (now - last > 55) {
          last = now;
          reels.forEach((u, i) => {
            if (el < stops[i]) u.setAttribute('href', `#${all[Math.floor(Math.random() * all.length)]}`);
          });
        }
        reels.forEach((u, i) => {
          if (el >= stops[i] && u.dataset.done !== '1') {
            u.dataset.done = '1';
            u.setAttribute('href', `#${final[i]}`);
            u.classList.add('stop');
          }
        });
        if (el < duration) requestAnimationFrame(tick);
        else {
          reels.forEach((u) => delete u.dataset.done);
          svg.classList.remove('spinning');
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });
  }

  function showResult(reward, animate = true) {
    wrap.classList.remove('won', 'lost');
    void wrap.offsetWidth;
    if (reward === 1) {
      display.textContent = '+1 Münze';
      display.setAttribute('fill', '#ffd95a');
      wrap.classList.add('won');
      if (animate && !reducedMotion()) {
        coinFly.classList.remove('fly');
        void coinFly.getBBox();
        coinFly.classList.add('fly');
      }
      addTrayCoin();
    } else {
      display.textContent = 'Niete';
      display.setAttribute('fill', '#d6d2e3');
      wrap.classList.add('lost');
    }
  }

  function addTrayCoin() {
    trayCount++;
    if (trayCount > 9) return;
    const u = document.createElementNS(NS, 'use');
    const i = trayCount - 1;
    u.setAttribute('href', '#sym-coin');
    u.setAttribute('x', String(54 + (i % 5) * 16 + (i >= 5 ? 8 : 0)));
    u.setAttribute('y', String(i >= 5 ? 244 : 250));
    u.setAttribute('width', '16');
    u.setAttribute('height', '16');
    trayCoins.appendChild(u);
  }

  /** Führt einen Zug mit vorgegebenem Ergebnis aus (Animation). */
  async function play(reward, { duration = 420, lever = true } = {}) {
    busy = true;
    wrap.classList.add('active');
    display.textContent = '…';
    display.setAttribute('fill', '#fff');
    const leverMs = duration > 0 && !reducedMotion() ? Math.min(140, duration * 0.35) : 0;
    if (lever) await animateKnob(currentKnob(), KNOB_BOTTOM, leverMs);
    const back = lever ? animateKnob(KNOB_BOTTOM, KNOB_TOP, leverMs * 1.6) : Promise.resolve();
    await spin(reward, duration > 0 ? Math.max(0, duration - leverMs) : 0);
    showResult(reward, duration > 0);
    await back;
    wrap.classList.remove('active');
    busy = false;
  }

  function currentKnob() {
    return Number(knob.getAttribute('cy'));
  }

  function request() {
    if (busy || !onPull) return;
    onPull(index);
  }

  if (interactive) {
    // Hebel ziehen (Drag) oder klicken
    const hit = svg.querySelector('.lever-hit');
    let dragging = false;
    let triggered = false;
    let startY = 0;
    const toSvgY = (ev) => {
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX; pt.y = ev.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse()).y;
    };
    hit.addEventListener('pointerdown', (ev) => {
      if (busy) return;
      ev.preventDefault();
      ev.stopPropagation();
      dragging = true;
      triggered = false;
      startY = toSvgY(ev);
      hit.setPointerCapture(ev.pointerId);
    });
    hit.addEventListener('pointermove', (ev) => {
      if (!dragging || busy) return;
      const dy = toSvgY(ev) - startY;
      const y = Math.max(KNOB_TOP, Math.min(KNOB_BOTTOM, KNOB_TOP + dy));
      setKnob(y);
      if (y > KNOB_TOP + (KNOB_BOTTOM - KNOB_TOP) * 0.7 && !triggered) {
        triggered = true;
        dragging = false;
        request();
      }
    });
    const end = (ev) => {
      if (!dragging) return;
      dragging = false;
      const moved = Math.abs(toSvgY(ev) - startY) > 6;
      if (!triggered && !moved) request();
      else if (!triggered) animateKnob(currentKnob(), KNOB_TOP, 180);
    };
    hit.addEventListener('pointerup', end);
    hit.addEventListener('pointercancel', () => { dragging = false; animateKnob(currentKnob(), KNOB_TOP, 180); });
    hit.addEventListener('click', (ev) => ev.stopPropagation());
    svg.addEventListener('click', () => request());
    svg.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); request(); }
    });
  }

  return {
    el: wrap,
    index,
    play,
    get busy() { return busy; },
    reset() {
      trayCount = 0;
      trayCoins.replaceChildren();
      setReels(['sym-q', 'sym-q', 'sym-q']);
      display.textContent = 'bereit';
      display.setAttribute('fill', '#fff');
      wrap.classList.remove('won', 'lost', 'best', 'revealed');
      svg.querySelector('.reveal').setAttribute('opacity', '0');
      svg.querySelector('.crown').setAttribute('opacity', '0');
      setKnob(KNOB_TOP);
    },
    reveal(p, isBest) {
      svg.querySelector('.reveal-text').textContent = `${letter}: ${Math.round(p * 100)} %`;
      svg.querySelector('.reveal').setAttribute('opacity', '1');
      svg.querySelector('.crown').setAttribute('opacity', isBest ? '1' : '0');
      wrap.classList.add('revealed');
      wrap.classList.toggle('best', isBest);
    },
    setDisplay(text) { display.textContent = text; },
  };
}

function bulbs() {
  const out = [];
  for (let i = 0; i < 9; i++) {
    out.push(`<circle cx="${33 + i * 15.5}" cy="19" r="2.6" fill="#ffe38a" style="--i:${i}"/>`);
    out.push(`<circle cx="${33 + i * 15.5}" cy="71" r="2.6" fill="#ffe38a" style="--i:${8 - i}"/>`);
  }
  return out.join('');
}

/** Farbe aufhellen/abdunkeln (amount −1 … 1). */
export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);
  r = f(r); g = f(g); b = f(b);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Gemeinsame Symbole (einmal pro Seite einfügen). */
export const SYMBOL_DEFS = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="coin-grad" cx=".35" cy=".3" r=".8">
      <stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#f6c22e"/><stop offset="1" stop-color="#c58a00"/>
    </radialGradient>
    <symbol id="sym-coin" viewBox="-20 -20 40 40">
      <circle r="17" fill="url(#coin-grad)" stroke="#9a6b00" stroke-width="2"/>
      <circle r="12" fill="none" stroke="#a87a00" stroke-width="1.4" opacity=".7"/>
      <path d="M0 -8 L2.4 -2.6 L8.2 -2.4 L3.6 1.2 L5.2 6.8 L0 3.6 L-5.2 6.8 L-3.6 1.2 L-8.2 -2.4 L-2.4 -2.6 Z" fill="#a87a00"/>
    </symbol>
    <symbol id="sym-cherry" viewBox="-20 -20 40 40">
      <path d="M-6 4 Q-4 -10 6 -15 M6 4 Q4 -8 6 -15" fill="none" stroke="#2f855a" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M6 -15 Q13 -16 15 -10 Q9 -9 6 -15 Z" fill="#38a169"/>
      <circle cx="-7" cy="9" r="7.5" fill="#e53e3e" stroke="#9b2c2c" stroke-width="1.4"/>
      <circle cx="8" cy="8" r="7.5" fill="#e53e3e" stroke="#9b2c2c" stroke-width="1.4"/>
      <circle cx="-9.5" cy="6.5" r="2" fill="#fff" opacity=".6"/><circle cx="5.5" cy="5.5" r="2" fill="#fff" opacity=".6"/>
    </symbol>
    <symbol id="sym-seven" viewBox="-20 -20 40 40">
      <path d="M-11 -14 H12 V-8 Q2 2 -1 16 H-9 Q-6 2 3 -7 H-11 Z" fill="#e53e3e" stroke="#7b1d1d" stroke-width="1.6" stroke-linejoin="round"/>
    </symbol>
    <symbol id="sym-lemon" viewBox="-20 -20 40 40">
      <ellipse rx="15" ry="11" fill="#f6e05e" stroke="#b7791f" stroke-width="1.6" transform="rotate(-20)"/>
      <ellipse cx="-5" cy="-4" rx="4" ry="2" fill="#fff" opacity=".6" transform="rotate(-20)"/>
    </symbol>
    <symbol id="sym-bar" viewBox="-20 -20 40 40">
      <rect x="-17" y="-9" width="34" height="18" rx="4" fill="#1d1534" stroke="#f2c94c" stroke-width="1.6"/>
      <text y="5" text-anchor="middle" font-size="12" font-weight="900" fill="#f2c94c" font-family="system-ui, sans-serif">BAR</text>
    </symbol>
    <symbol id="sym-diamond" viewBox="-20 -20 40 40">
      <path d="M0 -15 L14 -2 L0 15 L-14 -2 Z" fill="#4fd1c5" stroke="#1d6b66" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M-14 -2 H14 M0 -15 L-5 -2 L0 15 L5 -2 Z" fill="none" stroke="#1d6b66" stroke-width="1" opacity=".7"/>
    </symbol>
    <symbol id="sym-q" viewBox="-20 -20 40 40">
      <circle r="14" fill="#ede9f7" stroke="#b9b2cf" stroke-width="1.4"/>
      <text y="7" text-anchor="middle" font-size="20" font-weight="800" fill="#8c84a8" font-family="system-ui, sans-serif">?</text>
    </symbol>
  </defs>
</svg>`;
