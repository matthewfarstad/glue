// Pure logic: IPA parsing, letter-to-sound alignment, related words, TTS input.
// No browser APIs here so `node test.mjs` can check it.

const TWO = ['tʃ', 'dʒ', 'eɪ', 'aɪ', 'ɔɪ', 'aʊ', 'oʊ'];
const VOWELS = new Set(['æ', 'ɑ', 'ə', 'ʌ', 'ɛ', 'ɪ', 'i', 'ʊ', 'u', 'ɔ', 'ɝ', 'ɚ', 'o', 'a', 'e', ...TWO.slice(2)]);
export const isVowel = p => VOWELS.has(p);

// "word\t/ipa/, /ipa2/" lines -> Map(word -> first ipa)
export function parseDict(text) {
  const dict = new Map();
  for (const line of text.split('\n')) {
    const tab = line.indexOf('\t');
    if (tab > 0) dict.set(line.slice(0, tab), line.slice(tab + 1).split(',')[0].replace(/\//g, '').trim());
  }
  return dict;
}

// "ˈnəmbɝ" -> [{p:'n'},{p:'ʌ',stress:1},{p:'m'},{p:'b'},{p:'ɚ'}]
// The dictionary (CMUdict-derived) writes stressed "uh" as ə and every "er" as ɝ;
// we show the usual ʌ / ɚ split instead.
export function tokenize(ipa) {
  const out = [];
  let stress = 0;
  for (let i = 0; i < ipa.length; i++) {
    const c = ipa[i];
    if (c === 'ˈ') { stress = 1; continue; }
    if (c === 'ˌ') { stress = 2; continue; }
    let p = TWO.includes(ipa.substr(i, 2)) ? ipa.substr(i++, 2) : c;
    if (p === 'ɫ') p = 'l';
    const t = { p };
    if (isVowel(p)) {
      if (stress) t.stress = stress;
      if (p === 'ə' && stress) t.p = 'ʌ';
      if (p === 'ɝ' && !stress) t.p = 'ɚ';
      stress = 0;
    }
    out.push(t);
  }
  return out;
}

// Spelling -> sounds it commonly makes. "_" = silent. ə also stands for ʌ, ɝ for ɚ.
const G = Object.fromEntries(`
a:æ eɪ ɑ ə ɔ ɛ ɪ|ai:eɪ ɛ|ay:eɪ|au:ɔ ɑ|aw:ɔ ɑ|ar:ɑɹ ɛɹ ɝ|air:ɛɹ|are:ɛɹ ɑɹ|augh:ɔ æf
b:b|bb:b
c:k s ʃ|ch:tʃ k ʃ|ck:k|cc:k ks|ci:ʃ|ce:s
d:d dʒ t|dd:d|dge:dʒ|dg:dʒ
e:ɛ i ə ɪ eɪ _|ee:i ɪ|ea:i ɛ eɪ|er:ɝ ɛɹ ɪɹ|ear:ɝ ɪɹ ɛɹ|ew:u ju|ey:i eɪ|ei:eɪ i aɪ|eigh:eɪ|ed:d t|eu:ju u|eer:ɪɹ|ere:ɪɹ ɛɹ ɝ|eir:ɛɹ|eo:i
f:f|ff:f
g:ɡ dʒ ʒ|gg:ɡ|gh:_ f ɡ|gn:n|gu:ɡ ɡw
h:h _
i:ɪ aɪ i ə j|ie:i aɪ|igh:aɪ|ir:ɝ ɪɹ|ire:aɪɝ
j:dʒ
k:k|kn:n
l:l|ll:l|le:əl
m:m|mm:m|mb:m
n:n ŋ|nn:n|ng:ŋ ŋɡ
o:ɑ oʊ ə u ɔ ʊ wə|oa:oʊ|oo:u ʊ ə|ou:aʊ u ə oʊ ʊ|ow:aʊ oʊ|oi:ɔɪ|oy:ɔɪ|or:ɔɹ ɝ|ore:ɔɹ|oor:ɔɹ ʊɹ|oar:ɔɹ|our:ɔɹ aʊɝ ɝ ʊɹ|oul:ʊ|ough:oʊ u ɔ əf ɔf aʊ|oe:oʊ u
p:p|pp:p|ph:f
q:k|qu:kw k
r:ɹ|rr:ɹ|re:ɝ|wr:ɹ|rh:ɹ
s:s z ʃ ʒ|ss:s ʃ z|sh:ʃ|sc:s|si:ʒ ʃ
t:t ʃ tʃ _|tt:t|th:θ ð|tch:tʃ|ti:ʃ
u:ə u ju ʊ ɪ w jə jʊ|ue:u ju|ui:u ɪ|ur:ɝ ʊɹ jʊɹ|ure:ɝ jʊɹ ʊɹ
v:v|ve:v
w:w _|wh:w h hw
x:ks ɡz z kʃ
y:j i aɪ ɪ ə
z:z|zz:z|ze:z
`.trim().split(/[|\n]/).map(e => { const [g, p] = e.split(':'); return [g, p.split(' ').map(x => x === '_' ? '' : x)]; }));

const key = toks => toks.map(t => t.p).join('').replace(/ʌ/g, 'ə').replace(/ɚ/g, 'ɝ');

// Align letters to sounds: [{letters:'n', toks:[...]}, ...]. Digraphs stay in one chunk,
// silent letters get an empty chunk. Lowest-cost path through (letters x phonemes).
// ponytail: hand-written rule table + fixed penalties, not a trained aligner. Odd
// spellings (colonel, one-off loanwords) can chunk strangely; add rules to G when seen.
export function align(word, toks) {
  const w = word.toLowerCase(), n = w.length, m = toks.length;
  const cost = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity));
  const back = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null));
  cost[0][0] = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) {
    if (cost[i][j] === Infinity) continue;
    for (let gl = 1; gl <= 4 && i + gl <= n; gl++) for (let pl = 0; pl <= 3 && j + pl <= m; pl++) {
      const g = w.slice(i, i + gl), p = key(toks.slice(j, j + pl));
      let c;
      if (G[g]?.includes(p)) c = p ? 0 : 0.5;
      else if (gl > 1) continue;
      else if (!/[a-z]/.test(g) && !pl) c = 0;        // apostrophe, hyphen
      else c = [2, 3, 5, 8][pl];                       // unknown spelling: allowed but costly
      c += cost[i][j] + 0.01;                          // 0.01: prefer fewer, bigger chunks
      if (c < cost[i + gl][j + pl]) { cost[i + gl][j + pl] = c; back[i + gl][j + pl] = [gl, pl]; }
    }
  }
  if (cost[n][m] === Infinity) return [{ letters: w, toks }]; // far more sounds than letters
  const chunks = [];
  for (let i = n, j = m; i > 0;) {
    const [gl, pl] = back[i][j];
    chunks.unshift({ letters: w.slice(i - gl, i), toks: toks.slice(j - pl, j) });
    i -= gl; j -= pl;
  }
  return chunks;
}

export const lookup = (dict, word) => {
  const ipa = dict.get(word.toLowerCase());
  return ipa ? align(word, tokenize(ipa)) : null;
};

// Up to `max` other common words where the same letters make the same sounds.
// `common` is ordered most-frequent first, so the first hits are the most familiar words.
export function related(chunks, dict, common, skip, max = 5) {
  const L = chunks.map(c => c.letters).join(''), P = key(chunks.flatMap(c => c.toks));
  const hits = [];
  for (const w of common) {
    if (w === skip || w.length < 2 || !w.includes(L)) continue;
    const cs = lookup(dict, w);
    if (!cs) continue;
    search: for (let s = 0; s < cs.length; s++) {
      let l = '';
      for (let e = s; e < cs.length && l.length < L.length; e++) {
        l += cs[e].letters;
        if (l === L && key(cs.slice(s, e + 1).flatMap(c => c.toks)) === P) { hits.push(w); break search; }
      }
    }
    if (hits.length === 40) break;
  }
  // short words suit a new reader; sort is stable so frequency breaks ties
  return hits.sort((a, b) => a.length - b.length).slice(0, max);
}

// The plain-words name of the sound a one-letter chunk makes here: {label, example}, or undefined.
export const soundName = c => LETTERS[c.letters]?.find(s => s.ipa && key(tokenize(s.ipa)) === key(c.toks));

export const ipaText = toks => toks.map(t => t.p).join('');

// --- Isolated sounds --------------------------------------------------------
// Every sound the dictionary uses (test.mjs checks the list is complete). Each has a clip
// in sounds/, rendered ahead of time by build-sounds.sh with the Chimera vocal synth:
// a vocal-tract model says a lone "b" or "s" properly, which the Piper voice cannot.
export const SOUNDS = 'ə n l s ɪ t ɹ k i d m z ɛ ɑ ɚ æ b p oʊ f ɡ eɪ aɪ ɔ v ŋ u h ʃ w ʌ dʒ ɝ j tʃ aʊ θ ʊ ɔɪ ð ʒ'.split(' ');
// file names use code points (sounds/0283.wav = ʃ) so they are safe on every file system
export const soundFile = p => `sounds/${[...p].map(c => c.codePointAt(0).toString(16).padStart(4, '0')).join('-')}.wav`;

// --- Text to speech input -------------------------------------------------
// The Piper voice was trained on eSpeak-style IPA: stress mark directly before the
// vowel, long vowels written with ː. Convert our tokens to that spelling.
export function ttsText(toks, alone = false) {
  // a section spoken alone needs a stressed vowel or the voice mumbles it
  const lift = alone && !toks.some(t => t.stress) ? toks.find(t => isVowel(t.p)) : null;
  return toks.map(t => {
    const st = t.stress || (t === lift ? 1 : 0);
    const p = { ɝ: 'ɜː', u: 'uː', ɑ: 'ɑː', ɔ: 'ɔː' }[t.p] ?? (t.p === 'i' && st ? 'iː' : t.p);
    return (st === 1 ? 'ˈ' : st === 2 ? 'ˌ' : '') + p;
  }).join('');
}

// Piper input ids: ^ _ p _ h _ ... $   (map comes from the voice's .onnx.json)
export function toIds(text, map) {
  const ids = [map['^'][0], map['_'][0]];
  for (const ch of text) if (map[ch]) ids.push(map[ch][0], map['_'][0]);
  ids.push(map['$'][0]);
  return ids;
}

// Sidebar: the sounds each letter can make. [label, ipa, example word]
export const LETTERS = Object.fromEntries(Object.entries({
  a: 'short æ apple|long eɪ cake|ah ɑ father|uh ə about',
  b: 'b b ball', c: 'hard k cat|soft s city', d: 'd d dog',
  e: 'short ɛ bed|long i me|uh ə taken|silent  cake',
  f: 'f f fish', g: 'hard ɡ go|soft dʒ giant', h: 'h h hat',
  i: 'short ɪ sit|long aɪ kite|ee i ski',
  j: 'j dʒ jam', k: 'k k kite', l: 'l l lamp', m: 'm m moon', n: 'n n nest',
  o: 'short ɑ hot|long oʊ go|oo u do|uh ʌ son',
  p: 'p p pig', q: 'kw kw queen', r: 'r ɹ red', s: 's s sun|z z is', t: 't t top',
  u: 'short ʌ cup|long ju unicorn|oo u flute|short oo ʊ put',
  v: 'v v van', w: 'w w web', x: 'ks ks fox|z z xylophone',
  y: 'y j yes|ee i happy|long i aɪ my|short i ɪ gym', z: 'z z zoo',
}).map(([l, s]) => [l, s.split('|').map(e => { const a = e.split(' '); return { example: a.pop(), ipa: a.pop(), label: a.join(' ') }; })]));

// Flash card reading levels: hand-picked words a young child knows, easiest spelling
// patterns first. test.mjs checks every word is in the dictionary.
export const LEVELS = [
  ['Short words — cat', 'cat dog sun bed pig hat red big cup map hen fox bug sit hop run ten wet pan lip mud web jam van log pen zip bus nut kid dad mom leg box yes top hot six fun'],
  ['Blends — frog', 'frog jump stop flag drum crab swim plum nest hand milk tent lamp desk pond sled clap spin trip grab snap step best fast gift help left lost wind sand'],
  ['sh, ch, th — ship', 'ship shop fish dish wish chin chip chop much rich this that then them with bath math thin thick duck sock back kick rock ring sing king long song shell bell hill doll'],
  ['Magic e — cake', 'cake bike home cute make take lake name game same five nine time like ride hide kite bone nose rope hope note tube mule use rose smile snake plate slide whale'],
  ['Vowel teams — rain', 'rain train play day see tree feet green sleep boat coat road snow grow blue moon food pool book look good cow down town house mouse out boy toy coin car star farm bird girl corn horse'],
  ['Two beats — number', 'number rabbit kitten puppy happy funny sunny little apple water tiger paper spider monkey pencil basket picnic yellow purple orange garden window dinner summer winter sister brother mother father flower'],
].map(([name, words]) => ({ name, words: words.split(' ') }));
