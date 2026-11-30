#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "SpiraclePlatformSubsystem.generated.h"
UENUM(BlueprintType)
enum class ESpiracleBackend : uint8 { None, Steam, GooglePlay };
UCLASS()
class SPIRACLE_API USpiraclePlatformSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	UPROPERTY(EditAnywhere, BlueprintReadWrite) ESpiracleBackend Backend = ESpiracleBackend::None;
	UFUNCTION(BlueprintCallable, Category="Spiracle|Platform") void SetBackend(ESpiracleBackend InBackend) { Backend = InBackend; }
	UFUNCTION(BlueprintCallable, Category="Spiracle|Platform") bool UnlockAchievement(FName AchievementId);
	UFUNCTION(BlueprintCallable, Category="Spiracle|Platform") void SaveRun(int32 Chitin, int32 Stage, int32 Stars);
};
