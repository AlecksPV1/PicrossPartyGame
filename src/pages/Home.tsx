import { useNavigate } from 'react-router-dom';
import { Users, LogIn, GraduationCap, Brush, Monitor, Gamepad2 } from 'lucide-react';
import { useState } from 'react';
import clsx from 'clsx';
import { createRoom, createRoomId, getLocalPlayerId, joinRoom } from '../lib/room';
import { Logo } from '../components/ui';
import { sfx } from '../lib/sound';

export default function Home() {
  const navigate = useNavigate();
  const [pin, setPin] = useState(() => {
    const searchParams = new URLSearchParams(window.location.search);
    return searchParams.get('join') || '';
  });
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('playerName') || '';
    } catch {
      return '';
    }
  });
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [loading, setLoading] = useState(false);

  // Host Configuration
  const [rounds] = useState(3);
  const [hostIsPlaying, setHostIsPlaying] = useState(true);

  const showError = (msg: string) => {
    setError(msg);
    setErrorKey(k => k + 1);
    sfx.error();
  };

  const rememberName = () => {
    try {
      localStorage.setItem('playerName', name);
    } catch {
      // Not critical.
    }
  };

  const handleCreateRoom = async () => {
    // A screen-only host (TV) never appears as a player, so no nickname is needed.
    if (!name && hostIsPlaying) {
      showError('Por favor, ingresa tu apodo primero');
      return;
    }
    setLoading(true);
    setError(null);
    sfx.join();
    try {
      if (name) rememberName();
      const playerId = getLocalPlayerId();
      const newRoomId = createRoomId();
      await createRoom(newRoomId, playerId, name, hostIsPlaying, rounds);
      navigate(`/lobby/${newRoomId}`);
    } catch (err: any) {
      showError(err.message || 'Error al crear la sala');
      setLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!name) {
      showError('Por favor, ingresa tu apodo primero');
      return;
    }
    if (!pin || pin.length !== 4) {
      showError('El PIN debe tener 4 caracteres');
      return;
    }
    setLoading(true);
    setError(null);
    sfx.join();
    try {
      rememberName();
      const playerId = getLocalPlayerId();
      await joinRoom(pin.toUpperCase(), playerId, name);
      navigate(`/lobby/${pin.toUpperCase()}`);
    } catch (err: any) {
      showError(err.message || 'Error al unirse a la sala. Verifica el PIN.');
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col md:landscape:flex-row md:landscape:gap-16 items-center justify-center px-4 py-10 md:landscape:py-6">
      <div className="mb-8 md:landscape:mb-0">
        <Logo />
        <p className="text-center text-white/90 font-display font-semibold text-lg mt-3">¡Pinta, piensa y gana con tus amigos!</p>
      </div>

      <div className="w-full max-w-md flex flex-col items-center">
      <div className="w-full card p-6 sm:p-8 md:landscape:p-6 animate-pop-in" style={{ animationDelay: '150ms' }}>
        {error && (
          <div key={errorKey} className="mb-5 p-3 bg-rose-100 border-2 border-rose-300 text-rose-600 rounded-2xl font-extrabold text-sm text-center animate-shake">
            {error}
          </div>
        )}

        <div className="space-y-6">
          <div>
            <label className="label">Tu apodo</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Pikachu, Juan..."
              maxLength={16}
              className="input text-lg"
            />
          </div>

          <div>
            <label className="label">Entrar a una sala</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && handleJoinRoom()}
                placeholder="PIN"
                maxLength={4}
                inputMode="numeric"
                className="input flex-1 w-0 text-center text-2xl font-display tracking-[0.4em] uppercase"
              />
              <button onClick={handleJoinRoom} disabled={loading} className="btn btn-success">
                <LogIn size={20} /> Entrar
              </button>
            </div>
          </div>

          <div className="relative flex items-center">
            <div className="flex-grow border-t-4 border-dotted border-violet-100" />
            <span className="mx-3 text-violet-300 font-display font-bold text-sm">O CREA UNA SALA</span>
            <div className="flex-grow border-t-4 border-dotted border-violet-100" />
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: true, label: 'Jugar y competir', icon: Gamepad2 },
                { value: false, label: 'Solo pantalla', icon: Monitor },
              ].map(({ value, label, icon: Icon }) => (
                <button
                  key={label}
                  onClick={() => { setHostIsPlaying(value); sfx.click(); }}
                  className={clsx(
                    'flex flex-col items-center gap-1 p-3 rounded-2xl border-4 font-display font-semibold text-sm transition-all',
                    hostIsPlaying === value
                      ? 'border-violet-400 bg-violet-50 text-violet-700 scale-[1.03]'
                      : 'border-slate-100 text-slate-400 hover:border-violet-200'
                  )}
                >
                  <Icon size={24} />
                  {label}
                </button>
              ))}
            </div>

            <button onClick={handleCreateRoom} disabled={loading} className="btn btn-primary w-full text-xl py-4">
              <Users size={24} /> Crear sala
            </button>
          </div>
        </div>
      </div>

      <div className="flex gap-3 mt-8 md:landscape:mt-6 w-full animate-fade-up" style={{ animationDelay: '300ms' }}>
        <button onClick={() => { sfx.click(); navigate('/tutorial'); }} className="btn btn-warning flex-1">
          <GraduationCap size={20} /> Tutorial
        </button>
        <button onClick={() => { sfx.click(); navigate('/editor'); }} className="btn btn-dark flex-1">
          <Brush size={20} /> Creador
        </button>
      </div>
      </div>
    </div>
  );
}
