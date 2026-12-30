// The list of levels, in order. Add new levels to the end of this list.
// par = the level's par time in seconds (same as its parTime), used for the Time Trial medals.
import { buildTraining } from './training.js';
import { buildJungle } from './jungle.js';
import { buildTemple } from './temple.js';
import { buildTower } from './tower.js';
import { buildGardens } from './gardens.js';
import { buildCaves } from './caves.js';
import { buildLake } from './lake.js';
import { buildKeep } from './keep.js';

export const LEVELS = [
  { label: 'Training Ground', par: 60, build: buildTraining },
  { label: 'Level 1: Jungle Floor', par: 450, build: buildJungle },
  { label: 'Level 2: Temple Halls', par: 560, build: buildTemple },
  { label: 'Level 3: Crumbling Tower', par: 630, build: buildTower },
  { label: 'Level 4: Cloud Gardens', par: 690, build: buildGardens },
  { label: 'Level 5: Crystal Caves', par: 840, build: buildCaves },
  { label: 'Level 6: Sunken Lake', par: 780, build: buildLake },
  { label: 'Level 7: Mountain Keep', par: 900, build: buildKeep },
];
