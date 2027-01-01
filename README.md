# Abrash Arshad: 3D House Portfolio

An interactive, hand-painted 3D house built with Vite, TypeScript and Three.js. No 3D model files, no physics engine: every wall, cushion, roof tile and trophy is generated in code.

## Four views

| View | What it is | Direct link |
|---|---|---|
| 3D | The open dollhouse, seen from above | `/` |
| TPP | Third-person view: the camera follows the character, with ceilings and a roof on the house | `/#tpp` |
| FPP | First-person view: through his own eyes, on foot, on the motorbike and at the wheel | `/#fpp` |
| 2D | A plain page with the same content. It does not download the 3D code | `/#classic` |

Switch with the buttons at the top, or press V to go from 3D to TPP to FPP.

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
| Switch 3D / TPP / FPP | V, or the buttons at the top | The buttons at the top |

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
| Get in a car, or out of it | E at either door: the wheel on the driver's side, the seat beside it on the other. F for the seat behind, or the other one in front | Tap it, *Get out* button |
| Another seat, while it stands still | Q | *Change seat* button |
| Horn: a different one in each | H, or hold the mouse button in TPP and FPP | *Horn* button |
| Sit on the back of a motorbike | F | *Change seat* button once on it |
| Drive | The same keys as the motorbike | The same as the motorbike |
| Get on a motorbike, or off it | E | Tap it, *Get off* button |
| Start a race: five lights, three laps | F in a car or on a motorbike | *Start a race* button |
| Back onto the road when stuck | R | *Back on track* button |

Before a race the road is cleared: cars and bikes that were left on the track go back to the showroom.

Your best lap in each vehicle is kept in the browser, and after that its ghost drives along for you to beat. Other people cannot join yet: `src/race/` keeps every vehicle as a small packed state and a race takes any number of drivers, so a server that passes those states on is what is missing. The speedometer counts double, because the circuit is small.

### The cat

It lives its own life: it wanders through every room and the garden, uses the flaps in the doors, naps, washes, sits on the furniture, and eats and drinks from its two bowls by the garage door.

| | Desktop | Touch |
|---|---|---|
| Ask it to follow you, or to stay | E next to it | The button that appears |
| Pet it | F next to it, or click it | Pet button, or tap it |
| Call it from anywhere, or let it go | C, or the paw button at the top | *Cat* in the menu |
| Fill the bowls, or call it to eat when they are full | E next to the bowls | The button that appears |

While it follows you it comes along through doors and room buttons, sits next to you on the sofa, and rides on the back of the motorbike.

### Phones and tablets

On small screens the rooms and settings are in the menu at the top right, which also has full screen where the browser allows it. *Add to Home Screen* opens the house like an app (`public/manifest.webmanifest`). If a phone cannot keep up, the picture is drawn a little less sharply.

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
src/world/circuit.ts        where the race track, the bridge and the showroom are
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
src/world/letters.ts        the lettering on cars and bikes
src/race/                   how cars drive, laps and races, recorded laps, vehicle states for multiplayer
src/world/Cat.ts            the cat: where it goes, following, eating, riding along
src/world/catBody.ts        its shape and movements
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
reference/beach.html        the beach things on their own, one at a time or all together
reference/beach.js          the same as a module: createBeach('palm')
reference/animals.html      every fish, turtle, crab and bird on its own
reference/animals.js        the same as a module: createAnimal('turtle')
reference/cars.html         every car on its own, with its engine
reference/cars.js           the same as a module: createCar('jesko')
reference/bikes.html        every motorbike of the showroom on its own, with its engine
reference/bikes.js          the same as a module: createBike('vespa')
reference/track.html        the race track, showroom and bridge on their own
reference/track.js          the same as a module: createTrack(renderer)
reference/moves.html        the character sitting by the fire, swimming, wet, drinking, lying down, getting on the bike, attacked by a shark
reference/moves.js          the character with all of that as a module
```

`npm run reference` rebuilds all of these except character.html after a change to any of them.
