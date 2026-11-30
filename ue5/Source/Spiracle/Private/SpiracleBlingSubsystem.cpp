#include "SpiracleBlingSubsystem.h"
TArray<FName> USpiracleBlingSubsystem::GetCueCatalog() const
{
	return {
		FName("GameplayCue.Spiracle.Hit.Chitin"),
		FName("GameplayCue.Spiracle.Hit.Elite"),
		FName("GameplayCue.Spiracle.Boss.ShieldBreak"),
		FName("GameplayCue.Spiracle.Vent.Pulse"),
		FName("GameplayCue.Spiracle.Sector.Banner"),
		FName("Niagara.Spiracle.SwarmBurst"),
		FName("Niagara.Spiracle.MarshSpore"),
		FName("Niagara.Spiracle.PeakWind"),
		FName("Niagara.Spiracle.AmberResin"),
		FName("Niagara.Spiracle.SaltBloom"),
		FName("Niagara.Spiracle.FungalSpore"),
		FName("Niagara.Spiracle.TrachealVapor"),
		FName("Niagara.Spiracle.GlassShard"),
		FName("Niagara.Spiracle.AshFall"),
		FName("Niagara.Spiracle.HemolymphSpray"),
		FName("Niagara.Spiracle.NeonArc"),
		FName("GameplayCue.Spiracle.Egg.Discovery"),
		FName("GameplayCue.Spiracle.Pickup.Gland"),
	};
}
void USpiracleBlingSubsystem::PlayCue(FName CueName, FVector Location)
{
	UE_LOG(LogTemp, Verbose, TEXT("Bling %s @ %s"), *CueName.ToString(), *Location.ToCompactString());
}
