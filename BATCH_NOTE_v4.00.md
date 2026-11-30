# Spiracle: The Tracheal Exodus — v4.00 FLAGSHIP (2026-07-22)

**Prior:** 3.50 → **4.00** (Meaty-class content + UE5 optimization)

## Why
Spiracle was already ~90% Meaty-tier. This pass finishes the map/enemy surface
and mirrors Meaty's Steam/Play UE5 spine.

## Web content
- **9 sectors** (was 5): +WEST_SILO, SOUTH_MARSH, NW_YARD, SE_CREST
- **8 layout archetypes**: open, corridor, ring, chamber, ridgeline, ravine, yard, marsh
- **8 objectives** (was 4)
- **15 new HMBT taxa** (pheromone scout, queen guard, chitin ram, alpine wasp, …)
- Formation spawns (pair/triad/wedge/ring/column) layout-aware
- **HmbtSpatial** update culling (SoA-friendly distance LOD)
- **HP preserve fix** — type-branch maxHealth no longer wiped to 100

## UE5 FLAGSHIP
GameMode/State/PC/Pawn · Swarm SoA component · Platform · Bling · DataTables · kernel dual-path

## Ship
`spiracle-v4_00-itch.zip` / `_FULL.zip` · L3 `UnrealEditor-Spiracle.dll`
