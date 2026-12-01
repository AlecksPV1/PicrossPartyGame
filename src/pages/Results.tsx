import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { type RoomData, subscribeToRoom, getLocalPlayerId, startVoting } from '../lib/room';
import { COLLAGES } from '../lib/collages';
import { Forward, Crown, RotateCcw } from 'lucide-react';
import { ref, update } from 'firebase/database';
import { db } from '../lib/firebase';
import { Avatar, Confetti, Loading, PixelArt } from '../components/ui';
import { sfx } from '../lib/sound';
import clsx from 'clsx';

export default function Results() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomData | null>(null);
  const localPlayerId = getLocalPlayerId();

  useEffect(() => {
    if (!roomId) return;
    const unsubscribe = subscribeToRoom(roomId, (data) => {
      setRoom(data);
    });
    return () => unsubscribe();
  }, [roomId]);

  useEffect(() => {
    if (room?.state === 'voting') {
      navigate(`/voting/${roomId}`);
    } else if (room?.state === 'playing') {
      navigate(`/game/${roomId}`);
    } else if (room?.state === 'lobby') {
      navigate(`/lobby/${roomId}`);
    }
  }, [room?.state, roomId, navigate]);

  const isHost = room?.hostId === localPlayerId;

  // Frenzy and Masterpiece are a single round: their results are always final.
  const isFinalRound = !!room && (
    room.gameMode === 'frenzy' || room.gameMode === 'masterpiece' || room.currentRound >= room.totalRounds
  );
  useEffect(() => {
    if (isFinalRound) sfx.fanfare();
  }, [isFinalRound]);

  const handleNextRound = async () => {
    if (isHost && roomId && room) {
      // Check if it's over
      if (isFinalRound) {
        // We're already on the final screen, this button shouldn't appear or should reset
        navigate('/');
      } else {
        // Go to next voting
        sfx.whoosh();
        const roomRef = ref(db, `rooms/${roomId}`);
        await update(roomRef, {
          currentRound: room.currentRound + 1
        });
        
        await startVoting(roomId);
      }
    }
  };

  if (!room) return <Loading text="Cargando resultados..." />;

  const isFinal = isFinalRound;
  const players = Object.values(room.players)
    .filter(p => !p.isHost || room.hostIsPlaying)
    .sort((a, b) => b.score - a.score);
  const collage = room.currentPuzzleId ? COLLAGES.find(c => c.id === room.currentPuzzleId) : undefined;

  // Rebuild the full painting from the completed sections.
  const painting = collage && Array.from({ length: collage.modulesY * collage.moduleSize }, (_, R) =>
    Array.from({ length: collage.modulesX * collage.moduleSize }, (_, C) => {
      const sR = Math.floor(R / collage.moduleSize);
      const sC = Math.floor(C / collage.moduleSize);
      const sectionIndex = collage.sections.findIndex(s => s.row === sR && s.col === sC);
      const completedBy = room.collageProgress?.completedSections?.[sectionIndex];
      if (!completedBy) return '#4b5563';
      return collage.sections[sectionIndex].solution[R % collage.moduleSize][C % collage.moduleSize] ?? '#fffdf6';
    })
  );

  const podium = [players[1], players[0], players[2]];
  const podiumHeights = ['h-24', 'h-32', 'h-16'];
  const podiumColors = ['bg-slate-300', 'bg-amber-400', 'bg-orange-400'];
  const podiumPlaces = [2, 1, 3];

  return (
    <div className="flex-1 flex flex-col items-center px-4 pb-12 pt-16 md:landscape:pt-4 md:landscape:pb-4">
      {isFinal && <Confetti count={140} />}
      <h2 className="title-outline text-4xl sm:text-5xl text-center mb-2 animate-pop-in">
        {isFinal ? '¡Resultados finales!' : 'Resultados de la ronda'}
      </h2>
      <p className="text-white/85 mb-8 md:landscape:mb-4 font-display font-semibold text-lg">
        {isFinal ? '¡La fiesta ha terminado!' : `Ronda ${room.currentRound} de ${room.totalRounds} completada`}
      </p>

      {/* Side by side on wide screens (TVs) so everything fits without scrolling. */}
      <div className="w-full flex flex-col items-center md:landscape:flex-row md:landscape:items-center md:landscape:justify-center md:landscape:gap-12">
      <div className="flex flex-col items-center w-full max-w-md">
      {collage && painting && (
        <div className="mb-10 md:landscape:mb-6 flex flex-col items-center animate-zoom-in">
          <h3 className="text-xl font-bold mb-4 text-white">Obra maestra del equipo</h3>
          <div className="p-2 rounded-lg bg-amber-900" style={{ boxShadow: '0 0 0 6px #fbbf24, 0 0 0 10px #92400e, 0 20px 40px rgba(0,0,0,0.4)' }}>
            <PixelArt grid={painting} pixel={Math.max(4, Math.min(12, Math.floor((window.innerWidth - 80) / painting[0].length), Math.floor((window.innerHeight * (window.innerWidth > window.innerHeight ? 0.4 : 0.5)) / painting.length)))} />
          </div>
          <p className="mt-4 font-display font-bold text-amber-200 text-lg">{collage.name}</p>
        </div>
      )}

      {/* Podium */}
      {players.length > 0 && (
        <div className={clsx('flex items-end justify-center gap-3 mb-8 md:landscape:mb-0 w-full max-w-md', collage && 'md:landscape:hidden')}>
          {podium.map((p, i) => p && (
            <div key={p.id} className="flex-1 flex flex-col items-center animate-fade-up" style={{ animationDelay: `${[400, 900, 100][i]}ms` }}>
              {podiumPlaces[i] === 1 && <Crown size={44} className="text-amber-300 mb-1 animate-float" fill="currentColor" />}
              <Avatar id={p.id} name={p.name} size={podiumPlaces[i] === 1 ? 64 : 48} />
              <span className="font-display font-bold text-white mt-1 truncate max-w-full">{p.name}</span>
              <span className="font-display text-white/80 text-sm mb-2">{p.score} pts</span>
              <div className={clsx('w-full rounded-t-2xl flex items-start justify-center pt-2 font-display font-bold text-3xl text-white/90', podiumHeights[i], podiumColors[i])} style={{ boxShadow: 'inset 0 -6px 0 rgba(0,0,0,0.15)' }}>
                {podiumPlaces[i]}
              </div>
            </div>
          ))}
        </div>
      )}

      </div>

      <div className="flex flex-col items-center w-full max-w-2xl md:landscape:max-w-md">
      <div className="card w-full overflow-hidden p-0">
        <div className="divide-y-2 divide-violet-50 md:landscape:max-h-[50vh] md:landscape:overflow-y-auto">
          {players.map((p, index) => (
            <div
              key={p.id}
              className={clsx('p-4 md:landscape:p-2.5 flex items-center gap-4 animate-slide-in-right', index === 0 && 'bg-amber-50')}
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <span className={clsx('w-10 text-center font-display font-bold text-2xl', index === 0 ? 'text-amber-500' : 'text-slate-300')}>
                #{index + 1}
              </span>
              <Avatar id={p.id} name={p.name} />
              <span className="flex-1 font-extrabold text-xl text-slate-800 truncate">
                {p.name} {p.id === localPlayerId && <span className="chip bg-violet-100 text-violet-500 text-xs align-middle">Tú</span>}
              </span>
              <span className="font-display font-bold text-2xl text-violet-600">{p.score}</span>
            </div>
          ))}
        </div>
      </div>

      {isHost ? (
        <div className="mt-10 md:landscape:mt-6">
          {isFinal ? (
            <button
              onClick={async () => {
                if (!roomId || !room) return;
                sfx.click();
                await update(ref(db, `rooms/${roomId}`), {
                  state: 'lobby',
                  currentRound: 1,
                  playedPuzzles: [],
                  collageProgress: null
                });
              }}
              className="btn btn-success text-2xl px-10 py-4"
            >
              <RotateCcw /> Jugar de nuevo
            </button>
          ) : (
            <button onClick={handleNextRound} className="btn btn-primary text-2xl px-10 py-4">
              Siguiente ronda <Forward />
            </button>
          )}
        </div>
      ) : (
        <div className="mt-10 md:landscape:mt-6 card-tint px-6 py-3 font-display font-semibold animate-pulse text-center">
          {isFinal ? 'El host puede iniciar otra partida' : 'Esperando a que el host inicie la siguiente ronda...'}
        </div>
      )}
      </div>
      </div>
    </div>
  );
}
