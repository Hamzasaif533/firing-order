// The audio thread: runs the engine simulation and hands its sound to the page.
class EngineProcessor extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) {
    super();
    const none = () => 0;
    this.x = new WebAssembly.Instance(new WebAssembly.Module(o.wasm),
      { wasi_snapshot_preview1: { fd_close: none, fd_seek: none, fd_write: none } }).exports;
    this.x._initialize();
    this.x.fo_select(o.engine, ...o.levels, 0);
    this.controls = [0, 0, 0, 0, 1];                        // gas, brake, clutch, automatic, traction
    this.block = 0;
    this.port.onmessage = ({ data: [what, ...v] }) => {
      if (what === 'controls') this.controls = v;
      else if (what === 'shift') { if (this.x.fo_shift(v[0]) === 2) this.port.postMessage('too fast'); }
      else this.x['fo_' + what](...v);
    };
  }
  process(_, [out]) {
    this.x.fo_set(...this.controls);
    const at = this.x.fo_render(), s = new Float32Array(this.x.memory.buffer, at, 256);
    const [l, r] = out;
    for (let i = 0; i < l.length; i++) { l[i] = s[2 * i]; r[i] = s[2 * i + 1]; }
    if (this.block++ % 6 === 0) {
      const t = this.x.fo_telemetry();
      this.port.postMessage(new Float64Array(this.x.memory.buffer, t, 16).slice());
    }
    return true;
  }
}

// Copies what you hear to the page while recording.
class TapProcessor extends AudioWorkletProcessor {
  constructor() { super(); this.on = false; this.port.onmessage = e => { this.on = e.data; if (!e.data) this.port.postMessage(null); }; }
  process([input]) {
    if (this.on) {
      const s = new Float32Array(256), l = input[0], r = input[1] || l;
      if (l) for (let i = 0; i < l.length; i++) { s[2 * i] = l[i]; s[2 * i + 1] = r[i]; }
      this.port.postMessage(s, [s.buffer]);
    }
    return true;
  }
}
registerProcessor('engine', EngineProcessor);
registerProcessor('tap', TapProcessor);
