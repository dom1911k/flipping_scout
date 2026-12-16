// Makes the rest timer's chime (android/app/src/main/res/raw/chime.wav): two soft bell-like
// notes going up, about a second long. Run once: node scripts/make-chime.mjs
import { writeFileSync } from 'node:fs';

const RATE = 22050;
const notes = [
  { f: 880, at: 0, len: 0.9 }, // A5
  { f: 1318.5, at: 0.22, len: 1.0 }, // E6
];
const total = Math.ceil(RATE * 1.3);
const pcm = new Float32Array(total);
for (const n of notes) {
  const start = Math.floor(n.at * RATE);
  for (let i = 0; i < n.len * RATE && start + i < total; i++) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.006);
    const env = attack * Math.exp(-t * 4.2);
    // A bell: the note plus quieter, quicker-fading overtones.
    const s = Math.sin(2 * Math.PI * n.f * t) + 0.35 * Math.exp(-t * 6) * Math.sin(2 * Math.PI * n.f * 2.01 * t) + 0.12 * Math.exp(-t * 9) * Math.sin(2 * Math.PI * n.f * 3.02 * t);
    pcm[start + i] += 0.42 * env * s;
  }
}
const data = Buffer.alloc(total * 2);
for (let i = 0; i < total; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), i * 2);
const h = Buffer.alloc(44);
h.write('RIFF', 0);
h.writeUInt32LE(36 + data.length, 4);
h.write('WAVEfmt ', 8);
h.writeUInt32LE(16, 16);
h.writeUInt16LE(1, 20);
h.writeUInt16LE(1, 22);
h.writeUInt32LE(RATE, 24);
h.writeUInt32LE(RATE * 2, 28);
h.writeUInt16LE(2, 32);
h.writeUInt16LE(16, 34);
h.write('data', 36);
h.writeUInt32LE(data.length, 40);
writeFileSync(new URL('../android/app/src/main/res/raw/chime.wav', import.meta.url), Buffer.concat([h, data]));
console.log('chime.wav written');
