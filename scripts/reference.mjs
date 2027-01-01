// Writes a page (one file, opens on its own) and a module for other three.js projects into reference/ for the bike, the shark, the beach, the animals, the cars, the showroom's motorbikes, the race track and the character's moves,
// from the same source the portfolio uses. Run it after changing one of them:  npm run reference
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const VERSION = JSON.parse(readFileSync('package.json', 'utf8')).dependencies.three;
const onlyPaintNames = { name: 'fx', setup(b) {   // the house's own shaders are not needed here, only the list of surface effects
  b.onLoad({ filter: /world[\\/]shaders\.ts$/ }, a => ({ loader: 'ts', contents: readFileSync(a.path, 'utf8').match(/export const FX = .*/)[0] })); } };
const bundle = async (entry, whole) => (await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', target: 'es2022', charset: 'utf8', external: ['three'], plugins: whole ? [] : [onlyPaintNames], legalComments: 'none' })).outputFiles[0].text;
const bike = `/* =====================================================================
   GHIBLI SUPERBIKE: no model, image or sound downloads. Every shape and
   the engine sound are built in code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/superbike.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy bike.js next to your code):
     import { createBike, SuperbikeEngine, SADDLE, GRIP, PEG } from './bike.js';
     const bike = createBike({ paint:'#343642', accent:'#74cc3e', name:'ABRASH', plate:'ABR 130' });
     scene.add(bike.group);                      a normal THREE.Group: move, turn, scale it
     bike.pose.speed = 12;                       metres a second, turns the wheels
     bike.pose.steer = .1; bike.pose.lean = -.2; radians
     bike.pose.stand = 0;                        side stand: 1 out, 0 folded
     bike.update(dt);                            once a frame
     bike.uniforms.uKey.value                    direction to the sun
     bike.dispose();
   SEAT A RIDER: SADDLE, GRIP, PEG and PILLION are places on the bike in
   metres (faces +z, stands on y = 0); gripAt(side, steer, vector) gives a grip
   with the bars turned.
   ENGINE (start it from a click):
     const engine = new SuperbikeEngine(audioContext, audioContext.destination);
     engine.update(rpm, load, wind);             once a frame, each 0 to 1
     engine.update(rpm, load, wind, near, 'sand');  how close it sounds, and the ground:
                                                 'road', 'grass', 'sand' or 'water'
     engine.shift();  engine.stop();
   AS A PICTURE ON A PAGE: <iframe src="bike.html?embed"> is transparent, with no buttons.
   ===================================================================== */
`;
const shark = `/* =====================================================================
   GHIBLI SHARK: no model or image downloads. Every shape is built in
   code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/sharkBody.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy shark.js next to your code):
     import { createShark, SharkPod } from './shark.js';
     const shark = createShark({ tone: 0 });     0 blue, 1 slate, 2 sand
     scene.add(shark.group);                     a normal THREE.Group: move, turn, scale it
     shark.pose.speed = 1.5;                     metres a second, drives the tail
     shark.pose.turn = .2; shark.pose.pitch = 0; radians
     shark.update(dt);                           once a frame
     shark.uniforms.uKey.value                   direction to the sun
     shark.uniforms.uSea.value = 0;              height of your water: tints what is below it
     shark.dispose();
   It faces +z and is about 3.3 metres long. With water, draw the water
   first (water.renderOrder = -1, water.material.depthWrite = false).
   MANY SHARKS IN TWO DRAW CALLS:
     const pod = new SharkPod(20, shark.uniforms); scene.add(pod.group);
     pod.poses[3].x = 5; pod.poses[3].stroke += dt * 4; pod.sync();
   AS A PICTURE ON A PAGE: <iframe src="shark.html?embed"> is transparent, with no buttons.
   ===================================================================== */
`;
const beach = `/* =====================================================================
   GHIBLI BEACH: palms, sunshades, deck chairs, a juice bar, a campfire,
   a rowing boat and more. No model or image downloads: every shape is
   built in code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/beachProps.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy beach.js next to your code):
     import { createBeach, BEACH_PIECES, BEACH_SCENE } from './beach.js';
     const palm = createBeach('palm');           one piece; BEACH_PIECES lists the names
     scene.add(palm.group);                      a normal THREE.Group: move, turn, scale it
     palm.update(dt);                            once a frame: leaves sway, the fire burns
     palm.uniforms.uKey.value                    direction to the sun
     fire.uniforms.uFire.value = 0;              puts the campfire out, 1 lights it
     palm.dispose();
   MANY PIECES IN FOUR DRAW CALLS:
     createBeach([{ name:'umbrella', x:2, z:0, yaw:.4 }, { name:'towel', x:3 }]);
     createBeach(BEACH_SCENE);                   a ready-made corner of beach
   Pieces stand on y = 0, face +z and are in metres.
   AS A PICTURE ON A PAGE: <iframe src="beach.html?embed&piece=palm"> is transparent, with no buttons.
   ===================================================================== */
`;
const animals = `/* =====================================================================
   GHIBLI BEACH ANIMALS: clownfish, blue tang, butterflyfish, parrotfish,
   sardine, sea turtle, ray, jellyfish, dolphin, crabs, hermit crab,
   seagull, sandpiper, sea eagle and pelican. No model or image downloads:
   every shape is built in code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/creatures.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy animals.js next to your code):
     import { createAnimal, ANIMAL_NAMES, ANIMAL_ACTIONS } from './animals.js';
     const turtle = createAnimal('turtle');      ANIMAL_NAMES lists the names
     scene.add(turtle.group);                    a normal THREE.Group: move, turn, scale it
     turtle.actions[0] = 'walk';                 swim, walk, fly or rest (see ANIMAL_ACTIONS)
     turtle.update(dt);                          once a frame
     turtle.dispose();
   MANY ANIMALS IN TWO DRAW CALLS:
     const flock = createAnimal(['seagull', 'seagull', 'crab'], { sea: 0 });
     flock.poses[1].x = 3; flock.poses[1].yaw = .5; flock.poses[2].size = 1.2;
     sea: the height of your water, which tints what is below it.
   They face +z. Whatever has legs stands on y = 0. Fish are a metre long,
   so set size to the length you want.
   AS A PICTURE ON A PAGE: <iframe src="animals.html?embed&animal=turtle"> is transparent, with no buttons.
   ===================================================================== */
`;
const moves = `/* =====================================================================
   GHIBLI CHARACTER, MOVES: the character of character.html with everything
   he can do in the portfolio: walk, run, jump, swim, get wet and dry off,
   sit, lie in a hammock, drink a coconut, get on a motorbike, and be
   dragged under by a shark. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/avatar) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy moves.js next to your code):
     import { createCharacter } from './moves.js';
     const him = await createCharacter(); scene.add(him.group);
     renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   his colours are final
     each frame:  him.update(dt, camera, renderer);
                  him.shadow(renderer, scene); renderer.setRenderTarget(null);
                  renderer.render(scene, camera);
     him.move(0, 1);  him.move(0, 1, true);      walk, run; move(0, 0) stops
     him.jump();
     him.water(0, (x, z) => -4);                 sea level, and the ground below it: he swims
     him.wet(1);                                 soaked clothes; they dry by themselves
     him.sit(x, z, height, yaw);  him.stand();
     him.lie(x, z, height, yaw, feet, dx, dz);   sits down sideways, then lies back
     him.drink(counterHeight, reach);
     him.mount(bike.group);  him.stand();        with the bike of bike.js
     him.drown(true);                            something has his leg
     him.avatar                                  the whole class, for everything else
   AS A PICTURE ON A PAGE: <iframe src="moves.html?embed&move=swim"> is transparent, with no buttons.
   ===================================================================== */
`;
const bikes = `/* =====================================================================
   GHIBLI MOTORBIKES: six bikes built in code, with no downloads. Ducati
   Panigale V4, Harley-Davidson Softail, BMW R 1250 GS, KTM 450 SX-F,
   Triumph Thruxton R and Vespa Primavera. The only outside file is
   three.js. (The supercharged one from the garage is in bike.js.)

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/bikeModels.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy bikes.js next to your code):
     import { createBike, BIKE_LIST, SuperbikeEngine, gripAt } from './bikes.js';
     const bike = createBike('vespa');           BIKE_LIST: id, name, line, tune, voice, frame
     scene.add(bike.group);                      a normal THREE.Group: move and turn it
     bike.pose.speed = 12;                       metres a second, turns the wheels
     bike.pose.steer = .1; bike.pose.lean = -.2; radians
     bike.pose.stand = 0;                        side stand: 1 out, 0 folded
     bike.update(dt);                            once a frame
     bike.uniforms.uKey.value                    direction to the sun
     bike.dispose();
   SEAT A RIDER: frame.saddle, frame.grip, frame.peg and frame.pillion are
   places on that bike in metres, frame.lean is how far he bends forward,
   and gripAt(side, steer, vector, frame) gives a grip with the bars turned.
   ITS ENGINE:
     const engine = new SuperbikeEngine(audioContext, audioContext.destination, BIKE_LIST[0].voice);   (VOICES has every engine by name)
     engine.update(rpm, load, rush);             0 to 1, every frame; engine.stop()
   ITS HORN:
     const horn = new Horn(audioContext, audioContext.destination, HORNS.vespa);   horn.stop() when let go

   A bike faces +z, stands on y = 0, +x is the rider's left, in metres.
   Four draw calls each.
   AS A PICTURE ON A PAGE: <iframe src="bikes.html?embed&bike=vespa"> is transparent, with no buttons.
   ===================================================================== */
`;
const cars = `/* =====================================================================
   GHIBLI CARS: Bugatti Chiron, Koenigsegg Jesko, Lamborghini Aventador
   and eight more. No model or image downloads: every shape and engine
   sound is built in code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/carModels.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy cars.js next to your code):
     import { createCar, CAR_LIST, CarEngine } from './cars.js';
     const car = createCar('jesko');             CAR_LIST lists id, name and a line
     scene.add(car.group);                       a normal THREE.Group: move and turn it
     car.speed = 12; car.steer = .2;             metres a second, radians
     car.roll = .02; car.dive = .01;             lean of the body
     car.update(dt);                             once a frame, after moving the group
     car.paint.uniforms.uKey.value               direction to the sun
     car.rpm = .4;                               0 to 1, for the needle in the dashboard
     car.seats                                   where the hips of everybody go, the driver first
     car.pit.panes                               the glass of the mirrors: left, right, middle
     car.dispose();
   ENGINE (start it from a click):
     const engine = new CarEngine(audioContext, audioContext.destination, car.plan.voice);
     engine.update(rpm, load, wind);             once a frame, each 0 to 1
     engine.stop();
   HORN:
     const horn = new Horn(audioContext, audioContext.destination, HORNS.jesko);   horn.stop() when let go
   A car faces +z, stands on y = 0 and is in metres. Four draw calls each.
   AS A PICTURE ON A PAGE: <iframe src="cars.html?embed&car=aventador"> is transparent, with no buttons.
   ===================================================================== */
`;
const track = `/* =====================================================================
   GHIBLI RACE TRACK: an island with a circuit, start lights, a stand
   with people, a showroom with eleven bays and a stone bridge. No model
   or image downloads. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/Speedway.ts, circuit.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy track.js next to your code):
     import { createTrack, placeAt, trackAt, gridSpot, BAYS, HALF } from './track.js';
     const track = createTrack(renderer);        needs the renderer to paint its shadows once
     scene.add(track.group);                     leave it where it is, move the camera instead
     track.update(dt, camera, night);            once a frame; night is 0 to 1
     track.signal(3);  track.signal(0, true);    three red lights; green
     track.roofs(false);                         look into the showroom from above
     track.collisions.free(x, z, radius);        is there room to stand here
     track.dispose();
   WHERE THINGS ARE:
     placeAt(at, side)                           { x, z, yaw } at 0 to 1 of a lap, side in metres
     trackAt(x, z)                               { at, side } the other way round; |side| > HALF is off
     gridSpot(n)                                 the nth starting place
     BAYS[i]                                     where a car stands in the showroom
   Race keeps laps and places for any number of drivers.
   Draw your water at about y = -0.55.
   AS A PICTURE ON A PAGE: <iframe src="track.html?embed&place=start"> is transparent, with no buttons.
   ===================================================================== */
`;
const page = ({ title, sky, label, controls, wait, about }, code) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  *{box-sizing:border-box}
  html,body{margin:0;height:100%}
  body{background:${sky};color:#2a1a0e;font:600 15px/1.4 "Nunito","Segoe UI",system-ui,sans-serif;overflow:hidden}
  body.night{background:linear-gradient(#141640,#2b2f6b 50%,#4a4f8a)}
  body.plain{background:#f3e6cf}
  body.embed,html:has(body.embed){background:transparent}
  #stage{position:fixed;inset:0;cursor:grab;touch-action:none}
  #stage:active{cursor:grabbing}
  #stage canvas{display:block;width:100%;height:100%}
  #bar{position:fixed;left:16px;bottom:16px;display:flex;flex-wrap:wrap;gap:8px;max-width:calc(100vw - 32px)}
  #bar button{min-height:44px;padding:0 16px;border:0;border-radius:22px;font:inherit;cursor:pointer;color:#fbe9c8;background:#2a1c11d9;touch-action:manipulation;user-select:none;-webkit-user-select:none}
  #bar button[aria-pressed=true],#b-rev:active{background:#fbe0a6;color:#2a1a0e}
  #bar button:focus-visible{outline:3px solid #1f5a86;outline-offset:2px}
  body.embed #bar,body.embed #msg{display:none}
  #msg{position:fixed;inset:0;display:grid;place-items:center;text-align:center;padding:24px;font-size:18px;pointer-events:none;transition:opacity .5s}
  #msg.done{opacity:0}
</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@${VERSION}/build/three.module.min.js"}}</script>
</head>
<body>
<div id="stage" role="img" aria-label="${label}"></div>
<div id="bar" role="group" aria-label="Controls">
${controls}
</div>
<div id="msg">${wait}</div>
<script type="module">
${about}${code.replaceAll('</script', '<\\/script')}</script>
</body>
</html>
`;
const MODELS = {
  bike: { title: 'Ghibli superbike', sky: 'linear-gradient(#7fb9bd,#f0d9a0 48%,#f0a557 78%,#d9803a)', label: 'Hand-painted 3D superbike: black fairings, a green frame and a big titanium exhaust. Drag to turn it.', wait: 'Painting the bike…', about: bike, controls: `  <button id="b-engine" aria-pressed="false">Start engine</button>
  <button id="b-rev">Hold to rev</button>
  <button id="b-ride" aria-pressed="false">Ride</button>
  <button id="b-colour">Colour: Green</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>
  <button id="b-scene" aria-pressed="true">Sunset</button>` },
  shark: { title: 'Ghibli shark', sky: 'linear-gradient(#5fb3c4,#cfe3cf 34%,#f5dfae 50%,#8fc6cb 51%)', label: 'Hand-painted 3D shark swimming with its fin out of the water. Drag to turn it.', wait: 'Painting the shark…', about: shark, controls: `  <button id="b-leap">Leap</button>
  <button id="b-fast" aria-pressed="false">Swim fast</button>
  <button id="b-colour">Colour: Blue</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>
  <button id="b-sea" aria-pressed="true">Sea</button>` },
  beach: { title: 'Ghibli beach', sky: 'linear-gradient(#5fb3c4,#cfe3cf 40%,#f5dfae)', label: 'Hand-painted 3D beach things: palms, sunshades, deck chairs, a juice bar and more. Drag to turn them.', wait: 'Painting the beach…', about: beach, controls: `  <button id="b-prev" aria-label="Previous piece">Back</button>
  <button id="b-name" aria-live="polite">Whole beach</button>
  <button id="b-next" aria-label="Next piece">Next</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>
  <button id="b-sand" aria-pressed="true">Sand</button>
  <button id="b-fire" aria-pressed="true">Fire</button>` },
  animals: { title: 'Ghibli beach animals', sky: 'linear-gradient(#5fb3c4,#cfe3cf 55%,#f5dfae)', label: 'Hand-painted 3D beach animals: fish, a sea turtle, crabs, gulls, a sea eagle and more. Drag to turn them.', wait: 'Painting the animals…', about: animals, controls: `  <button id="b-prev" aria-label="Previous animal">Back</button>
  <button id="b-name" aria-live="polite">Sea turtle</button>
  <button id="b-next" aria-label="Next animal">Next</button>
  <button id="b-act">Swimming</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>` },
  cars: { whole: true, title: 'Ghibli cars', sky: 'linear-gradient(#7fb9bd,#cfe3cf 50%,#f5dfae)', label: 'Hand-painted 3D cars: Bugatti, Koenigsegg, Lamborghini and eight more. Drag to turn them.', wait: 'Painting the cars…', about: cars, controls: `  <button id="b-prev" aria-label="Previous car">Back</button>
  <button id="b-name" aria-live="polite">Bugatti Chiron</button>
  <button id="b-next" aria-label="Next car">Next</button>
  <button id="b-go" aria-pressed="false">Drive</button>
  <button id="b-horn" aria-pressed="false">Horn</button>
  <button id="b-in">Get in</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>` },
  bikes: { title: 'Ghibli motorbikes', sky: 'linear-gradient(#7fb9bd,#cfe3cf 50%,#f5dfae)', label: 'Hand-painted 3D motorbikes: Ducati, Harley-Davidson, BMW, KTM, Triumph and Vespa. Drag to turn them.', wait: 'Painting the motorbikes…', about: bikes, controls: `  <button id="b-prev" aria-label="Previous motorbike">Back</button>
  <button id="b-name" aria-live="polite">Ducati Panigale V4</button>
  <button id="b-next" aria-label="Next motorbike">Next</button>
  <button id="b-go" aria-pressed="false">Ride</button>
  <button id="b-horn" aria-pressed="false">Horn</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>` },
  track: { whole: true, title: 'Ghibli race track', sky: 'linear-gradient(#5fb3c4,#cfe3cf 40%,#f5dfae)', label: 'Hand-painted 3D race track on an island, with a showroom, a stand and a bridge. Drag to turn it.', wait: 'Painting the race track…', about: track, controls: `  <button id="b-prev" aria-label="Previous place">Back</button>
  <button id="b-name" aria-live="polite">Whole track</button>
  <button id="b-next" aria-label="Next place">Next</button>
  <button id="b-start">Start a race</button>
  <button id="b-night" aria-pressed="false">Night</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>` },
  moves: { title: 'Ghibli character: moves', sky: 'linear-gradient(#5fb3c4,#cfe3cf 40%,#f5dfae)', label: 'The hand-painted 3D character swimming, sitting, lying in a hammock, drinking, getting on a motorbike and more. Drag to turn him.', wait: 'Drawing the character…', about: moves, controls: `  <button id="b-prev" aria-label="Previous move">Back</button>
  <button id="b-name" aria-live="polite">Stand</button>
  <button id="b-next" aria-label="Next move">Next</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>` },
};
await Promise.all(Object.entries(MODELS).map(async ([name, m]) => {
  const [demo, model] = await Promise.all([bundle(`src/reference/${name}Page.ts`, m.whole), bundle(`src/reference/${name}Model.ts`, m.whole)]), html = page(m, demo); writeFileSync(`reference/${name}.html`, html); writeFileSync(`reference/${name}.js`, m.about + model);
  console.log(`reference/${name}.html ${(html.length / 1024).toFixed(0)} KB, reference/${name}.js ${((m.about + model).length / 1024).toFixed(0)} KB`);
}));
