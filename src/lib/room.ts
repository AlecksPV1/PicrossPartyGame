import { ref, set, get, onValue, update, onDisconnect } from "firebase/database";
import { db } from "./firebase";
import { PREDEFINED_LEVELS } from "./levels";
import { COLLAGES } from "./collages";

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  isReady: boolean;
  score: number;
  vote?: string | null;
  finishedTime?: number | null;
  roundPosition?: number;
  grid?: (string | null)[][] | null; // Real-time grid sync for collage
}

export interface RoomData {
  hostId: string;
  state: 'lobby' | 'voting' | 'playing' | 'results' | 'final';
  totalRounds: number;
  currentRound: number;
  currentPuzzleId?: string | null;
  puzzleOptions?: string[];
  playedPuzzles?: string[];
  collageProgress?: {
    activeAssignments: Record<string, number>;
    completedSections: Record<number, string>;
  };
  suddenDeathEndTime?: number | null;
  gameMode?: 'classic' | 'frenzy' | 'masterpiece';
  frenzyEndTime?: number | null;
  masterpieceId?: string | null;
  players: Record<string, Player>;
  hostIsPlaying: boolean;
}

export function createRoomId(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

export function generatePlayerId(): string {
  return Math.random().toString(36).substr(2, 9);
}

// Ensure the local player ID is persistent
export function getLocalPlayerId(): string {
  let pid = localStorage.getItem("playerId");
  if (!pid) {
    pid = generatePlayerId();
    localStorage.setItem("playerId", pid);
  }
  return pid;
}

export async function createRoom(roomId: string, hostId: string, hostName: string, hostIsPlaying: boolean, rounds: number) {
  const roomRef = ref(db, `rooms/${roomId}`);
  
  const players: Record<string, Player> = {};
  if (hostIsPlaying) {
    players[hostId] = {
      id: hostId,
      name: hostName,
      isHost: true,
      isReady: true,
      score: 0
    };
  }

  const initialData: RoomData = {
    hostId: hostId,
    state: 'lobby',
    totalRounds: rounds,
    currentRound: 1,
    hostIsPlaying,
    playedPuzzles: [],
    players
  };

  await set(roomRef, initialData);
  
  // Clean up if host disconnects
  onDisconnect(roomRef).remove();
}

export async function joinRoom(roomId: string, playerId: string, playerName: string) {
  const roomRef = ref(db, `rooms/${roomId}`);
  const snap = await get(roomRef);
  
  if (!snap.exists()) {
    throw new Error("Sala no encontrada");
  }

  const playerRef = ref(db, `rooms/${roomId}/players/${playerId}`);
  
  await set(playerRef, {
    id: playerId,
    name: playerName,
    isHost: false,
    isReady: false,
    score: 0
  });

  // Remove player on disconnect
  onDisconnect(playerRef).remove();
}

export function subscribeToRoom(roomId: string, callback: (data: RoomData | null) => void) {
  const roomRef = ref(db, `rooms/${roomId}`);
  return onValue(roomRef, (snapshot) => {
    callback(snapshot.exists() ? snapshot.val() as RoomData : null);
  });
}

export async function startGame(roomId: string, puzzleId: string) {
  const roomRef = ref(db, `rooms/${roomId}`);
  await update(roomRef, {
    state: 'playing',
    currentPuzzleId: puzzleId
  });
}

export async function startVoting(roomId: string) {
  const roomRef = ref(db, `rooms/${roomId}`);
  const snap = await get(roomRef);
  
  if (!snap.exists()) return;
  const data = snap.val() as RoomData;
  const played = data.playedPuzzles || [];
  
  let allLevels: string[] = [];
  if (data.gameMode === 'masterpiece') {
    allLevels = COLLAGES.map(c => c.id);
  } else {
    // classic
    allLevels = [...PREDEFINED_LEVELS.map(l => l.id), ...COLLAGES.map(c => c.id)];
  }

  // Use actual level IDs from our levels list, excluding played if possible
  let keys = allLevels.filter(id => !played.includes(id));
  
  // If we've played all available puzzles, just allow all of them again
  if (keys.length === 0) {
    keys = allLevels;
  }
  
  const shuffled = keys.sort(() => 0.5 - Math.random());
  // Pick up to 3 options
  const options = shuffled.slice(0, 3);
  
  // Reset player votes
  const players = { ...data.players };
  for (const uid in players) {
    players[uid].vote = null;
    players[uid].finishedTime = null;
    players[uid].roundPosition = 0;
  }
  
  await update(roomRef, {
    state: 'voting',
    puzzleOptions: options,
    players,
    suddenDeathEndTime: null
  });
}

export async function startFrenzy(roomId: string, timeLimitMs: number = 3 * 60 * 1000) {
  const roomRef = ref(db, `rooms/${roomId}`);
  const snap = await get(roomRef);
  
  if (!snap.exists()) return;
  const data = snap.val() as RoomData;
  
  // Reset player votes and finished state
  const players = { ...data.players };
  for (const uid in players) {
    players[uid].vote = null;
    players[uid].finishedTime = null;
    players[uid].roundPosition = 0;
    players[uid].grid = null; // Important to reset their board
    // In Frenzy, we don't reset their score between "puzzles" since frenzy is one giant round, 
    // but we do reset their score when the Frenzy round STARTS from the lobby.
    players[uid].score = 0; 
  }
  
  await update(roomRef, {
    state: 'playing', // Go straight to playing
    frenzyEndTime: Date.now() + timeLimitMs,
    players,
    suddenDeathEndTime: null
  });
}

export async function submitPuzzle(roomId: string, playerId: string, finishedTime: number) {
  const playerRef = ref(db, `rooms/${roomId}/players/${playerId}`);
  await update(playerRef, {
    finishedTime: finishedTime
  });
}

/**
 * Next masterpiece section for a player: a free section if any is left,
 * otherwise one that others are still solving (the one with the fewest
 * racers), so nobody sits idle while the last sections get finished.
 * The first to solve a shared section takes the point.
 */
export function pickNextSection(
  totalSections: number,
  completedSections: Record<number, string> | undefined,
  activeAssignments: Record<string, number> | undefined,
  playerId: string,
): number | null {
  const completed = new Set(Object.keys(completedSections || {}).map(Number));
  const racers = new Map<number, number>();
  for (const [uid, idx] of Object.entries(activeAssignments || {})) {
    if (uid === playerId || idx === null || idx === undefined || completed.has(idx)) continue;
    racers.set(idx, (racers.get(idx) || 0) + 1);
  }
  let best: number | null = null;
  for (let i = 0; i < totalSections; i++) {
    if (completed.has(i)) continue;
    const count = racers.get(i) || 0;
    if (count === 0) return i;
    if (best === null || count < (racers.get(best) || 0)) best = i;
  }
  return best;
}

export async function startMasterpiece(roomId: string) {
  const roomRef = ref(db, `rooms/${roomId}`);
  const snap = await get(roomRef);
  
  if (!snap.exists()) return;
  const data = snap.val() as RoomData;
  
  // Pick a random collage
  const collage = COLLAGES[Math.floor(Math.random() * COLLAGES.length)];
  if (!collage) return;
  
  // Reset players
  const players = { ...data.players };
  const playerIds = Object.keys(players);
  
  // Build initial assignments: each player gets one section
  const assignments: Record<string, number> = {};
  for (const uid of playerIds) {
    players[uid].vote = null;
    players[uid].finishedTime = null;
    players[uid].roundPosition = 0;
    players[uid].grid = null;
    players[uid].score = 0;
    
    // With more players than sections, the extra ones race on shared sections.
    const next = pickNextSection(collage.sections.length, {}, assignments, uid);
    if (next !== null) assignments[uid] = next;
  }
  
  await update(roomRef, {
    state: 'playing',
    currentPuzzleId: collage.id,
    masterpieceId: collage.id,
    players,
    suddenDeathEndTime: null,
    collageProgress: {
      activeAssignments: assignments,
      completedSections: {}
    }
  });
}
