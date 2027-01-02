// Writes a page (one file, opens on its own) and a module for other three.js projects into reference/ for the cat, the bike, the shark, the beach, the animals, the cars, the showroom's motorbikes, the race track and the character's moves,
// and one of each for every single car and motorbike, under its own name, in reference/cars/ and reference/bikes/, with a list of all of them in reference/index.html,
// from the same source the portfolio uses. Run it after changing one of them:  npm run reference
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const VERSION = JSON.parse(readFileSync('package.json', 'utf8')).dependencies.three;
const onlyPaintNames = { name: 'fx', setup(b) {   // the house's own shaders are not needed here, only the list of surface effects
  b.onLoad({ filter: /world[\\/]shaders\.ts$/ }, a => ({ loader: 'ts', contents: "export { FX } from './fx';", resolveDir: 'src/world' })); } };
/** Leaves only one vehicle in the showroom's list, so that its page holds nothing of the others. */
const only = (kind, file, name) => ({ name: 'only', setup(b) { b.onLoad({ filter: kind === 'cars' ? /world[\\/]carModels\.ts$/ : /world[\\/]bikeModels\.ts$/ }, () => ({ loader: 'ts', contents: `import { ${name} } from './${kind}/${file}'; export const ${kind.toUpperCase()} = [${name}];`, resolveDir: 'src/world' })); } });
const bundle = async (entry, whole, ...more) => (await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', target: 'es2022', charset: 'utf8', external: ['three'], plugins: whole ? more : [onlyPaintNames, ...more], legalComments: 'none' })).outputFiles[0].text;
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
const cat = `/* =====================================================================
   GHIBLI CATS: five cats with real fur, Tux, Ginger, Smokey, Patches and
   Mocha. No model or image downloads:
   the body is grown from muscles and bones described in code, the fur
   is drawn hair by hair on the graphics card. The only outside file is
   three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/catLooks.ts for the
   coats, catSkin.ts, catBody.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy cat.js next to your code):
     import { createCat, CATS, CAT_POSES } from './cat.js';
     renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   its colours are final
     const cat = createCat({ look: 'ginger', pose: 'sit' });   CATS and CAT_POSES list them all
     scene.add(cat.group);                       a normal THREE.Group: move, turn, scale it
     cat.look = 'mocha';                         another cat in its place
     cat.pose = 'walk'; cat.speed = .6;          metres a second: .6 walks, 1.8 trots, 4 runs
     cat.lookAt(.5, .2);                         to its left and up, in radians
     cat.pupils = 1;                             0 slits in the sun, 1 round in the dark
     cat.update(dt);                             once a frame, after moving the group
     cat.uniforms.uKey.value                     direction to the sun
     cat.dispose();
   It faces +z, stands on y = 0 and is about half a metre long without its
   tail. Two draw calls. Far away it draws less fur by itself;
   createCat({ fur: .5 }) is lighter still.
   AS A PICTURE ON A PAGE: <iframe src="cat.html?embed&cat=ginger&pose=sit"> is transparent, with no buttons.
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
   with people, a showroom with eleven bays, a stone bridge and a speed
   strip: a quarter mile dead straight. No model or image downloads. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/Speedway.ts, Dragstrip.ts, circuit.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy track.js next to your code):
     import { createTrack, placeAt, trackAt, gridSpot, BAYS, HALF, STRIP } from './track.js';
     const track = createTrack(renderer);        needs the renderer to paint its shadows once
     scene.add(track.group);                     leave it where it is, move the camera instead
     track.update(dt, camera, night);            once a frame; night is 0 to 1
     track.signal(3);  track.signal(0, true);    three red lights; green
     track.tree(3);    track.tree(0, true);      the same for the start of the speed strip
     track.roofs(false);                         look into the showroom from above
     track.collisions.free(x, z, radius);        is there room to stand here
     track.dispose();
   WHERE THINGS ARE:
     placeAt(at, side)                           { x, z, yaw } at 0 to 1 of a lap, side in metres
     trackAt(x, z)                               { at, side } the other way round; |side| > HALF is off
     gridSpot(n)                                 the nth starting place
     STRIP                                       { z, from, to, lane, yaw }: driven from x = from to x = to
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
  #bar b{display:grid;place-items:center;min-height:44px;padding:0 16px;border-radius:22px;background:#fff6;font-weight:800}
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
  cat: { whole: true, title: 'Ghibli cats', sky: 'linear-gradient(#8fbfc0,#e6e3c4 52%,#e9c48c 78%,#d9a66e)', label: 'Hand-painted 3D cats with soft fur: tuxedo, ginger tabby, grey tabby, calico and Siamese. Drag to turn it.', wait: 'Brushing the cats…', about: cat, controls: `  <button id="b-cat" aria-live="polite" title="Next cat">Tux</button>
  <button id="b-prev" aria-label="Previous pose">Back</button>
  <button id="b-name" aria-live="polite">Sitting</button>
  <button id="b-next" aria-label="Next pose">Next</button>
  <button id="b-look" aria-pressed="true">Watch the pointer</button>
  <button id="b-night" aria-pressed="false">Night</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>` },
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
  track: { whole: true, title: 'Ghibli race track', sky: 'linear-gradient(#5fb3c4,#cfe3cf 40%,#f5dfae)', label: 'Hand-painted 3D race track on an island, with a showroom, a stand, a bridge and a straight speed strip. Drag to turn it.', wait: 'Painting the race track…', about: track, controls: `  <button id="b-prev" aria-label="Previous place">Back</button>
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

/* ---- every car and motorbike by itself, under its own name ---- */
const lists = { cars: 'src/world/carModels.ts', bikes: 'src/world/bikeModels.ts' }, slug = n => n.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), menu = { cars: [], bikes: [] };
const controls = (name, kind) => `  <button id="b-prev" hidden></button>
  <b id="b-name">${name}</b>
  <button id="b-next" hidden></button>
  <button id="b-go" aria-pressed="false">${kind === 'cars' ? 'Drive' : 'Ride'}</button>
  <button id="b-horn" aria-pressed="false">Horn</button>${kind === 'cars' ? `
  <button id="b-in">Get in</button>` : ''}
  <button id="b-spin" aria-pressed="true">Turn round</button>`;
const head = (name, line, file, kind, source) => `/* =====================================================================
   ${name.toUpperCase()}: ${line}
   Built in code: no model, image or sound downloads. The only outside
   file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (${source}) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy ${file}.js next to your code):
${kind === 'cars' ? `     import { createCar, CarEngine, Horn, HORNS } from './${file}.js';
     const car = createCar(); scene.add(car.group);     a normal THREE.Group: move and turn it
     car.speed = 12; car.steer = .2; car.rpm = .4;      metres a second, radians, 0 to 1
     car.update(dt);                                    once a frame, after moving the group
     car.seats                                          where the hips of everybody go, the driver first
     car.plan.voice                                     its engine, for new CarEngine(audio, audio.destination, voice)
     car.dispose();` : `     import { createBike, BIKE_LIST, SuperbikeEngine, Horn, HORNS, gripAt } from './${file}.js';
     const bike = createBike(); scene.add(bike.group);  a normal THREE.Group: move and turn it
     bike.pose.speed = 12; bike.pose.steer = .1;        metres a second, radians
     bike.pose.lean = -.2; bike.pose.stand = 0;         radians; side stand: 1 out, 0 folded
     bike.update(dt);                                   once a frame
     BIKE_LIST[0].frame, BIKE_LIST[0].voice             where a rider touches it; its engine
     bike.dispose();`}
   It faces +z, stands on y = 0 and is in metres.
   AS A PICTURE ON A PAGE: <iframe src="${file}.html?embed"> is transparent, with no buttons.
   ===================================================================== */
`;
const SKY = 'linear-gradient(#7fb9bd,#cfe3cf 50%,#f5dfae)', save = (kind, file, name, html, js) => { writeFileSync(`reference/${kind}/${file}.html`, html); writeFileSync(`reference/${kind}/${file}.js`, js); console.log(`reference/${kind}/${file}.html ${(html.length / 1024).toFixed(0)} KB, .js ${(js.length / 1024).toFixed(0)} KB`); };
await Promise.all(Object.entries(lists).map(async ([kind, list]) => {
  mkdirSync(`reference/${kind}`, { recursive: true });
  await Promise.all([...readFileSync(list, 'utf8').matchAll(/import \{ (\w+) \} from '\.\/(?:cars|bikes)\/(\w+)'/g)].map(async ([, id, src]) => {
    const source = `src/world/${kind}/${src}.ts`, [, name, line] = readFileSync(source, 'utf8').match(/name: '((?:[^'\\]|\\.)*)', line: '((?:[^'\\]|\\.)*)'/).map(t => t.replaceAll("\\'", "'")), file = slug(name), one = only(kind, src, id), about = head(name, line, file, kind, source), whole = kind === 'cars';
    const [demo, model] = await Promise.all([bundle(`src/reference/${kind}Page.ts`, whole, one), bundle(`src/reference/${kind}Model.ts`, whole, one)]);
    menu[kind].push([list === lists.cars ? 0 : 1, name, `${kind}/${file}.html`, line]); save(kind, file, name, page({ title: name, sky: SKY, label: `Hand-painted 3D ${name}. Drag to turn it.`, wait: `Painting the ${name}…`, about, controls: controls(name, kind) }, demo), about + model);
  }));
}));
{ // the motorbike in the garage has more buttons than the others, and its own paint shop
  const name = 'Kawasaki Ninja H2R', file = slug(name), [demo, model] = await Promise.all([bundle('src/reference/bikePage.ts'), bundle('src/reference/bikeModel.ts')]), about = bike.replaceAll('bike.js', `${file}.js`).replaceAll('bike.html', `${file}.html`).replace('GHIBLI SUPERBIKE', name.toUpperCase());
  save('bikes', file, name, page({ ...MODELS.bike, title: name, label: `Hand-painted 3D ${name}. Drag to turn it.`, about }, demo), about + model); menu.bikes.push([1, name, `bikes/${file}.html`, 'The one in the garage']); }
const entry = ([, name, href]) => `<a href="${href}" target="view">${name}</a>`, byName = (a, b) => a[1].localeCompare(b[1]), group = (title, items) => `<h2>${title}</h2>\n${items.join('\n')}`;
writeFileSync('reference/index.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Everything in the reference folder</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  *{box-sizing:border-box}
  html,body{margin:0;height:100%}
  body{display:grid;grid-template-columns:270px 1fr;background:#f3e6cf;color:#2a1a0e;font:600 15px/1.4 "Nunito","Segoe UI",system-ui,sans-serif}
  nav{overflow:auto;padding:16px}
  h2{margin:18px 0 6px;font-size:16px}
  h2:first-child{margin-top:0}
  a{display:block;padding:9px 12px;border-radius:10px;color:inherit;text-decoration:none}
  a:hover{background:#fff8}
  a[aria-current]{background:#2a1c11;color:#fbe9c8}
  a:focus-visible{outline:3px solid #1f5a86;outline-offset:-2px}
  iframe{width:100%;height:100%;border:0;display:block}
  @media(max-width:700px){body{grid-template-columns:1fr;grid-template-rows:38% 62%}}
</style>
</head>
<body>
<nav>
${group('Cars', menu.cars.sort(byName).map(entry))}
${group('Motorbikes', menu.bikes.sort(byName).map(entry))}
${group('Everything else', [['Character', 'character'], ['Character: moves', 'moves'], ['Cats', 'cat'], ['Race track', 'track'], ['Beach', 'beach'], ['Beach animals', 'animals'], ['Shark', 'shark'], ['All cars on one page', 'cars'], ['All showroom bikes on one page', 'bikes']].map(([n, f]) => entry([0, n, f + '.html'])))}
</nav>
<iframe name="view" title="The chosen model" src="${menu.cars[0][2]}"></iframe>
<script>
  const links = [...document.querySelectorAll('a')], mark = a => links.forEach(l => l === a ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
  links.forEach(a => a.addEventListener('click', () => mark(a))); mark(links[0]);
</script>
</body>
</html>
`); console.log('reference/index.html');
