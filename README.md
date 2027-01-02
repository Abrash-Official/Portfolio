# Abrash Arshad: 3D House Portfolio

An interactive, hand-painted 3D house built with Vite, TypeScript and Three.js. No 3D model files, no physics engine: every wall, cushion, roof tile and trophy is generated in code.

## Four views

| View | What it is | Direct link |
|---|---|---|
| TPP | Third-person view, where a visit starts: the camera follows the character, with ceilings and a roof on the house | `/` |
| 3D | The open dollhouse, seen from above | `/#3d` |
| FPP | First-person view: through his own eyes, on foot, on the motorbike and at the wheel | `/#fpp` |
| 2D | A plain page with the same content. It does not download the 3D code | `/#classic` |

Switch with the menu at the top right, or press V to go from 3D to TPP to FPP.

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm run build      # type check, asset check, then dist/
npm run preview    # serve dist/ locally
```

Needs Node 20.19 or newer.

## Change the content

Everything the site says lives in [`src/data/portfolioData.ts`](src/data/portfolioData.ts): bio, links, projects, skills, milestones, TV channels, achievements. The page title, share text and JSON-LD are in [`index.html`](index.html).

To offer a résumé, put a PDF in `public/assets/` and set `profile.resume` to its path (for example `/assets/Abrash_Resume.pdf`). It is off by default.

Files under `/assets/*` are cached for a year. When you replace a picture, give it a new file name so visitors see it.

## Controls

| | Desktop | Touch |
|---|---|---|
| Walk | WASD, arrow keys, or click the floor | Thumbstick, or tap the floor |
| Run | Hold Shift (long click-walks run too) | Push the thumbstick to the edge |
| Jump | Space | Jump button |
| Use things | E nearby, or click them | Tap them, or the button that appears |
| Stand up | Esc, Space, or just walk | Stand up button |
| Laugh | L | |
| Look around | Scroll to zoom, drag to turn. In TPP and FPP, click once to look with the mouse and press Esc to free it | Pinch to zoom, drag to turn |
| Switch 3D / TPP / FPP / 2D | V, or the menu at the top right | The menu at the top right |

In TPP and FPP a click on the floor does not walk: use WASD, or on touch the thumbstick.

He can hop onto the coffee table, the gallery bench, the stools and the tyres, and over the garden fence.

### Lights, seats and music

Every lamp can be switched on its own: walk up and press E, or click it. The switch on the wall of each room turns all of its lights off or on. Ceiling lamps hang from the ceiling, so they can only be clicked in TPP. Screens and arcade machines stay on.

He can sit on the sofa, both stools at the round table, the desk and gaming chairs, the beanbag, the floor cushions, the gallery bench and the garage stool, and on the beach in the deck chairs, on the logs, at the bar and lying in the hammock. The record player in the living room plays a small tune made in code.

### The beach

Sand runs all the way round the garden and slopes into the sea. There are deck chairs under sunshades, a volleyball net, a juice bar, a campfire with logs to sit on, a hammock, a rowing boat, surfboards, a lifeguard's chair and a sandcastle. E at the juice bar gives him a coconut to drink, E at the fire lights it or puts it out, and the beach ball flies when he or the motorbike runs into it.

He leaves footprints, walks a little slower on sand and slower still in the water. Every floor has its own footsteps: wood, rug, tiles, stone, grass, dry sand, wet sand and water.

### Swimming and wildlife

Walk into the sea, or click on it, and he swims once it is too deep to stand: front crawl, faster while running, and treading water when he stops. His clothes and hair come out wet and dripping, and dry in about a minute.

Clownfish, blue tangs, butterflyfish, parrotfish and sardines live in the shallows with sea turtles, rays, jellyfish and two dolphins. Crabs, hermit crabs and a turtle walk on the sand. Gulls and sandpipers move off when he comes near, pelicans float and glide along the coast, and a sea eagle circles overhead.

### The sharks

Five of them swim round the island, well away from the beach. They dive, leap now and then, and one comes nearer when you stand at the water's edge. Swim out about 10 metres and they notice: turn back and they give up, stay or go on and they attack. Then the visit starts again in the living room.

### The motorbike

It stands in the garage. Walk up to it and press E (or tap it) to get on. The garage door and any door ahead open by themselves.

| | Desktop | Touch |
|---|---|---|
| Ride | W gas, S brake and reverse, A and D steer, the same in every view | In TPP and FPP: stick up for gas, sideways to steer, down to reverse. In 3D: the stick points the way |
| Ride there by itself (3D) | Click where to go | Tap where to go |
| Faster | Hold Shift | Push the stick to the edge |
| Brake | Space | Brake button |
| Get off | E or Esc | Get off button |

It turns like a real one: at walking pace it goes where the bars point, and faster than that it has to lean first, with the bars almost straight and the back wheel following its own line. Holding a full turn costs speed.

It is slow indoors and fast on grass and paving. On sand it only reaches about half its speed, slides a little, throws up sand and leaves tracks, and the sea slows it to a crawl. The engine and the tyres sound different on each. It stays where you leave it until the page is reloaded.

### The race track

The road in front of the garage goes over a bridge to an island with a circuit. The *Race* button takes you straight there. Drive or ride onto the track and the clock starts at the line; a lap only counts if it goes all the way round without leaving the road.

Beside the track is a showroom: Bugatti Chiron, Koenigsegg Jesko, Lamborghini Aventador, Ferrari F40, McLaren P1, Porsche 911 GT3, Nissan Skyline GT-R, Ford Mustang, a formula car, Fiat 500 and Mercedes G-Class. Next to them, right beside the road, stand six motorbikes: Ducati Panigale V4, Harley-Davidson Softail, BMW R 1250 GS, KTM 450 SX-F, Triumph Thruxton R and Vespa Primavera. Each has its own speed, grip, engine sound and horn, and every car its own dashboard, steering wheel and working mirrors; the Harley leans less, the KTM and the BMW mind grass and sand less.

| | Desktop | Touch |
|---|---|---|
| Get in a car, or out of it | E at either door: the wheel on the driver's side, the seat beside it on the other. F for the seat behind, or the other one in front | Tap it, *Exit* button |
| Another seat, while it stands still | Q | *Seat* button |
| Horn: a different one in each | H, or hold the mouse button in TPP and FPP | *Horn* button |
| Sit on the back of a motorbike | F | *Back seat* button |
| Drive | The same keys as the motorbike | The same as the motorbike |
| Get on a motorbike, or off it | E | Tap it, *Exit* button |
| Start a race: five lights, three laps | F in a car or on a motorbike | *Race* button |
| Back onto the road when stuck | R | *Reset* button |

Before a race the road is cleared: cars and bikes that were left on the track go back to the showroom.

Your best lap in each vehicle is kept in the browser, and after that its ghost drives along for you to beat. Other people cannot join yet: `src/race/` keeps every vehicle as a small packed state and a race takes any number of drivers, so a server that passes those states on is what is missing. The speedometer counts double, because the circuit is small.

### The speed strip

A kilometre dead straight, long enough for every car and motorbike to reach its top speed, on piles in the sea north of the house. The *Strip* button takes you there, with the car or motorbike you sit in; on foot you find a Koenigsegg waiting at the start. You can also drive there: the road begins beside the showroom.

Press F (or *Race*) and wait for the lights. The clock runs from green to the chequered line, then there is room to brake and turn round. Your best time and top speed in each vehicle are kept in the browser, and its ghost drives along in the other lane next time. Everything counts at the scale of the model, so the strip is half as long as it says.

### The cats

Five cats live here: Tux, Ginger, Smokey, Patches and Mocha, each with its own coat, build and eyes. They have real fur: strands over a body that bends with its bones, eyes with slit pupils that widen in the dark, whiskers, and eyelids that blink. Each lives its own life: it wanders through every room and the garden, uses the flaps in the doors, naps in its favourite place, washes, sits on the furniture, and waits its turn at the two bowls by the garage door.

| | Desktop | Touch |
|---|---|---|
| Ask it to follow you, or to stay | E next to it | The button that appears |
| Pet it | F next to it, or click it | Pet button, or tap it |
| Pick it up, or put it down | G | *Pick up* and *Put down* |
| Call them all from anywhere, or let them go | C, or the paw button at the top | *Call the cats* in the menu |
| Fill the bowls, or call them to eat when they are full | E next to the bowls | The button that appears |

While they follow you they come along through doors and room buttons and sit next to you on the sofa, and one rides on the back of the motorbike. A cat in your arms goes where you go; before you sit down, drive or swim you put it down.

### Achievements

There are 32, and each one lights a golden trophy on the four steps in the Achievement Gallery. Walk up to them, or sit on the bench there, for the list with a hint for each. They are kept in the browser, and the same list has a button to start again.

- **In the house:** Welcome Home, Couch Potato, Channel Surfer, Open Sesame, Code Inspector, Arcade Regular, Lights Out, Musical Chairs, Vinyl Lover
- **Getting about:** Grand Tour, Spring Heels
- **Cats:** Cat Person, Armful of Cat, Cat Parade
- **Beach and sea:** Shark Spotter, Into the Blue, Shark Bait, Island Time, Do Not Disturb, Night Owl
- **Cars and motorbikes:** Full Throttle, Behind the Wheel, Shotgun, Make Some Noise, Eyes on the Road, Two Wheels Good, The Collector
- **Track and strip:** Need for Speed, Clean Lap, Chequered Flag, Straight Shooter, The 300 Club

### Materials, plants and motion blur

Plaster, planks, bark, tiles, stone, cloth, leather, brushed metal, car paint and the rest are physically based textures (relief, roughness, metal and lacquer) under the painted light. There are no image files for them: the graphics card draws all 22 once while the page loads. Trees, bushes, ferns, flowers, ivy, toadstools and rocks are grown in code, each one different.

Motion blur shows when something is fast: driving, riding and, a little, running. The road streaks past and the wheels blur round their axles, while the car or bike stays sharp. The *FPS* button at the top shows live how many frames a second really reach the screen. The *Motion blur* button (in the menu on small screens) turns it off. It works in High and Low quality, a little lighter in Low, and is off to begin with for visitors whose system asks for less motion.

### Speed

There is no limit on frames per second other than the screen's own. To keep the number up, only what can be seen is drawn: the triangles of the house, the track, the cars and the motorbikes are sorted into small groups that lie close together, and each frame only the groups inside the picture go to the graphics card, still in one call per mesh. Cars and motorbikes are drawn nearest first, so what they hide is never painted. If a device still falls below about 42 frames per second, the picture gets a little less sharp, and then the quality goes to Low. A quality you choose yourself is left alone.

Laptops with two graphics chips often give the browser the slower one. In Windows, *Settings, System, Display, Graphics* lets you set your browser to *High performance*; restart the browser after that.

### Phones and tablets

On small screens the rooms and settings are in the menu at the top right, which also has full screen where the browser allows it. *Add to Home Screen* opens the house like an app (`public/manifest.webmanifest`). While the page loads, the house measures how fast the device draws and picks the sharpness and quality that suit it; if it still cannot keep up later, the picture is drawn a little less sharply.

## Deploy to Netlify

`netlify.toml` holds all the settings.

- **From Git:** push this folder to GitHub, then in Netlify choose *Add new project*, *Import an existing project*, and pick the repository. The build command and publish folder are filled in.
- **Drag and drop:** run `npm run build` and drop the `dist` folder on https://app.netlify.com/drop. The same caching and redirect rules ship inside it as `_headers` and `_redirects`.

Then add `abrash.dev` under *Domain management*.

## Where things are

```
src/main.ts                 start-up: loader, theme, 2D view, loads the 3D house
src/App.ts                  the 3D house: loop, quality, walking, doors, interactions
src/avatar/                 the character (geometry, shaders, animation)
src/avatar/grasp.ts         closes the fingers round a steering wheel or a handlebar
src/world/HouseBuilder.ts   walls, doors, lights, shadows, draw calls, which rooms are in sight in TPP
src/world/roof.ts           ceilings, full outer walls, windows and roof, built the first time TPP opens
src/world/furniture.ts      what is in each room
src/world/layout.ts         floor plan, coastline, height of the ground and what it is made of
src/world/Bike.ts           the motorbike: riding
src/world/mount.ts          getting on and off it, step by step
src/world/superbike.ts      its shape and colours
src/world/bikeFrame.ts      where the rider sits, holds on and puts their feet
src/world/circuit.ts        where the race track, the bridge, the showroom and the speed strip are
src/world/Dragstrip.ts      the speed strip
src/world/Speedway.ts       what they look like
src/world/Rack.ts           the motorbikes of the showroom, drawn together
src/world/bikeModels.ts     the list of them
src/world/bikes/            a file for each: shape, seat, handling and engine
src/world/bikeKit.ts        what motorbikes are made with
src/world/Cars.ts           the cars: getting in, driving, parking, the ghost
src/world/carModels.ts      the list of cars
src/world/cars/             a file for each: shape, colours, handling and engine
src/world/cockpit.ts        dashboards, seats and steering wheels
src/world/Mirrors.ts        what the mirrors show in first person
src/systems/horns.ts        the horn of every car and motorbike
src/world/carKit.ts         what car bodies are made with
src/world/Clusters.ts       leaves out what the camera cannot see
src/world/order.ts          puts triangles in the order that is quickest to draw
src/world/shaders.ts        how walls, floors, sky and sea are painted
src/world/letters.ts        the lettering on cars and bikes
src/race/DragRun.ts         a timed run down the speed strip
src/race/                   how cars drive, laps and races, recorded laps, vehicle states for multiplayer
src/world/Cats.ts           the five cats together: who follows, who eats next, which one is carried
src/world/Cat.ts            one cat: where it goes, following, eating, riding along
src/world/catLooks.ts       what each cat looks like
src/world/catBody.ts        its poses and movements
src/world/catSkin.ts        its body, fur, eyes and colours
src/world/materials.ts      the textures of all materials, and how light falls on them
src/world/procedural.ts     trees, bushes, rocks, ferns, ivy and flowers, grown from a number
src/world/MotionBlur.ts     motion blur
src/world/beach.ts          what is on the beach and where
src/world/beachProps.ts     the shape of each thing on it
src/world/BeachBall.ts      the ball: bouncing, rolling, floating
src/world/Tracks.ts         footprints, tyre tracks, flying sand and spray
src/world/lights.ts         every lamp and wall switch, and which are on
src/world/windows.ts        where the windows are cut through the walls
src/world/Sharks.ts         the sharks: where they swim, dive, leap and attack
src/world/sharkBody.ts      their shape, colours, tail stroke and jaws
src/world/attack.ts         the leap out of the water, second by second
src/world/ShoreLife.ts      fish, turtles, crabs and birds: where they are and what they do
src/world/creatures.ts      their shapes, colours and movements
src/world/                  collisions, path finding, interactions, sky, textures
src/systems/FollowCamera.ts the third-person and first-person camera
src/systems/                dollhouse camera, input, sound, storage, achievements
src/games/                  Data Snake and Neural Breaker (loaded on demand)
src/ui/                     HUD, windows, 2D view, icons
src/systems/SuperbikeEngine.ts  the engine sound of every car and motorbike
src/systems/voices.ts       what each engine is like: when its cylinders fire, its revs, pipes and turbos
src/reference/              the pages round the standalone models
reference/index.html         the list of everything in this folder: open this one first
reference/cars/             one page and one module for every car, under its name: bugatti-chiron.html, bugatti-chiron.js
reference/bikes/            the same for every motorbike: vespa-primavera.html, kawasaki-ninja-h2r.html
reference/character.html    the original character study
reference/bike.html         the motorbike on its own: open it in a browser
reference/bike.js           the motorbike as a module for other three.js projects (how to use it is at the top)
reference/shark.html        a shark on its own
reference/shark.js          the shark as a module, one or many at once
reference/cat.html          the five cats, in all their poses
reference/cat.js            the same as a module: createCat()
reference/beach.html        the beach things on their own, one at a time or all together
reference/beach.js          the same as a module: createBeach('palm')
reference/animals.html      every fish, turtle, crab and bird on its own
reference/animals.js        the same as a module: createAnimal('turtle')
reference/cars.html         every car on its own, with its engine
reference/cars.js           the same as a module: createCar('jesko')
reference/bikes.html        every motorbike of the showroom on its own, with its engine
reference/bikes.js          the same as a module: createBike('vespa')
reference/track.html        the race track, showroom, bridge and speed strip on their own
reference/track.js          the same as a module: createTrack(renderer)
reference/moves.html        the character sitting by the fire, swimming, wet, drinking, lying down, getting on the bike, attacked by a shark
reference/moves.js          the character with all of that as a module
```

`npm run reference` rebuilds all of these except character.html after a change to any of them.
