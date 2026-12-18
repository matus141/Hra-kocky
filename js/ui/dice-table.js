// Hrací stôl s 3D kockami: pohár, trasenie, hod s fyzikou, výber kociek.
// Výsledok hodu je stena, ktorá po zastavení ostane navrchu.

import { click, haptic } from '../device/sound.js';
import { rollDice } from '../logic/random.js';

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const FACE = { 1: '', 6: 'rotateY(180deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 2: 'rotateX(90deg)', 5: 'rotateX(-90deg)' };
const NORM = { 1: [0, 0, 1], 6: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0], 2: [0, -1, 0], 5: [0, 1, 0] };
const rnd = (a, b) => a + Math.random() * (b - a);

// --- kvaternióny [w, x, y, z] ---
const qm = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
export const qa = (x, y, z, ang) => {
  const l = Math.hypot(x, y, z) || 1;
  const s = Math.sin(ang / 2) / l;
  return [Math.cos(ang / 2), x * s, y * s, z * s];
};
const qn = (q) => { const l = Math.hypot(...q); return q.map((v) => v / l); };
function qrand() {
  const u = Math.random(), a = Math.random() * 6.283, b = Math.random() * 6.283;
  const p = Math.sqrt(1 - u), r = Math.sqrt(u);
  return [p * Math.sin(a), p * Math.cos(a), r * Math.sin(b), r * Math.cos(b)];
}
function mat(q) {
  const [w, x, y, z] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
}
const css = (q) => {
  const m = mat(q);
  return 'matrix3d(' + [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1].map((v) => v.toFixed(5)).join(',') + ')';
};
function slerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map((v) => -v); d = -d; }
  if (d > 0.9995) return qn(a.map((v, i) => v + (b[i] - v) * t));
  const th = Math.acos(d), s = Math.sin(th);
  return a.map((v, i) => (v * Math.sin((1 - t) * th) + b[i] * Math.sin(t * th)) / s);
}
function worldN(q, f) {
  const m = mat(q), n = NORM[f];
  return [m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[3] * n[0] + m[4] * n[1] + m[5] * n[2], m[6] * n[0] + m[7] * n[1] + m[8] * n[2]];
}
export function upFace(q) {
  let best = 1, bz = -2;
  for (let f = 1; f <= 6; f++) { const z = worldN(q, f)[2]; if (z > bz) { bz = z; best = f; } }
  return best;
}
function flat(q) {
  const f = upFace(q), n = worldN(q, f);
  const ang = Math.acos(Math.min(1, Math.max(-1, n[2])));
  return ang < 0.002 ? q : qn(qm(qa(n[1], -n[0], 0, ang), q));
}
export const SHOWQ = {
  1: [1, 0, 0, 0], 6: qa(0, 1, 0, Math.PI), 3: qa(0, 1, 0, -Math.PI / 2),
  4: qa(0, 1, 0, Math.PI / 2), 2: qa(1, 0, 0, -Math.PI / 2), 5: qa(1, 0, 0, Math.PI / 2),
};

// --- značky HTML ---
const pipsHTML = (v) => Array.from({ length: 9 }, (_, i) => '<i' + (PIPS[v].includes(i) ? '' : ' class="e"') + '></i>').join('');
const faceHTML = (v) => `<div class="f${v === 1 ? ' o' : ''}" style="transform:${FACE[v]} translateZ(calc(var(--s) / 2))">${pipsHTML(v)}</div>`;
const cubeHTML = () => [1, 2, 3, 4, 5, 6].map(faceHTML).join('');

/** Malá plochá kocka (odložené kocky). */
export const miniDie = (v) => `<span class="md${v === 1 ? ' o' : ''}" aria-label="${v}">${pipsHTML(v)}</span>`;

/** Nehybná 3D kocka (úvodná obrazovka). Uhly v stupňoch. */
export function staticDie(v, rx = 0, ry = 0, rz = 0) {
  const d = Math.PI / 180;
  const q = qm(qa(0, 0, 1, rz * d), qm(qa(1, 0, 0, rx * d), qm(qa(0, 1, 0, ry * d), SHOWQ[v])));
  return `<div class="sdie"><div class="cube" style="transform:${css(q)}">${cubeHTML()}</div></div>`;
}

export class DiceTable {
  constructor(host, { onTap } = {}) {
    this.host = host;
    this.onTap = onTap;
    host.classList.add('felt');
    this.cup = document.createElement('div');
    this.cup.className = 'cup';
    host.append(this.cup);
    this.dice = [];
    this.state = 'idle';
    this.inten = 0;
    this.manual = false;
    this.cj = [0, 0];
    this.rattle = 0;
    this.lastVib = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.measure();
    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(host);
    host.addEventListener('click', (e) => {
      const el = e.target.closest('.die');
      if (!el) return;
      const i = this.dice.findIndex((d) => d.el === el);
      if (i >= 0 && this.onTap) this.onTap(i);
    });
    this.alive = true;
    let last = performance.now();
    const loop = (t) => {
      if (!this.alive) return;
      const dt = Math.min(0.033, Math.max(0, (t - last) / 1000));
      last = t;
      this.step(dt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  destroy() {
    this.alive = false;
    this.ro.disconnect();
  }

  measure() {
    this.W = this.host.clientWidth;
    this.H = this.host.clientHeight;
    this.S = Math.round(Math.max(36, Math.min(60, this.W / 6.8, this.H / 4.4)));
    this.CR = Math.round(this.S * 3.2);
    this.cx = this.W / 2;
    this.cy = this.H - this.CR / 2 - 8;
    this.host.style.setProperty('--s', this.S + 'px');
    this.host.style.setProperty('--c', this.CR + 'px');
    for (const d of this.dice) {
      d.x = Math.min(Math.max(d.x, this.S / 2), this.W - this.S / 2);
      d.y = Math.min(Math.max(d.y, this.S / 2), this.H - this.S / 2);
    }
    if (this.dice.some((d) => d.ph === 'cup')) this.slots();
  }

  makeDie(pop) {
    const sh = document.createElement('div');
    sh.className = 'sh';
    const el = document.createElement('div');
    el.className = 'die' + (pop ? ' pop' : '');
    el.innerHTML = '<div class="cube">' + cubeHTML() + '</div>';
    this.host.append(sh, el);
    return { el, sh, cube: el.firstChild, x: this.cx, y: this.cy, z: 0, vx: 0, vy: 0, vz: 0, q: qrand(), w: [0, 0, 0], ph: 'cup', ox: 0, oy: 0, jx: 0, jy: 0, t: 0 };
  }

  slots() {
    const k = this.dice.length, S = this.S;
    let sl;
    if (k === 1) sl = [[0, 0]];
    else if (k <= 4) sl = Array.from({ length: k }, (_, i) => { const a = (i / k) * 6.283 + 0.4; return [Math.cos(a) * S * 0.58, Math.sin(a) * S * 0.58]; });
    else sl = [[0, 0]].concat(Array.from({ length: k - 1 }, (_, i) => { const a = (i / (k - 1)) * 6.283 + 0.3; return [Math.cos(a) * S * 0.98, Math.sin(a) * S * 0.98]; }));
    this.dice.forEach((d, i) => { d.ox = sl[i][0]; d.oy = sl[i][1]; });
  }

  /** Pripraví n kociek v pohári (existujúce sa do neho presunú). */
  setCount(n) {
    while (this.dice.length > n) { const d = this.dice.pop(); d.el.remove(); d.sh.remove(); }
    while (this.dice.length < n) this.dice.push(this.makeDie(true));
    this.toCup();
  }

  toCup() {
    this.dice.forEach((d) => { d.ph = 'cup'; d.z = 0; d.vx = d.vy = d.vz = 0; d.jx = d.jy = 0; });
    this.slots();
    this.cup.style.opacity = 1;
    this.clearMarks();
  }

  /** Odstráni odložené kocky zo stola. */
  remove(indices) {
    const set = new Set(indices);
    this.dice = this.dice.filter((d, i) => {
      if (!set.has(i)) return true;
      d.el.classList.add('gone');
      d.sh.remove();
      setTimeout(() => d.el.remove(), 300);
      return false;
    });
  }

  /** Pridá nové kocky do pohára (nová sada). */
  addNew(n) {
    for (let i = 0; i < n; i++) this.dice.push(this.makeDie(true));
    this.toCup();
  }

  isShaking() { return this.state === 'shaking'; }

  startShake() {
    if (this.dice.some((d) => d.ph !== 'cup')) this.toCup();
    this.clearMarks();
    this.state = 'shaking';
    this.manual = false;
    this.inten = 0.7;
  }

  setIntensity(v) {
    this.manual = true;
    this.inten = v;
  }

  /** Hod. Vráti Promise s hodnotami kociek v poradí this.dice. */
  throw() {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.cup.style.opacity = 0;
      if (this.reduced) {
        const vals = rollDice(this.dice.length);
        const cols = Math.min(3, this.dice.length);
        this.dice.forEach((d, i) => {
          d.x = this.W / 2 + ((i % cols) - (cols - 1) / 2) * this.S * 1.5;
          d.y = this.H * 0.35 + Math.floor(i / cols) * this.S * 1.5;
          d.z = 0;
          d.q = qn(qm(qa(0, 0, 1, rnd(-0.4, 0.4)), SHOWQ[vals[i]]));
          d.ph = 'done';
        });
        this.state = 'idle';
        setTimeout(() => resolve(vals), 120);
        return;
      }
      this.state = 'rolling';
      this.rollT = 0;
      const sp = Math.min(this.W * 0.8, 420);
      for (const d of this.dice) {
        d.x += d.jx; d.y += d.jy; d.jx = d.jy = 0;
        d.ph = 'air';
        d.vx = d.ox * 2.5 + rnd(-1, 1) * sp * 0.45;
        d.vy = -rnd(0.5, 0.85) * this.H;
        d.z = 40;
        d.vz = rnd(250, 400);
        d.w = [rnd(-1, 1) * 14, rnd(-1, 1) * 14, rnd(-1, 1) * 5];
      }
      this.cj = [0, 0];
      click(0.6, 2200);
      haptic(25);
    });
  }

  /** Statické zobrazenie hodnôt (obnovenie uloženej hry). */
  showValues(values) {
    this.setCount(values.length);
    this.cup.style.opacity = 0;
    const cols = Math.min(3, values.length);
    this.dice.forEach((d, i) => {
      d.x = this.W / 2 + ((i % cols) - (cols - 1) / 2) * this.S * 1.6;
      d.y = this.H * 0.32 + Math.floor(i / cols) * this.S * 1.6;
      d.q = qn(qm(qa(0, 0, 1, rnd(-0.5, 0.5)), SHOWQ[values[i]]));
      d.ph = 'done';
    });
  }

  marks(scoring, selected) {
    this.dice.forEach((d, i) => {
      const s = scoring.has(i), sel = selected.has(i);
      d.el.classList.toggle('can', s && !sel);
      d.el.classList.toggle('sel', sel);
      d.el.classList.toggle('dim', !s);
    });
  }

  clearMarks() {
    for (const d of this.dice) d.el.classList.remove('can', 'sel', 'dim');
  }

  // --- fyzika ---
  spin(d, dt) {
    const [x, y, z] = d.w, a = Math.hypot(x, y, z) * dt;
    if (a > 1e-6) d.q = qn(qm(qa(x, y, z, a), d.q));
  }

  slow(d, k, c, dt) {
    const sp = Math.hypot(d.vx, d.vy);
    if (sp < 1e-3) { d.vx = d.vy = 0; return 0; }
    const ns = Math.max(0, sp * Math.exp(-k * dt) - c * dt), r = ns / sp;
    d.vx *= r; d.vy *= r;
    return ns;
  }

  walls(d) {
    const m = this.S * 0.52;
    let hit = 0;
    if (d.x < m) { d.x = m; if (d.vx < 0) { hit = -d.vx; d.vx = -d.vx * 0.5; } }
    if (d.x > this.W - m) { d.x = this.W - m; if (d.vx > 0) { hit = d.vx; d.vx = -d.vx * 0.5; } }
    if (d.y < m) { d.y = m; if (d.vy < 0) { hit = -d.vy; d.vy = -d.vy * 0.5; } }
    if (d.y > this.H - m) { d.y = this.H - m; if (d.vy > 0) { hit = d.vy; d.vy = -d.vy * 0.5; } }
    if (hit > 60) {
      click(Math.min(0.9, hit / 800), rnd(420, 650));
      haptic(10);
      if (d.ph === 'air' || d.ph === 'roll') d.w = d.w.map((v) => v * 0.6 + rnd(-1, 1) * 4);
    }
  }

  collide() {
    const S = this.S, ds = this.dice;
    for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) {
      const a = ds[i], b = ds[j];
      if (a.z > S * 0.7 || b.z > S * 0.7) continue;
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 0.01, min = S * 1.08;
      if (dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, o = (min - dist) / 2;
      a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) {
        const imp = -rv * 0.8;
        a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
        if (imp > 40) click(Math.min(0.8, imp / 600), rnd(2300, 3600));
        for (const d of [a, b]) {
          const sp = Math.hypot(d.vx, d.vy);
          if (d.ph === 'done' && sp > 15) { d.ph = 'slide'; d.wz = rnd(-1, 1) * 2; }
          if ((d.ph === 'slide' || d.ph === 'done') && sp > 260) d.ph = 'roll';
        }
      }
    }
  }

  step(dt) {
    const S = this.S;
    if (this.state !== 'rolling') {
      const shaking = this.state === 'shaking';
      if (shaking && !this.manual) this.inten = 0.55 + 0.4 * Math.abs(Math.sin(performance.now() / 85));
      const I = shaking ? this.inten : 0;
      this.cj = shaking ? [rnd(-1, 1) * I * S * 0.16, rnd(-1, 1) * I * S * 0.16] : [0, 0];
      const k = Math.min(1, dt * 12);
      for (const d of this.dice) {
        if (d.ph !== 'cup') continue;
        d.x += (this.cx + this.cj[0] + d.ox - d.x) * k;
        d.y += (this.cy + this.cj[1] + d.oy - d.y) * k;
        if (shaking) {
          d.jx = rnd(-1, 1) * I * S * 0.13;
          d.jy = rnd(-1, 1) * I * S * 0.13;
          d.q = qn(qm(qa(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), I * 0.7), d.q));
        }
      }
      if (shaking) {
        this.rattle += dt * I * (16 + this.dice.length * 4);
        while (this.rattle > 1) { this.rattle -= rnd(0.4, 1.4); click(rnd(0.1, 0.3) * I + 0.05, rnd(2600, 5200)); }
        const t = performance.now();
        if (t - this.lastVib > 85) { haptic(Math.round(5 + I * 12)); this.lastVib = t; }
      }
      return;
    }

    this.rollT += dt;
    let busy = false;
    const r = S * 0.5;
    for (const d of this.dice) {
      if (d.ph === 'air') {
        d.x += d.vx * dt; d.y += d.vy * dt; d.vz -= 1600 * dt; d.z += d.vz * dt;
        this.spin(d, dt);
        if (d.z <= 0) {
          d.z = 0;
          if (d.vz < -110) {
            click(Math.min(1, -d.vz / 550), rnd(1000, 1600));
            haptic(8);
            d.vz = -d.vz * 0.32; d.vx *= 0.8; d.vy *= 0.8;
            d.w = d.w.map((v) => v * 0.45 + rnd(-1, 1) * 5);
          } else { d.vz = 0; d.ph = 'roll'; }
        }
      } else if (d.ph === 'roll') {
        d.x += d.vx * dt; d.y += d.vy * dt;
        const sp = this.slow(d, 1.5, 170, dt);
        const tx = (-d.vy / r) * 0.7, ty = (d.vx / r) * 0.7, b = Math.min(1, 9 * dt);
        d.w = [d.w[0] + (tx - d.w[0]) * b, d.w[1] + (ty - d.w[1]) * b, d.w[2] * Math.exp(-3 * dt)];
        this.spin(d, dt);
        if (sp < 150) { d.ph = 'tip'; d.t = 0; d.q0 = d.q; d.q1 = flat(d.q); d.wz = d.w[2] * 0.4; }
      } else if (d.ph === 'tip') {
        d.x += d.vx * dt; d.y += d.vy * dt;
        this.slow(d, 3, 300, dt);
        d.t = Math.min(1, d.t + dt / 0.15);
        d.q = slerp(d.q0, d.q1, d.t * d.t);
        if (d.t >= 1) { d.q = d.q1; d.ph = 'slide'; click(0.35, 700); haptic(6); }
      } else if (d.ph === 'slide') {
        d.x += d.vx * dt; d.y += d.vy * dt;
        const sp = this.slow(d, 4, 380, dt);
        d.wz *= Math.exp(-5 * dt);
        d.w = [0, 0, d.wz];
        this.spin(d, dt);
        if (sp < 2 && Math.abs(d.wz) < 0.05) { d.vx = d.vy = 0; d.ph = 'done'; }
      }
      if (d.ph !== 'done') busy = true;
      this.walls(d);
    }
    this.collide();
    const timeout = this.rollT > 6;
    if (timeout) for (const d of this.dice) if (d.ph !== 'done') { d.q = flat(d.q); d.z = 0; d.vx = d.vy = 0; d.ph = 'done'; }
    if (!busy || timeout) {
      this.state = 'idle';
      const vals = this.dice.map((d) => upFace(d.q));
      const res = this.resolve;
      this.resolve = null;
      if (res) res(vals);
    }
  }

  render() {
    const S = this.S;
    this.cup.style.transform = `translate(${this.cx - this.CR / 2 + this.cj[0]}px,${this.cy - this.CR / 2 + this.cj[1]}px)`;
    for (const d of this.dice) {
      const inCup = d.ph === 'cup';
      const x = d.x + (inCup ? d.jx : 0), y = d.y + (inCup ? d.jy : 0);
      const zz = inCup ? 0 : d.z;
      const sc = inCup ? 0.8 : 1 + d.z / 260;
      d.el.style.transform = `translate(${x - S / 2}px,${y - S / 2}px) scale(${sc})`;
      d.cube.style.transform = css(d.q);
      d.sh.style.transform = `translate(${x - S / 2 + zz * 0.3 + 3}px,${y - S / 2 + zz * 0.45 + 5}px) scale(${(inCup ? 0.8 : 1) + zz / 500})`;
      d.sh.style.opacity = inCup ? 0.25 : Math.max(0.12, 0.5 - zz / 400);
    }
  }
}
