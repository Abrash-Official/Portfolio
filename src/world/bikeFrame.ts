import * as THREE from 'three';

/** Everything here is in the motorbike's own frame: it faces +z, stands on y = 0, and is measured in metres. */
export const STEM = new THREE.Vector3(0, .86, .41), RAKE = new THREE.Vector3(0, .56, -.30).normalize();
/** The wheels: how big, and where along the bike. The back tyre is the taller and much the wider one. */
export const WHEELS = { front: { z: .74, r: .30 }, rear: { z: -.70, r: .32 } }, STAND = new THREE.Vector3(.12, .25, -.10);
/** Where the rider meets the bike: a high seat, low bars far forward, and pegs set back. */
export const SADDLE = { y: .815, z: -.27 }, GRIP = { x: .335, y: .905, z: .235 }, PEG = { x: .215, y: .37, z: -.30 };
/** Where a passenger sits. */
export const PILLION = { y: .950, z: -.60 };
/** How thick a grip is (radius). */
export const GRIP_R = .0195;
interface Spot { y: number; z: number }
/** What a bike is to whoever rides it: the pin the bars turn about, the wheels, and where he touches it. */
export interface BikeFrame { stem: THREE.Vector3; rake: THREE.Vector3; front: { z: number; r: number }; rear: { z: number; r: number }; stand: THREE.Vector3; saddle: Spot; grip: Spot & { x: number }; peg: Spot & { x: number }; pillion: Spot; /** how far he bends towards the bars, in radians */ lean: number; /** in a corner: how far he hangs off on the inside (1: like a racer); below 0 he stays upright and pushes the bike down under him */ hang?: number }
/** The supercharged one in the garage. */
export const SUPER: BikeFrame = { stem: STEM, rake: RAKE, ...WHEELS, stand: STAND, saddle: SADDLE, grip: GRIP, peg: PEG, pillion: PILLION, lean: .72, hang: .9 };
/** A frame from plain numbers. `slant`: how far the fork leans back for every metre up. The pin of the bars follows from it. */
export function frameOf(o: Omit<BikeFrame, 'stem' | 'rake' | 'stand'> & { slant: number; stand: [number, number, number] }): BikeFrame { const y = .84; return { ...o, stand: new THREE.Vector3(...o.stand), rake: new THREE.Vector3(0, 1, -o.slant).normalize(), stem: new THREE.Vector3(0, y, o.front.z - (y - o.front.r) * o.slant - .03) }; }
const v = new THREE.Vector3();
/** Where a grip is once the bars are turned. */
export function gripAt(side: number, steer: number, out: THREE.Vector3, F: BikeFrame = SUPER): THREE.Vector3 { return out.copy(v.set(side * F.grip.x, F.grip.y, F.grip.z).sub(F.stem).applyAxisAngle(F.rake, steer).add(F.stem)); }
/** Which way a grip points, outwards: the bars sweep back a little. */
export function gripAxis(side: number, steer: number, out: THREE.Vector3, F: BikeFrame = SUPER): THREE.Vector3 { return out.set(side * .062, -.001, -.034).normalize().applyAxisAngle(F.rake, steer); }
