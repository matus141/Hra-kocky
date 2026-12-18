// Bodovanie kociek. Všetky hodnoty sú v tabuľke SCORING, aby sa dali meniť
// bez zásahu do zvyšku logiky. Body sa počítajú vždy z kociek jedného hodu.

export const SCORING = Object.freeze({
  // jednotlivé kocky (aj jedna alebo dve rovnaké)
  singles: { 1: 10, 5: 5 },
  // hodnota trojice podľa čísla na kocke
  tripleBase: { 1: 100, 2: 20, 3: 30, 4: 40, 5: 50, 6: 60 },
  // násobok trojice podľa počtu rovnakých kociek (3, 4, 5)
  ofAKindMultiplier: { 3: 1, 4: 2, 5: 3 },
  // postupka 1–6 v jednom hode
  straight: 200,
});

export function counts(values) {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) c[v]++;
  return c;
}

/** Šesť kociek s rovnakým číslom – okamžitá výhra hry. */
export function isSixOfKind(values) {
  return values.length === 6 && values.every((v) => v === values[0]);
}

/** Postupka 1 až 6 v jednom hode. */
export function isStraight(values) {
  if (values.length !== 6) return false;
  return counts(values).slice(1).every((k) => k === 1);
}

/**
 * Ohodnotí kocky, ktoré si hráč vybral z jedného hodu.
 * Výber je platný, iba ak boduje každá vybraná kocka.
 * @returns {{valid:boolean, points:number, straight?:boolean, sixOfKind?:boolean}}
 */
export function scoreSelection(values) {
  if (!values.length) return { valid: false, points: 0 };
  if (isSixOfKind(values)) return { valid: true, points: 0, sixOfKind: true };
  if (isStraight(values)) return { valid: true, points: SCORING.straight, straight: true };

  const c = counts(values);
  let points = 0;
  for (let face = 1; face <= 6; face++) {
    const k = c[face];
    if (!k) continue;
    if (k >= 3) {
      const mult = SCORING.ofAKindMultiplier[k];
      if (!mult) return { valid: false, points: 0 };
      points += SCORING.tripleBase[face] * mult;
    } else if (SCORING.singles[face]) {
      points += SCORING.singles[face] * k;
    } else {
      return { valid: false, points: 0 };
    }
  }
  return { valid: true, points };
}

/**
 * Rozbor celého hodu: ktoré kocky bodujú a koľko najviac bodov sa dá získať.
 */
export function analyzeRoll(values) {
  const all = values.map((_, i) => i);
  if (isSixOfKind(values)) {
    return { sixOfKind: true, straight: false, scoringIndices: all, maxPoints: 0, hasScore: true };
  }
  if (isStraight(values)) {
    return { sixOfKind: false, straight: true, scoringIndices: all, maxPoints: SCORING.straight, hasScore: true };
  }
  const c = counts(values);
  const scoringIndices = all.filter((i) => c[values[i]] >= 3 || SCORING.singles[values[i]]);
  const maxPoints = scoringIndices.length
    ? scoreSelection(scoringIndices.map((i) => values[i])).points
    : 0;
  return { sixOfKind: false, straight: false, scoringIndices, maxPoints, hasScore: scoringIndices.length > 0 };
}
