#!/usr/bin/env python3
"""Author the HMBT taxon plate as a real Quake sprite.

Why this exists: `hmbt_spr.spr` was a format-conformance stub — a valid IDSP
header wrapped around 1024 bytes of a single palette index. It proved the
layout and nothing else, so the play loop had no reason to open it.

This writes a genuine 32x32 indexed HMBT silhouette in Quake's published SPR
layout, plus the palette as a separate 768-byte lump — which is exactly how id
shipped it (`gfx/palette.lmp` is not inside the .spr). That separation is the
reason the format can carry a Spiracle cyan ramp instead of Quake's browns.

  IDSP header (36 bytes)
    magic "IDSP" | version i32=1 | type i32 | boundingradius f32
    maxwidth i32 | maxheight i32 | numframes i32 | beamlength f32 | synctype i32
  single frame
    group i32=0 | origin[2] i32 | width i32 | height i32 | w*h index bytes

  python tools/author_hmbt_spr.py
"""
import os
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "live", "polyasset", "invented")
W = H = 32

# Spiracle ramp. 0 is the key colour (transparent, as index 255 is in Quake).
#   1-31   chitin body ramp, warm brown into amber
#   32-63  cyan military chrome for the scan rule
#   64-95  hemolymph violet for the wing membrane
PALETTE = [(0, 0, 0)] * 256
for i in range(32):
    t = i / 31.0
    PALETTE[1 + i] = (int(40 + 160 * t), int(28 + 132 * t), int(18 + 42 * t))
for i in range(32):
    t = i / 31.0
    PALETTE[33 + i] = (0, int(90 + 165 * t), int(80 + 124 * t))
for i in range(32):
    t = i / 31.0
    PALETTE[65 + i] = (int(60 + 110 * t), int(24 + 40 * t), int(90 + 120 * t))


def silhouette():
    """A wasp-shaped HMBT: thorax, abdomen, two wing membranes, mandibles."""
    px = bytearray(W * H)  # 0 = key colour

    def put(x, y, idx):
        if 0 <= x < W and 0 <= y < H:
            px[y * W + x] = idx

    def ellipse(cx, cy, rx, ry, lo, hi):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx = (x - cx) / float(rx)
                dy = (y - cy) / float(ry)
                d = dx * dx + dy * dy
                if d <= 1.0:
                    put(x, y, lo + int((hi - lo) * (1.0 - d)))

    # wing membranes first, so the body overdraws them
    ellipse(10.0, 12.0, 7.0, 3.4, 65, 92)
    ellipse(22.0, 12.0, 7.0, 3.4, 65, 92)
    # abdomen, thorax, head down the vertical axis
    ellipse(16.0, 23.0, 5.2, 7.4, 2, 30)
    ellipse(16.0, 14.0, 4.4, 4.4, 6, 31)
    ellipse(16.0, 8.0, 3.2, 3.0, 10, 31)
    # compound eyes and mandibles in chrome — the parts the V-scan reads
    ellipse(13.6, 7.4, 1.5, 1.5, 40, 63)
    ellipse(18.4, 7.4, 1.5, 1.5, 40, 63)
    for i in range(4):
        put(14 - i // 2, 4 + i, 33 + i * 7)
        put(18 + i // 2, 4 + i, 33 + i * 7)
    # abdominal banding — the chitin segments the harvest counts
    for band in (19, 22, 25, 28):
        for x in range(11, 22):
            if px[band * W + x]:
                px[band * W + x] = 3
    # the sting
    put(16, 31, 26)
    put(16, 30, 24)
    return bytes(px)


def write_spr(path, px):
    hdr = struct.pack(
        "<4siifiiifi",
        b"IDSP",   # magic
        1,         # version
        0,         # type: VP_PARALLEL_UPRIGHT
        22.63,     # boundingradius
        W, H,      # maxwidth / maxheight
        1,         # numframes
        0.0,       # beamlength
        0,         # synctype
    )
    frame = struct.pack("<iiiii", 0, -(W // 2), -(H // 2), W, H)
    with open(path, "wb") as fh:
        fh.write(hdr)
        fh.write(frame)
        fh.write(px)


def write_pal(path):
    with open(path, "wb") as fh:
        for r, g, b in PALETTE:
            fh.write(bytes((r & 255, g & 255, b & 255)))


def write_png_twin(path, px):
    """PNG twin so the plate still draws if the SPR decoder never runs."""
    import zlib

    raw = bytearray()
    for y in range(H):
        raw.append(0)
        for x in range(W):
            idx = px[y * W + x]
            r, g, b = PALETTE[idx]
            raw += bytes((r, g, b, 0 if idx == 0 else 255))

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    ihdr = struct.pack(">IIBBBBB", W, H, 8, 6, 0, 0, 0)
    with open(path, "wb") as fh:
        fh.write(b"\x89PNG\r\n\x1a\n")
        fh.write(chunk(b"IHDR", ihdr))
        fh.write(chunk(b"IDAT", zlib.compress(bytes(raw), 9)))
        fh.write(chunk(b"IEND", b""))


def main():
    px = silhouette()
    spr = os.path.join(OUT, "hmbt_spr.spr")
    write_spr(spr, px)
    write_pal(os.path.join(OUT, "hmbt_spr.pal"))
    write_png_twin(os.path.join(OUT, "hmbt_spr.png"), px)
    used = len(set(px))
    print(f"wrote {spr} ({os.path.getsize(spr)} bytes, {used} palette entries used)")
    print(f"wrote {os.path.join(OUT, 'hmbt_spr.pal')} (768 bytes, id-style palette lump)")
    print(f"wrote {os.path.join(OUT, 'hmbt_spr.png')} (twin)")


if __name__ == "__main__":
    main()
