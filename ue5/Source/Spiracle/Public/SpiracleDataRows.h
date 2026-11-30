#pragma once
#include "CoreMinimal.h"
#include "Engine/DataTable.h"
#include "SpiracleDataRows.generated.h"

USTRUCT(BlueprintType)
struct FSpiracleSectorRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName SectorId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText DisplayName;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName Theme;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName LayoutId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float YLevel = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float FogDensity = 0.01f;
};

USTRUCT(BlueprintType)
struct FSpiracleEnemyRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName TypeId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 MaxHealth = 100;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Speed = 15.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 ChitinReward = 10;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) uint8 bElite : 1;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) uint8 bBoss : 1;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName PreferredSector;
};

USTRUCT(BlueprintType)
struct FSpiracleStageRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Stage = 1;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText DisplayName;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float SpawnMult = 1.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 ObjectiveCount = 4;
};

USTRUCT(BlueprintType)
struct FSpiracleAchievementRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName AchievementId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText Title;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText Description;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Threshold = 0;
};

USTRUCT(BlueprintType)
struct FSpiracleLayoutRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName LayoutId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Code = 0;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Density = 1.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float PropMult = 1.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float SpawnRadius = 90.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 SpawnMultX100 = 100;
};

USTRUCT(BlueprintType)
struct FSpiracleObjectiveRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName Label;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float X = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Z = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName BossType;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName SectorId;
};

USTRUCT(BlueprintType)
struct FSpiraclePickupRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName TypeId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText Label;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FString ColorHex;
};

USTRUCT(BlueprintType)
struct FSpiracleEggRow : public FTableRowBase
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName EggId;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName Kind;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText Title;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) FName Region;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float X = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float Z = 0.f;
};
