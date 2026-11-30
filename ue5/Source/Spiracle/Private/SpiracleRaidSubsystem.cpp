#include "SpiracleRaidSubsystem.h"
#include "SpiracleKernel.h"
int32 USpiracleRaidSubsystem::StartChitin() const { return (int32)spiracle_start_chitin(); }
int32 USpiracleRaidSubsystem::MasteryStars(int32 Chitin, int32 Stage, int32 Wave, int32 Win) const {
	return (int32)spiracle_mastery_stars((unsigned)FMath::Max(0,Chitin),(unsigned)FMath::Max(0,Stage),
		(unsigned)FMath::Max(0,Wave),(unsigned)FMath::Max(0,Win)); }
int32 USpiracleRaidSubsystem::HmbtChitinReward(int32 IsElite, int32 IsBoss) const {
	return (int32)spiracle_hmbt_chitin_reward((unsigned)FMath::Max(0,IsElite),(unsigned)FMath::Max(0,IsBoss)); }
int32 USpiracleRaidSubsystem::SectorCount() const { return (int32)spiracle_sector_count(); }
int32 USpiracleRaidSubsystem::LayoutCount() const { return (int32)spiracle_layout_count(); }
int32 USpiracleRaidSubsystem::LayoutSpawnMultX100(int32 LayoutCode) const {
	return (int32)spiracle_layout_spawn_mult_x100((unsigned)FMath::Max(0,LayoutCode)); }
int32 USpiracleRaidSubsystem::SpawnCount(int32 Wave, int32 RegionCode, int32 LayoutCode, int32 IntensityX100) const {
	return (int32)spiracle_spawn_count((unsigned)FMath::Max(0,Wave),(unsigned)FMath::Max(0,RegionCode),
		(unsigned)FMath::Max(0,LayoutCode),(unsigned)FMath::Max(0,IntensityX100)); }
int32 USpiracleRaidSubsystem::ObjectiveCount() const { return (int32)spiracle_objective_count(); }
int32 USpiracleRaidSubsystem::PlotStages() const { return (int32)spiracle_plot_stages(); }
int32 USpiracleRaidSubsystem::EggCount() const { return (int32)spiracle_egg_count(); }
int32 USpiracleRaidSubsystem::Mix(int32 Seed, int32 A, int32 B) const {
	return (int32)spiracle_mix((unsigned)Seed, (unsigned)A, (unsigned)B); }
int32 USpiracleRaidSubsystem::ChunkHash(int32 Cx, int32 Cz, int32 Seed) const {
	return (int32)spiracle_chunk_hash((unsigned)Cx, (unsigned)Cz, (unsigned)Seed); }
int32 USpiracleRaidSubsystem::SectorIndex(int32 XMeters, int32 ZMeters) const {
	return spiracle_sector_index(XMeters, ZMeters); }
int32 USpiracleRaidSubsystem::SectorCol(int32 XMeters) const { return spiracle_sector_col(XMeters); }
int32 USpiracleRaidSubsystem::SectorRow(int32 ZMeters) const { return spiracle_sector_row(ZMeters); }
int32 USpiracleRaidSubsystem::OxygenAfterTick(int32 OxX1000, int32 RateX1000, int32 DtMs, int32 AltitudeM, int32 Theme) const {
	return (int32)spiracle_oxygen_after_tick((unsigned)FMath::Max(0,OxX1000),(unsigned)FMath::Max(0,RateX1000),
		(unsigned)FMath::Max(0,DtMs), AltitudeM, (unsigned)FMath::Max(0,Theme)); }
int32 USpiracleRaidSubsystem::OxygenThemeMultX100(int32 Theme) const {
	return (int32)spiracle_oxygen_theme_mult_x100((unsigned)FMath::Max(0,Theme)); }

// --- v5.52 THE BELT LAW: the cadastre says what each theatre breathes ---
int32 USpiracleRaidSubsystem::TheatreBelt(int32 TheatreIndex) const {
	return (int32)spiracle_theatre_belt((unsigned)FMath::Clamp(TheatreIndex, 0, 71)); }
int32 USpiracleRaidSubsystem::TheatreO2X100(int32 TheatreIndex) const {
	return (int32)spiracle_theatre_o2_x100((unsigned)FMath::Clamp(TheatreIndex, 0, 71)); }
int32 USpiracleRaidSubsystem::BeltDrainX100(int32 TheatreIndex) const {
	return (int32)spiracle_belt_drain_x100((unsigned)FMath::Clamp(TheatreIndex, 0, 71)); }
bool USpiracleRaidSubsystem::BeltNeedsRecycler(int32 TheatreIndex) const {
	return spiracle_belt_needs_recycler((unsigned)FMath::Clamp(TheatreIndex, 0, 71)) != 0u; }
int32 USpiracleRaidSubsystem::OxygenAfterTickBelt(int32 OxX1000, int32 RateX1000, int32 DtMs, int32 AltitudeM, int32 Theme, int32 TheatreIndex) const {
	return (int32)spiracle_oxygen_after_tick_belt((unsigned)FMath::Max(0,OxX1000),(unsigned)FMath::Max(0,RateX1000),
		(unsigned)FMath::Max(0,DtMs), AltitudeM, (unsigned)FMath::Max(0,Theme),
		(unsigned)FMath::Clamp(TheatreIndex, 0, 71)); }
