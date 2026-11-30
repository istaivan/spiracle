#include "SpiraclePlatformSubsystem.h"
bool USpiraclePlatformSubsystem::UnlockAchievement(FName AchievementId)
{
	// Steam/Play stub — wire OnlineSubsystem at ship
	UE_LOG(LogTemp, Log, TEXT("Spiracle ach unlock: %s backend=%d"), *AchievementId.ToString(), (int32)Backend);
	return true;
}
void USpiraclePlatformSubsystem::SaveRun(int32 Chitin, int32 Stage, int32 Stars)
{
	UE_LOG(LogTemp, Log, TEXT("Spiracle save chitin=%d stage=%d stars=%d"), Chitin, Stage, Stars);
}
