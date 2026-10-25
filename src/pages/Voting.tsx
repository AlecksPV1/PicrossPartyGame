import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { type RoomData, subscribeToRoom, getLocalPlayerId } from '../lib/room';
import { PREDEFINED_LEVELS } from '../lib/levels';
import { COLLAGES } from '../lib/collages';
import { ref, update } from 'firebase/database';
import { db } from '../lib/firebase';
import clsx from 'clsx';
import { Timer, Star, Palette } from 'lucide-react';
import { Avatar, Loading } from '../components/ui';
import { sfx } from '../lib/sound';

export default function Voting() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomData | null>(null);
  const [timeLeft, setTimeLeft] = useState(15);
  const localPlayerId = getLocalPlayerId();

  useEffect(() => {
    if (!roomId) return;
    const unsubscribe = subscribeToRoom(roomId, (data) => {
      setRoom(data);
    });
    return () => unsubscribe();
  }, [roomId]);

  const isHost = room?.hostId === localPlayerId;

  useEffect(() => {
    if (room?.state === 'playing') {
      navigate(`/game/${roomId}`);
    }
  }, [room?.state, roomId, navigate]);

  // Check if everyone voted to auto-start (Host only)
  useEffect(() => {
    if (isHost && room?.state === 'voting') {
      const players = Object.values(room.players);
      const playingPlayers = players.filter(p => !p.isHost || room.hostIsPlaying);
      const totalPlaying = playingPlayers.length;
      
      const votedCount = playingPlayers.filter(p => p.vote).length;
      
      // Auto-start if all players have voted
      if (totalPlaying > 0 && votedCount === totalPlaying) {
        handleEndVote();
      }
    }
  }, [room, isHost]);

  // Host manages the countdown
  useEffect(() => {
    if (isHost && room?.state === 'voting') {
      if (timeLeft <= 0) {
        handleEndVote();
        return;
      }
      const timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isHost, room?.state, timeLeft]);

  // Ticking clock for the last seconds of the vote.
  useEffect(() => {
    if (isHost && timeLeft > 0 && timeLeft <= 5) sfx.tick();
  }, [isHost, timeLeft]);

  const handleVote = async (puzzleId: string) => {
    if (!roomId || !room || (room.hostIsPlaying === false && isHost)) return;
    sfx.vote();
    const roomRef = ref(db, `rooms/${roomId}/players/${localPlayerId}`);
    await update(roomRef, { vote: puzzleId });
  };

  const handleEndVote = async () => {
    if (!roomId || !room || room.state !== 'voting') return;
    
    // Tally votes
    const votes: Record<string, number> = {};
    (room.puzzleOptions || []).forEach(k => votes[k] = 0);
    
    Object.values(room.players).forEach(p => {
      if (p.vote) votes[p.vote] = (votes[p.vote] || 0) + 1;
    });

    let maxVotes = -1;
    let topPuzzles: string[] = [];

    for (const k in votes) {
      if (votes[k] > maxVotes) {
        maxVotes = votes[k];
        topPuzzles = [k];
      } else if (votes[k] === maxVotes) {
        topPuzzles.push(k);
      }
    }

    // Tie-breaker: random from topPuzzles
    const winningPuzzle = topPuzzles[Math.floor(Math.random() * topPuzzles.length)] || room.puzzleOptions?.[0] || 'level_1';

    const playedPuzzles = room.playedPuzzles || [];
    if (!playedPuzzles.includes(winningPuzzle)) {
      playedPuzzles.push(winningPuzzle);
    }

    const updates: Partial<RoomData> = {
      state: 'playing',
      currentPuzzleId: winningPuzzle,
      playedPuzzles,
      collageProgress: {
        activeAssignments: {},
        completedSections: {}
      } // Reset progress
    };

    // If it's a collage, assign initial sections to players
    const collage = COLLAGES.find(c => c.id === winningPuzzle);
    if (collage) {
      const playingPlayers = Object.values(room.players).filter(p => !p.isHost || room.hostIsPlaying);
      const assignments: Record<string, number> = {}; 
      
      const numSections = collage.sections.length;
      const shuffledPlayers = [...playingPlayers].sort(() => 0.5 - Math.random());
      
      shuffledPlayers.forEach((p, idx) => {
        assignments[p.id] = idx % numSections;
      });

      updates.collageProgress = {
        activeAssignments: assignments,
        completedSections: {}
      };
    }

    const roomRef = ref(db, `rooms/${roomId}`);
    await update(roomRef, updates);
  };

  if (!room) return <Loading />;

  const playerVote = room.players[localPlayerId]?.vote;

  return (
    <div className="flex-1 flex flex-col items-center px-4 pb-12 pt-16">
      <span className="chip bg-white/20 text-white mb-3">Ronda {room.currentRound} de {room.totalRounds}</span>
      <h2 className="title-outline text-4xl sm:text-5xl text-center mb-6">¡Vota el próximo puzle!</h2>

      {isHost && (
        <div className={clsx('flex items-center justify-center gap-2 mb-8 btn btn-light text-2xl pointer-events-none', timeLeft <= 5 && 'text-rose-500 animate-pulse')}>
          <Timer />
          <span className="font-display">{timeLeft}s</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
        {(room.puzzleOptions || []).map((key, i) => {
          const normal = PREDEFINED_LEVELS.find(l => l.id === key);
          const collage = COLLAGES.find(c => c.id === key);
          const level = normal || collage;
          if (!level) return null;

          const voters = Object.values(room.players).filter(p => p.vote === key);
          const selected = playerVote === key;
          const size = normal ? normal.width : 0;
          const stars = size <= 5 ? 1 : size <= 10 ? 2 : 3;
          const colors = normal
            ? [...new Set(normal.solution.flat().filter((c): c is string => !!c))]
            : [];

          return (
            <button
              key={key}
              onClick={() => handleVote(key)}
              disabled={isHost && !room.hostIsPlaying}
              className={clsx(
                'card p-5 flex flex-col items-center text-center transition-all duration-200 animate-pop-in',
                selected ? 'ring-8 ring-amber-300 -translate-y-2 scale-[1.03]' : 'hover:-translate-y-1'
              )}
              style={{ animationDelay: `${i * 120}ms` }}
            >
              {/* Mystery preview: shows the size, not the drawing */}
              <div className="relative mb-4">
                {normal ? (
                  <div
                    className="grid gap-[2px] p-2 bg-violet-100 rounded-xl"
                    style={{ gridTemplateColumns: `repeat(${size}, ${Math.floor(90 / size)}px)` }}
                  >
                    {Array.from({ length: size * size }).map((_, idx) => (
                      <span key={idx} className="bg-white rounded-[2px]" style={{ height: Math.floor(90 / size) }} />
                    ))}
                  </div>
                ) : (
                  <div className="w-[106px] h-[106px] rounded-xl bg-gradient-to-br from-emerald-300 to-sky-400 flex items-center justify-center">
                    <Palette size={48} className="text-white" />
                  </div>
                )}
                <span className="absolute inset-0 flex items-center justify-center title-outline text-5xl">?</span>
              </div>

              <div className="text-xl font-display font-bold text-slate-800">{level.name}</div>
              <div className="flex items-center gap-2 mt-2">
                {normal ? (
                  <>
                    <span className="chip bg-violet-100 text-violet-700">{size}x{size}</span>
                    <span className="flex text-amber-400">
                      {Array.from({ length: 3 }).map((_, s) => (
                        <Star key={s} size={16} fill={s < stars ? 'currentColor' : 'none'} />
                      ))}
                    </span>
                  </>
                ) : (
                  <span className="chip bg-emerald-100 text-emerald-700">Cooperativo</span>
                )}
              </div>
              {colors.length > 0 && (
                <div className="flex gap-1 mt-3">
                  {colors.map(c => <span key={c} className="w-4 h-4 rounded-full border-2 border-white shadow" style={{ backgroundColor: c }} />)}
                </div>
              )}

              <div className="mt-4 min-h-[36px] flex flex-wrap justify-center gap-1">
                {voters.map(p => (
                  <span key={p.id} className="animate-pop-in" title={p.name}><Avatar id={p.id} name={p.name} size={32} /></span>
                ))}
              </div>
              <div className={clsx('mt-2 chip', selected ? 'bg-amber-300 text-amber-900' : 'bg-slate-100 text-slate-500')}>
                {voters.length} {voters.length === 1 ? 'voto' : 'votos'}
              </div>
            </button>
          );
        })}
      </div>

      {!isHost && (
        <div className="mt-10 card-tint px-6 py-3 font-display font-semibold animate-pulse">
          {playerVote ? '¡Voto registrado! Esperando a los demás...' : 'Toca un puzle para votar'}
        </div>
      )}
    </div>
  );
}
