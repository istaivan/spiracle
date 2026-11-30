import json
from pathlib import Path
p = Path(__file__).resolve().parents[1] / "steam" / "soundtrack" / "album.json"
d = json.loads(p.read_text(encoding="utf-8"))
have = {t["src"] for t in d["tracks"]}
extra = [
    {"n": 0, "id": "bgm07", "title": "The Hero's Fall", "serial": 384, "src": "bgm07.mp3"},
    {"n": 0, "id": "bgm12", "title": "Oh That's Really Not Good", "serial": 512, "src": "bgm12.mp3"},
    {"n": 0, "id": "bgm17", "title": "See, But I'm Harmless! (Very Slight Alpha)", "serial": 228, "src": "bgm17.mp3"},
]
for t in extra:
    if t["src"] not in have:
        d["tracks"].append(t)
def key(t):
    s = t["src"]
    if s.startswith("title"):
        return (0, s)
    if s.startswith("bgm"):
        return (1, s)
    return (2, s)
d["tracks"].sort(key=key)
for i, t in enumerate(d["tracks"], 1):
    t["n"] = i
p.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")
print(len(d["tracks"]), [t["src"] for t in d["tracks"]])
