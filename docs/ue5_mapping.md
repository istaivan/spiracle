# Web → UE5 mapping — SPIRACLE

Coordinate convention (Three.js Y-up metres → UE cm):

```
X_ue = x_m * 100
Y_ue = z_m * 100   // forward
Z_ue = y_m * 100   // up
```

| Web | UE5 |
|---|---|
| `GameManager` / `main.js` | `ASpiracleGameMode` / `ASpiracleGameState` / `ASpiraclePlayerController` |
| `Player.js` | `ASpiraclePlayerPawn` |
| `HmbtSpatial.js` + Zig LOD | `USpiracleSwarmComponent` SoA buffer |
| `spiracle-kernel.js` / `tools/wasm/spiracle_kernel.c` | `ue5/Source/Spiracle/Private/spiracle_kernel.c` + `USpiracleRaidSubsystem` |
| `ExodusCatalog.js` sectors | `SpiracleSectors.csv` / `FSpiracleSectorRow` |
| taxa | `SpiracleEnemies.csv` / `FSpiracleEnemyRow` |
| plot stages | `SpiracleStages.csv` / `FSpiracleStageRow` |
| layouts | `SpiracleLayouts.csv` / `FSpiracleLayoutRow` |
| objectives | `SpiracleObjectives.csv` / `FSpiracleObjectiveRow` |
| pickups | `SpiraclePickups.csv` / `FSpiraclePickupRow` |
| eggs | `SpiracleEggs.csv` / `FSpiracleEggRow` |
| achievements | `SpiracleAchievements.csv` |
| Odin cadastre | `spiracle_sector_index` on the C kernel |
| WAT / JS mix | `spiracle_mix` / `spiracle_chunk_hash` |
| C millioxygen tick | `spiracle_oxygen_after_tick` / `OxygenAfterTick` |
| Odin belt law (8 belts × 9) | `spiracle_theatre_belt` / `spiracle_theatre_o2_x100` / `spiracle_belt_drain_x100` / `spiracle_belt_needs_recycler` → `TheatreBelt` / `TheatreO2X100` / `BeltDrainX100` / `BeltNeedsRecycler` |
| belt-aware oxygen tick | `spiracle_oxygen_after_tick_belt` / `OxygenAfterTickBelt` |
| D CONPLAN verb per layout | `conplan_layout_class` / `conplan_preferred_form` (wasm only; UE5 reads `SpiracleLayouts.csv`) |
| VFX names | `USpiracleBlingSubsystem` cue catalog |
| Steam / Play | `USpiraclePlatformSubsystem` stubs |

Stable IDs: sector `OVERWORLD_CITY` etc. never rename. New theatres are additive.

## L3 receipt

`ue5/BUILD_RECEIPT_L3.txt` — `UnrealEditor-Spiracle.dll` rebuilt
**2026-09-04 19:47:50Z** for v5.52, engine UE 5.8, Development / Win64,
via `tools/ubt_build.ps1` (which now passes `-NoUBA -MaxParallelActions=2`;
the editor target livelocks under Unreal Build Accelerator on this machine).
The dll is newer than every file under `ue5/Source/`, so the belt-law exports
are live in the editor. Authored C++ is not a build; the receipt is.
