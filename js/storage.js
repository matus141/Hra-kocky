// Uloženie rozohranej hry a nastavení v prehliadači (localStorage).

const KEY_GAME = 'hra-kocky:game:v1';
const KEY_PREFS = 'hra-kocky:prefs:v1';

function get(key) {
  try {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}
function set(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* úložisko nedostupné */ }
}

export function loadGame() {
  const g = get(KEY_GAME);
  return g && g.version === 1 && g.phase !== 'finished' ? g : null;
}
export const saveGame = (g) => set(KEY_GAME, g);
export function clearGame() {
  try { localStorage.removeItem(KEY_GAME); } catch { /* nič */ }
}
export const loadPrefs = () => get(KEY_PREFS) || {};
export const savePrefs = (p) => set(KEY_PREFS, p);
