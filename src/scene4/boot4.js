// Scene four's lifecycle: rebuild the reference as living layers, then run
// the assembly. The environment is canvas (gallery.js); the twelve project
// cards are DOM buttons wearing sprites cut from the reference itself; the
// figure is the reference's own pixels, matted. Everything is placed through
// one fitCover() mapping, so the layers agree to the pixel.
//
// Interaction model:
//   pointer  -> a damped -1..1 pair; the deck yaws a couple of degrees, each
//               card drifts by its depth (near flanks move most, the far row
//               least), the figure counters gently, the plate slides opposite
//   hover    -> the card lifts toward the camera; its siblings ease back
//   scroll   -> past the intro, the whole universe dollies subtly toward you

import { createGL } from '../gl/renderer.js';
import { Gallery } from './gallery.js';
import { CARDS, PERSON, PORTRAIT, fitCover } from './layout4.js';
import { sample4, cardIn, popEase, T4 } from './timeline4.js';
import { pulseRing } from '../fx.js';

const damp = (v, to, k, dt) => v + (to - v) * (1 - Math.exp(-k * dt));

// The card artwork is painted at runtime from the card's own data: a dark
// screen in the room's palette, the number, the title, the descriptor and a
// LIVE pill. No sprite files, no 404s - and every word on the card is the
// same word the button links to.
function coverArt(c) {
  const idx = CARDS.indexOf(c);
  const W = 768;
  const H = Math.round(W * (c.box[3] / c.box[2]));
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const tint = c.tint.map((v) => Math.round(v * 255));
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, `rgb(${tint[0]}, ${tint[1]}, ${tint[2]})`);
  grad.addColorStop(0.55, 'rgb(16, 14, 15)');
  grad.addColorStop(1, 'rgb(8, 7, 8)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // screen glow from the top edge, like a lit display
  const glow = g.createRadialGradient(W * 0.5, -H * 0.2, 10,
    W * 0.5, -H * 0.2, H * 1.1);
  glow.addColorStop(0, 'rgba(255, 170, 120, 0.30)');
  glow.addColorStop(1, 'rgba(255, 170, 120, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  // thin bezel
  g.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  g.lineWidth = 3;
  g.strokeRect(6, 6, W - 12, H - 12);

  const pad = Math.round(W * 0.06);
  const wrap = (text, maxW) => {
    const out = [];
    let line = '';
    for (const w of text.split(' ')) {
      const next = line ? `${line} ${w}` : w;
      if (g.measureText(next).width > maxW && line) { out.push(line); line = w; }
      else line = next;
    }
    if (line) out.push(line);
    return out;
  };

  // index + LIVE pill
  g.font = '700 44px Oswald, "Arial Narrow", sans-serif';
  g.textAlign = 'left';
  g.fillStyle = '#de1b1c';
  g.fillText(String(idx + 1).padStart(2, '0'), pad, pad + 44);
  const pill = 'LIVE';
  g.font = '600 30px Oswald, "Arial Narrow", sans-serif';
  const pw = g.measureText(pill).width + 36;
  g.fillStyle = 'rgba(222, 27, 28, 0.92)';
  g.fillRect(W - pad - pw, pad - 6, pw, 46);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.fillText(pill, W - pad - pw / 2, pad + 28);

  // title + descriptor, sized so the block always fits between the header
  // row and the crimson rule - long names shrink rather than overflow
  g.textAlign = 'left';
  const avail = H - pad - 40 - Math.round(H * 0.34);   // room under the pill row
  let titleSize = Math.max(40, Math.round(H * 0.155));
  let subSize = Math.max(22, Math.round(H * 0.085));
  let titleLines, subLines, y, sy;
  for (let guard = 0; guard < 12; guard++) {
    g.font = `700 ${titleSize}px Oswald, "Arial Narrow", sans-serif`;
    titleLines = wrap(c.title, W - pad * 2);
    g.font = `400 ${subSize}px Oswald, "Arial Narrow", sans-serif`;
    subLines = wrap(c.sub, W - pad * 2);
    y = Math.round(H * 0.36);
    sy = y + titleLines.slice(0, 3).length * titleSize * 1.06 + subSize * 0.8;
    const end = sy + Math.min(3, subLines.length) * subSize * 1.3;
    if (end <= H - pad - 6 || titleSize <= 34) break;
    titleSize = Math.max(34, Math.round(titleSize * 0.9));
    subSize = Math.max(20, Math.round(subSize * 0.92));
  }

  g.fillStyle = '#f4efe8';
  g.font = `700 ${titleSize}px Oswald, "Arial Narrow", sans-serif`;
  for (const line of titleLines.slice(0, 3)) {
    g.fillText(line, pad, y);
    y += titleSize * 1.06;
  }
  g.fillStyle = 'rgba(214, 206, 200, 0.78)';
  g.font = `400 ${subSize}px Oswald, "Arial Narrow", sans-serif`;
  let sy2 = y + subSize * 0.8;
  for (const line of subLines.slice(0, 3)) {
    g.fillText(line, pad, sy2);
    sy2 += subSize * 1.3;
  }
  // crimson rule under the text block (never through it)
  g.fillStyle = '#de1b1c';
  g.fillRect(pad, Math.min(H - pad - 8, Math.round(sy2 + 10)),
    Math.round(W * 0.22), 8);
  return cv.toDataURL('image/png');
}

export async function initGallery() {
  const section = document.getElementById('gallery');
  const canvas = document.getElementById('galleryStage');
  const deck = document.getElementById('galleryDeck');
  const person = document.getElementById('galleryPerson');
  if (!section || !canvas || !deck || !person) return null;

  const gl = createGL(canvas);
  if (!gl) {
    section.classList.add('is-fallback', 'is-set');
    return null;
  }
  const gallery = new Gallery(canvas, gl);
  await gallery.load();
  const pin = section.querySelector('.gallery__pin');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const labels = [...section.querySelectorAll('.g-label')];
  const num = document.getElementById('galleryNum');

  // ---- cards ---------------------------------------------------------------
  // far row surfaces first: entrance order is depth-sorted, back to front
  const order = CARDS.map((c, i) => i)
    .sort((a, b) => CARDS[b].depth - CARDS[a].depth);
  const rank = [];
  order.forEach((ci, k) => { rank[ci] = k; });

  const cards = CARDS.map((c, i) => {
    const el = document.createElement('article');
    el.className = 'g-card';
    el.dataset.i = String(i);
    el.setAttribute('aria-label', `Project — ${c.title}`);
    el.style.setProperty('--tint',
      `rgba(${c.tint.map((v, k) => k < 3 ? Math.round(v * 255) : v)}, 0.5)`);
    el.style.zIndex = String(10 + Math.round((1 - c.depth) * 20));
    el.style.setProperty('--i', String(i));   // float dephasing
    el.innerHTML = `<span class="g-card__in">`
      + `<img src="${coverArt(c)}" alt="" `
      + `draggable="false" decoding="async">`
      + `<span class="g-card__links">`
      + `<a class="g-link" href="${c.live}" target="_blank" `
      + `rel="noopener noreferrer">Live App ↗</a>`
      + `<a class="g-link" href="${c.code}" target="_blank" `
      + `rel="noopener noreferrer">Code / Demo ↗</a>`
      + `</span></span>`;
    deck.appendChild(el);
    return el;
  });
  person.style.zIndex = '34';

  // ---- placement -----------------------------------------------------------
  let portrait = false;
  function place() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const f = gallery.resize(w, h, dpr);
    portrait = w / h < 0.75;
    section.classList.toggle('is-portrait', portrait);

    for (let i = 0; i < cards.length; i++) {
      const c = CARDS[i];
      const el = cards[i];
      if (portrait) {
        const p = PORTRAIT.get(i);
        if (!p) { el.style.display = 'none'; continue; }
        el.style.display = '';
        const cw = p.w * w;
        el.style.width = `${cw}px`;
        el.style.left = `${p.cx * w - cw / 2}px`;
        el.style.top = `${p.cy * h - (cw * c.box[3] / c.box[2]) / 2}px`;
      } else {
        el.style.display = '';
        el.style.width = `${c.box[2] * f.s}px`;
        el.style.left = `${c.box[0] * f.s + f.ox}px`;
        el.style.top = `${c.box[1] * f.s + f.oy}px`;
      }
    }

    // the red 01 belongs to the composition, not the viewport corners: it
    // rides just over the hero screen's top-left, where the reference puts it
    if (num && !portrait) {
      num.style.left = `${549 * f.s + f.ox}px`;
      num.style.top = `${58 * f.s + f.oy}px`;
      num.style.fontSize = `${Math.max(10, 15 * f.s)}px`;
    }

    // The figure keeps the plate's own cover mapping in EVERY orientation:
    // he must sit exactly over the hole the extractor filled behind him, or
    // the fill's soft edge reads as a box around his silhouette.
    person.style.width = `${PERSON.w * f.s}px`;
    person.style.left = `${PERSON.x * f.s + f.ox}px`;
    person.style.top = `${PERSON.y * f.s + f.oy}px`;
  }
  place();
  let resizeId;
  window.addEventListener('resize', () => {
    clearTimeout(resizeId);
    resizeId = setTimeout(place, 140);
  });

  // ---- pointer -------------------------------------------------------------
  const ptr = { tx: 0, ty: 0, x: 0, y: 0, inside: false };
  section.addEventListener('pointermove', (e) => {
    const r = section.getBoundingClientRect();
    ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    ptr.inside = true;
  }, { passive: true });
  section.addEventListener('pointerleave', () => { ptr.inside = false; });

  // hover: the deck learns something is hot so siblings can ease back
  deck.addEventListener('pointerover', (e) => {
    if (e.target.closest('.g-card')) deck.classList.add('is-hot');
  });
  deck.addEventListener('pointerout', (e) => {
    if (!e.relatedTarget || !e.relatedTarget.closest('.g-card')) {
      deck.classList.remove('is-hot');
      hov.el = null;
    }
  });

  // ---- cursor spotlight ---------------------------------------------------
  // --mouse-x/--mouse-y are pixel offsets from the card's centre; the glow
  // layer translates on the compositor (see projects.css). hov feeds the
  // damped tilt the frame loop composes into the hovered card's transform.
  const hov = { el: null, nx: 0, ny: 0, dx: 0, dy: 0 };
  section.addEventListener('pointermove', (e) => {
    const c = e.target.closest && e.target.closest('.g-card');
    if (!c || !deck.contains(c)) return;
    const r = c.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width - 0.5;
    const my = (e.clientY - r.top) / r.height - 0.5;
    c.style.setProperty('--mouse-x', `${(mx * r.width).toFixed(1)}px`);
    c.style.setProperty('--mouse-y', `${(my * r.height).toFixed(1)}px`);
    hov.el = c;
    hov.nx = mx * 2;
    hov.ny = my * 2;
  }, { passive: true });

  // ---- the clock -----------------------------------------------------------
  const state = { started: 0, running: false, visible: false, raf: 0, last: 0, set: false };

  const frame = (now) => {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0.016);
    state.last = now;
    const t = reduced ? T4.live + 2 : (now - state.started) / 1000;
    const s = sample4(t);

    // scroll dolly: progress of the pin through its extra scroll room
    const r = section.getBoundingClientRect();
    const room = section.offsetHeight - window.innerHeight;
    const sp = room > 4 ? Math.min(1, Math.max(0, -r.top / room)) : 0;

    ptr.x = damp(ptr.x, ptr.inside ? ptr.tx : 0, 2.8, dt);
    ptr.y = damp(ptr.y, ptr.inside ? ptr.ty : 0, 2.8, dt);
    gallery.par.x = ptr.x;
    gallery.par.y = ptr.y;
    gallery.dolly = sp;
    gallery.render(t, s);

    // the deck yaws with the pointer - the "looking around the room" degree
    const live = s.live ? 1 : 0;
    deck.style.transform =
      `rotateY(${(ptr.x * 2.1 * live).toFixed(3)}deg) `
      + `rotateX(${(-ptr.y * 1.4 * live).toFixed(3)}deg) `
      + `scale(${(1 + sp * 0.045).toFixed(4)})`;

    for (let i = 0; i < cards.length; i++) {
      if (portrait && !PORTRAIT.get(i)) continue;
      const el = cards[i];
      const d = CARDS[i].depth;
      const e = popEase(cardIn(s.deck, rank[i], cards.length));
      const rise = (1 - e) * (0.42 * window.innerHeight);
      const str = (6 + (1 - d) * 26) * live;
      const tx = ptr.x * str;
      const ty = ptr.y * str * 0.55;
      // the hovered card also tilts toward the cursor — damped in the same
      // loop that already composes its transform, so it stays at 60fps
      let tilt = '';
      if (!reduced && hov.el === el) {
        hov.dx = damp(hov.dx, hov.nx, 6, dt);
        hov.dy = damp(hov.dy, hov.ny, 6, dt);
        tilt = ` rotateY(${(hov.dx * 6).toFixed(2)}deg)`
          + ` rotateX(${(-hov.dy * 4.5).toFixed(2)}deg)`;
      }
      el.style.transform =
        `translate3d(${tx.toFixed(2)}px, ${(ty + rise).toFixed(2)}px, 0) `
        + `rotateX(${((1 - e) * -24).toFixed(2)}deg) `
        + `rotateZ(${((1 - e) * (i % 2 ? 3.5 : -3.5)).toFixed(2)}deg) `
        + `scale(${(0.84 + e * 0.16).toFixed(4)})` + tilt;
      const op = Math.min(1, Math.max(0, e * 2.4));
      el.style.opacity = op.toFixed(3);
      // blur -> sharp is part of the pop; cleared once settled so hover and
      // floating never pay for a live filter
      if (e < 0.995) {
        el.style.filter = `blur(${((1 - Math.min(1, e)) * 7).toFixed(2)}px)`;
      } else if (el.style.filter) {
        el.style.filter = '';
      }
    }

    // the figure: rises into the light after his gallery is mostly up
    const pe = s.person;
    person.style.transform =
      `translate3d(${(ptr.x * -9 * live).toFixed(2)}px, `
      + `${(ptr.y * -5 * live + (1 - pe) * 34).toFixed(2)}px, 0) `
      + `scale(${(0.985 + pe * 0.015 + sp * 0.03).toFixed(4)})`;
    person.style.opacity = pe.toFixed(3);

    if (s.labels > 0 && !state.set) {
      state.set = true;
      section.classList.add('is-labels');
    }
    if (s.live) section.classList.add('is-live');

    // shockwave around the portrait the moment he rises into the light
    if (personArmed && pe > 0.45) {
      personArmed = false;
      const pr = pin.getBoundingClientRect();
      const rr = person.getBoundingClientRect();
      pulseRing(pin, rr.left - pr.left + rr.width / 2,
        rr.top - pr.top + rr.height * 0.55,
        Math.max(170, rr.height * 0.72), 0);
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

  let personArmed = true;
  new IntersectionObserver((entries) => {
    for (const e of entries) {
      state.visible = e.isIntersecting;
      if (e.isIntersecting) start();
      else { stop(); personArmed = true; }
    }
  }, { threshold: 0.22 }).observe(section);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stop();
    else if (state.visible) start();
  });

  labels.forEach((el, i) => el.style.setProperty('--li', String(i)));

  // review hook: canvas only (the cards are DOM; screenshot the pane for those)
  window.__shot4 = async (name = 'gallery', at = null) => {
    const t = at !== null ? at : (performance.now() - state.started) / 1000;
    gallery.render(t, sample4(t));
    const url = canvas.toDataURL('image/png');
    await fetch(`/__shot?name=${encodeURIComponent(name)}`, { method: 'POST', body: url });
    return `${canvas.width}x${canvas.height} @ t=${t.toFixed(2)}`;
  };
  window.__gallery = { gallery, state, section };

  return { gallery, section };
}
