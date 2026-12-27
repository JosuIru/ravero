# Tools, utilities and menus

This page is the working map of the app: what's in each menu, what the control centre does,
and which parts are for everyday use, for playing live, for the studio or for maintenance.

If you just want to listen to music, you don't need any of this: `Play`, `Auto DJ` and the
genre selector are enough.

## Top bar

**Session:**

- `Play`: starts global playback.
- `Stop`: stops the transport and the main tails.
- `Auto DJ`: turns automatic generation by genre on or off.
- Undo / redo: `Ctrl+Z` and `Ctrl+Y`.
- **BPM**: session tempo. With the AutoDJ on, each genre sets its own unless you turn on
  BPM lock.
- **Master volume**.

**System:**

- `Tutorial`: a step-by-step guided tour of the interface.
- `Manual`: this guide.
- `Install`: installs the app (PWA). Only appears if the browser supports it.
- 🎧 `Sound quality`: master auditor and A/B comparator.
- 🎵 `Songs`: library of saved songs. See
  [Saving and sharing](guardar-compartir.md).
- ❤ Donate: support the project.
- **Audio: …**: audio health indicator; click it to open Performance.
- `Dev`: hidden technical controls. Only with development mode on.

## Control centre

The `Control centre` button opens the large operations panel, with an action search, a
scene summary and the sections below.

### Scene

**Profiles** — the overall context, before you touch anything fine:

- `Live`: low latency and moderate CPU use.
- `Live Pro`: live with more effects and visuals.
- `Studio`: maximum quality; more effects and more latency.
- `Mobile`: low power use.

**Quick scenes:**

- `Minimal live`: reduces what's on screen for performing.
- `Studio focus`: concentrates the app on production and mixing.
- `Sound design`: brings out the timbre, lab and modulation tools.

### View and UI

- `Full` / `Compact` / `Steps Only`: how much of the interface you see.
- `Create` / `Configure` / `Balanced`: the workflow.
- `Production` / `Live` / `Edit`: the workspace mode.
- `Pro Mode`: shows more detail in the controls.
- `UI`: Essential, Advanced (the default) or Pro.
- `Tooltips On` and `Tips` (Basic / Pro): tooltips and their level of detail.
- `Language`: Español, English or Euskara.
- `Focus On`: reduces visual noise.
- `Hover Assist` and `Hover` (Soft / Medium / Strong / Max): assistance when you hover
  the mouse.
- `High contrast` and `Theme` (Default / Hi-Contrast / Studio Dim): accessibility and
  readability.

### Session and editing

- `Time signature`: 4/4, 3/4, 2/4, 5/4, 6/4, 7/4, 6/8, 9/8, 12/8, 7/8, 5/8 and 11/8.
- `Snap`: locks editing to the grid. Hold `Alt` to bypass it temporarily.
- **Snap value**: 1 bar, 1/2, 1/4, 1/8, 1/16, 1/32, triplets (T) and dotted
  values (D).
- `Go to MIDI`: jumps to the mappings, clock and MIDI Learn panel.

### Navigation and panels

- `Go to Master`, `Go to Performance`, `Go to Instrument`, `Go to Lab`.
- `Master visible`, `Instrument visible`, `Lab visible`: hide or show the large
  blocks.

### Performance

- `Monitor`: performance panel.
- `HUD`: quick status overlay.
- `Auto-Adjust`: lets the app adjust its load according to system pressure.
- `Quality` / `CPU`: prioritises audio or eases the strain on modest machines.
- `Recalibrate Audio`: re-evaluates latency and sync.
- `Visual Guard`: limits the visuals if they're affecting the audio.
- `Auto Snapshot`: protects the current state before risky actions.
- `Long Session`: favours sustained stability.
- `Perf Profile`: Ultra, Balanced or Eco.
- `Audio Mode`: Auto, Live, Studio or Eco.

### Layout

- `Reset Layout`: restores the default layout.
- `Layout Slot L1/L2/L3`: three slots for saving layouts.
- `Save Startup` / `Apply Startup`: sets which visual scene the app starts with.
- `Save Layout`, `Load Layout`, `Clear Layout`.

### Integrity and repair

This section is for maintenance: it changes nothing cosmetic, it cleans up the internal state.

- `Run All Safe Repairs`: runs every safe repair.
- `Export Snapshot`: exports a diagnosis of the critical state.
- `Arrangement Diagnose/Repair`: invalid clips, indexes and cache.
- `MIDI Diagnose/Repair`: broken references, orphans and clips that can be regenerated.
- `Pattern Bank Diag/Repair`: broken or misaligned pattern bank.
- `Pattern Workspace Diag/Repair`: visual state of the patterns against the bank.
- `Routing Inspect/Repair`: buses, sends and routing storage.
- `Compact` and `Clear Log`: compact view and log clean-up.

Before deciding that something musical is broken, if you see clips, patterns or routing
behaving oddly, run the relevant diagnosis and export the snapshot.

## Advanced tools

These open specialised panels:

- `Comping`: take and lane management.
- `Step Seq Pro`: advanced sequencing, swing and Euclidean patterns.
- `Score Editor`: editing in notation.
- `Spectral`: spectral editing.
- `Spatial 3D`: spatial positioning.
- `Drum Kit`: kit design.
- `Modular`: modular routing.
- `Video Sync`: synchronisation with video.
- `Tempo Detect`: tempo detection.
- `Freeze/Bounce`: freeze tracks or export audio.
- `Samples`: sample browser.
- `Session`: launchable clips.
- `Templates`: project templates.
- `Stem AI`: stem separation.

Some of these tools are studio or prototype surfaces. For stable work, stick mainly to
`Auto DJ`, `Arrangement`, `Mixer`, `Master FX`, `Samples` and
`Freeze/Bounce`.

## Workspace panels

- `Track Manager`: tracks, steps, mute/solo, patterns and variations.
- `Master FX`: buses, overall mix, sidechain, performance and recovery.
- `Auto DJ`: genre, intent, arrangement, evolution and debugging of the generative engine.
- `Live Control`: external control, metering, diagnostics, quick scenes and shortcuts.
- `Style Guide`: guides, objectives, exam and applying a style.
- `Instrument`: synthesis, microphone sampler, keyboard and clip.
- `Theremin`: continuous expressive surface.
- `Musical Saw`: expressive bowed instrument.
- `Visualizer`: reactive scene, media and full screen.
- `Markov`: probabilistic pattern generation.
- `Sonic Lab`: abstract mappings, drone and timbre exploration.
- `MIDI`: mappings, clock, learn and external control.
- `Harmony`: chords, scale, theory and harmonic aids.
- `AI Agent` / `AI Chat`: creative and technical assistance within the session.
- `Freeverb`, `Automation`, `Metering`, `Multiband`: effects, automation and
  metering.
- `Export`, `Pro MIDI`, `Arrangement`, `Piano Roll`, `Recording`, `Loops`: production and
  output.
- `Smart Instrument`, `Drummer AI`, `Amp`, `Pedalboard`: specialised instruments and
  processing.

## Workflow menus

- `Mix`: mixer, tracks and master.
- `Create`: arrangement, piano roll and AutoDJ.
- `Sound`: instrument, theremin, saw, lab and visuals.
- `Live`: MIDI, performance, export, metering and utilities.

The rule of thumb: if you want to **listen** to music, go in through `Create` and `Auto DJ`; if
you want to **fix** the sound, through `Mix` and `Sound quality`; if something **isn't
responding**, through `Control centre` > `Integrity`.

## Keyboard shortcuts

The basics:

| Shortcut | Action |
| --- | --- |
| `Space` | Play / Stop |
| `Ctrl/Cmd+Z` | Undo |
| `Ctrl/Cmd+Y` or `Ctrl+Shift+Z` | Redo |
| `Shift+P` | Panic: cuts any leftover sound |
| `1` … `5` | Mute kick, snare, hi-hat, bass and claps |
| `Esc` | Releases any stuck keyboard notes |

Scenes and macros:

| Shortcut | Action |
| --- | --- |
| `Shift+A` / `Shift+B` / `Shift+C` | Load scene A, B or C |
| `Shift+V` / `Shift+N` | Load macro A or B |
| `Shift+Q` / `Shift+W` | Arm macro / play macro |
| `Shift+Z` / `Shift+X` | Humanize / invert macro |
| `Shift+T` | Recording |

Patterns and generation:

| Shortcut | Action |
| --- | --- |
| `Shift+F` | Changes the AutoDJ's song form |
| `Shift+M` | Mutate patterns |
| `Shift+R` | Reset patterns |
| `Shift+E` | Turn evolution on or off |
| `Shift+G` | Next style guide |
| `Shift+D` | Apply ritual drone |
| `Shift+L` / `Shift+H` | Reactor latch / reactor hit |

Navigation:

| Shortcut | Action |
| --- | --- |
| `Alt+1` … `Alt+6` | Focus Mixer, Master, Instrument, Lab, Theremin, Visualizer |
| `Alt+D` | Show or hide the control centre |
| `Alt+P` | Pop the focused panel out into its own window |
| `Alt+Shift+↑` / `Alt+Shift+↓` | Expand or collapse the sections of the focused panel |
| `Shift+O` / `Shift+I` | Theremin: turn on / full screen |
| `Shift+U` | Visualizer in full screen |
| `Ctrl+Shift+D` | Debug mode |

When you play with the computer keyboard, the note keys take priority over the
shortcuts, and `Z` and `X` move the octave down and up (with the classic map).

All these shortcuts are **editable** in `Live Control` > `Shortcuts and help`: capture
a key, assign it to an action, and export or import the profile if you like.
