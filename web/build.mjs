// Builds the browser version into one file, build/web/index.html:
//   node web/build.mjs [path to zig]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = p => fileURLToPath(new URL(p, import.meta.url));
mkdirSync(here('../build/web'), { recursive: true });
const wasmFile = here('../build/web/engine.wasm');
execFileSync(process.argv[2] || process.env.ZIG || 'zig', ['c++', '-target', 'wasm32-wasi', '-mexec-model=reactor', '-O3', '-msimd128',
  '-std=c++17', '-fno-exceptions', '-Wall', '-Wextra', '-Wl,--strip-all', here('engine.cpp'), '-o', wasmFile], { stdio: 'inherit' });

// The list of engines, with their levels measured here so the page never has to wait for it.
const wasm = readFileSync(wasmFile), none = () => 0;
const x = new WebAssembly.Instance(new WebAssembly.Module(wasm),
  { wasi_snapshot_preview1: { fd_close: none, fd_seek: none, fd_write: none } }).exports;
x._initialize();
const text = p => { const b = Buffer.from(x.memory.buffer, p); return b.toString('utf8', 0, b.indexOf(0)); };
const doubles = (p, n) => [...new Float64Array(x.memory.buffer, p, n)];
const engines = Array.from({ length: x.fo_count() }, (_, i) => {
  const [redline, idle, gears, propeller, launch, cycle, n, boreStroke, rodRatio, evo, evc, ivo, ivc, blades, propGear, turbo, cvt] = doubles(x.fo_spec(i), 17);
  const c = doubles(x.fo_spec(i), 17 + 2 * n).slice(17);
  return {
    name: text(x.fo_name(i)), blurb: text(x.fo_blurb(i)), redline, idle, gears, propeller: !!propeller, launch: !!launch, cycle, boreStroke, rodRatio, evo, evc, ivo, ivc, blades, propGear, turbo: !!turbo, cvt: !!cvt,
    cylinders: Array.from({ length: n }, (_, k) => [c[2 * k], c[2 * k + 1]]), levels: doubles(x.fo_levels(i), 3),
  };
});
const mics = [0, 1, 2].map(m => text(x.fo_mic_name(m)));

const parts = {
  WORKLET: readFileSync(here('worklet.js'), 'utf8'),
  DRAWING: readFileSync(here('drawing.js'), 'utf8'),
  DATA: JSON.stringify({ engines, mics }).replaceAll('<', '\\u003c'),
  WASM: wasm.toString('base64'),
};
const page = readFileSync(here('index.html'), 'utf8').replace(/\/\*(WORKLET|DRAWING|DATA|WASM)\*\//g, (_, k) => parts[k]);
writeFileSync(here('../build/web/index.html'), page);
console.log(`build/web/index.html: ${engines.length} engines, ${(page.length / 1024).toFixed(0)} KB`);
