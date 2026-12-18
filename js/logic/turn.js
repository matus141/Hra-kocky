// Stavový automat jedného ťahu. Funkcie sú čisté: vracajú nový stav, pôvodný nemenia.
//
// Fázy ťahu:
//   ready   – hráč môže hádzať (alebo zapísať body, ak to pravidlá dovolia)
//   rolled  – kocky sú hodené, hráč vyberá bodujúce kocky
//   bust    – nulový hod, body ťahu prepadli
//   failed  – v 1. sade nezískal 30 bodov do 3 hodov
//   banked  – body zapísané
//   won     – šestica rovnakých čísel, okamžitá výhra hry

import { analyzeRoll, scoreSelection } from './scoring.js';

export const TURN_RULES = Object.freeze({
  dice: 6,
  minPoints: 30, // minimum na zápis v 1. sade
  firstSetThrows: 3, // počet hodov na dosiahnutie minima v 1. sade
  newSetMinDice: 3, // koľko kociek treba odložiť z novej sady pred zápisom
});

export const TURN_OVER = ['bust', 'failed', 'banked', 'won'];

export function newTurn() {
  return {
    set: 1, // poradové číslo sady kociek v ťahu
    throwsInFirstSet: 0,
    available: TURN_RULES.dice, // koľko kociek sa hodí najbližšie
    keptInSet: 0, // koľko kociek je odložených v aktuálnej sade
    points: 0, // body ťahu
    roll: [], // kocky na stole
    kept: [], // odložené skupiny: {set, values, points, straight}
    phase: 'ready',
    event: null, // posledná udalosť pre UI: newSet | straight | bust | failed | sixOfKind
    lostPoints: 0,
  };
}

export const isTurnOver = (t) => TURN_OVER.includes(t.phase);
export const canRoll = (t) => t.phase === 'ready';

/** Môže hráč teraz ukončiť ťah a zapísať body? */
export function canBank(t) {
  if (t.phase !== 'ready') return false;
  if (t.set === 1) return t.points >= TURN_RULES.minPoints;
  return t.keptInSet >= TURN_RULES.newSetMinDice;
}

/** Musí hráč hádzať ďalej (nová sada alebo nedosiahnuté minimum)? */
export const mustRoll = (t) => t.phase === 'ready' && !canBank(t);

/** Koľko bodov chýba do zápisu v 1. sade (0, ak už nechýba nič). */
export const pointsMissing = (t) =>
  t.set === 1 ? Math.max(0, TURN_RULES.minPoints - t.points) : 0;

/** Koľko kociek treba ešte odložiť z novej sady pred zápisom. */
export const diceMissing = (t) =>
  t.set > 1 ? Math.max(0, TURN_RULES.newSetMinDice - t.keptInSet) : 0;

/**
 * Koľko bodov musí výber z aktuálneho hodu najmenej priniesť.
 * Po 3. hode v 1. sade nesmie hráč vybrať kocky tak, aby ostal pod 30 bodmi.
 */
export function requiredSelectionPoints(t) {
  if (t.set !== 1 || t.throwsInFirstSet < TURN_RULES.firstSetThrows) return 0;
  return Math.max(0, TURN_RULES.minPoints - t.points);
}

/**
 * Bodujú všetky kocky v hode? Potom si ich hráč musí odložiť všetky
 * (využije celú sadu) a povinne pokračuje novou sadou.
 */
export function mustTakeAll(t) {
  if (t.phase !== 'rolled' || !t.roll.length) return false;
  const a = analyzeRoll(t.roll);
  return !a.sixOfKind && a.scoringIndices.length === t.roll.length;
}

/** Zapíše výsledok hodu (hodnoty určí animácia alebo generátor). */
export function applyRoll(t, values) {
  if (!canRoll(t)) throw new Error('Teraz sa nedá hádzať.');
  if (values.length !== t.available) throw new Error(`Očakávam ${t.available} kociek.`);
  if (values.some((v) => !Number.isInteger(v) || v < 1 || v > 6)) throw new Error('Neplatná hodnota kocky.');

  const n = { ...t, roll: [...values], kept: [...t.kept], event: null };
  if (n.set === 1) n.throwsInFirstSet++;
  const a = analyzeRoll(values);

  if (a.sixOfKind) return { ...n, phase: 'won', event: 'sixOfKind' };
  if (!a.hasScore) return { ...n, phase: 'bust', event: 'bust', lostPoints: n.points, points: 0 };

  // Posledný povolený hod v 1. sade, z ktorého sa 30 bodov už nedá dosiahnuť.
  if (n.set === 1 && n.throwsInFirstSet >= TURN_RULES.firstSetThrows &&
      n.points + a.maxPoints < TURN_RULES.minPoints) {
    return { ...n, phase: 'failed', event: 'failed', lostPoints: n.points, points: 0 };
  }
  return { ...n, phase: 'rolled' };
}

/** Hráč si odloží vybrané kocky (indexy v aktuálnom hode). */
export function keep(t, indices) {
  if (t.phase !== 'rolled') throw new Error('Teraz sa nedajú odkladať kocky.');
  const idx = [...new Set(indices)];
  if (!idx.length) throw new Error('Musíš si odložiť aspoň jednu kocku.');
  if (idx.length !== indices.length || idx.some((i) => !Number.isInteger(i) || i < 0 || i >= t.roll.length)) {
    throw new Error('Neplatný výber kociek.');
  }
  const values = idx.map((i) => t.roll[i]);
  const s = scoreSelection(values);
  if (!s.valid || s.sixOfKind) throw new Error('Vybrané kocky nebodujú.');
  if (mustTakeAll(t) && values.length !== t.roll.length) {
    throw new Error('Všetky kocky bodujú – musíš si odložiť všetky a hádzať novou sadou.');
  }
  const need = requiredSelectionPoints(t);
  if (s.points < need) throw new Error(`Vyber kocky aspoň za ${need} bodov, aby si mal 30.`);

  const n = {
    ...t,
    points: t.points + s.points,
    kept: [...t.kept, { set: t.set, values, points: s.points, straight: !!s.straight }],
    keptInSet: t.keptInSet + values.length,
    available: t.available - values.length,
    roll: [],
    event: null,
    phase: 'ready',
  };

  // Využité všetky kocky sady → povinne nová sada.
  if (n.available === 0) {
    n.set++;
    n.keptInSet = 0;
    n.available = TURN_RULES.dice;
    n.event = s.straight ? 'straight' : 'newSet';
  }
  return n;
}

/** Ukončí ťah a zapíše body. */
export function bank(t) {
  if (!canBank(t)) throw new Error('Body sa teraz nedajú zapísať.');
  return { ...t, phase: 'banked', event: null };
}
