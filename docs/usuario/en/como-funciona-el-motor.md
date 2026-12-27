# How the engine works inside

Ravero isn't a bank of songs or a loop with variations: it's a set of parts that decide,
each on its own timescale, what will play in the next bar. This chapter names those parts
and explains how they share out the work in each family of genres. You don't need to know
them to listen, but they help you understand why a genre does what it does and read the
diagnostics panel (the ◉ button).

## Four clocks

The engine makes decisions at four different moments:

- **The session.** When the AutoDJ starts, the night has a shape: warm-up, prime time and
  closing, each stretch with its own energy and its own group of genres.
- **The song.** Each time a new song starts, the engine draws its *variant* (the recipe:
  tempo, energy, progression, intent), its scale and tonic, the soloist's instrument, the
  emotion, the shape of the arc and, in some genres, a modulation or a budgeted
  surprise.
- **The section.** Intro, groove, build, climax, break and outro: each one changes the
  energy, which layers have notes and who takes the lead.
- **The bar.** In every bar the notes of the next one are written, the engine decides who
  stays quiet, volumes are adjusted and production gestures are fired.

## Who decides (the directors)

- **The song premise** makes a higher-level decision: an austere arrangement, a band that
  doesn't come in until halfway, an ending that fades away. It only acts in the band and
  world families; club electronic and the atmospheres live on stacking layers and don't
  accept it.
- **The song plan** reads the actual form and settles in advance what each section is
  meant to say. In author mode you can set the emotion and the intent yourself.
- **The artistic director** translates the variant's intent (intimate, festive, visceral,
  hypnotic) into rubato, density and roughness.
- **The emotion engine** draws one emotion per song from the fifteen it knows
  (joy, sadness, fury, aggression, love, nostalgia, wonder, serenity,
  hope), using the genre's palette, and uses it to tilt scale, tempo, dynamics and
  articulation. **The emotional director** publishes, bar by bar, the curve of tension,
  density and memory that the others consult.
- **The musical director** decides, by genre and section, who speaks, who answers,
  who accompanies and who keeps quiet.
- **The metre director** is in charge in metres that aren't in four (bulería,
  aksak): which of the soloist's attacks survive.
- **The effects director** decides when each gesture is fired (riser, low cut,
  delay throw) according to the form, not at random.
- **Serious direction** is a global gate on timbre: it puts a ceiling on the synths'
  brightness, resonance and unison so that nothing sounds like a funfair.
- **The soloist's period** makes the soloist repeat, vary and rest (A, A′, B,
  rest) instead of inventing a new phrase every bar.

## Who is in charge of the harmony

It depends on the family. In the **band** genres it's the band composer, which
carries the progression bar by bar, with a memory of verse and chorus. In **electronic**,
**urban** and the **atmospheres** it's a pool of progressions per genre, from which the
variant chooses its own, frozen for the whole song. In the **modal** genres
(Arabic, Indian, Balkan, flamenco) the maqam or the mode is in charge, and there is no
Western progression. On top of that, once per song and in just the right place, there may be
the moment chord (the submediant at the climax), the tonal plan (a modulation that comes back)
and the transgression (an expectation broken on purpose).

Two rules hold for everyone: the melody may be pentatonic or blues, but the chords are
stacked in the parent scale; and on a strong beat you hear a chord tone.

## Who writes the notes (the composers and musicians)

There are three big engines and many idiomatic generators. The **band composer**
writes chords, riffs and structure in the band genres. The **symbolic composer**
contributes melody and drums learned from corpora. The **bassline generator** writes
the bass for almost every genre in its own idiom: walking in jazz, tumbao in salsa,
octaves in rock, off-beats in electronic music.

On top of them, each family has its own musicians:

- **Club electronic**: an electronic melody generator for the soloist, trance pads and
  arpeggios, the house stab and, in techno, the off-beat sub with its bed of
  texture. Acid has its 303 line. Goa, drum and bass and dubstep also draw on a
  bank of phrases written by hand.
- **Dark**: the ostinato of the dark pad is the engine, the funeral bell tolls in the strings
  and each variant brings its own soloist.
- **Urban**: the top voice is called melody, the beat carries the weight, and the urban
  arpeggio and the boom-bap loop accompany.
- **Rock band**: rhythm guitar with chug, pentatonic soloist, a Hammond that
  sustains, a second guitar that doubles.
- **Black music and pop band**: two-handed piano, jazz comping on piano and
  guitar, the funk chank, the blues boogie, country and pop strumming, solo turns in
  the combo.
- **Jamaican**: skank, bubble organ, a Hammond bed and reggae horns, playing
  all the time as in a riddim.
- **Latin**: montuno, bossa batida, salsa moña, timbales.
- **Modal and ethnic**: the maqam generator with heterophony (the ney doubling the soloist
  in its own way), the flamenco falseta with its strumming, real Celtic melodies, the Balkan
  oom-pah and brass response, the ancestral drone.
- **Orchestral and film**: the orchestral generator with a second desk that plays genuine
  counterpoint, Alberti bass and classical blocks.
- **Atmospheres** (ambient, new age, chillout, lo-fi): long pads, two-handed piano in
  new age, a bass learned from Bach.
- **Weightless family**: a ghostly melody that appears and leaves, sustained notes in pad,
  chords and strings, a journey from Earth to the far reaches that lasts eight minutes there
  and back, the cradle of Sleep and the four-song mission of Orbit.
- **Palimpsest**: a corpus that persists between songs, which the soloist quotes and
  corrects.

When no musician claims a track, what's left is the arrangement's seed notes or the
sequencer pattern. If the diagnostics panel shows a lot of "PatternFallback" on a main
track, that genre has a gap in its idiom.

## Who decides who stays quiet (the governors)

- **The section layer plan** says which melodic tracks have notes in each section.
- **The plan engine** makes sure the layers the plan wants alive always have a
  clip.
- **The density governor** watches the total number of voices per step and decides who
  stays quiet in this bar.
- **The bed by exception** switches the pad off, except in the families and sections where
  the bed is the genre.
- **The balance by role** slowly brings percussion, bass, lead and bed to the distances
  in decibels set by the target mix table; **breathing by section** moves the melodic
  volumes bar by bar. Neither overrides a fader you've just
  moved.

## Who keeps watch (the guardians)

There are two kinds. **Live**: the fault net (an error no longer disappears without a
trace), the saturation monitor with its guard (if the master hits the ceiling, it lowers a
global setting), the final brick wall, the loudness governor between genres (the DJ's fader
at the border), the instrument health guard (it heals a soloist with the wrong
bank) and the performance guards for phones and modest PCs. You can see all of this in the
◉ panel.

**Before every code change**: more than a hundred automatic checks that stop anything that already sounds
good from being broken. Among them: that a declared instrument has a
track and a track has an instrument, that no band track is condemned to
zero volume, that if the low end is delegated its recipient exists, that the melody and the
riffs are in the same scale, that every variant has an intent, that nothing overrides the
user's fader, and three golden files that freeze the output of the symbolic composer, the
bass generator and the scale resolver.

## How they interact in each family

- **Club electronic**: harmony from the pool, stacked pads and arpeggios, no premise; the
  pad withdraws in the big sections, the soloist's period wraps around the lead, and the
  effects director and the build ramp carry the drama. Techno, minimal and the
  hard styles deliberately don't capture a theme: they live on the pounding.
- **Band**: the band composer is in charge of the chord, the premise is active, each
  instrument's hands articulate, and there are solo turns and a cadence at the end of the sections.
- **Jamaican**: a band without a premise, fixed layers, and dub provides the drama.
- **Urban**: the beat rules, outside the gate; the melody comes in on the hook.
- **Modal and ethnic**: the maqam is in charge, heterophony instead of chords, the metre
  director for the genre's own metres, no modulation.
- **Orchestral and film**: real counterpoint, active premise, and the director overrides the
  arrangement's vetoes.
- **Atmospheres**: a bed by identity, with no premise or theme.
- **Weightless and its children**: their own ghostly engine and a journey by absolute clock; Orbit
  breaks the family's rules with its own tempo, kit and mission.
