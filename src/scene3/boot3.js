// Scene three's lifecycle: build the cards, place them from the fitted
// geometry, map the pointer onto the timeline, and run only while on screen.
//
// The pointer mapping is the heart of this section. Cursor-x alone would be
// wrong: the timeline descends across the frame, so the same x means different
// years depending on how high the pointer is. Instead the cursor is projected
// onto the polyline through the card centres, giving a continuous position
// along the timeline that the clock hand reads directly.

import { createGL } from '../gl/renderer.js';
import { Chrono } from './chrono.js';
import { YEARS, timeAt } from './layout3.js';
import { T3 } from './timeline3.js';
import { pulseRing } from '../fx.js';

// The card artwork is painted at runtime: a warm gradient, the node numeral
// and a milestone tag - no year photos, no 404s, one palette across all six.
function nodeArt(i) {
  const W = 528, H = 396;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, i % 2 ? '#241108' : '#1c0d0a');
  grad.addColorStop(1, '#0b0605');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // horizon glow, echoing the scene's floor pool
  const pool = g.createRadialGradient(W * 0.5, H * 1.1, 10, W * 0.5, H * 1.1, H * 0.9);
  pool.addColorStop(0, 'rgba(255, 110, 40, 0.55)');
  pool.addColorStop(1, 'rgba(255, 110, 40, 0)');
  g.fillStyle = pool;
  g.fillRect(0, 0, W, H);
  // giant node numeral, outlined
  g.font = '700 300px Oswald, "Arial Narrow", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(255, 176, 110, 0.5)';
  g.lineWidth = 3;
  g.strokeText(YEARS[i].year, W / 2, H * 0.52);
  g.fillStyle = 'rgba(255, 240, 225, 0.92)';
  g.font = '500 30px Oswald, "Arial Narrow", sans-serif';
  const tag = 'MILESTONE';
  let tw = 0;
  for (const ch of tag) tw += g.measureText(ch).width + 7;
  let x = (W - tw) / 2;
  g.textAlign = 'left';
  for (const ch of tag) {
    g.fillText(ch, x, H * 0.16);
    x += g.measureText(ch).width + 7;
  }
  // crimson rule under the tag
  g.fillStyle = '#de1b1c';
  g.fillRect((W - 64) / 2, H * 0.205, 64, 4);
  return c.toDataURL('image/png');
}

export async function initChrono() {
  const section = document.getElementById('chrono');
  const canvas = document.getElementById('chronoStage');
  const deck = document.getElementById('chronoDeck');
  if (!section || !canvas || !deck) return null;

  const gl = createGL(canvas);
  if (!gl) {
    section.classList.add('is-fallback');
    return null;
  }
  const pin = section.querySelector('.chrono__pin');

  // The figure's layer: a second, transparent context on the canvas stacked
  // over the card deck, so he stands in front of the timeline. Optional — if
  // the browser refuses another context he simply draws behind, as before.
  const frontCanvas = document.getElementById('chronoFront');
  const glFront = frontCanvas ? createGL(frontCanvas, { alpha: true }) : null;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // read LIVE, not captured at boot: a convertible flips this when it folds,
  // and a page restored under touch emulation would otherwise stay locked out
  const coarseMQ = matchMedia('(pointer: coarse)');
  const chrono = new Chrono(canvas, gl,
    glFront ? { canvas: frontCanvas, gl: glFront } : null);
  await chrono.load();

  let lastTarget = 0;
  function setTarget(u) {
    const v = Math.max(0, Math.min(YEARS.length - 1, u));
    chrono.targetU = v;
    // crossing into another year (node click, hover, or the rail sweep) sends
    // a shockwave out of the portrait standing in front of the clock
    const idx = Math.round(v);
    if (idx !== lastTarget) {
      lastTarget = idx;
      const f = chrono.layout && chrono.layout.figure;
      if (f) pulseRing(pin, f.cx, f.feet - f.h * 0.42, f.h * 0.7);
    }
  }

  // ---- cards -------------------------------------------------------------
  // real focusable articles rather than buttons: node 06 carries live
  // credential links, and a link inside a button is neither valid nor
  // clickable. The year tags below remain the button-role controls.
  const cards = YEARS.map((y, i) => {
    const el = document.createElement('article');
    el.className = 'yr';
    el.tabIndex = 0;
    el.dataset.i = String(i);
    el.setAttribute('aria-label', `${y.year} — ${y.key}`);
    const line = (l) => (typeof l === 'string'
      ? `<i>${l}</i>`
      : `<i><a href="${l.href}" target="_blank" rel="noopener noreferrer">`
        + `${l.text}</a></i>`);
    el.innerHTML =
      `<span class="yr__frame">`
      + `<img class="yr__img" src="${nodeArt(i)}" alt="" `
      + `draggable="false" decoding="async">`
      + `<span class="yr__body">`
      + `<span class="yr__year">${y.year}</span>`
      + `<span class="yr__key">${y.key}</span>`
      + `<span class="yr__lines">${y.lines.map(line).join('')}</span>`
      + `</span>`
      + `<svg class="yr__go" viewBox="0 0 16 16" aria-hidden="true">`
      + `<path d="M4 12 L12 4 M6 4 H12 V10" fill="none" stroke="currentColor" `
      + `stroke-width="1.4"/></svg>`
      + `</span>`;
    deck.appendChild(el);
    return el;
  });

  // The year numerals are the tap targets on a phone, where only one card is
  // on stage at a time — so they are real buttons rather than decorative text.
  const labels = YEARS.map((y, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'yr-tag';
    el.textContent = String(y.year);
    el.tabIndex = -1;                 // the cards already carry the tab order
    el.setAttribute('aria-label', `Show ${y.year}`);
    el.addEventListener('click', () => setTarget(i));
    el.addEventListener('pointerenter', () => { if (!coarseMQ.matches) setTarget(i); });
    deck.appendChild(el);
    return el;
  });

  const state = { started: 0, running: false, visible: false, raf: 0, last: 0 };

  // ---- placement ---------------------------------------------------------
  function place() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const L = chrono.resize(window.innerWidth, window.innerHeight, dpr);
    const portrait = L.portrait;

    for (let i = 0; i < cards.length; i++) {
      const c = L.cards[i];
      const el = cards[i];
      // The reference's cards are ~8-12% of frame width — faithful, but at
      // that size the body copy is unreadable on a real screen (it needed a 3x
      // zoom to read in the poster itself). They are scaled up just enough to
      // be legible while keeping the measured progression and spacing, so the
      // composition still reads as the reference.
      const w = portrait ? c.w : c.w * 1.45;
      el.style.width = `${w}px`;
      el.style.left = `${c.x}px`;
      el.style.top = `${c.y}px`;
      // cards lean with the rail; the tangent at 2021 is steep and at 2026
      // almost flat, which is exactly the lean the reference has
      const tilt = portrait ? 0 : (L.angles[i] - L.angles[L.angles.length - 1]) * 14;
      el.style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);
      el.style.setProperty('--depth', String(i));

      const n = L.nodes[i];
      labels[i].style.left = `${n[0]}px`;
      labels[i].style.top = `${n[1]}px`;
      // portrait tags are two-digit node numbers on a tight rail: cap the
      // size so they never hang off the left edge or touch the active card
      const fs = portrait
        ? Math.min(44, Math.max(19, c.w * 0.20))
        : Math.max(19, c.w * 0.30);
      labels[i].style.fontSize = `${fs}px`;
    }
    section.classList.toggle('is-portrait', portrait);
  }
  place();

  let resizeId;
  window.addEventListener('resize', () => {
    clearTimeout(resizeId);
    resizeId = setTimeout(place, 140);
  });

  // ---- pointer -> time ---------------------------------------------------
  section.addEventListener('pointermove', (e) => {
    if (coarseMQ.matches) return;
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    chrono.pointer.tx = (px / r.width) * 2 - 1;
    chrono.pointer.ty = (py / r.height) * 2 - 1;
    chrono.pointer.inside = true;
    const { u, dist } = timeAt(chrono.layout, px, py);
    // far from the rail the visitor is not aiming at anything; hold the last
    // year rather than swinging the hand at stray movement
    if (dist < r.height * 0.55) setTarget(u);

    // holographic hover: --mouse-x/--mouse-y in px from the target's centre
    const hot = e.target.closest
      && (e.target.closest('.yr') || e.target.closest('.yr-tag'));
    if (hot) {
      const hr = hot.getBoundingClientRect();
      hot.style.setProperty('--mouse-x',
        `${(((e.clientX - hr.left) / hr.width) - 0.5) * hr.width}px`);
      hot.style.setProperty('--mouse-y',
        `${(((e.clientY - hr.top) / hr.height) - 0.5) * hr.height}px`);
    }
  }, { passive: true });

  section.addEventListener('pointerleave', () => { chrono.pointer.inside = false; });

  // touch and keyboard: a card is focusable, so both come almost free
  cards.forEach((el, i) => {
    el.addEventListener('pointerenter', () => { if (!coarseMQ.matches) setTarget(i); });
    el.addEventListener('click', () => setTarget(i));
    el.addEventListener('focus', () => setTarget(i));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTarget(i); }
    });
  });

  // ---- frame -------------------------------------------------------------
  let lastActive = -1;
  const frame = (now) => {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0.016);
    state.last = now;
    const t = reduced ? T3.live + 2 : (now - state.started) / 1000;
    const s = chrono.render(t, dt);

    if (s) {
      if (s.live) {
        section.classList.add('is-live');
        if (liveArmed) {
          liveArmed = false;
          const f = chrono.layout && chrono.layout.figure;
          if (f) pulseRing(pin, f.cx, f.feet - f.h * 0.42, f.h * 0.7, 0);
        }
      }
      for (let i = 0; i < cards.length; i++) {
        const near = 1 - Math.min(1, Math.abs(i - chrono.u));
        cards[i].style.setProperty('--in', s.cards[i].toFixed(3));
        cards[i].style.setProperty('--near', near.toFixed(3));
        labels[i].style.setProperty('--in', s.nodes[i].toFixed(3));
        labels[i].style.setProperty('--near', near.toFixed(3));
      }
      if (chrono.active !== lastActive) {
        lastActive = chrono.active;
        cards.forEach((el, i) => el.classList.toggle('is-active', i === chrono.active));
        labels.forEach((el, i) => el.classList.toggle('is-active', i === chrono.active));
        section.dataset.year = String(YEARS[chrono.active].year);
      }
    }
    state.raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (state.running) return;
    state.running = true;
    state.last = performance.now();
    if (!state.started) state.started = performance.now();
    state.raf = requestAnimationFrame(frame);
  };
  const stop = () => { state.running = false; cancelAnimationFrame(state.raf); };

  let liveArmed = true;
  new IntersectionObserver((entries) => {
    for (const e of entries) {
      state.visible = e.isIntersecting;
      if (e.isIntersecting) start();
      else { stop(); liveArmed = true; }
    }
  }, { threshold: 0.22 }).observe(section);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stop();
    else if (state.visible) start();
  });

  // review hook, same contract as the other two scenes
  window.__shot3 = async (name = 'chrono', at = null) => {
    const t = at !== null ? at : (performance.now() - state.started) / 1000;
    chrono.render(t, 0.016);
    // flatten both layers, back canvas then front, exactly as stacked
    const flat = document.createElement('canvas');
    flat.width = canvas.width;
    flat.height = canvas.height;
    const c2 = flat.getContext('2d');
    c2.drawImage(canvas, 0, 0);
    if (chrono.front) c2.drawImage(chrono.front.canvas, 0, 0);
    const url = flat.toDataURL('image/png');
    await fetch(`/__shot?name=${encodeURIComponent(name)}`,
      { method: 'POST', body: url });
    return `${canvas.width}x${canvas.height} @ t=${t.toFixed(2)}`;
  };
  window.__chrono = chrono;

  return { chrono, section, setTarget };
}
