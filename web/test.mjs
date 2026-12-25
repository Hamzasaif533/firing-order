// Checks every engine in the web build, like `firing-order --test`: node web/test.mjs build/web/engine.wasm
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

function load(bytes) {
  const none = () => 0;
  const x = new WebAssembly.Instance(new WebAssembly.Module(bytes),
    { wasi_snapshot_preview1: { fd_close: none, fd_seek: none, fd_write: none } }).exports;
  x._initialize();
  return x;
}
const doubles = (x, p, n) => [...new Float64Array(x.memory.buffer, p, n)];     // call first, then look: a call can move the memory
const text = (x, p) => { const b = new Uint8Array(x.memory.buffer, p); return new TextDecoder().decode(b.slice(0, b.indexOf(0))); };

function check(x, i) {
  const [redline, idleAim, , propeller] = doubles(x, x.fo_spec(i), 4);
  const levels = doubles(x, x.fo_levels(i), 3);
  x.fo_select(i, ...levels, 1);
  const perSecond = 375;                                    // blocks of 128 frames
  let idle = 0, top = 0, power = 0, clean = true;
  for (let b = 0; b < 15 * perSecond; b++) {
    x.fo_set(b >= 11 * perSecond ? 1 : 0, 0, 0, 0, 1);
    const at = x.fo_render(), s = new Float32Array(x.memory.buffer, at, 256);
    const [rpm] = doubles(x, x.fo_telemetry(), 1);
    if (b >= 7 * perSecond && b < 11 * perSecond) idle += rpm / (4 * perSecond);
    for (const v of s) { if (b >= 11 * perSecond) power += v * v; if (!(Math.abs(v) <= 1)) clean = false; }
    top = Math.max(top, rpm);
  }
  const loud = Math.sqrt(power / (4 * perSecond * 256));
  const ok = clean && Math.abs(idle - idleAim) < 0.12 * idleAim && loud > 0.03
    && top > redline * (propeller ? 0.80 : 0.95) && top < redline * 1.05;
  return { ok, line: `${ok ? 'ok  ' : 'FAIL'} ${text(x, x.fo_name(i)).padEnd(22)} idle ${idle.toFixed(0).padStart(5)}   top ${top.toFixed(0).padStart(6)}   loudness ${loud.toFixed(2)}` };
}

if (!isMainThread) {
  parentPort.on('message', i => parentPort.postMessage({ i, ...check(load(workerData), i) }));
} else {
  const bytes = readFileSync(process.argv[2]);
  const count = load(bytes).fo_count(), out = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(count, Math.max(1, availableParallelism() >> 1)) }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: bytes });
    const go = () => next < count ? w.postMessage(next++) : (w.terminate(), done());
    w.on('message', r => { out[r.i] = r; go(); }).on('error', fail);
    go();
  })));
  for (const r of out) console.log(r.line);
  const failed = out.filter(r => !r.ok).length;
  console.log(failed ? `${failed} engines failed.` : `All ${count} engines passed.`);
  process.exitCode = failed ? 1 : 0;
}
