// The Firing Order simulation for the browser. web/build.mjs compiles it to WebAssembly.
// The page's audio thread runs one copy, and the page runs another to list the engines
// and measure their levels.
//  SPDX-License-Identifier: MIT
#define FIRING_ORDER_WEB
#include "../firing-order.cpp"

#define EXPORT(name) extern "C" __attribute__((export_name(#name)))

static const std::vector<EngineSpec>& specs() { static const auto s = makeEngines(); return s; }
static Studio& studio() { static Studio s; return s; }

static std::unique_ptr<Engine> running, incoming;
static AutoDriver driver;
static bool autoOn = false;
static double level = 0;
static float  sound[128 * 2];
static double info[64];

// ---- the engine list ---------------------------------------------------------
EXPORT(fo_count) int fo_count() { return static_cast<int>(specs().size()); }
EXPORT(fo_name)  const char* fo_name(int i)  { return specs()[i].name.c_str(); }
EXPORT(fo_blurb) const char* fo_blurb(int i) { return specs()[i].blurb.c_str(); }
EXPORT(fo_mic_name) const char* fo_mic_name(int m) { return micName(m); }
// redline, idle, gears, propeller, launch control, cycle in degrees, cylinders, then for the drawing: bore/stroke, rod/stroke,
// valve timing, propeller blades and gear, turbo, CVT. Then the angle and bank of each cylinder.
EXPORT(fo_spec) const double* fo_spec(int i) {
    const EngineSpec& s = specs()[i];
    int n = 0;
    for (double x : {s.redline, s.idle, static_cast<double>(s.gears), s.propeller ? 1.0 : 0.0, s.hasLaunch() ? 1.0 : 0.0,
                     s.kind == Kind::Rotary ? 1080.0 : s.kind == Kind::TwoStroke ? 360.0 : 720.0, static_cast<double>(s.cyl.size()),
                     s.boreStroke, s.rodRatio, s.evo, s.evc, s.ivo, s.ivc, static_cast<double>(s.propBlades), s.propGear, s.blown == Blown::Turbo ? 1.0 : 0.0, s.cvt > 0 ? 1.0 : 0.0}) info[n++] = x;
    for (const CylSpec& c : s.cyl) { if (n > 62) break; info[n++] = c.fireDeg; info[n++] = c.bank; }
    return info;
}
EXPORT(fo_levels) const double* fo_levels(int i) {                    // slow: not for the audio thread
    const auto l = Engine(specs()[i]).levels();
    std::copy(l.begin(), l.end(), info);
    return info;
}

// ---- driving -----------------------------------------------------------------
EXPORT(fo_select) void fo_select(int i, double ex, double in, double mech, int start) {
    incoming = std::make_unique<Engine>(specs()[i], std::array<double, 3>{{ex, in, mech}});
    if (start) incoming->start();
    if (!running) { running = std::move(incoming); driver.reset(); level = 0; }
}
EXPORT(fo_set) void fo_set(double gas, double brake, double clutch, int automatic, int traction) {
    if (!autoOn) { running->setThrottle(gas); running->setBrake(brake); running->setClutch(clutch); running->setAutomatic(automatic != 0); }
    running->setTraction(traction != 0);
}
EXPORT(fo_shift) int fo_shift(int dir) { return static_cast<int>(running->userShift(dir)); }        // 2 = too fast
EXPORT(fo_ignition) void fo_ignition() { running->toggleIgnition(); }
EXPORT(fo_auto) void fo_auto(int on) { autoOn = on != 0; driver.reset(); if (!autoOn) running->neutral(); }
EXPORT(fo_mic) void fo_mic(int m) { studio().mic = m; }
EXPORT(fo_volume) void fo_volume(double v) { studio().volume = v; }

// 128 stereo frames. A new engine fades in after the old one has faded out.
EXPORT(fo_render) const float* fo_render() {
    if (autoOn) driver.drive(*running, 128.0 / RATE);
    const double to = clampd(level + (incoming ? -0.25 : 0.03), 0, 1);
    studio().render(*running, sound, 128, level, to);
    level = to;
    if (incoming && level <= 0) { running = std::move(incoming); driver.reset(); }
    return sound;
}
EXPORT(fo_telemetry) const double* fo_telemetry() {
    const Telemetry t = running->telemetry();
    int n = 0;
    for (double x : {t.rpm, t.pedal, t.brake, 1 - t.clutch, t.map * 1.013, t.kmh, t.kw, t.nm, t.slip, t.g, static_cast<double>(t.gear),
                     t.running ? 1.0 : 0.0, t.limiter ? 1.0 : 0.0, t.launch ? 1.0 : 0.0, t.traction ? 1.0 : 0.0, t.clutchSlip ? 1.0 : 0.0}) info[n++] = x;
    return info;
}
