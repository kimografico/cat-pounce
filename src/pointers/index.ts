import { fish } from './fish';
import { fish2 } from './fish2';
import { fly } from './fly';
import { laser } from './laser';
import { lizard } from './lizard';
import { mouse } from './mouse';
import { snake } from './snake';
import { spider } from './spider';
import { mantaRay } from './mantaray';
import type { Pointer } from './types';

export type { Pointer } from './types';

export const pointers: readonly Pointer[] = [
  laser,
  fish,
  fish2,
  mouse,
  fly,
  lizard,
  snake,
  spider,
  mantaRay,
];
