import { BikeModel as Base } from './bikeModel';
import type { BikeOptions, BikePose } from './bikeModel';
import { BIKES } from '../world/bikeModels';
import { gripAt } from '../world/bikeFrame';
import type { BikeFrame } from '../world/bikeFrame';

export { VOICES } from '../systems/voices';
export { SuperbikeEngine } from '../systems/SuperbikeEngine';
export { Horn, HORNS } from '../systems/horns';
export { gripAt };
export type { BikeFrame, BikeOptions, BikePose };
/** What there is: `id` for createBike(id), name, a line about it, how it goes, what its engine sounds like, and `frame`, the places where a rider touches it. */
export const BIKE_LIST = BIKES.map(({ id, name, line, tune, voice, frame }) => ({ id, name, line, tune, voice, frame }));
/** One of the showroom's motorbikes as a THREE.Group. It faces +z, stands on y = 0, +x is the rider's left, in metres. */
export class BikeModel extends Base { constructor(id?: string, o: Pick<BikeOptions, 'ink'> = {}) { super(o, BIKES.find(b => b.id === id) ?? BIKES[0]); } }
/** `const bike = createBike('vespa'); scene.add(bike.group);` */
export const createBike = (id?: string, o?: Pick<BikeOptions, 'ink'>): BikeModel => new BikeModel(id, o);
