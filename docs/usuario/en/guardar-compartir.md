# Saving and sharing

The AutoDJ doesn't repeat itself: when a song ends, it writes another. If you like one,
save it before it's gone.

## The song library

The 🎵 button in the top bar opens **Songs**. From there:

- **`Save current`**: saves the song that's playing. If you leave the name empty, it uses
  the genre and the date.
- **`WAV`**: renders whatever is loaded at that moment to audio.
- **`Import`**: loads a song from a `.json` file.
- On each row: ⭐ mark it as a favourite, load it, download it as `.json` or
  delete it.

What gets saved is the **finished** song: the clips, the notes and the mix. It isn't a
seed that gets generated again, so it sounds the same every time you load it.

> When you load a song, the AutoDJ switches off. That's deliberate: if it stayed on, it
> would write over the song within a few bars. Turn it back on when you want the song to
> evolve from there.

Songs live in your browser (IndexedDB), not on a server. If you clear the site's data,
they go with it: download the `.json` of anything you don't want to lose.

## Comparing two versions

Save a song, change whatever you like, save it again and compare the two with the 🎧
`Sound quality` panel, which has an A/B comparator. It's the honest way to know whether a
change has improved something or just made it louder.

## Exporting audio

- **`WAV`** from the library: the quick way to output whatever is loaded.
- **`Freeze/Bounce`**: freezes specific tracks. Useful for finishing a part that already
  works, and it eases the CPU load too.
- **`Export`**: the final output panel, with more options.

Before exporting, go through `Master FX` and leave headroom before the limiter: see
[Master, mix and quality](master-mezcla-calidad.md).

## Snapshots

Snapshots are recovery points for the **state of the session**, not songs. You'll find
them in `Master FX` and in `Control centre` > `Integrity`. Save one before any destructive
change, and turn on `Auto Snapshot` if you're going to play live.

## Installing the app

If your browser supports it, the `Install` button appears in the top bar: it sets Ravero
up as an application, with its own icon and no address bar. It's still the same app, and
your saved songs are still there.
