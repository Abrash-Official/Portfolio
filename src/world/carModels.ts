import { chiron } from './cars/chiron';
import { jesko } from './cars/jesko';
import { aventador } from './cars/aventador';
import { f40 } from './cars/f40';
import { p1 } from './cars/p1';
import { gt3 } from './cars/gt3';
import { gtr } from './cars/gtr';
import { mustang } from './cars/mustang';
import { formula } from './cars/formula';
import { fiat } from './cars/fiat';
import { gwagon } from './cars/gwagon';
import type { CarBody } from './carKit';
import type { Paint, Shape } from './carKit';
import type { Handling } from '../race/drive';
import type { Voice } from '../systems/SuperbikeEngine';

export interface CarModel {
  id: string; name: string; line: string; shape: Shape; paint: Paint; seat: { x: number; y: number; z: number }; /** how far he leans back, so that his hair stays under the roof */ back: number; /** how high the steering wheel is above his hips */ hands?: number; /** one seat in the open */ open?: boolean; /** seats in the back: where across the car, the hips, how far they lean, and room for the legs */ rear?: { x: number[]; y: number; z: number; back: number; legs?: number }; drive: Handling; voice: Voice; draw(k: CarBody): void; wheels(k: CarBody, axle: 'fl' | 'fr' | 'rear'): void;
}

/** In the order they stand in the showroom. Each has a file of its own in `cars/`. */
export const CARS: CarModel[] = [chiron, jesko, aventador, f40, p1, gt3, gtr, mustang, formula, fiat, gwagon];
