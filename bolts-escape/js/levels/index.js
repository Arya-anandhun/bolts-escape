// The list of levels, in order. Add new levels to the end of this list.
import { buildTraining } from './training.js';
import { buildJungle } from './jungle.js';

export const LEVELS = [
  { label: 'Training Ground', build: buildTraining },
  { label: 'Level 1: Jungle Floor', build: buildJungle },
];
