# -*- coding: utf-8 -*-
"""Spiracle: The Tracheal Exodus v3.50 — belt dual-path + SPIRACLE MASTERY."""
from pathlib import Path
import shutil, subprocess, re, json

ROOT = Path(r"D:\DPS Phaser Projects\Spiracle The Tracheal Exodus 2026-03-21")
LIVE = ROOT / "live"
assert (LIVE / "main.js").is_file()
VER = "3.50"

main = LIVE / "main.js"
mt = main.read_text(encoding="utf-8", errors="replace")

if "SPIRACLE_VERSION" not in mt:
    mt = "/* SPIRACLE: THE TRACHEAL EXODUS v%s belt */\nconst SPIRACLE_VERSION = '%s';\n" % (VER, VER) + mt
else:
    mt = re.sub(r"SPIRACLE_VERSION\s*=\s*'[^']+'", "SPIRACLE_VERSION = '%s'" % VER, mt, count=1)

# inject mastery into showGameOver
if "SPIRACLE MASTERY" not in mt:
    old = """    showGameOver(isWin = false) {
        this.isWinner = isWin;
        const gameOverEl = document.getElementById('game-over');
        const titleEl = gameOverEl.querySelector('h1');
        const descEl = gameOverEl.querySelector('p');

        if (isWin) {
            titleEl.innerText = "CHITIN ASCENDANCE";
            titleEl.style.color = "#ffff00";
            descEl.innerText = "The Hive has been pacified... for now.";
        } else {
            titleEl.innerText = "EXTINCTION EVENT";
            titleEl.style.color = "#ff4444";
            descEl.innerText = "Humanity has failed to adapt.";
        }"""
    new = """    showGameOver(isWin = false) {
        this.isWinner = isWin;
        const gameOverEl = document.getElementById('game-over');
        const titleEl = gameOverEl.querySelector('h1');
        const descEl = gameOverEl.querySelector('p');

        // v3.50 SPIRACLE MASTERY
        let masteryStr = '\\u2605';
        try {
            const K = (typeof window !== 'undefined' && window.SPIRACLE_KERNEL) ? window.SPIRACLE_KERNEL : null;
            const ch = (this.chitin || (this.battle && this.battle.chitinSamples) || 0) | 0;
            const st = (this.stage || 1) | 0;
            const wv = (this.wave || 1) | 0;
            const stars = K ? K.mastery_stars(ch, st, wv, isWin ? 1 : 0)
                : (isWin ? 3 : (ch >= 5000 || st >= 3 ? 2 : 1));
            masteryStr = stars >= 3 ? '\\u2605\\u2605\\u2605' : (stars === 2 ? '\\u2605\\u2605' : '\\u2605');
            this._spiracleMastery = stars;
        } catch (e) {}

        if (isWin) {
            titleEl.innerText = "CHITIN ASCENDANCE";
            titleEl.style.color = "#ffff00";
            descEl.innerText = "The Hive has been pacified... for now.  SPIRACLE MASTERY " + masteryStr;
        } else {
            titleEl.innerText = "EXTINCTION EVENT";
            titleEl.style.color = "#ff4444";
            descEl.innerText = "Humanity has failed to adapt.  SPIRACLE MASTERY " + masteryStr;
        }"""
    if old in mt:
        mt = mt.replace(old, new, 1)
        print("showGameOver mastery")
    else:
        print("showGameOver SKIP")

main.write_text(mt, encoding="utf-8")

# config version stamp
cfg = LIVE / "config.js"
if cfg.exists():
    ct = cfg.read_text(encoding="utf-8", errors="replace")
    if "VERSION" not in ct[:400]:
        ct = ct.replace(
            "export const CONFIG = {",
            "export const CONFIG = {\n    VERSION: '%s'," % VER,
            1,
        )
    else:
        ct = re.sub(r"VERSION:\s*'[\d.]+'", "VERSION: '%s'" % VER, ct, count=1)
    cfg.write_text(ct, encoding="utf-8")
    print("config")

(ROOT / "tools" / "wasm").mkdir(parents=True, exist_ok=True)
(ROOT / "tools" / "wasm" / "spiracle_kernel.c").write_text(
    """/* spiracle_kernel.c — Spiracle dual-path v3.50 */
unsigned int spiracle_start_chitin(void) { return 0u; }
unsigned int spiracle_start_stage(void) { return 1u; }
/* chitin harvested, stage, wave, win flag */
unsigned int spiracle_mastery_stars(unsigned int chitin, unsigned int stage,
                                    unsigned int wave, unsigned int win) {
    if (win) {
        if (chitin >= 10000u || stage >= 4u) return 3u;
        return 3u;
    }
    if (chitin >= 8000u || (stage >= 3u && chitin >= 3000u)) return 3u;
    if (chitin >= 2000u || stage >= 2u || wave >= 5u) return 2u;
    return 1u;
}
unsigned int spiracle_hmbt_chitin_reward(unsigned int is_elite, unsigned int is_boss) {
    if (is_boss) return 2500u;
    if (is_elite) return 50u;
    return 10u;
}
""",
    encoding="utf-8",
)
(LIVE / "spiracle-kernel.js").write_text(
    """// spiracle-kernel.js — twin of tools/wasm/spiracle_kernel.c (v3.50)
window.SPIRACLE_KERNEL = {
  VERSION: '3.50',
  start_chitin() { return 0; },
  start_stage() { return 1; },
  mastery_stars(chitin, stage, wave, win) {
    const c = chitin >>> 0, st = stage >>> 0, w = wave >>> 0, v = win >>> 0;
    if (v) {
      if (c >= 10000 || st >= 4) return 3;
      return 3;
    }
    if (c >= 8000 || (st >= 3 && c >= 3000)) return 3;
    if (c >= 2000 || st >= 2 || w >= 5) return 2;
    return 1;
  },
  hmbt_chitin_reward(is_elite, is_boss) {
    if (is_boss) return 2500;
    if (is_elite) return 50;
    return 10;
  },
};
""",
    encoding="utf-8",
)

idx = LIVE / "index.html"
it = idx.read_text(encoding="utf-8", errors="replace")
if "spiracle-kernel.js" not in it:
    # classic script before module main
    if 'type="module" src="main.js"' in it:
        it = it.replace(
            '<script type="module" src="main.js"></script>',
            '<script src="spiracle-kernel.js"></script>\n    <script type="module" src="main.js"></script>',
        )
    elif "main.js" in it:
        it = it.replace(
            'src="main.js"',
            'src="spiracle-kernel.js"></script>\n    <script type="module" src="main.js"',
            1,
        )
it = re.sub(
    r"<title>.*?</title>",
    "<title>SPIRACLE: THE TRACHEAL EXODUS v%s</title>" % VER,
    it,
    count=1,
)
idx.write_text(it, encoding="utf-8")
print("index")

meta = LIVE / "export-metadata.json"
if meta.exists():
    try:
        m = json.loads(meta.read_text(encoding="utf-8"))
        m["version"] = VER
        m["description"] = "v3.50 belt — SPIRACLE MASTERY dual-path kernel + UE L3"
        meta.write_text(json.dumps(m, indent=2), encoding="utf-8")
    except Exception as e:
        print("meta", e)

# UE
ue = ROOT / "ue5"
gen = ROOT / "tools" / "ue5" / "new_ue_project.py"
if not (ue / "Spiracle.uproject").exists():
    subprocess.check_call(
        ["python", str(gen), "--name", "Spiracle", "--engine", "5.8", "--out", str(ue), "--modeling"]
    )
    nested = ue / "Spiracle"
    if (nested / "Spiracle.uproject").exists():
        for item in nested.iterdir():
            dest = ue / item.name
            if item.is_dir():
                shutil.copytree(item, dest, dirs_exist_ok=True)
            else:
                shutil.copy2(item, dest)
        shutil.rmtree(nested)

priv = ue / "Source" / "Spiracle" / "Private"
pub = ue / "Source" / "Spiracle" / "Public"
priv.mkdir(parents=True, exist_ok=True)
pub.mkdir(parents=True, exist_ok=True)
shutil.copy2(ROOT / "tools" / "wasm" / "spiracle_kernel.c", priv / "spiracle_kernel.c")
(pub / "SpiracleKernel.h").write_text(
    '#pragma once\nextern "C" {\n'
    "unsigned int spiracle_start_chitin(void);\n"
    "unsigned int spiracle_start_stage(void);\n"
    "unsigned int spiracle_mastery_stars(unsigned int, unsigned int, unsigned int, unsigned int);\n"
    "unsigned int spiracle_hmbt_chitin_reward(unsigned int, unsigned int);\n}\n",
    encoding="utf-8",
)
(pub / "SpiracleRaidSubsystem.h").write_text(
    "#pragma once\n#include \"CoreMinimal.h\"\n#include \"Subsystems/GameInstanceSubsystem.h\"\n"
    "#include \"SpiracleRaidSubsystem.generated.h\"\nUCLASS()\n"
    "class SPIRACLE_API USpiracleRaidSubsystem : public UGameInstanceSubsystem {\n"
    "GENERATED_BODY()\npublic:\n"
    "UFUNCTION(BlueprintCallable, Category=\"Spiracle\") int32 StartChitin() const;\n"
    "UFUNCTION(BlueprintCallable, Category=\"Spiracle\") int32 MasteryStars(int32 Chitin, int32 Stage, int32 Wave, int32 Win) const;\n"
    "UFUNCTION(BlueprintCallable, Category=\"Spiracle\") int32 HmbtChitinReward(int32 IsElite, int32 IsBoss) const;\n};\n",
    encoding="utf-8",
)
(priv / "SpiracleRaidSubsystem.cpp").write_text(
    '#include "SpiracleRaidSubsystem.h"\n#include "SpiracleKernel.h"\n'
    "int32 USpiracleRaidSubsystem::StartChitin() const { return (int32)spiracle_start_chitin(); }\n"
    "int32 USpiracleRaidSubsystem::MasteryStars(int32 Chitin, int32 Stage, int32 Wave, int32 Win) const {\n"
    "return (int32)spiracle_mastery_stars((unsigned)FMath::Max(0,Chitin),(unsigned)FMath::Max(0,Stage),"
    "(unsigned)FMath::Max(0,Wave),(unsigned)FMath::Max(0,Win)); }\n"
    "int32 USpiracleRaidSubsystem::HmbtChitinReward(int32 IsElite, int32 IsBoss) const {\n"
    "return (int32)spiracle_hmbt_chitin_reward((unsigned)FMath::Max(0,IsElite),(unsigned)FMath::Max(0,IsBoss)); }\n",
    encoding="utf-8",
)
build = ue / "Source" / "Spiracle" / "Spiracle.Build.cs"
if build.exists():
    bt = build.read_text(encoding="utf-8")
    if "CStandard" not in bt:
        bt = bt.replace(
            "PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;",
            "PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;\n\t\tCStandard = CStandardVersion.C99;\n\t\tCppStandard = CppStandardVersion.Cpp20;",
        )
        build.write_text(bt, encoding="utf-8")

(ROOT / "BATCH_NOTE_v3.50.md").write_text(
    """# Spiracle: The Tracheal Exodus — v3.50 belt (2026-07-22)
**Prior:** 3.40 → **3.50**
- **SPIRACLE MASTERY ★★★** on EXTINCTION EVENT / CHITIN ASCENDANCE
- `spiracle_kernel` dual-path (chitin rewards + mastery)
- UE L3 `Spiracle` + `USpiracleRaidSubsystem`
- live/ from v3.40 minor feature fixes
""",
    encoding="utf-8",
)

(ROOT / "tools" / "package_spiracle_zips.py").write_text(
    r'''#!/usr/bin/env python3
import os, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE = os.path.join(ROOT, "live")
SKIP_EXT = {".zip", ".pdb", ".exp", ".7z", ".pyc", ".mp4"}
SKIP_DIRS = {".git", "node_modules", "Intermediate", ".vs", "Saved", "DerivedDataCache", "__pycache__", "Binaries",
             "Claude Fork Versions", "Rosebud versions"}
def add(zf, ap, arc):
    zi = zipfile.ZipInfo(arc.replace("\\", "/")); zi.compress_type = zipfile.ZIP_DEFLATED; zi.external_attr = 0o644 << 16
    with open(ap, "rb") as f: zf.writestr(zi, f.read())
def pack(base, z, prefix=""):
    n = 0
    for root, dirs, files in os.walk(base):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not d.startswith(".") and not d.startswith("_")]
        for fn in files:
            if os.path.splitext(fn)[1].lower() in SKIP_EXT: continue
            ap = os.path.join(root, fn)
            add(z, ap, (prefix + os.path.relpath(ap, base)).replace("\\", "/")); n += 1
    return n
if __name__ == "__main__":
    itch = os.path.join(ROOT, "spiracle-v3_50-itch.zip")
    with zipfile.ZipFile(itch, "w") as z: print("ITCH", pack(LIVE, z))
    full = os.path.join(ROOT, "spiracle-v3_50_FULL.zip")
    n = 0
    with zipfile.ZipFile(full, "w") as z:
        n += pack(LIVE, z, "live/")
        for d in ("tools",):
            base = os.path.join(ROOT, d)
            if not os.path.isdir(base): continue
            for root, dirs, files in os.walk(base):
                dirs[:] = [x for x in dirs if x not in SKIP_DIRS and not x.startswith("_")]
                for fn in files:
                    if fn.startswith("_") or os.path.splitext(fn)[1].lower() in SKIP_EXT: continue
                    ap = os.path.join(root, fn); add(z, ap, os.path.relpath(ap, ROOT).replace("\\", "/")); n += 1
        for f in ("BATCH_NOTE_v3.50.md",):
            p = os.path.join(ROOT, f)
            if os.path.isfile(p): add(z, p, f); n += 1
        ue = os.path.join(ROOT, "ue5")
        for root, dirs, files in os.walk(ue):
            rel = os.path.relpath(root, ue).replace("\\", "/")
            parts = [] if rel == "." else rel.split("/")
            if parts and parts[0] == "Binaries":
                for fn in files:
                    if "Spiracle" in fn and (fn.endswith(".dll") or fn.endswith(".modules") or fn.endswith(".target")):
                        ap = os.path.join(root, fn); add(z, ap, os.path.relpath(ap, ROOT).replace("\\", "/")); n += 1
                dirs[:] = [d for d in dirs if d == "Win64"]
                continue
            if any(p in SKIP_DIRS for p in parts): dirs.clear(); continue
            for fn in files:
                if os.path.splitext(fn)[1].lower() in SKIP_EXT: continue
                if fn.endswith((".sln", ".slnx")): continue
                ap = os.path.join(root, fn); add(z, ap, os.path.relpath(ap, ROOT).replace("\\", "/")); n += 1
        receipt = os.path.join(ue, "BUILD_RECEIPT_L3.txt")
        if os.path.isfile(receipt):
            add(z, receipt, "ue5/BUILD_RECEIPT_L3.txt"); n += 1
    print("FULL", n)
''',
    encoding="utf-8",
)
print("DONE Spiracle v3.50")
