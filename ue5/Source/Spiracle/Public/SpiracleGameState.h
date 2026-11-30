#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "SpiracleGameState.generated.h"
UCLASS()
class SPIRACLE_API ASpiracleGameState : public AGameStateBase
{
	GENERATED_BODY()
public:
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 Chitin = 0;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 Stage = 1;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 Wave = 1;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 SectorIndex = 0;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 MasteryStars = 1;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 SectorCount = 72;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 LayoutCount = 64;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 ObjectiveCount = 64;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 PlotStages = 32;
	UPROPERTY(BlueprintReadOnly, Category="Spiracle") int32 EggCount = 48;

	UFUNCTION(BlueprintCallable, Category="Spiracle") void RefreshFromKernel();
};
