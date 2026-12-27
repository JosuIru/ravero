# AutoDJ and genres

AutoDJ is the heart of Ravero: it composes complete songs by genre, one after another, without repeating itself. It doesn't chain loops: it writes a song with its own form, key and instrumentation, plays it, and then writes a different one.

## What it decides for you

- The genre's own **tempo**.
- The **form**: intro, groove, development, climax, break and farewell.
- The **instruments**, real or synthesised depending on what the style calls for.
- The **patterns** for drums, bass, chords, pads, lead and ambience layers.
- The **mix and the master**, tailored to each genre.
- The **variation between songs**: it changes key, scale, melody and accompaniment so that two songs in the same genre don't sound cloned.
- The **writing**: theme, modulation, harmonic rhythm, chromatic harmony and counterpoint, depending on the genre. See [How a song is written](#how-a-song-is-written).

## How a song is written

As well as choosing tempo, form and instruments, the engine writes each song with a
composer's resources. Not all of them appear in every genre —each one is used where it's
idiomatic— and they all work by themselves; this list is here so you know what you're hearing.

- **A theme that returns transformed.** Every song has a motif. It's hinted at in the
  intro, stated in the groove, broken up and lifted in the build, comes back augmented and
  in a high register at the climax, lingers as an isolated echo in the break and is recalled at
  the end. In the build, the second fragmentation is **inverted** (what went up goes down), and in
  the break the echo comes out upside down in every other song: it's the same motif and
  something else at the same time.
- **Modulation.** The song has a home key. In some genres, one particular section
  moves to a related key and **comes back**: the bridge or the break goes to the
  subdominant, the dominant or the relative. In pop, rock and trance you may also get
  the **final lift** (up a tone in the last stretch, with no return). Modal music
  (Arabic, Indian, flamenco, Celtic, Balkan, medieval), club electronic and atmospheric
  music don't modulate: there, the fixed tonic is the idiom.
- **Harmonic rhythm.** Chords don't always change at the same speed. In rock, pop,
  soul, funk, reggae or blues the verse rests on two bars per chord and the chorus
  moves to one; in all the band genres, the last two bars of each section
  speed up towards the cadence. Jazz, bossa and Latin always move at one chord per
  bar.
- **Secondary dominants.** In jazz, bossa nova and soul the harmony isn't just
  diatonic: you'll hear the I-VI7-ii-V turnaround, the cycle of dominants from the
  *rhythm changes* bridge, the bossa's II7-bII7-I (the dominant of the dominant and its tritone
  substitute) and the gospel III7. The comping plays the dominant's major third and the
  soloist respects it on long notes; passing notes may clash, which is bebop.
- **Counterpoint.** In classical, orchestral, film and medieval, the second desk doesn't double the
  soloist: it's a voice of its own. It enters on beats 1 and 3, moves where the soloist
  holds and holds where the soloist runs, prefers contrary motion and lands
  on consonances (third, sixth, fifth, octave) on the strong beats, with no parallel fifths
  or octaves. The woodwind that shines a third above and the string
  section that holds the octave still double: that really is orchestration.
- **The performer's phrasing.** Wind instruments breathe and shape each phrase; the accordion and
  the harmonium do it with the bellows; the bow plays legato; plucked strings ring until the
  next note and no finger plucks the same way twice; the piano uses the pedal and the
  organ plays legato, because that's the only expression it has. This is decided by instrument,
  not by genre: it also applies when the soloist plays a real phrase from the bank.
- **The pianist's hands.** The accompaniment uses **voice leading**: from one chord to the
  next, each note moves as little as possible (from Dm7 to G7 only one changes), instead of the
  whole chord jumping to its root. In rock, pop, soul, country and blues the piano plays with
  **two hands**: the left lays the floor (octaves, boom-chick, boogie or syncopation depending on
  the genre) and the right plays the chord with its pattern (crotchets or quavers, broken chord,
  off-beat stabs), with the top note a little louder because it's the hidden melody
  of the accompaniment. Only when the instrument is a piano: an organ or a
  clavinet doesn't have two hands in that way.
- **The drummer's hands.** The crash resolves on **beat 1 of the bar after** the fill
  and at the start of each section (the doorway to the chorus); in the verse it crashes on every
  other fill. In the chorus the hand moves from the hi-hat to the **ride** (in quavers) and the
  foot marks 2 and 4; back in the verse, the hat returns. The backbeat that opens a section
  has a **flam**. And the drums have a body: at most two hand hits per step —
  if there's a crash or a tom, the hat hand is the one that moves. Snare ghost notes come
  in by themselves, every other bar.
- **The bassist's hands.** Between the notes there are **dead notes** —the muted hit, just
  the thump of the thumb— in funk, soul, reggae and disco, and only when the bass has strings (an
  808 doesn't). And each genre articulates in its own way: reggae short and fat, dub
  sustained, funk staccato, soul and jazz legato — the same figure sounds like a different
  genre depending on how long it lasts.
- **The guitarist's hands.** Chords are **strummed**: the nail sweeps the strings one
  after another, down on the strong beats and up on the off-beats (in
  reggae, all up: the *chank*). Every hit has to **fit on six strings and within four
  frets** — if a chord can't be fingered, it's repaired the way a guitarist would do it,
  by dropping an octave or removing the surplus voice. And the soloist **arrives at the note**: the
  whole-tone bend from the fourth to the fifth in blues and rock, the neutral third that rises
  while it sounds, the slide into the phrase in country and soul. And they hit the **pedal**: the
  amp is clean in the verse, with more drive in the chorus and more still in the solo —
  distortion as a gesture, not as a fixed colour.
- **The tuned kick.** In electronic music the kick's tail lands on the
  tonic (between 30 and 60 Hz): the kick is the lowest note of the chord, not a hit outside
  the key. The transient —the punch— isn't tuned. Real band kits don't
  change tuning from song to song.
- **A metre of its own.** Balkan, flamenco, Celtic and Arabic aren't in four. See
  [The metres that aren't in four](catalogo-generos.md).

## What you decide

- The **genre**, or a mix of genres.
- **Intensity** and **stability**: how much energy and how much variation.
- The **mood**, when the genre allows it.
- Any track: you can mute it, isolate it, edit it in the piano roll or play over it yourself.

You can let it play without touching anything, or use it as a backing band to play along with.

## The controls

In the `Auto DJ` panel, from top to bottom:

- **Auto Genre**: the style. `🎲 Auto` rotates between genres and `🎨 Mixed` combines two.
- **🎨 Mix with** and the **Mix** slider: layers a second genre in the
  proportion you choose (30% by default).
- **Genre fidelity**: `Normal`, `High` or `Strict` (the default). How far the engine is
  allowed to stray from the genre's idiom — with `Strict`, instruments and
  banks keep to the genre's own and no timbres from neighbouring styles come in.
- **Song Form**: the structure of the song. `Auto` lets the genre choose it, but
  you can force a template (Festival EDM, Deep House Journey, Techno Peak-Time,
  Rock Anthem, Reggae Dub, Arabic Journey…). The `Shift+F` shortcut cycles through them.
- **Auto DJ Pro mode**: `Smooth`, `Club` (the default) or `Aggressive`. Changes how
  daring the engine is with transitions.
- **Auto Intensity** and **Energy**, with the quick buttons `Calm`, `Groove`, `Peak` and
  `Build`.
- **🎚 Mood and signature modes**: tilts the recipes (Emotional, Festival) or switches on a
  hand-picked genre cross (Celtic trance, Industrial ritual, Dark Atlantic).
- **Playlist**: your own setlist, one song per style. See
  [Workflows](flujos-de-trabajo.md).
- **Stability**: BPM lock, transition FX, stable sound, live set, ultra
  stable… These are the protections that keep a long session from degrading.
- **Text prompt** (optional, Pro level): describe what you want in a sentence, for
  example “dark techno with big kicks”.

## The genres

There are more than 70 genres in the selector, plus `🎲 Auto` (rotates between genres) and `🎨 Mixed`
(combines two). Each one has its entry in the [Genre catalogue](catalogo-generos.md),
with its tempo, its scales and its song forms.

In the drop-down they're grouped by family, in this order (`🎲 Auto` and `🎨 Mixed`
always stay at the very top):

**Club electronic** — House, Techno, Tech House, Deep House, Hard Techno, Minimal,
Acid, Trance, Goa / Psy, Psytrance, EDM, Synthwave.

**Bass and heavy** — Drum & Bass, Jungle, Breakbeat, Dubstep, Gabber, Hardcore,
Industrial, Dark Ritual.

**Urban** — HipHop, Trap, Drill, Reggaeton, Afrobeats, Raggamuffin.

**Rock and bands** — Rock, Hard Rock, Punk, Metal, Grunge, Funk Rock, Pop.

**Roots and groove** — Jazz, Blues, Soul, Funk, Bossa Nova, Salsa, Latin, Reggae, Ska,
Acoustic 🎸 (its entry is called *Singer-songwriter*).

**From the world** — Flamenco, Atlantic 🍀 (Celtic), Balkan / Aksak 🎺, Balkan Beats,
Gypsy Swing, Arabic, India 🪷, Native American, Asian Dub, Medieval, World.

**Orchestra and film** — Classical 🎻, Orchestral, Cinematic.

**Atmospheres** — Ambient, New Age, Chillout, Lo-Fi, Weightless 🌌, Sleep 😴, Orbit 🛰,
Palimpsest 📜, Palimpsest Hard 🪓.

**Virtual genres**: `😴 Sleep` and `🛰 Orbit` aren't separate genres on the inside — they're
two variants of `🌌 Weightless` with their own recipes, scales and tempo. The same goes for
`🪓 Palimpsest Hard` with respect to `📜 Palimpsest`.

## Listening to a genre with a critical ear

If you want to judge whether a genre is well done, listen to a whole song and pay attention to:

- **Identity**: do the instruments and the rhythm belong to the genre, or could it be any other?
- **Journey**: does the song go somewhere or is it a flat loop?
- **Motif**: is there a recognisable idea that comes back?
- **Breathing**: do all the layers talk at once all the time, or do they take turns?
- **Balance**: do bass, drums, melody and ambience each have their place, or does something cover the rest?
- **Variety**: do two songs in a row in the same genre sound different?

## Mixing genres

Ravero allows combinations. Some are crosses prepared on purpose and others come from
mixing freely. The result doesn't always work, and that's part of the game.

### What the mix slider does

It isn't a crossfade between two songs. The slider has two effects at once, and
it's worth understanding them because they don't pull in the same direction:

- **It decides who's in charge.** Below 50% the base is the primary genre; from
  50% up it leans towards the secondary.
- **It decides how much fusion there is.** The strength of the cross is **greatest right at 50%**, with
  both worlds present, and **zero at the ends**, where you're back to a pure
  genre. A 10% mix is barely audible: to hear the hybrid you need to get close to the centre.

### The crosses the engine treats separately

When the two genres come from different worlds —a **band or an acoustic genre** on
one side and an **electronic** one on the other— it doesn't just interpolate: it builds a layered
hybrid, sharing out bass, drums, sidechain and instruments between the two worlds. The
genres of the Arab and Indian world and Native American count as the acoustic world here,
so “Arabic + electronic” comes in this way and inherits the electronic sub and the pumping.

Between two genres from the same world (two electronic ones, two bands) the mix is simpler:
it interpolates the tone and alternates the melody generator.

### Signature modes: three hand-picked crosses

In **🎚 Mood and signature modes** there are three ready-tuned combinations, with their proportions
chosen by hand:

- **Celtic trance** — trance with 45% Celtic: trance's recurring hook over the
  modal tune.
- **Industrial ritual** — industrial with 40% Arabic: metallic percussion and a wall of
  synths over the modal world of the maqam.
- **Dark Atlantic** — Celtic with 35% dark, in an emotional mood: Atlantic folk with
  a shadow, with the airs and laments more to the fore.

Beyond those three there's no list of pairs “that work”: any combination is
possible, and you have to try it by ear.
