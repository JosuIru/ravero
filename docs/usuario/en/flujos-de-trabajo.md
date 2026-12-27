# Workflows

This guide answers “what do I do now?” depending on your goal. The app has many
surfaces, but most sessions fall into seven workflows.

## Listening to a genre

1. Open the app and press `Play`.
2. Turn on `Auto DJ`.
3. Choose genre, mood and intensity.
4. Wait for the intro to pass if the genre has a slow opening.
5. Open `Sound quality` (🎧) if you want to compare balance and master.

If something seems silent, check the cheap things first: mute/solo, bus volume, whether
you're in the intro, and whether the genre has just changed and is still loading its
instruments.

## Chaining several genres

1. In the `Auto DJ` panel, look for **Playlist**.
2. Add styles with `➕ Add a style…`. **One song per entry** will play.
3. Choose the order (`Sequential` or `Random`) and the transition (`Smooth`, `Hard cut` or
   `Fusion`).
4. Press `▶ Play list`. With `🔁 Loop`, it starts again when it ends.

With no list, the AutoDJ rotates genres on its own.

## Creating a song

1. Use `Control centre` > `Studio focus`.
2. Go into `Create`.
3. Turn on `Auto DJ` to build the initial structure.
4. Use `Arrangement` to put the blocks in order.
5. Fix phrases in `Piano Roll`.
6. Freeze or export with `Freeze/Bounce` once a part is working.
7. Save it to the 🎵 library before you carry on tweaking: see
   [Saving and sharing](guardar-compartir.md).

The rule of thumb: form first, detail later. If you adjust the timbre before you have a
journey, it's easy to end up with a pretty loop but no song.

## Playing live

1. Use the `Live` or `Live Pro` profile.
2. Turn on `Visual Guard`, `Auto-Adjust` and `Auto Snapshot`.
3. Use `Live Control` for macros, MIDI, scenes and metering.
4. Know where `Panic` is (`Shift+P`).
5. Avoid opening heavy tools during critical playback.

Live, stability beats refinement. Prepare big artistic changes as
scenes (`Shift+A`, `Shift+B`, `Shift+C`).

## Designing sound

1. Use the `Sound design` scene.
2. Work with `Instrument`, `Theremin`, `Musical Saw`, `Sonic Lab` and the effects.
3. Use `Samples` if you're after real texture.
4. Record or freeze when you find a useful gesture.

The aim here isn't to finish a song, but to generate material with personality.

## Diagnosing audio

1. Look at the browser console: `404`, `bank_without_valid_zones`, sampler errors or
   scheduler warnings.
2. Use `Sound quality` for master and balance.
3. In `Control centre` > `Integrity`, run the diagnostics for arrangement, MIDI, patterns
   and routing.
4. Export a snapshot before deciding anything is broken.

Don't mistake design for a fault: Sleep, Ambient and Weightless may have no drums or
obvious bass **on purpose**.

## Exporting or sharing

1. Use `Master` to leave reasonable headroom before the limiter.
2. Use `Freeze/Bounce` for the parts you've already finished.
3. Use `Export`, or the `WAV` button in the 🎵 library, for the final output.
4. Save a snapshot before any destructive change.

The details are in [Saving and sharing](guardar-compartir.md).

## Preparing a code change

Only if you're working on the repository, not on the published app:

1. Find the module by responsibility in `docs/desarrollo/arquitectura.md`.
2. Read the user page it affects.
3. Make a small change.
4. Run `npm run check` and then `npm test`.
5. If it touches audio or genres, run the specific validator as well.
6. Listen to it locally before calling it good.
