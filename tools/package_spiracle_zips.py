#!/usr/bin/env python3
"""itch / FULL / ARCHIVE_FULL for Spiracle. Same three designations as Rider.

  *-itch.zip            lean playable. Kind=HTML. index.html at zip root.
  *_FULL.zip            playable under live/ + authored source. Kind=HTML. ~1000 cap.
  *_ARCHIVE_FULL.zip    full blossoming: FULL + polyasset_archive + compiler dumps.
                        Not Kind=HTML. Not bound by the 1000-file cap.
                        Overflow lives in project-root polyasset_archive\\ (outside live/).

  python tools/package_spiracle_zips.py
  python tools/package_spiracle_zips.py --archive-only
"""
import os, sys, zipfile, subprocess, argparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE = os.path.join(ROOT, "live")
VER = "6_30"
SKIP_EXT = {".zip", ".pdb", ".exp", ".7z", ".pyc", ".mp4", ".o", ".pax"}
ARCHIVE_SKIP_EXT = {".zip", ".pdb", ".exp", ".7z", ".pyc", ".mp4"}
SKIP_DIRS = {".git", "node_modules", "Intermediate", ".vs", "Saved", "DerivedDataCache", "__pycache__",
             "Binaries", "Claude Fork Versions", "Rosebud versions", "target", "dist-desktop", "steam-extra", "steam", "desktop"}
NOTES = ("BATCH_NOTE_v6.30.md", "BATCH_NOTE_v5.80.md", "BATCH_NOTE_v5.70.md", "BATCH_NOTE_v5.52.md", "BATCH_NOTE_v5.37.md",
         "ROADMAP.md", "polyitch.toml", "Cargo.toml", "Cargo.lock", "go.mod",
         "itch-page.md", "AGENTS.md", "SEED_AND_EXPAND_DOCTRINE.md")
LANGS = ("tools", "zig", "rust", "go", "assembly", "wat", "d", "grain", "odin")

for _s in ("stdout", "stderr"):
    _st = getattr(sys, _s, None)
    try:
        if _st is not None and hasattr(_st, "reconfigure"):
            _st.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def add(zf, ap, arc):
    zi = zipfile.ZipInfo(arc.replace("\\", "/"))
    zi.compress_type = zipfile.ZIP_DEFLATED
    zi.external_attr = 0o644 << 16
    with open(ap, "rb") as f:
        zf.writestr(zi, f.read())


def pack(base, z, prefix="", skip_ext=None, skip_dirs=None, skip_underscore=True):
    skip_ext = SKIP_EXT if skip_ext is None else skip_ext
    skip_dirs = SKIP_DIRS if skip_dirs is None else skip_dirs
    n = 0
    for root, dirs, files in os.walk(base):
        dirs[:] = [d for d in dirs if d not in skip_dirs and not d.startswith(".")]
        if skip_underscore:
            dirs[:] = [d for d in dirs if not d.startswith("_")]
        for fn in files:
            if skip_underscore and fn.startswith("_"):
                continue
            if os.path.splitext(fn)[1].lower() in skip_ext:
                continue
            ap = os.path.join(root, fn)
            add(z, ap, (prefix + os.path.relpath(ap, base)).replace("\\", "/"))
            n += 1
    return n


def pack_langs(z, include_dumps):
    n = 0
    skip_dirs = SKIP_DIRS - {"target"} if include_dumps else SKIP_DIRS
    skip_ext = ARCHIVE_SKIP_EXT if include_dumps else SKIP_EXT
    for d in LANGS:
        base = os.path.join(ROOT, d)
        if not os.path.isdir(base):
            continue
        for root, dirs, files in os.walk(base):
            dirs[:] = [x for x in dirs if x not in skip_dirs and not x.startswith(".")]
            if not include_dumps:
                dirs[:] = [x for x in dirs if not x.startswith("_") and x != "target"]
            for fn in files:
                if not include_dumps and fn.startswith("_"):
                    continue
                if os.path.splitext(fn)[1].lower() in skip_ext:
                    continue
                ap = os.path.join(root, fn)
                add(z, ap, os.path.relpath(ap, ROOT).replace("\\", "/"))
                n += 1
    return n


def pack_ue5(z):
    n = 0
    ue = os.path.join(ROOT, "ue5")
    for root, dirs, files in os.walk(ue):
        rel = os.path.relpath(root, ue).replace("\\", "/")
        parts = [] if rel == "." else rel.split("/")
        if parts and parts[0] == "Binaries":
            for fn in files:
                if "Spiracle" in fn and (fn.endswith(".dll") or fn.endswith(".modules") or fn.endswith(".target")):
                    ap = os.path.join(root, fn)
                    add(z, ap, os.path.relpath(ap, ROOT).replace("\\", "/"))
                    n += 1
            dirs[:] = [d for d in dirs if d == "Win64"]
            continue
        if any(p in SKIP_DIRS for p in parts):
            dirs.clear()
            continue
        for fn in files:
            if fn == "BUILD_RECEIPT_L3.txt":
                continue
            if os.path.splitext(fn)[1].lower() in SKIP_EXT:
                continue
            if fn.endswith((".sln", ".slnx")):
                continue
            ap = os.path.join(root, fn)
            add(z, ap, os.path.relpath(ap, ROOT).replace("\\", "/"))
            n += 1
    receipt = os.path.join(ue, "BUILD_RECEIPT_L3.txt")
    if os.path.isfile(receipt):
        add(z, receipt, "ue5/BUILD_RECEIPT_L3.txt")
        n += 1
    return n


def pack_full_into(z, include_dumps=False):
    n = pack(LIVE, z, "live/")
    n += pack_langs(z, include_dumps=include_dumps)
    for f in NOTES:
        p = os.path.join(ROOT, f)
        if os.path.isfile(p):
            add(z, p, f)
            n += 1
    n += pack_ue5(z)
    for extra in ("docs", "_playbooks"):
        base = os.path.join(ROOT, extra)
        if os.path.isdir(base):
            n += pack(base, z, extra + "/")
    cargo_target = os.path.join(ROOT, "target")
    if include_dumps and os.path.isdir(cargo_target):
        n += pack(cargo_target, z, "target/", skip_ext=ARCHIVE_SKIP_EXT,
                  skip_dirs=SKIP_DIRS - {"target"}, skip_underscore=False)
    return n


def pack_archive_into(z):
    n = pack_full_into(z, include_dumps=True)
    arch = os.path.join(ROOT, "polyasset_archive")
    if os.path.isdir(arch):
        n += pack(arch, z, "polyasset_archive/", skip_ext=ARCHIVE_SKIP_EXT,
                  skip_dirs=SKIP_DIRS, skip_underscore=False)
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--archive-only", action="store_true",
                    help="emit ARCHIVE_FULL only (leave itch and FULL alone)")
    args = ap.parse_args()

    if not args.archive_only:
        # The manifest must describe the tree as it is about to ship, so it is
        # regenerated here rather than trusted to be current.
        man = os.path.join(ROOT, "tools", "gen_house_manifest.py")
        subprocess.check_call([sys.executable, man], cwd=ROOT)
        lc = os.path.join(ROOT, "tools", "linecount.py")
        subprocess.check_call([sys.executable, lc], cwd=ROOT)

    itch = os.path.join(ROOT, f"spiracle-v{VER}-itch.zip")
    full = os.path.join(ROOT, f"spiracle-v{VER}_FULL.zip")
    archive = os.path.join(ROOT, f"spiracle-v{VER}_ARCHIVE_FULL.zip")

    if not args.archive_only:
        if os.path.exists(itch):
            print("REFUSING to overwrite", itch)
            sys.exit(1)
        with zipfile.ZipFile(itch, "w") as z:
            n = pack(LIVE, z)
            print("ITCH", n, "files")
            if n > 1000:
                print("WARNING: itch HTML zip over 1000 files:", n)
        if os.path.exists(full):
            print("REFUSING to overwrite", full)
            sys.exit(1)
        with zipfile.ZipFile(full, "w") as z:
            n = pack_full_into(z, include_dumps=False)
        print("FULL", n)

    if os.path.exists(archive):
        print("REFUSING to overwrite", archive)
        sys.exit(1)
    with zipfile.ZipFile(archive, "w") as z:
        n = pack_archive_into(z)
    print("ARCHIVE_FULL", n, "files  (not Kind=HTML, no 1000-file cap)")
    print("  contains FULL + polyasset_archive overflow + compiler dumps")
    return 0


if __name__ == "__main__":
    sys.exit(main())
