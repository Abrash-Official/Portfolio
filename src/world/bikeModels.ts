import { gs } from './bikes/gs';
import { ktm } from './bikes/ktm';
import { panigale } from './bikes/panigale';
import { softail } from './bikes/softail';
import { thruxton } from './bikes/thruxton';
import { vespa } from './bikes/vespa';
import type { BikeDesign } from './bikes/design';
export type { BikeDesign, Tune } from './bikes/design';

/** The bikes of the showroom, from the road into the hall. Each has a file of its own in `bikes/`. */
export const BIKES: BikeDesign[] = [panigale, softail, gs, ktm, thruxton, vespa];
