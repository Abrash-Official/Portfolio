import * as THREE from 'three';

/** Everything here is in the motorbike's own frame: it faces +z, stands on y = 0, and is measured in metres. */
export const STEM = new THREE.Vector3(0, .86, .41), RAKE = new THREE.Vector3(0, .56, -.30).normalize();
/** The wheels: how big, and where along the bike. The back tyre is the taller and much the wider one. */
export const WHEELS = { front: { z: .74, r: .30 }, rear: { z: -.70, r: .32 } }, STAND = new THREE.Vector3(.12, .25, -.10);
/** Where the rider meets the bike: a high seat, low bars far forward, and pegs set back. */
export const SADDLE = { y: .815, z: -.27 }, GRIP = { x: .335, y: .905, z: .235 }, PEG = { x: .215, y: .37, z: -.30 };
/** Where a passenger sits. */
export const PILLION = { y: .925, z: -.61 };
/** From the middle of a grip back to his wrist, and how far the hand bends and closes, in degrees. */
export const GRIP_HOLD = { x: 0, y: .035, z: -.075, wrist: 12, fist: 72 };
const v = new THREE.Vector3();
/** Where a grip is once the bars are turned. */
export function gripAt(side: number, steer: number, out: THREE.Vector3): THREE.Vector3 { return out.copy(v.set(side * GRIP.x, GRIP.y, GRIP.z).sub(STEM).applyAxisAngle(RAKE, steer).add(STEM)); }
