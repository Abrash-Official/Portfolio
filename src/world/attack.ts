import * as THREE from 'three';
import type { SharkPose } from './sharkBody';

/** The attack, second by second: it sinks out of sight, comes up from right below him, leaps with him across its jaws, and crashes back into the sea. */
export const CATCH = 1.09, CRASH = 2.42, DARK = 2.35, OVER = 3.5;
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const RISE = 7.7, PULL = 10, e = new THREE.Euler(), v = new THREE.Vector3();
/** Where the middle of whatever it holds lies, in the shark's own frame, and what carries it there. */
const JAWS = new THREE.Vector3(0, -.13, 1.16);
export interface Hold { x: number; y: number; z: number; q: THREE.Quaternion }
/** He lies across the jaws: his length along the shark's width, his face to its back. */
const ACROSS = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));

/** Puts the shark `t` seconds into the attack on someone at (x, z), leaping towards `yaw`. `from` is where it was when it began. */
export function attack(t: number, x: number, z: number, yaw: number, sea: number, from: { x: number; y: number; z: number; yaw: number }, p: SharkPose): void {
  const near = smooth(0, .62, t), up = smooth(.45, .80, t), s = Math.sin(yaw), c = Math.cos(yaw), long = JAWS.z * p.size, hips = sea - .50, low = hips - long, u = t - CATCH, go = Math.max(0, u);
  p.yaw = up > 0 ? yaw : from.yaw; p.pitch = up > 0 ? mix(-1.50, 1.05, smooth(.30, 1.42, u)) : .55 * smooth(0, .4, t); p.gape = mix(smooth(.62, 1.02, t), .52, smooth(CATCH - .03, CATCH + .05, t));
  const shake = smooth(0, .12, u) * (1 - smooth(1.0, 1.5, u)); p.roll = shake * .34 * Math.sin(t * 17); p.bend = shake * .22 * Math.cos(t * 17) + .15 * smooth(.5, 1.2, u); p.stroke += .02;
  p.y = up > 0 ? low + (u < 0 ? RISE * u : RISE * u - PULL / 2 * u * u) : mix(from.y, sea - 3.4, smooth(0, .45, t));
  const cp = Math.cos(p.pitch) * long; p.x = mix(from.x, x, near) + s * (go * 1.5 - (up > 0 ? cp * .06 : 0)); p.z = mix(from.z, z, near) + c * (go * 1.5 - (up > 0 ? cp * .06 : 0));
}
/** Where that leaves the one it caught. */
export function held(p: SharkPose, out: Hold): Hold { out.q.setFromEuler(e.set(p.pitch, p.yaw, p.roll, 'YXZ')); v.copy(JAWS).multiplyScalar(p.size).applyQuaternion(out.q); out.x = p.x + v.x; out.y = p.y + v.y; out.z = p.z + v.z; out.q.multiply(ACROSS); return out; }
