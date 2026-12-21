// Card artwork for the floating 3D cards, rendered at runtime onto canvases.
//
// The reference shipped logo PNGs for its tool cards; this showcase has no
// external logo set to draw, so each card's face IS its identity: number,
// tag, title and a one-line descriptor, painted in the scene's own palette.
// Rendering here (rather than shipping ten more image files) keeps the whole
// scene procedural - one function, ten cards, zero assets.

export const CARD_ART = {
  vyaparsetu: {
    num: '01', tag: 'LIVE SYSTEM', title: 'VyaparSetu',
    sub: 'B2B MSME supplier matcher & GST invoicing',
    href: 'https://starrock7205-pixel.github.io/vyaparsetu/',
  },
  loomlink: {
    num: '02', tag: 'LIVE SYSTEM', title: 'LoomLink & Loom Dost',
    sub: 'Voice-first handloom commerce & GI provenance',
    href: 'https://starrock7205-pixel.github.io/Loom-Link-/',
  },
  ustaad: {
    num: '03', tag: 'LIVE SYSTEM', title: 'Ustaad AI',
    sub: 'Trilingual trade mentor, rate estimator & work card',
    href: 'https://starrock7205-pixel.github.io/ustaad-ai/',
  },
  bolkhata: {
    num: '04', tag: 'LIVE SYSTEM', title: 'BolKhata',
    sub: 'Voice-first kirana ledger · 23+ shopkeepers',
    href: 'https://starrock7205-pixel.github.io/bolkhata/',
  },
  paytmflow: {
    num: '05', tag: 'LIVE SYSTEM', title: 'Paytm Flow AI',
    sub: 'Autonomous payment routing · keyless OCR',
    href: 'https://starrock7205-pixel.github.io/Paytm-Flow-AI/',
  },
  evolve: {
    num: '06', tag: 'LIVE SYSTEM', title: 'Project Evolve × Snapdragon NPU',
    sub: '100% offline study parser & Socratic tutor',
    href: 'https://starrock7205-pixel.github.io/snapdragon-offline-agent/',
  },
  scanlens: {
    num: '07', tag: 'LIVE SYSTEM', title: 'ScanLens AI',
    sub: 'Barcode check-digit & nutrition scanner',
    href: 'https://starrock7205-pixel.github.io/-scanlens-ai/',
  },
  ambassador: {
    num: '08', tag: 'MILESTONE', title: 'Google Student Ambassador',
    sub: 'Age 17 · record selectee · 20+ communities',
    href: '',
  },
  kaggle: {
    num: '09', tag: 'RANKING', title: 'Google × Kaggle AI Agents',
    sub: '5-day challenge · worldwide rank 1250',
    href: '',
  },
  certs: {
    num: '10', tag: 'CERTIFIED', title: 'Accredible Certifications',
    sub: 'Google Analytics · Google Ads Search',
    href: '',
  },
};

const WHITE = '#f2e8dc';
const INK = '#de1b1c';
const GREY = '#a49ba6';

function spaced(g, text, x, y, spacing) {
  let cx = x;
  for (const ch of text) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + spacing;
  }
  return cx - x - spacing;
}

function wrap(g, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Paint one card face; `aspect` matches the card's world aspect. */
export function makeCardArt(name, aspect) {
  const data = CARD_ART[name] || { num: '', tag: '', title: name, sub: '' };
  const W = 768;
  const H = Math.round(W / aspect);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const pad = Math.round(W * 0.075);

  // number, top right, in the scene's crimson
  g.textAlign = 'right';
  g.fillStyle = INK;
  g.font = `700 ${Math.round(H * 0.24)}px Oswald, "Arial Narrow", sans-serif`;
  g.fillText(data.num, W - pad, pad + H * 0.20);

  // tag, top left, letterspaced
  g.textAlign = 'left';
  g.fillStyle = 'rgba(226, 138, 110, 0.9)';
  const tagSize = Math.max(15, Math.round(H * 0.075));
  g.font = `500 ${tagSize}px Oswald, "Arial Narrow", sans-serif`;
  spaced(g, data.tag, pad, pad + H * 0.085, tagSize * 0.24);

  // title, wrapped, white - sized so long names stay within three lines
  g.fillStyle = WHITE;
  const fit = (2 * (W - pad * 2 - H * 0.26)) / Math.max(1, 0.60 * data.title.length);
  const titleSize = Math.max(30, Math.min(Math.round(H * 0.155), Math.round(fit)));
  g.font = `700 ${titleSize}px Oswald, "Arial Narrow", sans-serif`;
  const titleLines = wrap(g, data.title, W - pad * 2 - H * 0.26);
  const lineH = titleSize * 1.08;
  let ty = pad + H * 0.36;
  for (const line of titleLines.slice(0, 3)) {
    g.fillText(line, pad, ty);
    ty += lineH;
  }

  // crimson accent rule under the title
  g.fillStyle = INK;
  g.fillRect(pad, ty - lineH * 0.42, Math.round(W * 0.16), Math.max(3, Math.round(H * 0.018)));

  // descriptor, wrapped, grey
  g.fillStyle = GREY;
  const subSize = Math.max(16, Math.round(H * 0.082));
  g.font = `400 ${subSize}px Oswald, "Arial Narrow", sans-serif`;
  const subLines = wrap(g, data.sub, W - pad * 2);
  let sy = ty + subSize * 1.2;
  for (const line of subLines.slice(0, 3)) {
    g.fillText(line, pad, sy);
    sy += subSize * 1.28;
  }

  return c;
}
