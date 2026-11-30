// SectorDoctrine.js — Spiracle v5.00: 72 theatres via ExodusCatalog
// The original nine sector IDs keep their world coordinates. Additive only.
export {
  OBJECTIVES as OBJECTIVES_V4,
  LAYOUTS,
  buildRegions,
  layoutAt,
  heightBias,
  SECTOR_COUNT,
  SECTORS,
} from './ExodusCatalog.js';
import { OBJECTIVES, LAYOUTS, buildRegions, layoutAt, heightBias, SECTOR_COUNT } from './ExodusCatalog.js';

if (typeof window !== 'undefined') {
  window.SECTOR_DOCTRINE = { VERSION: '5.10', OBJECTIVES_V4: OBJECTIVES, LAYOUTS, buildRegions, layoutAt, heightBias, SECTOR_COUNT };
}
