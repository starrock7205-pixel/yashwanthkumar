// The compositor.
//
// Draw order, back to front:
//   1  plate        mottled black, vignette, red ember behind the wordmark
//   2  letters      nine quads sharing one glyph atlas
//   3  shadow       his darkness falling ON the letters he stands in front of
//   4  hero figure  the walking man - nearest camera
//   5  post         grain, vignette, pulse
//
// He is the main character, so he is the front-most element: where his body
// crosses a letter, his body wins. The wordmark is the environment behind him.
// The shadow between the two layers is what stops him reading as a cut-out
// pasted on top - it is the only cue that says he is standing in that space.
//
// The figure is ./profile.png. He is never a frozen cutout: stage.js drives a
// gait cycle (stride bob, shoulder sway, lean) through the geometry while the
// fragment shader adds the head tilt, chest breathing and the beat-synced
// crimson/emerald rim shimmer - one photograph, alive on every frame.
//
// Everything is premultiplied, so a single blend mode covers the whole frame.

import {
  createGL, program, unitQuad, texture, upload, bind, loadImage,
} from './renderer.js';
import {
  VERT, FRAG_BG, FRAG_LETTER, FRAG_FIGURE, FRAG_SHADOW, FRAG_POST,
} from './shaders.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

/**
 * The gait, sampled at t seconds.
 *
 * Everything here is SYNCED to the stride phase (`phase`, radians, walked
 * into the shader as uWalk): the body bobs at step rate, sways at cycle
 * rate and rocks in a slow swagger - a confident, sure-footed strut, never
 * a jitter. `walkAmp` is the leg power (full coming in, a perpetual
 * half-power walk after, lifted by scroll `boost`). `talk` (head tilt +
 * chest breathing) ramps up as his "voice".
 */
export function gait(t, boost = 0, phase = null) {
  // full stride across the walk-in; after he lands he keeps walking forever
  const env = Math.sin(Math.PI * clamp01((t - 0.35) / 2.4));
  const arrive = smooth((t - 2.1) / 1.1);
  const walkAmp = Math.max(env, arrive * (0.80 + 0.20 * Math.min(boost, 1)));
  // phase comes from main.js so scrolling can speed the pace up; a still
  // frame falls back to the resting cadence (~0.58 Hz cycle, ~1.2 steps/s)
  const ph = phase != null ? phase : t * 3.64;
  // body dynamics locked to that phase: bob at step rate (2 per cycle),
  // hip sway and a slow lean rock at cycle rate - smooth, never shaking
  const bob = Math.sin(ph * 2) * 0.0105 * (0.55 + 0.45 * walkAmp);
  const sway = Math.sin(ph) * 0.0060 * (0.45 + 0.55 * walkAmp);
  const lean = Math.sin(ph + 0.7) * 0.0170 * (0.50 + 0.50 * walkAmp);
  const talk = smooth((t - 1.1) / 1.6);                 // alive from his arrival
  const shimmer = 0.30 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.9));
  const exposure = 0.42 + 0.58 * smooth((t - 0.35) / 1.7);  // out of the void
  return { bob, sway, lean, talk, shimmer, exposure, walkAmp, ph };
}

/** Measure a portrait's subject box from its alpha channel, once. */
function alphaBox(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return [0, 0, 1, 1];      // tainted canvas: fall back to the full frame
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 18) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0 || y1 < y0) return [0, 0, 1, 1];
  return [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h];
}

/** A sleek standing silhouette, drawn when ./profile.png is missing. */
function fallbackFigure() {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 960;
  const g = c.getContext('2d');
  g.fillStyle = '#141416';
  g.strokeStyle = '#141416';
  g.lineCap = 'round';
  // head
  g.beginPath();
  g.ellipse(240, 118, 66, 82, 0, 0, Math.PI * 2);
  g.fill();
  // neck -> shoulders -> torso, a single tapered path
  g.beginPath();
  g.moveTo(240, 190);
  g.bezierCurveTo(150, 215, 96, 268, 88, 360);
  g.bezierCurveTo(78, 470, 96, 560, 108, 640);
  g.lineTo(150, 648);
  g.bezierCurveTo(150, 560, 160, 500, 176, 452);
  g.lineTo(176, 900);
  g.lineTo(238, 900);
  g.lineTo(240, 700);
  g.lineTo(242, 900);
  g.lineTo(304, 900);
  g.lineTo(304, 452);
  g.bezierCurveTo(320, 500, 330, 560, 330, 648);
  g.lineTo(372, 640);
  g.bezierCurveTo(384, 560, 402, 470, 392, 360);
  g.bezierCurveTo(384, 268, 330, 215, 240, 190);
  g.closePath();
  g.fill();
  // arms
  g.lineWidth = 46;
  g.beginPath();
  g.moveTo(110, 330);
  g.quadraticCurveTo(74, 470, 96, 600);
  g.stroke();
  g.beginPath();
  g.moveTo(370, 330);
  g.quadraticCurveTo(406, 470, 384, 600);
  g.stroke();
  // soften the hem so the silhouette dissolves rather than ends square
  const fade = g.createLinearGradient(0, 810, 0, 960);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade;
  g.fillRect(0, 810, 480, 150);
  g.globalCompositeOperation = 'source-over';
  return { el: c, w: 480, h: 960, box: [0, 0, 1, 1] };
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = createGL(canvas);
    this.ok = !!this.gl;
    if (!this.ok) return;

    const gl = this.gl;
    this.quad = unitQuad(gl);
    this.progs = {
      bg: program(gl, VERT, FRAG_BG, 'bg'),
      letter: program(gl, VERT, FRAG_LETTER, 'letter'),
      figure: program(gl, VERT, FRAG_FIGURE, 'figure'),
      shadow: program(gl, VERT, FRAG_SHADOW, 'shadow'),
      post: program(gl, VERT, FRAG_POST, 'post'),
    };
    this.tex = {
      glyph: texture(gl),
      grunge: texture(gl, { wrap: 'repeat' }),
      grain: texture(gl, { wrap: 'repeat' }),
      hero: texture(gl),
    };
    this.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.res = [1, 1];
    this.word = null;
    this.layout = null;
    this.parallax = { x: 0, y: 0 };
    this.figure = null;        // { el, w, h, box } from ./profile.png
    // exposed so the distressing can be dialled in against the reference art
    this.wear = 0.44;
    this.wearGain = 2.1;
    this.wearScale = 5.6;
  }

  async loadTextures({ grunge, grain }) {
    const [a, b] = await Promise.all([loadImage(grunge), loadImage(grain)]);
    upload(this.gl, this.tex.grunge, a);
    upload(this.gl, this.tex.grain, b);
  }

  /** ./profile.png, measured from its alpha; drawn silhouette if missing. */
  async loadFigure() {
    try {
      const img = await loadImage('./profile.png');
      this.figure = {
        el: img,
        w: img.naturalWidth,
        h: img.naturalHeight,
        box: alphaBox(img),
      };
    } catch {
      this.figure = fallbackFigure();
    }
    upload(this.gl, this.tex.hero, this.figure.el);
  }

  setWord(word) {
    this.word = word;
    upload(this.gl, this.tex.glyph, word.canvas);
  }

  resize(layout) {
    this.layout = layout;
    const { w, h, dpr } = layout;
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.res = [W, H];
    this.gl.viewport(0, 0, W, H);
  }

  // ---------------------------------------------------------------- drawing

  _quad(prog, rect, uv = [0, 0, 1, 1], skew = [0, 0], rot = 0) {
    const gl = this.gl;
    gl.uniform4f(prog.u.uRect, rect[0], rect[1], rect[2], rect[3]);
    gl.uniform2f(prog.u.uRes, this.res[0], this.res[1]);
    if (prog.u.uUV) gl.uniform4f(prog.u.uUV, uv[0], uv[1], uv[2], uv[3]);
    if (prog.u.uSkew) gl.uniform2f(prog.u.uSkew, skew[0], skew[1]);
    if (prog.u.uRot) gl.uniform1f(prog.u.uRot, rot);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Letter destination rect in device pixels. */
  letterRect(i) {
    const { word, dpr } = this.layout;
    const W = this.word;
    const s = (word.w * dpr) / W.ink.w;
    const L = W.letters[i];
    return [
      word.x * dpr + (L.x - W.ink.x) * s,
      word.y * dpr + (L.y - W.ink.y) * s,
      L.w * s,
      L.h * s,
    ];
  }

  render(state, time, clips) {
    if (!this.ok || !this.word || !this.layout || !this.figure) return;
    const gl = this.gl;
    const [W, H] = this.res;
    const dpr = this.layout.dpr;
    const aspect = W / H;
    gl.bindVertexArray(this.quad);

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const px = this.parallax.x;
    const py = this.parallax.y;
    const g = gait(time, this.walkBoost || 0, state.walkPhase);

    // ---- 1 plate --------------------------------------------------------
    {
      const p = this.progs.bg;
      gl.useProgram(p.p);
      gl.uniform1i(p.u.uGrain, bind(gl, this.tex.grain, 0));
      gl.uniform1f(p.u.uTime, time);
      gl.uniform1f(p.u.uEmber, state.ember);
      gl.uniform1f(p.u.uAspect, aspect);
      gl.uniform2f(p.u.uEmberAt, this.layout.ember.x, this.layout.ember.y);
      this._quad(p, [0, 0, W, H]);
    }

    // he is the nearest thing to camera, so under the pointer he travels
    // further than the wordmark behind him
    const heroSkew = [px * 30 * dpr, py * 18 * dpr];
    const geo = this._heroGeometry(state.hero, g);

    // ---- 2 letters ------------------------------------------------------
    {
      const p = this.progs.letter;
      gl.useProgram(p.p);
      gl.uniform1i(p.u.uGlyph, bind(gl, this.tex.glyph, 0));
      gl.uniform1i(p.u.uGrunge, bind(gl, this.tex.grunge, 1));
      // the diagonal crimson/emerald beam sweep across the gunmetal letters
      gl.uniform1f(p.u.uTime, time);
      // the distressed surface is sampled in SCREEN space so it reads as one
      // continuous worn sheet across all nine letters, not nine tiles
      gl.uniform2f(p.u.uGrungeScale, aspect * this.wearScale, this.wearScale);
      gl.uniform2f(p.u.uGrungeOffset, 0.12, 0.31);
      gl.uniform1f(p.u.uWear, this.wear);
      gl.uniform1f(p.u.uWearGain, this.wearGain);

      for (let i = 0; i < this.word.letters.length; i++) {
        const L = this.word.letters[i];
        const s = state.letters[i];
        if (s.opacity <= 0.001) continue;
        const r = this.letterRect(i);
        const lift = s.dy * r[3];
        gl.uniform1f(p.u.uOpacity, s.opacity);
        gl.uniform1f(p.u.uReveal, s.reveal);
        gl.uniform1f(p.u.uSoften, s.soften * 0.026 * (L.v1 - L.v0));
        gl.uniform1f(p.u.uEdgeLight, s.edge);
        this._quad(p, r, [L.u0, L.v0, L.u1 - L.u0, L.v1 - L.v0],
          [px * 14 * dpr, lift + py * 9 * dpr]);
      }
    }

    // ---- 3 + 4 the walking man, in front of the wordmark ----------------
    this._heroShadow(geo, state.hero, heroSkew, g);
    this._heroFigure(geo, state.hero, heroSkew, g, time);

    // ---- 5 post ---------------------------------------------------------
    {
      const p = this.progs.post;
      gl.useProgram(p.p);
      gl.uniform1i(p.u.uGrain, bind(gl, this.tex.grain, 0));
      gl.uniform1f(p.u.uTime, time);
      gl.uniform1f(p.u.uAmount, state.grain);
      gl.uniform1f(p.u.uAspect, aspect);
      gl.uniform1f(p.u.uFlash, state.flash);
      this._quad(p, [0, 0, W, H]);
    }
    gl.bindVertexArray(null);
  }

  /**
   * Where the figure lands, in device pixels.
   *
   * Anchored by the SUBJECT box measured from the portrait's alpha, so his
   * feet stay planted while the gait adds the stride bob and shoulder sway on
   * top of the timeline's walk-forward ramp.
   */
  _heroGeometry(st, g) {
    const fig = this.figure;
    if (!fig || st.opacity <= 0.001) return null;
    const dpr = this.layout.dpr;
    const { hero } = this.layout;
    const box = fig.box;
    const subH = Math.max(box[3] - box[1], 1e-3);
    const subCX = (box[0] + box[2]) * 0.5;

    const wantH = hero.h * dpr * st.scale;
    const quadH = wantH / subH;
    const quadW = quadH * (fig.w / fig.h);
    return {
      wantH,
      bob: g.bob * wantH,
      sway: g.sway * wantH,
      rect: [
        hero.cx * dpr - quadW * subCX,
        (hero.feet * dpr + st.dy * wantH) - quadH * box[3],
        quadW,
        quadH,
      ],
    };
  }

  /** His darkness, cast onto the wordmark he is standing in front of. */
  _heroShadow(geo, st, skew, g) {
    if (!geo) return;
    const gl = this.gl;
    const dpr = this.layout.dpr;
    const { hero } = this.layout;
    const p = this.progs.shadow;
    gl.useProgram(p.p);
    // the shadow answers the stride: heavier when he presses down, wider and
    // softer the instant a step lifts him, drifting with the sway
    const lift = -g.bob;
    const op = 0.46 * st.shadow * Math.max(0.25, 1 - lift * 9.0);
    gl.uniform1f(p.u.uOpacity, op);
    gl.uniform2f(p.u.uFalloff, 0.30 * (1 + Math.max(0, lift) * 1.6), 0.46);
    const sw = geo.wantH * 0.50 * (1 + Math.max(0, lift) * 0.5);
    const sh = geo.wantH * 0.60;
    this._quad(p, [hero.cx * dpr - sw / 2 + skew[0] * 0.55 + geo.sway * 0.5,
      hero.feet * dpr - sh + geo.bob * 0.6, sw, sh]);
  }

  _heroFigure(geo, st, skew, g, time) {
    if (!geo) return;
    const gl = this.gl;
    const p = this.progs.figure;
    gl.useProgram(p.p);
    gl.uniform1i(p.u.uClip, bind(gl, this.tex.hero, 0));
    gl.uniform1i(p.u.uGrunge, bind(gl, this.tex.grunge, 1));
    gl.uniform1i(p.u.uMask, bind(gl, this.tex.glyph, 2));
    gl.uniform1f(p.u.uUseMask, 0);
    gl.uniform4f(p.u.uMaskUV, 0, 0, 1, 1);
    gl.uniform1f(p.u.uOpacity, st.opacity);
    gl.uniform1f(p.u.uReveal, st.reveal);
    // his shoes dissolve into the dark: the photograph is framed to the thigh,
    // and the fade turns that crop into a deliberate stance in the void
    gl.uniform1f(p.u.uFeetFade, 0.065);
    gl.uniform1f(p.u.uTopFade, 0.012);
    gl.uniform1f(p.u.uExposure, 1.24 * g.exposure);
    gl.uniform1f(p.u.uLift, 1.35);
    // standing in front of a wall of red, the bounce onto his silhouette is
    // physically motivated - it is what ties him into the frame
    gl.uniform1f(p.u.uRimRed, 0.30);
    gl.uniform1f(p.u.uContrast, 1.13);
    gl.uniform1f(p.u.uDesat, 0.2);
    gl.uniform1f(p.u.uTime, time);
    gl.uniform1f(p.u.uTalk, g.talk);
    gl.uniform1f(p.u.uShimmer, g.shimmer + (st.flash || 0) * 1.6);
    // the portrait has no studio floor to kill - the gait fade handles the crop
    gl.uniform1f(p.u.uFloorY, 1.0);
    const { word, h } = this.layout;
    gl.uniform2f(p.u.uBand, word.y / h, (word.y + word.h) / h);
    // the articulated puppet: right leg (behind), left leg (in front), torso
    // with the swinging arm, then the head - which counter-bobs so his face
    // rides steady while the body works underneath it
    const R = [geo.rect[0] + geo.sway, geo.rect[1] + geo.bob,
      geo.rect[2], geo.rect[3]];
    const band = (v0, v1) =>
      [R[0], R[1] + R[3] * v0, R[2], R[3] * (v1 - v0)];
    window.__figRect = R;      // review hook: current figure rect + gait
    window.__figG = g;
    const uvBand = (v0, v1) => [0, v0, 1, v1 - v0];
    const set = (o) => {
      gl.uniform1f(p.u.uSeg, o.seg || 0);
      gl.uniform1f(p.u.uLeg, o.leg || 0);
      gl.uniform1f(p.u.uWalk, g.ph);
      gl.uniform1f(p.u.uWalkAmp, g.walkAmp);
      gl.uniform1f(p.u.uBuild, o.build ? 1 : 0);
      gl.uniform1f(p.u.uArmAmp, o.arm ? 0.05 * g.walkAmp : 0);
      gl.uniform2f(p.u.uHeadOff,
        o.head ? -0.60 * g.sway / 0.305 : 0,
        o.head ? -0.78 * g.bob / 0.305 : 0);
      gl.uniform1f(p.u.uHeadTilt,
        o.head ? -0.030 + g.lean * 0.45 : 0);
    };
    // back leg first, front leg over it; knee segments over their thighs
    const legs = [
      { seg: 2, leg: 1, v: [0.555, 0.755] },
      { seg: 3, leg: 1, v: [0.720, 1.000] },
      { seg: 2, leg: -1, v: [0.555, 0.755] },
      { seg: 3, leg: -1, v: [0.720, 1.000] },
    ];
    for (const L of legs) {
      set(L);
      this._quad(p, band(L.v[0], L.v[1]), uvBand(L.v[0], L.v[1]),
        skew, g.lean);
    }
    set({ torso: 1, build: 1, arm: 1 });
    gl.uniform1f(p.u.uBuild, 1);
    this._quad(p, band(0.215, 0.575), uvBand(0.215, 0.575), skew, g.lean);
    // head last: upright, chin up, counter-bobbed (no body lean on the face)
    set({ seg: 1, head: 1 });
    this._quad(p, band(0.0, 0.305), uvBand(0.0, 0.305), skew, 0);
  }
}
