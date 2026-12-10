const LB_STORAGE_KEY = 'siliconiq_leaderboard_v1';
const PLAYER_STORAGE_KEY = 'siliconiq_player_name';
const MAX_ENTRIES = 50;

export function getSavedPlayerName() {
  return localStorage.getItem(PLAYER_STORAGE_KEY) || '';
}

export function savePlayerName(name) {
  localStorage.setItem(PLAYER_STORAGE_KEY, name);
}

export function getLeaderboard(modeFilter = 'all') {
  try {
    const raw = localStorage.getItem(LB_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const filtered = modeFilter === 'all' ? list : list.filter((e) => e.mode === modeFilter);
    return filtered.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return b.timestamp - a.timestamp;
    });
  } catch {
    return [];
  }
}

export function addLeaderboardEntry(entry) {
  const list = getLeaderboard('all');
  const record = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    player: (entry.player || 'Anonymous').trim().slice(0, 18) || 'Anonymous',
    mode: entry.mode,
    score: entry.score,
    accuracy: entry.accuracy,
    correct: entry.correct,
    total: entry.total,
    timestamp: Date.now(),
  };
  list.push(record);
  list.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return b.timestamp - a.timestamp;
  });
  const trimmed = list.slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(LB_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors cleanly
  }
  return record;
}

export function clearLeaderboard() {
  localStorage.removeItem(LB_STORAGE_KEY);
}

export function formatEntryDate(ts) {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}
