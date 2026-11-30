# BATCH NOTE — v5.70 THE VOICE LEDGER + THE STABILITY LANE

**Prior:** 5.52 → **5.70**. Arithmetic: `+0.18 = 0.01 × 18`.

Two things: a permanent way to *see* runtime defects, and the four it found on
its first run. Then the radio learned to talk about the game it is actually in.

## 1. The stability lane (new, and it should have existed years ago)

`tools/smoke_page.mjs` boots `live/` in headless Chrome, drives it, and reads
the console. **Zero dependencies** — Node 22 ships a WebSocket and Chrome speaks
CDP over one, so nothing was installed and nothing landed on C:.

```
node tools/smoke_page.mjs
node tools/smoke_page.mjs --seconds 20 --click "#start-btn" --eval "SPIRACLE_GAME.startGame()"
```

It serves `live/` with correct MIME types (a `.wasm` served as text/plain fails
`instantiateStreaming` and would read as a game bug), captures console calls,
uncaught exceptions with stack frames, and failed requests, and exits non-zero
on anything same-origin. It also probes what actually wired up: which Wasm
modules answered, which `proveModules` jobs failed, how many voice lines loaded,
and which event points are mute.

**Why it matters:** `node --check` silently passes files with syntax errors —
verified. Every lane in this tree before today was parse-level or numeric. "All
twins agree" was a true statement about arithmetic that said nothing about
whether the page loaded.

### What its first run found

| Defect | Severity | Age |
|---|---|---|
| `blitSLD` returns `{width,height,rgba}`, not a drawable — `MapSystem` passed it straight to `drawImage` **every minimap frame** | **1,377 uncaught exceptions in 20 s.** The overmap O2 icon had never once rendered | since v5.33 |
| `Tone.PolySynth` 32-voice cap — `Max polyphony exceeded. Note dropped.` | 21 warnings in 20 s of combat; notes dropped arbitrarily | pre-existing |
| Ground/accent stills requesting `.qoi`/`.tld`/`.doi` that the v5.37 budget pass had moved out of the web root | 14 red 404s per session; a real 404 would hide among them | since v5.37 |
| `MeshBasicMaterial({ emissive })` on the title HMBT eye — unlit materials have no `emissive` | Three warned every title frame; the intended glow never drew | long-standing |

All four fixed. **The page now boots and plays CLEAN: 0 errors, 0 warnings.**

- `blitHmbt` paints the ledger output into a canvas once and caches it (it is
  called from a draw loop, so the cache is the point). Misses are cached too, so
  an absent sprite is not retried every frame forever.
- A **voice budget** in `AudioManager` refuses a note when the slots are gone,
  instead of letting Tone drop it loudly. `maxPolyphony` raised to 48/24.
  `SPIRACLE_AUDIO.voicesDropped()` reports what it refused.
- `tools/gen_house_manifest.py` writes `live/polyasset/manifest.json`; the
  loader keeps its DOI→QOI→TLD→PNG preference order and simply skips what it
  knows is absent. The packager regenerates it every ship.
- The title eye is a bright unlit core with an additive halo — what the invalid
  property was reaching for.

Also: a real `live/favicon.ico`, and `window.SPIRACLE_GAME` now holds the
GameManager, which was constructed and dropped so nothing could reach it.

## 2. The Voice Ledger — `.vld`

**492 topical radio lines across 28 event points, 14 of them new.**

`.vld` is the Ledger family (TLD tiles, GLD grains, SLD sprite cells) applied to
**phrases**. Radio chatter has a tiny vocabulary and a huge line count:
492 lines are 686 unique tokens, so the bank is **16,463 bytes — 63% of its own
raw text, 35% of the JSON twin**. Each record carries the faction that speaks it
and the event that fires it, so it is addressable, and the file writes its own
faction/event name tables so a future DPS game can read it without the
generator. Spec: `D:\DPS Polyasset UE5 Tool\specs\VLD.md`.

### New event points

`BELT_ENTER` · `BELT_THIN_WARNING` · `OXYGEN_LOW` · `OXYGEN_CRITICAL` ·
`FORMATION_ILLEGAL` · `FORMATION_SET` · `SQUAD_CAP_REACHED` · `CORDON_DENIED` ·
`WARP_COMMIT` · `INTERCEPT_OPEN` · `DECRYPT_GENUS` · `DECRYPT_BINOMIAL` ·
`INTERCEPT_FAIL` · `VENT_TAGGED`

Every v5.52 verb now has a voice: the belt law, the CONPLAN refusal, the
stricture, the radio gate.

### Why no cloud TTS — and what "lightly use the online thing" actually meant

The game's timbre was never in a file. It is `window.speechSynthesis` plus a
per-faction pitch/rate profile plus a Tone chain (pink-noise squelch, bandpass,
bitcrusher, static bed). **That pipeline is the voice.** A cloud TTS would
substitute a different engine — it would *replace* the timbre, not match it —
and would need baked audio: megabytes against a budget already at 306 MB, an API
key, and a network path that dies in an offline itch iframe.

So the external footprint is **zero by construction**, and the only thing that
needed authoring was text. That is the seed-and-expand shape: ~90 faction-voiced
phrase stubs with slots are the *core stubs*; `tools/gen_voice_ledger.py` crosses
them locally with the game's own catalog — 72 theatres, 8 belts, 64 layout
archetypes, 32 stages — into 492 lines that name the theatre you are standing in.
Runtime slots (`$O2`, `$BELT`) stay templates and are filled from live state.

The bank grows for free when the catalog grows. Recorded in the polyasset
ROADMAP §2 as a pattern to try next for **visuals** — bespoke-style sites used
once for *line-primitives* (stroke vocabulary, motif alphabet, palette ramp),
then expanded locally into TLD/SLD/DXF. Deferred deliberately; it deserves its
own sitting.

## Proof

- `tools/smoke_page.mjs` in-game: **0 errors, 0 warnings, CLEAN**.
  Bank loads `from: "vld"` (not the twin), 492 lines, **0 mute events**.
- All Wasm twins still agree across 72 theatres and 64 layouts.
- `polyasset gameplay` — 6 play call-sites. `reality_test` — 24 families, 0 unnamed.
- SPR and VLD decoders both reject malformed input rather than blanking.

Music System untouched. Splash stays in-fiction.
