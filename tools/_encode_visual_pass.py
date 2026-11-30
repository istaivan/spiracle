#!/usr/bin/env python3
from pathlib import Path
from polyasset.formats.io import load_image, save_image
from polyasset.formats import doi, tld, qoi
from polyasset.graft import graft
from polyasset.why import judge, keep_house

ROOT = Path(r"D:\DPS Phaser Projects\Spiracle The Tracheal Exodus 2026-03-21")
ASSETS = ROOT / "live" / "assets"
DEST = ROOT / "live" / "polyasset" / "stills"
DEST.mkdir(parents=True, exist_ok=True)

WANT = [
    "texture_chitin_armor-webp.webp", "texture_alien_flesh-webp.webp",
    "texture_corroded_waste-webp.webp", "texture_mech_hull-webp.webp",
    "terrain_rock_v3.webp", "ground_texture-png.webp",
    "giant_wasp-png.webp", "mantis_stalker-png.webp", "beetle_tank-png.webp",
    "dragonfly_interceptor-png.webp", "scorpion_stalker.webp",
    "hive_swarmer_mite.webp", "stealth_phasm_mantis.webp", "parasite_drone-png.webp",
    "web_weaver_spider.webp", "mortar_shell_bug.webp", "hive_orifice_v3.webp",
    "hive_spire_v3.webp", "hive_egg_cluster_v3.webp",
    "hmbt_amber_locust.webp", "hmbt_salt_tick.webp", "hmbt_glass_moth.webp",
    "hmbt_hemolymph_leech.webp", "hmbt_reef_isopod.webp", "hmbt_volcanic_termite.webp",
    "hmbt_pupal_bomb.webp", "hmbt_tracheal_eel.webp", "hmbt_compound_tank.webp",
    "hmbt_spiracle_worm.webp",
    "bg_amber_field.webp", "bg_salt_flats.webp", "bg_fungal_cathedral.webp",
    "bg_tracheal_tunnel.webp", "bg_glass_desert.webp", "bg_ash_yard.webp",
    "bg_hemolymph_sea.webp", "bg_neon_ruins.webp",
    "city_ruins_bg-png.webp", "hive_nest_bg-png.webp", "mountain_peak_bg-png.webp",
    "subterranean_cavern_bg-webp.webp", "military_outpost_bg-webp.webp",
]

def main():
    n = 0
    for name in WANT:
        src = ASSETS / name
        if not src.is_file():
            print("missing", name)
            continue
        stem = src.stem[:40]
        try:
            img = load_image(src)
        except Exception as e:
            print("fail load", name, e)
            continue
        house = DEST / f"{stem}.doi"
        sheet = DEST / f"{stem}.tld"
        twin = DEST / f"{stem}.png"
        q = DEST / f"{stem}.qoi"
        save_image(img, twin)
        doi.encode_file(img, house)
        qoi.encode_file(img, q)
        did_tld = False
        if img.width * img.height <= 400000:
            tld.encode_file(img, sheet)
            did_tld = True
        pairs = [(house, "doi"), (q, "qoi")]
        if did_tld:
            pairs.append((sheet, "tld"))
        for p, k in pairs:
            v = judge(p, twin, k)
            if not keep_house(v, "both"):
                p.unlink(missing_ok=True)
            else:
                print(f"  {k:3} {stem} {v.get('motive','')} {p.stat().st_size}")
        n += 1
    print("encoded", n)
    graft(ROOT)
    print("grafted")

if __name__ == "__main__":
    main()
