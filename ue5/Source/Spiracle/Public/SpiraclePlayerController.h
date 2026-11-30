#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "SpiraclePlayerController.generated.h"
UCLASS()
class SPIRACLE_API ASpiraclePlayerController : public APlayerController
{
	GENERATED_BODY()
public:
	ASpiraclePlayerController();
	virtual void SetupInputComponent() override;
};
