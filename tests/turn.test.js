import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTurn, applyRoll, keep, bank, canBank, mustRoll, pointsMissing, diceMissing, requiredSelectionPoints, mustTakeAll } from '../js/logic/turn.js';

// Pomocník: hod + odloženie vybraných indexov.
const step = (t, roll, idx) => keep(applyRoll(t, roll), idx);

test('hráč pokračuje so zvyšnými kockami (1 a 5 bodujú, 4 kocky ostávajú)', () => {
  const t = step(newTurn(), [1, 2, 5, 3, 4, 4], [0, 2]);
  assert.equal(t.points, 15);
  assert.equal(t.available, 4);
  assert.equal(t.phase, 'ready');
});

test('hráč si musí odložiť aspoň jednu kocku', () => {
  const t = applyRoll(newTurn(), [1, 2, 5, 3, 4, 4]);
  assert.throws(() => keep(t, []));
});

test('nebodujúcu kocku si nemožno odložiť', () => {
  const t = applyRoll(newTurn(), [1, 2, 5, 3, 4, 4]);
  assert.throws(() => keep(t, [0, 1]));
});

test('hráč si môže z bodujúcich kociek vybrať len časť', () => {
  const t = step(newTurn(), [1, 1, 1, 3, 4, 6], [0]);
  assert.equal(t.points, 10);
  assert.equal(t.available, 5);
});

test('v 1. sade sa pod 30 bodov nedá zapísať', () => {
  const t = step(newTurn(), [1, 1, 2, 3, 4, 6], [0, 1]);
  assert.equal(t.points, 20);
  assert.equal(canBank(t), false);
  assert.equal(mustRoll(t), true);
  assert.equal(pointsMissing(t), 10);
  assert.throws(() => bank(t));
});

test('trojica jednotiek v 1. hode – hráč môže hneď zapísať 100 bodov', () => {
  const t = step(newTurn(), [1, 1, 1, 2, 3, 4], [0, 1, 2]);
  assert.equal(t.points, 100);
  assert.equal(canBank(t), true);
  assert.equal(bank(t).phase, 'banked');
});

test('…alebo môže pokračovať, a ak potom hodí nulu, prichádza o všetko', () => {
  let t = step(newTurn(), [1, 1, 1, 2, 3, 4], [0, 1, 2]);
  t = applyRoll(t, [2, 3, 4]);
  assert.equal(t.phase, 'bust');
  assert.equal(t.points, 0);
  assert.equal(t.lostPoints, 100);
});

test('3 hody v 1. sade bez 30 bodov → ťah končí nulou (príklad 5+5, 1, …)', () => {
  let t = step(newTurn(), [5, 5, 2, 3, 4, 6], [0, 1]); // 10
  t = step(t, [1, 2, 3, 4], [0]); // 20
  t = applyRoll(t, [5, 2, 3]); // najviac 25 < 30
  assert.equal(t.phase, 'failed');
  assert.equal(t.points, 0);
  assert.equal(t.lostPoints, 20);
});

test('3 hody po 5 bodov v 1. sade → nič sa nezapíše', () => {
  let t = step(newTurn(), [5, 2, 3, 4, 6, 6], [0]);
  t = step(t, [5, 2, 3, 4, 6], [0]);
  t = applyRoll(t, [5, 2, 3, 4]);
  assert.equal(t.phase, 'failed');
  assert.equal(t.lostPoints, 10);
});

test('ak sa po 3. hode dá dosiahnuť 30, hráč nesmie vybrať menej', () => {
  let t = step(newTurn(), [5, 2, 3, 4, 6, 6], [0]); // 5
  t = step(t, [5, 2, 3, 4, 6], [0]); // 10
  t = applyRoll(t, [1, 1, 5, 3]); // najviac 35
  assert.equal(t.phase, 'rolled');
  assert.equal(requiredSelectionPoints(t), 20);
  assert.throws(() => keep(t, [2])); // len päťka → 15
  assert.throws(() => keep(t, [0])); // len jedna jednotka → 20
  const ok = keep(t, [0, 1]); // 30
  assert.equal(ok.points, 30);
  assert.equal(canBank(ok), true);
});

test('obmedzenie výberu platí len po 3. hode a len pod 30 bodmi', () => {
  const first = applyRoll(newTurn(), [1, 1, 5, 3, 4, 6]);
  assert.equal(requiredSelectionPoints(first), 0);
  assert.equal(keep(first, [2]).points, 5);
});

test('v 3. hode sa dá 30 bodov ešte dosiahnuť', () => {
  let t = step(newTurn(), [5, 5, 2, 3, 4, 6], [0, 1]); // 10
  t = step(t, [1, 2, 3, 4], [0]); // 20
  t = step(t, [1, 2, 3], [0]); // 30
  assert.equal(t.phase, 'ready');
  assert.equal(canBank(t), true);
});

test('po dosiahnutí 30 bodov sa dá hádzať aj po 3. hode', () => {
  let t = step(newTurn(), [5, 2, 3, 4, 6, 6], [0]); // 5
  t = step(t, [5, 2, 3, 4, 6], [0]); // 10
  t = step(t, [1, 1, 3, 4], [0, 1]); // 30
  t = step(t, [5, 2], [0]); // 4. hod
  assert.equal(t.points, 35);
  assert.equal(t.phase, 'ready');
});

test('po využití všetkých 6 kociek dostane hráč novú sadu a musí hádzať', () => {
  let t = step(newTurn(), [1, 1, 5, 5, 2, 3], [0, 1, 2, 3]); // 30, ostávajú 2
  t = step(t, [1, 5], [0, 1]); // využitých 6
  assert.equal(t.set, 2);
  assert.equal(t.available, 6);
  assert.equal(t.points, 45);
  assert.equal(t.event, 'newSet');
  assert.equal(canBank(t), false);
  assert.equal(mustRoll(t), true);
});

const intoSet2 = () => step(step(newTurn(), [1, 1, 5, 5, 2, 3], [0, 1, 2, 3]), [1, 5], [0, 1]); // 45 b, sada 2

test('nová sada: po 1 kocke ešte nemožno zapísať, po 3 kockách áno (aj pod 30 bodov)', () => {
  let t = step(intoSet2(), [5, 2, 3, 4, 6, 6], [0]);
  assert.equal(canBank(t), false);
  assert.equal(diceMissing(t), 2);
  t = step(t, [5, 2, 3, 4, 6], [0]);
  t = step(t, [5, 2, 3, 4], [0]);
  assert.equal(t.points, 60);
  assert.equal(canBank(t), true);
});

test('nová sada: 3 kocky v jednom hode stačia na zápis (verzia A)', () => {
  const t = step(intoSet2(), [1, 1, 1, 2, 3, 4], [0, 1, 2]);
  assert.equal(canBank(t), true);
  assert.equal(t.points, 145);
});

test('opakované využitie 6 kociek vytvorí ďalšiu sadu', () => {
  let t = step(intoSet2(), [1, 1, 1, 5, 5, 5], [0, 1, 2, 3, 4, 5]);
  assert.equal(t.set, 3);
  assert.equal(t.available, 6);
  assert.equal(canBank(t), false);
});

test('nulový hod v novej sade vynuluje body celého ťahu', () => {
  const t = applyRoll(intoSet2(), [2, 3, 4, 6, 2, 3]);
  assert.equal(t.phase, 'bust');
  assert.equal(t.points, 0);
  assert.equal(t.lostPoints, 45);
});

test('postupka = 200 bodov a povinné pokračovanie novou sadou', () => {
  const t = step(newTurn(), [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5]);
  assert.equal(t.points, 200);
  assert.equal(t.event, 'straight');
  assert.equal(t.set, 2);
  assert.equal(canBank(t), false);
});

test('postupku treba potvrdiť – nulový hod ju zruší', () => {
  let t = step(newTurn(), [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5]);
  t = applyRoll(t, [2, 2, 3, 3, 4, 6]);
  assert.equal(t.phase, 'bust');
  assert.equal(t.lostPoints, 200);
});

test('šestica rovnakých čísel = výhra, aj v novej sade', () => {
  assert.equal(applyRoll(newTurn(), [3, 3, 3, 3, 3, 3]).phase, 'won');
  assert.equal(applyRoll(intoSet2(), [6, 6, 6, 6, 6, 6]).phase, 'won');
});

test('počet hodených kociek musí sedieť a hádzať sa dá len v správnej fáze', () => {
  const t = step(newTurn(), [1, 2, 5, 3, 4, 4], [0, 2]);
  assert.throws(() => applyRoll(t, [1, 2, 3]));
  const r = applyRoll(t, [1, 2, 3, 4]);
  assert.throws(() => applyRoll(r, [1, 2, 3, 4]));
});

test('ak bodujú všetky kocky na stole, hráč musí vziať všetky a hádzať novou sadou (príklad zo hry)', () => {
  let t = step(newTurn(), [1, 2, 3, 4, 6, 3], [0]); // 10 b, ostáva 5 kociek
  t = applyRoll(t, [1, 6, 6, 6, 5]); // všetkých 5 boduje
  assert.equal(mustTakeAll(t), true);
  assert.throws(() => keep(t, [0, 1, 2, 3])); // nesmie si nechať 5 na stole
  assert.throws(() => keep(t, [1, 2, 3]));
  const all = keep(t, [0, 1, 2, 3, 4]);
  assert.equal(all.points, 85);
  assert.equal(all.set, 2);
  assert.equal(canBank(all), false);
});

test('povinné odloženie všetkých platí aj pri 6 kockách a v novej sade', () => {
  const six = applyRoll(newTurn(), [1, 1, 5, 5, 1, 5]);
  assert.equal(mustTakeAll(six), true);
  assert.throws(() => keep(six, [0, 1, 4]));
  const t = applyRoll(intoSet2(), [2, 2, 2, 2, 1, 5]);
  assert.equal(mustTakeAll(t), true);
  assert.equal(keep(t, [0, 1, 2, 3, 4, 5]).set, 3);
});

test('ak aspoň jedna kocka neboduje, výber ostáva voľný', () => {
  const t = applyRoll(newTurn(), [1, 1, 5, 5, 1, 3]);
  assert.equal(mustTakeAll(t), false);
  assert.equal(keep(t, [0]).points, 10);
});
