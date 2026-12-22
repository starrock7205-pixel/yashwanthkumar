// Kinetic light: scene tracking for the aurora veil and the shockwave
// rings that pulse around the portrait.
//
// The aurora markup itself lives in index.html; this module only decides
// WHICH of its three mesh layers is showing as you scroll (obsidian ->
// crimson ember -> midnight emerald), and hands out self-removing ring
// pulses. Everything here is transform/opacity only — no layout writes
// beyond the initial spawn, so it never fights the 60fps frame loops.

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// scene id per section; anything else (the hero) rests on obsidian
const SCENE_OF = { universe: '2', chrono: '3', gallery: '4', fin: '6' };

let lastPulseAt = 0;

/** Crossfade the aurora to whichever scene owns the middle of the viewport. */
export function initSceneAura() {
  const root = document.documentElement;
  root.dataset.scene = '1';
  if (!('IntersectionObserver' in window)) return;

  const targets = Object.keys(SCENE_OF)
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  if (!targets.length) return;

  const io = new IntersectionObserver((entries) => {
    let scene = '';
    for (const e of entries) {
      if (e.isIntersecting) scene = SCENE_OF[e.target.id];
    }
    // leaving a scene with nothing yet under the band keeps the last hue
    // only when we are genuinely between sections; the sections are stacked
    // edge to edge, so an empty band means we are back on the hero
    root.dataset.scene = scene || '1';
  }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
  targets.forEach((t) => io.observe(t));
}

/**
 * Expanding light ring around the portrait. `x`/`y` are coordinates in
 * `host`'s own box (the host must be positioned); `size` is the start
 * diameter in px. Rate-limited so sweeping the timeline can't stack them.
 */
export function pulseRing(host, x, y, size, gapMs = 700) {
  if (reduced || !host) return;
  const now = performance.now();
  if (now - lastPulseAt < gapMs) return;
  lastPulseAt = now;
  const el = document.createElement('div');
  el.className = 'fx-ring';
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y)}px`;
  el.style.width = `${Math.round(size)}px`;
  el.style.height = `${Math.round(size)}px`;
  host.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}
