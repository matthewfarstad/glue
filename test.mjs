// Self-check for phonics.js. Run: node test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { parseDict, tokenize, lookup, related, ttsText, toIds, ipaText, LETTERS, SOUNDS, soundFile, soundName, LEVELS } from './phonics.js';

const here = new URL('./data/', import.meta.url);
const dict = parseDict(readFileSync(new URL('en_US.txt', here), 'utf8'));
const common = readFileSync(new URL('common.txt', here), 'utf8').split('\n').filter(Boolean);
const voice = JSON.parse(readFileSync(new URL('voice.json', here), 'utf8'));

const show = w => lookup(dict, w).map(c => `${c.letters}=${ipaText(c.toks)}`).join(' ');

assert.equal(show('number'), 'n=n u=ʌ m=m b=b er=ɚ');
assert.equal(show('she'), 'sh=ʃ e=i');
assert.equal(show('cake'), 'c=k a=eɪ k=k e=');
assert.equal(show('night'), 'n=n igh=aɪ t=t');
assert.equal(show('fox'), 'f=f o=ɑ x=ks');
assert.equal(show('queen'), 'qu=kw ee=i n=n');
assert.equal(show('bird'), 'b=b ir=ɝ d=d');
assert.equal(lookup(dict, 'zzzqx'), null);

// every chunk keeps every letter and every sound, for all common words
let unknown = 0;
for (const w of common) {
  const ipa = dict.get(w);
  if (!ipa) continue;
  const cs = lookup(dict, w);
  assert.equal(cs.map(c => c.letters).join(''), w);
  assert.equal(cs.flatMap(c => c.toks).length, tokenize(ipa).length, w);
  // every symbol we would send to the voice exists in its phoneme map
  for (const ch of ttsText(cs.flatMap(c => c.toks))) assert.ok(voice.phoneme_id_map[ch], `${w}: ${ch}`);
}

const um = related(lookup(dict, 'number').slice(1, 3), dict, common, 'number');
assert.equal(um.length, 5);
for (const w of um) assert.ok(w.includes('um') && w !== 'number', w);

assert.equal(ttsText(lookup(dict, 'number').flatMap(c => c.toks)), 'nˈʌmbɚ');
assert.equal(ttsText([{ p: 'ɔ' }, { p: 'ɹ' }], true), 'ˈɔːɹ');
assert.equal(ttsText([{ p: 'i' }], true), 'ˈiː');
assert.deepEqual(toIds('n', voice.phoneme_id_map), [1, 0, voice.phoneme_id_map.n[0], 0, 2]);

for (const [l, sounds] of Object.entries(LETTERS)) for (const s of sounds) {
  assert.ok(s.label && s.example, l);
  for (const ch of s.ipa) assert.ok(voice.phoneme_id_map[ch], `${l}: ${ch}`);
}
assert.equal(Object.keys(LETTERS).length, 26);

console.log('ok —', 'number:', show('number'), '| um:', um.join(', '));
for (const sounds of Object.values(LETTERS)) for (const s of sounds) assert.ok(dict.has(s.example), s.example);

// every sound in the whole dictionary has a pre-rendered clip
assert.equal(soundFile('ʃ'), 'sounds/0283.wav');
for (const ipa of dict.values()) for (const t of tokenize(ipa)) assert.ok(SOUNDS.includes(t.p), t.p);
for (const p of SOUNDS) assert.ok(existsSync(new URL(soundFile(p), import.meta.url)), `${p}: run ./build-sounds.sh`);
console.log('ok — sounds:', SOUNDS.length);

// sidebar names only the sound used in this word
assert.deepEqual([soundName(lookup(dict, 'number')[1]).label, soundName(lookup(dict, 'number')[1]).example], ['short', 'cup']);
assert.equal(soundName(lookup(dict, 'cake')[1]).label, 'long');
assert.equal(soundName(lookup(dict, 'number')[4]), undefined); // "er": no single-letter name

// flash card levels: real words, no repeats inside a level
for (const { name, words } of LEVELS) {
  assert.equal(new Set(words).size, words.length, name);
  for (const w of words) assert.ok(dict.has(w), `${name}: ${w}`);
}
console.log('ok — levels:', LEVELS.map(l => l.words.length).join(' '));

// words.txt = the "Kindergarten yearly list" in Test mode: every word must be known, none twice
const yearly = readFileSync(new URL('./words.txt', import.meta.url), 'utf8').split('\n').map(w => w.trim().toLowerCase()).filter(Boolean);
assert.equal(new Set(yearly).size, yearly.length);
for (const w of yearly) assert.ok(dict.has(w), `words.txt: ${w}`);
// tricky sight words split the way a teacher would chunk them
for (const [w, want] of Object.entries({ what: 'wh·a·t', were: 'w·ere', their: 'th·eir', been: 'b·ee·n', people: 'p·eo·p·le', could: 'c·oul·d', said: 's·ai·d', one: 'o·n·e' }))
  assert.equal(lookup(dict, w).map(c => c.letters).join('·'), want);
console.log('ok — kindergarten yearly list:', yearly.length);
