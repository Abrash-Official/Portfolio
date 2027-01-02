/**
 * Puts triangles in an order in which neighbours follow one another. The graphics card remembers the last few corners it has worked out, and this way it can use most of them
 * again instead of working them out anew. The shape stays exactly the same. (After Sander, Nehab and Barczak, "Fast Triangle Reordering for Vertex Locality", 2007.)
 */
const KEPT = 20;
let ids = new Int32Array(0);   // one more than the short number of each corner, all 0 between calls
export function order(list: ArrayLike<number>): Uint32Array {
  const total = list.length, corner = new Int32Array(total), name: number[] = []; let high = 0; for (let i = 0; i < total; i++) if (list[i] > high) high = list[i]; if (ids.length <= high) ids = new Int32Array(high * 2 + 1);
  for (let i = 0; i < total; i++) { const v = list[i]; if (!ids[v]) ids[v] = name.push(v); corner[i] = ids[v] - 1; } for (const v of name) ids[v] = 0;
  const n = name.length, left = new Int32Array(n), from = new Int32Array(n + 1), seen = new Int32Array(n), done = new Uint8Array(total / 3), out = new Uint32Array(total), stack: number[] = []; let to = 0; for (const v of corner) left[v]++; for (let v = 0; v < n; v++) from[v + 1] = from[v] + left[v];
  const fill = from.slice(), at = new Int32Array(total); for (let i = 0; i < total; i++) at[fill[corner[i]]++] = i / 3 | 0;
  let now = KEPT + 1, v = 0, next = 0; while (v >= 0) {
    const ring: number[] = []; for (let j = from[v]; j < from[v + 1]; j++) { const t = at[j]; if (done[t]) continue; done[t] = 1; for (let k = 0; k < 3; k++) { const c = corner[t * 3 + k]; out[to++] = name[c]; stack.push(c); ring.push(c); left[c]--; if (now - seen[c] > KEPT) seen[c] = now++; } }
    let best = -1, most = -1; for (const c of ring) if (left[c] > 0) { const age = now - seen[c], p = age + 2 * left[c] <= KEPT ? age : 0; if (p > most) { most = p; best = c; } }
    while (best < 0 && stack.length) { const c = stack.pop()!; if (left[c] > 0) best = c; } while (best < 0 && next < n) { if (left[next] > 0) best = next; next++; } v = best;
  } return out;
}
