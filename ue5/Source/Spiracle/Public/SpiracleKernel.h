#pragma once
extern "C" {
unsigned int spiracle_start_chitin(void);
unsigned int spiracle_start_stage(void);
unsigned int spiracle_mastery_stars(unsigned int, unsigned int, unsigned int, unsigned int);
unsigned int spiracle_hmbt_chitin_reward(unsigned int, unsigned int);
unsigned int spiracle_sector_count(void);
unsigned int spiracle_layout_count(void);
unsigned int spiracle_layout_spawn_mult_x100(unsigned int);
unsigned int spiracle_spawn_count(unsigned int, unsigned int, unsigned int, unsigned int);
unsigned int spiracle_spatial_cell(void);
unsigned int spiracle_full_ai_dist(void);
unsigned int spiracle_objective_count(void);
unsigned int spiracle_plot_stages(void);
unsigned int spiracle_egg_count(void);
unsigned int spiracle_mix(unsigned int, unsigned int, unsigned int);
unsigned int spiracle_chunk_hash(unsigned int, unsigned int, unsigned int);
int spiracle_sector_col(int);
int spiracle_sector_row(int);
int spiracle_sector_index(int, int);
unsigned int spiracle_oxygen_after_tick(unsigned int, unsigned int, unsigned int, int, unsigned int);
unsigned int spiracle_oxygen_theme_mult_x100(unsigned int);
/* v5.52 belt law — eight belts of nine theatres; twin of odin/cadastre.odin */
unsigned int spiracle_theatre_belt(unsigned int);
unsigned int spiracle_theatre_o2_x100(unsigned int);
unsigned int spiracle_belt_drain_x100(unsigned int);
unsigned int spiracle_belt_needs_recycler(unsigned int);
unsigned int spiracle_oxygen_after_tick_belt(unsigned int, unsigned int, unsigned int, int, unsigned int, unsigned int);
}
