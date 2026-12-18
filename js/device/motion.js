// Hod zatrasením: rozpozná začiatok trasenia, jeho silu a koniec.

export const needsPermission = () =>
  typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';

export function createShake({ onStart, onIntensity, onStop }) {
  let on = false;
  let got = false;
  let level = 0;
  let shaking = false;
  let t0 = 0;
  let lastStrong = 0;

  function onMotion(e) {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    got = true;
    const dev = Math.abs(Math.hypot(a.x, a.y, a.z) - 9.81);
    level = Math.max(dev, level * 0.8);
    const t = performance.now();
    if (!shaking) {
      if (level > 7) {
        shaking = true;
        t0 = t;
        lastStrong = t;
        onStart();
      }
      return;
    }
    onIntensity(Math.min(1, 0.25 + level / 18));
    if (level > 3.5) lastStrong = t;
    if (t - lastStrong > 320 && t - t0 > 450) {
      shaking = false;
      onStop();
    }
  }

  return {
    /** Vráti 'ok', 'denied', 'unsupported' alebo 'nodata'. */
    async enable() {
      if (typeof DeviceMotionEvent === 'undefined') return 'unsupported';
      try {
        if (needsPermission()) {
          const p = await DeviceMotionEvent.requestPermission();
          if (p !== 'granted') return 'denied';
        }
      } catch {
        return 'denied';
      }
      if (!on) {
        addEventListener('devicemotion', onMotion);
        on = true;
      }
      if (got) return 'ok';
      await new Promise((r) => setTimeout(r, 1200));
      return got ? 'ok' : 'nodata';
    },
    disable() {
      if (on) removeEventListener('devicemotion', onMotion);
      on = false;
      shaking = false;
    },
    get on() { return on; },
  };
}
