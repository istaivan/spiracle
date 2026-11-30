#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "SpiraclePlayerPawn.generated.h"
class UCameraComponent;
class USpringArmComponent;
class USpiracleSwarmComponent;
UCLASS()
class SPIRACLE_API ASpiraclePlayerPawn : public APawn
{
	GENERATED_BODY()
public:
	ASpiraclePlayerPawn();
	virtual void Tick(float DeltaTime) override;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<USpringArmComponent> SpringArm;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UCameraComponent> Camera;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<USpiracleSwarmComponent> Swarm;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Spiracle") float MoveSpeed = 800.f;
protected:
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	void MoveForward(float V);
	void MoveRight(float V);
	FVector2D MoveInput;
};
