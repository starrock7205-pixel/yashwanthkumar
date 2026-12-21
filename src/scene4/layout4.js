// Scene four's geometry — an amphitheatre of seven live systems, placed in
// the reference frame (1600x900). The room plate, the floor circle and the
// overhead ring live at fixed frame coordinates (see tools/gen_plates.py);
// fitCover() maps the frame onto the viewport the way the plate shader does
// (cover: fill, centre-anchored), so the DOM cards and the canvas can never
// drift apart.

export const FRAME = [1600, 900];

export const CARDS = [
  { id: 'vyaparsetu', title: 'VyaparSetu',
    sub: 'B2B MSME supplier matcher & GST invoicing',
    live: 'https://starrock7205-pixel.github.io/vyaparsetu/',
    code: 'https://github.com/starrock7205-pixel/vyaparsetu',
    box: [535, 84, 530, 310], depth: 0.75,
    tint: [0.36, 0.30, 0.28] },
  { id: 'loomlink', title: 'LoomLink & Loom Dost',
    sub: 'Voice-first handloom commerce & GI provenance',
    live: 'https://starrock7205-pixel.github.io/Loom-Link-/',
    code: 'https://github.com/starrock7205-pixel/Loom-Link-',
    box: [95, 235, 385, 250], depth: 0.90,
    tint: [0.30, 0.33, 0.38] },
  { id: 'ustaad', title: 'Ustaad AI',
    sub: 'Trilingual trade mentor, rate estimator & work card',
    live: 'https://starrock7205-pixel.github.io/ustaad-ai/',
    code: 'https://github.com/starrock7205-pixel/ustaad-ai',
    box: [1120, 165, 400, 260], depth: 0.85,
    tint: [0.34, 0.31, 0.36] },
  { id: 'bolkhata', title: 'BolKhata',
    sub: 'Voice-first kirana ledger · Zero-Mutation Shield · 23+ shops',
    live: 'https://starrock7205-pixel.github.io/bolkhata/',
    code: 'https://youtube.com/shorts/87bdx4yWMd8?si=2xxNZLuEamHj70U5',
    box: [150, 480, 345, 230], depth: 0.55,
    tint: [0.38, 0.28, 0.24] },
  { id: 'paytmflow', title: 'Paytm Flow AI',
    sub: 'Autonomous payment routing · keyless OCR',
    live: 'https://starrock7205-pixel.github.io/Paytm-Flow-AI/',
    code: 'https://drive.google.com/file/d/1mLGqiOMRUsWrE2rnhkDK5hJ_7IklQ5pl/view?usp=drive_link',
    box: [1105, 470, 355, 235], depth: 0.50,
    tint: [0.33, 0.34, 0.30] },
  { id: 'scanlens', title: 'ScanLens AI',
    sub: 'Barcode check-digit validator · OpenFoodFacts + OCR scanner',
    live: 'https://starrock7205-pixel.github.io/-scanlens-ai/',
    code: 'https://github.com/starrock7205-pixel/-scanlens-ai',
    box: [430, 640, 300, 200], depth: 0.20,
    tint: [0.30, 0.35, 0.33] },
  { id: 'evolve', title: 'Project Evolve × Snapdragon NPU',
    sub: 'Offline study parser · DAG visualizer · Socratic tutor',
    live: 'https://starrock7205-pixel.github.io/snapdragon-offline-agent/',
    code: 'https://github.com/starrock7205-pixel/snapdragon-offline-agent',
    box: [870, 630, 310, 205], depth: 0.15,
    tint: [0.40, 0.30, 0.26] },
];

// the central figure: crop box in frame px (his lighting is baked in)
export const PERSON = { x: 700, y: 452, w: 200, h: 267 };

// the floor's lit ellipses (centre x, centre y, rx, ry) and the overhead ring,
// used by the live glints the canvas draws over the baked plate
export const FLOOR_OUT = [798, 735, 372, 80];
export const FLOOR_IN = [798, 741, 240, 57];
export const RING = [802, 34, 392, 148];

/** Cover-fit the reference frame onto a viewport. */
export function fitCover(w, h) {
  const s = Math.max(w / FRAME[0], h / FRAME[1]);
  return { s, ox: (w - FRAME[0] * s) / 2, oy: (h - FRAME[1] * s) / 2 };
}

// --------------------------------------------------------------------------
// Portrait is a recomposition, not a crop: cover-fitting a 16:9 amphitheatre
// to a phone leaves only the centre quarter on screen. The plate still cover-
// fits (floor, circle and haze survive centred), and the seven cards restack
// into a column around the figure, who holds the centre. Entries: card index
// -> centre x/y (viewport fractions), width (vw fraction).
// --------------------------------------------------------------------------
export const PORTRAIT = new Map([
  [0, { cx: 0.50, cy: 0.215, w: 0.74 }],   // hero, up top
  [1, { cx: 0.245, cy: 0.375, w: 0.41 }],
  [2, { cx: 0.755, cy: 0.375, w: 0.41 }],
  [3, { cx: 0.235, cy: 0.515, w: 0.40 }],
  [4, { cx: 0.765, cy: 0.515, w: 0.40 }],
  [5, { cx: 0.27, cy: 0.655, w: 0.42 }],
  [6, { cx: 0.73, cy: 0.655, w: 0.42 }],
]);
