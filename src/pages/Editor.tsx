import React, { useState, useEffect, useMemo, useRef } from 'react';
import { generateClues, type PuzzleGrid } from '../lib/picross';
import { PALETTE, checkContrast, type PaletteKey } from '../lib/palette';
import { solveByLogic } from '../lib/solver';
import { ArrowLeft, Copy, Eraser, CheckCircle2, AlertTriangle, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import ImageImporter from '../components/ImageImporter';
import { sfx } from '../lib/sound';

const PALETTE_ENTRIES = Object.entries(PALETTE) as [PaletteKey, string][];
const KEY_BY_COLOR = Object.fromEntries(PALETTE_ENTRIES.map(([k, v]) => [v, k])) as Record<string, PaletteKey>;

const emptyGrid = (size: number): PuzzleGrid => Array.from({ length: size }, () => Array(size).fill(null));

export default function Editor() {
  const navigate = useNavigate();
  const [size, setSize] = useState(10);
  const [grid, setGrid] = useState<PuzzleGrid>(() => emptyGrid(10));
  const [activeColor, setActiveColor] = useState<string>(PALETTE.R);
  const [levelName, setLevelName] = useState('Nuevo Nivel');
  const [copied, setCopied] = useState(false);

  const isDrawing = useRef(false);
  const drawMode = useRef<'paint' | 'erase'>('paint');

  useEffect(() => {
    const stop = () => { isDrawing.current = false; };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, []);

  const paintCell = (r: number, c: number) => {
    setGrid(prev => {
      if (prev.length !== size) return prev;
      const value = drawMode.current === 'erase' ? null : activeColor;
      if (prev[r][c] === value) return prev;
      const next = prev.map(row => [...row]);
      next[r][c] = value;
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent, r: number, c: number) => {
    e.preventDefault();
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    // Right click, the eraser, or clicking the same color erases.
    const erase = e.button === 2 || activeColor === 'erase' || grid[r][c] === activeColor;
    drawMode.current = erase ? 'erase' : 'paint';
    isDrawing.current = true;
    if (erase) sfx.erase(); else sfx.fill();
    paintCell(r, c);
  };

  const handlePointerEnter = (r: number, c: number) => {
    if (isDrawing.current) paintCell(r, c);
  };

  // Generate real-time clues
  const { rowClues, colClues } = useMemo(() => generateClues(grid), [grid]);

  // Live quality checks: contrast between used colors and logical solvability.
  const usedColors = useMemo(() => [...new Set(grid.flat().filter((c): c is string => !!c))], [grid]);
  const contrastProblems = useMemo(() => checkContrast(usedColors), [usedColors]);
  const solveResult = useMemo(() => solveByLogic(rowClues, colClues), [rowClues, colClues]);
  const ambiguous = solveResult.grid.flat().filter(v => v === undefined).length;
  const isEmpty = usedColors.length === 0;

  const handleExport = () => {
    const art = grid.map(row => row.map(cell => (cell ? KEY_BY_COLOR[cell] ?? '?' : '.')).join(''));
    const slug = levelName.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const snippet = `  { slug: '${slug}', name: '${levelName.replace(/'/g, "\\'")}', art: art([\n${art.map(l => `    '${l}',`).join('\n')}\n  ]) },\n`;
    navigator.clipboard.writeText(snippet);
    sfx.success();
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const cellPx = size <= 5 ? 40 : size <= 10 ? 30 : 24;

  return (
    <div className="flex-1 flex flex-col pt-4 pb-12 px-4 w-full max-w-6xl mx-auto">
      <div className="flex items-center gap-4 mb-6 pr-28">
        <button onClick={() => navigate('/')} className="btn-icon" aria-label="Volver">
          <ArrowLeft size={24} />
        </button>
        <h2 className="title-outline text-3xl sm:text-4xl">Creador de niveles</h2>
      </div>

      <div className="flex flex-col md:flex-row gap-6 items-start justify-center">
        {/* Controls Sidebar */}
        <div className="w-full md:w-72 card p-5 space-y-5 shrink-0">
          <div>
            <label className="label">Nombre del nivel</label>
            <input type="text" value={levelName} onChange={e => setLevelName(e.target.value)} className="input" />
          </div>

          <div>
            <label className="label">Tamaño</label>
            <div className="flex gap-2">
              {[5, 10, 15].map(n => (
                <button
                  key={n}
                  onClick={() => { setSize(n); setGrid(emptyGrid(n)); sfx.click(); }}
                  className={clsx(
                    'flex-1 py-2 rounded-xl border-4 font-display font-bold transition-all',
                    size === n ? 'border-violet-400 bg-violet-500 text-white' : 'border-slate-100 text-slate-500 hover:border-violet-200'
                  )}
                >
                  {n}x{n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Paleta</label>
            <div className="grid grid-cols-6 gap-2">
              {PALETTE_ENTRIES.map(([key, color]) => (
                <button
                  key={key}
                  onClick={() => { setActiveColor(color); sfx.pickColor(); }}
                  title={key}
                  className={clsx(
                    'aspect-square rounded-xl border-4 transition-transform',
                    activeColor === color ? 'border-slate-800 scale-110' : 'border-white hover:scale-105'
                  )}
                  style={{ backgroundColor: color, boxShadow: 'inset 0 -3px 0 rgba(0,0,0,0.2)' }}
                />
              ))}
              <button
                onClick={() => { setActiveColor('erase'); sfx.click(); }}
                className={clsx(
                  'aspect-square rounded-xl flex items-center justify-center border-4 transition-transform',
                  activeColor === 'erase' ? 'bg-rose-100 border-rose-500 text-rose-600 scale-110' : 'bg-white border-slate-200 text-slate-500'
                )}
                title="Borrador"
              >
                <Eraser size={18} />
              </button>
            </div>
          </div>

          {/* Quality checks */}
          {!isEmpty && (
            <div className="space-y-2 text-sm font-bold">
              {contrastProblems.length === 0 ? (
                <div className="flex items-center gap-2 text-emerald-600"><CheckCircle2 size={18} /> Colores fáciles de distinguir</div>
              ) : (
                <div className="flex items-start gap-2 text-amber-600"><AlertTriangle size={18} className="shrink-0" /> Hay colores muy parecidos; cambia uno.</div>
              )}
              {solveResult.solved ? (
                <div className="flex items-center gap-2 text-emerald-600"><CheckCircle2 size={18} /> Se resuelve con lógica</div>
              ) : (
                <div className="flex items-start gap-2 text-amber-600"><AlertTriangle size={18} className="shrink-0" /> {ambiguous} celdas ambiguas (marcadas con ?)</div>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={handleExport} disabled={isEmpty} className="btn btn-primary flex-1">
              <Copy size={18} /> {copied ? '¡Copiado!' : 'Exportar'}
            </button>
            <button onClick={() => { setGrid(emptyGrid(size)); sfx.erase(); }} className="btn btn-light w-12 p-0" aria-label="Limpiar">
              <Trash2 size={18} />
            </button>
          </div>
          <p className="text-xs text-slate-400 font-bold">Copia el nivel en el formato de <code>src/lib/levels.ts</code>.</p>

          {/* Subcomponent for Image Import */}
          <ImageImporter
            gridSize={size}
            onImport={(pixels) => setGrid(pixels)}
          />
        </div>

        {/* Editor Grid */}
        <div className="flex-1 card p-5 overflow-auto flex justify-center">
          {grid.length === size && (
            <div
              className="grid select-none w-fit"
              style={{
                gridTemplateColumns: `auto repeat(${size}, ${cellPx}px)`,
                gridTemplateRows: `auto repeat(${size}, ${cellPx}px)`
              }}
              onContextMenu={e => e.preventDefault()}
            >
              <div />

              {colClues.map((clueArr, cIndex) => (
                <div key={`col-${cIndex}`} className="flex flex-col justify-end items-center pb-1 gap-[2px]">
                  {clueArr.map((clue, idx) => (
                    <span
                      key={idx}
                      className="font-display font-bold w-5 h-5 flex items-center justify-center rounded text-[11px]"
                      style={clue.color === 'transparent' ? { color: '#cbd5e1' } : { backgroundColor: clue.color, color: '#fff', textShadow: '0 1px 1px rgba(0,0,0,0.5)' }}
                    >
                      {clue.count}
                    </span>
                  ))}
                </div>
              ))}

              {rowClues.map((clueArr, rIndex) => (
                <React.Fragment key={`row-${rIndex}`}>
                  <div className="flex justify-end items-center pr-1.5 gap-[2px]">
                    {clueArr.map((clue, idx) => (
                      <span
                        key={idx}
                        className="font-display font-bold w-5 h-5 flex items-center justify-center rounded text-[11px]"
                        style={clue.color === 'transparent' ? { color: '#cbd5e1' } : { backgroundColor: clue.color, color: '#fff', textShadow: '0 1px 1px rgba(0,0,0,0.5)' }}
                      >
                        {clue.count}
                      </span>
                    ))}
                  </div>

                  {grid[rIndex].map((cellColor, cIndex) => {
                    const unsure = !isEmpty && !solveResult.solved && solveResult.grid[rIndex]?.[cIndex] === undefined;
                    return (
                      <div
                        key={`cell-${rIndex}-${cIndex}`}
                        onPointerDown={(e) => handlePointerDown(e, rIndex, cIndex)}
                        onPointerEnter={() => handlePointerEnter(rIndex, cIndex)}
                        className={clsx(
                          'relative cursor-crosshair touch-none border-r border-b border-slate-200 flex items-center justify-center',
                          cIndex === 0 && 'border-l-2 border-l-slate-500',
                          rIndex === 0 && 'border-t-2 border-t-slate-500',
                          (cIndex + 1) % 5 === 0 && 'border-r-2 border-r-slate-500',
                          (rIndex + 1) % 5 === 0 && 'border-b-2 border-b-slate-500'
                        )}
                        style={{ backgroundColor: cellColor || '#ffffff' }}
                      >
                        {unsure && <span className="text-amber-500 font-black text-xs pointer-events-none drop-shadow">?</span>}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
