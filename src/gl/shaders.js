// GLSL for the hero compositor.
//
// The figure is ./profile.png: a still RGBA portrait whose subject box is
// measured from its alpha channel. Everything alive about him - the stride
// bob, the shoulder sway, the micro head tilt while he talks, the chest
// breathing, the beat-synced rim shimmer - is generated here and in
// stage.js, so a single photograph walks and speaks without a video file.

export const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;          // unit quad 0..1
uniform vec4 uRect;                        // x, y, w, h in pixels
uniform vec2 uRes;
uniform vec4 uUV;                          // sub-rect in the source texture
uniform vec2 uSkew;                        // parallax / drift offset in pixels
uniform float uRot;                        // lean, radians, around the feet
uniform float uSeg;                        // 0 torso, 1 head, 2 thigh, 3 shin
uniform float uLeg;                        // -1 left half, +1 right half, 0 none
uniform float uWalk;                       // stride phase, radians
uniform float uWalkAmp;                    // stride power 0..1
uniform float uBuild;                      // shoulder breadth 0..1
uniform float uArmAmp;                     // hanging-arm swing power
uniform vec2  uHeadOff;                    // head counter-bob, local units
uniform float uHeadTilt;                   // chin-up tilt about the neck
out vec2 vUV;
out vec2 vLocal;
out vec2 vScreen;

// rotate p around q by ang (2D, y down)
vec2 rot2(vec2 p, vec2 q, float ang){
  vec2 d = p - q;
  float c = cos(ang), s = sin(ang);
  return q + vec2(d.x * c - d.y * s, d.x * s + d.y * c);
}

void main(){
  vec2 a = aPos;
  vec2 uv = uUV.xy + aPos * uUV.zw;        // true position on the portrait

  // ---- build: broader shoulders and chest, a fighter's frame -------------
  if(uBuild > 0.0){
    float sh = smoothstep(0.48, 0.57, a.y) * (1.0 - smoothstep(0.72, 0.84, a.y));
    a.x = 0.5 + (a.x - 0.5) * (1.0 + 0.05 * uBuild * sh);
  }

  // ---- the hanging arm: swings from the shoulder, opposite the leg -------
  // a smooth column shear - continuous with the torso, so no seam can open
  if(uArmAmp > 0.0){
    float col = 1.0 - smoothstep(0.32, 0.40, uv.x);      // the arm column
    float fromShoulder = smoothstep(0.30, 0.42, uv.y);   // anchored at the top
    float swing = sin(uWalk + 3.14159265);               // opposite phase
    a.x += col * fromShoulder * swing * uArmAmp;
  }

  // ---- legs: thigh and shin as real joints -------------------------------
  if(uSeg >= 2.0){
    float side = uLeg;
    float ph = uWalk + (side > 0.0 ? 3.14159265 : 0.0);
    float c = 0.5 - 0.5 * cos(ph);          // 0 at home .. 1 crossed over
    float lift = max(0.0, -sin(ph));        // swing-back air time
    // the stride ramps in from the hip, so the pelvis stays put
    float w = smoothstep(0.555, 0.735, uv.y);
    a.x += -side * 0.10 * c * uWalkAmp * w;

    if(uSeg > 2.5){                          // shin: knee flex + foreshorten
      float flex = pow(lift, 0.8);
      vec2 kp = (vec2(side < 0.0 ? 0.415 : 0.505, 0.735) - uUV.xy) / uUV.zw;
      a.y = kp.y + (a.y - kp.y) * (1.0 - 0.22 * flex * uWalkAmp);
      a = rot2(a, kp, side * 0.16 * flex * uWalkAmp);      // foot hangs inward
    }
    // the whole leg lifts from the hip when it leaves the floor
    if(lift > 0.0){
      float hipL = (0.565 - uUV.y) / uUV.w;
      a.y = hipL + (a.y - hipL) * (1.0 - 0.07 * lift * uWalkAmp);
    }
  }

  // ---- head: counter-bobs with the body so the face stays steady ---------
  if(uSeg > 0.5 && uSeg < 1.5){
    a += uHeadOff;
    vec2 np = (vec2(0.445, 0.30) - uUV.xy) / uUV.zw;      // neck pivot
    a = rot2(a, np, uHeadTilt);
  }

  // the whole body rocks about the feet - the strut; every band computes the
  // same floor point from uUV, so the layers rock as one figure
  if(uRot != 0.0){
    float feetY = (1.0 - uUV.y) / max(uUV.w, 1e-4);
    a = rot2(a, vec2(0.5, feetY), uRot);
  }

  vLocal = a;
  vUV = uv;
  vec2 px = uRect.xy + a * uRect.zw + uSkew;
  vScreen = px / uRes;
  vec2 clip = vec2(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}`;

// --------------------------------------------------------------------------
// Background: not a flat fill. A flat #000 reads as "screen off"; the reference
// art has a faint mottled black, so the plate gets a low-amplitude texture, a
// deep vignette and a slow red ember behind the wordmark.
// --------------------------------------------------------------------------
export const FRAG_BG = `#version 300 es
precision highp float;
in vec2 vScreen;
uniform sampler2D uGrain;
uniform vec2 uRes;
uniform float uTime;
uniform float uEmber;      // 0..1 glow behind the type
uniform vec2  uEmberAt;    // normalised centre
uniform float uAspect;
out vec4 frag;

void main(){
  vec2 p = vScreen;
  float g = texture(uGrain, p * (uRes / 512.0) * 0.6 + vec2(uTime * 0.004, 0.0)).r;

  vec3 col = vec3(0.008, 0.008, 0.010);
  col += (g - 0.5) * 0.035;                       // mottled plate

  vec2 d = (p - uEmberAt) * vec2(uAspect, 1.0);
  float ember = exp(-dot(d, d) * 2.4);
  col += vec3(0.115, 0.012, 0.014) * ember * uEmber;

  vec2 v = (p - 0.5) * vec2(uAspect, 1.0);
  float vig = 1.0 - smoothstep(0.38, 1.15, length(v));
  col *= mix(0.35, 1.0, vig);

  frag = vec4(col, 1.0);
}`;

// --------------------------------------------------------------------------
// Letter: glyph coverage from the word atlas, surfaced as a brushed gunmetal
// plate (#27272F) with two light beams — crimson #FF2A54 leading, emerald
// #10B981 trailing — sweeping the whole wordmark on one diagonal sheet, and
// revealed by a directional dissolve rather than a plain opacity fade.
// --------------------------------------------------------------------------
export const FRAG_LETTER = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vLocal;
in vec2 vScreen;
uniform sampler2D uGlyph;
uniform sampler2D uGrunge;
uniform vec2  uGrungeScale;
uniform vec2  uGrungeOffset;
uniform float uOpacity;
uniform float uReveal;      // 0..1 dissolve
uniform float uSoften;      // simulated defocus while materialising
uniform float uEdgeLight;
uniform float uWear;        // how distressed the paint is
uniform float uWearGain;    // contrast of the wear pattern
uniform float uTime;        // drives the beam sweep
out vec4 frag;

// Directional smear along the axis the letter is travelling. Blurring in x too
// would sample the NEIGHBOURING letter out of the shared atlas and ghost it into
// this one; a vertical-only smear is also the honest read of a rising object.
float glyph(vec2 uv, float r){
  if(r < 0.0002) return texture(uGlyph, uv).r;
  float a = texture(uGlyph, uv).r * 0.30;
  a += texture(uGlyph, uv + vec2(0.0,  r      )).r * 0.20;
  a += texture(uGlyph, uv + vec2(0.0, -r      )).r * 0.20;
  a += texture(uGlyph, uv + vec2(0.0,  r * 2.1)).r * 0.15;
  a += texture(uGlyph, uv + vec2(0.0, -r * 2.1)).r * 0.15;
  return a;
}

void main(){
  float cov = glyph(vUV, uSoften);
  if(cov <= 0.001) discard;

  // Two octaves of the same worn plate: a coarse one for blotching and abrasion,
  // a fine one for the scratches. Sampled in SCREEN space, so it reads as one
  // continuous distressed sheet lying across the whole wordmark.
  vec2 gu = vScreen * uGrungeScale + uGrungeOffset;
  float tex = texture(uGrunge, gu).r;
  float tex2 = texture(uGrunge, gu * 3.1 + vec2(0.37, 0.11)).r;
  float wear = mix(tex, tex2, 0.42);
  wear = clamp((wear - 0.5) * uWearGain + 0.5, 0.0, 1.0);

  // brushed gunmetal: a vertical sheen bracketing #27272F — darker at the
  // baseline, lifting toward the cap line like a milled plate
  vec3 metal = mix(vec3(0.098, 0.098, 0.122), vec3(0.224, 0.224, 0.271),
                   pow(1.0 - clamp(vLocal.y, 0.0, 1.0), 0.9));
  // the wear still bites: scratches drop the plate toward near-black metal
  vec3 col = metal * mix(1.0 - uWear, 1.0 + uWear * 0.55, wear);
  col = mix(col, metal * 0.30,
            smoothstep(0.30, 0.02, wear) * uWear * 1.2);

  // two light beams sweep the wordmark on ONE diagonal sheet in screen space
  // (so they cross the letter gaps as a single beam): crimson #FF2A54 leading,
  // emerald #10B981 trailing half a cycle behind, both catching on the wear
  float d = (vScreen.x + vScreen.y) * 0.5;
  float g1 = (d - fract(uTime * 0.05)) * 8.5;
  float g2 = (d - fract(uTime * 0.05 + 0.55)) * 8.5;
  float beamC = exp(-g1 * g1);
  float beamE = exp(-g2 * g2);
  float haloC = exp(-g1 * g1 * 0.12);
  float haloE = exp(-g2 * g2 * 0.12);
  float bite = 0.62 + wear * 0.55;
  col += vec3(1.000, 0.165, 0.329) * (beamC * 0.85 + haloC * 0.14) * bite;
  col += vec3(0.063, 0.725, 0.506) * (beamE * 0.62 + haloE * 0.11) * bite;

  // a hair of lift along the top of each stroke, as if lit from above
  float lift = smoothstep(0.0, 0.22, 1.0 - vLocal.y);
  col += vec3(0.42, 0.45, 0.55) * lift * uEdgeLight * 0.30;

  // dissolve: threshold the texture so the letter emerges in flecks rather than
  // fading uniformly. n is the "appears last" field - low n surfaces first, so
  // the letter builds from its base upward through the worn grain.
  float n = wear * 0.55 + vLocal.y * 0.45;
  float m = clamp((uReveal * 1.4 - n) / 0.4, 0.0, 1.0);
  float a = cov * uOpacity * m;

  frag = vec4(col * a, a);
}`;

// --------------------------------------------------------------------------
// Figure: unpack colour+matte, grade it into the scene, optionally clip it to a
// glyph so the person genuinely lives inside a letter.
// --------------------------------------------------------------------------
export const FRAG_FIGURE = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vLocal;
in vec2 vScreen;
uniform sampler2D uClip;      // straight RGBA portrait (./profile.png)
uniform sampler2D uGrunge;
uniform sampler2D uMask;      // glyph coverage, when clipping into a letter
uniform vec4  uMaskUV;
uniform float uUseMask;
uniform float uOpacity;
uniform float uReveal;
uniform float uFeetFade;      // dissolve the photo's cut edge at his shoes
uniform float uTopFade;
uniform float uExposure;      // ramps out of the void during the walk-in
uniform float uLift;          // shadow lift toward cool blue
uniform float uRimRed;        // bounce from the red typography
uniform float uContrast;
uniform float uDesat;
uniform float uTime;
uniform float uTalk;          // life 0..1: head tilt + breathing amount
uniform float uShimmer;       // ambient beat, drives the rim sweep
uniform float uLeg;         // 0 torso, -1 left leg, +1 right leg (mask)
uniform float uFloorY;        // frame-space start of the glossy-floor band
uniform vec2  uBand;          // wordmark cap-top / baseline in screen space
out vec4 frag;

// straight-alpha sample; the portrait's own pixels, no packing
vec4 sampleClip(vec2 uv){
  if(uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  return texture(uClip, uv);
}

void main(){
  // ---- living warp: a photograph that never freezes -----------------------
  // micro head tilt: shear the top of the figure side to side, as if he is
  // nodding along to his own words
  vec2 uv = vUV;
  float head = smoothstep(0.34, 0.02, vUV.y);
  float talk = uTalk * (0.55 * sin(uTime * 2.6) + 0.45 * sin(uTime * 4.1 + 1.9));
  uv.x += head * talk * 0.0075;
  uv.y += head * uTalk * 0.0016 * sin(uTime * 3.3 + 0.8);
  // chest breathing: a slow horizontal swell around the chest line
  float chest = exp(-pow((vUV.y - 0.46) * 5.2, 2.0));
  float breath = sin(uTime * 0.55) * uTalk;
  uv.x = (uv.x - 0.5) * (1.0 + chest * breath * 0.012) + 0.5;

  vec4 s = sampleClip(uv);
  float a = s.a;
  if(a <= 0.004) discard;
  // puppet split: each leg layer keeps only its own half of the photograph
  // (soft edge so the seam never jaggies against the dark trousers)
  if(uLeg < 0.0) a *= 1.0 - smoothstep(0.452, 0.464, vUV.x);
  else if(uLeg > 0.0) a *= smoothstep(0.452, 0.464, vUV.x);
  if(a <= 0.004) discard;
  vec3 col = s.rgb;                     // straight alpha: colour as shot

  // --- grade -------------------------------------------------------------
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, 1.0 - uDesat);
  col = (col - 0.5) * uContrast + 0.5;
  col *= uExposure;
  col += vec3(0.010, 0.014, 0.030) * uLift * (1.0 - smoothstep(0.0, 0.5, l));

  // --- rim: edge from the matte's own alpha gradient ---------------------
  // sampling the gradient means the highlight rides his real outline instead
  // of a guessed edge band, whatever the pose does this frame
  vec2 texel = vec2(1.0) / vec2(textureSize(uClip, 0));
  float ax = texture(uClip, vec2(uv.x + texel.x, uv.y)).a
           - texture(uClip, vec2(uv.x - texel.x, uv.y)).a;
  float ay = texture(uClip, vec2(uv.x, uv.y + texel.y)).a
           - texture(uClip, vec2(uv.x, uv.y - texel.y)).a;
  vec2 n = vec2(-ax, -ay);
  float edge = length(n);
  if(edge > 0.001){
    vec2 nn = normalize(n);
    // keyed off where the WORDMARK sits behind him: a red edge on his shins,
    // below the baseline where there is only blackness, reads as a fault
    float behindType = smoothstep(uBand.x - 0.04, uBand.x + 0.03, vScreen.y)
                     * (1.0 - smoothstep(uBand.y - 0.02, uBand.y + 0.05, vScreen.y));
    float key = clamp(dot(nn, normalize(vec2(0.35, -0.94))), 0.0, 1.0);
    // static crimson key from the wordmark's bounce
    col += vec3(0.80, 0.10, 0.11) * uRimRed * edge * mix(0.10, 1.0, behindType);
    // a hot crimson sweep travels across him, synced to the ambient beat
    float sweep = fract(uTime * 0.14);
    float band = exp(-pow((vUV.x - sweep) * 5.5, 2.0));
    col += vec3(1.0, 0.24, 0.15) * uShimmer * band * edge * mix(0.25, 1.0, behindType);
    // emerald counter-shimmer, quieter, half a phase behind
    float band2 = exp(-pow((vUV.x - fract(sweep + 0.5)) * 7.0, 2.0));
    col += vec3(0.10, 0.85, 0.52) * uShimmer * band2 * edge * 0.55;
    // directional shoulder lobe so the rim never wraps the whole outline
    col += vec3(0.95, 0.18, 0.15) * pow(key, 9.0) * edge * 1.5 * uShimmer;
  }

  col = max(col, vec3(0.0));

  // --- coverage ----------------------------------------------------------
  if(uUseMask > 0.5){
    vec2 mu = uMaskUV.xy + vLocal * uMaskUV.zw;
    a *= texture(uMask, mu).r;
  }
  // his shoes dissolve into the dark: the photograph is framed to the thigh,
  // and the fade is what turns that crop into a deliberate stance in the void
  a *= smoothstep(0.0, uFeetFade, 1.0 - vUV.y);
  a *= smoothstep(0.0, uTopFade, vUV.y);

  if(uFloorY < 1.0 && vUV.y > uFloorY){
    float depth = clamp((vUV.y - uFloorY) / max(1.0 - uFloorY, 1e-3), 0.0, 1.0);
    a *= mix(1.0, smoothstep(0.40, 0.82, a), min(depth * 1.6, 1.0));
    col *= mix(1.0, 0.10, smoothstep(0.0, 0.95, depth));
  }

  float n2 = texture(uGrunge, vUV * vec2(1.7, 0.9) + vec2(0.13, 0.41)).r;
  float field = n2 * 0.45 + (1.0 - vUV.y) * 0.55;      // surfaces feet-first
  a *= clamp((uReveal * 1.4 - field) / 0.4, 0.0, 1.0) * uOpacity;

  frag = vec4(col * a, a);
}`;

// --------------------------------------------------------------------------
// Contact shadow. The single cheapest thing that stops a keyed figure looking
// pasted on: some darkness that belongs to him, falling on what is behind him.
// --------------------------------------------------------------------------
export const FRAG_SHADOW = `#version 300 es
precision highp float;
in vec2 vLocal;
uniform float uOpacity;
uniform vec2  uFalloff;   // horizontal, vertical softness
out vec4 frag;
void main(){
  vec2 d = (vLocal - vec2(0.5, 1.0)) / uFalloff;
  float a = exp(-dot(d, d) * 3.0) * uOpacity;
  frag = vec4(0.0, 0.0, 0.0, clamp(a, 0.0, 1.0));
}`;

// --------------------------------------------------------------------------
// Final pass: grain, a breath of bloom on the reds, and the vignette.
// --------------------------------------------------------------------------
export const FRAG_POST = `#version 300 es
precision highp float;
in vec2 vScreen;
uniform sampler2D uGrain;
uniform vec2 uRes;
uniform float uTime;
uniform float uAmount;
uniform float uAspect;
uniform float uFlash;
out vec4 frag;
void main(){
  vec2 p = vScreen;
  vec2 jitter = vec2(fract(sin(uTime * 12.9898) * 43758.5453),
                     fract(sin(uTime * 78.233) * 12345.6789));
  float g = texture(uGrain, p * (uRes / 512.0) + jitter).r - 0.5;
  vec2 v = (p - 0.5) * vec2(uAspect, 1.0);
  float vig = smoothstep(0.42, 1.2, length(v));
  vec3 col = vec3(g * uAmount);
  col += vec3(0.085, 0.008, 0.011) * uFlash;
  frag = vec4(col, vig * 0.55 + uFlash * 0.1);
}`;
