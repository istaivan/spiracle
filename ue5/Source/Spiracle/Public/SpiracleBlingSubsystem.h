#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "SpiracleBlingSubsystem.generated.h"
UCLASS()
class SPIRACLE_API USpiracleBlingSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	/** Niagara / GameplayCue name catalog for HMBT hits, vents, bosses */
	UFUNCTION(BlueprintCallable, Category="Spiracle|Bling") TArray<FName> GetCueCatalog() const;
	UFUNCTION(BlueprintCallable, Category="Spiracle|Bling") void PlayCue(FName CueName, FVector Location);
};
