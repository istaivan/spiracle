#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "SpiracleRaidSubsystem.generated.h"
UCLASS()
class SPIRACLE_API USpiracleRaidSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 StartChitin() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 MasteryStars(int32 Chitin, int32 Stage, int32 Wave, int32 Win) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 HmbtChitinReward(int32 IsElite, int32 IsBoss) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 SectorCount() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 LayoutCount() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 LayoutSpawnMultX100(int32 LayoutCode) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 SpawnCount(int32 Wave, int32 RegionCode, int32 LayoutCode, int32 IntensityX100) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 ObjectiveCount() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 PlotStages() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 EggCount() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 Mix(int32 Seed, int32 A, int32 B) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 ChunkHash(int32 Cx, int32 Cz, int32 Seed) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 SectorIndex(int32 XMeters, int32 ZMeters) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 SectorCol(int32 XMeters) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 SectorRow(int32 ZMeters) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 OxygenAfterTick(int32 OxX1000, int32 RateX1000, int32 DtMs, int32 AltitudeM, int32 Theme) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 OxygenThemeMultX100(int32 Theme) const;
	// --- v5.52 THE BELT LAW ---
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 TheatreBelt(int32 TheatreIndex) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 TheatreO2X100(int32 TheatreIndex) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 BeltDrainX100(int32 TheatreIndex) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") bool BeltNeedsRecycler(int32 TheatreIndex) const;
	UFUNCTION(BlueprintCallable, Category="Spiracle") int32 OxygenAfterTickBelt(int32 OxX1000, int32 RateX1000, int32 DtMs, int32 AltitudeM, int32 Theme, int32 TheatreIndex) const;
};
