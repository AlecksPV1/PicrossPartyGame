// Checks every level and masterpiece section: colors must contrast and the
// puzzle must be solvable with pure line logic (unique, no guessing).
//
//   npm run check-levels                     # report only
//   npm run check-levels -- --preview out.png  # also render a preview sheet
import { PREDEFINED_LEVELS } from '../src/lib/levels.ts';
import { COLLAGES } from '../src/lib/collages.ts';
import { checkContrast } from '../src/lib/palette.ts';
import { solveByLogic } from '../src/lib/solver.ts';
import type { PuzzleGrid, Clue } from '../src/lib/picross.ts';

interface Entry {
  label: string;
  solution: PuzzleGrid;
  rowClues: Clue[][];
  colClues: Clue[][];
}

const entries: Entry[] = [
  ...PREDEFINED_LEVELS.map((l) => ({ label: l.id, ...l })),
  ...COLLAGES.flatMap((c) => c.sections.map((s, i) => ({ label: `${c.id}#${i} (${s.row},${s.col})`, ...s }))),
];

let failures = 0;
for (const e of entries) {
  const problems: string[] = [];
  const width = e.solution[0].length;
  if (e.solution.some((row) => row.length !== width)) problems.push('filas de distinto largo');
  const colors = [...new Set(e.solution.flat().filter((c): c is string => !!c))];
  problems.push(...checkContrast(colors));
  const result = solveByLogic(e.rowClues, e.colClues);
  if (!result.solved) {
    const unknown = result.grid.flat().filter((v) => v === undefined).length;
    problems.push(`no se resuelve con lógica (${unknown} celdas ambiguas)`);
    problems.push(...result.grid.map((row) => '    ' + row.map((v) => (v === undefined ? '?' : v ? '#' : '.')).join('')));
  }
  const status = problems.length === 0 ? 'OK ' : 'ERR';
  if (problems.length) failures++;
  console.log(`${status} ${e.label}  ${width}x${e.solution.length}  ${colors.length} colores`);
  for (const p of problems) console.log('    ' + p);
}

console.log(`\n${entries.length - failures}/${entries.length} correctos`);

const previewIdx = process.argv.indexOf('--preview');
if (previewIdx !== -1) {
  const out = process.argv[previewIdx + 1];
  const { Jimp } = await import('jimp');
  const px = 8;
  const pad = 12;
  const items: PuzzleGrid[] = [
    ...PREDEFINED_LEVELS.map((l) => l.solution),
    ...COLLAGES.map((c) => {
      const grid: PuzzleGrid = Array.from({ length: c.modulesY * c.moduleSize }, () => []);
      for (const s of c.sections) {
        s.solution.forEach((row, r) => row.forEach((v, col) => {
          grid[s.row * c.moduleSize + r][s.col * c.moduleSize + col] = v;
        }));
      }
      return grid;
    }),
  ];
  const perRow = 8;
  const cellW = Math.max(...items.map((g) => g[0].length)) * px + pad;
  const rowsOfItems: PuzzleGrid[][] = [];
  for (let i = 0; i < items.length; i += perRow) rowsOfItems.push(items.slice(i, i + perRow));
  const heights = rowsOfItems.map((group) => Math.max(...group.map((g) => g.length)) * px + pad);
  const img = new Jimp({ width: perRow * cellW + pad, height: heights.reduce((a, b) => a + b, 0) + pad, color: 0xddddddff });
  let y0 = pad;
  rowsOfItems.forEach((group, gi) => {
    group.forEach((grid, i) => {
      const x0 = pad + i * cellW;
      grid.forEach((row, r) => row.forEach((v, c) => {
        const color = v ? (parseInt(v.slice(1), 16) * 256 + 255) >>> 0 : 0xffffffff;
        for (let dy = 0; dy < px; dy++) for (let dx = 0; dx < px; dx++) {
          img.setPixelColor(color, x0 + c * px + dx, y0 + r * px + dy);
        }
      }));
    });
    y0 += heights[gi];
  });
  await img.write(out as `${string}.png`);
  console.log(`Vista previa: ${out}`);
}

process.exit(failures ? 1 : 0);
