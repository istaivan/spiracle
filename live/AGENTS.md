# AGENTS.md — SPIRACLE: THE TRACHEAL EXODUS

> **ADDITIVE PHILOSOPHY.** Add modules, theatres, taxa, pickups, eggs. Do not delete
> the JS client, a shipped zip, a kernel ABI, or a working path to make room.
> Large deletions require explicit user instruction.

> **KEEP-FOREVER.** Never delete `spiracle-v*_itch.zip` / `_FULL.zip` / `_ARCHIVE_FULL.zip`.
> Packaging writes a NEW filename. `tools/package_spiracle_zips.py` refuses overwrite.

> **LINE COUNT.** `../ROADMAP.md` carries the per-language table between
> `<!-- LINECOUNT:START -->` and `<!-- LINECOUNT:END -->`. Regenerate with
> `python tools/linecount.py` as the last step before packaging.

> **ITCH.** Kind=HTML. `index.html` at zip root, forward slashes. The playable
> page is `live/`. Extra languages are fail-soft Wasm in `live/polyitch/`.
> UE5 does not export HTML5.

> **SPLASH.** Title / story / HUD stay in-fiction. Short dry credits on glass.
> HOW THIS WAS MADE is last in the attract deck and may name languages by job.
> Doctrine: `_playbooks/SPLASH_AND_CREDITS_PLAYBOOK.md`.

**Loop:** Third-person Three.js exterminator vs Hyper-Metabolic Biological Threats.
Harvest chitin, command a squad, cordon 72 theatres, incinerate named engines.

**Important files:**
- `live/main.js` — VERSION, attract deck, tally splash
- `live/ExodusCatalog.js` — generated 8× bible (do not hand-edit; `tools/gen_exodus_catalog.py`)
- `live/TacticalBattle.js` / `World.js` / `Enemy.js` / `Pickups.js` / `EasterEggManager.js`
- `live/polyglot.js` — JS twins for every extra-language export
- `tools/wasm/spiracle_kernel.c` — dual-path kernel (synced to `ue5/Source/Spiracle/Private/`)
- `ue5/` — GameMode/State/PC/Pawn, swarm SoA, raid subsystem, DataTables

**Version formula:** `0.01 × magnitude`. Say the arithmetic in ROADMAP.
