// Fails the build if any /assets/... path mentioned in the source does not exist in public/.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const missing = new Set(), seen = new Set(), look = (path, where) => { seen.add(path); if (!existsSync(join('public', path))) missing.add(`${path}  (in ${where})`); };
for (const f of ['index.html', ...walk('src').filter(p => /\.(ts|css)$/.test(p))]) {
  const s = readFileSync(f, 'utf8').replace(/^\s*(\/\*\*|\/\/).*$/gm, ''), base = {};
  for (const m of s.matchAll(/const (\w+) = (?:(\w+) \+ )?'([^']*\/)';/g)) base[m[1]] = (m[2] ? base[m[2]] ?? '' : '') + m[3];
  for (const m of s.matchAll(/(?:https:\/\/abrash\.dev)?(\/assets\/[\w./-]+\.\w+)/g)) look(m[1], f);
  for (const m of s.matchAll(/\b(\w+) \+ '([\w./-]+\.\w+)'/g)) if (base[m[1]]) look(base[m[1]] + m[2], f);
}
if (missing.size) { console.error('Missing assets:\n  ' + [...missing].join('\n  ')); process.exit(1); }
console.log(`Assets: all ${seen.size} referenced files exist.`);
