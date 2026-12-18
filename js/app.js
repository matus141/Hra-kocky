// Obrazovky aplikácie a prepojenie s hernou logikou.

import * as G from './logic/game.js';
import * as TT from './logic/turn.js';
import { analyzeRoll, scoreSelection } from './logic/scoring.js';
import { decide } from './logic/ai.js';
import { DiceTable, miniDie, staticDie } from './ui/dice-table.js';
import { RULES_HTML } from './ui/rules.js';
import * as S from './device/sound.js';
import { createShake, needsPermission } from './device/motion.js';
import * as store from './storage.js';

const app = document.getElementById('app');
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const kociek = (n) => (n === 1 ? 'kocku' : n < 5 ? 'kocky' : 'kociek');

const IC = {
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
  shake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 8v8M21 8v8"/></svg>',
};

// --- stav aplikácie ---
const prefs = Object.assign({ count: 2, names: [], target: 1000, teams: null, sound: true, motion: false }, store.loadPrefs());
S.setSound(prefs.sound);
let screen = '';
let game = null;
let table = null;
let rulesBack = 'home';
const ui = { sel: new Set(), busy: false, ai: 0, shakeSrc: null, shakeT: 0, throwing: false, dlg: null };

const save = () => {
  if (!game) return;
  if (game.phase === 'finished') store.clearGame();
  else store.saveGame(game);
};
const savePrefs = () => store.savePrefs(prefs);

// --- zatrasenie ---
const shake = createShake({
  onStart() { if (screen === 'game') beginThrow('motion'); },
  onIntensity(v) { if (ui.shakeSrc === 'motion' && table) table.setIntensity(v); },
  onStop() { if (ui.shakeSrc === 'motion') releaseThrow(); },
});
if (prefs.motion && !needsPermission()) shake.enable();

// --- spoločné prvky ---
function go(name) {
  ui.ai++;
  closeDialog();
  if (table) { table.destroy(); table = null; }
  ui.busy = false;
  ui.shakeSrc = null;
  ui.throwing = false;
  screen = name;
  ({ home, setup, game: gameScreen, rules, end: endScreen })[name]();
  scrollTo(0, 0);
}

function dialog({ title, body = '', buttons = [], tone = '' }) {
  closeDialog();
  const d = document.createElement('div');
  d.className = 'dlg-bg';
  d.innerHTML = `<div class="dlg ${tone}" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <h2 id="dlg-t">${title}</h2>${body ? `<div class="dlg-b">${body}</div>` : ''}
    <div class="dlg-a">${buttons.map((b, i) => `<button type="button" class="btn ${b.cls || 'sec'}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
  d.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-i]');
    if (btn) {
      const b = buttons[+btn.dataset.i];
      closeDialog();
      b.onClick?.();
    } else if (e.target === d && buttons.some((b) => b.cancel)) closeDialog();
  });
  document.body.append(d);
  ui.dlg = d;
  setTimeout(() => d.querySelector('.btn.pri, .btn')?.focus({ preventScroll: true }), 60);
}
function closeDialog() {
  ui.dlg?.remove();
  ui.dlg = null;
}
const confirmDlg = (title, text, label, fn) =>
  dialog({ title, body: `<p>${text}</p>`, buttons: [{ label, cls: 'pri', onClick: fn }, { label: 'Zrušiť', cls: 'ghost', cancel: true }] });

function toast(msg) {
  let t = $('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    t.setAttribute('role', 'status');
    document.body.append(t);
  }
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('on'), 2600);
}

// =====================================================================
// ÚVOD
// =====================================================================
function home() {
  const saved = store.loadGame();
  const sum = saved ? saved.sides.map((s) => `${s.name} ${s.score}`).join(' · ') : '';
  app.innerHTML = `<section class="scr home">
    <div class="hero" aria-hidden="true">${staticDie(1, -28, 30, 12)}${staticDie(5, 22, -26, -8)}${staticDie(3, -18, -34, 20)}</div>
    <h1>Kocky</h1>
    <p class="lead">Hádž, riskuj a zbieraj body.<br>Pre 1 až 6 hráčov na jednom telefóne.</p>
    <div class="menu">
      ${saved ? `<button type="button" class="btn pri big" data-a="continue">Pokračovať v hre<small>${esc(sum)}</small></button>` : ''}
      <button type="button" class="btn ${saved ? 'sec' : 'pri big'}" data-a="new">Nová hra</button>
      <button type="button" class="btn sec" data-a="rules">Pravidlá hry</button>
    </div>
  </section>`;
  app.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    S.unlock();
    if (a === 'continue') { game = saved; go('game'); }
    if (a === 'new') {
      if (saved) confirmDlg('Začať novú hru?', 'Rozohraná hra sa vymaže.', 'Nová hra', () => { store.clearGame(); go('setup'); });
      else go('setup');
    }
    if (a === 'rules') { rulesBack = 'home'; go('rules'); }
  };
}

// =====================================================================
// NASTAVENIE HRY
// =====================================================================
const st = { count: prefs.count, names: [...prefs.names], target: prefs.target, teams: prefs.teams };

function setup() {
  renderSetup();
  app.onclick = (e) => {
    const c = e.target.closest('.chip');
    if (c) {
      const { k, v } = c.dataset;
      if (k === 'count') st.count = +v;
      if (k === 'target') st.target = +v;
      if (k === 'teams') st.teams = v || null;
      renderSetup();
      return;
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'back') go('home');
    if (a === 'start') startGame();
  };
  app.oninput = (e) => {
    const i = e.target.dataset?.i;
    if (i == null) return;
    st.names[+i] = e.target.value;
    const tp = $('tprev');
    if (tp) tp.innerHTML = teamPreview();
  };
}

const chip = (k, v, on, label) => `<button type="button" class="chip${on ? ' on' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
const pname = (i) => (st.names[i] || '').trim() || `Hráč ${i + 1}`;
const teamPreview = () =>
  st.teams ? G.TEAM_LAYOUTS[st.teams].teams.map((m, i) => `<div class="tm"><b>Tím ${i + 1}</b>${m.map((j) => esc(pname(j))).join(', ')}</div>`).join('') : '';

function renderSetup() {
  const opts = G.teamOptionsFor(st.count);
  if (!opts.some((o) => o.key === st.teams)) st.teams = null;
  app.innerHTML = `<section class="scr setup">
    <header class="bar"><button type="button" class="ib" data-a="back" aria-label="Späť">${IC.back}</button><h2>Nová hra</h2></header>
    <h3>Počet hráčov</h3>
    <div class="chips">${[1, 2, 3, 4, 5, 6].map((n) => chip('count', n, n === st.count, n)).join('')}</div>
    <h3>Mená hráčov</h3>
    <div class="names">${Array.from({ length: st.count }, (_, i) => `<label><span class="no">${i + 1}</span><input id="pn${i}" data-i="${i}" maxlength="16" placeholder="Hráč ${i + 1}" value="${esc(st.names[i] ?? '')}" autocomplete="off" enterkeyhint="next"></label>`).join('')}
    ${st.count === 1 ? '<p class="note">Tvojím súperom bude počítač.</p>' : ''}</div>
    ${opts.length ? `<h3>Režim hry</h3><div class="chips">${chip('teams', '', !st.teams, 'Každý sám')}${opts.map((o) => chip('teams', o.key, st.teams === o.key, o.label)).join('')}</div>
      <div class="tprev" id="tprev">${teamPreview()}</div>` : ''}
    <h3>Hrá sa do</h3>
    <div class="chips">${G.TARGETS.map((t) => chip('target', t, t === st.target, `${t} b`)).join('')}</div>
    <div class="start"><button type="button" class="btn pri big wide" data-a="start">Začať hru</button></div>
  </section>`;
}

function startGame() {
  S.unlock();
  const players = Array.from({ length: st.count }, (_, i) => pname(i));
  Object.assign(prefs, { count: st.count, names: [...st.names], target: st.target, teams: st.teams });
  savePrefs();
  game = G.createGame({ players, target: st.target, teams: st.teams });
  save();
  go('game');
}

// =====================================================================
// HRA
// =====================================================================
function gameScreen() {
  app.onclick = null;
  app.oninput = null;
  app.innerHTML = `<section class="scr game">
    <header class="top">
      <button type="button" class="ib" id="g-menu" aria-label="Menu">${IC.menu}</button>
      <div class="ttl" id="g-round"></div>
      <button type="button" class="ib" id="g-motion" aria-label="Hod zatrasením">${IC.shake}</button>
      <button type="button" class="ib" id="g-sound" aria-label="Zvuk a vibrácie"></button>
    </header>
    <div class="board" id="g-board"></div>
    <div class="banner" id="g-banner" hidden></div>
    <div class="turn">
      <div><div class="who" id="g-who"></div><div class="status" id="g-status"></div></div>
      <div class="tp"><span>Body ťahu</span><b id="g-points">0</b></div>
    </div>
    <div class="kept" id="g-kept"></div>
    <div id="g-table" aria-label="Hrací stôl"></div>
    <div class="selinfo" id="g-sel" aria-live="polite"></div>
    <div class="actions">
      <button type="button" class="btn pri big" id="g-main"></button>
      <button type="button" class="btn sec big" id="g-bank"></button>
    </div>
  </section>`;

  table = new DiceTable($('g-table'), { onTap });

  $('g-menu').onclick = menuDlg;
  $('g-sound').onclick = () => {
    prefs.sound = !prefs.sound;
    S.setSound(prefs.sound);
    S.unlock();
    savePrefs();
    update();
  };
  $('g-motion').onclick = toggleMotion;

  const main = $('g-main');
  main.addEventListener('pointerdown', (e) => {
    if (main.classList.contains('off')) return;
    e.preventDefault();
    S.unlock();
    try { main.setPointerCapture(e.pointerId); } catch { /* nič */ }
    if (beginThrow('hold')) main.classList.add('held');
  });
  const rel = () => {
    main.classList.remove('held');
    if (ui.shakeSrc === 'hold') releaseThrow();
  };
  main.addEventListener('pointerup', rel);
  main.addEventListener('pointercancel', rel);
  main.addEventListener('contextmenu', (e) => e.preventDefault());
  main.addEventListener('click', (e) => {
    // klávesnica (Enter/medzerník) – krátke zatrasenie a hod
    if (e.detail === 0 && !main.classList.contains('off')) {
      S.unlock();
      if (beginThrow('hold')) setTimeout(releaseThrow, 500);
    }
  });
  $('g-bank').onclick = () => { S.unlock(); onBank(); };
  $('g-sel').onclick = (e) => {
    if (e.target.closest('[data-a="all"]')) selectAll();
  };

  restoreView();
}

/** Zobrazí stôl podľa uloženého stavu (aj po návrate z pravidiel). */
function restoreView() {
  if (game.phase === 'finished') return go('end');
  const t = game.turn;
  preselect();
  if (t.phase === 'ready' || !t.roll.length) table.setCount(t.available);
  else table.showValues(t.roll);
  markRolled();
  update();
  if (game.phase === 'tie') return tieDialog();
  if (G.isTurnOver(game)) return showTurnResult();
  if (G.currentPlayer(game).ai) runAI();
}

function humanTurn() {
  return game && game.phase === 'playing' && !G.currentPlayer(game).ai;
}

/** Rozbor aktuálneho výberu kociek. */
function selection() {
  const t = game.turn;
  if (t.phase !== 'rolled') return { idx: [], after: null };
  const idx = [...ui.sel].sort((a, b) => a - b);
  const need = TT.requiredSelectionPoints(t);
  if (!idx.length) return { idx, need, after: null, reason: need ? `Vyber kocky aspoň za ${need} b` : 'Ťukni na bodujúce kocky' };
  const s = scoreSelection(idx.map((i) => t.roll[i]));
  if (!s.valid || s.sixOfKind) return { idx, need, s, after: null, reason: 'Tieto kocky nebodujú' };
  if (s.points < need) return { idx, need, s, after: null, reason: `+${s.points} b – treba aspoň ${need} b, aby si mal 30` };
  return { idx, need, s, after: TT.keep(t, idx) };
}

function statusText(t) {
  if (t.set === 1) {
    const n = t.throwsInFirstSet + (t.phase === 'ready' ? 1 : 0);
    if (t.points >= TT.TURN_RULES.minPoints) return `Sada 1 · ${n}. hod · môžeš zapísať`;
    return `Sada 1 · hod ${Math.min(n, 3)}/3 · do zápisu chýba ${TT.pointsMissing(t)} b`;
  }
  const miss = TT.diceMissing(t);
  return `Sada ${t.set} · ${miss ? `odlož ešte ${miss} ${kociek(miss)}` : 'môžeš zapísať'}`;
}

function renderBoard() {
  const cur = G.currentSideIndex(game);
  const cp = G.currentPlayerIndex(game);
  $('g-board').innerHTML = game.sides.map((s, i) => {
    const pct = Math.min(100, (s.score / game.target) * 100);
    const mem = game.settings.teams ? `<div class="mb">${s.members.map((m) => `<span${i === cur && m === cp ? ' class="on"' : ''}>${esc(game.players[m].name)}</span>`).join(' · ')}</div>` : '';
    return `<div class="sc${i === cur ? ' act' : ''}"><div class="nm">${esc(s.name)}</div>${mem}<div class="pts">${s.score}</div><div class="prog"><i style="width:${pct}%"></i></div></div>`;
  }).join('');
}

function renderKept() {
  const t = game.turn;
  const cur = t.kept.filter((k) => k.set === t.set);
  const prev = t.kept.filter((k) => k.set < t.set).reduce((a, k) => a + k.points, 0);
  let h = prev ? `<span class="prev">Predošlé sady: <b>${prev} b</b></span>` : '';
  h += cur.map((k) => `<span class="grp">${k.values.map(miniDie).join('')}<em>+${k.points}</em></span>`).join('');
  $('g-kept').innerHTML = h || '<span class="hint">Odložené kocky sa zobrazia tu</span>';
}

function update() {
  if (screen !== 'game' || !game) return;
  const t = game.turn;
  const p = G.currentPlayer(game);
  const side = G.currentSide(game);
  const human = humanTurn();

  $('g-round').textContent = game.extraRound ? `Kolo navyše · do ${game.target} b` : `${game.round}. kolo · do ${game.target} b`;
  $('g-sound').innerHTML = prefs.sound ? IC.sound : IC.mute;
  $('g-sound').classList.toggle('muted', !prefs.sound);
  $('g-motion').classList.toggle('on', shake.on);
  renderBoard();

  const ban = $('g-banner');
  let b = '';
  if (game.extraRound) b = 'Kolo navyše po remíze – hrajú všetci';
  else if (game.endTriggered) {
    const lead = G.standings(game)[0];
    b = `Posledné kolo! ${lead.name} má ${lead.score} b`;
  }
  ban.hidden = !b;
  ban.textContent = b;

  $('g-who').innerHTML = esc(p.name) + (game.settings.teams ? ` <small>${esc(side.name)}</small>` : '') + (p.ai ? ' <small>· počítač</small>' : '');
  $('g-points').textContent = t.points;
  $('g-status').textContent = statusText(t);
  renderKept();

  // riadok s výberom
  const sel = selection();
  const si = $('g-sel');
  if (t.phase === 'rolled' && human && !ui.busy && TT.mustTakeAll(t) && sel.after) {
    si.innerHTML = `<span>Všetky kocky bodujú <b class="ok">+${sel.s.points} b</b> – hádžeš novou sadou</span>`;
  } else if (t.phase === 'rolled' && human && !ui.busy) {
    const info = sel.after
      ? `<span>Vybrané <b class="ok">+${sel.s.points} b</b>${sel.after.event === 'newSet' || sel.after.event === 'straight' ? ' · nová sada!' : ''}</span>`
      : `<span class="${sel.idx.length ? 'warn' : ''}">${sel.reason}</span>`;
    si.innerHTML = info + '<button type="button" class="mini" data-a="all">Vybrať všetky</button>';
  } else if (ui.shakeSrc === 'hold' || ui.shakeSrc === 'motion') {
    si.innerHTML = `<span>${ui.shakeSrc === 'hold' ? 'Kocky hrkajú… pusti a hoď' : 'Kocky hrkajú… prestaň triasť a hodíš'}</span>`;
  } else if (t.phase === 'ready' && human && !ui.busy) {
    si.innerHTML = `<span class="hint">Podrž tlačidlo a pusti${shake.on ? ', alebo zatras telefónom' : ''}</span>`;
  } else if (!human && game.phase === 'playing' && !G.isTurnOver(game)) {
    si.innerHTML = '<span class="hint">Hrá počítač…</span>';
  } else si.innerHTML = '';

  // tlačidlá
  const main = $('g-main');
  const bank = $('g-bank');
  let mainOn = false, bankOn = false, mainL, bankL;
  if (!human) {
    mainL = 'Hrá počítač';
    bankL = 'Zapísať body';
  } else if (ui.shakeSrc) {
    mainL = 'Pusti a hoď!';
    bankL = 'Zapísať body';
    mainOn = true;
  } else if (t.phase === 'rolled') {
    mainL = 'Odložiť a hodiť';
    bankL = 'Odložiť a zapísať';
    mainOn = !ui.busy && !!sel.after;
    bankOn = !ui.busy && !!sel.after && TT.canBank(sel.after);
  } else {
    mainL = t.set > 1 && t.keptInSet === 0 ? 'Hodiť novú sadu' : 'Hodiť';
    bankL = 'Zapísať body';
    mainOn = !ui.busy && t.phase === 'ready';
    bankOn = !ui.busy && TT.canBank(t);
  }
  main.innerHTML = `<span>${mainL}</span>${human && !ui.shakeSrc && mainOn ? '<small>podrž a pusti</small>' : ''}`;
  bank.textContent = bankL;
  main.classList.toggle('off', !mainOn);
  bank.classList.toggle('off', !bankOn);
  main.setAttribute('aria-disabled', String(!mainOn));
  bank.setAttribute('aria-disabled', String(!bankOn));
}

function markRolled() {
  const t = game.turn;
  if (!t.roll.length || t.phase === 'ready') return table.clearMarks();
  const a = analyzeRoll(t.roll);
  const sc = new Set(a.scoringIndices);
  if (t.phase === 'won') return table.marks(sc, sc);
  table.marks(sc, ui.sel);
}

function onTap(i) {
  if (!humanTurn() || ui.busy || game.turn.phase !== 'rolled') return;
  const a = analyzeRoll(game.turn.roll);
  if (TT.mustTakeAll(game.turn)) {
    toast('Všetky kocky bodujú – berieš všetky');
    return;
  }
  if (!a.scoringIndices.includes(i)) {
    toast('Táto kocka neboduje');
    return;
  }
  if (ui.sel.has(i)) ui.sel.delete(i);
  else ui.sel.add(i);
  S.click(0.25, 3000);
  markRolled();
  update();
}

function selectAll() {
  if (!humanTurn() || game.turn.phase !== 'rolled') return;
  ui.sel = new Set(analyzeRoll(game.turn.roll).scoringIndices);
  markRolled();
  update();
}

/** Odloží kocky a pripraví stôl (prípadne novú sadu). */
function commitKeep(idx) {
  const before = game.turn;
  game = G.keep(game, idx);
  ui.sel.clear();
  table.remove(idx);
  const t = game.turn;
  if (t.set > before.set) {
    table.addNew(TT.TURN_RULES.dice);
    toast(t.event === 'straight' ? 'Postupka! +200 b – potvrď ju novou sadou' : 'Všetkých 6 kociek využitých – nová sada!');
    S.jingle.bonus();
    S.haptic([30, 40, 30]);
  }
  save();
}

function beginThrow(src) {
  if (screen !== 'game' || !humanTurn() || ui.busy || ui.dlg) return false;
  const t = game.turn;
  if (t.phase === 'rolled') {
    const s = selection();
    if (!s.after) {
      if (src === 'motion') toast(s.reason);
      return false;
    }
    commitKeep(s.idx);
  } else if (t.phase !== 'ready') return false;
  ui.busy = true;
  ui.shakeSrc = src;
  ui.shakeT = performance.now();
  table.startShake();
  update();
  return true;
}

async function releaseThrow() {
  if (!table || !table.isShaking() || ui.throwing) return;
  ui.throwing = true;
  const held = performance.now() - ui.shakeT;
  if (held < 450) await wait(450 - held);
  const tbl = table;
  if (!tbl || !tbl.isShaking()) { ui.throwing = false; return; }
  ui.shakeSrc = null;
  update();
  const vals = await tbl.throw();
  ui.throwing = false;
  if (tbl !== table) return;
  game = G.roll(game, vals);
  save();
  onRolled();
}

/** Po dopade kociek. Vráti true, ak ťah skončil. */
function preselect() {
  ui.sel.clear();
  if (TT.mustTakeAll(game.turn)) ui.sel = new Set(game.turn.roll.map((_, i) => i));
}

function onRolled() {
  preselect();
  ui.busy = false;
  markRolled();
  update();
  if (!G.isTurnOver(game)) return false;
  ui.busy = true;
  update();
  const tok = ui.ai;
  setTimeout(() => { if (screen === 'game' && tok === ui.ai) showTurnResult(); }, game.turn.phase === 'won' ? 500 : 900);
  return true;
}

function onBank() {
  if (!humanTurn() || ui.busy) return;
  if (game.turn.phase === 'rolled') {
    const s = selection();
    if (!s.after || !TT.canBank(s.after)) {
      if (s.after) toast(game.turn.set === 1 ? `Do zápisu chýba ${TT.pointsMissing(s.after)} b` : `Z novej sady odlož ešte ${TT.diceMissing(s.after)} ${kociek(TT.diceMissing(s.after))}`);
      return;
    }
    commitKeep(s.idx);
  }
  if (!TT.canBank(game.turn)) return;
  game = G.bank(game);
  save();
  update();
  showTurnResult();
}

function showTurnResult() {
  const t = game.turn;
  const p = G.currentPlayer(game);
  const side = G.currentSide(game);
  const next = G.endTurn(game);
  const who = esc(p.name);
  let title, body, tone;
  if (t.phase === 'banked') {
    S.jingle.bank();
    S.haptic(30);
    tone = 'good';
    title = `+${t.points} b`;
    body = `<p><b>${who}</b> zapisuje ${t.points} bodov${game.settings.teams ? ` pre ${esc(side.name)}` : ''}. Skóre: <b>${side.score + t.points}</b></p>`;
    if (!game.endTriggered && side.score + t.points >= game.target) body += '<p class="hl">Cieľ dosiahnutý! Ostatní ešte dohrajú toto kolo.</p>';
  } else if (t.phase === 'bust') {
    S.jingle.bust();
    S.haptic([40, 60, 40]);
    tone = 'bad';
    title = 'Nulový hod';
    body = `<p>Žiadna kocka neboduje.${t.lostPoints ? ` ${who} prichádza o <b>${t.lostPoints} b</b> z ťahu.` : ''}</p>`;
  } else if (t.phase === 'failed') {
    S.jingle.bust();
    S.haptic([40, 60, 40]);
    tone = 'bad';
    title = 'Bez 30 bodov';
    body = `<p>Ani tretím hodom sa nedá nazbierať 30 bodov. Ťah končí s nulou${t.lostPoints ? ` a ${t.lostPoints} b prepadá` : ''}.</p>`;
  } else {
    S.jingle.win();
    S.haptic([60, 40, 60, 40, 140]);
    tone = 'win';
    title = 'Šestica!';
    body = `<p>Šesť rovnakých čísel – <b>${esc(game.settings.teams ? side.name : p.name)}</b> okamžite vyhráva hru!</p>`;
  }
  let label;
  if (next.phase === 'finished') label = 'Výsledky';
  else if (next.phase === 'tie') label = 'Pokračovať';
  else label = `Ďalej: ${esc(G.currentPlayer(next).name)}`;
  dialog({
    title, body, tone,
    buttons: [{ label, cls: 'pri', onClick: () => { game = next; save(); afterTurn(); } }],
  });
}

function afterTurn() {
  if (game.phase === 'finished') return go('end');
  if (game.phase === 'tie') return tieDialog();
  startTurn();
}

function startTurn() {
  ui.sel.clear();
  ui.busy = false;
  ui.shakeSrc = null;
  table.setCount(game.turn.available);
  update();
  if (G.currentPlayer(game).ai) runAI();
}

function tieDialog() {
  const names = game.tied.map((i) => esc(game.sides[i].name)).join(' a ');
  const sc = game.sides[game.tied[0]].score;
  dialog({
    title: 'Remíza!',
    tone: 'win',
    body: `<p>${names} majú zhodne <b>${sc} b</b>. Prijmete remízu, alebo si zahráte kolo navyše? V kole navyše hrajú všetci.</p>`,
    buttons: [
      { label: 'Kolo navyše', cls: 'pri', onClick: () => { game = G.resolveTie(game, 'extra'); save(); startTurn(); } },
      { label: 'Prijať remízu', cls: 'sec', onClick: () => { game = G.resolveTie(game, 'draw'); save(); go('end'); } },
    ],
  });
}

async function runAI() {
  const tok = ++ui.ai;
  const alive = () => tok === ui.ai && screen === 'game' && table;
  ui.busy = true;
  update();
  while (alive()) {
    const t = game.turn;
    if (t.phase === 'ready') {
      await wait(750);
      if (!alive()) return;
      table.startShake();
      await wait(700);
      if (!alive()) return;
      const tbl = table;
      const vals = await tbl.throw();
      if (!alive() || tbl !== table) return;
      game = G.roll(game, vals);
      save();
      if (onRolled()) return;
      ui.busy = true;
      update();
    } else if (t.phase === 'rolled') {
      await wait(800);
      if (!alive()) return;
      const d = decide(game);
      ui.sel = new Set(d.indices);
      markRolled();
      update();
      await wait(950);
      if (!alive()) return;
      commitKeep(d.indices);
      update();
      if (d.bank && TT.canBank(game.turn)) {
        game = G.bank(game);
        save();
        update();
        return showTurnResult();
      }
    } else return;
  }
}

async function toggleMotion() {
  S.unlock();
  if (shake.on) {
    shake.disable();
    prefs.motion = false;
    savePrefs();
    toast('Hod zatrasením je vypnutý');
    return update();
  }
  const r = await shake.enable();
  if (r === 'ok') {
    prefs.motion = true;
    toast('Hod zatrasením je zapnutý');
  } else {
    shake.disable();
    prefs.motion = false;
    toast(r === 'denied' ? 'Prístup k pohybovému snímaču nebol povolený' : 'Zatrasenie tu nie je dostupné – použi tlačidlo');
  }
  savePrefs();
  update();
}

function menuDlg() {
  dialog({
    title: 'Menu',
    buttons: [
      { label: 'Pokračovať v hre', cls: 'pri' },
      { label: 'Pravidlá hry', onClick: () => { rulesBack = 'game'; go('rules'); } },
      { label: 'Reštartovať hru', onClick: () => confirmDlg('Reštartovať hru?', 'Skóre všetkých sa vynuluje a hra začne od začiatku s rovnakými hráčmi.', 'Reštartovať', () => { game = G.rematch(game); save(); go('game'); }) },
      { label: 'Ukončiť hru', cls: 'sec danger', onClick: () => confirmDlg('Ukončiť hru?', 'Rozohraná hra sa vymaže.', 'Ukončiť hru', () => { store.clearGame(); game = null; go('home'); }) },
      { label: 'Hlavné menu (hra ostane uložená)', cls: 'ghost', onClick: () => go('home') },
    ],
  });
}

// =====================================================================
// PRAVIDLÁ
// =====================================================================
function rules() {
  app.oninput = null;
  app.innerHTML = `<section class="scr rules">
    <header class="bar"><button type="button" class="ib" data-a="back" aria-label="Späť">${IC.back}</button><h2>Pravidlá hry</h2></header>
    ${RULES_HTML}
    <button type="button" class="btn pri wide" data-a="back">${rulesBack === 'game' ? 'Späť do hry' : 'Späť'}</button>
  </section>`;
  app.onclick = (e) => {
    if (e.target.closest('[data-a="back"]')) go(rulesBack === 'game' && game ? 'game' : 'home');
  };
}

// =====================================================================
// KONIEC HRY
// =====================================================================
function endScreen() {
  store.clearGame();
  app.oninput = null;
  const stn = G.standings(game);
  const w = game.winners.map((i) => game.sides[i]);
  const members = (s) => s.members.map((m) => esc(game.players[m].name)).join(', ');
  const title = game.draw ? 'Remíza' : esc(w[0].name);
  const sub = game.winBySix
    ? 'Šestica rovnakých čísel – okamžitá výhra!'
    : game.draw ? `${w.map((s) => esc(s.name)).join(' a ')} · ${w[0].score} b` : `${w[0].score} bodov`;
  const rank = (s) => 1 + game.sides.filter((x) => x.score > s.score).length;
  app.innerHTML = `<section class="scr end">
    <div class="hero" aria-hidden="true">${staticDie(6, -20, 28, 8)}${staticDie(6, 24, -22, -10)}${staticDie(6, -16, -30, 18)}</div>
    <p class="over">${game.draw ? 'Koniec hry' : 'Víťaz'}</p>
    <h1>${title}</h1>
    <p class="lead">${sub}</p>
    ${game.settings.teams && !game.draw ? `<p class="mem">${members(w[0])}</p>` : ''}
    <ol class="rank">${stn.map((s) => `<li class="${game.winners.includes(s.index) ? 'w' : ''}"><span class="rk">${rank(s)}.</span><span class="nm">${esc(s.name)}${game.settings.teams ? `<small>${members(s)}</small>` : ''}</span><b>${s.score}</b></li>`).join('')}</ol>
    <div class="rematch"><p>Dáte si odvetu?</p><button type="button" class="btn pri big wide" data-a="rematch">Odveta</button></div>
    <div class="row2"><button type="button" class="btn sec" data-a="new">Nová hra</button><button type="button" class="btn ghost" data-a="home">Hlavné menu</button></div>
  </section>`;
  app.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'rematch') { game = G.rematch(game); save(); go('game'); }
    if (a === 'new') go('setup');
    if (a === 'home') go('home');
  };
}

// --- štart ---
go('home');
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { /* náhľad bez service workera */ });
}
