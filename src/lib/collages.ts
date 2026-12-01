import { generateClues, type CollagePuzzle, type CollageSection } from './picross.ts';
import { PALETTE, type PaletteKey } from './palette.ts';

// Masterpieces for the co-op mode: pixel-art versions of classic paintings,
// painted with a few contrasting palette colors and split into 10x10 puzzles.
// Run `npm run check-levels` after editing to verify every section.

type Painter = (x: number, y: number) => PaletteKey | '.';

const MODULE = 10;

function paint(id: string, name: string, modulesX: number, modulesY: number, painter: Painter): CollagePuzzle {
  const sections: CollageSection[] = [];
  for (let row = 0; row < modulesY; row++) {
    for (let col = 0; col < modulesX; col++) {
      const solution = Array.from({ length: MODULE }, (_, r) =>
        Array.from({ length: MODULE }, (_, c) => {
          const key = painter(col * MODULE + c, row * MODULE + r);
          return key === '.' ? null : PALETTE[key];
        })
      );
      sections.push({ row, col, solution, ...generateClues(solution) });
    }
  }
  return { id, type: 'collage', name, modulesX, modulesY, moduleSize: MODULE, sections };
}

const dist = (x1: number, y1: number, x2: number, y2: number) => Math.hypot(x1 - x2, y1 - y2);

// ---------- La Noche Estrellada (40x30) ----------
const starryNight: Painter = (x, y) => {
  // Cypress: a dark flame on the left, from the bottom to the top.
  const cypressHalf = (30 - y) * 0.16 + Math.sin(y * 1.3) * 0.7;
  if (y > 2 && Math.abs(x - 6) < cypressHalf) return 'D';

  // Village and hills at the bottom.
  const hill = 22 + Math.sin(x * 0.18) * 1.5 + Math.sin(x * 0.07 + 1) * 1.2;
  if (y >= hill) {
    const houses = [[16, 25], [20, 26], [24, 25], [28, 26], [32, 25]];
    for (const [hx, hy] of houses) {
      if (x >= hx && x <= hx + 2 && y >= hy && y <= hy + 2) return y === hy + 1 && x === hx + 1 ? 'Y' : 'W';
    }
    // Church spire.
    if (x === 22 && y >= 21 && y < 25) return 'W';
    return y < hill + 1.5 ? 'B' : 'N';
  }

  // Moon in the top right corner, with a glowing ring.
  const dMoon = dist(x, y, 35, 4);
  if (dMoon < 2.6) return dist(x, y, 36.2, 3.2) < 1.7 ? 'O' : 'Y';
  if (dMoon < 3.7) return 'O';

  // Stars with halos.
  const stars = [[12, 4], [22, 3], [28, 9], [16, 16], [33, 14], [8, 12]];
  for (const [sx, sy] of stars) {
    const d = dist(x, y, sx, sy);
    if (d < 1.2) return 'Y';
    if (d < 2.4) return 'C';
  }

  // The big swirl in the middle of the sky.
  const dx = x - 21;
  const dy = (y - 10) * 1.6;
  const radius = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  if (radius < 9) {
    const band = (radius - angle * 1.4 + 20) % 4.4;
    if (band < 1.1) return 'C';
    if (band < 2.4) return 'B';
    return 'N';
  }
  // Long wind streaks across the rest of the sky.
  const wave = Math.sin(x * 0.35 + y * 0.6) + Math.sin(x * 0.12 - y * 0.4);
  if (wave > 1.3) return 'C';
  if (wave > 0.4) return 'B';
  return 'N';
};

// ---------- La Gran Ola de Kanagawa (40x30) ----------
const greatWave: Painter = (x, y) => {
  const sea = 23 + Math.sin(x * 0.45) * 1.2;
  // The big wave: a hollow curling crest on the left whose base fills the bottom left.
  const cx = 13;
  const cy = 12;
  const d = dist(x, y, cx, cy);
  const angle = Math.atan2(y - cy, x - cx);
  const crest = d < 11.5 && d > 5 && !(angle > 0.35 && angle < 2.2);
  const base = x < cx && y > cy && d >= 5;
  if (crest || (base && y < sea + 4)) {
    // Foam claws along the outer edge of the crest.
    if (d > 10 && Math.sin(angle * 11) > 0) return '.';
    if (d > 8.5) return 'C';
    return d > 6.5 ? 'B' : 'N';
  }
  // Boat riding the swell.
  if (y >= 21 && y <= 22 && x >= 16 && x <= 22 && !(y === 21 && (x === 16 || x === 22))) return 'W';
  // Mount Fuji in the distance, with a snowy peak.
  const fujiTop = 16 + Math.abs(x - 30) * 0.9;
  if (y >= fujiTop && y < sea) return y < fujiTop + 1.5 ? '.' : 'N';
  // A second smaller wave on the right.
  const ds = dist(x, y, 35, 26);
  if (ds < 5.5 && y < 26) return ds > 4.4 ? '.' : ds > 2.6 ? 'B' : 'N';
  if (y >= sea) {
    if (Math.sin(x * 0.9 + y * 1.7) > 0.9) return '.';
    return Math.sin(x * 0.5 - y * 1.2) > 0.2 ? 'B' : 'N';
  }
  return 'T';
};

// ---------- La Mona Lisa (30x40) ----------
const monaLisa: Painter = (x, y) => {
  const faceCx = 15;
  const faceCy = 12;
  const inFace = ((x - faceCx) / 4.4) ** 2 + ((y - faceCy) / 5.8) ** 2 <= 1;
  const inHair = ((x - faceCx) / 6.4) ** 2 + ((y - faceCy + 0.5) / 7.3) ** 2 <= 1 || (y > 12 && y < 22 && Math.abs(x - faceCx) < 6.8 - (y - 12) * 0.12);
  const neck = y >= 17 && y <= 21 && Math.abs(x - faceCx) <= 2;
  const shoulders = y >= 20 && Math.abs(x - faceCx) < 6 + (y - 20) * 1.1;
  const chest = y >= 21 && y <= 24 && Math.abs(x - faceCx) <= 3 - (y - 21) * 0.5;
  const hands = y >= 31 && y <= 34 && x >= 10 && x <= 20 && !(y === 31 && (x < 12 || x > 18));

  if (inFace) {
    if (y === 11 && (x === 13 || x === 17)) return 'L'; // eyes
    if (y === 15 && x >= 14 && x <= 16) return 'W'; // the smile
    return 'T';
  }
  if (neck || chest) return 'T';
  if (hands) return 'T';
  if (inHair && y < 22) return 'L';
  if (shoulders) return 'D';

  // Landscape behind her: sky, distant mountains, greenery and a winding path.
  if (y < 6 - Math.sin(x * 0.5) * 0.8) return 'C';
  if (y < 12 + Math.sin(x * 0.4) * 1.5) return 'A';
  const path = Math.abs(x - (4 + Math.sin(y * 0.4) * 2.2)) < 1.1;
  if (path && y < 24) return 'O';
  if (x > 22 && y > 13 && y < 20 && Math.abs(x - 25 - (y - 13) * 0.3) < 0.8) return 'W'; // bridge
  return (x + y) % 7 === 0 ? 'G' : y > 30 ? 'W' : 'G';
};

// ---------- El Grito (30x40) ----------
const scream: Painter = (x, y) => {
  // The figure: a skull-like head held between its hands, dark swaying body.
  const head = ((x - 15) / 3.3) ** 2 + ((y - 24) / 4.3) ** 2 <= 1;
  if (head) {
    if (y === 23 && (x === 14 || x === 16)) return 'L'; // eyes
    if ((y === 26 || y === 27) && x === 15) return 'L'; // screaming mouth
    return 'T';
  }
  const hand = (y >= 22 && y <= 27) && (x === 11 || x === 19);
  if (hand) return 'T';
  const sway = Math.sin(y * 0.35) * 0.8;
  if (y >= 28 && Math.abs(x - 15 - sway) < 2.5 + (y - 28) * 0.3) return 'L';
  if (y >= 26 && y < 28 && (x === 12 || x === 18)) return 'L'; // arms

  // The bridge: a railing that runs from the bottom right up to the left.
  const rail = 17 + x * 0.45;
  if (Math.abs(y - rail) < 0.8) return 'L';
  if (y > rail) return 'W';

  // Burning sky above a wavy horizon.
  const horizon = 13 + Math.sin(x * 0.3) * 1.5;
  if (y < horizon) {
    const band = (y + Math.sin(x * 0.35) * 2 + 20) % 6;
    return band < 2 ? 'R' : band < 4 ? 'O' : 'Y';
  }
  // Hills on the left, the swirling fjord on the right.
  if (x < 11 + Math.sin(y * 0.6) * 1.5) return 'D';
  return Math.sin(x * 0.5 + y * 0.9) > 0 ? 'B' : 'C';
};

// ---------- La joven de la perla (30x40) ----------
const pearlGirl: Painter = (x, y) => {
  // Yellow cloth hanging from the back of the turban.
  if (y >= 9 && y <= 24 && x >= 20 && x <= 23 - Math.max(0, y - 18) * 0.5) return 'Y';
  // Blue turban wrapped around the top of the head.
  if (((x - 14) / 8) ** 2 + ((y - 10) / 5) ** 2 <= 1 && y <= 13) return 'B';
  // Face.
  if (((x - 12) / 5) ** 2 + ((y - 19) / 6.5) ** 2 <= 1) {
    if (y === 17 && (x === 10 || x === 14)) return 'L'; // eyes
    if (y === 22 && x >= 11 && x <= 13) return 'R'; // lips
    return 'T';
  }
  // The pearl: an empty (white) dot under the ear.
  if (dist(x, y, 17, 23) < 1.2) return '.';
  // White collar and brown jacket.
  if (y >= 26) {
    const half = 7 + (y - 26) * 0.6;
    if (Math.abs(x - 14) < half) {
      if (y <= 27 && x >= 8 && x <= 15) return '.';
      return 'W';
    }
  }
  return 'L';
};

// ---------- Los Girasoles (30x40) ----------
const sunflowers: Painter = (x, y) => {
  const flowers = [[8, 7], [16, 5], [23, 9], [5, 15], [13, 13], [21, 17], [10, 21]];
  for (const [fx, fy] of flowers) {
    const d = dist(x, y, fx, fy);
    if (d < 1.6) return 'W'; // seeds
    if (d < 3.4) return 'Y'; // petals
  }
  // Vase with a blue stripe, standing on an orange table.
  const vaseHalf = y >= 24 && y <= 35 ? 4 + Math.sin((y - 24) * 0.28) * 2 : -1;
  if (Math.abs(x - 15) < vaseHalf) return y === 29 ? 'B' : 'O';
  if (y >= 34) return 'R';
  // Stems from the flowers down into the vase.
  for (const [fx, fy] of flowers) {
    if (y > fy + 3 && y < 25) {
      const sx = fx + (15 - fx) * ((y - fy) / (25 - fy));
      if (Math.abs(x - sx) < 0.6) return 'D';
    }
  }
  return 'C';
};

export const COLLAGES: CollagePuzzle[] = [
  paint('starry_night', 'La Noche Estrellada', 4, 3, starryNight),
  paint('great_wave', 'La Gran Ola', 4, 3, greatWave),
  paint('mona_lisa', 'La Mona Lisa', 3, 4, monaLisa),
  paint('the_scream', 'El Grito', 3, 4, scream),
  paint('pearl_girl', 'La joven de la perla', 3, 4, pearlGirl),
  paint('sunflowers', 'Los Girasoles', 3, 4, sunflowers),
];
