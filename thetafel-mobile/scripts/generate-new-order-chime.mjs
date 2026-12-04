#!/usr/bin/env node
// Generates assets/sounds/new_order.wav — Tafel's new-order chime (APP-11).
//
// An original, fully synthesised two-tone bell ("ding … dong", E5 → C5, a
// descending major third). Nothing is sampled or downloaded: every sample is
// computed here, so we own the sound outright and can regenerate or tweak it.
//
//   node scripts/generate-new-order-chime.mjs            # writes the asset
//   node scripts/generate-new-order-chime.mjs out.wav    # writes elsewhere
//
// Timbre: each strike is a small bank of slightly inharmonic partials with
// exponential decays (higher partials die faster), a 4 ms attack and a soft
// low "body" partial for warmth. A gentle tanh saturation raises perceived
// loudness without harshness, then the whole clip is peak-normalised to
// -0.3 dBFS (no clipping). Output: 44.1 kHz, 16-bit PCM, mono, ~1.4 s.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 44100;
const DURATION_S = 1.4;
const PEAK_DBFS = -0.3;
const DRIVE = 1.8; // tanh saturation amount (1 = almost none)

// [frequency ratio, relative amplitude, decay rate per second]
const PARTIALS = [
  [0.5, 0.18, 2.2], // warm body, an octave below
  [1.0, 1.0, 3.0], // fundamental
  [2.0, 0.42, 4.6],
  [3.01, 0.2, 6.5],
  [4.17, 0.11, 8.5],
  [5.43, 0.055, 11],
];

// Two strikes: [start time s, fundamental Hz, gain]
const STRIKES = [
  [0.0, 659.25, 1.0], // E5
  [0.42, 523.25, 0.95], // C5
];

const ATTACK_S = 0.004;
const FADE_OUT_S = 0.08;

function synth() {
  const n = Math.round(SAMPLE_RATE * DURATION_S);
  const out = new Float64Array(n);
  for (const [start, f0, gain] of STRIKES) {
    const s0 = Math.round(start * SAMPLE_RATE);
    for (let i = s0; i < n; i++) {
      const t = (i - s0) / SAMPLE_RATE;
      const attack = t < ATTACK_S ? t / ATTACK_S : 1;
      let v = 0;
      for (const [ratio, amp, decay] of PARTIALS) {
        v += amp * Math.exp(-decay * t) * Math.sin(2 * Math.PI * f0 * ratio * t);
      }
      out[i] += gain * attack * v;
    }
  }
  // Soft saturation for loudness, then fade the tail to true silence.
  const norm = Math.tanh(DRIVE);
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  for (let i = 0; i < n; i++) out[i] = Math.tanh((DRIVE * out[i]) / peak) / norm;
  const fadeStart = n - Math.round(FADE_OUT_S * SAMPLE_RATE);
  for (let i = fadeStart; i < n; i++) out[i] *= (n - i) / (n - fadeStart);
  // Peak-normalise.
  peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  const target = Math.pow(10, PEAK_DBFS / 20);
  for (let i = 0; i < n; i++) out[i] = (out[i] / peak) * target;
  return out;
}

function toWav(samples) {
  const dataBytes = samples.length * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16); // PCM fmt chunk size
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

const here = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(process.argv[2] ?? resolve(here, '..', 'assets', 'sounds', 'new_order.wav'));
const samples = synth();
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, toWav(samples));

let peak = 0;
let sumSq = 0;
for (const s of samples) {
  peak = Math.max(peak, Math.abs(s));
  sumSq += s * s;
}
const rms = Math.sqrt(sumSq / samples.length);
console.log(
  `wrote ${outPath}\n  ${DURATION_S}s · ${SAMPLE_RATE} Hz · 16-bit mono · peak ${(20 * Math.log10(peak)).toFixed(2)} dBFS · RMS ${(20 * Math.log10(rms)).toFixed(2)} dBFS`,
);
