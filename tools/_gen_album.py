import json, re
from pathlib import Path

def write_spiracle():
    p = Path(__file__).resolve().parents[1] / "live" / "MusicManager.js"
    text = p.read_text(encoding="utf-8")
    blocks = re.findall(
        r"name:\s*'([^']*)'.*?file:\s*'music/([^']+)'.*?release:\s*'([^']+)'",
        text, re.S)
    tracks = []
    for i, (name, src, rel) in enumerate(blocks, 1):
        ser = int(re.sub(r"[^0-9]", "", rel) or "0")
        tracks.append({"n": i, "id": src.replace(".mp3", ""), "title": name, "serial": ser, "src": src})
    album = {
        "album": "Spiracle (Original Soundtrack)",
        "artist": "Douglas P. Stoothoff",
        "year": 2026,
        "genre": "Soundtrack",
        "copyright": "© 2026 Douglas P. Stoothoff",
        "parent_game": "Spiracle",
        "note": "Valve soundtrack app. Copy never re-encode.",
        "tracks": tracks,
    }
    dest = Path(__file__).resolve().parents[1] / "steam" / "soundtrack" / "album.json"
    dest.write_text(json.dumps(album, ensure_ascii=False, indent=2), encoding="utf-8")
    print("spiracle", len(tracks), dest)

def write_vibe():
    root = Path(r"D:\DPS Phaser PRojects\The Vibe Shift - Latent Space Feb 2026")
    text = (root / "live" / "VibeMusicManager.js").read_text(encoding="utf-8")
    blocks = re.findall(r'name:\s+"([^"]+)".*?file:\s+\'assets/music/([^\']+)\'', text, re.S)
    tracks = []
    for i, (name, src) in enumerate(blocks, 1):
        tracks.append({"n": i, "id": src.replace(".mp3", ""), "title": name, "serial": i, "src": src})
    album = {
        "album": "The Vibe Shift (Original Soundtrack)",
        "artist": "Douglas P. Stoothoff",
        "year": 2026,
        "genre": "Soundtrack",
        "copyright": "© 2026 Douglas P. Stoothoff",
        "parent_game": "The Vibe Shift",
        "note": "Valve soundtrack app. Copy never re-encode.",
        "tracks": tracks,
    }
    dest = root / "steam" / "soundtrack" / "album.json"
    dest.write_text(json.dumps(album, ensure_ascii=False, indent=2), encoding="utf-8")
    print("vibe", len(tracks), dest)

if __name__ == "__main__":
    write_spiracle()
    write_vibe()
