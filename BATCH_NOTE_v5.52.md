# BATCH NOTE — v5.52 THE BELT LAW

**Prior:** 5.37 → **5.52**. Arithmetic: `+0.15 = 0.01 × 15`.

Closed all five named deferrals from the v5.37 handoff, then spent the rest on
§7a — the content springboard. The map was already wide; this makes it *mean*.

## The verbs a player can point at

| Verb | Where you see it | Clerk |
|---|---|---|
| **One oxygen law per belt** | O2 % drains a third faster on the frost flank than on the city spine; BELT LAW line under TRACHEAL STATUS; per-cell `O2 nn` on the overmap; belt-change toast + CADASTRE tape line | Odin `theatre_belt` / `theatre_o2_x100` / `belt_drain_x100` / `belt_needs_recycler`; C `spiracle_oxygen_after_tick_belt` |
| **One CONPLAN verb per layout** | CONPLAN VERB block on the command HUD with the `[R]` cap; `ILLEGAL: RING refused in CORRIDOR` when D says no | D, CTFE masks for all 64 archetypes |
| **The cordon costs what the lung costs** | warp price rises 40/80/120 chitin in thinner belts; `CORDON DENIED` at a higher O2 line in recycler belts | Grain `mayIncinerateBelt` / `cordonCostBelt` |
| **The radio is the briefing** | V-scan reads `UNIDENTIFIED HMBT` until a signal breaks; one intercept buys the genus, two the binomial | AssemblyScript `radio_intel_level` / `radio_redact_span` gating the Go namer |
| **Scanned vents** | the 4× multiplier is no longer a magic number in the damage path | AssemblyScript `vscan_vent_mult` (was exported and unused) |
| **The taxon plate** | a real Quake sprite on the V-scan panel, brightening with intel level | new `live/polyasset/spr.js` — IDSP v1 + a 768-byte palette lump |
| **Six chrome plates** | the whole `hud_chrome.sld` bank on the rack, each lit by live state | SLD, was drawing `hud-ox` only |

## Deferrals closed

1. **UE5 L3 rebuild.** `UnrealEditor-Spiracle.dll` rebuilt 2026-09-04 19:47:50Z
   for v5.52 on the belt ABI. `ubt_build.ps1` now passes `-NoUBA
   -MaxParallelActions=2` and stamps `version=` into the receipt.
   `theatre_o2_x100` was exported and unused — it is now the oxygen tick.
2. **Polyasset board.** Regenerated against `live/` only: **92 files /
   28.8 MB**, down from the stale pre-budget 278 / 294.8 MB. No tool bug —
   `polyasset budget` confirms `polyasset_archive\` is outside the web root.
3. **Play-loop honesty.** SPR hydrated for real; five more SLD plates blitted;
   `vscan_vent_mult` wired; accents verified against PNG-only ground.
4. **Catalog copy.** `strip_article()` in the generator. "Cordon and incinerate
   the The Signal Strider" / "The the signal strider is down" are gone from
   all 32 stages and the UE5 CSVs. The bible was regenerated, not hand-patched.
5. **Docs parity.** `ITCH_WEB_SHIP.md` documents all three designations;
   `ue5_mapping.md` carries the belt ABI and the dll date; `itch-page.md` v5.52.

## Proof

- Every Wasm export checked against its JS twin across all 72 theatres, all 64
  layouts × 6 formations × 4 waves, and the millioxygen tick: **all twins agree**.
- D's CTFE table verified in the shipped `.rodata`: masks `3f 23 17 0d …`.
- SPR decoder rejects short buffers and short palettes rather than blanking.
- `polyasset gameplay` — 5 play call-sites, verdict *in play*.
- `reality_test` — 24 families with a why, 0 unnamed themes.

Music System untouched. Splash stays in-fiction; HOW THIS WAS MADE names the
new jobs and is still last in the deck.

## Late fix in the same sitting

`Pickups.js` built a **fresh `AudioContext` on every pickup collected** in the
fallback branch (when `playOrnament` was unavailable). Browsers cap
AudioContexts per document — Chrome at about six — and log an error for every
one past the cap, so a few seconds of harvesting filled the console and no
further house sound played. All house audio now shares one context via
`polyassetPlay.ornamentContext()`.

Found by reading the audio paths after Douglas reported console errors during
play; **not** found by this sitting's automated checks, which are parse-level
and numeric and never open a page. There is no headless browser in this
harness, so runtime console errors are outside what can be verified here. That
gap is real: treat "the twins agree" as a statement about arithmetic, not about
the page loading clean.
