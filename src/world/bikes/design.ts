import type { MeshBatch } from '../MeshBatch';
import type { Voice } from '../../systems/SuperbikeEngine';
import type { BikeFrame } from '../bikeFrame';
import type { Part } from '../superbike';

/** How it rides, compared with the bike in the garage: top speed, pull, how much further it leans (radians), how quickly it tips over, and how little it minds loose ground (0 to 1). */
export interface Tune { top: number; push: number; lean: number; quick: number; dirt: number }
/** A motorbike as data: what it is, where the rider sits, how it goes, and how its five parts are drawn. */
export interface BikeDesign { id: string; name: string; line: string; frame: BikeFrame; tune: Tune; voice: Voice; build(on: (part: Part, build: (b: MeshBatch) => void) => void): void }

export const both = (f: (s: 1 | -1) => void): void => { f(1); f(-1); };
