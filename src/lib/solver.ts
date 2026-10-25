// Line-logic solver for colored nonograms. A puzzle that this solver completes
// has a unique solution reachable without guessing.
import type { CellColor, Clue } from './picross.ts';

type Candidates = Set<CellColor>;

/**
 * Narrows the possible values of each cell in one line. Returns null when no
 * arrangement of the clues fits the current candidates.
 */
function solveLine(cells: Candidates[], clues: Clue[]): Candidates[] | null {
  const n = cells.length;
  const k = clues.length;
  const memo = new Map<number, boolean>();
  const allows = (i: number, v: CellColor) => cells[i].has(v);

  // Places block j at i; returns the index after it (plus the mandatory gap
  // before a same-colored block) or -1 if it does not fit.
  const placeBlock = (i: number, j: number) => {
    const { count, color } = clues[j];
    if (i + count > n) return -1;
    for (let t = i; t < i + count; t++) if (!allows(t, color)) return -1;
    let end = i + count;
    if (j + 1 < k && clues[j + 1].color === color) {
      if (end >= n || !allows(end, null)) return -1;
      end++;
    }
    return end;
  };

  const canFrom = (i: number, j: number): boolean => {
    const key = i * (k + 1) + j;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    let ok = false;
    if (i === n) ok = j === k;
    else {
      if (allows(i, null) && canFrom(i + 1, j)) ok = true;
      if (!ok && j < k) {
        const next = placeBlock(i, j);
        if (next !== -1 && canFrom(next, j + 1)) ok = true;
      }
    }
    memo.set(key, ok);
    return ok;
  };

  if (!canFrom(0, 0)) return null;

  const result: Candidates[] = Array.from({ length: n }, () => new Set());
  const visited = new Set<number>();
  const walk = (i: number, j: number) => {
    const key = i * (k + 1) + j;
    if (visited.has(key) || i === n) return;
    visited.add(key);
    if (allows(i, null) && canFrom(i + 1, j)) {
      result[i].add(null);
      walk(i + 1, j);
    }
    if (j < k) {
      const next = placeBlock(i, j);
      if (next !== -1 && canFrom(next, j + 1)) {
        const { count, color } = clues[j];
        for (let t = i; t < i + count; t++) result[t].add(color);
        if (next > i + count) result[i + count].add(null);
        walk(next, j + 1);
      }
    }
  };
  walk(0, 0);
  return result;
}

export interface SolveResult {
  solved: boolean;
  /** Determined value per cell, or undefined where line logic gets stuck. */
  grid: (CellColor | undefined)[][];
}

export function solveByLogic(rowClues: Clue[][], colClues: Clue[][]): SolveResult {
  const h = rowClues.length;
  const w = colClues.length;
  const clean = (clues: Clue[]) => clues.filter((c) => c.count > 0);
  const rows = rowClues.map(clean);
  const cols = colClues.map(clean);
  const colors = new Set([...rows.flat(), ...cols.flat()].map((c) => c.color));
  const all: CellColor[] = [null, ...colors];
  const grid: Candidates[][] = Array.from({ length: h }, () => Array.from({ length: w }, () => new Set(all)));
  const unsolved = { solved: false, grid: grid.map((row) => row.map(() => undefined)) };

  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < h; r++) {
      const res = solveLine(grid[r], rows[r]);
      if (!res) return unsolved;
      for (let c = 0; c < w; c++) {
        if (res[c].size < grid[r][c].size) { grid[r][c] = res[c]; changed = true; }
      }
    }
    for (let c = 0; c < w; c++) {
      const res = solveLine(grid.map((row) => row[c]), cols[c]);
      if (!res) return unsolved;
      for (let r = 0; r < h; r++) {
        if (res[r].size < grid[r][c].size) { grid[r][c] = res[r]; changed = true; }
      }
    }
  }
  const out = grid.map((row) => row.map((s) => (s.size === 1 ? [...s][0] : undefined)));
  return { solved: out.every((row) => row.every((v) => v !== undefined)), grid: out };
}
