import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Trophy, GraduationCap } from 'lucide-react';
import PicrossBoard from '../components/PicrossBoard';
import { type PicrossPuzzle } from '../lib/picross';
import { PALETTE } from '../lib/palette';
import { Confetti, PixelArt } from '../components/ui';
import { sfx } from '../lib/sound';

const RED = PALETTE.R;
const GREEN = PALETTE.G;

const Chip = ({ color, n }: { color: string, n: number }) => (
  <span className="inline-flex items-center justify-center w-7 h-7 rounded-md font-display font-bold text-white align-middle" style={{ backgroundColor: color }}>{n}</span>
);

const Task = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-4 font-extrabold text-violet-700 bg-violet-50 p-3 rounded-2xl border-4 border-violet-100">👉 {children}</p>
);

const TUTORIAL_PUZZLE: PicrossPuzzle = {
  id: 'tutorial',
  name: 'Tutorial: Manzana',
  width: 5,
  height: 5,
  solution: [
    [null, null, GREEN, null, null],
    [null, RED, RED, RED, null],
    [RED, RED, RED, RED, RED],
    [RED, RED, RED, RED, RED],
    [null, RED, RED, RED, null],
  ],
  rowClues: [
    [{ count: 1, color: GREEN }],
    [{ count: 3, color: RED }],
    [{ count: 5, color: RED }],
    [{ count: 5, color: RED }],
    [{ count: 3, color: RED }],
  ],
  colClues: [
    [{ count: 2, color: RED }],
    [{ count: 4, color: RED }],
    [{ count: 1, color: GREEN }, { count: 4, color: RED }],
    [{ count: 4, color: RED }],
    [{ count: 2, color: RED }],
  ]
};

export default function Tutorial() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState(false);

  const handleGridChange = (grid: (string | null)[][]) => {
    if (step === 0) {
      // Check if Row 2 is fully red
      const row2IsRed = grid[2]?.every(cell => cell === RED);
      if (row2IsRed) {
        sfx.lineComplete();
        setStep(1);
      }
    } else if (step === 1) {
      // Check if Row 3 is fully red
      const row3IsRed = grid[3]?.every(cell => cell === RED);
      if (row3IsRed) {
        sfx.lineComplete();
        setStep(2);
      }
    } else if (step === 2) {
      // Check if Col 2 has top Green and rest Red
      if (grid[0]?.[2] === GREEN && grid[1]?.[2] === RED && grid[4]?.[2] === RED) {
        sfx.lineComplete();
        setStep(3);
      }
    }
  };

  const handleComplete = () => {
    setCompleted(true);
    setStep(4);
    sfx.fanfare();
  };

  const stepTexts = [
    <>
      <p className="mb-4"><strong>¡Te damos la bienvenida al tutorial!</strong> El objetivo de Color Picross es pintar la cuadrícula para descubrir la imagen oculta usando los números en los bordes como pistas.</p>
      <p><strong>Regla 1: Las pistas.</strong> Observa la 3ª fila. Tiene un <Chip color={RED} n={5} />. Como la cuadrícula mide exactamente 5 casillas, ¡sabemos que toda la fila va de rojo!</p>
      <Task>TAREA: Selecciona el color rojo (arriba del tablero) y pinta toda la 3ª fila (la de en medio).</Task>
    </>,
    <>
      <p className="mb-4"><strong>¡Excelente!</strong> Acabas de aplicar la regla más importante: buscar filas o columnas que puedas llenar por completo.</p>
      <p>Observa que la 4ª fila también tiene como pista un <Chip color={RED} n={5} />.</p>
      <Task>TAREA: Pinta toda la 4ª fila de rojo también.</Task>
    </>,
    <>
      <p className="mb-4"><strong>¡Perfecto!</strong> Ahora vamos a complicarlo un poco.</p>
      <p><strong>Regla 2: Pistas múltiples.</strong> Mira la columna central (la 3ª columna). Arriba tiene un <Chip color={GREEN} n={1} /> verde y un <Chip color={RED} n={4} /> rojo. Esto significa que de arriba a abajo hay 1 bloque verde, luego un cambio de color (o espacio), y después 4 rojos seguidos.</p>
      <Task>TAREA: Pinta la primera casilla de la columna central de verde, y completa el resto de la columna con rojo.</Task>
    </>,
    <>
      <p className="mb-4"><strong>¡Muy bien!</strong> Ya tienes el tallo y parte del centro de la manzana.</p>
      <p><strong>Regla 3: Marcar espacios vacíos.</strong> La 1ª columna dice <Chip color={RED} n={2} />, y ya pintaste 2 rojos ahí. Eso significa que las demás casillas de esa columna van VACÍAS.</p>
      <p className="mb-4">Puedes seleccionar la herramienta <strong>'X'</strong> para marcar las casillas que sabes que van vacías para no confundirte (es opcional pero muy útil).</p>
      <Task>TAREA FINAL: Usa tu lógica para pintar el resto de la manzana observando las pistas que faltan. Cuando termines, presiona el botón <strong>"¡Terminé!"</strong> que aparecerá debajo del tablero.</Task>
    </>,
    <>
      <div className="text-center py-4">
        <Trophy size={72} className="mx-auto text-amber-400 mb-4 animate-float" fill="currentColor" />
        <h3 className="text-3xl font-bold text-slate-800 mb-4">¡Tutorial completado!</h3>
        <p className="text-lg text-slate-600 font-bold mb-8">Has aprendido todas las mecánicas básicas de Color Picross. ¡Ya estás listo para jugar y competir contra tus amigos!</p>
        <button 
          onClick={() => navigate('/')}
          className="btn btn-primary text-xl w-full max-w-sm"
        >
          Volver al inicio
        </button>
      </div>
    </>
  ];

  return (
    <div className="flex-1 flex flex-col">
      {completed && <Confetti />}
      {/* Header */}
      <header className="p-4 pr-28 flex items-center gap-4">
        <button onClick={() => navigate('/')} className="btn-icon" aria-label="Volver">
          <ArrowLeft size={24} />
        </button>
        <h1 className="title-outline text-3xl flex items-center gap-2">
          <GraduationCap size={32} /> Tutorial
        </h1>
      </header>

      <div className="flex-1">
        <div className="max-w-6xl mx-auto p-4 md:p-8 flex flex-col xl:flex-row gap-8 items-start justify-center">

          {/* Instructions Panel */}
          <div className="w-full xl:w-[450px] card p-6 xl:p-8 shrink-0 relative overflow-hidden">
            <div className="absolute top-0 left-0 h-2 bg-gradient-to-r from-violet-500 to-pink-500 transition-all duration-500" style={{ width: `${(Math.min(step, 4) / 4) * 100}%` }} />
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-slate-800">
                {step < 4 ? 'Instrucciones' : '¡Felicidades!'}
              </h2>
              {step < 4 && <span className="chip bg-violet-100 text-violet-700">Paso {step + 1} / 4</span>}
            </div>
            <div key={step} className="text-slate-700 text-lg leading-relaxed font-semibold animate-slide-in-right">
              {stepTexts[step]}
            </div>

            {/* Progress indicator dots */}
            {step < 4 && (
              <div className="flex justify-center gap-2 mt-8">
                {[0, 1, 2, 3].map(i => (
                  <div
                    key={i}
                    className={`h-3 rounded-full transition-all duration-300 ${
                      i === step ? 'w-8 bg-violet-500' : i < step ? 'w-3 bg-emerald-500' : 'w-3 bg-slate-200'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Game Board */}
          {!completed && (
            <div className="w-full flex justify-center animate-zoom-in">
              <PicrossBoard
                key="tutorial_board"
                puzzle={TUTORIAL_PUZZLE}
                saveKey="tutorial_apple_v2"
                onComplete={handleComplete}
                onChange={handleGridChange}
              />
            </div>
          )}

          {completed && (
            <div className="card p-10 flex justify-center items-center animate-pop-in">
              <PixelArt grid={TUTORIAL_PUZZLE.solution} pixel={48} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
