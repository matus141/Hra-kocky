// Generátor hodov. V hre určuje výsledok animácia kociek (stena, ktorá ostane navrchu);
// tento generátor slúži pri vypnutých animáciách, v testoch a pri simuláciách.

export function rollDice(n, rng = Math.random) {
  return Array.from({ length: n }, () => 1 + Math.floor(rng() * 6));
}

/** Deterministický generátor na testy a simulácie (mulberry32). */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
