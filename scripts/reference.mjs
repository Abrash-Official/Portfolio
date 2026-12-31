// Writes reference/bike.html (one file, opens on its own) and reference/bike.js (a module for other three.js projects)
// from the same source the portfolio uses. Run it after changing the bike:  npm run reference
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const VERSION = JSON.parse(readFileSync('package.json', 'utf8')).dependencies.three;
const onlyPaintNames = { name: 'fx', setup(b) {   // the house's own shaders are not needed here, only the list of surface effects
  b.onLoad({ filter: /world[\\/]shaders\.ts$/ }, a => ({ loader: 'ts', contents: readFileSync(a.path, 'utf8').match(/export const FX = .*/)[0] })); } };
const bundle = async entry => (await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', target: 'es2022', charset: 'utf8', external: ['three'], plugins: [onlyPaintNames], legalComments: 'none' })).outputFiles[0].text;
const [page, model] = await Promise.all([bundle('src/reference/bikePage.ts'), bundle('src/reference/bikeModel.ts')]);
const about = `/* =====================================================================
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
     engine.shift();  engine.stop();
   AS A PICTURE ON A PAGE: <iframe src="bike.html?embed"> is transparent, with no buttons.
   ===================================================================== */
`;
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Ghibli superbike</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  *{box-sizing:border-box}
  html,body{margin:0;height:100%}
  body{background:linear-gradient(#7fb9bd,#f0d9a0 48%,#f0a557 78%,#d9803a);color:#2a1a0e;font:600 15px/1.4 "Nunito","Segoe UI",system-ui,sans-serif;overflow:hidden}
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
<div id="stage" role="img" aria-label="Hand-painted 3D superbike: black fairings, a green frame and a big titanium exhaust. Drag to turn it."></div>
<div id="bar" role="group" aria-label="Bike controls">
  <button id="b-engine" aria-pressed="false">Start engine</button>
  <button id="b-rev">Hold to rev</button>
  <button id="b-ride" aria-pressed="false">Ride</button>
  <button id="b-colour">Colour: Green</button>
  <button id="b-spin" aria-pressed="true">Turn round</button>
  <button id="b-scene" aria-pressed="true">Sunset</button>
</div>
<div id="msg">Painting the bike…</div>
<script type="module">
${about}${page.replaceAll('</script', '<\\/script')}</script>
</body>
</html>
`;
writeFileSync('reference/bike.html', html); writeFileSync('reference/bike.js', about + model);
console.log(`reference/bike.html ${(html.length / 1024).toFixed(0)} KB, reference/bike.js ${((about + model).length / 1024).toFixed(0)} KB`);
