// Celá hra: hráči a tímy, poradie, kolá, koniec hry a remíza.
// Stav je obyčajný JSON objekt, dá sa priamo uložiť do localStorage.

import * as turn from './turn.js';

export const TARGETS = [500, 1000, 1500, 2000];
export const MAX_PLAYERS = 6;
export const AI_NAME = 'Počítač';

// Rozdelenie hráčov (indexy) do tímov. Tímy existujú iba pri 4 a 6 hráčoch.
export const TEAM_LAYOUTS = Object.freeze({
  '2x2': { players: 4, label: '2 tímy po 2 hráčoch', teams: [[0, 2], [1, 3]] },
  '3x2': { players: 6, label: '3 tímy po 2 hráčoch', teams: [[0, 3], [1, 4], [2, 5]] },
  '2x3': { players: 6, label: '2 tímy po 3 hráčoch', teams: [[0, 2, 4], [1, 3, 5]] },
});

export const teamOptionsFor = (count) =>
  Object.entries(TEAM_LAYOUTS).filter(([, l]) => l.players === count).map(([key, l]) => ({ key, label: l.label }));

const clone = (o) => JSON.parse(JSON.stringify(o));

/**
 * @param {{players:string[], target:number, teams?:string|null}} settings
 */
export function createGame(settings) {
  const { players, target, teams = null } = settings;
  if (!Array.isArray(players) || players.length < 1 || players.length > MAX_PLAYERS) {
    throw new Error('Počet hráčov musí byť 1 až 6.');
  }
  if (!TARGETS.includes(target)) throw new Error('Neplatné cieľové skóre.');
  if (teams) {
    const layout = TEAM_LAYOUTS[teams];
    if (!layout || layout.players !== players.length) throw new Error('Toto rozdelenie do tímov nie je možné.');
  }

  const ps = players.map((name, i) => ({ name: String(name ?? '').trim() || `Hráč ${i + 1}`, ai: false }));
  if (ps.length === 1) ps.push({ name: AI_NAME, ai: true });

  const sides = teams
    ? TEAM_LAYOUTS[teams].teams.map((members, i) => ({ name: `Tím ${i + 1}`, members: [...members], score: 0 }))
    : ps.map((p, i) => ({ name: p.name, members: [i], score: 0 }));

  return {
    version: 1,
    settings: { players: [...players], target, teams },
    target,
    players: ps,
    sides,
    round: 1,
    order: sides.map((_, i) => i), // kto hrá v aktuálnom kole (pri kole navyše len remizujúci)
    pos: 0, // poradie v rámci kola
    endTriggered: false, // niekto dosiahol cieľ, kolo sa dohráva
    extraRound: false,
    phase: 'playing', // playing | tie | finished
    tied: [],
    winners: [],
    draw: false,
    winBySix: false,
    turn: turn.newTurn(),
    lastTurn: null,
  };
}

export const rematch = (g) => createGame(g.settings);

export const currentSideIndex = (g) => g.order[g.pos];
export const currentSide = (g) => g.sides[currentSideIndex(g)];

/** Index hráča na ťahu. V tímoch sa členovia striedajú po kolách. */
export function currentPlayerIndex(g) {
  const m = currentSide(g).members;
  return m[(g.round - 1) % m.length];
}
export const currentPlayer = (g) => g.players[currentPlayerIndex(g)];

function playing(g) {
  if (g.phase !== 'playing') throw new Error('Hra neprebieha.');
}

export function roll(g, values) {
  playing(g);
  return { ...g, turn: turn.applyRoll(g.turn, values) };
}

export function keep(g, indices) {
  playing(g);
  return { ...g, turn: turn.keep(g.turn, indices) };
}

export function bank(g) {
  playing(g);
  return { ...g, turn: turn.bank(g.turn) };
}

export const isTurnOver = (g) => turn.isTurnOver(g.turn);

/** Uzavrie skončený ťah: pripíše body a posunie hru na ďalšieho hráča. */
export function endTurn(g) {
  playing(g);
  if (!isTurnOver(g)) throw new Error('Ťah ešte neskončil.');
  const n = clone(g);
  const si = currentSideIndex(n);
  const t = n.turn;
  const gained = t.phase === 'banked' ? t.points : 0;
  n.sides[si].score += gained;
  n.lastTurn = { side: si, player: currentPlayerIndex(g), result: t.phase, points: gained, lost: t.lostPoints };

  if (t.phase === 'won') {
    n.phase = 'finished';
    n.winners = [si];
    n.winBySix = true;
    return n;
  }

  if (n.sides[si].score >= n.target) n.endTriggered = true;
  n.turn = turn.newTurn();
  n.pos++;
  if (n.pos < n.order.length) return n;

  // Koniec kola.
  if (n.endTriggered) return resolveRoundEnd(n);
  n.round++;
  n.pos = 0;
  return n;
}

function resolveRoundEnd(n) {
  const max = Math.max(...n.order.map((i) => n.sides[i].score));
  const top = n.order.filter((i) => n.sides[i].score === max);
  if (top.length === 1) {
    n.phase = 'finished';
    n.winners = top;
  } else {
    n.phase = 'tie';
    n.tied = top;
  }
  return n;
}

/** Remíza: hráči si vyberú 'draw' (prijať remízu) alebo 'extra' (kolo navyše pre všetkých). */
export function resolveTie(g, choice) {
  if (g.phase !== 'tie') throw new Error('Nie je remíza.');
  const n = clone(g);
  if (choice === 'draw') {
    n.phase = 'finished';
    n.winners = [...n.tied];
    n.draw = true;
  } else if (choice === 'extra') {
    n.phase = 'playing';
    n.order = n.sides.map((_, i) => i); // kolo navyše hrajú všetci
    n.pos = 0;
    n.round++;
    n.extraRound = true;
    n.turn = turn.newTurn();
  } else {
    throw new Error('Neznáma voľba.');
  }
  return n;
}

/** Poradie strán na konci hry (od najlepšej). */
export const standings = (g) =>
  g.sides.map((s, i) => ({ ...s, index: i })).sort((a, b) => b.score - a.score);
