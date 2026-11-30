# Spiracle UE5 FLAGSHIP remaster spine (v5.10)

Meaty-class store path for SPIRACLE: THE TRACHEAL EXODUS.

## Framework
- `ASpiracleGameMode` / `ASpiracleGameState` / `ASpiraclePlayerController` / `ASpiraclePlayerPawn`
- `USpiracleSwarmComponent` — SoA enemy buffer (1024), LOD tick, kernel spawn counts
- `USpiracleRaidSubsystem` — dual-path kernel (72 theatres, 64 layouts, cadastre, mix)
- `USpiraclePlatformSubsystem` — Steam / Google Play backend switch + ach/save stubs
- `USpiracleBlingSubsystem` — Niagara / GameplayCue catalog (theme cues)

## DataTables (`ue5/datatables/`)
- SpiracleSectors.csv — **72 theatres**
- SpiracleEnemies.csv — ~600 HMBT types
- SpiracleStages.csv — 32 plot stages
- SpiracleLayouts.csv — **64 archetypes**
- SpiracleObjectives.csv — 64
- SpiraclePickups.csv — glands and harvest
- SpiracleEggs.csv — 48 hidden discoveries
- SpiracleAchievements.csv

## Authoring checklist
1. Import CSVs as DataTables using `FSpiracle*Row` structs
2. Create Niagara systems named in Bling catalog
3. Bind Enhanced Input MoveForward/MoveRight (or IMC)
4. Package Android `com.dps.spiracle` / Steam app id when ready
5. Call `ASpiracleGameState::RefreshFromKernel()` on begin play so Blueprint sees catalog counts

## Web twin
`ExodusCatalog.js` + `HmbtRoster.js` + `HmbtSpatial.js` + `polyglot.js` — content parity source of truth.

Coordinate convention: `docs/ue5_mapping.md`.
