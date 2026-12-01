import { useEffect, useState, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { type RoomData, subscribeToRoom, getLocalPlayerId, pickNextSection } from '../lib/room';
import { PREDEFINED_LEVELS } from '../lib/levels';
import { COLLAGES } from '../lib/collages';
import { type PicrossPuzzle, generateRandomPuzzle } from '../lib/picross';
import PicrossBoard from '../components/PicrossBoard';
import { ref, update, runTransaction } from 'firebase/database';
import { db } from '../lib/firebase';
import { Timer, CheckCircle, PenTool, AlertTriangle, Trophy, Zap, Medal, Flag } from 'lucide-react';
import clsx from 'clsx';
import { Avatar, Confetti, Countdown, Loading, useViewport } from '../components/ui';
import { sfx } from '../lib/sound';

type MasterpieceView = 'matrix' | 'zoomin' | 'playing' | 'zoomout';

export default function Game() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomData | null>(null);
  const localPlayerId = getLocalPlayerId();
  
  const viewport = useViewport();
  const [sdTimeLeft, setSdTimeLeft] = useState<number | null>(null);
  const [mpView, setMpView] = useState<MasterpieceView>('matrix');
  const [revealedSection, setRevealedSection] = useState<number | null>(null);
  // Name of the player who finished a shared section before us.
  const [beatenBy, setBeatenBy] = useState<string | null>(null);

  useEffect(() => {
    if (!roomId) return;
    const unsubscribe = subscribeToRoom(roomId, (data) => {
      setRoom(data);
    });
    return () => unsubscribe();
  }, [roomId]);

  useEffect(() => {
    if (room?.state === 'results') {
      navigate(`/results/${roomId}`);
    }
  }, [room?.state, roomId, navigate]);

  const [frenzyPuzzle, setFrenzyPuzzle] = useState<PicrossPuzzle | null>(null);
  
  useEffect(() => {
    if (room?.gameMode === 'frenzy' && !frenzyPuzzle) {
      const myScore = room.players?.[localPlayerId]?.score || 0;
      const completedCount = Math.floor(myScore / 10);
      const cappedCount = Math.min(completedCount, 11);
      
      const nextSize = 5 + Math.floor(cappedCount / 4) * 5;
      const nextColors = 1 + (cappedCount % 4);
      
      setFrenzyPuzzle(generateRandomPuzzle(nextSize, nextColors));
    }
  }, [room?.gameMode, frenzyPuzzle, room?.players, localPlayerId]);

  // Auto-start masterpiece zoom-in when player gets an assignment
  useEffect(() => {
    if (room?.gameMode === 'masterpiece' && mpView === 'matrix') {
      const myAssignment = room.collageProgress?.activeAssignments?.[localPlayerId];
      if (myAssignment !== undefined && myAssignment !== null) {
        // Short delay to show matrix, then zoom in
        const timer = setTimeout(() => {
          setMpView('zoomin');
          sfx.whoosh();
          setTimeout(() => setMpView('playing'), 1500);
        }, 2000);
        return () => clearTimeout(timer);
      }
    }
  }, [room?.collageProgress?.activeAssignments, localPlayerId, mpView, room?.gameMode]);

  const { puzzle, collage } = useMemo(() => {
    if (room?.gameMode === 'frenzy') {
      return { puzzle: frenzyPuzzle, collage: null };
    }

    if (!room?.currentPuzzleId) return { puzzle: null, collage: null };
    
    const normal = PREDEFINED_LEVELS.find(l => l.id === room.currentPuzzleId);
    if (normal) return { puzzle: normal, collage: null };

    const col = COLLAGES.find(c => c.id === room.currentPuzzleId);
    if (col) {
      const sectionIndex = room.collageProgress?.activeAssignments?.[localPlayerId];
      if (sectionIndex !== undefined && sectionIndex !== null) {
        const section = col.sections[sectionIndex];
        if (section) {
          const p = {
            id: `${col.id}_${section.row}_${section.col}`,
            name: `${col.name} (Parte ${sectionIndex + 1})`,
            width: col.moduleSize,
            height: col.moduleSize,
            solution: section.solution,
            rowClues: section.rowClues,
            colClues: section.colClues
          };
          return { puzzle: p, collage: col };
        }
      }
      // Player has no assignment but collage exists — show matrix only
      return { puzzle: null, collage: col };
    }
    return { puzzle: null, collage: null };
  }, [room?.currentPuzzleId, room?.collageProgress?.activeAssignments, room?.gameMode, localPlayerId, frenzyPuzzle]);

  const isHost = room?.hostId === localPlayerId;
  const isSpectatingHost = isHost && !room?.hostIsPlaying;

  // Sudden Death & Frenzy Timer & Auto End
  useEffect(() => {
    if (!room || !roomId || room.state !== 'playing') return;

    if (room.gameMode === 'frenzy') {
      if (room.frenzyEndTime) {
        const interval = setInterval(() => {
          const remaining = Math.max(0, Math.ceil((room.frenzyEndTime! - Date.now()) / 1000));
          setSdTimeLeft(remaining);
          
          if (remaining <= 0 && isHost) {
            clearInterval(interval);
            handleEndRound();
          }
        }, 1000);
        return () => clearInterval(interval);
      }
      return;
    }

    // Skip sudden death for masterpiece — the game ends when the artwork is complete
    if (room.gameMode === 'masterpiece') {
      // Check if all sections are done
      if (collage && isHost) {
        const completedCount = Object.keys(room.collageProgress?.completedSections || {}).length;
        if (completedCount >= collage.sections.length) {
          handleEndRound();
        }
      }
      return;
    }

    const players = Object.values(room.players);
    const playingPlayers = players.filter(p => p.id !== room.hostId || room.hostIsPlaying);
    const totalPlaying = playingPlayers.length;
    const finishedCount = playingPlayers.filter(p => p.finishedTime).length;
    
    // Check if we need to start sudden death (host only)
    if (!collage && isHost && !room.suddenDeathEndTime && totalPlaying > 0 && finishedCount >= Math.ceil(totalPlaying / 2)) {
      if (finishedCount < totalPlaying) {
        const roomRef = ref(db, `rooms/${roomId}`);
        update(roomRef, { suddenDeathEndTime: Date.now() + 60000 });
      }
    }

    // Check if everyone is done
    if (isHost && totalPlaying > 0 && finishedCount === totalPlaying) {
      handleEndRound();
      return;
    }

    // Handle sudden death countdown
    if (room.suddenDeathEndTime) {
      const interval = setInterval(() => {
        const remaining = Math.max(0, Math.ceil((room.suddenDeathEndTime! - Date.now()) / 1000));
        setSdTimeLeft(remaining);
        
        if (remaining <= 0 && isHost) {
          clearInterval(interval);
          handleEndRound();
        }
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setSdTimeLeft(null);
    }
  }, [room, roomId, isHost, collage]);

  const handleEndRound = async () => {
    if (!roomId || !room) return;
    
    const players = Object.values(room.players);
    const updatedPlayers = { ...room.players };
    
    const POINTS = [100, 80, 60, 40];
    
    if (room.gameMode === 'masterpiece') {
      // In masterpiece, score is already tracked per-puzzle. No extra assignment needed.
    } else if (room.gameMode !== 'frenzy') {
      players.forEach(p => {
        if (p.finishedTime && p.roundPosition) {
          const pts = POINTS[p.roundPosition - 1] || 20;
          updatedPlayers[p.id].score += pts;
        } else if (!p.isHost || room.hostIsPlaying) {
          updatedPlayers[p.id].score += 10;
        }
      });
    }

    const roomRef = ref(db, `rooms/${roomId}`);
    await update(roomRef, {
      state: 'results',
      players: updatedPlayers,
      suddenDeathEndTime: null,
      frenzyEndTime: null
    });
  };

  const handleComplete = async () => {
    if (!roomId || !room) return;
    
    if (room.gameMode === 'frenzy') {
      const newScore = (room.players[localPlayerId]?.score || 0) + 10;
      setFrenzyBonus(b => b + 1);
      await update(ref(db), { [`rooms/${roomId}/players/${localPlayerId}/score`]: newScore });
      
      const completedCount = Math.floor(newScore / 10);
      const cappedCount = Math.min(completedCount, 11);
      
      const nextSize = 5 + Math.floor(cappedCount / 4) * 5;
      const nextColors = 1 + (cappedCount % 4);
      
      setFrenzyPuzzle(generateRandomPuzzle(nextSize, nextColors));
      return;
    }

    if (collage) {
      const currentSectionIndex = room.collageProgress?.activeAssignments?.[localPlayerId];
      if (currentSectionIndex === undefined || currentSectionIndex === null) return;

      // Several players may race on the same section: only the first one to
      // claim it gets the point.
      const claim = await runTransaction(
        ref(db, `rooms/${roomId}/collageProgress/completedSections/${currentSectionIndex}`),
        (current) => (current == null ? localPlayerId : undefined),
      );
      if (!claim.committed) return; // Someone else won; the "beaten" effect moves us on.

      // Zoom out to reveal
      setRevealedSection(currentSectionIndex);
      setMpView('zoomout');
      sfx.reveal();

      const completedSections = { ...room.collageProgress?.completedSections, [currentSectionIndex]: localPlayerId };
      const next = pickNextSection(collage.sections.length, completedSections, room.collageProgress?.activeAssignments, localPlayerId);

      await update(ref(db), {
        [`rooms/${roomId}/players/${localPlayerId}/score`]: (room.players[localPlayerId]?.score || 0) + 1,
        [`rooms/${roomId}/players/${localPlayerId}/grid`]: null,
        [`rooms/${roomId}/collageProgress/activeAssignments/${localPlayerId}`]: next,
      });

      // After zoom-out animation, go back to matrix then zoom into next puzzle
      setTimeout(() => {
        setRevealedSection(null);
        setMpView('matrix');
      }, 2500);
      return;
    }

    const finishedCount = Object.values(room.players).filter(p => p.finishedTime).length;
    const position = finishedCount + 1;
    
    await update(ref(db), { [`rooms/${roomId}/players/${localPlayerId}/finishedTime`]: Date.now(), [`rooms/${roomId}/players/${localPlayerId}/roundPosition`]: position });
  };

  const handleGridChange = (grid: (string | null)[][]) => {
    if (!collage || !roomId) return;
    update(ref(db), { [`rooms/${roomId}/players/${localPlayerId}/grid`]: grid });
  };

  // ---- Presentation state: countdown, celebrations and timer sounds ----
  const [countdownDone, setCountdownDone] = useState<string | null>(null);
  const [frenzyBonus, setFrenzyBonus] = useState(0);
  const iFinished = room?.players?.[localPlayerId]?.finishedTime != null;

  // Ticking clock during the last 10 seconds.
  useEffect(() => {
    if (sdTimeLeft !== null && sdTimeLeft > 0 && sdTimeLeft <= 10 && !iFinished) sfx.tick();
  }, [sdTimeLeft, iFinished]);

  // Alarm when sudden death kicks in.
  const hadSuddenDeath = useRef(false);
  useEffect(() => {
    const active = !!room?.suddenDeathEndTime;
    if (active && !hadSuddenDeath.current && !iFinished) sfx.error();
    hadSuddenDeath.current = active;
  }, [room?.suddenDeathEndTime, iFinished]);

  // Fanfare when the local player finishes a classic round.
  const wasFinished = useRef(iFinished);
  useEffect(() => {
    if (iFinished && !wasFinished.current) sfx.fanfare();
    wasFinished.current = iFinished;
  }, [iFinished]);

  const masterpieceDone = !!collage && Object.keys(room?.collageProgress?.completedSections || {}).length >= collage.sections.length;
  useEffect(() => {
    if (masterpieceDone) sfx.fanfare();
  }, [masterpieceDone]);

  // Masterpiece: when someone else finishes the section we were racing on (or
  // we have nothing assigned while sections remain), jump to the next one.
  const myMpSection = room?.collageProgress?.activeAssignments?.[localPlayerId];
  const completedMap = room?.collageProgress?.completedSections;
  useEffect(() => {
    if (!room || !roomId || !collage || room.gameMode !== 'masterpiece' || room.state !== 'playing') return;
    if (masterpieceDone || isSpectatingHost || (mpView !== 'matrix' && mpView !== 'playing')) return;
    const mine = myMpSection ?? null;
    const winner = mine !== null ? completedMap?.[mine] : undefined;
    if (mine !== null && (winner === undefined || winner === localPlayerId)) return;

    if (mine !== null && winner) {
      setBeatenBy(room.players[winner]?.name || 'Otro jugador');
      setRevealedSection(mine);
      setMpView('zoomout');
      sfx.error();
      setTimeout(() => {
        setRevealedSection(null);
        setBeatenBy(null);
        setMpView('matrix');
      }, 2500);
    }
    const next = pickNextSection(collage.sections.length, completedMap, room.collageProgress?.activeAssignments, localPlayerId);
    if (next !== mine) {
      update(ref(db), {
        [`rooms/${roomId}/collageProgress/activeAssignments/${localPlayerId}`]: next,
        [`rooms/${roomId}/players/${localPlayerId}/grid`]: null,
      });
    }
  }, [room, roomId, collage, masterpieceDone, isSpectatingHost, mpView, myMpSection, completedMap, localPlayerId]);

  if (!room) return <Loading text="Cargando partida..." />;

  const myPlayer = room.players[localPlayerId];
  const amIFinished = myPlayer?.finishedTime != null;

  const sortedPlayers = Object.values(room.players).sort((a, b) => b.score - a.score);

  // ============ MASTERPIECE MATRIX RENDERER ============
  const renderMasterpieceMatrix = (pixelSize: number = 8, showScoreboard: boolean = false, dark = false) => {
    if (!collage) return null;
    const completedSections = room.collageProgress?.completedSections || {};
    const mySection = room.collageProgress?.activeAssignments?.[localPlayerId];
    const done = Object.keys(completedSections).length;
    // Shrink the painting so it always fits on screen (TVs are wide but short).
    const wide = viewport.width >= 768 && viewport.width > viewport.height;
    const fit = Math.floor(Math.min(
      (viewport.height * (wide ? 0.58 : 0.5)) / (collage.modulesY * collage.moduleSize),
      (viewport.width * (wide && showScoreboard ? 0.5 : 0.9)) / (collage.modulesX * collage.moduleSize),
    ));
    pixelSize = Math.max(3, Math.min(wide ? Math.max(pixelSize, fit) : pixelSize, fit));

    return (
      <div className={clsx('flex items-center w-full', wide && showScoreboard ? 'flex-row justify-center gap-12' : 'flex-col gap-6')}>
        <div className="flex flex-col items-center gap-6">
        <div
          className="relative p-2 rounded-2xl mx-auto bg-amber-900"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${collage.modulesX}, auto)`,
            gap: '2px',
            boxShadow: '0 0 0 6px #fbbf24, 0 0 0 10px #92400e, 0 20px 40px rgba(0,0,0,0.4)',
          }}
        >
          {collage.sections.map((section, sIdx) => {
            const isCompleted = completedSections[sIdx] !== undefined;
            const isMyTarget = mySection === sIdx;
            const justRevealed = revealedSection === sIdx;
            const shown = isCompleted || justRevealed;

            return (
              <div
                key={sIdx}
                className={clsx(
                  'relative transition-all duration-700',
                  justRevealed && 'ring-4 ring-amber-300 scale-110 z-10 animate-pop-in',
                  isMyTarget && mpView === 'zoomin' && 'ring-4 ring-white animate-pulse z-10'
                )}
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${collage.moduleSize}, ${pixelSize}px)`,
                  gridTemplateRows: `repeat(${collage.moduleSize}, ${pixelSize}px)`,
                }}
              >
                {section.solution.flat().map((color, pIdx) => (
                  <div
                    key={pIdx}
                    className="transition-colors duration-500"
                    style={{ backgroundColor: shown ? (color || '#fffdf6') : (isMyTarget ? '#7c3aed' : '#4b5563') }}
                  />
                ))}
                {!shown && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-white/40 font-display font-bold" style={{ fontSize: pixelSize * 3 }}>{isMyTarget ? '★' : '?'}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className={clsx('w-full max-w-xs h-4 rounded-full overflow-hidden', dark ? 'bg-white/20' : 'bg-white/40')}>
          <div className="h-full bg-gradient-to-r from-amber-300 to-emerald-400 transition-all duration-700" style={{ width: `${(done / collage.sections.length) * 100}%` }} />
        </div>
        <div className="text-white font-display font-semibold -mt-3">{done} / {collage.sections.length} secciones</div>
        </div>

        {/* Scoreboard */}
        {showScoreboard && (
          <div className={clsx('card p-4', wide ? 'w-[22rem] shrink-0' : 'w-full max-w-md')}>
            <h4 className="text-lg font-bold text-slate-700 mb-3 flex items-center gap-2">
              <Trophy size={20} className="text-amber-500" /> Marcador
            </h4>
            <div className="space-y-2">
              {sortedPlayers.map(p => (
                <div key={p.id} className="flex items-center gap-3 p-2 bg-violet-50 rounded-2xl">
                  <Avatar id={p.id} name={p.name} size={32} />
                  <span className="font-extrabold text-slate-800 flex-1 truncate">{p.name}</span>
                  <span className="chip bg-emerald-100 text-emerald-700">{p.score} {p.score === 1 ? 'puzle' : 'puzles'}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const modeLabel = collage ? collage.name : room.gameMode === 'frenzy' ? 'Frenesí' : 'Ronda en curso';

  // ============ HOST SPECTATOR ============
  if (isSpectatingHost) {
    return (
      <div className="flex-1 flex flex-col items-center px-4 pb-10 pt-16 md:landscape:pt-4 md:landscape:pb-4">
        <h2 className="title-outline text-4xl sm:text-5xl mb-6 md:landscape:mb-4 text-center">{modeLabel}</h2>

        {sdTimeLeft !== null && (
          <div className={clsx('btn btn-danger text-5xl px-8 py-4 mb-8 pointer-events-none', sdTimeLeft <= 10 && 'animate-pulse')}>
            {room.gameMode === 'frenzy' ? <Zap size={44} /> : <AlertTriangle size={44} />}
            <span className="font-display">{sdTimeLeft}s</span>
          </div>
        )}

        {collage ? (
          <>
            {masterpieceDone && <Confetti />}
            {renderMasterpieceMatrix(12, true)}
          </>
        ) : (
          <div className="w-full max-w-2xl card p-6">
            <h3 className="text-xl font-bold mb-4 text-slate-800">{room.gameMode === 'frenzy' ? 'Marcador en vivo' : 'Estado en vivo'}</h3>
            <div className="space-y-3">
              {Object.values(room.players)
                .filter(p => !p.isHost)
                .sort(room.gameMode === 'frenzy'
                  ? (a, b) => b.score - a.score
                  : (a, b) => (a.roundPosition || 999) - (b.roundPosition || 999))
                .map((p, i) => (
                  <div key={p.id} className="flex items-center gap-3 p-3 bg-violet-50 rounded-2xl animate-slide-in-right" style={{ animationDelay: `${i * 60}ms` }}>
                    <Avatar id={p.id} name={p.name} />
                    <span className="font-extrabold text-xl text-slate-800 flex-1 truncate">{p.name}</span>
                    {room.gameMode === 'frenzy' ? (
                      <span key={p.score} className="font-display font-bold text-2xl text-amber-500 animate-pop">{p.score} pts</span>
                    ) : p.finishedTime ? (
                      <span className="chip bg-emerald-100 text-emerald-700 animate-pop-in"><CheckCircle size={16} /> ¡Terminó! #{p.roundPosition}</span>
                    ) : (
                      <span className="chip bg-slate-100 text-slate-400"><PenTool size={14} className="animate-wiggle" /> Resolviendo...</span>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        <button onClick={handleEndRound} className="mt-8 md:landscape:mt-4 btn btn-light text-rose-500 text-sm">Forzar fin de ronda</button>
      </div>
    );
  }

  // ============ PLAYER: MASTERPIECE VIEWS ============
  if (room.gameMode === 'masterpiece' && collage) {
    // No more sections available — player is done, waiting
    const myAssignment = room.collageProgress?.activeAssignments?.[localPlayerId];
    const noMoreSections = myAssignment === undefined || myAssignment === null;

    if (masterpieceDone) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-10 gap-6">
          <Confetti />
          <h2 className="title-outline text-4xl sm:text-5xl text-center animate-pop-in">¡Obra completada!</h2>
          {renderMasterpieceMatrix(10, true)}
          <p className="text-white/80 font-display font-semibold animate-pulse">Esperando resultados...</p>
        </div>
      );
    }

    if (noMoreSections && mpView !== 'zoomout') {
      return (
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-10 gap-6">
          <h2 className="title-outline text-3xl text-center">¡Buen trabajo! Esperando a los demás...</h2>
          {renderMasterpieceMatrix(8, true)}
        </div>
      );
    }

    if (mpView === 'matrix' || mpView === 'zoomin') {
      return (
        <div className={clsx(
          'flex-1 flex flex-col items-center justify-center px-4 py-10 gap-6 bg-slate-950/60 transition-all duration-1000',
          mpView === 'zoomin' && 'scale-150 opacity-0'
        )}>
          <h2 className="title-outline text-3xl">{collage.name}</h2>
          {renderMasterpieceMatrix(8, false, true)}
          <div className="text-white/70 font-display font-semibold animate-pulse">Tu siguiente sección es la ★</div>
        </div>
      );
    }

    if (mpView === 'zoomout') {
      return (
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-10 gap-6 bg-slate-950/60 animate-zoom-in">
          <h2 className="title-outline text-4xl text-amber-300 text-center">
            {beatenBy ? `¡${beatenBy} la terminó primero!` : '¡Sección revelada!'}
          </h2>
          {renderMasterpieceMatrix(8, true, true)}
        </div>
      );
    }

    // mpView === 'playing'
    if (!puzzle) return <Loading text="Cargando puzle..." />;

    const rivals = Object.entries(room.collageProgress?.activeAssignments || {})
      .filter(([uid, idx]) => uid !== localPlayerId && idx === myAssignment)
      .map(([uid]) => room.players[uid]?.name)
      .filter(Boolean);

    return (
      <div className="flex-1 flex flex-col items-center pb-8 pt-16 px-2 animate-zoom-in">
        <div className="mb-4 text-center">
          <span className="chip bg-white text-violet-600 text-base shadow-lg">
            🎨 {collage.name} · Tu puzle #{(room.players[localPlayerId]?.score || 0) + 1}
          </span>
          {rivals.length > 0 && (
            <div className="mt-2">
              <span className="chip bg-amber-300 text-amber-900 text-base shadow-lg animate-pop-in">
                <Flag size={16} /> ¡Carrera! Compites contra {rivals.join(', ')}
              </span>
            </div>
          )}
        </div>
        <PicrossBoard
          key={puzzle.id}
          puzzle={puzzle}
          saveKey={`${roomId}_mp_${puzzle.id}`}
          onComplete={handleComplete}
          onChange={handleGridChange}
        />
      </div>
    );
  }

  // ============ PLAYER: CLASSIC / FRENZY ============
  if (!puzzle) return <Loading text="Cargando partida..." />;

  const isFrenzy = room.gameMode === 'frenzy';
  // Frenzy counts down once at the start; classic once per puzzle.
  const countdownId = isFrenzy ? 'frenzy' : puzzle.id;
  const showCountdown = !amIFinished && countdownDone !== countdownId && !(isFrenzy && frenzyBonus > 0);

  return (
    <div className="flex-1 flex flex-col items-center pb-8 pt-16 px-2">
      {showCountdown && <Countdown onDone={() => setCountdownDone(countdownId)} />}

      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
        <span className="chip bg-white text-violet-700 text-base shadow-lg">
          {isFrenzy ? <Zap size={16} /> : <PenTool size={16} />} {isFrenzy ? `Frenesí · ${puzzle.width}x${puzzle.height}` : `Ronda ${room.currentRound}/${room.totalRounds}`}
        </span>
        {isFrenzy && (
          <span key={frenzyBonus} className="chip bg-amber-300 text-amber-900 text-base shadow-lg animate-pop">
            <Trophy size={16} /> {myPlayer?.score || 0} pts
          </span>
        )}
        {sdTimeLeft !== null && !amIFinished && (
          <span className={clsx('chip text-base shadow-lg', isFrenzy ? 'bg-white text-slate-700' : 'bg-rose-500 text-white', sdTimeLeft <= 10 && 'bg-rose-500 text-white animate-pulse')}>
            <Timer size={16} /> {sdTimeLeft}s
          </span>
        )}
      </div>

      {sdTimeLeft !== null && !amIFinished && !isFrenzy && (
        <div className="btn btn-danger text-xl mb-4 pointer-events-none animate-shake">
          <AlertTriangle /> ¡Muerte súbita! ¡Apúrate!
        </div>
      )}

      {isFrenzy && frenzyBonus > 0 && (
        <div key={frenzyBonus} className="pointer-events-none fixed inset-x-0 top-1/3 z-30 flex justify-center">
          <span className="title-outline text-7xl text-amber-300 animate-count-pop">+10</span>
        </div>
      )}

      {amIFinished ? (
        <div className="flex-1 flex flex-col items-center justify-center p-4 w-full">
          <Confetti />
          <div className="card p-8 text-center max-w-md w-full animate-pop-in">
            <Medal
              size={96}
              className={clsx('mx-auto mb-2 animate-float', myPlayer.roundPosition === 1 ? 'text-amber-400' : myPlayer.roundPosition === 2 ? 'text-slate-400' : myPlayer.roundPosition === 3 ? 'text-orange-500' : 'text-violet-400')}
            />
            <h2 className="text-4xl font-bold mb-1 text-slate-800">¡Puzle completado!</h2>
            <p className="font-display text-2xl text-violet-600">Llegaste en el lugar #{myPlayer.roundPosition}</p>
            <div className="mt-6 space-y-2 text-left">
              {Object.values(room.players)
                .filter(p => p.id !== room.hostId || room.hostIsPlaying)
                .sort((a, b) => (a.roundPosition || 999) - (b.roundPosition || 999))
                .map(p => (
                  <div key={p.id} className="flex items-center gap-3 bg-violet-50 rounded-2xl p-2">
                    <Avatar id={p.id} name={p.name} size={32} />
                    <span className="font-extrabold flex-1 truncate">{p.name}</span>
                    {p.finishedTime
                      ? <span className="chip bg-emerald-100 text-emerald-700">#{p.roundPosition}</span>
                      : <span className="chip bg-slate-100 text-slate-400">Resolviendo...</span>}
                  </div>
                ))}
            </div>
          </div>
        </div>
      ) : (
        <PicrossBoard
          key={puzzle.id}
          puzzle={puzzle}
          saveKey={`${roomId}_${room.currentRound}_${puzzle.id}`}
          onComplete={handleComplete}
          onChange={handleGridChange}
        />
      )}
    </div>
  );
}
