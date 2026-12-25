// The list of levels, in order. Add new levels to the end of this list.
import { buildTraining } from './training.js';
import { buildJungle } from './jungle.js';
import { buildTemple } from './temple.js';
import { buildTower } from './tower.js';
import { buildGardens } from './gardens.js';
import { buildCaves } from './caves.js';
import { buildLake } from './lake.js';
import { buildKeep } from './keep.js';

export const LEVELS = [
  { label: 'Training Ground', build: buildTraining },
  { label: 'Level 1: Jungle Floor', build: buildJungle },
  { label: 'Level 2: Temple Halls', build: buildTemple },
  { label: 'Level 3: Crumbling Tower', build: buildTower },
  { label: 'Level 4: Cloud Gardens', build: buildGardens },
  { label: 'Level 5: Crystal Caves', build: buildCaves },
  { label: 'Level 6: Sunken Lake', build: buildLake },
  { label: 'Level 7: Mountain Keep', build: buildKeep },
];
