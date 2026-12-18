import { fish } from './fish';
import { fly } from './fly';
import { laser } from './laser';
import { lizard } from './lizard';
import { mouse } from './mouse';
import type { Pointer } from './types';

export type { Pointer } from './types';

export const pointers: readonly Pointer[] = [laser, fish, mouse, fly, lizard];
