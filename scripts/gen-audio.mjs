// 生成占位音频（WAV）。用户后续可用同名文件替换。
// 用法: node scripts/gen-audio.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bgmDir = path.join(root, 'public', 'assets', 'audio', 'bgm');
const sfxDir = path.join(root, 'public', 'assets', 'audio', 'sfx');
fs.mkdirSync(bgmDir, { recursive: true });
fs.mkdirSync(sfxDir, { recursive: true });

const SAMPLE_RATE = 22050;

function writeWav(file, samples, sampleRate = SAMPLE_RATE) {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVE', 8);
  data.write('fmt ', 12);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(sampleRate, 24);
  data.writeUInt32LE(sampleRate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, data);
}

function render(duration, fn) {
  const n = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / SAMPLE_RATE, i, n);
  return out;
}

function softNote(t, freq, start, dur = 1.2, gain = 0.22) {
  const x = t - start;
  if (x < 0 || x > dur) return 0;
  const env = Math.min(1, x / 0.02) * Math.exp(-x * 3.2);
  const attack = Math.min(1, (dur - x) / 0.15);
  return (Math.sin(2 * Math.PI * freq * x) * 0.7 + Math.sin(2 * Math.PI * freq * 2 * x) * 0.16 + Math.sin(2 * Math.PI * freq * 3 * x) * 0.05) * env * attack * gain;
}

// ---------- BGM: 放学后的风（温和的分解和弦循环） ----------
{
  const bpm = 84;
  const beat = 60 / bpm;
  const chords = [
    [261.63, 329.63, 392.0, 523.25],   // C
    [220.0, 261.63, 329.63, 440.0],    // Am
    [174.61, 220.0, 261.63, 349.23],   // F
    [196.0, 246.94, 293.66, 392.0],    // G
  ];
  const pattern = [0, 1, 2, 3, 2, 1, 2, 1];
  const totalBeats = chords.length * 8;
  const duration = totalBeats * beat;
  const samples = render(duration, (t) => {
    let s = 0;
    const totalBeat = t / beat;
    const chordIndex = Math.floor(totalBeat / 8) % chords.length;
    const chord = chords[chordIndex];
    const step = 0.5;
    for (let k = 0; k < 16; k++) {
      const start = (Math.floor(totalBeat / 8) * 8 + k * step) * beat;
      const freq = chord[pattern[k % pattern.length]] * 0.5;
      s += softNote(t, freq, start, 1.6, 0.16);
    }
    // 低音垫底
    const barStart = Array.from({ length: totalBeats / 8 }, (_, i) => i * 8 * beat).find((x) => t >= x && t < x + 8 * beat);
    if (barStart !== undefined) {
      const x = t - barStart;
      const env = Math.min(1, x / 0.4) * Math.min(1, (8 * beat - x) / 0.5);
      s += Math.sin(2 * Math.PI * chord[0] * 0.25 * x) * 0.07 * env;
    }
    return s;
  });
  // 首尾淡入淡出，避免循环爆音
  const fade = SAMPLE_RATE * 0.35;
  for (let i = 0; i < fade; i++) {
    samples[i] *= i / fade;
    samples[samples.length - 1 - i] *= i / fade;
  }
  writeWav(path.join(bgmDir, 'campus_day.wav'), samples);
}

// ---------- BGM: 心跳失序（低音、缓慢心跳感） ----------
{
  const duration = 10;
  const samples = render(duration, (t) => {
    let s = 0;
    const beat = 1.0;
    const local = t % beat;
    const thump = (x) => (x < 0 ? 0 : Math.sin(2 * Math.PI * (58 - 18 * x) * x) * Math.exp(-x * 16));
    s += thump(local - 0.02) * 0.55;
    s += thump(local - 0.24) * 0.35;
    // 漂浮的暗色 triad
    const notes = [110, 130.81, 164.81, 220, 261.63];
    notes.forEach((f, idx) => {
      s += Math.sin(2 * Math.PI * f * 0.5 * t + idx) * 0.018 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.08 * t + idx));
    });
    return s;
  });
  const fade = SAMPLE_RATE * 0.6;
  for (let i = 0; i < fade; i++) {
    samples[i] *= i / fade;
    samples[samples.length - 1 - i] *= i / fade;
  }
  writeWav(path.join(bgmDir, 'tension.wav'), samples);
}

// ---------- SFX: click ----------
{
  const samples = render(0.09, (t) => {
    const env = Math.exp(-t * 55);
    return (Math.sin(2 * Math.PI * 1200 * t) * 0.5 + Math.sin(2 * Math.PI * 1900 * t) * 0.2) * env * 0.5;
  });
  writeWav(path.join(sfxDir, 'click.wav'), samples);
}

// ---------- SFX: chime ----------
{
  const samples = render(1.1, (t) => {
    let s = 0;
    for (const [f, d] of [[1318.5, 0], [1661.2, 0.08], [1975.5, 0.16]]) {
      const x = t - d;
      if (x > 0) s += Math.sin(2 * Math.PI * f * x) * Math.exp(-x * 4.5) * 0.22;
    }
    return s;
  });
  writeWav(path.join(sfxDir, 'chime.wav'), samples);
}

// ---------- SFX: moo（合成一声牛叫） ----------
{
  const samples = render(0.95, (t) => {
    const dur = 0.9;
    const x = Math.min(1, t / dur);
    const freq = 150 - 55 * x + Math.sin(2 * Math.PI * 5.5 * t) * 3;
    const phase = 2 * Math.PI * (150 * t - (55 * t * t) / (2 * dur));
    const env = Math.min(1, t / 0.06) * Math.exp(-Math.max(0, t - 0.45) * 5.5);
    const body = Math.sin(phase) * 0.55 + Math.sin(phase * 2) * 0.22 + Math.sin(phase * 0.5 + Math.sin(2 * Math.PI * freq * 0.01 * t)) * 0.2;
    return body * env * 0.4;
  });
  writeWav(path.join(sfxDir, 'moo.wav'), samples);
}

console.log('✓ 占位音频已生成: public/assets/audio/{bgm,sfx}/*.wav');
