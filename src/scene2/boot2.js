// Scene two's lifecycle — the procedural WebGL room, live.
//
// No video: the room itself is drawn by universe.js (environment, core ring,
// the three-pass depth-sorted light-painting ribbon, 900 embers, floating
// cards, the figure), and this file is only its lifecycle: build once when
// the section comes near, run the choreography from the moment the section is
// first seen, feed it the pointer and the scroll, and stop when it leaves.
//
// Interaction model:
//   pointer  -> damped -1..1 pair; cards parallax by depth, the camera leans
//   hover    -> the card under the cursor lifts and brightens
//   click    -> a live-system card opens its Live App
//   scroll   -> dollies the camera through the room
//   reduced  -> one settled frame, held still

import { createGL } from '../gl/renderer.js';
import { Universe } from './universe.js';
import { CARD_ART } from './cardArt.js';
import { sample2, T2 } from './timeline2.js';

const damp = (v, to, k, dt) => v + (to - v) * (1 - Math.exp(-k * dt));

export async function initUniverse() {
  const section = document.getElementById('universe');
  const canvas = document.getElementById('uniStage');
  if (!section || !canvas) return null;

  const gl = createGL(canvas);
  if (!gl) {
    section.classList.add('is-fallback');
    return null;
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarseMQ = matchMedia('(pointer: coarse)');

  const uni = new Universe(canvas, gl);
  await uni.load();

  const state = { started: 0, running: false, visible: false, raf: 0, last: 0 };

  // ---- placement ----------------------------------------------------------
  function place() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    uni.resize(window.innerWidth, window.innerHeight, dpr);
  }
  place();
  let resizeId;
  window.addEventListener('resize', () => {
    clearTimeout(resizeId);
    resizeId = setTimeout(place, 140);
  });

  // ---- pointer -------------------------------------------------------------
  section.addEventListener('pointermove', (e) => {
    if (coarseMQ.matches) return;
    const r = section.getBoundingClientRect();
    uni.pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    uni.pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    uni.pointer.inside = true;
    uni.hovered = uni.pick(e.clientX - r.left, e.clientY - r.top);
    canvas.style.cursor = uni.hovered >= 0
      && CARD_ART[uni.cards[uni.hovered].name]?.href ? 'pointer' : '';
  }, { passive: true });
  section.addEventListener('pointerleave', () => {
    uni.pointer.inside = false;
    uni.hovered = -1;
    canvas.style.cursor = '';
  });

  // a live-system card opens its Live App; milestone cards are display only
  canvas.addEventListener('click', (e) => {
    const r = section.getBoundingClientRect();
    const i = uni.pick(e.clientX - r.left, e.clientY - r.top);
    if (i < 0) return;
    const href = CARD_ART[uni.cards[i].name]?.href;
    if (href) window.open(href, '_blank', 'noopener');
  });

  // ---- the frame -----------------------------------------------------------
  const frame = (now) => {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0.016);
    state.last = now;
    let t = reduced ? T2.alive + 2 : (now - state.started) / 1000;

    // scrolling dollies the camera through the room; the sequence itself is
    // time-based so its choreography cannot be scrubbed out of shape
    const r = section.getBoundingClientRect();
    // a fast scroller must never meet a black room: once the section is half
    // on screen the choreography is at least at the materialise beat, so the
    // card deck is built on screen instead of off of it
    if (!reduced && t < T2.materialise - 0.35 && r.top < window.innerHeight * 0.5) {
      state.started = now - (T2.materialise - 0.35) * 1000;
      t = T2.materialise - 0.35;
    }
    const room = section.offsetHeight - window.innerHeight;
    const sp = room > 4 ? Math.min(1, Math.max(0, -r.top / room)) : 0;

    uni.render(t, dt, sp);
    // light up early: by the time the section is on screen the room must
    // already be visible (the .is-on gate carries the opacity + title)
    if (t >= T2.wake + 0.5) section.classList.add('is-on');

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

  // threshold 0: the room starts building on the FIRST pixel of scroll
  // toward it (at .30 the choreography began only once a third of the
  // 100svh section was on screen, so a normal scroller met a black room)
  new IntersectionObserver((entries) => {
    for (const e of entries) {
      state.visible = e.isIntersecting;
      if (e.isIntersecting) start(); else stop();
    }
  }, { threshold: 0 }).observe(section);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stop();
    else if (state.visible) start();
  });

  // review hook, same contract as the other scenes
  window.__shot2 = async (name = 'universe', at = null) => {
    const t = at !== null ? at : (performance.now() - state.started) / 1000;
    uni.render(t, 0.016, 0);
    const url = canvas.toDataURL('image/png');
    try {
      await fetch(`/__shot?name=${encodeURIComponent(name)}`,
        { method: 'POST', body: url });
    } catch { /* not running under tools/serve.py */ }
    return `${canvas.width}x${canvas.height} @ t=${t.toFixed(2)}`;
  };
  window.__uni = uni;

  return { uni, section };
}
