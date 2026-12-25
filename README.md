# Firing Order

Engines you can drive from your terminal or your browser. Every sound is simulated live in C++, with no audio samples and no third-party libraries.

**[Drive one in your browser](https://hamzasaif533.github.io/firing-order/)** (turn your sound on)

![A V12 cut open, turning in its real firing order](media/engine.gif)

This is a version of [Firing Order by Meenic](https://github.com/Meenic/firing-order) with a website added: 23 engines, each drawn as a moving cutaway that reacts to what you press.

## The website

![The website while driving the Grand Tourer V12](media/website.png)

Press **Start**, then hold **Gas**. The engine leans when you give it gas, dips when you brake, and kicks when you change gear. Drag the drawing to look around it.

The pistons, crankshaft and valves move in exact proportion to the revs, slowed 40 times so you can follow them. **More** has a switch for real speed.

**Take apart** pulls the engine into its pieces and names them, while it keeps turning:

![The Turbo Straight-six taken apart, with its pistons, valves, crankshaft and other parts named](media/apart.png)

**More** holds the rest: dark mode, launch control, automatic gearbox, self-drive, microphone positions, a tunnel, flybys, recording, more readouts and the list of keys.

![The More panel, with driving and sound options, readouts and keys](media/more.png)

![White lines on black: the Grand Prix V10 in dark mode](media/dark.png)

It works on a phone too, upright or on its side:

<img src="media/phone.png" alt="The website on a phone, driving the Air-cooled Flat-six" width="300">

### All 23 engines

![Cutaway drawings of all 23 engines](media/engines.png)

## The terminal version

The same engines run in a terminal. Get your system's file from the [latest release](https://github.com/Hamzasaif533/firing-order/releases/latest) and unpack it.

- **Windows:** 64-bit Intel or AMD. If Windows says it protected your PC, choose "More info", then "Run anyway".
- **macOS:** 11 or later, Apple Silicon or Intel. The program isn't signed by Apple, so run `xattr -c firing-order` once before you start it.
- **Linux:** x86-64, Ubuntu 22.04 or Debian 12 and newer. It needs ALSA (`libasound.so.2`), which most desktops already have.

## Drive

1. Open a terminal in the program's folder. It must be at least 80 x 24.
2. Run `./firing-order`, or just `firing-order` in the Windows Command Prompt.
3. Press `G` for the automatic gearbox and hold `W`. Or press `A` and let it drive itself.

| | Keys |
|---|---|
| **Pedals** | `W` or `↑` gas, `S` or `↓` brake, `Space` or `V` clutch, `B` blips the throttle, `0`-`9` hold it at a set position, from closed to full |
| **Gears** | `E`, `→` or `X` up, `Q`, `←` or `Z` down, `G` automatic gearbox. The Toyota Corolla has a CVT with no gears to change: up is drive, down is neutral |
| **Engine** | `[` `]` change engine, `Enter` or `I` starts and stops it, `L` launch control |
| **Sound** | `C` moves the microphone (outside, engine bay, cabin), `+` `-` volume, `R` records to a WAV file |
| **Other** | `A` drives itself, `T` traction control, `Esc` quit |

**Launch control:** at a standstill, press `L`, then `W` to go. Or in first gear, hold the brake and the gas together, then let go of the brake. Most of the cars and bikes have it.

**The g-meter** fills to the right when the car speeds up and to the left when it brakes.

**On Linux and macOS**, use a terminal that reports key releases, such as kitty, Ghostty or foot. WezTerm can too, once you set [`config.enable_kitty_keyboard = true`](https://wezterm.org/config/lua/config/enable_kitty_keyboard.html). Others work, but the pedals are less precise and you can't hold two at once, so use `L` for launch control.

## Build the website

It is the same simulation, compiled to WebAssembly, with a page that works with a keyboard, a gamepad or a touch screen. Building it needs [Node](https://nodejs.org) and [Zig](https://ziglang.org/download/):

```sh
node web/build.mjs path/to/zig
```

That makes one file, `build/web/index.html`. Open it, or put it on any web host that uses https. This repository does that by itself: every push to `main` builds the page, tests it and puts it online.

The driving keys are the same, and follow [keir.is/revving](https://keir.is/revving). A few others differ: `C` lists the engines, `M` moves the microphone, `Y` is traction control, `P` takes the engine apart, `N` is dark mode, `T` drives through a tunnel, and `F` and `O` let you hear the car from beside the track, once or lap after lap.

## The engines

| Type | For example |
|---|---|
| **V engines** | Muscle V8, Exotic V10, Grand Tourer V12 |
| **Sixes, fives and fours** | Turbo Straight-six, Rally Five-cylinder, 1.9 TDI |
| **Bikes and oddballs** | Superbike Four, Twin-rotor Rotary, Two-stroke Dirt Bike |
| **Heavy and airborne** | Semi-truck Diesel, Radial Aircraft, Fighter-plane V12 |

Run `./firing-order --list` to see them all.

## How it makes sound

The program simulates each engine 96,000 times a second, and the sound comes out of that:

- Every cylinder has a volume, pressure, temperature and gas mass.
- Valves open by crank angle, and gas flows through them.
- Fuel burns, a little differently each time, and pushes the piston, which turns the crankshaft.
- Pressure waves run through the headers, mufflers and tailpipes and bounce off every joint.
- A clutch, gearbox, tyres and car set the load on the engine.

So the V8 burble comes from its firing order, and the boxer rumble from headers of unequal length. The physics is simplified: it aims for believable sound, not engineering accuracy.

## Write sound files

```sh
./firing-order --render 6 v10.wav 30        # 30 seconds of engine 6
./firing-order --render 6 cabin.wav 30 2    # the same from the cabin (0 outside, 1 engine bay)
./firing-order --render-all sounds 30       # every engine
```

## Build it yourself

It is one source file. With CMake, on any system:

```sh
cmake -S . -B build
cmake --build build --config Release
```

Or directly:

```sh
# Linux
g++ -O2 -std=c++17 firing-order.cpp -o firing-order -pthread -ldl
# macOS
clang++ -O2 -std=c++17 firing-order.cpp -o firing-order -framework AudioToolbox
# Windows (Visual Studio developer prompt)
cl /O2 /std:c++17 /EHsc /utf-8 firing-order.cpp
```

CMake puts the program in `build/`, or in `build\Release\` with Visual Studio. The direct commands put it in the current folder.

Keep optimisation on. An unoptimised build may be too slow for live sound. `./firing-order --test` checks every engine on your computer.

## Add your own engine

Copy an entry in `makeEngines()` in `firing-order.cpp` and change the numbers: firing order, displacement, pipe lengths, redline and so on. Loudness sets itself.

Want it in the project? See [CONTRIBUTING.md](CONTRIBUTING.md). What's planned next is in the [roadmap](ROADMAP.md).

## How it was made

Claude Opus 5.6 wrote and tested the original code from Meenic's prompts and feedback, and this website from mine. It can't hear, so it tuned the sound by measuring it: harmonics, idle speed, rev times and noise.

## Licence

[MIT](LICENSE). The original project is by [Meenic](https://github.com/Meenic/firing-order).
