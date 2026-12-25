# Working on Firing Order

A fun, MIT-licensed hobby project: engine sounds simulated live in C++, driven from
a terminal. Meenic owns it and decides what gets merged, and anyone can contribute.
No deadlines. When something gets complicated, cut it down.

Read [README.md](README.md) for what it does and how to build it, and
[ROADMAP.md](ROADMAP.md) for what comes next.

## Keep it simple

- All the code is in `firing-order.cpp`, split into 12 numbered sections. New
  code goes in the section it belongs to. The browser version in `web/` includes that
  file and adds only the page and its sound output.
- No third-party libraries and no audio samples. That is the point of the project.
- It has to build and run on Windows, Linux and macOS.
- The dashboard fits in 80 x 24 and has room for 30 engines. A 31st needs pages.
  Engine names fit up to 20 characters.
- Comments are short: the fact, not the story.

## How we work

Helping a contributor? Follow [CONTRIBUTING.md](CONTRIBUTING.md) instead of these
steps. The rest of this file still applies.

1. Take the first unchecked item in the roadmap, unless the owner picks another.
2. Give a short plan and wait for "go".
3. Work on a branch (`feat/`, `fix/`, `docs/`, `chore/`), one item per pull request.
4. Test it, reread the whole diff, and say what was not tested.
5. The owner reviews. Ask before committing, pushing or merging.
6. Tick the item in the roadmap in the same pull request.

New ideas go on the roadmap, not into the current branch. Bugs go in GitHub Issues.

Commits and pull request titles look like `feat: add 2.0 TSI EA888 engine`:
a type, then a short summary in lower case.

## Testing

Always:

- It builds without warnings. The commands are in the README; add `-Wall -Wextra`.
- `./firing-order --test` passes for every engine. For the browser version, so does
  `node web/test.mjs build/web/engine.wasm`.

When the sound code changes:

- Engines that were not meant to change must sound exactly the same. Build `main`
  and the branch on one computer with one compiler, run `--render <n> out.wav 6`
  with both, and compare the files byte for byte.
- AI tools can't hear. Measure what you can, then give a person a WAV to listen to.
  The owner has the final say on the sound.

When the dashboard or keys change, run it live and check that it still fits in
80 x 24.

When the page or the drawings change, look at it on a phone upright (320 x 568), on
its side (568 x 320) and on a computer, in light and dark, with the engine whole and
taken apart.

## Adding an engine

- Add it at the end of `makeEngines()`, so the other engines keep their numbers.
- Nothing else needs a change: the README only names a few examples. The browser version
  guesses a drawing from the cylinders; for a better one, add it to `LAYOUT` in `web/drawing.js`.

## Other people's pull requests

- Read the code before building or running it, and before approving its checks.
- For a new engine, the owner listens to a WAV before merging.
- A big rewrite starts as an issue, not a pull request.

## Releasing

Every push to `main` puts the website online, after its tests pass.
Pushing a `v` tag publishes a release straight away, so only the owner does it.

1. Change the version in `CMakeLists.txt` and in `--version` in `firing-order.cpp`.
2. Merge, and wait for the builds on `main` to pass.
3. Tag that commit `vX.Y.Z` and push the tag.
4. Add a sentence or two about what is new above the "Full Changelog" link. Editing
   the notes replaces all of the text, so keep the link.

The demo video in the README is a GitHub upload, not a file in the repository.
