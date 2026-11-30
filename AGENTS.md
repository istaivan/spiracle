# AGENTS.md — SPIRACLE: THE TRACHEAL EXODUS

> **ADDITIVE PHILOSOPHY.** Add modules, theatres, taxa, pickups, eggs. Do not delete
> the JS client, a shipped zip, a kernel ABI, or a working path to make room.
> Large deletions require explicit user instruction.

> **KEEP-FOREVER.** Never delete `spiracle-v*_itch.zip` / `_FULL.zip` / `_ARCHIVE_FULL.zip`.
> Packaging writes a NEW filename. `tools/package_spiracle_zips.py` refuses overwrite.

> **LINE COUNT.** `ROADMAP.md` carries the per-language table between
> `<!-- LINECOUNT:START -->` and `<!-- LINECOUNT:END -->`. Regenerate with
> `python tools/linecount.py` as the last step before packaging.

> **SMOKE LANE.** `node tools/smoke_page.mjs --seconds 20 --click "#start-btn"
> --eval "SPIRACLE_GAME.startGame()"` boots the page in headless Chrome and
> reads the console. Run it before claiming anything works. `node --check`
> silently passes files with syntax errors; parse and twin checks say nothing
> about whether the page loads.

> **HANDOFF.** `ROADMAP.md` §HANDOFF is the current sitting state (v5.70) and
> the ordered remaining work. Read it before planning. Deferrals 1-5 and the
> §7a content springboard are **closed**; the live work is §7b (polyitch brag)
> then §7c (polyasset brag).

> **SEED AND EXPAND.** `SEED_AND_EXPAND_DOCTRINE.md` — reach outside once for
> primitives, then go away and expand locally, so the shipped tree has zero
> external footprint. Proven on speech (`.vld`, v5.70). Sixteen candidate
> domains on a five-tier ladder; read the candidacy test before starting one.
> Never where it would touch the Music System.

> **THE BELT LAW.** Eight belts of nine theatres, each with its own oxygen law.
> Odin `odin/cadastre.odin` owns the table; `tools/wasm/spiracle_kernel.c` is
> the dual-path copy UE5 links; `live/polyglot.js` and `live/spiracle-kernel.js`
> are the twins. Change one and change all four, then re-check them against
> each other — every value must agree across all 72 theatres.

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
- `live/polyasset/spr.js` — Quake SPR (IDSP v1); palette is a separate lump
- `tools/author_hmbt_spr.py` — authors the V-scan taxon plate + its palette
- `tools/gen_voice_ledger.py` — seeds + expands the `.vld` radio bank
- `tools/gen_house_manifest.py` — what house formats shipped (kills 404 noise)
- `tools/smoke_page.mjs` — headless-Chrome console lane, zero dependencies
- `tools/wasm/spiracle_kernel.c` — dual-path kernel (synced to `ue5/Source/Spiracle/Private/`)
- `ue5/` — GameMode/State/PC/Pawn, swarm SoA, raid subsystem, DataTables

**Version formula:** `0.01 × magnitude`. Say the arithmetic in ROADMAP.

## No stalls (every agent; full doctrine: _playbooks/MIGRATION_BATCHING_PLAYBOOK §No stalls)
- Never wait with a bare `until grep …; do sleep; done`. Use
  `python tools/await_marker.py (copy from Flight of the Flightless if the repo lacks it) LOG "^SUCCESS" --deadline N --pid P`. It always ends
  (MATCH / FAIL / DEADLINE / OWNER-GONE), is case-insensitive, and checks failures FIRST
  (`EVAL` is a prefix of `EVAL-FATAL`). Take the success marker from the job's source code.
- Quiet is not stalled. Before calling a job hung, run
  `powershell -File tools\stall_check.ps1 -Match "<cmdline regex>" -Dir <its output dir>`
  (WORKING / IDLE / GONE). On Windows never test liveness with `os.kill(pid, 0)`: it kills.
- Long steps write a heartbeat (`tools\_perf\SWEEP_STATUS.txt`, `SHIP_STATUS.txt`). Never pipe them into `| tail`.
- At every checkpoint, list your background jobs and say what each is waiting on. Stop any that watch a finished job.
- Electron probes run under `npx electron`, never `node`.
- Never pipe a waiter through anything (`| tail`, `| head`): it hides the exit code. Every waiter ends in a verdict, including `AWAIT-ERROR` if it crashes itself.

## Smoke and probe learnings (standing practice)
- Whatever a smoke or probe teaches you, capture it the same session in _playbooks/MIGRATION_BATCHING_PLAYBOOK §Smoke and probe learnings (Inbox). At every ship, condense the Inbox into its Rules: one sentence each, 12 at most, no duplicates across sections.
- Every new system ships a `selfCheck()` plus a smoke `checks` entry. Grafts are checked byte for byte against their JS twin. Probe the effect, not the existence.
- In Git Bash, `$!` is not a Windows pid (and npx re-execs): give await_marker `--proc "<cmdline regex>"`.
