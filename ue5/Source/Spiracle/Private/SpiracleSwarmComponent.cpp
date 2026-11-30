#include "SpiracleSwarmComponent.h"
#include "SpiracleKernel.h"

USpiracleSwarmComponent::USpiracleSwarmComponent()
{
	PrimaryComponentTick.bCanEverTick = false;
	CellSize = (float)spiracle_spatial_cell();
	FullAiDistance = (float)spiracle_full_ai_dist();
}

void USpiracleSwarmComponent::BeginPlay()
{
	Super::BeginPlay();
	ResetSwarm();
}

void USpiracleSwarmComponent::ResetSwarm()
{
	Pos.SetNum(MaxEnemies);
	Vel.SetNum(MaxEnemies);
	Health.SetNum(MaxEnemies);
	TypeCode.SetNum(MaxEnemies);
	Alive.SetNum(MaxEnemies);
	for (int32 i = 0; i < MaxEnemies; ++i) Alive[i] = 0;
	AliveCount = 0;
}

int32 USpiracleSwarmComponent::SpawnEnemy(int32 TypeCodeIn, FVector Location, int32 MaxHealthIn)
{
	for (int32 i = 0; i < MaxEnemies; ++i)
	{
		if (!Alive[i])
		{
			Alive[i] = 1;
			Pos[i] = Location;
			Vel[i] = FVector::ZeroVector;
			Health[i] = FMath::Max(1, MaxHealthIn);
			TypeCode[i] = TypeCodeIn;
			++AliveCount;
			return i;
		}
	}
	return INDEX_NONE;
}

void USpiracleSwarmComponent::TickSwarm(float DeltaTime, FVector PlayerLocation)
{
	const float FullD2 = FullAiDistance * FullAiDistance;
	const float FarD2 = (FullAiDistance * 3.f) * (FullAiDistance * 3.f);
	for (int32 i = 0; i < MaxEnemies; ++i)
	{
		if (!Alive[i]) continue;
		const FVector ToPlayer = PlayerLocation - Pos[i];
		const float D2 = ToPlayer.SizeSquared();
		// LOD: far units step less aggressively (SoA friendly)
		float Step = DeltaTime;
		if (D2 > FarD2) Step *= 0.25f;
		else if (D2 > FullD2) Step *= 0.5f;
		const FVector Dir = ToPlayer.GetSafeNormal();
		Pos[i] += Dir * 400.f * Step; // placeholder pursuit; UE authoring replaces with BT/EQS
		if (Health[i] <= 0)
		{
			Alive[i] = 0;
			--AliveCount;
		}
	}
}

int32 USpiracleSwarmComponent::ComputeSpawnCount(int32 Wave, int32 RegionCode, int32 LayoutCode, int32 IntensityX100) const
{
	return (int32)spiracle_spawn_count(
		(unsigned)FMath::Max(0, Wave),
		(unsigned)FMath::Max(0, RegionCode),
		(unsigned)FMath::Max(0, LayoutCode),
		(unsigned)FMath::Max(0, IntensityX100));
}
