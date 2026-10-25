import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Game from './pages/Game';
import Lobby from './pages/Lobby';
import Voting from './pages/Voting';
import Results from './pages/Results';
import Editor from './pages/Editor';
import Tutorial from './pages/Tutorial';
import { SoundToggle } from './components/ui';
import { playMusic } from './lib/sound';

function AnimatedRoutes() {
  const location = useLocation();

  // Upbeat track while playing, a calmer one in menus.
  useEffect(() => {
    playMusic(location.pathname.startsWith('/game') ? 'game' : 'menu');
  }, [location.pathname]);

  return (
    <main key={location.pathname} className="flex-1 w-full flex flex-col animate-page-in">
      <Routes location={location}>
        <Route path="/" element={<Home />} />
        <Route path="/lobby/:roomId" element={<Lobby />} />
        <Route path="/voting/:roomId" element={<Voting />} />
        <Route path="/game/:roomId" element={<Game />} />
        <Route path="/results/:roomId" element={<Results />} />
        <Route path="/editor" element={<Editor />} />
        <Route path="/tutorial" element={<Tutorial />} />
      </Routes>
    </main>
  );
}

function App() {
  return (
    <Router>
      <div className="min-h-[100dvh] flex flex-col">
        <SoundToggle />
        <AnimatedRoutes />
      </div>
    </Router>
  );
}

export default App;
