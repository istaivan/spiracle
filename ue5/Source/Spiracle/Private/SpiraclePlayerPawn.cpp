#include "SpiraclePlayerPawn.h"
#include "SpiracleSwarmComponent.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Components/InputComponent.h"
#include "GameFramework/FloatingPawnMovement.h"

ASpiraclePlayerPawn::ASpiraclePlayerPawn()
{
	PrimaryActorTick.bCanEverTick = true;
	USceneComponent* Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;
	SpringArm = CreateDefaultSubobject<USpringArmComponent>(TEXT("SpringArm"));
	SpringArm->SetupAttachment(RootComponent);
	SpringArm->TargetArmLength = 600.f;
	SpringArm->bUsePawnControlRotation = true;
	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(SpringArm);
	Swarm = CreateDefaultSubobject<USpiracleSwarmComponent>(TEXT("Swarm"));
	CreateDefaultSubobject<UFloatingPawnMovement>(TEXT("Movement"));
}

void ASpiraclePlayerPawn::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);
	const FRotator Yaw(0.f, GetControlRotation().Yaw, 0.f);
	const FVector Fwd = FRotationMatrix(Yaw).GetUnitAxis(EAxis::X);
	const FVector Right = FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y);
	AddActorWorldOffset((Fwd * MoveInput.Y + Right * MoveInput.X) * MoveSpeed * DeltaTime, true);
	if (Swarm) Swarm->TickSwarm(DeltaTime, GetActorLocation());
}

void ASpiraclePlayerPawn::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	PlayerInputComponent->BindAxis("MoveForward", this, &ASpiraclePlayerPawn::MoveForward);
	PlayerInputComponent->BindAxis("MoveRight", this, &ASpiraclePlayerPawn::MoveRight);
}

void ASpiraclePlayerPawn::MoveForward(float V) { MoveInput.Y = V; }
void ASpiraclePlayerPawn::MoveRight(float V) { MoveInput.X = V; }
