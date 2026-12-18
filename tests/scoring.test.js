import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSelection, analyzeRoll, isStraight, isSixOfKind } from '../js/logic/scoring.js';

const pts = (v) => scoreSelection(v).points;
const valid = (v) => scoreSelection(v).valid;

test('jedna jednotka = 10 bodov', () => assert.equal(pts([1]), 10));
test('jedna päťka = 5 bodov', () => assert.equal(pts([5]), 5));
test('dve jednotky = 20, dve päťky = 10', () => {
  assert.equal(pts([1, 1]), 20);
  assert.equal(pts([5, 5]), 10);
});
test('samostatné 2, 3, 4, 6 nebodujú (neplatný výber)', () => {
  for (const v of [[2], [3], [4], [6], [2, 2], [6, 6], [1, 2], [5, 3]]) assert.equal(valid(v), false, String(v));
});
test('v hode bez 1, 5 a trojice nič neboduje', () => {
  const a = analyzeRoll([2, 3, 4, 6, 2, 3]);
  assert.equal(a.hasScore, false);
  assert.equal(a.maxPoints, 0);
});

test('trojice: 1 = 100, ostatné číslo × 10', () => {
  assert.equal(pts([1, 1, 1]), 100);
  assert.equal(pts([2, 2, 2]), 20);
  assert.equal(pts([3, 3, 3]), 30);
  assert.equal(pts([4, 4, 4]), 40);
  assert.equal(pts([5, 5, 5]), 50);
  assert.equal(pts([6, 6, 6]), 60);
});
test('štvorica = trojica × 2', () => {
  assert.equal(pts([1, 1, 1, 1]), 200);
  assert.equal(pts([2, 2, 2, 2]), 40);
  assert.equal(pts([3, 3, 3, 3]), 60);
  assert.equal(pts([6, 6, 6, 6]), 120);
});
test('pätica = trojica × 3', () => {
  assert.equal(pts([1, 1, 1, 1, 1]), 300);
  assert.equal(pts([4, 4, 4, 4, 4]), 120);
  assert.equal(pts([5, 5, 5, 5, 5]), 150);
  assert.equal(pts([6, 6, 6, 6, 6]), 180);
});
test('kombinácie v jednom hode sa sčítajú', () => {
  assert.equal(pts([1, 1, 1, 5]), 105);
  assert.equal(pts([2, 2, 2, 4, 4, 4]), 60);
  assert.equal(pts([3, 3, 3, 1, 5]), 45);
  assert.equal(pts([6, 6, 6, 6, 1, 1]), 140);
});
test('postupka 1–6 = 200 bodov', () => {
  assert.ok(isStraight([3, 1, 6, 2, 5, 4]));
  assert.equal(pts([3, 1, 6, 2, 5, 4]), 200);
  const a = analyzeRoll([6, 5, 4, 3, 2, 1]);
  assert.equal(a.straight, true);
  assert.equal(a.maxPoints, 200);
});
test('z postupky si hráč môže vybrať aj len 1 a 5', () => assert.equal(pts([1, 5]), 15));
test('šestica rovnakých čísel sa rozpozná', () => {
  assert.ok(isSixOfKind([4, 4, 4, 4, 4, 4]));
  assert.equal(analyzeRoll([2, 2, 2, 2, 2, 2]).sixOfKind, true);
  assert.equal(isSixOfKind([4, 4, 4, 4, 4]), false);
});
test('rozbor hodu označí všetky bodujúce kocky a maximum bodov', () => {
  const a = analyzeRoll([1, 2, 5, 3, 4, 4]);
  assert.deepEqual(a.scoringIndices, [0, 2]);
  assert.equal(a.maxPoints, 15);
  const b = analyzeRoll([2, 2, 3, 2, 1, 6]);
  assert.deepEqual(b.scoringIndices, [0, 1, 3, 4]);
  assert.equal(b.maxPoints, 30);
});

test('príklad z pôvodného zadania [1, 2, 5, 3, 4, 6] je podľa nových pravidiel postupka', () => {
  assert.equal(analyzeRoll([1, 2, 5, 3, 4, 6]).maxPoints, 200);
});
