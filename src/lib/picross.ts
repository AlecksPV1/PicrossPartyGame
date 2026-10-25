import { PALETTE, pickDistinctColors, type PaletteKey } from './palette.ts';
import { solveByLogic } from './solver.ts';

export type CellColor = string | null; // Hex color string or null for empty
export type PuzzleGrid = CellColor[][];

export interface Clue {
  count: number;
  color: string;
}

export interface PicrossPuzzle {
  id: string;
  name: string;
  width: number;
  height: number;
  solution: PuzzleGrid;
  rowClues: Clue[][];
  colClues: Clue[][];
}

export interface CollageSection {
  row: number;
  col: number;
  solution: PuzzleGrid;
  rowClues: Clue[][];
  colClues: Clue[][];
}

export interface CollagePuzzle {
  id: string;
  type: 'collage';
  name: string;
  modulesX: number;
  modulesY: number;
  moduleSize: number;
  sections: CollageSection[];
}

/** Clues for a single row or column. */
export function lineClues(cells: CellColor[]): Clue[] {
  const clues: Clue[] = [];
  let prev: CellColor = null;
  for (const cell of cells) {
    if (cell && cell === prev) clues[clues.length - 1].count++;
    else if (cell) clues.push({ count: 1, color: cell });
    prev = cell;
  }
  return clues;
}

const EMPTY_CLUE: Clue[] = [{ count: 0, color: 'transparent' }];

/**
 * Generates the clues for a given 2D array of colors.
 */
export function generateClues(grid: PuzzleGrid): { rowClues: Clue[][]; colClues: Clue[][] } {
  const height = grid.length;
  const width = grid[0].length;
  const wrap = (clues: Clue[]) => (clues.length > 0 ? clues : EMPTY_CLUE);

  const rowClues = grid.map((row) => wrap(lineClues(row)));
  const colClues: Clue[][] = [];
  for (let c = 0; c < width; c++) {
    const col: CellColor[] = [];
    for (let r = 0; r < height; r++) col.push(grid[r][c]);
    colClues.push(wrap(lineClues(col)));
  }
  return { rowClues, colClues };
}

/** True when the cells of a line produce exactly the expected clues. */
export function lineMatches(cells: CellColor[], expected: Clue[]): boolean {
  const actual = lineClues(cells);
  const target = expected.filter((c) => c.count > 0);
  return actual.length === target.length
    && actual.every((c, i) => c.count === target[i].count && c.color === target[i].color);
}

/**
 * Validates the player's grid against the clues of the solution, so any grid
 * that satisfies every clue counts as solved.
 */
export function validatePuzzle(playerGrid: PuzzleGrid, solution: PuzzleGrid): boolean {
  const height = solution.length;
  if (height === 0) return true;
  const { rowClues, colClues } = generateClues(solution);
  for (let r = 0; r < height; r++) {
    if (!lineMatches(playerGrid[r], rowClues[r])) return false;
  }
  for (let c = 0; c < colClues.length; c++) {
    if (!lineMatches(playerGrid.map((row) => row[c]), colClues[c])) return false;
  }
  return true;
}

/** Builds a puzzle from rows of palette keys, where '.' is an empty cell. */
export function puzzleFromArt(id: string, name: string, art: string[]): PicrossPuzzle {
  const solution: PuzzleGrid = art.map((line) =>
    [...line].map((ch) => (ch === '.' ? null : PALETTE[ch as PaletteKey]))
  );
  const { rowClues, colClues } = generateClues(solution);
  return { id, name, width: solution[0].length, height: solution.length, solution, rowClues, colClues };
}

/** Random blobby shape colored in regions, so it reads like a picture instead of noise. */
function randomGrid(size: number, colors: string[]): PuzzleGrid {
  let mask = Array.from({ length: size }, () => Array.from({ length: size }, () => Math.random() < 0.6));
  // One smoothing pass turns static into blobs.
  mask = mask.map((row, r) => row.map((filled, c) => {
    let n = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (mask[r + dr]?.[c + dc]) n++;
    }
    return n >= 5 || (filled && n >= 4);
  }));
  const seeds = colors.map((color) => ({ color, r: Math.random() * size, c: Math.random() * size }));
  return mask.map((row, r) => row.map((filled, c) => {
    if (!filled) return null;
    let best = seeds[0];
    for (const s of seeds) {
      if (Math.hypot(s.r - r, s.c - c) < Math.hypot(best.r - r, best.c - c)) best = s;
    }
    return best.color;
  }));
}

export function generateRandomPuzzle(size: number, colorCount: number = 2): PicrossPuzzle {
  const colors = pickDistinctColors(colorCount);
  let grid = randomGrid(size, colors);
  // Prefer boards that can be solved with pure logic, without guessing.
  for (let attempt = 0; attempt < 40; attempt++) {
    const { rowClues, colClues } = generateClues(grid);
    const filled = grid.flat().filter(Boolean).length;
    if (filled > size * size * 0.3 && solveByLogic(rowClues, colClues).solved) break;
    grid = randomGrid(size, colors);
  }

  const { rowClues, colClues } = generateClues(grid);

  return {
    id: `random_${Date.now()}`,
    name: `Frenesí ${size}x${size}`,
    width: size,
    height: size,
    solution: grid,
    rowClues,
    colClues
  };
}
