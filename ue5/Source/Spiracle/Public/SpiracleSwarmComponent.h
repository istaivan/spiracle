#pragma once
#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "SpiracleSwarmComponent.generated.h"

/** Structure-of-arrays HMBT swarm buffer — dual-path friendly, Steam/Play scale. */
UCLASS(ClassGroup=(Spiracle), meta=(BlueprintSpawnableComponent))
class SPIRACLE_API USpiracleSwarmComponent : public UActorComponent
{
	GENERATED_BODY()
public:
	USpiracleSwarmComponent();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	int32 MaxEnemies = 1024;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	float CellSize = 80.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Swarm")
	float FullAiDistance = 120.f;

	UFUNCTION(BlueprintCallable, Category="Swarm")
	int32 GetAliveCount() const { return AliveCount; }

	UFUNCTION(BlueprintCallable, Category="Swarm")
	void ResetSwarm();

	UFUNCTION(BlueprintCallable, Category="Swarm")
	int32 SpawnEnemy(int32 TypeCode, FVector Location, int32 MaxHealth);

	UFUNCTION(BlueprintCallable, Category="Swarm")
	void TickSwarm(float DeltaTime, FVector PlayerLocation);

	UFUNCTION(BlueprintCallable, Category="Swarm")
	int32 ComputeSpawnCount(int32 Wave, int32 RegionCode, int32 LayoutCode, int32 IntensityX100) const;

protected:
	virtual void BeginPlay() override;

	TArray<FVector> Pos;
	TArray<FVector> Vel;
	TArray<int32> Health;
	TArray<int32> TypeCode;
	TArray<uint8> Alive;
	int32 AliveCount = 0;
};
