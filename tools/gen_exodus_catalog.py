#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Emit live/ExodusCatalog.js + UE5 CSVs for Spiracle v5.00 (8x depth).

The original nine sectors keep their IDs and world coordinates. Everything
else is additive: 63 new theatres, 32 layouts, 64 objectives, ~280 taxa,
~160 pickups, 48 easter eggs, 32 plot stages. Regenerated, not hand-edited.
"""
from __future__ import annotations
import csv, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE = os.path.join(ROOT, "live")
UE = os.path.join(ROOT, "ue5", "datatables")

CELL = 3000
COLS, ROWS = 9, 8
X_MIN = -13500  # col 4 => [-1500, 1500]
Z_MIN = -10500  # row 3 => [-1500, 1500]

# Original 9 keep their IDs at the original 3x3 cells.
LEGACY = {
    (3, 2): ("WEST_SILO", "Western Silo Complex", "MILITARY", "CORRIDOR", 40, 0x1a1200, 0.018, "assets/military_outpost_bg-webp.webp"),
    (4, 2): ("THE_PEAKS", "Northern Peaks", "MOUNTAIN", "RIDGELINE", 150, 0xaaaaaa, 0.02, "assets/mountain_peak_bg-png.webp"),
    (5, 2): ("SE_CREST", "Southeast Crest", "MOUNTAIN", "RIDGELINE", 200, 0x8899aa, 0.022, "assets/mountain_peak_bg-png.webp"),
    (3, 3): ("THE_OUTPOST", "Western Outpost", "MILITARY", "YARD", 80, 0x221100, 0.015, "assets/military_outpost_bg-webp.webp"),
    (4, 3): ("OVERWORLD_CITY", "Ruined City", "CITY", "OPEN_FIELD", 0, 0x000505, 0.01, "assets/city_ruins_bg-png.webp"),
    (5, 3): ("THE_CAVERNS", "Eastern Caverns", "CAVERN", "RAVINE", -150, 0x110022, 0.03, "assets/subterranean_cavern_bg-webp.webp"),
    (3, 4): ("NW_YARD", "Northwest Scrap Yard", "CITY", "YARD", 60, 0x051010, 0.014, "assets/city_ruins_bg-png.webp"),
    (4, 4): ("SOUTH_MARSH", "Southern Biolume Marsh", "HIVE", "MARSH", -40, 0x002211, 0.025, "assets/hive_nest_bg-png.webp"),
    (5, 4): ("HIVE_NEST", "Deep Hive Nest", "HIVE", "CHAMBER", -300, 0x220000, 0.05, "assets/hive_nest_bg-png.webp"),
}

# 9x8 name grid. Legacy cells overwritten by LEGACY.
GRID_NAMES = [
    # row 0 north (peaks / ice / spiracle summit)
    ["FROST_MANDIBLE", "HAIL_COL", "ICE_RIDGE", "SPIRACLE_SUMMIT", "SKY_QUEEN_ROOST", "HAILSTONE_NEST", "OBSIDIAN_CREST", "FROST_ELYTRA", "NORTH_VENT"],
    # row 1
    ["TAR_WALLOW", "BASALT_STEPS", "WIND_SHEAR", "THERMAL_COL", "GLACIER_SPIRACLE", "QUARTZ_SPINE", "SE_CREST_NORTH", "CLOUD_MANDIBLE", "ION_RIDGE"],
    # row 2 (legacy silo / peaks / crest)
    ["SULFUR_SILO", "AMMO_BUNKER", "WEST_SILO", "SILO_APPROACH", "THE_PEAKS", "SE_CREST", "GLASS_SWITCHBACK", "ASH_RIDGELINE", "COPPER_COL"],
    # row 3 (legacy outpost / city / caverns)
    ["BRINE_YARD", "MOTOR_POOL", "THE_OUTPOST", "CITY_WEST_WALL", "OVERWORLD_CITY", "THE_CAVERNS", "FUNGAL_GALLERY", "SALT_NAVY", "REEF_CUT"],
    # row 4 (legacy yard / marsh / hive)
    ["SCRAP_DELTA", "PIPE_MAZE", "NW_YARD", "MARSH_APPROACH", "SOUTH_MARSH", "HIVE_NEST", "PUPAL_STACK", "HEMOLYMPH_SEA", "CORAL_CHAMBER"],
    # row 5
    ["ASH_YARD", "CINDER_SWITCH", "NEON_RUINS", "SPORE_DELTA", "TRACHEAL_TUNNEL", "QUEEN_GALLERY", "MYCELIAL_CATHEDRAL", "BRINE_SHELF", "KELP_RAVINE"],
    # row 6
    ["MAGMA_FAULT", "TERMITE_KILN", "CHROME_YARD", "OXYGEN_FARM", "SPIRACLE_ORIFICE", "BROOD_CISTERN", "FUNGAL_BRAIN", "TIDE_MANDIBLE", "REEF_SOVEREIGN_HOLD"],
    # row 7 south
    ["VOLCANIC_PHARAOH", "TAR_PIT_GATE", "BONEYARD", "PUPAL_CATASTROPHE", "LEVIATHAN_LUNG", "VOID_MOTHER_NEST", "LICHEN_MAZE", "SALT_COLOSSUS", "GLASS_SERAPH_SPIRE"],
]

THEMES_FOR = {
    "FROST": ("TUNDRA", "RIDGELINE", 180, 0xaaccff, 0.018, "assets/mountain_peak_bg-png.webp"),
    "HAIL": ("TUNDRA", "SPINE", 160, 0x99bbee, 0.02, "assets/mountain_peak_bg-png.webp"),
    "ICE": ("TUNDRA", "RIDGELINE", 200, 0xcceeff, 0.016, "assets/mountain_peak_bg-png.webp"),
    "SPIRACLE": ("SPIRACLE", "PIPE", -80, 0x004433, 0.03, "assets/subterranean_cavern_bg-webp.webp"),
    "SKY": ("MOUNTAIN", "RIDGELINE", 220, 0x8899aa, 0.02, "assets/mountain_peak_bg-png.webp"),
    "OBSIDIAN": ("VOLCANIC", "FAULT", 90, 0x220011, 0.022, "assets/mountain_peak_bg-png.webp"),
    "NORTH": ("MOUNTAIN", "VENT_FIELD", 140, 0x667788, 0.02, "assets/mountain_peak_bg-png.webp"),
    "TAR": ("ASH", "BOWL", -20, 0x110800, 0.025, "assets/city_ruins_bg-png.webp"),
    "BASALT": ("VOLCANIC", "TERRACE", 70, 0x221100, 0.018, "assets/mountain_peak_bg-png.webp"),
    "WIND": ("MOUNTAIN", "SWITCHBACK", 130, 0x8899aa, 0.02, "assets/mountain_peak_bg-png.webp"),
    "THERMAL": ("VOLCANIC", "CRATER", 110, 0x442200, 0.02, "assets/mountain_peak_bg-png.webp"),
    "GLACIER": ("TUNDRA", "GALLERY", 170, 0xaaddff, 0.018, "assets/mountain_peak_bg-png.webp"),
    "QUARTZ": ("GLASS", "SPINE", 100, 0x88aacc, 0.016, "assets/subterranean_cavern_bg-webp.webp"),
    "CLOUD": ("MOUNTAIN", "ARCHIPELAGO", 190, 0x99aabb, 0.02, "assets/mountain_peak_bg-png.webp"),
    "ION": ("NEON", "RING", 80, 0x220044, 0.02, "assets/city_ruins_bg-png.webp"),
    "SULFUR": ("VOLCANIC", "CORRIDOR", 30, 0x333300, 0.022, "assets/military_outpost_bg-webp.webp"),
    "AMMO": ("MILITARY", "YARD", 50, 0x221100, 0.015, "assets/military_outpost_bg-webp.webp"),
    "SILO": ("MILITARY", "CORRIDOR", 40, 0x1a1200, 0.018, "assets/military_outpost_bg-webp.webp"),
    "GLASS": ("GLASS", "SWITCHBACK", 90, 0x334455, 0.016, "assets/mountain_peak_bg-png.webp"),
    "ASH": ("ASH", "YARD", 20, 0x221100, 0.02, "assets/city_ruins_bg-png.webp"),
    "COPPER": ("NEON", "RIDGELINE", 85, 0x442200, 0.018, "assets/military_outpost_bg-webp.webp"),
    "BRINE": ("SALT", "DELTA", -30, 0x223344, 0.02, "assets/hive_nest_bg-png.webp"),
    "MOTOR": ("MILITARY", "YARD", 55, 0x221100, 0.015, "assets/military_outpost_bg-webp.webp"),
    "CITY": ("CITY", "CORRIDOR", 0, 0x000505, 0.012, "assets/city_ruins_bg-png.webp"),
    "FUNGAL": ("FUNGAL", "HONEYCOMB", -60, 0x113300, 0.03, "assets/hive_nest_bg-png.webp"),
    "SALT": ("SALT", "OPEN_FIELD", 10, 0x445566, 0.014, "assets/military_outpost_bg-webp.webp"),
    "REEF": ("REEF", "ARCHIPELAGO", -40, 0x003344, 0.025, "assets/hive_nest_bg-png.webp"),
    "SCRAP": ("CITY", "DELTA", 15, 0x051010, 0.014, "assets/city_ruins_bg-png.webp"),
    "PIPE": ("TRACHEAL", "PIPE", -90, 0x002222, 0.03, "assets/subterranean_cavern_bg-webp.webp"),
    "MARSH": ("HIVE", "MARSH", -40, 0x002211, 0.025, "assets/hive_nest_bg-png.webp"),
    "PUPAL": ("PUPAL", "STACK", -70, 0x332200, 0.028, "assets/hive_nest_bg-png.webp"),
    "HEMOLYMPH": ("HEMOLYMPH", "BOWL", -100, 0x330011, 0.035, "assets/hive_nest_bg-png.webp"),
    "CORAL": ("REEF", "CHAMBER", -50, 0x003322, 0.028, "assets/hive_nest_bg-png.webp"),
    "CINDER": ("ASH", "SWITCHBACK", 25, 0x331100, 0.02, "assets/city_ruins_bg-png.webp"),
    "NEON": ("NEON", "MAZE", 5, 0x110033, 0.018, "assets/city_ruins_bg-png.webp"),
    "SPORE": ("FUNGAL", "DELTA", -45, 0x113311, 0.028, "assets/hive_nest_bg-png.webp"),
    "TRACHEAL": ("TRACHEAL", "PIPE", -120, 0x001111, 0.04, "assets/subterranean_cavern_bg-webp.webp"),
    "QUEEN": ("HIVE", "GALLERY", -200, 0x330000, 0.045, "assets/hive_nest_bg-png.webp"),
    "MYCELIAL": ("FUNGAL", "HONEYCOMB", -80, 0x114422, 0.032, "assets/hive_nest_bg-png.webp"),
    "KELP": ("REEF", "RAVINE", -55, 0x002233, 0.026, "assets/hive_nest_bg-png.webp"),
    "MAGMA": ("VOLCANIC", "FAULT", 40, 0x441100, 0.022, "assets/mountain_peak_bg-png.webp"),
    "TERMITE": ("VOLCANIC", "CHAMBER", 35, 0x331100, 0.024, "assets/hive_nest_bg-png.webp"),
    "CHROME": ("NEON", "YARD", 10, 0x111122, 0.016, "assets/city_ruins_bg-png.webp"),
    "OXYGEN": ("SPIRACLE", "TERRACE", -20, 0x004455, 0.02, "assets/military_outpost_bg-webp.webp"),
    "BROOD": ("HIVE", "CISTERN", -180, 0x220000, 0.04, "assets/hive_nest_bg-png.webp"),
    "TIDE": ("REEF", "DELTA", -35, 0x003344, 0.024, "assets/hive_nest_bg-png.webp"),
    "VOLCANIC": ("VOLCANIC", "CRATER", 60, 0x440000, 0.025, "assets/mountain_peak_bg-png.webp"),
    "BONEYARD": ("BONEYARD", "OPEN_FIELD", 5, 0x332211, 0.016, "assets/city_ruins_bg-png.webp"),
    "LEVIATHAN": ("TRACHEAL", "FUNNEL", -250, 0x001122, 0.05, "assets/subterranean_cavern_bg-webp.webp"),
    "VOID": ("HIVE", "CHAMBER", -280, 0x110022, 0.05, "assets/hive_nest_bg-png.webp"),
    "LICHEN": ("FUNGAL", "MAZE", -70, 0x223311, 0.03, "assets/hive_nest_bg-png.webp"),
}

DISPLAY = {
    "FROST_MANDIBLE": "Frost Mandible", "HAIL_COL": "Hail Col", "ICE_RIDGE": "Ice Ridge",
    "SPIRACLE_SUMMIT": "Spiracle Summit", "SKY_QUEEN_ROOST": "Sky Queen Roost",
    "HAILSTONE_NEST": "Hailstone Nest", "OBSIDIAN_CREST": "Obsidian Crest",
    "FROST_ELYTRA": "Frost Elytra", "NORTH_VENT": "North Vent",
    "TAR_WALLOW": "Tar Wallow", "BASALT_STEPS": "Basalt Steps", "WIND_SHEAR": "Wind Shear",
    "THERMAL_COL": "Thermal Col", "GLACIER_SPIRACLE": "Glacier Spiracle",
    "QUARTZ_SPINE": "Quartz Spine", "SE_CREST_NORTH": "Crest North Approach",
    "CLOUD_MANDIBLE": "Cloud Mandible", "ION_RIDGE": "Ion Ridge",
    "SULFUR_SILO": "Sulfur Silo", "AMMO_BUNKER": "Ammo Bunker", "SILO_APPROACH": "Silo Approach",
    "GLASS_SWITCHBACK": "Glass Switchback", "ASH_RIDGELINE": "Ash Ridgeline", "COPPER_COL": "Copper Col",
    "BRINE_YARD": "Brine Yard", "MOTOR_POOL": "Motor Pool", "CITY_WEST_WALL": "City West Wall",
    "FUNGAL_GALLERY": "Fungal Gallery", "SALT_NAVY": "Salt Navy", "REEF_CUT": "Reef Cut",
    "SCRAP_DELTA": "Scrap Delta", "PIPE_MAZE": "Pipe Maze", "MARSH_APPROACH": "Marsh Approach",
    "PUPAL_STACK": "Pupal Stack", "HEMOLYMPH_SEA": "Hemolymph Sea", "CORAL_CHAMBER": "Coral Chamber",
    "ASH_YARD": "Ash Yard", "CINDER_SWITCH": "Cinder Switch", "NEON_RUINS": "Neon Ruins",
    "SPORE_DELTA": "Spore Delta", "TRACHEAL_TUNNEL": "Tracheal Tunnel", "QUEEN_GALLERY": "Queen Gallery",
    "MYCELIAL_CATHEDRAL": "Mycelial Cathedral", "BRINE_SHELF": "Brine Shelf", "KELP_RAVINE": "Kelp Ravine",
    "MAGMA_FAULT": "Magma Fault", "TERMITE_KILN": "Termite Kiln", "CHROME_YARD": "Chrome Yard",
    "OXYGEN_FARM": "Oxygen Farm", "SPIRACLE_ORIFICE": "Spiracle Orifice", "BROOD_CISTERN": "Brood Cistern",
    "FUNGAL_BRAIN": "Fungal Brain", "TIDE_MANDIBLE": "Tide Mandible", "REEF_SOVEREIGN_HOLD": "Reef Sovereign Hold",
    "VOLCANIC_PHARAOH": "Volcanic Pharaoh", "TAR_PIT_GATE": "Tar Pit Gate", "BONEYARD": "Boneyard",
    "PUPAL_CATASTROPHE": "Pupal Catastrophe", "LEVIATHAN_LUNG": "Leviathan Lung",
    "VOID_MOTHER_NEST": "Void Mother Nest", "LICHEN_MAZE": "Lichen Maze",
    "SALT_COLOSSUS": "Salt Colossus", "GLASS_SERAPH_SPIRE": "Glass Seraph Spire",
}

LAYOUTS = [
    ("OPEN_FIELD", 0.70, 1.00, 110, 100),
    ("CORRIDOR", 1.20, 1.40, 70, 115),
    ("RING", 1.00, 1.10, 90, 110),
    ("CHAMBER", 1.50, 1.60, 60, 135),
    ("RIDGELINE", 0.80, 0.90, 100, 85),
    ("RAVINE", 1.10, 1.30, 75, 120),
    ("YARD", 1.00, 1.20, 95, 105),
    ("MARSH", 1.15, 1.25, 85, 120),
    ("SPIRAL", 1.25, 1.35, 80, 118),
    ("HONEYCOMB", 1.40, 1.55, 65, 130),
    ("STACK", 1.30, 1.45, 70, 125),
    ("FUNNEL", 1.35, 1.40, 68, 128),
    ("SWITCHBACK", 1.10, 1.20, 78, 112),
    ("DELTA", 1.05, 1.15, 88, 115),
    ("CRATER", 1.20, 1.25, 82, 122),
    ("ARCHIPELAGO", 0.85, 0.95, 105, 90),
    ("PIPE", 1.45, 1.50, 55, 132),
    ("GALLERY", 1.15, 1.30, 72, 118),
    ("NEST", 1.50, 1.70, 58, 140),
    ("FAULT", 1.05, 1.20, 84, 116),
    ("TERRACE", 0.95, 1.10, 92, 108),
    ("MAZE", 1.35, 1.50, 62, 126),
    ("BOWL", 1.10, 1.20, 86, 114),
    ("SPINE", 0.90, 1.00, 98, 95),
    ("CISTERN", 1.40, 1.45, 64, 134),
    ("VENT_FIELD", 1.00, 1.15, 90, 110),
    ("SWITCH", 1.12, 1.22, 76, 113),
    ("CUT", 1.08, 1.18, 80, 117),
    ("HOLD", 1.25, 1.40, 70, 124),
    ("KILN", 1.22, 1.35, 74, 121),
    ("FARM", 0.88, 1.05, 100, 98),
    ("ORIFICE", 1.55, 1.65, 52, 138),
    # v5.10 — remaining 32 archetypes so layouts are 8× of v4's eight
    ("ANNULUS", 1.08, 1.12, 88, 111),
    ("BRAID", 1.18, 1.22, 76, 119),
    ("CANYON", 1.22, 1.28, 70, 123),
    ("CLEFT", 1.16, 1.20, 74, 117),
    ("COLONNADE", 1.10, 1.30, 80, 114),
    ("CONCOURSE", 0.95, 1.15, 96, 104),
    ("CULVERT", 1.32, 1.38, 58, 127),
    ("DIKE", 1.04, 1.10, 90, 108),
    ("ESKER", 0.92, 1.00, 100, 96),
    ("FISSURE", 1.28, 1.32, 66, 125),
    ("FORD", 1.02, 1.08, 92, 107),
    ("GROTTO", 1.38, 1.48, 60, 131),
    ("GULCH", 1.20, 1.24, 72, 120),
    ("HARBOR", 0.90, 1.05, 102, 94),
    ("KNOLL", 0.86, 0.98, 104, 92),
    ("LAGOON", 1.12, 1.18, 84, 116),
    ("MEANDER", 1.06, 1.14, 86, 110),
    ("MESA", 0.84, 0.96, 106, 90),
    ("MORAINE", 1.00, 1.12, 94, 106),
    ("OXBOW", 1.14, 1.16, 82, 115),
    ("PASS", 0.98, 1.06, 98, 102),
    ("QUARRY", 1.24, 1.36, 68, 122),
    ("REEF_FLAT", 1.08, 1.20, 88, 113),
    ("SADDLE", 0.94, 1.02, 100, 99),
    ("SCARP", 1.18, 1.22, 78, 118),
    ("SLUICE", 1.30, 1.34, 64, 126),
    ("SPIT", 0.88, 0.94, 108, 91),
    ("TALUS", 1.02, 1.08, 92, 105),
    ("THALWEG", 1.26, 1.30, 70, 124),
    ("WADI", 1.10, 1.16, 84, 112),
    ("WEIR", 1.14, 1.20, 80, 115),
    ("EYOT", 0.90, 1.00, 104, 93),
]

THEME_COLORS = {
    "CITY": 0x333b45, "MOUNTAIN": 0x5a6069, "CAVERN": 0x2e1d13, "MILITARY": 0x424340,
    "HIVE": 0x4a0a0a, "OUTPOST": 0x424340, "TUNDRA": 0x8aa0b8, "VOLCANIC": 0x4a2210,
    "SPIRACLE": 0x0a3328, "ASH": 0x3a2a1a, "GLASS": 0x4a5a6a, "NEON": 0x2a1040,
    "SALT": 0x6a7a7a, "REEF": 0x0a3a3a, "FUNGAL": 0x1a3a18, "TRACHEAL": 0x0a2222,
    "PUPAL": 0x3a2a10, "HEMOLYMPH": 0x4a1020, "BONEYARD": 0x4a3a28, "AMBER": 0x5a3a10,
}

# ---------------------------------------------------------------------------
# Taxa
# ---------------------------------------------------------------------------
EXISTING_TAXA = [
    # type, asset, sx,sy, color, bullet, hp, speed, flags, ground
    ("WASP", "assets/giant_wasp-png.webp", 10, 8, 0xffffff, 0xff3300, 100, 25, "", 0),
    ("MANTIS", "assets/mantis_stalker-png.webp", 12, 12, 0xffffff, 0x00ff00, 200, 15, "", 1),
    ("MANTIS_ELITE", "assets/mantis_stalker-png.webp", 15, 15, 0xffcc00, 0xffff00, 300, 15, "elite", 1),
    ("DRAGONFLY", "assets/dragonfly_interceptor-png.webp", 14, 6, 0xffffff, 0x00ffff, 110, 25, "", 0),
    ("DRAGONFLY_SONIC", "assets/dragonfly_interceptor-png.webp", 14, 6, 0x8800ff, 0xff00ff, 140, 26, "", 0),
    ("BEETLE", "assets/beetle_tank-png.webp", 15, 12, 0xffffff, 0x888888, 200, 10, "", 1),
    ("BEETLE_LAVA", "assets/beetle_tank-png.webp", 15, 12, 0xff4400, 0xffaa00, 240, 10, "", 1),
    ("PARASITE", "assets/parasite_drone-png.webp", 5, 3, 0xffffff, 0xff00ff, 50, 25, "", 0),
    ("SCORPION", "assets/scorpion_stalker.webp", 20, 15, 0xffffff, 0xaa0000, 400, 20, "", 1),
    ("MORTAR", "assets/mortar_shell_bug.webp", 12, 12, 0xffffff, 0x00ff00, 300, 10, "", 1),
    ("SWARMER", "assets/hive_swarmer_mite.webp", 4, 4, 0xffffff, 0xff3300, 50, 25, "", 0),
    ("STEALTH", "assets/stealth_phasm_mantis.webp", 12, 12, 0xffffff, 0x444444, 120, 20, "", 1),
    ("WEAVER", "assets/web_weaver_spider.webp", 14, 12, 0xffffff, 0xffffff, 180, 15, "", 1),
    ("FIREFLY_BOMBER", "assets/giant_wasp-png.webp", 12, 10, 0xffcc00, 0xff8800, 250, 18, "bomber", 0),
    ("COCKROACH_SCOUT", "assets/beetle_tank-png.webp", 8, 6, 0x8b4513, 0x552200, 90, 20, "", 1),
    ("GNAT_SWARM", "assets/parasite_drone-png.webp", 3, 3, 0x222222, 0xff3300, 40, 28, "", 0),
    ("CENTIPEDE_SEGMENT", "assets/mantis_stalker-png.webp", 10, 8, 0xcc0000, 0xff3300, 160, 16, "", 1),
    ("SILK_SNIPER", "assets/web_weaver_spider.webp", 12, 12, 0x0088ff, 0x00ccff, 170, 14, "", 1),
    ("BOMB_GNAT", "assets/parasite_drone-png.webp", 4, 4, 0xff0000, 0xff3300, 45, 30, "kamikaze", 0),
    ("ARMORED_MITE", "assets/beetle_tank-png.webp", 18, 14, 0x444444, 0x666666, 350, 11, "", 1),
    ("SPORE_SPREADER", "assets/giant_wasp-png.webp", 15, 12, 0x00ff00, 0x00ff44, 220, 14, "", 0),
    ("LIGHTNING_BUG", "assets/dragonfly_interceptor-png.webp", 14, 6, 0x00aaff, 0x00ffff, 160, 24, "electric", 0),
    ("VOID_BEETLE", "assets/beetle_tank-png.webp", 20, 16, 0x1a0033, 0x8800ff, 480, 10, "", 1),
    ("RADIOACTIVE_WASP", "assets/giant_wasp-png.webp", 12, 10, 0xccff00, 0xccff00, 140, 22, "", 0),
    ("ACID_QUEEN_ELITE", "assets/dragonfly_interceptor-png.webp", 60, 30, 0x22ff22, 0x00ff00, 2200, 12, "elite", 0),
    ("SWARM_HOST", "assets/beetle_tank-png.webp", 25, 20, 0x663300, 0xff3300, 700, 8, "spawner", 1),
    ("SIGNAL_STRIDER", "assets/mantis_stalker-png.webp", 28, 22, 0x00ffcc, 0x00ffcc, 1500, 12, "boss", 1),
    ("BROOD_GUARDIAN", "assets/beetle_tank-png.webp", 32, 26, 0xff00aa, 0xff00aa, 3000, 9, "boss", 1),
    ("HIVE_ARCHITECT", "assets/web_weaver_spider.webp", 40, 32, 0x8800ff, 0x8800ff, 6000, 8, "boss", 1),
    ("SKY_QUEEN", "assets/dragonfly_interceptor-png.webp", 80, 36, 0xaaddff, 0xaaddff, 15000, 10, "boss", 0),
    ("VENT", "assets/hive_orifice_v3.webp", 8, 8, 0x00ffff, 0x00ffff, 150, 0, "", 1),
    ("PHEROMONE_SCOUT", "assets/parasite_drone-png.webp", 10, 8, 0xff66cc, 0xff66cc, 90, 28, "", 0),
    ("GLASSWING_DRONE", "assets/dragonfly_interceptor-png.webp", 12, 6, 0xaaddff, 0x88eeff, 110, 30, "", 0),
    ("RUST_MITE", "assets/hive_swarmer_mite.webp", 8, 8, 0xcc6633, 0xff8800, 140, 18, "", 1),
    ("NEON_MOSQUITO", "assets/giant_wasp-png.webp", 9, 7, 0x00ff99, 0x00ff99, 70, 32, "", 0),
    ("CINDER_FLEA", "assets/hive_swarmer_mite.webp", 7, 7, 0xff4400, 0xff2200, 60, 34, "", 1),
    ("CHITIN_RAM", "assets/beetle_tank-png.webp", 18, 14, 0x665544, 0xaa8866, 700, 12, "", 1),
    ("LARVAL_BOMBARD", "assets/mortar_shell_bug.webp", 14, 12, 0x88ff00, 0xccff00, 320, 9, "", 1),
    ("QUEEN_GUARD", "assets/mantis_stalker-png.webp", 16, 16, 0xffd700, 0xffee88, 900, 16, "elite", 1),
    ("MYCELIAL_CRAWLER", "assets/web_weaver_spider.webp", 14, 14, 0x66ffaa, 0x44ff88, 280, 14, "", 1),
    ("ALPINE_WASP", "assets/giant_wasp-png.webp", 12, 10, 0xddeeff, 0xaaccff, 150, 26, "", 0),
    ("THERMAL_GLIDER", "assets/dragonfly_interceptor-png.webp", 16, 7, 0xffaa66, 0xff8844, 200, 24, "", 0),
    ("HAIL_MOTH", "assets/dragonfly_interceptor-png.webp", 15, 10, 0xccddff, 0xffffff, 180, 20, "", 0),
    ("CAVE_BURROWER", "assets/beetle_tank-png.webp", 16, 12, 0x443322, 0x886644, 550, 11, "", 1),
    ("BLIND_PINCER", "assets/scorpion_stalker.webp", 14, 12, 0x222233, 0x6666aa, 480, 17, "", 1),
    ("GEODE_TICK", "assets/hive_swarmer_mite.webp", 11, 11, 0x88aaff, 0x6688ff, 260, 13, "", 1),
]

PALEO = [
    "ARTHROPLEURA", "PULMONOSCORPIUS", "JAEKELOPTERUS", "BRONTOSCORPIO", "ISOTELUS_REX",
    "ANOMALOCARIS", "OPABINIA", "HALLUCIGENIA", "WIWAXIA", "PALAEOCHARINUS",
    "TRIGONOTARBID", "EOPHRYNUS", "PLEURONCOMA", "ARCHIPOLPODA", "EUTHYCARCINOID",
    "XIPHOSURA_TITAN", "PTERYGO_MAXIMUS", "STYLONURUS", "MEGANEURA_LARVA", "TITANOMYMA",
    "FORMICIUM", "ARCHIMYLACRIS", "MAZOTHAIROS", "TITANOPTERAN", "GIGATITAN",
    "HADENOGRYLLACRIS", "PROLITHODES", "PALAEOISOPUS", "COLOSSEUM_BEETLE", "ABYSSAL_AMMONITE",
    "PRIMORDIAL_CENTIPEDE", "CARBON_CRAB", "DEVONIAN_DREDGE", "PERMIAN_PINCER",
    "MEGARACHNE", "MONGOLARACHNE", "BROOD_GUARDIAN",
]

# New signature sprites (v5.00)
NEW_SPRITES = {
    "AMBER_LOCUST": ("assets/hmbt_amber_locust.webp", 14, 10, 0xffcc44, 0xffaa00, 180, 22, "", 1),
    "SALT_TICK": ("assets/hmbt_salt_tick.webp", 12, 10, 0xddeeee, 0xaaccff, 220, 14, "", 1),
    "GLASS_MOTH": ("assets/hmbt_glass_moth.webp", 16, 12, 0xaaffee, 0x88ffff, 140, 26, "", 0),
    "HEMOLYMPH_LEECH": ("assets/hmbt_hemolymph_leech.webp", 14, 8, 0xcc2244, 0xff3366, 260, 13, "", 1),
    "REEF_ISOPOD": ("assets/hmbt_reef_isopod.webp", 16, 12, 0x44aacc, 0x66ffcc, 420, 11, "", 1),
    "VOLCANIC_TERMITE": ("assets/hmbt_volcanic_termite.webp", 14, 12, 0xff4400, 0xff8800, 380, 15, "", 1),
    "PUPAL_BOMB": ("assets/hmbt_pupal_bomb.webp", 12, 12, 0xffaa66, 0xff2200, 200, 8, "kamikaze", 1),
    "TRACHEAL_EEL": ("assets/hmbt_tracheal_eel.webp", 22, 8, 0xccffe8, 0x44ffcc, 340, 16, "", 1),
    "COMPOUND_TANK": ("assets/hmbt_compound_tank.webp", 18, 14, 0x556633, 0xaabb44, 720, 9, "", 1),
    "SPIRACLE_WORM": ("assets/hmbt_spiracle_worm.webp", 20, 10, 0xcc6688, 0x44ddff, 400, 11, "", 1),
}

BOSSES_NEW = [
    ("AMBER_EMPRESS", "assets/hmbt_amber_locust.webp", 48, 32, 0xffcc00, 0xffaa00, 8000, 11, "boss", 1),
    ("SALT_COLOSSUS", "assets/hmbt_salt_tick.webp", 50, 36, 0xffffff, 0xaaccff, 9000, 8, "boss", 1),
    ("GLASS_SERAPH", "assets/hmbt_glass_moth.webp", 70, 40, 0xccffff, 0x88ffff, 11000, 12, "boss", 0),
    ("TRACHEAL_LEVIATHAN", "assets/hmbt_hemolymph_leech.webp", 80, 28, 0x44ffaa, 0x00ffcc, 14000, 7, "boss", 1),
    ("HEMOLYMPH_KRAKEN", "assets/hmbt_hemolymph_leech.webp", 60, 40, 0xaa0033, 0xff2266, 12000, 8, "boss", 1),
    ("REEF_SOVEREIGN", "assets/hmbt_reef_isopod.webp", 55, 40, 0x00ffcc, 0x66ffee, 10000, 9, "boss", 1),
    ("MAGMA_PHARAOH", "assets/hmbt_volcanic_termite.webp", 52, 40, 0xff2200, 0xff8800, 13000, 8, "boss", 1),
    ("PUPAL_CATASTROPHE", "assets/hmbt_pupal_bomb.webp", 44, 44, 0xffcc88, 0xff4400, 7500, 6, "boss", 1),
    ("SPIRACLE_ORACLE", "assets/hive_orifice_v3.webp", 36, 36, 0x00ffaa, 0x00ffcc, 8500, 5, "boss", 1),
    ("FUNGAL_BRAIN", "assets/web_weaver_spider.webp", 40, 40, 0x66ff44, 0x88ff00, 9500, 7, "boss", 1),
    ("VOID_MOTHER", "assets/beetle_tank-png.webp", 56, 40, 0x220044, 0x8800ff, 16000, 7, "boss", 1),
    ("FROST_QUEEN", "assets/dragonfly_interceptor-png.webp", 64, 30, 0xaaddff, 0xffffff, 12500, 11, "boss", 0),
    ("NEON_HIEROPHANT", "assets/giant_wasp-png.webp", 40, 28, 0xff00ff, 0x00ffff, 7000, 14, "boss", 0),
    ("COMPOUND_TITAN", "assets/beetle_tank-png.webp", 48, 36, 0x88aa00, 0xaaff00, 11000, 8, "boss", 1),
    ("OXYGEN_ENGINE", "assets/dragonfly_interceptor-png.webp", 72, 28, 0x00ffcc, 0x00ffaa, 18000, 9, "boss", 0),
    ("ASH_WURM", "assets/scorpion_stalker.webp", 60, 24, 0x664422, 0xff6600, 10500, 10, "boss", 1),
]

# Combinatorial new taxa: prefix x stem, mapped onto existing sprites + new ones.
PREFIXES = [
    ("AMBER", 0xffbb33, "assets/hmbt_amber_locust.webp", "AMBER"),
    ("SALT", 0xddeeee, "assets/hmbt_salt_tick.webp", "SALT"),
    ("GLASS", 0xaaffee, "assets/hmbt_glass_moth.webp", "GLASS"),
    ("ASH", 0x886644, "assets/beetle_tank-png.webp", "ASH"),
    ("FUNGAL", 0x66ff44, "assets/web_weaver_spider.webp", "FUNGAL"),
    ("TUNDRA", 0xaaccff, "assets/giant_wasp-png.webp", "TUNDRA"),
    ("NEON", 0xff00ff, "assets/giant_wasp-png.webp", "NEON"),
    ("BONE", 0xddccaa, "assets/scorpion_stalker.webp", "BONEYARD"),
    ("BRINE", 0x88ccaa, "assets/hmbt_reef_isopod.webp", "REEF"),
    ("SILICA", 0xccddee, "assets/hmbt_glass_moth.webp", "GLASS"),
    ("COPPER", 0xcc7722, "assets/dragonfly_interceptor-png.webp", "NEON"),
    ("MAGMA", 0xff4400, "assets/hmbt_volcanic_termite.webp", "VOLCANIC"),
    ("SPORE", 0x88ff00, "assets/giant_wasp-png.webp", "FUNGAL"),
    ("VENOM", 0x88ff44, "assets/scorpion_stalker.webp", "HIVE"),
    ("FROST", 0xddeeff, "assets/dragonfly_interceptor-png.webp", "TUNDRA"),
    ("STORM", 0x4466ff, "assets/dragonfly_interceptor-png.webp", "MOUNTAIN"),
    ("CHROME", 0x8899aa, "assets/beetle_tank-png.webp", "CITY"),
    ("RESIN", 0xcc8800, "assets/hmbt_amber_locust.webp", "AMBER"),
    ("KERATIN", 0xbb9966, "assets/mantis_stalker-png.webp", "BONEYARD"),
    ("CALCITE", 0xeeeedd, "assets/hmbt_salt_tick.webp", "SALT"),
    ("OBSIDIAN", 0x221122, "assets/beetle_tank-png.webp", "VOLCANIC"),
    ("ALGAE", 0x228844, "assets/hmbt_reef_isopod.webp", "REEF"),
    ("KELP", 0x226655, "assets/web_weaver_spider.webp", "REEF"),
    ("MOSS", 0x447744, "assets/hive_swarmer_mite.webp", "FUNGAL"),
    ("LICHEN", 0x88aa66, "assets/hive_swarmer_mite.webp", "FUNGAL"),
    ("PEAT", 0x553311, "assets/beetle_tank-png.webp", "MARSH"),
    ("SULFUR", 0xcccc33, "assets/hmbt_volcanic_termite.webp", "VOLCANIC"),
    ("IODINE", 0x6633aa, "assets/parasite_drone-png.webp", "HEMOLYMPH"),
    ("ARGON", 0x6688ff, "assets/dragonfly_interceptor-png.webp", "NEON"),
    ("LATEX", 0xeeeeee, "assets/hmbt_hemolymph_leech.webp", "HEMOLYMPH"),
    ("PHOSPHOR", 0xccff00, "assets/giant_wasp-png.webp", "NEON"),
    ("TAR", 0x221100, "assets/beetle_tank-png.webp", "ASH"),
]
STEMS = [
    ("LOCUST", 14, 10, 180, 22, 0, ""),
    ("TICK", 11, 9, 200, 14, 1, ""),
    ("MOTH", 15, 11, 130, 24, 0, ""),
    ("LEECH", 13, 7, 240, 12, 1, ""),
    ("ISOPOD", 16, 12, 400, 11, 1, ""),
    ("TERMITE", 13, 11, 320, 15, 1, ""),
    ("WORM", 18, 6, 280, 13, 1, ""),
    ("SCARAB", 14, 12, 360, 10, 1, ""),
    ("MANTID", 14, 14, 260, 16, 1, ""),
    ("MITE", 7, 7, 70, 28, 1, ""),
    ("HORNET", 11, 9, 120, 26, 0, ""),
    ("MILLIPEDE", 16, 8, 340, 14, 1, ""),
    ("CRAB", 15, 12, 380, 12, 1, ""),
    ("MOSQUITO", 8, 6, 60, 32, 0, ""),
    ("WEEVIL", 10, 8, 160, 15, 1, ""),
    ("THRIPS", 6, 5, 50, 30, 0, ""),
    ("APHID", 6, 6, 45, 22, 1, ""),
    ("CICADA", 12, 8, 150, 20, 0, ""),
    ("KATYDID", 13, 10, 170, 18, 1, ""),
    ("EARWIG", 10, 8, 140, 16, 1, ""),
    ("SILVERFISH", 9, 5, 90, 24, 1, ""),
    ("SPRINGTAIL", 6, 6, 55, 34, 1, ""),
    ("ANTLION", 14, 10, 300, 13, 1, ""),
    ("LACEWING", 12, 8, 110, 25, 0, ""),
    ("MAYFLY", 10, 6, 80, 28, 0, ""),
    ("CADDIS", 11, 8, 130, 17, 1, ""),
    ("WHIRLIGIG", 8, 8, 100, 27, 1, ""),
    ("BACKSWIMMER", 10, 7, 120, 23, 0, ""),
    ("WATERBOATMAN", 9, 7, 110, 21, 0, ""),
    ("HELLGRAMMITE", 15, 8, 310, 12, 1, ""),
]


def hex_js(n):
    return f"0x{n:06x}"


THEME_BG = {
    "AMBER": "assets/bg_amber_field.webp",
    "SALT": "assets/bg_salt_flats.webp",
    "FUNGAL": "assets/bg_fungal_cathedral.webp",
    "TRACHEAL": "assets/bg_tracheal_tunnel.webp",
    "SPIRACLE": "assets/bg_tracheal_tunnel.webp",
    "GLASS": "assets/bg_glass_desert.webp",
    "ASH": "assets/bg_ash_yard.webp",
    "HEMOLYMPH": "assets/bg_hemolymph_sea.webp",
    "NEON": "assets/bg_neon_ruins.webp",
}

def theme_for_id(sid):
    key = sid.split("_")[0]
    t = THEMES_FOR.get(key, ("CITY", "OPEN_FIELD", 0, 0x000505, 0.015, "assets/city_ruins_bg-png.webp"))
    theme, layout, y, fog, dens, bg = t
    if theme in THEME_BG:
        bg = THEME_BG[theme]
    return (theme, layout, y, fog, dens, bg)


def build_sectors():
    out = []
    for r in range(ROWS):
        for c in range(COLS):
            x0, z0 = X_MIN + c * CELL, Z_MIN + r * CELL
            if (c, r) in LEGACY:
                sid, disp, theme, layout, y, fog, dens, bg = LEGACY[(c, r)]
            else:
                sid = GRID_NAMES[r][c]
                disp = DISPLAY.get(sid, sid.replace("_", " ").title())
                theme, layout, y, fog, dens, bg = theme_for_id(sid)
                layout = LAYOUTS[(c * ROWS + r) % len(LAYOUTS)][0]
            out.append({
                "id": sid, "col": c, "row": r, "display": disp, "theme": theme,
                "layout": layout, "y": y, "fog": fog, "dens": dens, "bg": bg,
                "x0": x0, "x1": x0 + CELL - (0 if c == COLS - 1 else 1),
                "z0": z0, "z1": z0 + CELL - (0 if r == ROWS - 1 else 1),
            })
    return out


def build_taxa():
    taxa = {}
    for t in EXISTING_TAXA:
        taxa[t[0]] = t
    # paleo already in Enemy.js if-else; add catalog fallbacks using existing art
    paleo_art = {
        "ARTHROPLEURA": ("assets/mantis_stalker-png.webp", 22, 10, 0x886644, 0xaa7744, 800, 12, "", 1),
        "default": ("assets/scorpion_stalker.webp", 16, 12, 0x664433, 0x885522, 500, 14, "", 1),
    }
    for p in PALEO:
        if p not in taxa:
            d = paleo_art.get(p, paleo_art["default"])
            taxa[p] = (p,) + d
    for k, v in NEW_SPRITES.items():
        taxa[k] = (k,) + v
    for b in BOSSES_NEW:
        taxa[b[0]] = b
    # combinatorial — skip collisions with existing
    n = 0
    for pref, color, asset, biome in PREFIXES:
        for stem, sx, sy, hp, spd, ground, flags in STEMS:
            tid = f"{pref}_{stem}"
            if tid in taxa:
                continue
            # skip a few to land near 280 total rather than 32*30=960
            if (hash(tid) & 1) != 0:
                continue
            taxa[tid] = (tid, asset, sx, sy, color, color, hp, spd, flags, ground)
            n += 1
    return taxa


BOSSES_CYCLE = [
    "SIGNAL_STRIDER", "BROOD_GUARDIAN", "HIVE_ARCHITECT", "SKY_QUEEN",
    "AMBER_EMPRESS", "SALT_COLOSSUS", "GLASS_SERAPH", "TRACHEAL_LEVIATHAN",
    "HEMOLYMPH_KRAKEN", "REEF_SOVEREIGN", "MAGMA_PHARAOH", "PUPAL_CATASTROPHE",
    "SPIRACLE_ORACLE", "FUNGAL_BRAIN", "VOID_MOTHER", "FROST_QUEEN",
    "NEON_HIEROPHANT", "COMPOUND_TITAN", "OXYGEN_ENGINE", "ASH_WURM",
]


def build_objectives(sectors):
    objs = []
    # keep original 8 first so v4 muscle memory still works
    legacy_objs = [
        (-2000, 500, "RELAY", "SIGNAL_STRIDER"),
        (3500, -500, "NURSERY", "BROOD_GUARDIAN"),
        (3500, 3500, "CORE", "HIVE_ARCHITECT"),
        (0, -4000, "PEAK", "SKY_QUEEN"),
        (-3500, -3500, "SILO", "SIGNAL_STRIDER"),
        (0, 3500, "MARSH", "BROOD_GUARDIAN"),
        (-3500, 3500, "YARD", "HIVE_ARCHITECT"),
        (2000, -3500, "CREST", "SKY_QUEEN"),
    ]
    for x, z, lab, boss in legacy_objs:
        objs.append({"x": x, "z": z, "label": lab, "boss": boss})
    # 56 more: one near the center of most remaining sectors
    used = {(o["x"], o["z"]) for o in objs}
    i = 0
    for s in sectors:
        cx = (s["x0"] + s["x1"]) // 2
        cz = (s["z0"] + s["z1"]) // 2
        if (cx, cz) in used:
            continue
        if len(objs) >= 64:
            break
        lab = s["id"].split("_")[-1][:8]
        boss = BOSSES_CYCLE[i % len(BOSSES_CYCLE)]
        objs.append({"x": cx, "z": cz, "label": lab, "boss": boss, "sector": s["id"]})
        used.add((cx, cz))
        i += 1
    return objs


def strip_article(name):
    """Drop a leading definite article so prose can supply its own.

    "THE SKY QUEEN" -> "SKY QUEEN"; "AMBER EMPRESS" is returned unchanged.
    """
    s = str(name or "").strip()
    if s[:4].upper() == "THE " and len(s) > 4:
        return s[4:].strip()
    return s


def build_plot(objectives):
    stages = []
    titles = [
        "THE SIGNAL STRIDER", "THE BROOD GUARDIAN", "THE HIVE ARCHITECT", "THE SKY QUEEN",
        "AMBER EMPRESS", "SALT COLOSSUS", "GLASS SERAPH", "TRACHEAL LEVIATHAN",
        "HEMOLYMPH KRAKEN", "REEF SOVEREIGN", "MAGMA PHARAOH", "PUPAL CATASTROPHE",
        "SPIRACLE ORACLE", "FUNGAL BRAIN", "VOID MOTHER", "FROST QUEEN",
        "NEON HIEROPHANT", "COMPOUND TITAN", "OXYGEN ENGINE", "ASH WURM",
        "WESTERN CORDON", "EASTERN NURSERY", "DEEP CORE", "NORTHERN ENGINE",
        "SILO BREACH", "MARSH INFUSION", "YARD INCINERATION", "CREST ASSAULT",
        "SOUTH LUNG", "VOID NEST", "SERAPH SPIRE", "THE LAST RESPIRATION",
    ]
    for i, title in enumerate(titles):
        o = objectives[i % len(objectives)]
        # The stage titles are display strings; some already carry their article
        # ("THE SKY QUEEN"). Prose must not stack a second one — "the The Sky
        # Queen" / "The the sky queen" was the v5.37 copy bug.
        noun = strip_article(title)
        stages.append({
            "id": f"STAGE_{i+1:02d}",
            "title": f"STAGE {i+1}: {title}",
            "description": f"Cordon and incinerate the {noun.title()} at grid {o['label']}. CONPLAN 8888 remains in effect.",
            "coordinates": {"x": o["x"], "z": o["z"]},
            "bossType": o["boss"],
            "unlockMsg": f"SECTOR CLEARED. Chitin harvest authorized. Stage {i+1} of 32.",
            "plotLog": f"LOG {i+1:02d}: The {noun.lower()} is down. The tracheal map redraws. Keep moving.",
        })
    return stages


def build_pickups():
    # existing keys stay in Pickups.js; catalog adds NEW ones only
    extra = []
    # ammo / combat
    combat = [
        ("AP_SABOT", 0xcccccc, "SABOT MAGAZINE", "p.bulletSpeed += 25; p.powerups.apSabot = true"),
        ("WP_CANISTER", 0xffee88, "WHITE PHOSPHORUS", "p.powerups.incendiary = true"),
        ("THERMITE_CORE", 0xff6600, "THERMITE CORE", "p.powerups.thermite = true"),
        ("PYRETHROID_MIST", 0x88ff00, "PYRETHROID MIST", "p.powerups.pyrethroid = true"),
        ("PLASMA_CELL", 0x00ffff, "PLASMA CELL", "p.powerups.plasma = true; p.bulletSpeed += 10"),
        ("HOMING_RACK", 0xff00aa, "HOMING RACK", "p.powerups.homing = true"),
        ("SHOTGUN_CHITIN", 0xaa8866, "CHITIN SCATTER", "p.powerups.scatter = true"),
        ("RAIL_CAP", 0x88aaff, "RAIL CAPACITOR", "p.bulletSpeed += 40"),
        ("CRYO_TIP", 0xaaddff, "CRYO TIP", "p.powerups.cryo = true"),
        ("SONIC_LANCE", 0xffffff, "SONIC LANCE", "p.powerups.sonicLance = true"),
        ("ACID_RESERVOIR", 0x77ff00, "ACID RESERVOIR", "p.powerups.acidicBlood = true"),
        ("EMP_SPIKE", 0xffff00, "EMP SPIKE", "p.powerups.emp = true"),
        ("CLUSTER_POD", 0xff8800, "CLUSTER POD", "p.powerups.cluster = true"),
        ("BEAM_FOCUS", 0x00ffcc, "BEAM FOCUS", "p.powerups.beam = true"),
        ("MAG_SNARE", 0x6688ff, "MAG SNARE", "p.powerups.magSnare = true"),
        ("SPIKE_MINE", 0x886644, "SPIKE MINE", "p.powerups.mines = (p.powerups.mines||0)+3"),
    ]
    oxygen = [
        ("O2_TANK_LG", 0x00ccff, "O2 MAIN TANK", "p.oxygen = Math.min(100, p.oxygen + 60)"),
        ("O2_HYPER", 0x66ffff, "HYPEROX MIX", "p.oxygen = 100; p.oxygenConsumptionRate *= 0.9"),
        ("TRACHEAL_GRAFT", 0x00ffaa, "TRACHEAL GRAFT", "p.oxygenConsumptionRate *= 0.85; p.maxHealth += 15"),
        ("SPIRACLE_VALVE", 0x44ffcc, "SPIRACLE VALVE", "p.oxygenConsumptionRate *= 0.92"),
        ("COPPER_LUNG", 0xcc7722, "COPPER LUNG", "p.maxHealth += 25; p.healthRegen += 0.3"),
        ("HEMO_PACK", 0xaa2244, "HEMOLYMPH PACK", "p.health = Math.min(p.maxHealth, p.health + 40); p.healthRegen += 0.2"),
        ("VENT_FILTER", 0x88ffcc, "VENT FILTER", "p.oxygenConsumptionRate *= 0.97"),
        ("PRESSURE_SEAL", 0x668888, "PRESSURE SEAL", "p.maxArmor += 15; p.oxygenConsumptionRate *= 0.98"),
    ]
    squad = [
        ("ALLY_MEDKIT", 0x00ff66, "SQUAD MEDKIT", "p.powerups.squadHeal = true"),
        ("ALLY_AMMO", 0xffaa00, "SQUAD AMMO", "p.powerups.squadAmmo = true"),
        ("COMMAND_BEACON", 0x00ffcc, "COMMAND BEACON", "p.powerups.commandBeacon = true"),
        ("LOYALTY_CHIP", 0xffcc00, "LOYALTY CHIP", "p.powerups.loyalty = (p.powerups.loyalty||0)+1"),
        ("DRONE_BAY", 0xff00ff, "DRONE BAY", "p.powerups.droneBay = (p.powerups.droneBay||0)+1"),
        ("FORMATION_CORE", 0x66ffaa, "FORMATION CORE", "p.powerups.formationCore = true"),
        ("REINFORCE_FLARE", 0xff4444, "REINFORCE FLARE", "p.powerups.freeReinforce = (p.powerups.freeReinforce||0)+1"),
        ("SCAN_AMPLIFIER", 0x00ffcc, "SCAN AMPLIFIER", "p.powerups.scanRange = (p.powerups.scanRange||1)*1.4"),
    ]
    movement = [
        ("JET_CELL", 0x88ffff, "JET CELL", "p.controller.jumpForce += 1.0"),
        ("DASH_COIL", 0xff00aa, "DASH COIL", "p.dodgeCooldown *= 0.85"),
        ("HOVER_RING", 0xaaffff, "HOVER RING", "p.powerups.hover = true"),
        ("GRAPPLE_HOOK", 0xaaaaaa, "GRAPPLE HOOK", "p.powerups.grapple = true"),
        ("SLOPE_CLEATS", 0x886644, "SLOPE CLEATS", "p.powerups.cleats = true"),
        ("WINGSUIT_RIB", 0xccddee, "WINGSUIT RIB", "p.controller.jumpForce += 0.8; p.powerups.stabilizers = true"),
        ("INERTIA_DAMP", 0x6688aa, "INERTIA DAMP", "p.powerups.inertia = true"),
        ("PHASE_STEP", 0xcc88ff, "PHASE STEP", "p.powerups.phaseStep = true"),
    ]
    maxes = [
        ("MAX_HEALTH_XL", 0x00ff88, "VITAL EXPANSION XL", "p.maxHealth += 40; p.health = p.maxHealth"),
        ("MAX_ARMOR_XL", 0xbbbbbb, "PLATE FORGE XL", "p.maxArmor += 40; p.armor = p.maxArmor"),
        ("MAX_SHIELD_XL", 0x00ddff, "FIELD FORGE XL", "p.maxShield += 40; p.shield = p.maxShield"),
        ("TRIPLE_FORGE", 0xffffaa, "TRIPLE FORGE", "p.maxHealth += 15; p.maxArmor += 15; p.maxShield += 15"),
        ("NANO_FORGE", 0x00ffaa, "NANO FORGE", "p.healthRegen += 1.0"),
        ("CAPACITOR_BANK", 0x00aaff, "CAPACITOR BANK", "p.maxShield += 30; p.shieldRegenRate += 5"),
        ("ABLATIVE_WEAVE", 0x999999, "ABLATIVE WEAVE", "p.maxArmor += 30"),
        ("GENE_VAULT", 0x55ff88, "GENE VAULT", "p.maxHealth += 30; p.healthRegen += 0.4"),
    ]
    chitin = [
        ("CHITIN_250", 0xaa5500, "CHITIN CACHE", "p.chitinBonus = 250"),
        ("CHITIN_500", 0xcc6600, "CHITIN HOARD", "p.chitinBonus = 500"),
        ("CHITIN_1000", 0xff8800, "CHITIN VAULT", "p.chitinBonus = 1000"),
        ("CHITIN_JACKPOT", 0xffcc00, "CHITIN JACKPOT", "p.chitinBonus = 2500"),
    ]
    easter = [
        ("PHEROMONE_MASK", 0xaa00ff, "PHEROMONE MASK", "p.powerups.pheromoneMask = true"),
        ("HIVE_PASSPORT", 0xff00aa, "HIVE PASSPORT", "p.powerups.hivePassport = true"),
        ("LOST_DOG_TAG", 0xccccaa, "LOST DOG TAG", "p.powerups.lostPatrol = true"),
        ("CONPLAN_SLATE", 0x00ffcc, "CONPLAN SLATE", "p.powerups.conplan = true"),
        ("EXODUS_KEY", 0xffff00, "EXODUS KEY", "p.powerups.exodusKey = true"),
        ("SPIRACLE_TUNE", 0x44ffcc, "SPIRACLE TUNE", "p.powerups.spiracleTune = true"),
        ("QUEEN_SCENT", 0xff66cc, "QUEEN SCENT", "p.powerups.queenScent = true"),
        ("GHOST_FREQ", 0x8888ff, "GHOST FREQUENCY", "p.powerups.ghostFreq = true"),
        ("TIME_SPLIT", 0xffff88, "TIME SPLIT", "p.powerups.chronoStutter = true"),
        ("TERRAIN_DRILL", 0xff6622, "TERRAIN DRILL", "p.canDestroyTerrain = true; p.powerups.terrainBreaker = true"),
        ("OVERPRESSURE_XL", 0xff9900, "OVERPRESSURE XL", "p.powerups.overpressure = true"),
        ("SUIT_RESEAL", 0x88aaaa, "SUIT RESEAL", "p.armor = p.maxArmor; p.health = Math.min(p.maxHealth, p.health + 20)"),
        ("BIO_RADAR", 0x00ff88, "BIO RADAR", "p.powerups.bioRadar = true"),
        ("CHITIN_MAGNET", 0xcc8800, "CHITIN MAGNET", "p.powerups.chitinMagnet = true"),
        ("SILK_CUTTER", 0xffffff, "SILK CUTTER", "p.powerups.silkCutter = true"),
        ("HEAT_DUMP", 0xff5500, "HEAT DUMP", "p.heatSink = (p.heatSink||0)+3"),
        ("GANGLION_JACK", 0xff2222, "GANGLION JACK", "p.shootDelay *= 0.85"),
        ("OCELLUS_LENS", 0x88ffee, "OCELLUS LENS", "p.proficiency = Math.min(100, (p.proficiency||20)+15)"),
        ("MANDIBLE_SAW", 0xbb6644, "MANDIBLE SAW", "p.powerups.melee = true"),
        ("ELYTRA_SHIELD", 0x8899aa, "ELYTRA SHIELD", "p.maxShield += 20; p.shield = p.maxShield"),
        ("TARSAL_SPIKE", 0x664433, "TARSAL SPIKE", "p.controller.moveSpeed += 0.8"),
        ("CERCI_ALERT", 0xffcc66, "CERCI ALERT", "p.powerups.cerci = true"),
        ("MALPIGHIAN_FILTER", 0x88ff88, "MALPIGHIAN FILTER", "p.powerups.toxinResist = true"),
        ("PROVENTRICULUS", 0xaa6644, "PROVENTRICULUS", "p.powerups.digest = true"),
        ("INSTAR_COAT", 0xccaa88, "INSTAR COAT", "p.maxArmor += 25"),
        ("EXUVIAE_CLOAK", 0xaaaaaa, "EXUVIAE CLOAK", "p.powerups.camo = true"),
        ("OVIPOSITOR_DRILL", 0xff88aa, "OVIPOSITOR DRILL", "p.canDestroyTerrain = true"),
        ("TAGMA_BRACE", 0x778888, "TAGMA BRACE", "p.maxHealth += 20; p.maxArmor += 10"),
        ("COMPOUND_SIGHT", 0x66ffcc, "COMPOUND SIGHT", "p.targetLockRange = (p.targetLockRange||100)+40"),
        ("THORACIC_PUMP", 0x00ffaa, "THORACIC PUMP", "p.oxygenConsumptionRate *= 0.88; p.controller.moveSpeed += 0.4"),
        ("HEMOLYMPH_TOX", 0x77ff00, "HEMOLYMPH TOXIN", "p.acidBlood = (p.acidBlood||0)+2"),
        ("PHEROMONE_JAMMER", 0xff00ff, "PHEROMONE JAMMER", "p.powerups.jammer = true"),
        ("SWARM_OVERRIDE_CHIP", 0xff66ff, "SWARM OVERRIDE CHIP", "p.powerups.swarmOverride = true"),
        ("CYAN_PULSE", 0x00ffff, "CYAN PULSE", "p.powerups.cyanPulse = true"),
        ("TRACTOR_WIDE", 0x88ffff, "WIDE TRACTOR", "p.powerups.tractorWide = true"),
        ("CACHE_COMPASS", 0xffff00, "CACHE COMPASS", "p.powerups.cacheCompass = true"),
        ("BOSS_MARK", 0xff0055, "BOSS MARK", "p.powerups.bossMark = true"),
        ("WAVE_SKIP", 0xffffff, "WAVE SKIP FLARE", "p.powerups.waveSkip = (p.powerups.waveSkip||0)+1"),
        ("CHITIN_MULTIPLIER", 0xffaa00, "CHITIN MULTIPLIER", "p.powerups.chitinMult = (p.powerups.chitinMult||1)*1.25"),
        ("LUCKY_SPIRACLE", 0x44ffcc, "LUCKY SPIRACLE", "p.powerups.luck = (p.powerups.luck||0)+1"),
    ]
    for group in (combat, oxygen, squad, movement, maxes, chitin, easter):
        extra.extend(group)
    # Theme glands — 8x surface: every theatre leaves a named metabolic pickup.
    glands = [
        ("GLAND", 0x88ff88, "GLAND", "p.health = Math.min(p.maxHealth, p.health + 12)"),
        ("SPORE", 0x66ff00, "SPORE", "p.oxygen = Math.min(100, p.oxygen + 12)"),
        ("PLATE", 0xaaaaaa, "PLATE", "p.armor = Math.min(p.maxArmor, p.armor + 12)"),
        ("CELL", 0x00ccff, "CELL", "p.shield = Math.min(p.maxShield, p.shield + 12)"),
        ("ICHOR", 0xcc2244, "ICHOR", "p.chitinBonus = 25"),
        ("VENT", 0x44ffcc, "VENT", "p.oxygenConsumptionRate *= 0.995"),
    ]
    seen = {p[0] for p in extra}
    for pref, color, _asset, _biome in PREFIXES:
        for suffix, col, label, effect in glands:
            pid = f"{pref}_{suffix}"
            if pid in seen:
                continue
            extra.append((pid, color if suffix != "GLAND" else col, f"{pref} {label}", effect))
            seen.add(pid)
    return extra


def build_eggs():
    eggs = [
        {"id": "CAMO_HIVE", "kind": "PASSIVE", "title": "PHEROMONAL CLOAK",
         "msg": "Standing still has masked your heat signature. Enemies are struggling to track you.",
         "region": "HIVE_NEST", "trigger": "stationary_5s"},
        {"id": "HOARDER", "kind": "PASSIVE", "title": "LOGISTICAL STEWARDSHIP",
         "msg": "Prolonged resource conservation has optimized your supply lines. Drop quality increased.",
         "trigger": "no_spend_180s"},
        {"id": "LOST_PATROL", "kind": "LOCATION", "title": "SECURE CHANNEL RECOVERED",
         "msg": "You have located the wreckage of the 1st Exterminator Squad. A legacy TANK unit has rebooted.",
         "region": "THE_PEAKS", "x": -500, "z": -3800, "r": 50},
        {"id": "FORMATION_DRILL", "kind": "COMMAND", "title": "FORMATION DRILL",
         "msg": "Your rapid tactical directives have sharpened squad reflexes. +30% Fire Rate for 60s.",
         "trigger": "formation_5_in_5s"},
        {"id": "TACTICAL_SYNERGY", "kind": "COMMAND", "title": "TACTICAL SYNERGY",
         "msg": "Commanding an assault during a structural breach! Squad damage tripled for 10s.",
         "trigger": "aggressive_on_shield_break"},
        {"id": "TOTAL_DELEGATION", "kind": "COMMAND", "title": "TOTAL DELEGATION",
         "msg": "Trusting your squad in the heart of the swarm. Allies have gained Hunter protocols.",
         "region": "HIVE_NEST", "trigger": "sovereign_in_hive"},
    ]
    loc_secrets = [
        ("SILO_GHOST", "WEST_SILO", -3500, -3500, "GHOST FREQUENCY", "A silenced radio in the silo still loops CONPLAN 8888. Scan range doubled for 90s."),
        ("MARSH_LIGHTS", "SOUTH_MARSH", 0, 3500, "WILL-O-SPIRACLE", "Marsh lights part. Oxygen consumption halved while you remain in the marsh."),
        ("YARD_CRANE", "NW_YARD", -3500, 3500, "CRANE CATS", "A collapsed crane hides a mercenary APC. One STAUNCH ally deploys."),
        ("CREST_FLAG", "SE_CREST", 2000, -3500, "SUMMIT COLORS", "You raise the old colors. Targeting proficiency +20."),
        ("AMBER_INCLUSION", "TAR_WALLOW", None, None, "AMBER INCLUSION", "A soldier frozen in resin. Chrono-stutter unlocked."),
        ("SALT_ALTAR", "SALT_NAVY", None, None, "SALT ALTAR", "Crystalline ticks bow. Temporary camo in SALT theatres."),
        ("GLASS_ECHO", "GLASS_SWITCHBACK", None, None, "GLASS ECHO", "Your shots ricochet once in GLASS theatres."),
        ("REEF_BELL", "REEF_CUT", None, None, "REEF BELL", "A drowned buoy. Allies gain +50% swim-equivalent speed in REEF."),
        ("FUNGAL_CHOIR", "MYCELIAL_CATHEDRAL", None, None, "FUNGAL CHOIR", "The cathedral sings. Spore spreaders ignore you for 60s."),
        ("TRACHEAL_WHISTLE", "TRACHEAL_TUNNEL", None, None, "TRACHEAL WHISTLE", "The tunnel answers. Oxygen refills to 100."),
        ("ORACLE_BREATH", "SPIRACLE_ORIFICE", None, None, "ORACLE BREATH", "A living valve opens. Max oxygen efficiency."),
        ("VOID_LULLABY", "VOID_MOTHER_NEST", None, None, "VOID LULLABY", "The Mother sleeps if you do not fire for 8s."),
        ("PHARAOH_ASH", "VOLCANIC_PHARAOH", None, None, "PHARAOH ASH", "Walk the kiln rim. Incendiary rounds for 45s."),
        ("PUPAL_TICK", "PUPAL_STACK", None, None, "PUPAL TICK", "Do not shoot the ticking ones. They become allies if left 10s."),
        ("NEON_SIGN", "NEON_RUINS", None, None, "NEON SIGN", "A still-lit motel. +1 drone bay."),
        ("BONE_WHEEL", "BONEYARD", None, None, "BONE WHEEL", "Millipede tracks form a wheel. Move speed +2."),
        ("OXYGEN_FARM_WHISTLE", "OXYGEN_FARM", None, None, "FARM WHISTLE", "Civilian techs cheer. Oxygen tanks drop at double rate."),
        ("HEMO_POOL", "HEMOLYMPH_SEA", None, None, "HEMO POOL", "Wading the copper sea. Health regen +1 while in HEMOLYMPH."),
        ("FROST_STILLNESS", "FROST_MANDIBLE", None, None, "FROST STILLNESS", "Stand still 8s on the mandible. Enemies freeze in a 40m radius."),
        ("CITY_SUBWAY", "OVERWORLD_CITY", 0, 0, "SUBWAY GHOST", "A sealed station. Terrain breaker if you circle the origin twice."),
        ("CAVERN_ECHO", "THE_CAVERNS", 3000, 0, "CAVERN ECHO", "Shout into the ravine (fire into the air 5 times). Sonic burst."),
        ("OUTPOST_FLAG", "THE_OUTPOST", -3000, 0, "OUTPOST COLORS", "Salute the mast (stand still 3s). Overpressure canister."),
        ("HIVE_STILL", "HIVE_NEST", 3000, 3000, "HIVE STILLNESS", "Five seconds of silence at the core. Queen scent."),
        ("PEAK_GLIDE", "THE_PEAKS", 0, -3000, "PEAK GLIDE", "Jump from the summit without firing. Flight stabilizers."),
        ("SILO_COUNT", "WEST_SILO", -3000, -3000, "SILO COUNT", "Visit all eight legacy sectors. Exodus key."),
        ("MARSH_SKIP", "SOUTH_MARSH", 0, 3000, "MARSH SKIP", "Cross the marsh without killing. Wave skip flare."),
        ("YARD_HOARD", "NW_YARD", -3000, 3000, "YARD HOARD", "Hold 5000 unspent chitin here. Chitin multiplier."),
        ("CREST_DIVE", "SE_CREST", 3000, -3000, "CREST DIVE", "Dive 80m without thrusting. Hover ring."),
        ("SCAN_FIVE", None, None, None, "FIVE-POINT SCAN", "Scan [V] in five different themes in 90s. Bio radar."),
        ("FORM_ALL", None, None, None, "FULL DOCTRINE", "Cycle every formation once per theatre. Formation core."),
        ("SOVEREIGN_FAR", None, None, None, "FAR SOVEREIGN", "Sovereign mode 120s without an ally dying. Loyalty chip."),
        ("NO_HIT_WAVE", None, None, None, "CLEAN WAVE", "Clear a wave without taking damage. Shield forge XL."),
        ("TRACTOR_TEN", None, None, None, "TEN-PULL", "Tractor ten pickups in 8s. Wide tractor."),
        ("BOSS_NO_VENT", None, None, None, "NO-VENT KILL", "Drop a boss without destroying vents. Cyan pulse."),
        ("ALLY_SAVE", None, None, None, "NO ONE LEFT", "Revive-by-proximity: stand on a downed ally 3s. Squad medkit."),
        ("NIGHT_WATCH", None, None, None, "NIGHT WATCH", "Remain in one sector 4 minutes. Cache compass."),
        ("SPIRACLE_SEVEN", None, None, None, "SEVEN SPIRACLES", "Visit seven SPIRACLE/TRACHEAL theatres. Spiracle tune."),
        ("QUEEN_HUNT", None, None, None, "QUEEN HUNT", "Kill three QUEEN_GUARD without using Q. Mandible saw."),
        ("CHITIN_SAINT", None, None, None, "CHITIN SAINT", "Bank 25000 lifetime chitin. Chitin jackpot drop."),
        ("POLY_WHISTLE", None, None, None, "KERNEL WHISTLE", "Open the making-of tally then fight. Lucky spiracle."),
        ("CONPLAN_READ", None, None, None, "CONPLAN READER", "Open the overmap in 8 distinct sectors. CONPLAN slate."),
        ("GHOST_SQUAD", None, None, None, "GHOST SQUAD", "All allies mind-controlled then recovered. Pheromone jammer."),
    ]
    for item in loc_secrets:
        eid, region, x, z, title, msg = item
        e = {"id": eid, "kind": "LOCATION" if x is not None or region else "PASSIVE",
             "title": title, "msg": msg}
        if region:
            e["region"] = region
        if x is not None:
            e["x"], e["z"], e["r"] = x, z, 60
        eggs.append(e)
    assert len(eggs) >= 48, len(eggs)
    return eggs[:48]


def js_str(s):
    return "'" + str(s).replace("\\", "\\\\").replace("'", "\\'") + "'"


def emit_js(sectors, taxa, objectives, pickups, eggs, plot):
    L = []
    a = L.append
    a("/* ExodusCatalog.js — Spiracle v5.10. Generated by tools/gen_exodus_catalog.py. Do not hand-edit. */")
    a("export const EXODUS_VERSION = '5.10';")
    a(f"export const CELL = {CELL};")
    a(f"export const GRID_COLS = {COLS};")
    a(f"export const GRID_ROWS = {ROWS};")
    a(f"export const X_MIN = {X_MIN};")
    a(f"export const Z_MIN = {Z_MIN};")
    a(f"export const SECTOR_COUNT = {len(sectors)};")
    a("")
    a("export const THEME_COLORS = {")
    for k, v in THEME_COLORS.items():
        a(f"  {k}: {hex_js(v)},")
    a("};")
    a("")
    a("export const LAYOUTS = {")
    for i, (lid, dens, prop, rad, spawn) in enumerate(LAYOUTS):
        a(f"  {lid}: {{ id: '{lid}', code: {i}, density: {dens:.2f}, propMult: {prop:.2f}, spawnRadius: {rad}, spawnMult: {spawn/100:.2f}, spawnMultX100: {spawn} }},")
    a("};")
    a("")
    a("export const SECTORS = [")
    for s in sectors:
        a("  { id: %s, display: %s, col: %d, row: %d, bounds: { x: [%d, %d], z: [%d, %d] }, yLevel: %d, theme: %s, layout: %s, fogColor: %s, fogDensity: %.3f, bg: %s },"
          % (js_str(s["id"]), js_str(s["display"]), s["col"], s["row"],
             s["x0"], s["x1"], s["z0"], s["z1"], s["y"],
             js_str(s["theme"]), js_str(s["layout"]), hex_js(s["fog"]), s["dens"], js_str(s["bg"])))
    a("];")
    a("")
    a("export const OBJECTIVES = [")
    for o in objectives:
        extra = f", sector: {js_str(o['sector'])}" if o.get("sector") else ""
        a(f"  {{ x: {o['x']}, z: {o['z']}, label: {js_str(o['label'])}, boss: {js_str(o['boss'])}{extra} }},")
    a("];")
    a("")
    a("export const TAXA = {")
    for tid, t in taxa.items():
        # t is either existing tuple starting with type or (tid, asset, sx, sy, color, bullet, hp, speed, flags, ground)
        if t[0] == tid and not str(t[1]).startswith("assets/"):
            # EXISTING_TAXA shape: type, asset, sx,sy, color, bullet, hp, speed, flags, ground
            _, asset, sx, sy, color, bullet, hp, speed, flags, ground = t
        else:
            if len(t) == 10 and t[0] == tid:
                _, asset, sx, sy, color, bullet, hp, speed, flags, ground = t
            else:
                asset, sx, sy, color, bullet, hp, speed, flags, ground = t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8]
        elite = "true" if "elite" in flags else "false"
        boss = "true" if "boss" in flags else "false"
        kamikaze = "true" if "kamikaze" in flags else "false"
        spawner = "true" if "spawner" in flags else "false"
        bomber = "true" if "bomber" in flags else "false"
        electric = "true" if "electric" in flags else "false"
        a(f"  {tid}: {{ id: '{tid}', asset: {js_str(asset)}, scale: [{sx}, {sy}, 1], color: {hex_js(color)}, bullet: {hex_js(bullet)}, hp: {hp}, speed: {speed}, elite: {elite}, boss: {boss}, kamikaze: {kamikaze}, spawner: {spawner}, bomber: {bomber}, electric: {electric}, ground: {str(bool(ground)).lower()} }},")
    a("};")
    a("")
    a("export const CATALOG_PICKUPS = {")
    for pid, color, label, effect in pickups:
        a(f"  {pid}: {{ color: {hex_js(color)}, label: {js_str(label)}, effect: (p) => {{ {effect}; }} }},")
    a("};")
    a("")
    a("export const EGGS = [")
    for e in eggs:
        bits = [f"id: {js_str(e['id'])}", f"kind: {js_str(e['kind'])}", f"title: {js_str(e['title'])}", f"msg: {js_str(e['msg'])}"]
        if e.get("region"):
            bits.append(f"region: {js_str(e['region'])}")
        if e.get("trigger"):
            bits.append(f"trigger: {js_str(e['trigger'])}")
        if "x" in e and e["x"] is not None:
            bits.append(f"x: {e['x']}, z: {e['z']}, r: {e.get('r', 60)}")
        a("  { " + ", ".join(bits) + " },")
    a("];")
    a("")
    a("export const PLOT_STAGES = [")
    for s in plot:
        a("  { id: %s, title: %s, description: %s, coordinates: { x: %d, z: %d }, bossType: %s, unlockMsg: %s, plotLog: %s },"
          % (js_str(s["id"]), js_str(s["title"]), js_str(s["description"]),
             s["coordinates"]["x"], s["coordinates"]["z"], js_str(s["bossType"]),
             js_str(s["unlockMsg"]), js_str(s["plotLog"])))
    a("];")
    a("")
    a("export function getTaxon(type) { return TAXA[type] || null; }")
    a("export function getSector(id) { return SECTORS.find((s) => s.id === id) || SECTORS[0]; }")
    a("export function sectorIndex(id) { const i = SECTORS.findIndex((s) => s.id === id); return i < 0 ? 0 : i; }")
    a("export function worldBounds() { return { x0: X_MIN, z0: Z_MIN, x1: X_MIN + GRID_COLS * CELL, z1: Z_MIN + GRID_ROWS * CELL }; }")
    a("")
    a("export function buildRegions(config) {")
    a("  const cityBg = (config && config.ASSETS && config.ASSETS.CITY_BG) || 'assets/city_ruins_bg-png.webp';")
    a("  return SECTORS.map((s) => ({")
    a("    id: s.id, bounds: s.bounds, yLevel: s.yLevel, theme: s.theme,")
    a("    bg: s.id === 'OVERWORLD_CITY' ? cityBg : s.bg,")
    a("    fogColor: s.fogColor, fogDensity: s.fogDensity, layout: s.layout, display: s.display,")
    a("  }));")
    a("}")
    a("")
    a("export function layoutAt(region, pos) {")
    a("  if (!region) return LAYOUTS.OPEN_FIELD;")
    a("  if (region.id === 'OVERWORLD_CITY' && pos) {")
    a("    const d = Math.hypot(pos.x || 0, pos.z || 0);")
    a("    if (d > 900 && d < 1400) return LAYOUTS.RING;")
    a("    if (Math.abs(pos.x) > 1100 || Math.abs(pos.z) > 1100) return LAYOUTS.CORRIDOR;")
    a("  }")
    a("  if (region.id === 'HIVE_NEST' && pos) {")
    a("    const d = Math.hypot((pos.x || 0) - 3000, (pos.z || 0) - 3000);")
    a("    if (d < 450) return LAYOUTS.CHAMBER;")
    a("    return LAYOUTS.RING;")
    a("  }")
    a("  return LAYOUTS[region.layout] || LAYOUTS.OPEN_FIELD;")
    a("}")
    a("")
    a("export function heightBias(layout, x, z) {")
    a("  if (!layout) return 0;")
    a("  const id = layout.id;")
    a("  switch (id) {")
    a("    case 'RAVINE': { const n = Math.sin(x * 0.006 + Math.cos(z * 0.006) * 2); return Math.max(0, 1 - Math.abs(n) * 8) * -45; }")
    a("    case 'RIDGELINE': return Math.sin(x * 0.01) * 25 + Math.abs(Math.sin(z * 0.008)) * 15;")
    a("    case 'CHAMBER': return -Math.sin(Math.hypot(x - 3000, z - 3000) * 0.02) * 20;")
    a("    case 'MARSH': return Math.sin(x * 0.03) * Math.cos(z * 0.03) * 8 - 10;")
    a("    case 'CORRIDOR': return Math.abs(Math.sin(z * 0.02)) * 12;")
    a("    case 'RING': return Math.sin(Math.hypot(x, z) * 0.015) * 10;")
    a("    case 'SPIRAL': return Math.sin(Math.atan2(z, x) * 3 + Math.hypot(x, z) * 0.01) * 18;")
    a("    case 'HONEYCOMB': return (Math.abs(Math.sin(x * 0.02)) + Math.abs(Math.sin(z * 0.02))) * 8;")
    a("    case 'STACK': return Math.floor((Math.sin(x * 0.008) + 1) * 2) * 12;")
    a("    case 'FUNNEL': return -Math.hypot(x % 800 - 400, z % 800 - 400) * 0.04;")
    a("    case 'SWITCHBACK': return Math.sin(x * 0.02) * 20 * (Math.sin(z * 0.004) > 0 ? 1 : -1);")
    a("    case 'DELTA': return Math.sin(x * 0.004) * 10 - Math.abs(z % 400 - 200) * 0.04;")
    a("    case 'CRATER': return -Math.max(0, 40 - Math.hypot(x % 600 - 300, z % 600 - 300) * 0.2);")
    a("    case 'ARCHIPELAGO': return (Math.sin(x * 0.01) * Math.sin(z * 0.01) > 0.3) ? 12 : -8;")
    a("    case 'PIPE': return Math.abs(Math.sin(z * 0.03)) * 6;")
    a("    case 'GALLERY': return Math.sin(x * 0.015) * 14;")
    a("    case 'NEST': return -Math.sin(Math.hypot(x, z) * 0.012) * 16;")
    a("    case 'FAULT': return (Math.sin(x * 0.003 + z * 0.003) > 0.7) ? -30 : 8;")
    a("    case 'TERRACE': return Math.floor((z * 0.01) % 4) * 10;")
    a("    case 'MAZE': return (Math.sin(x * 0.04) * Math.sin(z * 0.04) > 0) ? 14 : 0;")
    a("    case 'BOWL': return Math.hypot(x % 1000 - 500, z % 1000 - 500) * -0.03;")
    a("    case 'SPINE': return Math.abs(Math.sin(x * 0.008)) * 22;")
    a("    case 'CISTERN': return -18 + Math.sin(x * 0.02) * 4;")
    a("    case 'VENT_FIELD': return (Math.sin(x * 0.05) * Math.cos(z * 0.05) > 0.6) ? 16 : 0;")
    a("    case 'ORIFICE': return -Math.sin(Math.hypot(x, z) * 0.025) * 24;")
    a("    case 'ANNULUS': return Math.sin(Math.hypot(x, z) * 0.012) * 12;")
    a("    case 'BRAID': return Math.sin(x * 0.02) * Math.cos(z * 0.01) * 14;")
    a("    case 'CANYON': return Math.max(0, 1 - Math.abs(Math.sin(x * 0.005)) * 6) * -40;")
    a("    case 'CLEFT': return Math.abs(Math.sin(x * 0.03)) * -18;")
    a("    case 'COLONNADE': return (Math.sin(x * 0.04) > 0.4) ? 16 : 0;")
    a("    case 'CONCOURSE': return Math.sin(z * 0.008) * 6;")
    a("    case 'CULVERT': return Math.abs(Math.sin(z * 0.025)) * -14;")
    a("    case 'DIKE': return Math.abs(Math.sin(x * 0.006)) * 18;")
    a("    case 'ESKER': return Math.sin(x * 0.004 + z * 0.004) * 12;")
    a("    case 'FISSURE': return (Math.sin(x * 0.02) * Math.sin(z * 0.02) > 0.5) ? -22 : 4;")
    a("    case 'FORD': return -6 + Math.sin(x * 0.01) * 4;")
    a("    case 'GROTTO': return -Math.sin(Math.hypot(x % 700 - 350, z % 700 - 350) * 0.03) * 22;")
    a("    case 'GULCH': return Math.max(0, 1 - Math.abs(Math.sin(z * 0.007)) * 8) * -28;")
    a("    case 'HARBOR': return Math.min(0, Math.sin(x * 0.003) * 16 - 8);")
    a("    case 'KNOLL': return Math.max(0, Math.sin(x * 0.008) * Math.cos(z * 0.008)) * 20;")
    a("    case 'LAGOON': return -8 + Math.sin(x * 0.02) * Math.cos(z * 0.02) * 6;")
    a("    case 'MEANDER': return Math.sin(x * 0.006 + Math.sin(z * 0.01)) * 10;")
    a("    case 'MESA': return (Math.sin(x * 0.005) * Math.sin(z * 0.005) > 0.2) ? 18 : -4;")
    a("    case 'MORAINE': return Math.abs(Math.sin(x * 0.012)) * 10;")
    a("    case 'OXBOW': return Math.sin(Math.hypot(x % 500 - 250, z % 500 - 250) * 0.02) * -10;")
    a("    case 'PASS': return Math.abs(z % 800 - 400) * -0.03;")
    a("    case 'QUARRY': return -12 + Math.abs(Math.sin(x * 0.02)) * 8;")
    a("    case 'REEF_FLAT': return Math.sin(x * 0.03) * Math.cos(z * 0.03) * 5;")
    a("    case 'SADDLE': return -Math.abs(Math.sin(x * 0.008)) * 10;")
    a("    case 'SCARP': return (Math.sin(x * 0.004) > 0) ? 20 : -8;")
    a("    case 'SLUICE': return Math.abs(Math.sin(z * 0.04)) * -12;")
    a("    case 'SPIT': return Math.sin(z * 0.01) * 8;")
    a("    case 'TALUS': return Math.abs(Math.sin(x * 0.015)) * 14;")
    a("    case 'THALWEG': return Math.max(0, 1 - Math.abs(Math.sin(x * 0.004 + z * 0.004)) * 10) * -32;")
    a("    case 'WADI': return Math.sin(x * 0.007) * -12;")
    a("    case 'WEIR': return (Math.abs(Math.sin(z * 0.02)) > 0.7) ? 10 : -6;")
    a("    case 'EYOT': return Math.max(0, Math.sin(x * 0.01) * Math.sin(z * 0.01)) * 14;")
    a("    default: return 0;")
    a("  }")
    a("}")
    a("")
    a("export function rosterFor(sectorId) {")
    a("  const s = getSector(sectorId);")
    a("  const theme = s.theme;")
    a("  const ids = Object.keys(TAXA).filter((k) => !TAXA[k].boss);")
    a("  const themed = ids.filter((k) => k.includes(theme) || (TAXA[k].asset || '').includes(theme.toLowerCase()));")
    a("  const pool = themed.length >= 8 ? themed : ids;")
    a("  // always mix in a few classics so the original loop still sings")
    a("  const classics = ['WASP', 'MANTIS', 'DRAGONFLY', 'BEETLE', 'SWARMER', 'PARASITE', 'SCORPION', 'MORTAR'];")
    a("  return Array.from(new Set(classics.concat(pool))).slice(0, 28);")
    a("}")
    a("")
    a("export function pickType(regionId, wave, layoutId) {")
    a("  const pool = rosterFor(regionId);")
    a("  if (wave >= 8 && Math.random() < 0.35) {")
    a("    const start = Math.floor(pool.length * 0.55);")
    a("    return pool[start + Math.floor(Math.random() * (pool.length - start))];")
    a("  }")
    a("  if (layoutId === 'CHAMBER' && Math.random() < 0.25) {")
    a("    const heavies = pool.filter((t) => /BEETLE|GUARD|RAM|QUEEN|TITAN|HOST|COLOSS|EMPRESS/.test(t));")
    a("    if (heavies.length) return heavies[Math.floor(Math.random() * heavies.length)];")
    a("  }")
    a("  return pool[Math.floor(Math.random() * pool.length)];")
    a("}")
    a("")
    a("export function hiddenEggFor(regionId) {")
    a("  const map = { OVERWORLD_CITY: 'TERRAIN_BREAKER', THE_OUTPOST: 'OVERPRESSURE', THE_CAVERNS: 'ACIDIC_BLOOD', THE_PEAKS: 'FLIGHT_STABILIZERS', HIVE_NEST: 'CHRONO_STUTTER' };")
    a("  if (map[regionId]) return map[regionId];")
    a("  const egg = EGGS.find((e) => e.region === regionId && e.kind === 'LOCATION');")
    a("  return egg ? 'LUCKY_SPIRACLE' : null;")
    a("}")
    a("")
    a("if (typeof window !== 'undefined') {")
    a("  window.EXODUS = { VERSION: EXODUS_VERSION, SECTORS, LAYOUTS, TAXA, OBJECTIVES, EGGS, PLOT_STAGES, getTaxon, buildRegions, layoutAt, heightBias, pickType, sectorIndex, SECTOR_COUNT, worldBounds, getSector, GRID_COLS, GRID_ROWS, EXODUS_VERSION };")
    a("}")
    a("")
    return "\n".join(L)


def write_csvs(sectors, taxa, plot, objectives, pickups, eggs):
    os.makedirs(UE, exist_ok=True)
    with open(os.path.join(UE, "SpiracleSectors.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["Name", "SectorId", "DisplayName", "Theme", "LayoutId", "YLevel", "FogDensity"])
        for s in sectors:
            w.writerow([s["id"][:20], s["id"], s["display"], s["theme"], s["layout"], s["y"], s["dens"]])
    with open(os.path.join(UE, "SpiracleEnemies.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["Name", "TypeId", "MaxHealth", "Speed", "ChitinReward", "bElite", "bBoss", "PreferredSector"])
        for tid, t in taxa.items():
            if len(t) == 10 and t[0] == tid:
                _, asset, sx, sy, color, bullet, hp, speed, flags, ground = t
            elif t[0] == tid:
                _, asset, sx, sy, color, bullet, hp, speed, flags, ground = t
            else:
                continue
            elite = 1 if "elite" in flags else 0
            boss = 1 if "boss" in flags else 0
            chitin = 2500 if boss else (50 if elite else 10)
            w.writerow([tid[:28], tid, hp, speed, chitin, elite, boss, ""])
    with open(os.path.join(UE, "SpiracleStages.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["Name", "Stage", "DisplayName", "SpawnMult", "ObjectiveCount"])
        for i, p in enumerate(plot, 1):
            w.writerow([f"S{i}", i, p["title"][:40], round(1.0 + (i - 1) * 0.03, 2), min(64, 4 + i)])
    with open(os.path.join(UE, "SpiracleAchievements.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["Name", "AchievementId", "Title", "Description", "Threshold"])
        rows = [
            ("Chitin1K", "ACH_CHITIN_1K", "First Harvest", "Collect 1000 chitin", 1000),
            ("Chitin10K", "ACH_CHITIN_10K", "Exterminator", "Collect 10000 chitin", 10000),
            ("Chitin50K", "ACH_CHITIN_50K", "Cordon Accountant", "Collect 50000 chitin", 50000),
            ("Sectors72", "ACH_SECTORS", "Full Cartography", "Visit all 72 sectors", 72),
            ("Mastery3", "ACH_MASTERY", "Tracheal Master", "Earn SPIRACLE MASTERY stars", 3),
            ("Eggs48", "ACH_EGGS", "Hidden Doctrine", "Trigger 24 hidden discoveries", 24),
            ("Bosses16", "ACH_BOSSES", "Incineration Record", "Defeat 16 named HMBT engines", 16),
            ("Polyglot", "ACH_KERNEL", "Kernel Whistle", "A grafted language answered in combat", 1),
        ]
        for r in rows:
            w.writerow(r)
    with open(os.path.join(UE, "SpiracleLayouts.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["Name", "LayoutId", "Code", "Density", "PropMult", "SpawnRadius", "SpawnMultX100"])
        for i, (lid, dens, prop, rad, spawn) in enumerate(LAYOUTS):
            w.writerow([lid[:28], lid, i, dens, prop, rad, spawn])
    with open(os.path.join(UE, "SpiracleObjectives.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["Name", "Label", "X", "Z", "BossType", "SectorId"])
        for i, o in enumerate(objectives):
            w.writerow([f"OBJ_{i+1:02d}", o["label"], o["x"], o["z"], o["boss"], o.get("sector", "")])
    with open(os.path.join(UE, "SpiraclePickups.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["Name", "TypeId", "Label", "ColorHex"])
        for pid, color, label, _effect in pickups:
            w.writerow([pid[:28], pid, label, f"{color:06X}"])
    with open(os.path.join(UE, "SpiracleEggs.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["Name", "EggId", "Kind", "Title", "Region", "X", "Z"])
        for e in eggs:
            w.writerow([e["id"][:28], e["id"], e["kind"], e["title"], e.get("region", ""), e.get("x", ""), e.get("z", "")])


def main():
    sectors = build_sectors()
    taxa = build_taxa()
    objectives = build_objectives(sectors)
    pickups = build_pickups()
    eggs = build_eggs()
    plot = build_plot(objectives)
    js = emit_js(sectors, taxa, objectives, pickups, eggs, plot)
    dest = os.path.join(LIVE, "ExodusCatalog.js")
    with open(dest, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(js)
    write_csvs(sectors, taxa, plot, objectives, pickups, eggs)
    print(f"sectors {len(sectors)}")
    print(f"taxa {len(taxa)}")
    print(f"objectives {len(objectives)}")
    print(f"pickups {len(pickups)}")
    print(f"eggs {len(eggs)}")
    print(f"plot {len(plot)}")
    print(f"layouts {len(LAYOUTS)}")
    print(f"wrote {dest} ({len(js.splitlines())} lines)")


if __name__ == "__main__":
    main()
