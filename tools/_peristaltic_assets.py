#!/usr/bin/env python3
"""v5.33 polyasset peristaltic sitting: HUD SLD, DOA tick, accents, ornaments."""
from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "live" / "polyasset" / "invented"
STILLS = ROOT / "live" / "polyasset" / "stills"
TOOL = Path(r"D:\DPS Polyasset UE5 Tool")
sys.path.insert(0, str(TOOL))
os.environ.setdefault("PYTHONUTF8", "1")

from polyasset.formats.pixels import Image  # noqa: E402
from polyasset.formats import sld as sldmod  # noqa: E402
from polyasset.formats.io import save_image, load_sound  # noqa: E402
from polyasset.formats import doi as doimod  # noqa: E402
from polyasset.formats import doa as doamod  # noqa: E402


def icon(kind: str, w: int = 32, h: int = 32) -> Image:
    pal = {
        "ox": ((0, 20, 30, 255), (0, 220, 200, 255), (200, 255, 255, 255)),
        "chitin": ((20, 10, 0, 255), (180, 90, 20, 255), (255, 200, 80, 255)),
        "scan": ((0, 10, 20, 255), (0, 180, 255, 255), (255, 255, 0, 255)),
        "cordon": ((20, 0, 0, 255), (255, 60, 40, 255), (255, 220, 0, 255)),
        "egg": ((10, 0, 20, 255), (180, 0, 220, 255), (255, 180, 255, 255)),
        "radio": ((0, 20, 0, 255), (40, 255, 80, 255), (255, 255, 255, 255)),
    }[kind]
    bg, fg, hi = pal
    buf = bytearray(w * h * 4)
    cx, cy = w // 2, h // 2
    for y in range(h):
        for x in range(w):
            o = (y * w + x) * 4
            dx, dy = x - cx, y - cy
            r2 = dx * dx + dy * dy
            if r2 > (cx - 1) ** 2:
                buf[o : o + 4] = bytes((0, 0, 0, 0))
                continue
            col = bg
            if kind == "ox" and abs(dx) < 3 and -8 < dy < 8:
                col = fg
            elif kind == "ox" and -6 < dx < 6 and abs(dy) < 3:
                col = hi
            elif kind == "chitin" and (abs(dx) + abs(dy) < 10):
                col = fg if (x + y) % 4 else hi
            elif kind == "scan" and (abs(r2 - 64) < 12 or (dy == 0 and dx > 0)):
                col = fg if abs(r2 - 64) < 12 else hi
            elif kind == "cordon" and (abs(dx) > 6 or abs(dy) > 6) and r2 < 90:
                col = fg
            elif kind == "egg" and r2 < 40:
                col = hi if r2 < 8 else fg
            elif kind == "radio" and (abs(dx) < 2 or (dy > 4 and abs(dx) < dy)):
                col = fg
            else:
                col = bg
            buf[o : o + 4] = bytes(col)
    return Image(w, h, bytes(buf))


def write_hud():
    names = ["ox", "chitin", "scan", "cordon", "egg", "radio"]
    sprites = []
    for n in names:
        img = icon(n)
        png = OUT / f"hud-{n}.png"
        save_image(img, png)
        doi = doimod.encode(img)
        (OUT / f"hud-{n}.doi").write_bytes(doi)
        sprites.append((f"hud-{n}", img))
    blob = sldmod.encode(sprites)
    (OUT / "hud_chrome.sld").write_bytes(blob)
    # atlas twin: stitch horizontally
    atlas = Image(32 * len(names), 32, bytes(32 * len(names) * 32 * 4))
    buf = bytearray(atlas.rgba)
    for i, (_name, img) in enumerate(sprites):
        for y in range(32):
            src = img.rgba[y * 32 * 4 : (y + 1) * 32 * 4]
            o = (y * atlas.width + i * 32) * 4
            buf[o : o + 32 * 4] = src
    atlas.rgba = bytes(buf)
    save_image(atlas, OUT / "hud_chrome.png")
    print("HUD SLD", (OUT / "hud_chrome.sld").stat().st_size, "bytes")


def write_doa():
    wav = OUT / "pickup_tick.wav"
    if not wav.exists():
        print("no pickup_tick.wav")
        return
    snd = load_sound(wav)
    (OUT / "pickup_tick.doa").write_bytes(doamod.encode(snd))
    print("DOA", (OUT / "pickup_tick.doa").stat().st_size, "bytes")


def encode_doi(png: Path, dest: Path | None = None):
    from PIL import Image as PImage
    im = PImage.open(png).convert("RGBA")
    w, h = im.size
    img = Image(w, h, im.tobytes())
    dest = dest or png.with_suffix(".doi")
    dest.write_bytes(doimod.encode(img))
    print("DOI", dest.name, dest.stat().st_size)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    write_hud()
    write_doa()
    print("ok")
