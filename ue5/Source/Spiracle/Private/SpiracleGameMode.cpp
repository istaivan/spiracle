#include "SpiracleGameMode.h"
#include "SpiracleGameState.h"
#include "SpiraclePlayerController.h"
#include "SpiraclePlayerPawn.h"
ASpiracleGameMode::ASpiracleGameMode() {
	GameStateClass = ASpiracleGameState::StaticClass();
	PlayerControllerClass = ASpiraclePlayerController::StaticClass();
	DefaultPawnClass = ASpiraclePlayerPawn::StaticClass();
}
