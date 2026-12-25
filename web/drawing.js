// Draws each engine as a moving cutaway, black on white. Sizes are in bores; the crank runs along x, front at the left.
// drawing(canvas) returns { set(engine), draw(state), turn(dx, dy), reset() }.
const drawing = (() => {
const { PI, sin, cos, hypot, max, min, abs, atan2, sqrt } = Math, TAU = 2 * PI, RAD = PI / 180;
const mod = (a, n) => ((a % n) + n) % n, lerp = (a, b, t) => a + (b - a) * t, seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- matrices, column by column -----------------------------------------------------------
const mul = (a, b) => seq(16, i => { const c = i >> 2 << 2, r = i & 3; return a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3]; });
const move = (x, y = 0, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const rotX = a => [1, 0, 0, 0, 0, cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1];
const rotY = a => [cos(a), 0, -sin(a), 0, 0, 1, 0, 0, sin(a), 0, cos(a), 0, 0, 0, 0, 1];
const rotZ = a => [cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const size = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const chain = (...m) => m.reduce(mul), at = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[r + 4] * p[1] + m[r + 8] * p[2] + m[r + 12]);
const ALONG = rotZ(-PI / 2);                               // turns something that stands up so it lies along x

// ---- solids: points, and faces that list their points anticlockwise seen from outside -----------
const place = (m, ...solids) => solids.flat().map(s => ({ ...s, v: s.v.map(p => at(m, p)) }));
function lathe(profile, n = 22) {                          // turned on y; the profile runs from the bottom, outside, to the top
  const v = [], ring = profile.map(([r, y]) => { const i = v.length; if (r < 1e-6) { v.push([0, y, 0]); return () => i; } for (let k = 0; k < n; k++) v.push([r * cos(k / n * TAU), y, r * sin(k / n * TAU)]); return k => i + k % n; });
  const f = []; for (let j = 0; j + 1 < profile.length; j++) for (let k = 0; k < n; k++) f.push([...new Set([ring[j](k), ring[j + 1](k), ring[j + 1](k + 1), ring[j](k + 1)])]);
  return { v, f: f.filter(q => q.length > 2) };
}
const rod = (r, h, n = 14) => lathe([[0, 0], [r, 0], [r, h], [0, h]], n);
const bar = (x0, x1, r, y = 0, z = 0, n) => place(chain(move(x0, y, z), ALONG), rod(r, x1 - x0, n))[0];
const wheel = (x, w, r, y = 0, z = 0, n = 32) => bar(x - w / 2, x + w / 2, r, y, z, n);
const prism = (o, h, x = 0) => { const n = o.length; if (o.reduce((a, p, i) => a + p[0] * o[(i + 1) % n][1] - p[1] * o[(i + 1) % n][0], 0) < 0) o = [...o].reverse(); return { v: [...o.map(p => [x - h / 2, ...p]), ...o.map(p => [x + h / 2, ...p])], f: [seq(n, i => n - 1 - i), seq(n, i => n + i), ...seq(n, i => [i, (i + 1) % n, (i + 1) % n + n, i + n])] }; };      // an outline in y, z
const sleeve = (o, q, h, x = 0) => { const n = o.length, a = (k, i) => k * n + i % n; return { v: [o, q].flatMap(l => [-h / 2, h / 2].map(d => l.map(p => [x + d, ...p]))).flat(),
  f: seq(n, i => [[a(0, i), a(0, i + 1), a(1, i + 1), a(1, i)], [a(2, i + 1), a(2, i), a(3, i), a(3, i + 1)], [a(1, i), a(1, i + 1), a(3, i + 1), a(3, i)], [a(0, i + 1), a(0, i), a(2, i), a(2, i + 1)]]).flat() }; };
const box = (x, y, z, w, h, d) => prism([[y - h / 2, z - d / 2], [y + h / 2, z - d / 2], [y + h / 2, z + d / 2], [y - h / 2, z + d / 2]], w, x);
const arc = (y, z, r, a, b, n = 12) => seq(n + 1, i => [y + r * cos(lerp(a, b, i / n)), z + r * sin(lerp(a, b, i / n))]);
const circle = (r, n = 40, y = 0, z = 0) => seq(n, i => [y + r * cos(i / n * TAU), z + r * sin(i / n * TAU)]);
function hull(p) {
  p = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = q => { const h = []; for (const c of q) { while (h.length > 1) { const [a, b] = h.slice(-2); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-9) break; h.pop(); } h.push(c); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
function belt(circles, x, w, t = 0.05, n = 64) {            // a band around some wheels: [y, z, radius]
  const round = k => seq(n, i => { const u = [cos(i / n * TAU), sin(i / n * TAU)], c = circles.reduce((a, b) => a[0] * u[0] + a[1] * u[1] + a[2] > b[0] * u[0] + b[1] * u[1] + b[2] ? a : b); return [c[0] + (c[2] + k) * u[0], c[1] + (c[2] + k) * u[1]]; });
  return sleeve(round(t), round(0), w, x);
}
const cog = (n, r, d = 0.05) => seq(n * 4, i => { const q = i % 4 < 2 ? r : r - d, a = (i + 0.5) / n / 4 * TAU; return [q * cos(a), q * sin(a)]; });
function curve(p, n = 6) {                                  // a smooth line through some points
  const out = []; for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n; k++) { const [a, b, c, d] = [p[max(0, i - 1)], p[i], p[i + 1], p[min(p.length - 1, i + 2)]], t = k / n;
    out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  return [...out, p.at(-1)];
}
function tube(points, r, { n = 12, step = 6, rings = 2 } = {}) {      // r: a radius, or one for each point
  const p = curve(points.map((q, i) => [...q, Array.isArray(r) ? r[i] : r]), step), v = [], s = [], f = [], m = p.length, hair = new Set(); let u = null, run = 0;
  const length = p.reduce((a, q, i) => a + (i ? hypot(...sub(q, p[i - 1])) : 0), 0);
  p.forEach((q, i) => {
    const d = unit(sub(p[min(m - 1, i + 1)], p[max(0, i - 1)])); u = u ? unit(sub(u, d.map(k => k * dot(u, d)))) : unit(cross(d, abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const w = cross(d, u); if (i) run += hypot(...sub(q, p[i - 1]));
    for (let k = 0; k < n; k++) { const a = k / n * TAU; v.push(add(add(q, u, q[3] * cos(a)), w, q[3] * sin(a))); s.push(run / length); if (rings && i % rings === 0 && i && i < m - 1) hair.add(i * n + k + '_' + (i * n + (k + 1) % n)); }
  });
  for (let i = 0; i + 1 < m; i++) for (let k = 0; k < n; k++) f.push([i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k]);
  f.push(seq(n, k => n - 1 - k), seq(n, k => (m - 1) * n + k));
  return { v, s, f, hair };
}

// ---- solids to triangles and lines ------------------------------------------------------------
function triangles(face, v) {
  if (face.length < 5) return seq(face.length - 2, i => [face[0], face[i + 1], face[i + 2]]);
  const o = normal(face, v), drop = [0, 1, 2].reduce((a, b) => abs(o[a]) > abs(o[b]) ? a : b), [i, j] = [[1, 2], [2, 0], [0, 1]][drop], sg = o[drop] > 0 ? 1 : -1;
  const area = (a, b, c) => sg * ((v[b][i] - v[a][i]) * (v[c][j] - v[a][j]) - (v[b][j] - v[a][j]) * (v[c][i] - v[a][i])), left = [...face], out = [];
  for (let guard = 0; left.length > 3 && guard < 2000; guard++) { const n = left.length; let cut = -1;
    for (let k = 0; k < n && cut < 0; k++) { const a = left[(k + n - 1) % n], b = left[k], c = left[(k + 1) % n]; if (area(a, b, c) > 1e-12 && !left.some(q => q !== a && q !== b && q !== c && area(a, b, q) >= 0 && area(b, c, q) >= 0 && area(c, a, q) >= 0)) cut = k; }
    if (cut < 0) cut = 0; out.push([left[(cut + n - 1) % n], left[cut], left[(cut + 1) % n]]); left.splice(cut, 1); }
  return [...out, left];
}
function normal(face, v) { let n = [0, 0, 0]; for (let i = 0; i < face.length; i++) n = add(n, cross(v[face[i]], v[face[(i + 1) % face.length]])); return unit(n); }
function flatten(solids) {
  const fill = [], line = [];
  for (const { v, f, s, hair, sharp = 0.76 } of solids.flat()) {
    const edges = new Map(), n = f.map(q => normal(q, v));
    f.forEach((q, i) => { for (const t of triangles(q, v)) for (const p of t) fill.push(...v[p], s ? s[p] : 0);
      q.forEach((a, k) => { const b = q[(k + 1) % q.length], key = min(a, b) + '_' + max(a, b); (edges.get(key) || edges.set(key, []).get(key)).push(i); }); });
    for (const [key, [i, j = i]] of edges) { const [a, b] = key.split('_'), kind = i === j || dot(n[i], n[j]) < sharp ? 1 : hair && (hair.has(key) || hair.has(b + '_' + a)) ? 0.5 : 0; if (!kind && dot(n[i], n[j]) > 0.9999) continue;
      for (const [e, side] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) line.push(...v[a], ...v[b], ...n[i], ...n[j], e, side, kind); }
  }
  return { fill, line };
}

// ---- the parts every engine shares ----------------------------------------------------------
const PISTON = 0.47, CROWN = 0.36, SKIRT = 0.27, GAP = 0.1, LIFT = 0.17;
const piston = [lathe([[0, -SKIRT + 0.12], [0.38, -SKIRT + 0.12], [0.38, -SKIRT], [PISTON, -SKIRT], [PISTON, CROWN - 0.03], [PISTON - 0.03, CROWN], [0, CROWN]], 28)];
const rings = [0.09, 0.17, 0.25].map(y => lathe([[PISTON - 0.03, y], [PISTON + 0.012, y], [PISTON + 0.012, y + 0.035], [PISTON - 0.03, y + 0.035]], 28));
const valve = [lathe([[0, 0], [0.19, 0], [0.19, 0.03], [0.035, 0.13], [0.028, 0.62], [0.06, 0.62], [0.06, 0.68], [0, 0.68]], 14)];
const gas = [rod(0.485, 1, 28)], ball = [lathe(seq(9, i => [sin(i / 8 * PI), -cos(i / 8 * PI)]), 16)];
const conrod = l => [prism(hull([[0.1, -0.11], [0.1, 0.11], [l - 0.08, 0.075], [l - 0.08, -0.075]]), 0.1), wheel(0, 0.17, 0.215, 0, 0, 24), wheel(0, 0.16, 0.12, l, 0, 18)];
const lobe = (a, w, x) => place(chain(move(x), rotX(a)), prism(hull([...circle(0.1, 20), ...circle(0.045, 12, 0.17, 0)]), w))[0];
const web = (r, back, w, x, a) => place(chain(move(x), rotX(a)), prism(hull([...circle(0.17, 16, r, 0), ...arc(0, 0, back, 108 * RAD, 252 * RAD, 14)]), w))[0];
const plug = y => [lathe([[0, y - 0.04], [0.03, y - 0.04], [0.03, y + 0.1], [0.07, y + 0.1], [0.07, y + 0.22], [0.045, y + 0.22], [0.045, y + 0.5], [0, y + 0.5]], 10)];
const trumpet = (r = 0.2, h = 0.5) => lathe([[r - 0.03, 0], [r, 0], [r, h * 0.6], [r * 1.5, h], [r * 1.42, h], [r - 0.03, h * 0.6], [r - 0.03, 0]], 18);
const propeller = (n, length) => [seq(n, i => { const out = [], w = [0.1, 0.24, 0.3, 0.26, 0.1], tw = [0.9, 0.7, 0.5, 0.36, 0.28];
  const v = w.flatMap((c, k) => { const y = lerp(0.2, length, k / 4), d = 0.05 * (1 - k / 6); return [[-d, -c], [-d, c], [d, c], [d, -c]].map(([x, z]) => at(rotX(i / n * TAU), [x * cos(tw[k]) - z * sin(tw[k]), y, x * sin(tw[k]) + z * cos(tw[k])])); });
  for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) out.push([k * 4 + j, k * 4 + (j + 1) % 4, k * 4 + 4 + (j + 1) % 4, k * 4 + 4 + j].reverse());
  return { v, f: [[0, 1, 2, 3], [19, 18, 17, 16], ...out].map(q => dot(normal(q, v), sub(v[q[0]], v.reduce((a, b) => add(a, b, 1 / v.length), [0, 0, 0]))) < 0 ? [...q].reverse() : q) }; })];
const fan = (n, r0, r1, w) => [wheel(0, w, r0, 0, 0, 24), ...seq(n, i => place(chain(rotX(i / n * TAU), move(0, (r0 + r1) / 2, 0), rotY(0.6)), box(0, 0, 0, 0.03, r1 - r0, w * 1.7))[0])];

// ---- how each engine is laid out --------------------------------------------------------------
// v: degrees each bank leans. order: bank and place along the crank of each cylinder, in firing order.
const inline = (...p) => p.map(k => [0, k]), pairs = (...p) => p.flatMap(k => [[0, k], [1, k]]);
const FOUR = inline(0, 2, 3, 1), SIX = inline(0, 4, 2, 5, 1, 3), PUSH = [[0, 0], [1, 3], [1, 1], [0, 1], [1, 2], [0, 2], [0, 3], [1, 0]];
const VEE = { az: 58, el: 17 }, ROW = { az: 33, el: 17 }, FLAT = { az: 52, el: 34, boxer: true };
const LAYOUT = {
  'Muscle V8': { ...VEE, v: [45, -45], order: PUSH, pushrods: 1, intake: 'carb', exhaust: 'headers' },
  'Supercharged V8': { ...VEE, v: [45, -45], order: PUSH, pushrods: 1, intake: 'blower', exhaust: 'zoomies' },
  'Flat-plane V8': { ...VEE, v: [-45, 45], order: pairs(0, 2, 3, 1), cams: 2, intake: 'cross', exhaust: 'headers' },
  'Exotic V10': { ...VEE, v: [-45, 45], order: pairs(0, 4, 1, 2, 3), cams: 2, intake: 'slab', exhaust: 'headers', muffler: 1 },
  'Grand Tourer V12': { ...VEE, v: [-30, 30], order: pairs(0, 4, 2, 5, 1, 3), cams: 2, intake: 'trumpets', exhaust: 'headers' },
  'Grand Prix V10': { ...VEE, v: [-36, 36], order: pairs(0, 4, 1, 2, 3), cams: 2, intake: 'trumpets', exhaust: 'headers' },
  'Air-cooled Flat-six': { ...FLAT, v: [90, -90], order: [[0, 0], [1, 2], [0, 1], [1, 0], [0, 2], [1, 1]], fins: 1, cams: 1, intake: 'trumpets', exhaust: 'headers', extra: 'fan' },
  'Turbo Straight-six': { ...ROW, order: SIX, cams: 2, intake: 'log', exhaust: 'turbo', turbo: 1.25 },
  'Rally Five-cylinder': { ...ROW, order: inline(0, 1, 3, 4, 2), cams: 2, intake: 'log', exhaust: 'turbo', turbo: 1.1 },
  'Hot Hatch Four': { ...ROW, order: FOUR, cams: 2, intake: 'log', exhaust: 'headers' },
  'Boxer Four Turbo': { ...FLAT, v: [90, -90], order: [[0, 0], [0, 1], [1, 0], [1, 1]], cams: 2, intake: 'log', exhaust: 'turbo', turbo: 0.9 },
  'Cruiser V-twin': { az: 72, el: 8, v: [22.5, -22.5], order: [[0, 0], [1, 0]], fins: 1, pushrods: 2, sway: 12, intake: 'none', exhaust: 'twin' },
  'Superbike Four': { ...ROW, v: [18], order: inline(0, 1, 3, 2), cams: 2, intake: 'trumpets', exhaust: 'headers' },
  'Two-stroke Dirt Bike': { az: 50, el: 12, order: inline(0), fins: 1, ports: 1, exhaust: 'chamber' },
  'Semi-truck Diesel': { ...ROW, order: SIX, cams: 1, intake: 'log', exhaust: 'turbo', turbo: 1.3, extra: 'fan', diesel: 1 },
  'Radial Aircraft': { az: 62, el: 8, sway: 10, order: seq(9, () => [0, 0]), v: [0], radial: 80, fins: 1, pushrods: 3, intake: 'none', exhaust: 'stubs' },
  'Fighter-plane V12': { ...VEE, az: 50, v: [-30, 30], order: [0, 11, 4, 7, 2, 9, 5, 6, 1, 10, 3, 8].map(b => [+(b > 5), b % 6]), cams: 1, intake: 'aero', exhaust: 'stubs' },
  '1.9 TDI': { ...ROW, order: FOUR, cams: 1, intake: 'back', exhaust: 'turbo', turbo: 0.85, diesel: 2 },
  'Street Triple': { ...ROW, v: [14], order: inline(0, 1, 2), cams: 2, intake: 'trumpets', exhaust: 'headers' },
  '2.0 TSI EA888': { ...ROW, order: FOUR, cams: 2, intake: 'rail', exhaust: 'turbo', turbo: 0.95, mid: 1, coils: 1 },
  'Toyota Corolla 2015': { ...ROW, order: FOUR, cams: 2, chain: 1, coils: 1, intake: 'curl', exhaust: 'headers', cat: 1 },
  'VW Type 1 Flat-four': { ...FLAT, v: [90, -90], order: [[0, 0], [1, 1], [1, 0], [0, 1]], fins: 1, pushrods: 4, intake: 'beetle', exhaust: 'headers', extra: 'shroud' },
};
function guess(e) {                                        // an engine this file does not know yet
  const n = e.cylinders.length, two = Math.max(...e.cylinders.map(c => c[1])) === 1, count = [0, 0];
  if (e.cycle === 360) return { ...ROW, order: seq(n, i => [0, i]), ports: 1, exhaust: 'headers' };
  if (two) return { ...VEE, v: [-45, 45], order: e.cylinders.map(([, b]) => [b, count[b]++]), cams: 2, intake: 'plenum', exhaust: 'headers' };
  return { ...ROW, order: ({ 4: FOUR, 5: inline(0, 1, 3, 4, 2), 6: SIX })[n] || seq(n, i => [0, i]), cams: 2, intake: e.turbo ? 'log' : 'trumpets', exhaust: e.turbo ? 'turbo' : 'headers' };
}

// Builds an engine as a list of parts: { solids, tone, cut, pose(state) }. pose returns a matrix, or null to hide the part.
function build(e) {
  if (e.cycle === 1080) return rotary(e);
  const L = LAYOUT[e.name] || guess(e), lean = L.v || [0], stroke = 1 / e.boreStroke, r = stroke / 2, l = max(e.rodRatio * stroke, r + 0.72);
  const top = r + l + CROWN, deck = top + GAP, foot = top - stroke - CROWN - SKIRT, cyc = e.cycle, parts = [], fixed = [], black = [], still = [];
  const n = max(...L.order.map(o => o[1])) + 1, pitch = L.fins ? 1.72 : 1.2, vee = lean.length > 1, off = L.boxer ? pitch / 4 : vee && n > 1 ? 0.1 : 0;
  const cyl = e.cylinders.map(([fire], i) => { const [bank, k] = L.order[i], b = (L.radial ? L.radial * i : lean[bank]) * RAD, x = (k - (n - 1) / 2) * pitch + (bank ? off : -off);
    return { fire, bank, k, b, x, m: chain(move(x), rotX(b)), up: [0, cos(b), sin(b)], side: [0, -sin(b), cos(b)], out: vee ? Math.sign(sin(b)) : -1, pin: mod(b / RAD - fire, 360) }; });
  const x0 = min(...cyl.map(c => c.x)) - 0.62, x1 = max(...cyl.map(c => c.x)) + 0.62, part = (solids, pose, more) => parts.push({ solids: [solids].flat(), pose, ...more });
  const local = (c, x, y, z) => at(c.m, [x, y, z]), phase = (c, a) => mod(a - c.fire, cyc), crank = s => rotX(s.angle * RAD);
  // Where a part goes when the engine is taken apart: along its cylinder, or away along an axis.
  const up = (c, k) => c.up.map(q => q * k), away = (c, k = 1.1) => add(up(c, 2.2), c.side, c.out * k), group = (name, apart) => { if (fixed.length) part(fixed.splice(0), null, { name, apart }); };

  // crankshaft: one throw for cylinders that share a pin
  const throws = []; for (const c of cyl) { const near = throws.find(t => abs(t.x - c.x) < 0.35 && abs(mod(t.pin - c.pin + 180, 360) - 180) < 1); if (near) { near.xs.push(c.x); near.x = near.xs.reduce((a, b) => a + b) / near.xs.length; } else throws.push({ x: c.x, xs: [c.x], pin: c.pin }); }
  throws.sort((a, b) => a.x - b.x);
  const back = min(max(l - r - SKIRT - 0.04, r * 0.8), r * 1.55 + 0.05), shaft = []; let from = x0 - 0.35;
  for (const t of throws) { const tight = L.boxer || (vee && throws.length > n), w = L.radial ? 0.7 : tight ? 0.11 : t.xs.length > 1 && n > 1 ? 0.21 : vee ? 0.16 : 0.15, a = t.pin * RAD, thick = tight ? 0.055 : 0.1;
    shaft.push(bar(from, t.x - w - thick / 2, 0.14), web(r, back, thick, t.x - w, a), web(r, back, thick, t.x + w, a), bar(t.x - w, t.x + w, 0.12, r * cos(a), r * sin(a))); from = t.x + w + thick / 2; }
  shaft.push(bar(from, x1 + 0.3, 0.14)); part(shaft, crank, { name: 'Crankshaft', mark: [x0 - 0.12, 0, 0] });
  const disc = max(0.62, min(0.95, r + 0.42));
  if (!e.propeller) part([wheel(x1 + 0.34, 0.14, disc, 0, 0, 40), prism(cog(36, disc + 0.06), 0.07, x1 + 0.3)], crank, { name: 'Flywheel', mark: [x1 + 0.3, 0, 0], apart: [0.9, 0, 0] });
  if (!e.propeller) part([wheel(x0 - 0.32, 0.17, 0.33), wheel(x0 - 0.42, 0.06, 0.1)], crank, { apart: [-1.5, 0, 0] });
  if (!e.propeller) part(seq(5, i => wheel(x1 + 0.42, 0.02, 0.07, disc * 0.66 * cos(i * TAU / 5), disc * 0.66 * sin(i * TAU / 5), 12)), crank, { tone: 1, apart: [0.9, 0, 0] });
  if (!e.propeller) part(seq(3, i => wheel(x0 - 0.41, 0.02, 0.045, 0.22 * cos(i * TAU / 3), 0.22 * sin(i * TAU / 3), 10)), crank, { tone: 1, apart: [-1.5, 0, 0] });

  // cylinders, pistons, rods and the gas between them
  const wall = L.fins ? (() => { const p = [[0.5, foot]], k = Math.round((deck - foot - 0.25) / 0.13); p.push([0.57, foot]); for (let i = 0; i < k; i++) { const y = foot + 0.25 + i * (deck - foot - 0.25) / k; p.push([0.57, y], [0.8, y], [0.8, y + 0.05], [0.57, y + 0.05]); } return lathe([...p, [0.57, deck], [0.5, deck], [0.5, foot]], 28); })()
    : lathe([[0.5, foot], [0.57, foot], [0.57, deck], [0.5, deck], [0.5, foot]], 28);
  const rodSolid = conrod(l), high = 0.42, wide = L.fins ? 0.78 : pitch / 2;
  const tray = L.ports ? [lathe([[0, deck], [0.8, deck], [0.8, deck + 0.06], [0.5, deck + 0.06], [0.5, deck + 0.14], [0.74, deck + 0.14], [0.74, deck + 0.2], [0.42, deck + 0.2], [0.42, deck + 0.28], [0.62, deck + 0.28], [0.62, deck + 0.34], [0, deck + 0.34]], 28)]
    : [prism([[deck, -0.6], [deck + high, -0.6], [deck + high, -0.53], [deck + 0.09, -0.53], [deck + 0.09, 0.53], [deck + high, 0.53], [deck + high, 0.6], [deck, 0.6]], wide * 2 - (L.fins ? 0 : 0.004))];
  const cut = c => ({ p: [c.x, 0, 0], n: L.radial || L.pushrods === 2 ? [1, 0, 0] : vee && !L.boxer ? null : c.side, axis: c.up });
  for (const c of cyl) {
    const pinAt = s => { const a = (c.pin + s.angle) * RAD; return [c.x, r * cos(a), r * sin(a)]; };
    const rise = s => { const q = phase(c, s.angle) * RAD; return r * cos(q) + sqrt(l * l - (r * sin(q)) ** 2); };
    const slide = s => mul(c.m, move(0, rise(s)));
    part(wall, () => c.m, { cut: cut(c), name: 'Cylinder', mark: [0.53, (foot + deck) / 2, 0], apart: up(c, 1.5) }); part(tray, () => c.m, { cut: cut(c), name: 'Cylinder head', mark: [L.ports ? 0.5 : wide * 0.8, deck + 0.05, 0], apart: up(c, 2.2) });
    part(piston, slide, { name: 'Piston', apart: up(c, 0.75) }); part(rings, slide, { tone: 1, apart: up(c, 0.75) });
    part(rodSolid, s => { const p = pinAt(s), w = at(c.m, [0, rise(s), 0]); return chain(move(...p), rotX(atan2(w[2] - p[2], w[1] - p[1]))); }, { name: 'Connecting rod', mark: [0, l * 0.45, 0], apart: up(c, 0.35) });
    part(gas, s => { const y = rise(s) + CROWN + 0.004; return chain(c.m, move(0, y), size(1, max(0.01, deck - 0.004 - y), 1)); }, { lines: false, apart: up(c, 1.5), tone: s => s.on * (1 - (s.apart || 0)) * burning(e, phase(c, s.angle), L.ports) * (0.6 + 0.4 * s.gas) });
    if (!L.ports) for (const [x, z, from, to] of [[-1, 1, e.ivo, e.ivc], [1, -1, e.evo, e.evc]]) {
      const two = L.cams === 2, vx = two ? 0 : x * 0.23, vz = two ? -z * c.out * 0.25 : 0, open = s => lifted(phase(c, s.angle), from, to) * LIFT, middle = (from + to) / 2, tip = deck + 0.68;
      part(valve, s => mul(c.m, move(vx, deck - 0.002 - open(s), vz)), { name: 'Valve', mark: [0, 0.35, 0], apart: up(c, 2.75) });
      if (L.cams) (c.lobes ||= []).push({ z: vz, x: c.x + vx, a: c.b + PI - (middle + c.fire) / 2 * RAD });
      else pushrod(c, vx, x, open, tip, middle);
    }
    const seat = L.cams === 2 || L.ports ? chain(c.m, move(0, deck + (L.ports ? 0.34 : 0.12))) : chain(c.m, move(0, deck + 0.12, 0.2 * c.out), rotX(0.5 * c.out));
    part(place(seat, L.diesel === 2 ? lathe([[0, 0], [0.06, 0], [0.06, 0.2], [0.15, 0.24], [0.15, 0.5], ...seq(4, i => [[0.2, 0.5 + i * 0.12], [0.2, 0.56 + i * 0.12], [0.13, 0.56 + i * 0.12], [0.13, 0.62 + i * 0.12]]).flat(), [0, 0.98]], 18) : plug(0)), null, { tone: L.ports || L.diesel === 2 ? 0 : 1, name: L.diesel ? 'Injector' : 'Spark plug', mark: 'middle', apart: up(c, L.cams === 2 ? 4.3 : 3.1) });
    if (L.coils) part(place(c.m, box(0, deck + 1.12, 0, 0.26, 0.42, 0.26)), null, { tone: 1, name: 'Ignition coil', apart: up(c, 4.9) });
  }

  // camshafts above the valves
  if (L.cams) for (const bank of new Set(cyl.map(c => c.bank))) { const row = cyl.filter(c => c.bank === bank), y = deck + 0.68 + 0.1, [first] = row;
    for (const z of new Set(row.flatMap(c => c.lobes.map(q => q.z)))) { const middle = at(rotX(first.b), [0, y, z]), front = x0 - 0.1;
      part([bar(front, x1 - 0.1, 0.05), prism(cog(18, 0.24, 0.04), 0.07, front), ...row.flatMap(c => c.lobes.filter(q => q.z === z).map(q => lobe(q.a, 0.13, q.x)))], s => mul(move(0, middle[1], middle[2]), rotX(s.angle / 2 * RAD)), { name: 'Camshaft', mark: [row[0].x + 0.4, 0, 0], apart: up(first, 3.4) });
      still.push([middle[1], middle[2], 0.24]); } }
  if (L.cams) { for (const side of vee ? [1, -1] : [0]) fixed.push(belt([[0, 0, 0.13], ...still.filter(c => !side || Math.sign(c[1]) === side)], x0 - 0.1, 0.05, 0.035)); group(L.chain ? 'Timing chain' : 'Timing belt', [-1.1, 0, 0]); part([prism(cog(12, 0.14, 0.03), 0.07, x0 - 0.1)], crank, { apart: [-1.1, 0, 0] }); }

  // pushrods and rockers: from one cam in the middle (1), at the side of a V-twin (2), from a ring (3), or under a flat engine (4)
  function pushrod(c, vx, x, open, tip, middle) {
    const inner = L.pushrods === 1 ? -c.out : L.pushrods === 4 ? c.out : 0, reach = 0.5;
    const end = inner ? [vx, tip - 0.02, inner * reach] : [-0.62, tip - 0.02, x * 0.2], origin = L.pushrods === 1 ? [c.x + vx, r + 0.62, inner * -0.02] : L.pushrods === 4 ? [c.x + vx, -r - 0.32, c.out * 0.12] : L.pushrods === 2 ? [c.x - 0.62, r + 0.28, sin(c.b) * 0.9 + x * 0.12] : add([c.x - 0.62, 0, 0], at(rotX(c.b), [0, r + 0.62, x * 0.14]));
    const b = at(c.m, end), d = sub(b, origin), w = unit(d), side = unit(cross(w, [1, 0, 0.01])), stand = [...cross(w, side), 0, ...w, 0, ...side, 0, ...origin, 1];
    part([rod(L.pushrods > 1 ? 0.05 : 0.035, hypot(...d), 8)], s => mul(move(...w.map(k => k * open(s) * 0.8)), stand), { name: 'Pushrod', mark: [0, hypot(...d) / 2, 0], apart: up(c, 2.4) });
    const arm = inner ? prism(hull([[0, -0.05], [0.09, -0.05], [0.12, reach * 0.4], [0.07, reach], [0, reach]].map(([y, z]) => [y, z * inner])), 0.09)
      : place(rotY(atan2(vx + 0.62, x * 0.2) + PI), prism(hull([[0, -0.05], [0.09, -0.05], [0.12, 0.35], [0.07, hypot(vx + 0.62, 0.2)], [0, hypot(vx + 0.62, 0.2)]]), 0.09))[0];
    const px = inner ? [vx, tip, inner * reach * 0.4] : [(vx - 0.62) / 2, tip, x * 0.1];
    part([arm], s => { const a = open(s) / reach * 1.5; return chain(c.m, move(vx, tip, 0), move(...sub(px, [vx, tip, 0])), inner ? rotX(-inner * a) : rotZ(a), move(...sub([vx, tip, 0], px))); }, { name: 'Rocker', apart: up(c, 3.4) });
    if (L.pushrods === 1) (black.cam ||= []).push(lobe(PI / 2 * 0 + atan2(w[2], w[1]) - (middle + c.fire) / 2 * RAD, 0.12, origin[0]));
  }
  if (black.cam) part([bar(x0 - 0.1, x1, 0.07), prism(cog(26, 0.32, 0.04), 0.07, x0 - 0.1), ...black.cam], s => mul(move(0, r + 0.45), rotX(s.angle / 2 * RAD)), { name: 'Camshaft', mark: [x0, 0, 0], apart: [0, 1.6, 0] });
  if (L.pushrods === 1) { fixed.push(belt([[0, 0, 0.16], [r + 0.45, 0, 0.32]], x0 - 0.1, 0.05, 0.035)); group('Timing chain', [-1.1, 0, 0]); part([prism(cog(13, 0.17, 0.03), 0.07, x0 - 0.1)], crank, { apart: [-1.1, 0, 0] }); }

  // crankcase, cut open like the cylinders
  if (L.radial) part([place(ALONG, lathe([[foot - 0.02, -0.42], [foot + 0.08, -0.42], [foot + 0.08, 0.42], [foot - 0.02, 0.42], [foot - 0.02, -0.42]], 36))].flat(), null, { cut: { p: [0, 0, 0], n: [1, 0, 0] }, apart: [1.2, 0, 0] });
  else if (L.ports || L.pushrods === 2) { const q = max(back, r + 0.17) + 0.08; part(place(ALONG, lathe([[0.17, -0.4], [q + 0.08, -0.4], [q + 0.08, 0.4], [0.17, 0.4], [0.17, 0.32], [q, 0.32], [q, -0.32], [0.17, -0.32], [0.17, -0.4]], 40)), null, { cut: { p: [L.pushrods ? -0.22 : 0, 0, 0], n: L.pushrods ? [1, 0, 0] : [0, 0, 1] }, name: 'Crankcase', mark: [0, -q, 0], apart: L.pushrods ? [1.3, 0, 0] : [0, -1.5, 0] }); }
  else if (!L.boxer) { const q = max(back, r + 0.2) + 0.1, t = 0.07, U = vee ? (() => { const s = abs(cyl[0].b), p = [foot * cos(s) + 0.57 * sin(s), foot * sin(s) - 0.57 * cos(s)], o = [foot * cos(s) - 0.57 * sin(s), foot * sin(s) + 0.57 * cos(s)]; return [o, [min(o[0] - 0.05, 0), max(q, o[1] * 0.9)], [-q * 0.75, q * 0.72], [-q, q * 0.3]]; })() : [[foot + 0.02, 0.55], [0.1, q], [-q * 0.7, q * 0.75], [-q, q * 0.3]];
    const outline = k => [...U.map(([y, z]) => [y - (y < -0.05 ? k : 0), z + k]), ...[...U].reverse().map(([y, z]) => [y - (y < -0.05 ? k : 0), -z - k])];
    part([prism([...outline(0), ...outline(t).reverse()], x1 - x0 + 0.1, (x0 + x1) / 2)], null, { cut: { p: [0, 0, 0], n: [0, 0, 1] }, name: 'Crankcase', mark: [x1 - 0.4, -q, 0], apart: [0, -1.3, 0] }); }

  // ---- intake and exhaust --------------------------------------------------------------------
  const port = (c, side, y = 0.2) => local(c, L.cams === 2 || !L.cams && L.radial ? 0 : side === c.out ? 0.23 : -0.23, deck + y, side * 0.6), ahead = (c, side, y, z) => local(c, 0, deck + y, side * z);
  const pipe = (c, points, rad, { open = 0, ...o } = {}) => { part([tube(points, rad, o)], null, { flow: s => s.on * (0.35 + 0.65 * s.gas) , at: s => mod(s.angle - c.fire - (L.ports ? 86 : e.evo), cyc) / 260, name: 'Exhaust', mark: 'middle', apart: L.radial ? add(up(c, 2.2), [0.9, 0, 0]) : away(c), ghost: vee && !L.boxer && L.pushrods !== 2 ? c.side.map(q => q * c.out) : null }); if (open) puff(c, points.at(-1), unit(sub(points.at(-1), points.at(-2))), open); };
  const puff = (c, p, d, k) => part(ball, s => { const q = mod(s.angle - c.fire - (L.ports ? 86 : e.evo), cyc) / 260 - 1; if (q < 0 || q > 1 || !s.on || s.apart > 0.05) return null; return chain(move(...add(p, d, 0.15 + q * 1.5 * k)), size((0.12 + 0.32 * q) * k * (0.6 + 0.7 * s.gas))); }, { lines: false, loose: true, tone: s => { const q = mod(s.angle - c.fire - (L.ports ? 86 : e.evo), cyc) / 260 - 1; return (1 - q) * (0.15 + 0.4 * s.gas); } });
  const E = L.exhaust;
  if (E === 'headers') for (const bank of new Set(cyl.map(c => c.bank))) { const row = cyl.filter(c => c.bank === bank).sort((a, b) => a.k - b.k), o = row[0].out, low = ahead(row[0], o, L.boxer ? -0.1 : -0.75, 1.15), end = [x1 + 0.75, low[1], low[2]];
    row.forEach((c, i) => { const a = port(c, o), b = ahead(c, o, 0.12, 0.95), g = (i - (row.length - 1) / 2) * 0.13; pipe(c, [a, [b[0] + 0.05, b[1], b[2]], [c.x + 0.45, lerp(b[1], end[1], 0.75) + g, lerp(b[2], end[2], 0.75)], [max(c.x + 0.9, x1 - 0.1), end[1] + g, end[2]], end], 0.13); });
    pipe(row[0], [end, add(end, [0.35, 0, 0]), add(end, [L.cat ? 2 : 0.9, -0.05, 0])], L.cat ? 0.17 : [0.2, 0.24, 0.24], { open: L.muffler ? 0 : 1, rings: 0 });
    if (L.cat) { fixed.push(...place(chain(move(end[0] + 0.3, end[1], end[2]), ALONG), lathe([[0, 0], [0.18, 0], [0.38, 0.22], [0.38, 0.95], [0.18, 1.17], [0, 1.17]], 28))); group('Catalytic converter', add(away(row[0]), [1.2, 0, 0])); }
    if (L.muffler) pipe(row[0], [[x1 + 2.2, low[1], o * 0.45], [x1 + 2.5, low[1], o * 0.45], [x1 + 2.8, low[1] + 0.05, o * 0.45]], 0.2, { open: 1, rings: 0 }); }
  if (L.muffler) { const c = cyl[0], q = ahead(c, c.out, -0.75, 1.15), z = abs(q[2]) + 0.25; fixed.push(...place(chain(move(x1 + 1.9, q[1], -z), rotX(PI / 2)), lathe([[0, 0], [0.36, 0], [0.42, 0.08], [0.42, 2 * z - 0.08], [0.36, 2 * z], [0, 2 * z]], 28))); group('Silencer', [1.4, 0, 0]); }
  if (E === 'zoomies') for (const c of cyl) { const a = port(c, c.out), b = ahead(c, c.out, 0.15, 1.0); pipe(c, [a, b, add(b, [0.35, 0.25, c.out * 0.35]), add(b, [0.75, 1.0, c.out * 0.55])], [0.13, 0.13, 0.14, 0.16], { open: 1.1 }); }
  if (E === 'stubs') for (const c of cyl) { const a = L.radial ? local(c, 0.3, deck + 0.2, 0.5) : port(c, c.out), d = L.radial ? add([0.55, 0, 0], c.up, 0.12) : add([0.4, 0, 0], ahead(c, c.out, 0.2, 1), 0); const b = L.radial ? add(a, d) : [a[0] + 0.12, ...ahead(c, c.out, 0.24, 0.85).slice(1)];
    pipe(c, [a, b, L.radial ? add(b, [0.45, 0, 0]) : [a[0] + 0.5, ...ahead(c, c.out, 0.22, 1.05).slice(1)]], 0.13, { open: 0.9 }); }
  if (E === 'twin') for (const c of cyl) { const a = local(c, 0, deck + 0.05, c.out * 0.6), z = c.out > 0 ? 1.5 : -1.35, y = -0.25; pipe(c, c.out > 0 ? [a, add(a, [-0.1, -0.05, 0.45]), [-0.75, 0.9, a[2] + 0.35], [-0.95, y, 0.9], [-0.95, y - 0.35, -0.4], [-0.95, y - 0.35, -2.6]] : [a, add(a, [-0.1, -0.05, -0.4]), [-0.75, 1.0, a[2] - 0.55], [-0.95, y + 0.35, -1.6], [-0.95, y + 0.3, -2.6]], c.out > 0 ? [0.14, 0.14, 0.14, 0.15, 0.2, 0.2] : [0.14, 0.14, 0.14, 0.2, 0.2], { open: 1 }); }
  if (E === 'chamber') { const a = [0, foot + 0.55, 0.56]; pipe(cyl[0], [a, [0, a[1] - 0.05, 1.1], [0, a[1] - 0.75, 1.65], [0.35, a[1] - 1.6, 1.3], [0.9, a[1] - 1.55, 0.4], [1.35, a[1] - 0.95, -0.7], [1.45, a[1] - 0.5, -1.6], [1.45, a[1] - 0.3, -2.3]], [0.15, 0.16, 0.24, 0.42, 0.46, 0.2, 0.1, 0.1], { open: 1, step: 8 });
    fixed.push(tube([[0, foot + 0.4, -0.56], [0, foot + 0.45, -1.0]], 0.17), box(0, foot + 0.47, -1.22, 0.42, 0.62, 0.44), ...place(chain(move(0, foot + 0.47, -1.44), rotX(-PI / 2)), trumpet(0.2, 0.5))); group('Carburettor', [0, 1.5, -1.1]); }
  if (E === 'turbo') { const k = L.turbo || 1, o = cyl[0].out, z = L.boxer ? 0 : -1.25, y = L.boxer ? deck * 0.05 - 1.15 : deck + (L.mid ? 0.75 : L.diesel === 2 ? -0.1 : 0.35), c0 = [L.mid ? 0.1 : x1 + 0.95, y, L.mid ? z - 0.35 : z], T = L.boxer ? [0.9, -0.9, 0] : add(away(cyl[0]), [0.7, 0, 0]);
    for (const c of cyl) { const a = port(c, c.out), b = ahead(c, c.out, L.boxer ? -0.05 : 0.2, 1.0), m = L.boxer ? [lerp(c.x, c0[0], 0.45), y, c.out * 1.5] : [L.mid ? lerp(c.x, c0[0], 0.6) : min(c.x + 0.5, x1), y - 0.05, z]; pipe(c, L.boxer ? [a, b, [c.x + 0.2, y + 0.35, b[2] * 0.96], m, add(c0, [-0.35, -0.3 * k, c.out * 0.2])] : [a, [b[0], b[1], z + 0.12], m, add(c0, [-0.25, -0.38 * k, 0])], 0.13); }
    const snail = (x, q, dir) => tube(seq(12, i => { const a = -PI / 2 + dir * (i < 11 ? i / 11 * 5.6 : 5.6), g = 0.42 * k * q; return i < 11 ? [x, c0[1] + g * cos(a), c0[2] + g * sin(a)] : [x, c0[1] + g * cos(a) + 0.02, c0[2] + g * sin(a)]; }), seq(12, i => k * q * (0.1 + 0.012 * i)), { step: 3, rings: 1 });
    fixed.push(snail(c0[0], 1, 1), snail(c0[0] + 0.75 * k, 1.12, 1), bar(c0[0], c0[0] + 0.75 * k, 0.17 * k, c0[1], c0[2]), tube([[c0[0] + 0.8 * k, c0[1] + 0.45 * k, c0[2]], [c0[0] + 0.8 * k, c0[1] + 0.95 * k, c0[2] + 0.1], L.boxer ? [0.3, deck * 0.6, 0] : L.mid ? [c0[0] + 1.6, deck + 1.5, -0.7] : [x1 + 0.2, deck + 1.15, z + 1.1], L.boxer ? [0, deck * 0.6, 0] : [x1 - 0.1, deck + 0.75, 0.95]], 0.15 * k)); group('Turbo', T);
    const mouth = c0[0] + 0.98 * k; part([sleeve(circle(0.31 * k, 28), circle(0.26 * k, 28), 0.3 * k, 0.1 * k)], () => move(mouth, c0[1], c0[2]), { apart: T }); part([place(size(1), fan(9, 0.07 * k, 0.25 * k, 0.09 * k))].flat(), s => mul(move(mouth, c0[1], c0[2]), rotX(s.spin * 2.3)), { apart: T }); }

  const I = L.intake, over = L.boxer ? [0, 2, 0] : vee ? [0, 2.2 * cos(cyl[0].b) + 1.5, 0] : add(up(cyl[0], 2.6), [0, 0.2, 1.1]);
  if (I === 'trumpets') for (const c of cyl) { const s = L.boxer ? 1 : -c.out, a = L.boxer ? local(c, -0.23, deck + 0.2, -c.out * 0.6) : port(c, s), t = L.boxer ? 0 : vee ? c.b * 0.35 - c.b : 0.6; if (L.boxer) fixed.push(tube([a, add(a, [0, 0.3, 0])], 0.18), ...place(move(...add(a, [0, 0.28, 0])), trumpet(0.2, 0.55))); else { const d = at(rotX(vee ? c.b * 0.3 : c.b + 0.75), [0, 1, 0]), m = add(a, d, 0.25); fixed.push(tube([add(a, c.side, -s * 0.05), m, add(m, d, 0.2)], 0.17), ...place(chain(move(...add(m, d, 0.16)), rotX(vee ? c.b * 0.3 : c.b + 0.75)), trumpet(0.19, 0.55))); } }
  if (I === 'cross') { const y = deck * cos(cyl[0].b) + 0.7, q = 0.5;      // two long tubes, each feeding the bank across from it
    for (const z of [q, -q]) fixed.push(tube([[x0 + 0.05, y, z], [x0 + 0.25, y, z], [x1 - 0.25, y, z], [x1 - 0.05, y, z]], [0.2, 0.31, 0.31, 0.2], { n: 16, rings: 0 }), bar(x0 - 0.4, x0 + 0.1, 0.19, y, z, 22)); fixed.push(...place(chain(move(x1 - 0.55, y, -q), rotX(PI / 2)), rod(0.2, 2 * q)));
    for (const c of cyl) { const a = port(c, -c.out); fixed.push(tube([a, add(a, [0, 0.25, -c.out * 0.12]), [c.x, y - 0.12, -c.out * 0.2]], 0.13, { rings: 0 })); } }
  if (I === 'slab') { const y = deck * cos(cyl[0].b) + 0.45, shape = k => [[-0.02 * k, -0.8], [0.2, -1.0], [0.42, -0.86], [0.55, 0], [0.42, 0.86], [0.2, 1.0], [-0.02 * k, 0.8]].map(([a, b]) => [a * (1 + 0.1 * k), b * (1 + 0.05 * k)]), w = x1 - x0 - 0.3;      // a wide flat box with ribs
    fixed.push(...place(move(0, y), prism(shape(0), w), ...seq(6, i => prism(shape(1), 0.09, (i / 5 - 0.5) * (w - 0.2)))), ...[0.42, -0.42].map(z => bar(x0 - 0.35, x0 + 0.2, 0.2, y + 0.22, z, 22)));
    for (const c of cyl) { const a = port(c, -c.out); fixed.push(tube([a, add(a, [0, 0.12, -c.out * 0.05]), [c.x, y + 0.15, c.out * 0.75]], 0.13, { rings: 0 })); } }
  if (I === 'back') { const y = deck + 1.0, z = -1.3; fixed.push(tube([[x0 + 0.1, y, z], [x0 + 0.3, y, z], [x1 - 0.3, y, z], [x1 - 0.1, y, z]], [0.12, 0.2, 0.2, 0.14], { rings: 3 })); for (const c of cyl) fixed.push(tube([local(c, -0.23, deck + 0.3, -0.6), [c.x - 0.23, y - 0.35, -1.0], [c.x - 0.1, y, z]], 0.11, { rings: 1 })); over[1] += 0.6; over[2] = -1.9; }      // on the far side, above the exhaust
  if (I === 'rail') { const y = deck + 0.98, z = 1.3; fixed.push(prism([[y - 0.22, z - 0.2], [y + 0.18, z - 0.26], [y + 0.26, z + 0.1], [y + 0.05, z + 0.3], [y - 0.22, z + 0.22]], x1 - x0 - 0.5), bar(x0 - 0.15, x0 + 0.3, 0.17, y, z, 22)); for (const c of cyl) fixed.push(tube([port(c, 1), [c.x, deck + 0.24, 0.9], [c.x, y - 0.12, z]], 0.13, { rings: 0 })); }
  if (I === 'curl') { const y = deck + 1.5, z = 0.95; fixed.push(tube([[x0 + 0.1, y, z], [x0 + 0.3, y, z], [x1 - 0.3, y, z], [x1 - 0.1, y, z]], [0.16, 0.27, 0.27, 0.16], { n: 16, rings: 0 }), bar(x0 - 0.3, x0 + 0.2, 0.18, y, z, 22));      // long runners that curl up and over
    for (const c of cyl) { const a = port(c, 1); fixed.push(tube([a, [c.x, a[1] + 0.05, 1.05], [c.x, deck + 0.5, 1.6], [c.x, y - 0.35, 1.85], [c.x, y + 0.1, 1.6], [c.x, y + 0.1, z + 0.1]], 0.14, { rings: 0 })); } over[0] += 3.2; over[1] += 0.7; }
  if (I === 'log') { const y = L.boxer ? deck * 0.6 : deck + 0.62, z = L.boxer ? 0 : 1.05; fixed.push(tube([[x0 + 0.1, y, z], [x0 + 0.3, y, z], [x1 - 0.3, y, z], [x1 - 0.1, y, z]], L.boxer ? [0.2, 0.32, 0.32, 0.2] : [0.12, 0.22, 0.22, 0.14], { rings: 3 })); for (const c of cyl) { const a = L.boxer ? local(c, 0, deck + 0.2, -c.out * 0.6) : port(c, 1); fixed.push(tube(L.boxer ? [a, add(a, [0, 0.35, 0]), [c.x, y + 0.1, c.out * 0.9], [c.x, y, c.out * 0.2]] : [a, [c.x, a[1] + 0.02, 0.85], [c.x, y - 0.1, z]], 0.12, { rings: 1 })); } }
  if (I === 'plenum') { const y = deck * cos(cyl[0].b) + 0.75; fixed.push(tube([[x0 + 0.05, y, 0], [x0 + 0.3, y, 0], [x1 - 0.3, y, 0], [x1 - 0.05, y, 0]], [0.28, 0.42, 0.42, 0.28], { n: 18 }), bar(x0 - 0.35, x0 + 0.1, 0.24, y, 0, 24)); for (const c of cyl) { const a = port(c, -c.out); fixed.push(tube([a, add(a, [0, 0.2, -c.out * 0.05]), [c.x, y - 0.1, c.out * 0.3]], 0.14, { rings: 1 })); } }
  if (I === 'carb') { const y = deck * 0.71 + 0.55; for (const c of cyl) { const a = port(c, -c.out); fixed.push(tube([a, [c.x * 0.85, y - 0.15, c.out * 0.32], [c.x * 0.45, y, 0]], 0.14, { rings: 1 })); } fixed.push(box(0, y + 0.1, 0, 1.3, 0.22, 0.75), box(0, y + 0.36, 0, 0.8, 0.32, 0.6), ...place(move(0, y + 0.52), lathe([[0, 0], [0.35, 0], [0.35, 0.06], [0.92, 0.06], [0.92, 0.12], [0.86, 0.12], [0.86, 0.36], [0.92, 0.36], [0.92, 0.42], [0.12, 0.46], [0.12, 0.52], [0, 0.52]], 40))); }
  if (I === 'blower') { const y = deck * 0.71 + 1.0, w = x1 - x0 - 0.7, xm = 0, q = 0.27, eight = k => seq(56, i => { const a = i / 56 * TAU, u = [cos(a), sin(a)], z = (u[1] >= 0 ? 1 : -1) * q; return [(0.4 + k) * u[0], z + (0.4 + k) * u[1]]; });
    for (const c of cyl) { const a = port(c, -c.out); fixed.push(tube([a, [c.x * 0.85, y - 0.55, c.out * 0.3]], 0.14, { rings: 1 })); }
    fixed.push(box(0, y - 0.5, 0, w, 0.16, 1.0), ...place(move(xm, y), sleeve(eight(0.09), eight(0), w)), ...place(move(xm + w / 2, y), prism(eight(0.09), 0.05)), box(0.1, y + 0.6, 0, 1.5, 0.22, 0.8), ...place(move(0.1, y + 0.71), prism([[0, -0.42], [0.5, -0.5], [0.62, 0], [0.5, 0.5], [0, 0.42]], 1.2)));
    part([-0.3, 0, 0.3].flatMap(z => place(chain(move(-0.51, y + 0.95, z), ALONG), rod(0.13, 0.02, 18))), null, { tone: 1, apart: over });
    group('Supercharger', over); const three = seq(48, i => { const a = i / 48 * TAU, d = 0.255 + 0.13 * cos(3 * a); return [d * cos(a), d * sin(a)]; }); for (const g of [1, -1]) part([prism(three, w - 0.08)], s => chain(move(xm - 0.03, y, g * q), rotX(g * s.angle * RAD * 0.9 + (g > 0 ? 0 : PI / 3))), { apart: over });
    const yb = y, xb = x0 - 0.32; part([prism(cog(24, 0.33, 0.04), 0.3, 0), bar(0, 0.5, 0.07)], s => chain(move(xb, yb, q), rotX(s.angle * RAD * 0.9)), { apart: [-1.9, 0, 0] }); part([prism(cog(24, 0.36, 0.04), 0.3, xb)], crank, { apart: [-1.9, 0, 0] }); fixed.push(belt([[0, 0, 0.36], [yb, q, 0.33]], xb, 0.27, 0.045)); group('Drive belt', [-1.9, 0, 0]); }
  if (I === 'aero') { const y = deck * 0.87 + 0.35, xs = x1 + 0.8; fixed.push(tube([[x0 + 0.2, y, 0], [x1 - 0.4, y, 0], [x1 + 0.4, y - 0.1, 0], [xs, y - 0.6, 0]], [0.16, 0.22, 0.24, 0.22], { rings: 2 }), tube(seq(12, i => { const a = i / 11 * 5.6; return [xs, 0.9 + 0.75 * cos(a), 0.75 * sin(a)]; }), seq(12, i => 0.3 - 0.015 * i), { step: 3, rings: 1 }), bar(x1 + 0.2, xs + 0.35, 0.5, 0.9, 0, 28)); for (const c of cyl) { const a = port(c, -c.out); fixed.push(tube([a, [c.x, y, c.out * 0.1]], 0.12, { rings: 1 })); } }
  if (I === 'beetle') { const y = 1.75; fixed.push(tube([[0, y, -deck + 0.5], [0, y, -1], [0, y + 0.1, 0], [0, y, 1], [0, y, deck - 0.5]], 0.1, { rings: 2 }), box(-0.0, y + 0.42, 0, 0.42, 0.55, 0.42), ...place(move(0, y + 0.7), lathe([[0, 0], [0.16, 0], [0.16, 0.15], [0.42, 0.18], [0.42, 0.62], [0.36, 0.7], [0, 0.7]], 28))); for (const c of cyl) { const a = local(c, -0.23 * (c.x > 0 ? 1 : -1), deck + 0.2, -c.out * 0.6); fixed.push(tube([a, add(a, [0, 0.3, 0]), [lerp(a[0], 0, 0.6), y - 0.05, c.out * (deck + 0.15)], [0, y, c.out * (deck - 0.5)]], 0.1, { rings: 1 })); } }

  group({ trumpets: 'Intake trumpets', carb: 'Carburettor', beetle: 'Carburettor', aero: 'Supercharger' }[I] || 'Intake', over);

  // ---- what makes it recognisable -----------------------------------------------------------
  if (L.extra === 'fan') { const truck = !L.boxer, y = truck ? 1.0 : 1.75, x = x0 - (truck ? 0.75 : 0.45), R = truck ? 1.15 : 1.0; part([sleeve(circle(R + 0.09, 48), circle(R + 0.02, 48), truck ? 0.25 : 0.42)], () => move(x, y), { name: 'Fan', apart: [-1.9, 0, 0] }); part(fan(truck ? 8 : 11, truck ? 0.2 : 0.36, R - 0.02, 0.2), s => mul(move(x, y), rotX(s.angle * RAD * 0.75)), { apart: [-1.9, 0, 0] }); fixed.push(belt([[0, 0, 0.33], [y, 0, 0.24]], x0 - 0.3, 0.08, 0.035)); if (!truck) fixed.push(bar(x + 0.15, x + 0.95, 0.34, y, 0, 28)); else fixed.push(bar(x, x0 - 0.1, 0.09, y)); group(null, [-1.5, 0, 0]); }
  if (L.extra === 'shroud') { const y = 1.95, x = x1 - 0.15; part([prism([[0.62, -deck + 0.4], [1.0, -deck + 0.4], [1.7, -1.35], [2.75, -0.85], [3.05, 0], [2.75, 0.85], [1.7, 1.35], [1.0, deck - 0.4], [0.62, deck - 0.4]], 0.5, x)], null, { name: 'Fan housing', mark: 'middle', apart: [1.4, 0.8, 0] }); part(place(size(1), sleeve(circle(0.86, 40), circle(0.78, 40), 0.12)), () => move(x - 0.3, y), { apart: [1.4, 0.8, 0] }); part(fan(14, 0.28, 0.76, 0.1), s => mul(move(x - 0.32, y), rotX(s.angle * RAD * 0.8)), { apart: [1.4, 0.8, 0] }); }
  if (e.propeller) { const x = x0 - 0.95, y = L.radial ? 0 : 0.55, k = L.radial ? deck * 1.25 : 2.5; fixed.push(...place(chain(move(x + 0.25, y), ALONG), lathe([[0, 0], [0.3, 0], [L.radial ? 0.95 : 0.75, 0.55], [L.radial ? 0.95 : 0.75, 0.75], [0, 0.75]], 32))); group('Gearbox', [-0.9, 0, 0]); part([...propeller(e.blades, k), ...place(chain(move(0.2), rotZ(PI / 2)), lathe([[0, 0], [0.34, 0], [0.33, 0.25], [0.24, 0.55], [0.1, 0.72], [0, 0.75]], 24))], s => mul(move(x, y), rotX(s.angle * RAD * e.propGear)), { loose: 0.75, name: 'Propeller', mark: [0, 0, 0], apart: [-1.8, 0, 0] }); }
  group(null, [0, 0, 0]);
  return { parts, view: L, pins: cyl.map(c => ({ x: c.x, pin: c.pin, k: c.k })) };
}
const lifted = (q, from, to) => { const w = mod(q - from, 720) / (to - from); return w < 1 ? sin(w * PI) ** 2 : 0; };
function burning(e, q, ports) {                            // how dark the gas is: bright bang, fading through the power stroke
  const bang = 0.95 * Math.exp(-q / 70); if (ports) return max(bang, q > 230 ? 0.1 + 0.3 * (q - 230) / 130 : 0.12);
  return q < e.evo ? max(bang, 0.22) : q < e.ivo ? 0.24 : q < e.ivc ? 0.07 : 0.07 + 0.38 * ((q - e.ivc) / (720 - e.ivc)) ** 2;
}

// ---- the rotary: a three-sided rotor in a housing shaped like an 8 ------------------------------
function rotary(e) {
  const R = 1.35, ecc = 0.2, parts = [], part = (solids, pose, more) => parts.push({ solids: [solids].flat(), pose, ...more }), gap = 1.75;
  const shell = (t, k = 0) => { const p = a => [ecc * cos(3 * a) + R * cos(a), ecc * sin(3 * a) + R * sin(a)], [y, z] = p(t), d = [p(t + 0.01)[0] - p(t - 0.01)[0], p(t + 0.01)[1] - p(t - 0.01)[1]], l = hypot(...d); return [y + k * d[1] / l, z - k * d[0] / l]; };
  const flank = seq(3, i => seq(14, j => { const t = j / 14, a = lerp(-60, 60, t) * RAD + i * TAU / 3, d = R * 0.985 * 0.5 / cos(a - i * TAU / 3) * (1 + 0.42 * sin(t * PI)); return [d * cos(a), d * sin(a)]; })).flat();
  const crank = s => rotX(s.angle * RAD);
  for (const g of [0, 1]) { const x = (g - 0.5) * gap, fire = g * 180, faces = e.cylinders.filter(c => mod(c[0], 360) === fire).map(c => c[0]), plugs = PI / 2, hold = [[-2.6, 0, 0], [2.7, 0, 0]][g], rotor = [[-3.9, 0, 0], [1.4, 0, 0]][g];      // fires at the waist, on the near side
    const face = (f, a) => plugs + (a - f) / 3 * RAD, spot = a => { const q = 3 * (face(fire, a) + PI / 3); return [ecc * cos(q), ecc * sin(q)]; }, n = 72;
    part([sleeve(seq(n, i => shell(i / n * TAU, 0.2)), seq(n, i => shell(i / n * TAU, 0.02)), 0.72, x)], null, { name: 'Housing', mark: [x, 1.4, 0], apart: hold });
    part([prism(seq(n, i => shell(i / n * TAU, 0.2)), 0.07, x + 0.4)], null, { apart: hold });
    part([prism(flank, 0.62)], s => { const [y, z] = spot(s.angle); return chain(move(x - 0.02, y, z), rotX(face(fire, s.angle))); }, { name: 'Rotor', mark: [-0.3, 0.8, 0], apart: rotor });
    part([sleeve(circle(0.55, 36), cog(24, 0.45, 0.06).slice(0, 36).map((_, i) => [0.42 * cos(i / 36 * TAU), 0.42 * sin(i / 36 * TAU)]), 0.04, -0.34)], s => { const [y, z] = spot(s.angle); return chain(move(x, y, z), rotX(face(fire, s.angle))); }, { apart: rotor });
    part([wheel(0, 0.1, 0.4, 0, 0, 30)], s => { const [y, z] = spot(s.angle); return move(x - 0.36, y, z); }, { tone: 0.16, apart: rotor });
    for (const f of faces) part([], null, { lines: false, tone: s => { const q = mod(s.angle - f, 1080); return s.on * (1 - (s.apart || 0)) * (q < 270 ? max(0.24, 0.95 * Math.exp(-q / 110)) : q < 540 ? 0.22 : q < 810 ? 0.07 : 0.07 + 0.38 * ((q - 810) / 270) ** 2); },
      live: s => { const c = face(f, s.angle), [y, z] = spot(s.angle), inner = t => { const a = lerp(-60, 60, t) * RAD, d = R * 0.985 * 0.5 / cos(a) * (1 + 0.42 * sin(t * PI)); return [y + d * cos(a + c), z + d * sin(a + c)]; }, out = [], X = x - 0.3;
        for (let i = 0; i < 24; i++) { const [a, b] = [i / 24, (i + 1) / 24], [p, q] = [shell(c + lerp(-60, 60, a) * RAD, 0.02), shell(c + lerp(-60, 60, b) * RAD, 0.02)], [u, w] = [inner(a), inner(b)]; for (const k of [u, p, q, u, q, w]) out.push(X, ...k, 0); } return out; } });
    part([...[0.12, -0.12].flatMap(d => place(chain(move(x, d, R - ecc + 0.05), rotX(PI / 2)), plug(0.12)))], null, { tone: 1, name: 'Spark plug', apart: add(hold, [0, 0, 0.7]) });
    const flow = { flow: s => s.on * (0.35 + 0.65 * s.gas), at: s => mod(s.angle - fire - 200, 360) / 200, name: 'Exhaust', mark: 'middle', apart: add(hold, [0, -0.5, -0.8]) }, a = shell(-0.42, 0.15), b = shell(PI + 0.42, 0.15);
    part([tube([[x, ...shell(PI - 2.2 + PI, 0.1)], [x, shell(PI - 2.2 + PI, 0.1)[0] - 0.2, shell(PI - 2.2 + PI, 0.1)[1] - 0.6], [x + 0.6, -1.0, -2.6], [1.6, -1.0, -2.7], [2.6, -1.0, -2.7]], [0.2, 0.2, 0.2, 0.22, 0.26])], null, flow);
    part([tube([[x, ...shell(-0.85, 0.1)], [x, shell(-0.85, 0.1)[0] + 0.25, shell(-0.85, 0.1)[1] - 0.45]], 0.2), ...place(chain(move(x, shell(-0.85, 0.1)[0] + 0.22, shell(-0.85, 0.1)[1] - 0.42), rotX(-1.05)), trumpet(0.23, 0.6))], null, { name: 'Intake', apart: add(hold, [0, 0.8, -0.6]) });
  }
  part([bar(-gap / 2 - 1.1, gap / 2 + 1.0, 0.2, 0, 0, 24), ...[0, 1].map(g => { const a = 3 * (PI / 2 - g * 60 * RAD + PI / 3); return wheel((g - 0.5) * gap, 0.6, 0.4, ecc * cos(a), ecc * sin(a), 28); })], crank, { name: 'Eccentric shaft', mark: [0, 0, 0] }); part([wheel(-gap / 2 - 1.0, 0.18, 0.42)], crank, { apart: [-5.0, 0, 0] }); part([wheel(gap / 2 + 1.0, 0.16, 0.95, 0, 0, 40), prism(cog(40, 1.02), 0.07, gap / 2 + 0.98)], crank, { name: 'Flywheel', mark: [gap / 2 + 1.0, 0.95, 0], apart: [3.9, 0, 0] });
  part(seq(4, i => wheel(-gap / 2 - 1.1, 0.02, 0.06, 0.28 * cos(i * TAU / 4), 0.28 * sin(i * TAU / 4), 12)), crank, { tone: 1, apart: [-5.0, 0, 0] });
  return { parts, view: { az: 64, el: 12 }, pins: [] };
}

// ---- drawing: fill every solid with paper, then ink the lines that show ----------------------------
const FILL = `attribute vec4 p;uniform mat4 M,V;uniform vec4 fit;uniform vec3 cp,cn;varying float cut,s;
void main(){vec4 w=M*vec4(p.xyz,1.);vec3 q=(V*w).xyz;cut=dot(w.xyz-cp,cn);s=p.w;gl_Position=vec4(q.xy*fit.xy+fit.zw,-q.z*.05,1.);}`;
const PAINT = `precision highp float;uniform float tone,flow,pos,dotSize;uniform bool cutting,see;uniform vec3 dark,light;varying float cut,s;
void main(){if(cutting&&cut>0.)discard;float t=tone;if(flow>0.)t=flow*exp(-pow((s-pos)*5.,2.));if(cutting&&!gl_FrontFacing)t=1.;
float k=1.;if(t>=.99)k=0.;else if(t>.02){vec2 g=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/dotSize;float d=length(fract(g)-.5),r=sqrt(t)*.72;k=smoothstep(r-.12,r+.12,d);}
if(see&&k>.5)discard;gl_FragColor=vec4(mix(dark,light,k),1.);}`;
const LINE = `attribute vec3 a,b,n,o;attribute vec3 c;uniform mat4 M,V;uniform vec4 fit;uniform vec2 px;uniform float hair;uniform vec3 cp,cn;varying float cut;
void main(){vec4 wa=M*vec4(a,1.),wb=M*vec4(b,1.);vec3 A=(V*wa).xyz,B=(V*wb).xyz;float f=(V*(M*vec4(n,0.))).z,g=(V*(M*vec4(o,0.))).z;
float w=f*g<=0.&&c.z<1.?1.:c.z==1.?(f*g<=0.?1.:.62):c.z>0.?.34*hair:0.;vec4 w4=c.x<.5?wa:wb;vec3 q=c.x<.5?A:B;cut=dot(w4.xyz-cp,cn);
vec2 d=(B.xy-A.xy)*fit.xy/px;float l=length(d);d=l>0.001?d/l:vec2(1.,0.);vec2 k=vec2(-d.y,d.x)*c.y+d*(c.x*2.-1.)*.5;
gl_Position=w==0.?vec4(2.,2.,2.,1.):vec4(q.xy*fit.xy+fit.zw+k*px*w,-q.z*.05-.0011,1.);}`;
const INK = `precision mediump float;uniform bool cutting;uniform vec3 dark;varying float cut;void main(){if(cutting&&cut>.004)discard;gl_FragColor=vec4(dark,1.);}`;

return function drawing(canvas) {
  let gl, fill, ink, model = null, engine = null, az = 0, el = 0, lost = false, owned = [];
  function start() {
    gl = canvas.getContext('webgl', { antialias: true, alpha: false }); if (!gl) return false;
    const program = (v, f) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); const u = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(p, k) }), a = k => gl.getAttribLocation(p, k); return { p, u, a }; };
    fill = program(FILL, PAINT); ink = program(LINE, INK); fill.at = fill.a('p'); ink.at = ['a', 'b', 'n', 'o', 'c'].map(ink.a); model = null; owned = []; gl.clearColor(1, 1, 1, 1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); return true;
  }
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; api.ok = start(); if (engine) api.set(engine); });
  const upload = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); owned.push(b); return b; }, ONE = move(0);
  const api = {
    ok: start(), tags: [],
    set(e) {
      engine = e; if (!api.ok || lost) return; owned.forEach(b => gl.deleteBuffer(b)); owned = [];
      const m = build(e), seen = new Map(); m.box = [];
      for (const p of m.parts) { if (p.live) { owned.push(p.buffer = gl.createBuffer()); continue; }
        const key = p.solids[0]; if (!seen.has(key) || p.solids.length > 1 && seen.get(key).n !== p.solids.length) { const d = flatten(p.solids); seen.set(key, { n: p.solids.length, fill: upload(d.fill), line: upload(d.line), fills: d.fill.length / 4, lines: d.line.length / 15, box: d.fill }); }
        p.g = seen.get(key); }
      const s0 = { angle: 0, on: 0, gas: 0, spin: 0 }; m.far = [];       // the space it takes up, whole and taken apart, to fit it in the picture
      for (const p of m.parts) if (p.g && p.loose !== true) { const M = mul(p.pose?.(s0) || ONE, size(p.loose || 1)); for (let i = 0; i < p.g.box.length; i += 4 * 5) { const q = at(M, [p.g.box[i], p.g.box[i + 1], p.g.box[i + 2]]); m.box.push(q); m.far.push(add(q, p.apart || [0, 0, 0])); } }
      m.tags = tagsOf(m, s0);
      for (const g of seen.values()) delete g.box; model = m;
    },
    turn(dx, dy) { az += dx; el = clampTo(el + dy, -40, 65); }, reset() { az = el = 0; },
    get view() { return [az, el]; },
    draw(s) {                                                // s: angle in degrees, on 0..1, gas 0..1, spin, sway in degrees, w, h, dpr, and how it moves on its mounts: roll and pitch in degrees, x and y in pixels. apart: 0 whole, 1 taken apart. dark, light: the two colours. side: room for labels
      if (!api.ok || lost || !model) return;
      const v = model.view, A = (v.az + az + s.sway * (v.sway || 9) / 9) * RAD, B = (v.el + el) * RAD, view = mul(mul(rotX(B), rotY(A)), mul(rotZ((s.pitch || 0) * RAD), rotX((s.roll || 0) * RAD))), fit = () => [model.fit[0], model.fit[1], model.fit[2] + 2 * (s.x || 0) / s.w, model.fit[3] + 2 * (s.y || 0) / s.h], key = [s.w, s.h, Math.round(az), Math.round(el), s.side].join(), apart = s.apart || 0, dark = s.dark || [0.086, 0.086, 0.086], light = s.light || [1, 1, 1];
      if (model.key !== key) { const V = mul(rotX(B), rotY((v.az + az) * RAD)), frame = (points, side) => { let b = [9, -9, 9, -9]; for (const p of points) { const [x, y] = at(V, p); b = [min(b[0], x), max(b[1], x), min(b[2], y), max(b[3], y)]; } return [min((s.w - 40 - 2 * side) / (b[1] - b[0]) * 0.96, (s.h - 32) / (b[3] - b[2])), (b[0] + b[1]) / 2, (b[2] + b[3]) / 2]; }; model.key = key; model.frames = [frame(model.box, 0), frame(model.far, s.side || 0)]; }
      const [k, mx, my] = model.frames[0].map((q, i) => lerp(q, model.frames[1][i], apart)); model.fit = [2 * k / s.w, 2 * k / s.h, -2 * mx * k / s.w, -2 * my * k / s.h];
      const eye = [view[2], view[6], view[10]], W = canvas.width, H = canvas.height;
      gl.viewport(0, 0, W, H); gl.clearColor(...light, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const poses = model.parts.map(p => { const M = p.pose ? p.pose(s) : ONE; return M && apart && p.apart ? mul(move(...p.apart.map(q => q * apart)), M) : M; }), ghost = model.parts.map(p => p.ghost && apart < 0.3 && dot(p.ghost, eye) > 0.1);
      const cuts = model.parts.map(p => { if (!p.cut) return null; const { p: c, n, axis } = p.cut; let q = n || unit(sub(eye, axis.map(k => k * dot(eye, axis)))); if (dot(q, eye) < 0) q = q.map(k => -k); return [apart && p.apart ? add(c, p.apart, apart) : c, q]; });
      const common = (g, i) => { gl.uniformMatrix4fv(g.u.M, false, poses[i]); gl.uniform1i(g.u.cutting, cuts[i] ? 1 : 0); if (cuts[i]) { gl.uniform3fv(g.u.cp, cuts[i][0]); gl.uniform3fv(g.u.cn, cuts[i][1]); } };
      gl.useProgram(fill.p); gl.uniformMatrix4fv(fill.u.V, false, view); gl.uniform4fv(fill.u.fit, fit()); gl.uniform1f(fill.u.dotSize, 4 * s.dpr); gl.uniform3fv(fill.u.dark, dark); gl.uniform3fv(fill.u.light, light); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
      for (const i of ink.at) gl.disableVertexAttribArray(i); gl.enableVertexAttribArray(fill.at);
      model.parts.forEach((p, i) => { if (!poses[i]) return; const tone = typeof p.tone === 'function' ? p.tone(s) : p.tone || 0; if (p.lines === false && tone < 0.02) return; common(fill, i); gl.depthMask(!ghost[i]);
        gl.uniform1f(fill.u.tone, tone); gl.uniform1i(fill.u.see, ghost[i] || p.lines === false && !p.live ? 1 : 0); gl.uniform1f(fill.u.flow, p.flow ? p.flow(s) : 0); if (p.flow) gl.uniform1f(fill.u.pos, p.at(s));
        let count; if (p.live) { const d = p.live(s); gl.bindBuffer(gl.ARRAY_BUFFER, p.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.DYNAMIC_DRAW); count = d.length / 4; } else { gl.bindBuffer(gl.ARRAY_BUFFER, p.g.fill); count = p.g.fills; }
        gl.vertexAttribPointer(fill.at, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, count); }); gl.depthMask(true);
      gl.useProgram(ink.p); gl.uniformMatrix4fv(ink.u.V, false, view); gl.uniform4fv(ink.u.fit, fit()); const t = 1.05 * s.dpr * (s.w < 420 ? 0.8 : 1) * clampTo(k / 62, 0.66, 1), pale = dark.map((q, i) => lerp(q, light[i], 0.5)); gl.uniform2f(ink.u.px, 2 * t / W, 2 * t / H);
      for (const i of ink.at) gl.enableVertexAttribArray(i);
      model.parts.forEach((p, i) => { if (!poses[i] || p.lines === false || p.tone === 1) return; common(ink, i); gl.uniform3fv(ink.u.dark, ghost[i] ? pale : dark); gl.uniform1f(ink.u.hair, ghost[i] ? 0 : 1); gl.bindBuffer(gl.ARRAY_BUFFER, p.g.line); ink.at.forEach((a, k) => gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 60, k * 12)); gl.drawArrays(gl.TRIANGLES, 0, p.g.lines); });
      // Labels: where each named part is now (x, y), and where it rests (tx, ty), so the words can stay still.
      if (apart) { const [fx, fy, ox, oy] = fit(), calm = mul(rotX(B), rotY((v.az + az) * RAD)), put = (V, q) => { const [x, y] = at(V, q); return [(x * fx + ox + 1) / 2 * s.w, (1 - y * fy - oy) / 2 * s.h]; };
        api.tags = model.tags.map(g => { const p = g.part, i = model.parts.indexOf(p), [x, y] = put(view, at(poses[i] || ONE, g.mark)), [tx, ty] = put(calm, add(g.rest, p.apart || [0, 0, 0], apart)); return { name: g.name, x, y, tx, ty }; }); }
    },
    build,
  };
  return api;
};
// One label for each kind of part, on the one nearest to the viewer.
function tagsOf(m, s0) {
  const B = m.view.el * RAD, A = m.view.az * RAD, V = mul(rotX(B), rotY(A)), eye = [V[2], V[6], V[10]], best = new Map();
  for (const p of m.parts) if (p.name) { const solid = p.solids[p.solids.length >> 1], mark = Array.isArray(p.mark) ? p.mark : p.mark === 'middle' && solid.s ? solid.v[solid.v.length >> 1] : solid.v.reduce((a, q) => add(a, q, 1 / solid.v.length), [0, 0, 0]), rest = at(p.pose?.(s0) || move(0), mark), near = dot(eye, rest);
    if (!best.has(p.name) || best.get(p.name).near < near) best.set(p.name, { name: p.name, part: p, mark, rest, near }); }
  return [...best.values()];
}
function clampTo(x, a, b) { return min(b, max(a, x)); }
})();
