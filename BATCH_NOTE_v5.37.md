# Spiracle v5.37 — budget pass, no features surrendered (2026-09-04)

**Prior:** 5.36 → **5.37** (`+0.01`)

`polyasset budget` read the runnable tree at **578 MB / 500 MB**. The
Kind=HTML zips were already compressed under the cap (itch 444 MB, FULL
478 MB) but the *uncompressed* live tree was over, and that is the
number the budget tool (and a fat unzip) reports.

**Win used:** `--why better` in spirit. Size-win formats (TLD / DOI / QOI)
that were **larger than their PNG twin** left `live/` for
`polyasset_archive\`. 189 files, **271.2 MB**.

**Kept in live (no feature loss):**
- every PNG/WAV twin — the page still paints and ticks
- 67 house files that actually beat the twin (mostly DOI; tracheal_tiles TLD)
- every semantic format (DXF, HP-GL, NDC, STL, SLD, SPR/WAL/MDL, GLD/DOA)
- the Music System mp3s, byte-identical
- wasm, catalog, play loop

Play hydrates DOI first, then QOI, then TLD, then the PNG twin. Ground
that lost TLD still skins from the twin.

Overflow remains in ARCHIVE_FULL. Keep-forever: v5.36 zips stay.
