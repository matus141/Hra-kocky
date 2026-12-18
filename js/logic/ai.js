// Počítačový súper – jedna úroveň, jednoduchá a čitateľná stratégia.

import { analyzeRoll, counts } from './scoring.js';
import { keep, canBank, TURN_RULES } from './turn.js';
import { currentSideIndex } from './game.js';

/** Ktoré kocky si počítač odloží z aktuálneho hodu. */
export function chooseKeep(t) {
  const a = analyzeRoll(t.roll);
  const all = a.scoringIndices;
  // Kým v 1. sade nemá minimum, berie všetky body.
  if (t.set === 1 && t.points < TURN_RULES.minPoints) return all;
  const left = t.available - all.length;
  if (left === 0) return all; // nová sada je výhodná
  // Ak by po odložení samých jednotlivých kociek ostali najviac 2 kocky,
  // nechá si radšej len jednu (najlepšiu) a hádže viacerými kockami.
  const c = counts(t.roll);
  const onlySingles = all.every((i) => c[t.roll[i]] < 3);
  if (onlySingles && all.length >= 2 && left <= 2) {
    const one = all.find((i) => t.roll[i] === 1) ?? all[0];
    return [one];
  }
  return all;
}

/** Má počítač po odložení kociek zapísať body? */
export function shouldBank(g, afterKeep) {
  if (!canBank(afterKeep)) return false;
  const si = currentSideIndex(g);
  const total = g.sides[si].score + afterKeep.points;
  if (g.endTriggered) {
    // Posledné kolo: zapisuje, len ak tým predbehne vedúceho.
    const lead = Math.max(...g.sides.filter((_, i) => i !== si).map((s) => s.score));
    return total > lead;
  }
  if (total >= g.target) return true;
  const r = afterKeep.available;
  const p = afterKeep.points;
  if (r <= 2) return true;
  if (r === 3) return p >= 60;
  if (r === 4) return p >= 120;
  return p >= 250;
}

/** Rozhodnutie počítača po hode: {indices, bank}. */
export function decide(g) {
  const indices = chooseKeep(g.turn);
  const after = keep(g.turn, indices);
  return { indices, bank: shouldBank(g, after) };
}
