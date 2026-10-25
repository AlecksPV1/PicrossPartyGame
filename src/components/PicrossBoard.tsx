import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { type PicrossPuzzle, type PuzzleGrid, type Clue } from '../lib/picross';
import { generateClues, validatePuzzle, lineMatches } from '../lib/picross';
import { sfx } from '../lib/sound';
import { Paintbrush, X, Check, Trash2 } from 'lucide-react';
import clsx from 'clsx';

type InteractiveCell = { state: 'empty' | 'marked' | 'filled', color: string | null };
type InteractiveGrid = InteractiveCell[][];
type DrawMode = 'fill' | 'mark' | 'erase';

const EMPTY: InteractiveCell = { state: 'empty', color: null };

const toColors = (grid: InteractiveGrid): PuzzleGrid =>
  grid.map(row => row.map(cell => cell.state === 'filled' ? cell.color : null));

const sameCell = (a: InteractiveCell, b: InteractiveCell) => a.state === b.state && a.color === b.color;

// Dark text on light colors, white text on dark ones.
function textColorFor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? '#1f2937' : '#ffffff';
}

function useViewportWidth() {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

function loadGrid(key: string, height: number, width: number): InteractiveGrid {
  try {
    const saved = localStorage.getItem(`picross_${key}`);
    if (saved) {
      const parsed = JSON.parse(saved) as InteractiveGrid;
      if (parsed.length === height && parsed.every(row => row.length === width)) return parsed;
    }
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
  return Array.from({ length: height }, () => Array.from({ length: width }, () => EMPTY));
}

function ClueChip({ clue, size, done }: { clue: Clue, size: number, done: boolean }) {
  if (clue.color === 'transparent') {
    return <span className="font-display font-bold text-slate-300" style={{ fontSize: size * 0.6 }}>0</span>;
  }
  return (
    <span
      className={clsx(
        'font-display font-bold flex items-center justify-center rounded-md transition-all duration-300 shrink-0',
        done && 'opacity-30 grayscale-[60%] scale-90'
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.58,
        backgroundColor: clue.color,
        color: textColorFor(clue.color),
        boxShadow: done ? 'none' : 'inset 0 -2px 0 rgba(0,0,0,0.2)',
      }}
    >
      {clue.count}
    </span>
  );
}

export default function PicrossBoard({ puzzle, saveKey, onComplete, onChange }: { puzzle: PicrossPuzzle, saveKey?: string, onComplete: () => void, onChange?: (grid: (string | null)[][]) => void }) {
  const height = puzzle.solution.length;
  const width = puzzle.solution[0]?.length || 0;
  const storageKey = saveKey || puzzle.id;

  const [grid, setGridState] = useState<InteractiveGrid>(() => loadGrid(storageKey, height, width));
  const gridRef = useRef(grid);
  const setGrid = useCallback((next: InteractiveGrid) => {
    gridRef.current = next;
    setGridState(next);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(`picross_${storageKey}`, JSON.stringify(grid));
    } catch {
      // Ignore quota / private mode errors.
    }
  }, [grid, storageKey]);

  // Extract unique colors for palette
  const uniqueColors = useMemo(() => {
    const colors = new Set<string>();
    puzzle.solution.forEach(row => row.forEach(cell => { if (cell) colors.add(cell); }));
    return Array.from(colors);
  }, [puzzle.solution]);

  const { rowClues, colClues } = useMemo(() => generateClues(puzzle.solution), [puzzle.solution]);

  const [pickedColor, setActiveColor] = useState<string>(uniqueColors[0] ?? '');
  const activeColor = uniqueColors.includes(pickedColor) ? pickedColor : uniqueColors[0] ?? '';
  const [activeTool, setActiveTool] = useState<'fill' | 'mark'>('fill');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [hover, setHover] = useState<{ r: number, c: number } | null>(null);
  const [flashRows, setFlashRows] = useState<Record<number, number>>({});
  const [flashCols, setFlashCols] = useState<Record<number, number>>({});
  const [solved, setSolved] = useState(false);

  // Drag-to-draw state lives in refs so pointer events always see the latest values.
  const isDrawing = useRef(false);
  const drawMode = useRef<DrawMode>('fill');

  useEffect(() => {
    const stop = () => { isDrawing.current = false; };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, []);

  // Keyboard shortcuts: 1-9 pick a color, X toggles the mark tool.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const n = Number(e.key);
      if (n >= 1 && n <= uniqueColors.length) {
        setActiveColor(uniqueColors[n - 1]);
        setActiveTool('fill');
        sfx.pickColor();
      } else if (e.key.toLowerCase() === 'x') {
        setActiveTool(t => t === 'mark' ? 'fill' : 'mark');
        sfx.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [uniqueColors]);

  const colorGrid = useMemo(() => toColors(grid), [grid]);
  const rowDone = useMemo(() => colorGrid.map((row, r) => lineMatches(row, rowClues[r])), [colorGrid, rowClues]);
  const colDone = useMemo(() => colClues.map((clues, c) => lineMatches(colorGrid.map(row => row[c]), clues)), [colorGrid, colClues]);

  const applyCell = (r: number, c: number, mode: DrawMode) => {
    const current = gridRef.current;
    const cell = current[r]?.[c];
    if (!cell) return;
    let nextCell: InteractiveCell;
    if (mode === 'erase') nextCell = EMPTY;
    else if (mode === 'mark') {
      // Marking never overwrites painted cells while dragging.
      if (cell.state === 'filled') return;
      nextCell = { state: 'marked', color: null };
    } else nextCell = { state: 'filled', color: activeColor };
    if (sameCell(cell, nextCell)) return;

    const next = current.map(row => [...row]);
    next[r][c] = nextCell;
    setGrid(next);

    const nextColors = toColors(next);
    const rowNow = lineMatches(nextColors[r], rowClues[r]);
    const colNow = lineMatches(nextColors.map(row => row[c]), colClues[c]);
    const rowBefore = lineMatches(toColors([current[r]])[0], rowClues[r]);
    const colBefore = lineMatches(current.map(row => row[c].state === 'filled' ? row[c].color : null), colClues[c]);
    const completed = (rowNow && !rowBefore) || (colNow && !colBefore);
    if (rowNow && !rowBefore) setFlashRows(f => ({ ...f, [r]: (f[r] ?? 0) + 1 }));
    if (colNow && !colBefore) setFlashCols(f => ({ ...f, [c]: (f[c] ?? 0) + 1 }));

    if (completed) sfx.lineComplete();
    else if (mode === 'fill') sfx.fill();
    else if (mode === 'mark') sfx.mark();
    else sfx.erase();

    onChange?.(nextColors);
  };

  const handlePointerDown = (e: React.PointerEvent, r: number, c: number) => {
    if (solved) return;
    e.preventDefault();
    // Allow pointerenter to fire on other cells while dragging (touch captures by default).
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    const cell = gridRef.current[r][c];
    const wantsMark = e.button === 2 || activeTool === 'mark';
    let mode: DrawMode;
    if (wantsMark) mode = cell.state === 'marked' ? 'erase' : 'mark';
    else mode = cell.state === 'filled' && cell.color === activeColor ? 'erase' : 'fill';
    drawMode.current = mode;
    isDrawing.current = true;
    applyCell(r, c, mode);
  };

  const handlePointerEnter = (r: number, c: number) => {
    setHover({ r, c });
    if (isDrawing.current) applyCell(r, c, drawMode.current);
  };

  const handleVerify = () => {
    if (validatePuzzle(colorGrid, puzzle.solution)) {
      setErrorMsg(null);
      setSolved(true);
      sfx.success();
      // Let the board celebrate briefly before the parent moves on.
      setTimeout(onComplete, 900);
    } else {
      sfx.error();
      setShakeKey(k => k + 1);
      setErrorMsg('Aún hay errores en el tablero. ¡Revisa las pistas!');
      setTimeout(() => setErrorMsg(null), 3000);
    }
  };

  const handleClear = () => {
    if (!window.confirm('¿Borrar todo el tablero?')) return;
    sfx.erase();
    const empty = Array.from({ length: height }, () => Array.from({ length: width }, () => EMPTY));
    setGrid(empty);
    onChange?.(toColors(empty));
  };

  // Size cells so the whole board (with clues) fits on screen.
  const viewport = useViewportWidth();
  const maxRowClues = Math.max(...rowClues.map(c => c.length));
  const maxColClues = Math.max(...colClues.map(c => c.length));
  const available = Math.min(viewport - 48, 760);
  const cellSize = Math.max(18, Math.min(44, Math.floor(available / (width + maxRowClues * 0.75))));
  const clueSize = Math.max(14, Math.round(cellSize * 0.72));

  const allLinesDone = rowDone.every(Boolean) && colDone.every(Boolean);

  return (
    <div className="flex flex-col items-center select-none w-full">
      {/* Palette */}
      <div className="flex flex-wrap justify-center gap-3 mb-4">
        {uniqueColors.map((color, i) => {
          const selected = activeTool === 'fill' && activeColor === color;
          return (
            <button
              key={color}
              onClick={() => { setActiveColor(color); setActiveTool('fill'); sfx.pickColor(); }}
              aria-label={`Color ${i + 1}`}
              className={clsx(
                'relative w-12 h-12 rounded-2xl border-4 transition-all duration-150',
                selected ? 'border-white scale-110 -translate-y-1' : 'border-white/40 hover:scale-105'
              )}
              style={{
                backgroundColor: color,
                boxShadow: selected ? `0 6px 0 rgba(0,0,0,0.25), 0 0 0 4px ${color}66` : '0 4px 0 rgba(0,0,0,0.2)',
              }}
            >
              <span
                className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-white text-[11px] font-black flex items-center justify-center text-slate-600 shadow"
              >
                {i + 1}
              </span>
              {selected && <Paintbrush size={18} className="absolute inset-0 m-auto drop-shadow" style={{ color: textColorFor(color) }} />}
            </button>
          );
        })}
      </div>

      {/* Tool Selector */}
      <div className="flex gap-1 mb-4 bg-white/20 backdrop-blur p-1.5 rounded-2xl border-2 border-white/30">
        <button
          onClick={() => { setActiveTool('fill'); sfx.click(); }}
          className={clsx(
            'flex items-center gap-2 px-5 py-2 rounded-xl font-display font-bold transition-all',
            activeTool === 'fill' ? 'bg-white text-violet-700 shadow-md' : 'text-white hover:bg-white/10'
          )}
        >
          <Paintbrush size={18} /> Pintar
        </button>
        <button
          onClick={() => { setActiveTool('mark'); sfx.click(); }}
          className={clsx(
            'flex items-center gap-2 px-5 py-2 rounded-xl font-display font-bold transition-all',
            activeTool === 'mark' ? 'bg-white text-rose-600 shadow-md' : 'text-white hover:bg-white/10'
          )}
        >
          <X size={18} strokeWidth={3} /> Marcar
        </button>
      </div>

      <div
        key={shakeKey}
        className={clsx('card p-3 sm:p-4 max-w-full overflow-auto', shakeKey > 0 && 'animate-shake', solved && 'ring-8 ring-amber-300')}
        style={{ touchAction: 'none' }}
      >
        <div
          className="grid select-none w-fit"
          style={{
            gridTemplateColumns: `auto repeat(${width}, ${cellSize}px)`,
            gridTemplateRows: `auto repeat(${height}, ${cellSize}px)`,
          }}
          onContextMenu={e => e.preventDefault()}
          onPointerLeave={() => setHover(null)}
        >
          {/* Top-left corner: progress indicator */}
          <div className="flex items-end justify-end p-1">
            {allLinesDone && !solved && <Check className="text-emerald-500 animate-pop-in" size={cellSize} strokeWidth={3} />}
          </div>

          {/* Column clues */}
          {colClues.map((clueArr, c) => (
            <div
              key={`col-${c}`}
              className={clsx(
                'flex flex-col justify-end items-center pb-1.5 gap-[3px] rounded-t-lg transition-colors',
                hover?.c === c ? 'bg-violet-100' : '',
                colDone[c] && 'bg-emerald-50'
              )}
              style={{ minHeight: maxColClues * (clueSize + 3) + 6 }}
            >
              {clueArr.map((clue, idx) => <ClueChip key={idx} clue={clue} size={clueSize} done={colDone[c]} />)}
            </div>
          ))}

          {rowClues.map((clueArr, r) => (
            <React.Fragment key={`row-${r}`}>
              {/* Row clues */}
              <div
                className={clsx(
                  'flex justify-end items-center pr-1.5 gap-[3px] rounded-l-lg transition-colors',
                  hover?.r === r ? 'bg-violet-100' : '',
                  rowDone[r] && 'bg-emerald-50'
                )}
                style={{ minWidth: maxRowClues * (clueSize + 3) + 6 }}
              >
                {clueArr.map((clue, idx) => <ClueChip key={idx} clue={clue} size={clueSize} done={rowDone[r]} />)}
              </div>

              {/* Cells */}
              {grid[r].map((cell, c) => {
                const highlighted = hover && (hover.r === r || hover.c === c);
                const flash = (flashRows[r] ?? 0) + (flashCols[c] ?? 0);
                const filled = cell.state === 'filled' && cell.color;
                return (
                  <div
                    key={`cell-${r}-${c}-${flash}`}
                    onPointerDown={(e) => handlePointerDown(e, r, c)}
                    onPointerEnter={() => handlePointerEnter(r, c)}
                    className={clsx(
                      'relative cursor-pointer touch-none border-slate-300',
                      'border-r border-b',
                      c === 0 && 'border-l-2 border-l-slate-500',
                      r === 0 && 'border-t-2 border-t-slate-500',
                      (c + 1) % 5 === 0 || c === width - 1 ? 'border-r-2 border-r-slate-500' : '',
                      (r + 1) % 5 === 0 || r === height - 1 ? 'border-b-2 border-b-slate-500' : '',
                      flash > 0 && 'animate-line-flash'
                    )}
                    style={{ backgroundColor: highlighted && !filled ? '#f3efff' : '#ffffff' }}
                  >
                    {filled && (
                      <span
                        key={`${cell.color}`}
                        className="absolute inset-[1px] rounded-[3px] animate-pop"
                        style={{
                          backgroundColor: cell.color!,
                          boxShadow: 'inset 0 -3px 0 rgba(0,0,0,0.18), inset 0 2px 0 rgba(255,255,255,0.35)',
                        }}
                      />
                    )}
                    {cell.state === 'marked' && (
                      <X className="absolute inset-0 m-auto text-slate-400 animate-pop pointer-events-none" size={cellSize * 0.7} strokeWidth={3} />
                    )}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="h-14 mt-3 flex items-center">
        {errorMsg && (
          <div key={shakeKey} className="px-4 py-2 bg-rose-500 text-white rounded-2xl text-sm font-extrabold shadow-lg animate-pop-in">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button onClick={handleClear} disabled={solved} className="btn btn-light w-14 h-14 p-0" aria-label="Borrar tablero" title="Borrar tablero">
          <Trash2 size={22} />
        </button>
        <button
          onClick={handleVerify}
          disabled={solved}
          className={clsx('btn btn-success text-2xl px-10 py-4', allLinesDone && !solved && 'animate-wiggle')}
        >
          <Check size={28} strokeWidth={3} /> ¡Terminé!
        </button>
      </div>
    </div>
  );
}
