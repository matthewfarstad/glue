# Glue — task list

Phonics app: step through the sounds of a word, then glue them together.
Status: `[ ]` todo, `[~]` in progress, `[x]` done. Update this file as work lands.

## 1. Data and resources
- [x] Vendor IPA dictionary (open-dict-data/ipa-dict, en_US)
- [x] Vendor common-word list (first20hours/google-10000-english, no-swears) for "other words" suggestions
- [x] Pick local text-to-speech: Piper voice model run in the browser with onnxruntime-web
- [x] Verify every dictionary IPA symbol exists in the voice model's phoneme map

## 2. Core logic (`phonics.js`)
- [x] Split IPA string into phonemes
- [x] Align letters to phonemes (digraphs such as sh/th/er stay together, silent letters allowed)
- [x] Find up to 5 other common words that share a selected letter + sound section
- [x] Letter sidebar table: short / long / other pronunciations per letter
- [x] Self-check (`node test.mjs`)

## 3. Speech (`tts.js`)
- [x] Synthesize from IPA directly (no text-to-phoneme guessing at run time)
- [x] Cache the voice model in the browser so it downloads only once
- [x] Verify synthesis end to end outside the browser

## 4. Interface (`index.html`)
- [x] Large, simple, child-friendly layout and palette
- [x] Left/Right move between sounds, Space plays the whole word, Enter glues (each sound, then the word)
- [x] Subtle cursor-move sound effect
- [x] Click a letter: float + wobble with gentle easing, play its sound, open sidebar
- [x] Sidebar: upper/lowercase and the letter's different pronunciations
- [x] Select a section (Shift+arrows or drag) and list up to 5 other words using it
- [x] History of prior words
- [x] Stack several words in lines for comparison; Up/Down switch lines, Space plays the active line

## 5. Documentation
- [x] README: how to run, controls, resources used and their licenses, known limits

## 6. Open items (not done)
- [ ] A person must listen to the isolated sounds. Automated checks prove audio plays, not that it sounds right to a child.
- [ ] Vendor onnxruntime-web, the Piper voice model and the font into the repository for use with no internet at all.
- [ ] Words missing from the dictionary show "I do not know … yet". Add a guess-the-sounds fallback if this happens often.
- [ ] Odd spellings can split strangely. Add rules to the table `G` in `phonics.js` when one shows up.

## 7. Chimera for isolated sounds (Piper stays for whole words)
- [x] `build-sounds.sh`: clone jamesondh/chimera-vocal-synth at a pinned commit, build its command-line tool
- [x] Render one clip per sound (41, female voice) into `sounds/`
- [x] `tts.js`: one sound alone plays a Chimera clip; sections and whole words go through Piper
- [x] Remove the stretch / "uh" workaround for isolated sounds
- [x] Update tests and README
- [ ] Listen: are the Chimera sounds right? Try `./build-sounds.sh child` to compare voices.
- [ ] Decided against for now: embedding Chimera's WebAssembly engine. Needed only if sounds must be made at run time (for example a voice picker or pitch control).

## 8. Feedback round 1
- [x] Glued word was silent: `caches is not defined` when the page is opened by IP address or machine name. Voice now loads without Cache Storage.
- [x] Remove IPA symbols from tiles and sidebar
- [x] Sidebar shows only the sound the letter makes in this word

## 9. Redesign and flash cards
- [x] Loading/status text becomes a toast at the bottom that fades out
- [x] Rebuild layout with Tailwind CSS, responsive (checked at 1600 px and 390 px wide)
- [x] Words always fit one row; stacked words share one size
- [x] Yellow "glued so far" strip and on-screen buttons for every action
- [x] Flash card mode: reading level combo box, random order, on-screen left/right arrows
- [x] Hand-picked word list per reading level (6 levels, 200 words), checked against the dictionary
- [x] Update tests and README
- [ ] A parent or teacher should review the level word lists.
- [ ] Tailwind is compiled in the browser from a CDN. Build a static CSS file if offline use or start-up flicker matters.

## 10. Feedback round 2
- [x] "Words from before" survived a cache clear: add a Clear button, document what is stored and where

## 11. Feedback round 3: compact, no-scroll layout
- [x] Word box, ▶ (was Go) and + (was + Line) on one row
- [x] Sound buttons are just ◀ ▶; "Say the word" is "Say it"; modes are "Build" and "Test"
- [x] Help (letter sound, "also has", words from before) is a folding panel fixed at the bottom
- [x] Page never scrolls; stacked words scroll inside their own area; buttons stay fixed
- [x] Checked at 390x844, 360x640, 844x390 (phone on its side) and 1600x1000
- [ ] Try on a real phone: browser bars and the on-screen keyboard change the usable height.

## 12. Kindergarten yearly list
- [x] `words.txt` (99 school words) is its own list in Test mode: "Kindergarten yearly list"
- [x] `test.mjs` checks every word in `words.txt` is in the dictionary, with no repeats
- [x] Better splits for sight words: what (wh), were (ere), their (eir), been (ee), people (eo), could / would (oul)
- [ ] Listen to the irregular words (said, of, one, two, who, people). "a" is spoken as the letter name.
