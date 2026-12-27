# Third-Party Notices

The application code is licensed under the GNU AGPL v3 or later (see `LICENSE` and `NOTICE.md`). Third-party samples,
models, datasets, and other assets keep their own licenses.

The intended project policy is:

- The program itself may be used commercially under the AGPL (modified versions must stay free and keep the attribution; see `NOTICE.md`).
- Generated music may be used commercially only when the resources used to
  create it also allow commercial use.
- Redistributing a build that bundles third-party samples or models requires
  complying with each bundled resource license.

## Known Commercial-Use Blockers

The following bundled resources are marked as non-commercial and should not be
included in a distribution advertised as fully commercial-use compatible unless
it is replaced, removed, or separately licensed:

- `assets/multisamples/ready-lite/bass-electric-real/`
  - Declared license: Attribution-NonCommercial-ShareAlike 3.0 Unported
    (CC BY-NC-SA 3.0), modified.
  - Files:
    - `assets/multisamples/ready-lite/bass-electric-real/README.md`
    - `assets/multisamples/ready-lite/bass-electric-real/Fingered and Picked/Samples/Readme.txt`

- `assets/multisamples/ready-lite/rhodes/` (**no longer served since 2026-09-07**: bank `rhodes` now points to Greg Sullivan's Wurlitzer EP200, CC BY 3.0; the folder stays in `assets/` as history and is excluded from every deploy)
  - Source: jRhodes3d by Jim Learman (github.com/sfzinstruments/jlearman.jRhodes3d).
  - Declared license: samples CC BY-NC 4.0 when redistributed ("in an application,
    software instrument, or as a sample set"); music made with them is CC0.
  - Consequence: attribution is mandatory (see `legal.html` credits) and the bank
    must be replaced or removed from any paid build or paid service.
  - Identified 2026-09-07 by audio correlation (0.924) against the original.
  - Replacement in use: `epiano-wurli-gs`, Greg Sullivan's Wurlitzer EP200, CC BY 3.0
    (attribution to Greg Sullivan, sullivang.net — present in `legal.html`).

## Restricted (not CC0) but permitted in the free web app

- `fm-piano` (**no longer served since 2026-12-27**: the bank now points to `ready-lite/piano-fm/`, synthesized
  offline by `scripts/build/generar-piano-fm.py` with no third-party material; the old folder stays in `assets/`
  as a reference and is excluded from every deploy) — freewavesamples.com (Jason Champion). Royalty-free; hosting
  them for a web application is explicitly allowed, offering them "for download" is
  not (re-read at the source on 2026-11-16). Attribution appreciated, not required.
  Music that uses the bank is fine; an isolated stem of it in a dataset or sample
  pack is not — switch the bank off or replace it for those builds.

## Attribution or notice required

- `epiano-wurli-gs` (bank `rhodes`), `epiano-cp80`, `epiano-pianet` — Greg Sullivan
  E-Pianos, CC BY 3.0. Credit "Greg Sullivan, sullivang.net" (present in `legal.html`).
- `celesta`, `clavinet`, `musicbox`, `sitar`, `panflute`, `bass-slap` — rendered from
  FluidR3 GM SoundFont (Frank Wen), MIT. The license text travels in each bank folder.

## Retired for licensing reasons (no longer served, excluded from every deploy)

`npm run check:licenciadeploy` fails if any of these folders reaches a deploy tree.

- Philharmonia Orchestra samples (15 orchestral banks plus `guitar-classical` and
  `guitar-spanish`) — retired 2026-09-16: free to use, but must not be sold or made
  available "as is". Replaced by CC0 material (VSCO-2 CE, Karoryfer Weresax and War
  Tuba, FreePats) and by U Iowa MIS recordings (public domain, informal grant).
- `oud`, `ney` — retired 2026-09-16: they came from ArabTurk.sf2, a compilation of
  soundfonts of unknown origin (license indeterminate). The `oud` key now plays the
  `saz` bank (Freesound, CC0) and the `ney` key plays `panflute` (FluidR3 GM, MIT).
- `bass-electric-real` and `rhodes/` (jRhodes3d) — see "Known Commercial-Use Blockers".

## Bundled Third-Party Code

- `vendor/qrcode-generator.js` - QR Code Generator for JavaScript 1.4.4,
  Copyright (c) 2009 Kazuhiko Arase, MIT license
  (http://www.opensource.org/licenses/mit-license.php). Used by `clase.html`
  to draw the classroom QR code. "QR Code" is a registered trademark of
  DENSO WAVE INCORPORATED.

No other third-party library is bundled: the app has no runtime npm dependencies, and the build tools
(esbuild, acorn, ESLint, puppeteer-core) are not distributed (checked 2026-12-26).

## Third-Party Code Loaded at Runtime (not bundled)

- **lamejs** 1.2.1 - LGPL-3.0, fetched from cdn.jsdelivr.net the first time an MP3 is exported.

## Bundled Fonts

- `assets/fonts/` - Unica One (Copyright (c) 2012, Eduardo Tunni), Atkinson Hyperlegible (Copyright (c)
  2020, Braille Institute of America, Inc.), Space Grotesk, Syne and JetBrains Mono, all under the SIL Open
  Font License 1.1. See `assets/fonts/LICENSE.txt`. Since 2026-12-26 no published page asks Google Fonts
  for a typeface (only the internal report `docs/informe-caras-2026-09-09.html` still does).

## Training Data of the Composer Models (`assets/models/`, `assets/training/`)

The symbolic composer samples chords, melodies, bass lines and drum grooves from n-gram and
positional models (`assets/models/*.json`). Those models are trained, with the scripts in
`scripts/train/`, from the corpora in `assets/training/`, which were built by the ingestion scripts
in `scripts/ingest/` from these sources (licenses as declared by each script; see `PROVENANCE.md`):

- **Groove MIDI Dataset / Expanded Groove MIDI Dataset** - Google Magenta, CC BY 4.0
  (https://magenta.tensorflow.org/datasets/groove). Drum patterns and humanization templates.
- **GuitarSet** - CC BY 4.0 (https://zenodo.org/records/3371780). Guitar voicings.
- **When in Rome** - Mark Gotham et al., CC BY-SA 4.0 for the content original to that repository
  (https://github.com/MarkGotham/When-in-Rome; checked 2026-12-26, earlier notices here said CC BY 4.0).
  Roman-numeral harmonic analyses. An ingestion script exists, but the shipped chord corpus shows no
  trace of this source having been merged (its target genre `dark` still holds only the 16 seed
  progressions).
- **Chordonomicon** - Kantarelis et al. (https://huggingface.co/datasets/ailsntua/Chordonomicon,
  https://github.com/spyroskantarelis/chordonomicon). Chord progressions reduced to scale degrees.
  License labels differ by entry point: Apache-2.0 on the GitHub repository, MIT and CC BY-NC 4.0
  reported for the dataset card at different times. On 2026-12-26 the authors' repository says the
  dataset is "temporarily not available" and the dataset card can no longer be read without an account.
- **ChoCo (Chord Corpus)** - de Berardinis et al., CC BY 4.0 (https://github.com/smashub/choco,
  `LICENSE.md` checked 2026-12-26): Billboard, Isophonics, Real Book, Robbie Williams, Rock Corpus and
  Wikifonia partitions, reduced to eight-chord windows of scale degrees with no title, key or artist.
  None of the three partitions ChoCo releases as CC BY-NC-SA (Chordify Annotator Subjectivity Dataset,
  Mozart Piano Sonata, Jazz Audio-Aligned Harmony) is used. USPOP2002 was fetched but yielded nothing.
- **JSB Chorales** (J.S. Bach, public domain), **Nottingham Music Database** (traditional folk
  tunes) and medieval repertoire transcribed by hand (public domain).
- **The Session** - https://thesession.org, data dump at https://github.com/adactio/TheSession-data.
  Traditional folk tunes. The dump's `LICENSE.md` (checked 2026-12-26) allows sharing and adapting for
  any purpose, including commercially, and forbids using or processing the material with Large
  Language Models. Here the tunes are read by a plain script and feed an n-gram table of scale degrees
  and durations; no language model is trained on them or given them.
- **POP909** - Music X Lab, MIT License (https://github.com/music-x-lab/POP909-Dataset;
  Copyright (c) 2020 Music X Lab). Since 2026-12 the theme composer ships three tables derived from
  its melody tracks (`src/autocomposer/tablas-reales-de-motivo.js`, generated by
  `scripts/build/ritmos-de-motivo-desde-pop909.js`): one-bar rhythm patterns and one-bar contour
  shapes that each occur in at least 5 different songs, and "which bar rhythm follows which" pairs
  that occur in at least 2. No pitch sequence longer than one bar, no key, no chord, no lyric and
  no recording is included; the dataset itself is not redistributed (`data-raw/` is not in the repo).

**Status after the 2026-12-26 check.** Settled: ChoCo (CC BY 4.0, attribution above), POP909 (MIT
license file present in its repository) and The Session (license read; our use is not the one it
forbids). **Chordonomicon is no longer distributed (2026-12-26):** the chord model
(`assets/models/chord-ngram-v1.json`) and its corpus are excluded from the web build and from the Ableton
device. The only thing the engine ever took from that model was a fixed list of 171 short progressions
(4 or 8 scale degrees, no title, key or song), now written out in `src/config/chord-ngram-sampler.js`;
the music is unchanged except for the three progressions replaced below. Checked against the corpus as it stood before Chordonomicon was added (commit `728930dcc^`): 121 of
the 171 occur there as a consecutive passage (ChoCo and the hand-written seeds), 9 more occur there
starting on a different chord of the same loop, 40 occur in no source at all (the sampler assembled
them; every three-chord step of those 40 occurs in the clearly licensed sources) and exactly one, a
four-chord psytrance loop (`I-biii_dim-iii-ii`), was found only in the material added from
Chordonomicon. That one was replaced by the hand-written psytrance seed `i-bII-bVII-i`, and two of
the 40 assembled ones (one metal, one latin) that contained a four-chord passage found only in
Chordonomicon were replaced by progressions from the clean corpus of their own genre. No progression,
and no four-chord passage, that exists only in Chordonomicon is shipped any more. The model
and corpus stay in the private repository as history and must be left out, or retrained without that
source, before the repository is made public. **Still open before a commercial build:** for every source
built from commercial songs (the ChoCo pop partitions, POP909), whether the
rights in the underlying songs reach statistics of scale degrees and rhythms. The models keep no recordings, titles, keys or
melodies of specific songs, but no lawyer has reviewed this yet.

## Known Permissive/Public-Domain Resources

The repository includes many assets declared as CC0 or public domain in their
own manifests or license files, including:

- `assets/impulses/` - CC0 impulse responses.
- `assets/atmosphere/` - NASA/public-domain sound sources where documented.
- Multiple multisample manifests under `assets/multisamples/` marked CC0.
- Multiple U Iowa MIS manifests marked public domain.

See `PROVENANCE.md` for the per-bank source and license table (verified
sources, known gaps, and risk notes).

This file is not a complete legal audit. Before publishing a commercial-use
compatible build, audit all bundled assets and remove or replace anything with
non-commercial, share-alike, attribution, or redistribution restrictions that
conflict with the target distribution.
