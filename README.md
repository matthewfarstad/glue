# Glue

A phonics website for a new reader. It shows a word as big letter tiles, one tile per
sound. Step through the sounds one at a time, then glue them together: **n – u – m – b – er … number.**

**Use it: <https://matthewfarstad.github.io/glue/>**

Work is tracked in [TASKS.md](TASKS.md).

## Run it on your own computer

```sh
python3 -m http.server 8765
```

Open <http://localhost:8765/>. Use `localhost`, not the computer's IP address or name:
browsers keep the downloaded word voice only for `localhost` or https pages, so any other
address downloads 63 MB on every visit. A web server is needed; opening `index.html` as a file does
not work because browsers block the dictionary download from `file://` pages.

The first visit downloads the word voice (63 MB) and keeps it in the browser. Single letter
sounds work at once. Whole words and blended sections are silent until the "Getting the
word voice ready" message goes away.

## Two modes

**Build** — type any word, then **▶** (or Enter) to show it. **+** adds it as a new line,
so several words stack up to compare. Many lines scroll inside their own area.

**Test** — flash cards. Pick a reading level in the combo box; the app shows words from
that level in random order. The round arrows beside the word go to the next or previous
word. The level can be changed at any time. The app does not say a new word until asked,
so the child reads it first.

| Level | Words like | Count |
| --- | --- | --- |
| 1 · Short words | cat, sun | 39 |
| 2 · Blends | frog, jump | 30 |
| 3 · sh, ch, th | ship, chin | 33 |
| 4 · Magic e | cake, bike | 31 |
| 5 · Vowel teams | rain, boat | 37 |
| 6 · Two beats | number, rabbit | 30 |

The combo box also has the **Kindergarten yearly list**: the 99 words in `words.txt`, one
word per line. Edit that file to change the list; no code change needed.

The six level lists are hand-picked and live in `LEVELS` in `phonics.js`. Add or change words there;
`node test.mjs` checks every word in the levels and in `words.txt` is in the dictionary.

## The screen, top to bottom

The page never scrolls, on a phone or a big screen. Buttons stay where they are.

1. **The word**, as big tiles, one tile per sound, always on one row and as large as fits.
   Orange = vowel sound, blue = consonant sound, grey = silent letter.
   Letters that make one sound together share a tile (`sh`, `igh`, `er`), because sounding
   them out one letter at a time gives the wrong word.
2. **◀ ▶** step to the sound before or after. Between them, **the yellow strip** shows the
   sounds read so far glued together, with the rest of the word faded: `n`, `nu`, `num` …
   Press it to hear that much of the word.
3. **Glue it!** plays each sound in turn, slides the tiles together, then says the word.
   **Say it** says the whole word.
4. **The help panel** sits at the bottom and folds away (press its title bar). Folded, the
   bar still names the sound: `Uu — short, like “cup”`. Open, it shows:
   - the letter in upper and lower case, with a button that plays the sound and an example;
   - up to 5 common words where the same letters make the same sound;
   - words from before (Build mode), with **Clear**.

   It starts open on big screens and folded on phones, then remembers the last choice.

Short messages, such as the voice loading, show as a toast near the bottom and fade out.

No International Phonetic Alphabet (IPA) symbols appear on screen: they confuse a new
reader. IPA is used only inside the app, to pick the right sound.

## Controls

Every action has an on-screen button, for mouse or touch. Keyboard:

| Key | What happens |
| --- | --- |
| **Left / Right** | Move to the sound before or after and play it (with a soft blip) |
| **Space** | Say the whole word |
| **Enter** | Glue it |
| **Shift + Left / Right**, or drag across tiles | Select a section and play it blended |
| **Page Down / Page Up** | Test mode: next or previous word |
| **Up / Down** | Build mode: switch between stacked lines |
| Any letter | Build mode: start typing a word. **Enter** shows it, **+** stacks it |

Clicking a tile makes it float and wobble and plays its sound.

## Resources used

| Resource | Used for | License |
| --- | --- | --- |
| [open-dict-data/ipa-dict](https://github.com/open-dict-data/ipa-dict) (`data/en_US.txt`) | Word to IPA dictionary, about 126,000 US English words. Derived from CMUdict. | MIT (see the repository for the CMUdict notice) |
| [first20hours/google-10000-english](https://github.com/first20hours/google-10000-english) (`data/common.txt`, the USA no-swears list) | Picking familiar words for "also has" suggestions, ordered by frequency | See repository license file |
| [rhasspy/piper](https://github.com/rhasspy/piper) and its [voices](https://huggingface.co/rhasspy/piper-voices) (`en_US-lessac-medium`; config in `data/voice.json`) | Whole words and blended sections. A neural voice model that takes IPA as input. | Piper MIT; check the voice's model card for the voice license |
| [jamesondh/chimera-vocal-synth](https://github.com/jamesondh/chimera-vocal-synth) (commit `56866e8`; clips in `sounds/`) | The isolated letter sounds. A physical model of the vocal tract, so a lone `b` or `s` is a real `b` or `s`. Clips are rendered ahead of time by `build-sounds.sh`. | MIT |
| [tailwindlabs/tailwindcss](https://github.com/tailwindlabs/tailwindcss) (`@tailwindcss/browser` 4, loaded from jsDelivr) | Layout and styling, compiled in the browser so there is no build step | MIT |
| [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime) (`onnxruntime-web` 1.31.1, loaded from jsDelivr) | Runs the voice model inside the browser with WebAssembly | MIT |
| [Andika](https://software.sil.org/andika/) (Google Fonts) | Typeface designed for beginning readers; covers all IPA symbols | SIL Open Font License |

Confirm the license of each resource at its source before sharing this app outside the family.

## How it works

- `phonics.js` — no browser code. Splits IPA into sounds, lines letters up with sounds,
  finds related words, and builds the voice's input.
- `tts.js` — plays sounds. One sound alone plays a Chimera clip from `sounds/`. Two or more
  sounds together go to the Piper voice as IPA, so the app says what the dictionary says,
  not a guess from spelling.
- `build-sounds.sh` — makes the 41 clips in `sounds/` (see below).
- `index.html` — the page, styles and controls.
- `test.mjs` — self-check. Run `node test.mjs`.

Speech is made on this computer. No audio or typed word is sent anywhere. The internet is
used only to download the voice, the runtime and the font.

## Two voices, and why

Piper says whole words naturally but cannot say one consonant alone. Chimera says single
sounds cleanly but sounds robotic on whole words. So each does the part it is good at.
The two voices do not sound like the same person.

## Rebuild the letter sounds

The clips in `sounds/` are already in the repository. To make them again, or to change voice:

```sh
./build-sounds.sh          # female (default)
./build-sounds.sh child    # or male
```

This clones Chimera into `.chimera/` (ignored by git) at the pinned commit, builds its
command-line tool with `cargo`, and renders one clip per sound. Needs git, Rust and Node.
File names are the IPA symbol's code points: `sounds/0283.wav` is `ʃ`.

Chimera's WebAssembly build is not used: its browser interface is a real-time engine driven
by gesture records, which is much more code to embed than 41 fixed clips.

## What the app remembers

Everything stays in this browser on this computer (`localStorage`); nothing is sent to a
server. It remembers: words from before, the stacked lines, the mode, the reading level
and whether the help panel is open.

"Clear cache" in a browser removes cached files only, so these stay. To forget the word
list press **Clear** beside "Words from before" in the help panel. To forget everything, clear the
browser's *cookies and site data* for the page.

## Known limits

- Sounds made of two phonemes on one tile (`x` = /ks/, `qu` = /kw/, `or` = /ɔɹ/) use the Piper voice.
- The dictionary writes stressed "uh" as `ə`; the app shows `ʌ` (as in *cup*) and keeps `ə` for unstressed.
- Letter-to-sound grouping uses a hand-written rule table. Rare spellings can group oddly.
- A word that is not in the dictionary cannot be shown.
- Fully offline use needs the runtime and font vendored; see TASKS.md.
