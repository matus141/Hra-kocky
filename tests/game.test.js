import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/logic/game.js';
import { decide } from '../js/logic/ai.js';
import { rollDice, seeded } from '../js/logic/random.js';

// Ťah so zápisom 100 bodov (trojica jednotiek).
const bank100 = (g) => G.endTurn(G.bank(G.keep(G.roll(g, [1, 1, 1, 2, 3, 4]), [0, 1, 2])));
// Ťah so zápisom ľubovoľných bodov pomocou trojíc a jednotiek.
const bankWith = (g, roll, idx) => G.endTurn(G.bank(G.keep(G.roll(g, roll), idx)));
// Nulový ťah.
const bust = (g) => G.endTurn(G.roll(g, [2, 3, 4, 6, 2, 3]));
const names = (g) => G.currentPlayer(g).name;

test('1 hráč → pribudne počítačový súper', () => {
  const g = G.createGame({ players: ['Jana'], target: 500 });
  assert.equal(g.players.length, 2);
  assert.equal(g.players[1].ai, true);
  assert.equal(g.sides.length, 2);
});

test('neplatné nastavenia sú odmietnuté', () => {
  assert.throws(() => G.createGame({ players: [], target: 500 }));
  assert.throws(() => G.createGame({ players: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], target: 500 }));
  assert.throws(() => G.createGame({ players: ['a', 'b'], target: 700 }));
  assert.throws(() => G.createGame({ players: ['a', 'b', 'c'], target: 500, teams: '2x2' }));
  assert.throws(() => G.createGame({ players: ['a', 'b', 'c', 'd', 'e'], target: 500, teams: '3x2' }));
});

test('tímy sú dostupné len pri 4 a 6 hráčoch', () => {
  assert.deepEqual(G.teamOptionsFor(3), []);
  assert.deepEqual(G.teamOptionsFor(5), []);
  assert.deepEqual(G.teamOptionsFor(4).map((o) => o.key), ['2x2']);
  assert.deepEqual(G.teamOptionsFor(6).map((o) => o.key), ['3x2', '2x3']);
});

test('po ukončení ťahu nasleduje ďalší hráč, po kole opäť prvý', () => {
  let g = G.createGame({ players: ['A', 'B', 'C'], target: 500 });
  assert.equal(names(g), 'A');
  g = bust(g);
  assert.equal(names(g), 'B');
  g = bank100(g);
  assert.equal(names(g), 'C');
  g = bust(g);
  assert.equal(names(g), 'A');
  assert.equal(g.round, 2);
});

test('zápis pripíše body, neúspešný ťah skóre nemení', () => {
  let g = G.createGame({ players: ['A', 'B'], target: 500 });
  g = bank100(g);
  assert.equal(g.sides[0].score, 100);
  g = bust(g);
  assert.equal(g.sides[1].score, 0);
  // A: 30 b, potom nulový hod v pokračovaní → skóre ostáva 100
  g = G.keep(G.roll(g, [1, 1, 5, 5, 2, 3]), [0, 1, 2, 3]);
  g = G.endTurn(G.roll(g, [2, 3]));
  assert.equal(g.sides[0].score, 100);
});

test('tímy 2×2: 1 a 3 proti 2 a 4, striedanie po kolách', () => {
  let g = G.createGame({ players: ['P1', 'P2', 'P3', 'P4'], target: 500, teams: '2x2' });
  const seq = [];
  for (let i = 0; i < 6; i++) { seq.push(names(g)); g = bust(g); }
  assert.deepEqual(seq, ['P1', 'P2', 'P3', 'P4', 'P1', 'P2']);
  g = bank100(g); // P3 pre tím 1
  assert.equal(g.sides[0].score, 100);
});

test('tímy 3×2: 1+4, 2+5, 3+6', () => {
  let g = G.createGame({ players: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], target: 500, teams: '3x2' });
  const seq = [];
  for (let i = 0; i < 6; i++) { seq.push(names(g)); g = bust(g); }
  assert.deepEqual(seq, ['P1', 'P2', 'P3', 'P4', 'P5', 'P6']);
});

test('tímy 2×3: 1+3+5 proti 2+4+6', () => {
  let g = G.createGame({ players: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], target: 500, teams: '2x3' });
  const seq = [];
  for (let i = 0; i < 8; i++) { seq.push(names(g)); g = bust(g); }
  assert.deepEqual(seq, ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P1', 'P2']);
});

test('dosiahnutie cieľa: kolo sa dohrá, a ak nikto nepredbehne, vyhrá', () => {
  let g = G.createGame({ players: ['A', 'B', 'C'], target: 500 });
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]); // A 300
  g = bust(g); g = bust(g);
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]); // A 500 → cieľ
  assert.equal(g.phase, 'playing');
  assert.equal(g.endTriggered, true);
  g = bank100(g); // B
  g = bust(g); // C – koniec kola
  assert.equal(g.phase, 'finished');
  assert.deepEqual(g.winners, [0]);
});

test('ak ho v poslednom kole niekto predbehne, vyhrá ten', () => {
  let g = G.createGame({ players: ['A', 'B'], target: 500 });
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]); // A 300
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]); // B 300
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]); // A 500
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]); // B 600
  assert.equal(g.phase, 'finished');
  assert.deepEqual(g.winners, [1]);
});

test('remíza: hráči si vyberú remízu alebo kolo navyše pre všetkých', () => {
  let g = G.createGame({ players: ['A', 'B', 'C'], target: 500 });
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]);
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]);
  g = bust(g);
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]); // A 500
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]); // B 500
  g = bust(g);
  assert.equal(g.phase, 'tie');
  assert.deepEqual(g.tied, [0, 1]);

  const draw = G.resolveTie(g, 'draw');
  assert.equal(draw.phase, 'finished');
  assert.equal(draw.draw, true);

  let x = G.resolveTie(g, 'extra');
  assert.equal(x.phase, 'playing');
  assert.equal(names(x), 'A');
  x = bust(x);
  assert.equal(names(x), 'B');
  x = bank100(x); // B 600
  assert.equal(names(x), 'C');
  assert.equal(x.phase, 'playing');
  x = bust(x);
  assert.equal(x.phase, 'finished');
  assert.deepEqual(x.winners, [1]);
});

test('v kole navyše môže zvíťaziť aj hráč, ktorý v remíze nebol', () => {
  let g = G.createGame({ players: ['A', 'B', 'C'], target: 500 });
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]); // A 300
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]); // B 300
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]); // C 300
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]); // A 500
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]); // B 500
  g = bank100(g); // C 400
  assert.equal(g.phase, 'tie');
  g = G.resolveTie(g, 'extra');
  g = bust(g); // A
  g = bust(g); // B
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]); // C 600
  assert.equal(g.phase, 'finished');
  assert.deepEqual(g.winners, [2]);
});

test('remíza aj po kole navyše → znova voľba', () => {
  let g = G.createGame({ players: ['A', 'B'], target: 500 });
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]);
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]);
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]);
  g = bankWith(g, [1, 1, 1, 1, 2, 3], [0, 1, 2, 3]);
  g = bust(G.resolveTie(g, 'extra'));
  g = bust(g);
  assert.equal(g.phase, 'tie');
});

test('šestica rovnakých čísel ukončí hru okamžite, aj pri 0 bodoch', () => {
  let g = G.createGame({ players: ['A', 'B'], target: 2000 });
  g = bankWith(g, [1, 1, 1, 1, 1, 2], [0, 1, 2, 3, 4]); // A 300
  g = G.endTurn(G.roll(g, [4, 4, 4, 4, 4, 4])); // B 0 bodov
  assert.equal(g.phase, 'finished');
  assert.deepEqual(g.winners, [1]);
  assert.equal(g.winBySix, true);
});

test('odveta začne novú hru s rovnakými nastaveniami', () => {
  let g = G.createGame({ players: ['A', 'B', 'C', 'D'], target: 1000, teams: '2x2' });
  g = bank100(g);
  const r = G.rematch(g);
  assert.equal(r.sides[0].score, 0);
  assert.equal(r.target, 1000);
  assert.equal(r.settings.teams, '2x2');
});

test('stav hry sa dá uložiť ako JSON a obnoviť', () => {
  let g = G.createGame({ players: ['A', 'B'], target: 500 });
  g = G.keep(G.roll(g, [1, 1, 5, 2, 3, 4]), [0, 1]);
  const restored = JSON.parse(JSON.stringify(g));
  assert.deepEqual(restored, g);
  const next = G.keep(G.roll(restored, [1, 2, 3, 4]), [0]);
  assert.equal(next.turn.points, 30);
});

test('simulácia: 300 hier s počítačovými hráčmi prebehne bez chýb', () => {
  const rng = seeded(42);
  for (let n = 0; n < 300; n++) {
    let g = G.createGame({ players: ['A', 'B', 'C', 'D'], target: G.TARGETS[n % 4], teams: n % 2 ? '2x2' : null });
    let guard = 0;
    while (g.phase !== 'finished' && guard++ < 20000) {
      if (g.phase === 'tie') { g = G.resolveTie(g, 'extra'); continue; }
      if (G.isTurnOver(g)) { g = G.endTurn(g); continue; }
      g = G.roll(g, rollDice(g.turn.available, rng));
      if (G.isTurnOver(g)) continue;
      const d = decide(g);
      g = G.keep(g, d.indices);
      if (!G.isTurnOver(g) && d.bank) g = G.bank(g);
    }
    assert.equal(g.phase, 'finished', `hra ${n} neskončila`);
    for (const s of g.sides) assert.ok(s.score >= 0 && s.score % 5 === 0);
    if (!g.winBySix) {
      const max = Math.max(...g.sides.map((s) => s.score));
      assert.ok(max >= g.target);
      for (const w of g.winners) assert.equal(g.sides[w].score, max);
    }
  }
});
