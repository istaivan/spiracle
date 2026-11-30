#include "SpiracleGameState.h"
#include "SpiracleKernel.h"

void ASpiracleGameState::RefreshFromKernel()
{
	SectorCount = (int32)spiracle_sector_count();
	LayoutCount = (int32)spiracle_layout_count();
	ObjectiveCount = (int32)spiracle_objective_count();
	PlotStages = (int32)spiracle_plot_stages();
	EggCount = (int32)spiracle_egg_count();
	MasteryStars = (int32)spiracle_mastery_stars(
		(unsigned)FMath::Max(0, Chitin),
		(unsigned)FMath::Max(0, Stage),
		(unsigned)FMath::Max(0, Wave),
		0u);
}
