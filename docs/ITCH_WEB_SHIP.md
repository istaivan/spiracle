# Itch HTML ship — SPIRACLE: THE TRACHEAL EXODUS

Kind = **HTML**. Player clicks Play. No download, no Pixel Streaming.

| Check | Pass |
|---|---|
| Layout | `index.html` at zip root, forward slashes |
| Zip | `spiracle-v{VERSION}-itch.zip` (lean playable) and `_FULL.zip` (source-included, ≤ ~1000 files) |
| Glue | `live/polyitch/polyitch_glue.js` uses `new URL(..., import.meta.url)` |
| Fail-soft | A missing `.wasm` cannot blank the canvas |
| Credits | Short dry line on title; `itch-page.md` ends with Credits table |
| Keep-forever | Never delete a prior `*-itch.zip` / `_FULL.zip` / `_ARCHIVE_FULL.zip` |

## The three designations

| Zip | Kind=HTML | 1000-file cap | What it carries |
|---|---|---|---|
| `spiracle-v{VER}-itch.zip` | **yes** — this is the upload | applies | `live/` only, flattened to the zip root so `index.html` is at the top |
| `spiracle-v{VER}_FULL.zip` | not as-is | applies | the playable page under `live/` (so `index.html` is **not** at the zip root) plus authored source: the nine language dirs, `tools/`, `ue5/`, `docs/`, `_playbooks/`, batch notes. This is the source-included companion, not the upload — hand it to a person, not to itch's HTML player |
| `spiracle-v{VER}_ARCHIVE_FULL.zip` | **no — never upload as HTML** | does not apply | FULL plus `polyasset_archive/` (the size-losing house files moved out of the web root at v5.37) plus compiler dumps under `target/` |

`ARCHIVE_FULL` is the blossoming. It exists so the archive can grow without
ever touching the two numbers that bind the itch upload — `polyasset budget`
verifies `polyasset_archive\` sits outside the web root every run. A big
archive is not a problem to solve. Upload it as a plain file if at all, or
keep it on disk; it is not the game.

Pack: `python tools/package_spiracle_zips.py` (refreshes line-count first).
`--archive-only` re-emits just the third zip when itch/FULL of that version
already shipped. The packager **refuses to overwrite** — bump `VER` first.

UE5 is the parallel native path. It is not the itch zip.
