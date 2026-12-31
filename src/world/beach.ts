import type { Collider } from './CollisionSystem';
import type { Build } from './furniture';
import { seat } from './furniture';
import * as P from './beachProps';
import { groundAt } from './layout';
import { bulb } from './lights';

/** Where the ball lies at first, and where the volleyball net is. */
export const BALL_START: [number, number] = [5.6, 18.6];
export const NET = { x: 12.2, z: 20.4, half: 2.6, low: 1.3, high: 2.2 };

/** Lays out the beach round the garden. `tall` things dissolve when they get between the camera and him. */
export function beach(o: Build): void {
  const { b, col } = o, put = (x: number, z: number, ry: number, fn: () => void, rx = 0) => b.at(x, groundAt(x, z), z, ry, fn, rx), tall = (x: number, z: number, ry: number, fn: () => void) => b.veiled(() => put(x, z, ry, fn));
  /** something low that he can jump over, or on to */
  const low = (x: number, z: number, w: number, d: number, h: number, flat = false): Collider => Object.assign(col.add(x, z, w, d), { top: groundAt(x, z) + h, flat });
  const palms: [number, number, number, number, number][] = [[-21.9, -2.3, 4.3, .5, -1.9], [-21.9, 1.7, 4.7, .8, -1.2], [-20.3, 12.4, 4.6, 1.1, -2.2], [-19.2, 19.4, 4.2, 1.2, -.8], [25.2, -8.4, 4.9, 1.0, 1.2], [27.4, -1.2, 4.3, 1.2, 1.9], [27.8, 18.6, 4.6, 1.3, .7], [10.2, -19.7, 4.4, .9, 2.7], [-6.2, -19.9, 4.7, 1.0, 3.6]];
  palms.forEach(([x, z, h, lean, yaw], i) => { tall(x, z, yaw, () => P.palm(b, h, lean, i * 1.7)); col.add(x, z, .34, .34); });
  put(-21.9, -.3, Math.PI / 2, () => P.hammock(b, 4.0)); col.add(-21.9, -.3, .96, 4.0, 'seat-hammock');   // from palm to palm: nobody walks through the ropes
  { const x = -21.56, z = -.3, y = groundAt(x, z); seat(o, 'hammock', 'outside', 'Lie in the hammock', x, z, .62 + groundAt(-21.9, z) - y, Math.PI / 2, 1.0, [-22.4, y + .3, -1.6, -21.4, y + 1.3, 1.0], .04); o.seats.hammock.lie = { yaw: 0, dx: -.34, dz: .06, dy: y - groundAt(-21.9, z) }; }

  // sunshades with a deck chair on either side, looking out to sea
  const shade = (x: number, z: number, c1: string, c2: string, n: number) => { tall(x, z, .4 + n, () => P.umbrella(b, c1, c2)); col.add(x, z, .14, .14); for (const s of [-1, 1]) { const cx = x + s * .98, cz = z + .15, y = groundAt(cx, cz), id = 'deck' + (n * 2 + (s + 3) / 2); put(cx, cz, 0, () => P.deckChair(b, c1, c2)); col.add(cx, cz - .1, .66, .96, 'seat-' + id); seat(o, id, 'outside', 'Sit in the deck chair', cx, cz, .36, 0, .8, [cx - .36, y, cz - .66, cx + .36, y + 1.0, cz + .46], .34); } };
  shade(-3.9, 20.6, '#e0523f', '#fbf1dc', 0); shade(-9.2, 21.2, '#3f9c9a', '#fbf1dc', 1);
  put(-6.5, 21.4, .12, () => P.towel(b)); put(-1.4, 21.6, -.18, () => P.towel(b, '#f4bd4a', '#fbf1dc')); put(-6.6, 19.7, .5, () => P.coolBox(b)); low(-6.6, 19.7, .6, .5, .44, true);
  put(-.9, 23.9, .35, () => P.sandcastle(b)); low(-.9, 23.9, .95, .95, .45); put(.25, 23.6, 0, () => P.bucket(b)); put(.5, 24.1, .8, () => P.spade(b), .25);

  put(NET.x, NET.z, 0, () => P.volleyNet(b)); col.addRect(NET.x - NET.half, NET.z - .05, NET.x + NET.half, NET.z + .05, 'net');
  // round the fire
  const fx = -13.6, fz = 18.9; put(fx, fz, 0, () => P.campfire(b, bulb('out-fire'))); low(fx, fz, 1.1, 1.1, .42);
  ([[0, -1.75, 0], [-1.85, .1, Math.PI / 2], [1.85, .1, -Math.PI / 2]] as [number, number, number][]).forEach(([dx, dz, yaw], i) => { const x = fx + dx, z = fz + dz, y = groundAt(x, z), id = 'log' + (i + 1), turned = i > 0; put(x, z, yaw, () => P.logSeat(b)); Object.assign(col.add(x, z, turned ? .38 : 1.5, turned ? 1.5 : .38, 'seat-' + id), { top: y + .36, flat: true }); seat(o, id, 'outside', 'Sit by the fire', x + Math.sin(yaw) * .05, z + Math.cos(yaw) * .05, .35, yaw, .85, [x - (turned ? .2 : .75), y, z - (turned ? .75 : .2), x + (turned ? .2 : .75), y + .42, z + (turned ? .75 : .2)], -.04); o.seats[id].hunch = 1; });

  // the juice bar, open towards the house
  const hx = 26.2, hz = 8.2, hy = groundAt(hx, hz); tall(hx, hz, -Math.PI / 2, () => P.juiceBar(b, bulb('out-hut'), o.uv.juice as [number, number, number, number])); col.addRect(hx - 1.32, hz - 1.62, hx - .66, hz + 1.62); col.addRect(hx + .82, hz - 1.62, hx + 1.16, hz + 1.62); for (const s of [-1, 1]) { col.add(hx + 1.05, hz + s * 1.55, .16, .16); col.add(hx - 1.05, hz + s * 1.55, .16, .16); }
  o.add({ id: 'juice', kind: 'drink', room: 'outside', label: 'Drink a coconut', spot: [hx - 1.75, hz], r: .85, anchor: [hx - 1.0, hy + 1.45, hz], box: [hx - 1.4, hy, hz - .62, hx - .6, hy + 1.45, hz + .62] });
  [-1.05, 1.05].forEach((dz, i) => { const x = hx - 2.02, z = hz + dz, id = 'bar' + (i + 1); put(x, z, 0, () => P.barStool(b)); col.add(x, z, .36, .36, 'seat-' + id); seat(o, id, 'outside', 'Sit at the bar', x, z, .60, Math.PI / 2, .75, [x - .24, hy, z - .24, x + .24, hy + .66, z + .24], .06, [x + .10, z + Math.sign(dz) * .56]); });   // facing the counter: he steps in from the side

  tall(7.0, 24.0, 0, () => P.lifeguard(b)); col.add(7.0, 24.0, 1.24, 1.2); col.add(7.0, 24.9, .5, .4);
  b.veiled(() => { put(24.2, 14.6, -.5, () => P.surfboard(b, '#3f9c9a', '#f4bd4a')); put(24.9, 14.8, -.25, () => P.surfboard(b, '#e0523f', '#fbf1dc')); put(25.6, 14.8, .05, () => P.surfboard(b, '#f4bd4a', '#3f7fb5')); }); col.addRect(23.9, 14.5, 25.9, 14.95);
  put(20.6, 23.2, .85, () => P.rowboat(b)); for (const k of [-1, -.33, .33, 1]) low(20.6 + Math.sin(.85) * k, 23.2 + Math.cos(.85) * k, .95, .95, .55);
  put(17.2, 25.6, .3, () => P.driftwood(b)); low(17.2, 25.6, 1.8, .4, .26); put(-23.4, 7.6, 1.3, () => P.driftwood(b)); low(-23.4, 7.6, .5, 1.8, .26); put(19.4, -19.2, -.4, () => P.driftwood(b)); low(19.4, -19.2, 1.7, .6, .26);
  tall(4.75, 15.7, -.10, () => P.beachSign(b, o.uv.beach as [number, number, number, number], o.uv.home as [number, number, number, number])); col.add(4.75, 15.7, .16, .16); tall(.35, 16.6, 0, () => P.torch(b, bulb('out-beach'))); col.add(.35, 16.6, .16, .16);

  // what the tide has left behind
  ([[2.2, 27.4], [-7.4, 26.9], [13.4, 27.2], [23.6, 24.6], [-24.4, 3.4], [31.2, 5.2], [30.6, -6.8], [-12.6, 25.6], [4.4, -21.8]] as [number, number][]).forEach(([x, z], i) => put(x, z, i * 1.3, () => P.starfish(b, ['#ee7a55', '#f0a848', '#d86a8a'][i % 3], .11 + (i % 3) * .015)));
  for (let i = 0; i < 26; i++) { const a = i * 2.399 + .4, side = i % 4, x = side === 0 ? -24.4 + Math.sin(i) * .6 : side === 1 ? 31.3 + Math.sin(i * 2) * .6 : -14 + ((i * 7.3) % 36), z = side < 2 ? -13 + ((i * 5.7) % 30) : side === 2 ? 27.3 + Math.sin(i * 3) * .8 : 24.9 + Math.sin(i * 5) * .7; if (Math.hypot(x - 17.2, z - 25.6) > 1.4 && Math.hypot(x - 20.6, z - 23.2) > 2.2) put(x, z, a, () => P.shell(b, i % 3 === 0 ? 1 : 0, ['#f3c7b0', '#fbeedd', '#e8a59a', '#e9cf9a'][i % 4])); }
}
