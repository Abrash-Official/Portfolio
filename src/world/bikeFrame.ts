import * as THREE from 'three';

/** Everything here is in the motorbike's own frame: it faces +z, stands on y = 0, and is measured in metres. */
export const STEM = new THREE.Vector3(0, .86, .43), RAKE = new THREE.Vector3(0, .56, -.27).normalize();
/** Where the rider meets the bike. */
export const SADDLE = { y: .70, z: -.20 }, GRIP = { x: .37, y: 1.005, z: .20 }, PEG = { x: .21, y: .27, z: .02 };
/** From the middle of a grip back to his wrist, and how far the hand bends and closes, in degrees. */
export const GRIP_HOLD = { x: 0, y: .035, z: -.075, wrist: 12, fist: 72 };
const v = new THREE.Vector3();
/** Where a grip is once the bars are turned. */
export function gripAt(side: number, steer: number, out: THREE.Vector3): THREE.Vector3 { return out.copy(v.set(side * GRIP.x, GRIP.y, GRIP.z).sub(STEM).applyAxisAngle(RAKE, steer).add(STEM)); }
