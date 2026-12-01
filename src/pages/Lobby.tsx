import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, Play, Crown, Swords, Zap, Palette } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState } from 'react';
import { ref, update } from 'firebase/database';
import clsx from 'clsx';
import { db } from '../lib/firebase';
import { type RoomData, subscribeToRoom, getLocalPlayerId, startVoting, startFrenzy, startMasterpiece } from '../lib/room';
import { Avatar, Loading } from '../components/ui';
import { sfx } from '../lib/sound';

const MODES = [
  { id: 'classic', name: 'Clásico', desc: 'Voten un dibujo y compitan por terminarlo primero.', icon: Swords, color: 'violet' },
  { id: 'frenzy', name: 'Frenesí', desc: '3 minutos para resolver todos los puzles que puedas.', icon: Zap, color: 'amber' },
  { id: 'masterpiece', name: 'Grandes Obras', desc: 'Todos juntos pintan una pintura famosa por partes.', icon: Palette, color: 'emerald' },
] as const;

const MODE_STYLES = {
  violet: { active: 'border-violet-400 bg-violet-50 text-violet-700', icon: 'bg-violet-500' },
  amber: { active: 'border-amber-400 bg-amber-50 text-amber-700', icon: 'bg-amber-400' },
  emerald: { active: 'border-emerald-400 bg-emerald-50 text-emerald-700', icon: 'bg-emerald-500' },
};

export default function Lobby() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomData | null>(null);
  const [loading, setLoading] = useState(true);

  const localPlayerId = getLocalPlayerId();

  useEffect(() => {
    if (!roomId) return;
    const unsubscribe = subscribeToRoom(roomId, (data) => {
      setRoom(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [roomId]);

  useEffect(() => {
    if (room?.state === 'voting') {
      navigate(`/voting/${roomId}`);
    } else if (room?.state === 'playing') {
      navigate(`/game/${roomId}`);
    }
  }, [room?.state, roomId, navigate]);

  // Little jingle whenever someone joins.
  const playerCount = Object.keys(room?.players || {}).length;
  const prevCount = useRef(playerCount);
  useEffect(() => {
    if (playerCount > prevCount.current) sfx.join();
    prevCount.current = playerCount;
  }, [playerCount]);

  if (loading) return <Loading text="Cargando sala..." />;

  if (!room) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-6 p-4">
        <h2 className="title-outline text-4xl text-center">Sala no encontrada o cerrada</h2>
        <button onClick={() => navigate('/')} className="btn btn-light">Volver al inicio</button>
      </div>
    );
  }

  const isHost = room.hostId === localPlayerId;
  const players = Object.values(room.players || {});
  // A screen-only host is never in the player list, so only playing hosts count.
  const playingCount = players.filter(p => !p.isHost || room.hostIsPlaying).length;
  const currentMode = room.gameMode || 'classic';
  const modeInfo = MODES.find(m => m.id === currentMode)!;

  const setRoomField = (fields: Partial<RoomData>) => {
    sfx.click();
    update(ref(db, `rooms/${roomId}`), fields);
  };

  const handleStartVoting = async () => {
    if (isHost && roomId) {
      sfx.whoosh();
      if (room.gameMode === 'frenzy') {
        await startFrenzy(roomId);
      } else if (room.gameMode === 'masterpiece') {
        await startMasterpiece(roomId);
      } else {
        await startVoting(roomId);
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col pt-4 pb-8 short:pb-2 short:pt-2 px-4 max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between mb-4 pr-28">
        <button onClick={() => navigate('/')} className="btn-icon" aria-label="Volver">
          <ArrowLeft size={24} />
        </button>
        <div className="text-center">
          <div className="text-xs font-extrabold text-white/80 uppercase tracking-[0.3em]">Sala</div>
          <div className="title-outline text-5xl tracking-widest">{roomId}</div>
        </div>
        <div className="w-12" />
      </div>

      <div className="flex-1 flex flex-col md:flex-row gap-6 md:landscape:gap-4">
        <div className="md:w-1/3 flex flex-col items-center p-6 card animate-zoom-in">
          <h3 className="text-xl font-bold text-violet-700 mb-4">¡Invita a tus amigos!</h3>
          <div className="bg-white p-3 rounded-2xl mb-4 border-4 border-violet-100">
            <QRCodeSVG
              value={`${window.location.origin}/?join=${roomId}`}
              size={180}
              style={{ width: '11rem', height: '11rem' }}
              level="H"
              fgColor="#4c1d95"
            />
          </div>
          <p className="text-sm text-slate-500 text-center font-bold">
            Escanea el código o entra en<br />
            <span className="text-violet-500">{window.location.host}</span><br />
            con el PIN <span className="font-display text-2xl text-slate-800 tracking-widest">{roomId}</span>
          </p>
        </div>

        <div className="md:flex-1 flex flex-col gap-6 md:landscape:gap-4">
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Users className="text-violet-500" />
              <h3 className="text-xl font-bold text-slate-800">Jugadores</h3>
              <span className="chip bg-violet-100 text-violet-700 ml-auto">{playingCount}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[18rem] md:landscape:max-h-[12rem] overflow-y-auto">
              {players.length === 0 && <div className="text-slate-400 font-bold text-center py-8 col-span-full">Esperando jugadores...</div>}
              {players.map((p, i) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 bg-violet-50 p-2.5 rounded-2xl animate-pop-in"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <Avatar id={p.id} name={p.name} />
                  <span className="font-extrabold text-slate-800 truncate">{p.name}</span>
                  {p.id === localPlayerId && <span className="chip bg-white text-violet-500 text-xs">Tú</span>}
                  {p.isHost && <Crown size={18} className="text-amber-500 ml-auto shrink-0" fill="currentColor" />}
                </div>
              ))}
            </div>
          </div>

          {isHost ? (
            <div className="card p-5">
              <h3 className="text-xl font-bold text-slate-800 mb-4">Modo de juego</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {MODES.map(mode => {
                  const active = currentMode === mode.id;
                  const styles = MODE_STYLES[mode.color];
                  return (
                    <button
                      key={mode.id}
                      onClick={() => setRoomField({ gameMode: mode.id })}
                      className={clsx(
                        'flex sm:flex-col items-center sm:items-start gap-3 p-3 rounded-2xl border-4 text-left transition-all',
                        active ? `${styles.active} scale-[1.03]` : 'border-slate-100 text-slate-500 hover:border-slate-200'
                      )}
                    >
                      <span className={clsx('w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0', active ? styles.icon : 'bg-slate-300')}>
                        <mode.icon size={22} />
                      </span>
                      <span>
                        <span className="block font-display font-bold text-lg leading-tight">{mode.name}</span>
                        <span className="block text-xs font-bold opacity-80 mt-0.5 short:hidden">{mode.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {currentMode === 'classic' && (
                <div className="mt-5">
                  <label className="label">Rondas</label>
                  <div className="flex gap-2">
                    {[1, 3, 5].map(n => (
                      <button
                        key={n}
                        onClick={() => setRoomField({ totalRounds: n })}
                        className={clsx(
                          'flex-1 py-2 rounded-xl border-4 font-display font-bold text-lg transition-all',
                          (room.totalRounds || 3) === n ? 'border-violet-400 bg-violet-500 text-white' : 'border-slate-100 text-slate-500 hover:border-violet-200'
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card p-5 flex items-center gap-4">
              <span className={clsx('w-14 h-14 rounded-2xl flex items-center justify-center text-white', MODE_STYLES[modeInfo.color].icon)}>
                <modeInfo.icon size={30} />
              </span>
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wide">Modo seleccionado</span>
                <div className="text-2xl font-display font-bold text-slate-800">{modeInfo.name}</div>
                <div className="text-sm font-bold text-slate-500">{modeInfo.desc}</div>
              </div>
            </div>
          )}

          {isHost ? (
            <button onClick={handleStartVoting} disabled={playingCount < 1} className="btn btn-success w-full text-2xl py-5">
              <Play size={28} fill="currentColor" />
              {room.gameMode === 'frenzy' ? '¡Empezar Frenesí!' : room.gameMode === 'masterpiece' ? '¡Empezar Obra!' : '¡Empezar votación!'}
            </button>
          ) : (
            <div className="card-tint p-4 text-center font-display font-semibold text-lg animate-pulse">
              Esperando a que el host inicie la partida...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
