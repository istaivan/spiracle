# BATCH NOTE — v5.80 VOICE DIVERSITY, THE EARLY TILT, AND SIX ORPHANS

**Prior:** 5.70 → **5.80**. Arithmetic: `+0.10 = 0.01 × 10`.

## 1. The radio: 492 → 2,411 lines

**4.9× the v5.70 bank**, and the shape matters more than the count.

| | v5.70 | v5.80 |
|---|---:|---:|
| Lines | 492 | **2,411** |
| Seed stubs | 109 | **259** |
| Factions speaking per event | ~2.5 | **5.4** |
| Event points with a real trigger | 19 | **26 / 28** |
| `.vld` vs raw text | 63% | **52%** |

The full cast now speaks at every event point. The CARTEL treats every corpse as
inventory, NEUTRAL is the civilian population nobody evacuated, SWARM is the lung
talking back. A `$TAXON` slot was added and crossed with the real roster, so the
radio names the thing on screen instead of "hostiles" — the first bank never once
said a taxon's name out loud.

## 2. The early tilt — VLD2

Douglas: *"a 1/3 size-again increase in the variety of voice but have that all
tilted to first 20% of the game by stage-order."*

`.vld` gains a **band byte** (VLD1 → **VLD2**; the decoder reads both). Band 1 is
written for stages 1–6 of 32 — lines that assume the player has not seen this
before, which stops being true around stage 7 and would read as wrong at stage 30.
`RadioManager.isEarlyCampaign()` prefers them 70% of the time while early.

**300 lines banded EARLY (12% of the bank).** That undershoots the ~25% the tilt
deserves, and the honest reason is in ROADMAP §9: more early lines are cheap, but
they would assert things the game does not yet specifically contain. The fix is to
build the structure first.

### Why the opening was quiet, and what fixed it

The audit found the real problem: **nine event points had lines and no trigger at
all** — `SORTIE_START`, `WAVE_CLEAR`, `PLAYER_HURT`, `PLAYER_CRITICAL`,
`ALLY_DOWN`, `UPGRADE`, `PICKUP_RARE`, `HARVEST_MILESTONE`, `VENT_DESTROYED` —
and almost every *wired* event was late-game (bosses, decrypts, belt crossings)
behind 20–35 second cooldowns. A new player heard roughly one line a minute.

All nine are now wired, most of them early-game. Plus:
- a **90-second warmup** running cooldowns at a third, so the opening rotates;
- a **no-repeat-speaker** rule — a changed voice reads as variety far faster than
  a changed sentence.

## 3. Six orphans wired

From a systematic audit (assets vs references, exports vs callers, wasm exports
vs JS, DOM ids vs code, catalog exports vs imports):

| Orphan | Was |
|---|---|
| **`prefer()` asked clang for the wrong names** | polyglot asked for `chitin_reward` / `mastery_stars`; the C kernel exports `spiracle_hmbt_chitin_reward` / `spiracle_mastery_stars`. **The dual-path fallback could never resolve** and silently dropped to the JS twin. New `preferNamed()` lets each module carry its own spelling. |
| `spiracle_spawn_count` | in the kernel since v5.00; `spawnCountFor` was pure JS and never once asked it, so wasm and JS could disagree unnoticed |
| Zig `swarm_cell_size` / `swarm_full_ai_dist` | exported; `HmbtSpatial` hardcoded 80 and 120 |
| `worldBounds` / `GRID_COLS` / `GRID_ROWS` / `getSector` | exported by the catalog, imported by nobody; the overmap used a magic 28000 |
| `EXODUS_VERSION` | never on `window.EXODUS` (generator fixed too, so it survives regeneration) |
| `applyNewTaxon` | genuinely dead — superseded by the inline `getTaxon` path in `Enemy`. Left in place per the additive rule. |

Verified in-browser: Zig 80/120, kernel spawn 17 for wave 5 / CORRIDOR, layout 18
(NEST) ×140, `chitinReward(0,1)` 2500 — all now from wasm.

**One audit finding was wrong and is recorded as wrong:** catalog `speed` looked
unused, but `Enemy.js:520` does apply `catBoss.speed`. Checked before "fixing".

## 4. Roadmapped, not built

- **§8 — attract panes at 32:1.** Every clause of the ask, with the "do not damage
  the sardaukar scenes" constraint, the 8 belts × 4 CONPLAN verbs derivation, the
  polyasset reuse table, the new-3D program (STL → MD2 → a possible `.mld` Mesh
  Ledger), and the load-bearing *fulfil the promise* clause with the lane that
  enforces it.
- **§9 — expand the structure backwards from the speech.** Nodal events for every
  early line, ~12 cute early-tier taxa and ~10 early pickups via the catalog
  generator and an SLD silhouette alphabet, then re-tilt the bank to 25–30% early.
- `SEED_AND_EXPAND_DOCTRINE.md` — sixteen domains on a five-tier ladder.

## Proof

`tools/smoke_page.mjs` in-game: **0 errors, 0 warnings, CLEAN.** Bank loads
`from: "vld"`, 2,411 lines, 300 early-banded, `isEarlyCampaign: true`, 0 mute
events, 0 voices dropped. All wasm twins still agree. Music System untouched.
