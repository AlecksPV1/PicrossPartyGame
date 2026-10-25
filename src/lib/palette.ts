// Curated palette for levels. Every pair of colors used together in a puzzle
// must be easy to tell apart; `checkContrast` enforces it with CIEDE2000.
export const PALETTE = {
  R: '#e53935', // rojo
  O: '#fb8c00', // naranja
  Y: '#fdd835', // amarillo
  G: '#43c04a', // verde
  D: '#1b6b3a', // verde oscuro
  C: '#4fc3f7', // celeste
  B: '#1e5fd6', // azul
  N: '#1a2560', // azul marino
  P: '#9c27b0', // morado
  K: '#ff80b5', // rosa
  W: '#8d5524', // café
  T: '#f7c99b', // piel / arena
  L: '#26262e', // negro
  A: '#848b9c', // gris
  M: '#8b1e3f', // vino
} as const;

export type PaletteKey = keyof typeof PALETTE;

// Empty cells are drawn on this background, so filled colors must stand out from it.
export const BOARD_BG = '#ffffff';

export const MIN_DELTA_E = 22;
export const MIN_DELTA_E_BG = 20;

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToLab([r, g, b]: [number, number, number]): [number, number, number] {
  const lin = (v: number) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

export function deltaE2000(hex1: string, hex2: string): number {
  const [L1, a1, b1] = rgbToLab(hexToRgb(hex1));
  const [L2, a2, b2] = rgbToLab(hexToRgb(hex2));
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = a1 * (1 + G);
  const a2p = a2 * (1 + G);
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const hue = (a: number, b: number) => {
    if (a === 0 && b === 0) return 0;
    const v = Math.atan2(b, a) / rad;
    return v < 0 ? v + 360 : v;
  };
  const h1p = hue(a1p, b1);
  const h2p = hue(a2p, b2);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lbp = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hbp += h1p + h2p < 360 ? 360 : -360;
    hbp /= 2;
  }
  const T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad)
    + 0.32 * Math.cos((3 * hbp + 6) * rad) - 0.2 * Math.cos((4 * hbp - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const Sc = 1 + 0.045 * Cbp;
  const Sh = 1 + 0.015 * Cbp * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh));
}

/** Returns a description of every color pair that is too similar; empty when all is fine. */
export function checkContrast(colors: string[], bg: string = BOARD_BG): string[] {
  const problems: string[] = [];
  for (let i = 0; i < colors.length; i++) {
    const dBg = deltaE2000(colors[i], bg);
    if (dBg < MIN_DELTA_E_BG) problems.push(`${colors[i]} vs fondo: ${dBg.toFixed(1)}`);
    for (let j = i + 1; j < colors.length; j++) {
      const d = deltaE2000(colors[i], colors[j]);
      if (d < MIN_DELTA_E) problems.push(`${colors[i]} vs ${colors[j]}: ${d.toFixed(1)}`);
    }
  }
  return problems;
}

/** Picks `count` random palette colors that are all distinct from each other. */
export function pickDistinctColors(count: number, pool: string[] = Object.values(PALETTE)): string[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const picked: string[] = [];
    for (const color of shuffled) {
      if (checkContrast([...picked, color]).length === 0) picked.push(color);
      if (picked.length === count) return picked;
    }
  }
  return pool.slice(0, count);
}

const PALETTE_LAB = Object.values(PALETTE).map((hex) => ({ hex, lab: rgbToLab(hexToRgb(hex)) }));

/** Closest palette color to an RGB value (Euclidean distance in Lab, fast enough per pixel). */
export function nearestPaletteColor(r: number, g: number, b: number): string {
  const [L, A, B] = rgbToLab([r, g, b]);
  let best = PALETTE_LAB[0];
  let bestD = Infinity;
  for (const entry of PALETTE_LAB) {
    const d = (entry.lab[0] - L) ** 2 + (entry.lab[1] - A) ** 2 + (entry.lab[2] - B) ** 2;
    if (d < bestD) { bestD = d; best = entry; }
  }
  return best.hex;
}
