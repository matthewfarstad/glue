// Speech in the browser. Whole words: a Piper voice (VITS model) run locally with
// onnxruntime-web, fed IPA directly so it says exactly what the dictionary says.
// Isolated sounds: clips rendered ahead of time with the Chimera vocal synth.
import * as ort from 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.wasm.min.mjs';
import { toIds } from './phonics.js';

ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
const MODEL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx';
const RATE = 22050; // from data/voice.json

let ctx, session, map, source, gen = 0, busy = Promise.resolve();
const clips = new Map();
const audio = () => (ctx ??= new AudioContext());

// The model is 63 MB: keep it in the browser's Cache Storage after the first download.
// Cache Storage exists only on https or localhost. Opened by IP address or machine name,
// the page still works but downloads the model on every visit.
async function cached(url) {
  const cache = await globalThis.caches?.open('glue-voice');
  let res = await cache?.match(url);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) throw new Error(`voice download failed (${res.status})`);
    await cache?.put(url, res.clone());
  }
  return res.arrayBuffer();
}

export async function loadVoice() {
  map = (await (await fetch('data/voice.json')).json()).phoneme_id_map;
  session = await ort.InferenceSession.create(await cached(MODEL));
}

// Bring a clip to a steady loudness. `cap` limits the boost so breathy sounds (h, th) stay soft.
function level(a, cap = Infinity) {
  let peak = 0;
  for (const v of a) peak = Math.max(peak, Math.abs(v));
  const gain = peak ? Math.min(0.7 / peak, cap) : 1;
  for (let i = 0; i < a.length; i++) a[i] *= gain;
}

async function synth(text, length) {
  const ids = toIds(text, map);
  const out = await session.run({
    input: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([0.667, length, 0.8]), [3]),
  });
  const a = Float32Array.from(out.output.data);
  level(a);
  const buf = audio().createBuffer(1, a.length, RATE);
  buf.copyToChannel(a, 0);
  return buf;
}

// Play the clip stored under `key`, making it first if needed. A new call cuts off the
// previous one. Resolves when the sound ends (or is cut off).
async function play(key, make, skip = 0) {
  const mine = ++gen;
  source?.stop();
  if (!clips.has(key)) clips.set(key, await make());
  if (mine !== gen) return;
  source = audio().createBufferSource();
  source.buffer = clips.get(key);
  source.connect(ctx.destination);
  return new Promise(done => { source.onended = done; source.start(0, skip); });
}

// Whole words and blended sections: Piper speaks eSpeak-style IPA. `length` > 1 is slower.
export function speak(text, length = 1) {
  if (!session || !text) return play('', () => audio().createBuffer(1, 1, RATE)); // silence, still cuts off
  // one inference at a time: the session cannot run two at once
  return play(text + length, () => (busy = busy.catch(() => {}).then(() => synth(text, length))));
}

// One isolated sound: a clip rendered ahead of time by the Chimera vocal synth (build-sounds.sh).
// Chimera clips start with 0.11 s of silence; skip most of it so the sound follows the key press.
export const sound = file => play(file, async () => {
  const res = await fetch(file);
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  const buf = await audio().decodeAudioData(await res.arrayBuffer());
  level(buf.getChannelData(0), 6);
  return buf;
}, 0.08);

// Very soft, very short blip for cursor movement.
export function tick() {
  const c = audio(), o = c.createOscillator(), g = c.createGain();
  o.frequency.value = 620;
  g.gain.setValueAtTime(0.05, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.06);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + 0.07);
}
