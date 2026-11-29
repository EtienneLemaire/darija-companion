/** Synthetic "speech" for the analysis tests: harmonic tone bursts = vowels, noise / silence = consonants. */
export const RATE = 16000;

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Harmonic tone (F0 + 7 harmonics, more weight in the 300–3000 Hz band), 5 ms ramps. */
export function vowel(ms: number, f0 = 150, amp = 0.5, ramped = true): Float32Array {
  const n = Math.round((ms / 1000) * RATE);
  const out = new Float32Array(n);
  const ramp = ramped ? Math.min(n / 2, Math.round(0.005 * RATE)) : 1;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let h = 1; h <= 8; h++) {
      const f = f0 * h;
      const w = f >= 300 && f <= 3000 ? 1 : 0.3;
      s += (w / h ** 0.5) * Math.sin((2 * Math.PI * f * i) / RATE);
    }
    const env = ramped ? Math.min(1, i / ramp, (n - 1 - i) / ramp) : 1;
    out[i] = (amp / 3) * s * env;
  }
  return out;
}

export function noise(ms: number, amp = 0.05, seed = 7): Float32Array {
  const r = rng(seed);
  const n = Math.round((ms / 1000) * RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * (r() * 2 - 1);
  return out;
}

export const silence = (ms: number) => noise(ms, 0.0005, 3);

export function concat(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Padding like a trimmed clip: 120 ms before, 250 ms after. */
export const padded = (...parts: Float32Array[]) => concat(silence(120), ...parts, silence(250));

export function scale(x: Float32Array, g: number): Float32Array {
  return x.map((v) => v * g);
}
