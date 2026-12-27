#!/usr/bin/env node
/**
 * AUDIT COMPOSITION — verifica que cada track melodico/drum tenga contenido
 * suficiente durante los primeros N bars de reproduccion.
 *
 * Corre la app en headless Chrome, arranca AutoDJ en el genero objetivo,
 * avanza el step counter bar a bar llamando runAutoComposerBar(), y cada
 * bar inspecciona todos los steps de cada track via hasMidiNoteAtArrangementStep.
 *
 * Reporta:
 *  - hits por track (cuantas notas activas durante la ventana)
 *  - density (% steps con nota)
 *  - tracks mudos (0 hits)
 *  - tracks anemicos (< densityMin)
 *
 * Uso:  node audit-composition.js [genre]    (default rock)
 */

const puppeteer = require('puppeteer-core');

const URL = 'http://localhost:8765/index.html';
const BARS_TO_AUDIT = 32;
const GENRE = process.argv[2] || 'rock';

// Densidad minima por track (fraccion 0..1). Bajo esto = "poco".
const MIN_DENSITY_BY_TRACK = {
  kick: 0.15,
  snare: 0.08,
  hihat: 0.20,
  clap: 0.05,
  bass: 0.12,
  guitar_rhythm: 0.20,
  guitar_lead: 0.08,
  synth_pad: 0.04,
  keys: 0.04,
  lead: 0.04,
  pad: 0.04,
};

// Tracks que DEBEN tener actividad en cada genero (si faltan, se reporta FAIL).
const REQUIRED_TRACKS_BY_GENRE = {
  rock:    ['kick', 'snare', 'hihat', 'bass', 'guitar_rhythm'],
  metal:   ['kick', 'snare', 'hihat', 'bass', 'guitar_rhythm'],
  punk:    ['kick', 'snare', 'hihat', 'bass', 'guitar_rhythm'],
  reggae:  ['kick', 'snare', 'hihat', 'bass', 'guitar_rhythm'],
  ska:     ['kick', 'snare', 'hihat', 'bass', 'guitar_rhythm'],
  pop:     ['kick', 'snare', 'hihat', 'bass'],
  house:   ['kick', 'hihat', 'bass'],
  techno:  ['kick', 'hihat', 'bass'],
  trance:  ['kick', 'hihat', 'bass'],
  blues:   ['kick', 'snare', 'bass', 'guitar_rhythm'],
};

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--autoplay-policy=no-user-gesture-required',
      '--mute-audio',
    ],
    defaultViewport: { width: 1400, height: 900 },
  });

  const pageErrors = [];

  try {
    const page = await browser.newPage();
    page.on('pageerror', (err) => pageErrors.push(String(err && err.message || err)));

    console.log(`[audit] genre=${GENRE}, bars=${BARS_TO_AUDIT}`);
    console.log(`[audit] navegando a ${URL}`);
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });

    await page.waitForFunction(() => {
      return window.AutoDjAPI
        && window.state
        && typeof window.hasMidiNoteAtArrangementStep === 'function'
        && typeof window.runAutoComposerBar === 'function';
    }, { timeout: 20000 });

    // Activar AutoDJ con genero forzado y play
    await page.evaluate((genre) => {
      window.pickNextAutoComposerGenre = () => genre;
      window.state.autoComposerGenre = genre;
      window.state.autoComposerEnabled = true;
      window.state.autoComposerGenreManualLock = true;
      window.state.autoComposerPendingGenre = null;
      const playBtn = document.getElementById('playBtn')
                    || document.getElementById('play')
                    || document.querySelector('[data-action="play"]');
      if (playBtn) playBtn.click();
      try { if (window.audioCtx && window.audioCtx.state !== 'running') window.audioCtx.resume(); } catch {}
    }, GENRE);

    // Esperar a que seed clips esten creados
    await new Promise((r) => setTimeout(r, 1500));

    // Fase 1: simular N bars y capturar progresion + volumenes de tracks
    const harmonyTimeline = await page.evaluate((barsToAudit, genre) => {
      const STEPS = window.STEPS || 16;
      const timeline = [];
      const TRACKED_TRACKS = ['guitar_lead', 'guitar_rhythm', 'bass', 'pad', 'synth_pad', 'keys'];
      for (let bar = 0; bar < barsToAudit; bar += 1) {
        window.state.autoComposerGenre = genre;
        window.state.autoComposerPendingGenre = null;
        window.state.playing = true;
        window.state.playbackStepCounter = bar * STEPS;
        try { window.runAutoComposerBar?.(); } catch (_e) { /* tolerar */ }
        const volumes = {};
        TRACKED_TRACKS.forEach((t) => {
          volumes[t] = Number(window.state?.channels?.[t]?.volume);
        });
        timeline.push({
          bar,
          section: window.state.autoComposerBandSection || null,
          chordRoot: window.state.autoComposerBandChordRoot ?? null,
          phraseRoot: window.state.autoComposerPhraseRoot ?? null,
          keyShift: window.state.autoComposerKeyShift ?? null,
          energy: window.state.autoComposerEnergy ?? null,
          volumes,
        });
      }
      return timeline;
    }, BARS_TO_AUDIT, GENRE);

    // Imprimir orquestacion por seccion (muestreo cada 4 bars)
    console.log('[DEBUG orquestacion por seccion]:');
    const sectionChanges = [];
    let prevSection = null;
    harmonyTimeline.forEach((h) => {
      if (h.section !== prevSection) { sectionChanges.push(h); prevSection = h.section; }
    });
    sectionChanges.forEach((h) => {
      const vols = Object.entries(h.volumes)
        .map(([t, v]) => `${t}=${Number.isFinite(v) ? v.toFixed(2) : 'N/A'}`)
        .join(', ');
      console.log(`  bar ${h.bar} ${h.section} (energy ${h.energy?.toFixed?.(2) ?? '?'}): ${vols}`);
    });

    // Derivar progresion: usar phraseRoot como tonica (centro tonal estable)
    const tonic = harmonyTimeline.find((h) => h.phraseRoot != null)?.phraseRoot
      || harmonyTimeline.find((h) => h.chordRoot != null)?.chordRoot;
    const progressionLine = harmonyTimeline.map((h) => {
      if (h.chordRoot == null || tonic == null) return '?';
      const semitonesFromTonic = ((h.chordRoot - tonic) % 12 + 12) % 12;
      const romanByST = { 0: 'I', 2: 'II', 3: 'bIII', 4: 'III', 5: 'IV', 6: 'bV', 7: 'V', 8: 'bVI', 9: 'vi', 10: 'bVII', 11: 'VII' };
      return romanByST[semitonesFromTonic] || `?${semitonesFromTonic}`;
    });
    console.log('[DEBUG progresion armonica por bar]:');
    console.log('  tonic=', tonic, 'raw chordRoots (bars 0-15):');
    console.log('  ', harmonyTimeline.slice(0, 16).map((h) => `${h.section?.[0] || '.'}:r${h.chordRoot}(p${h.phraseRoot},k${h.keyShift})`).join(' | '));
    console.log('  ' + progressionLine.slice(0, 16).join(' - '));
    console.log('  (bars 16-31):', progressionLine.slice(16, 32).join(' - '));

    // Fase 2: con todos los clips ya creados, inspeccionar hits track por track
    const report = await page.evaluate((barsToAudit) => {
      const STEPS = window.STEPS || 16;
      const baseDrums = ['kick', 'snare', 'hihat', 'clap', 'bass'];
      const arrangementTracks = (window.arrangementState?.tracks || [])
        .map((t) => String(t?.id || '').trim())
        .filter(Boolean);
      const clipTracks = Array.from(new Set(
        (window.arrangementState?.clips || [])
          .map((c) => String(c?.trackId || '').trim())
          .filter(Boolean),
      ));
      const trackIds = Array.from(new Set([...baseDrums, ...arrangementTracks, ...clipTracks]));

      const arrangementHits = {};
      const patternHits = {};
      trackIds.forEach((id) => { arrangementHits[id] = 0; patternHits[id] = 0; });

      for (let bar = 0; bar < barsToAudit; bar += 1) {
        for (let step = 0; step < STEPS; step += 1) {
          const absStep = bar * STEPS + step;
          trackIds.forEach((trackId) => {
            try {
              if (window.hasMidiNoteAtArrangementStep?.(trackId, absStep)) {
                arrangementHits[trackId] += 1;
              }
            } catch (_e) { /* tolerar */ }
          });
        }
      }

      // Pattern sequencer (legacy): estado final de state.patterns[trackId] × bars
      trackIds.forEach((trackId) => {
        const pattern = window.state?.patterns?.[trackId];
        if (Array.isArray(pattern)) {
          const activeInBar = pattern.filter((v) => v > 0).length;
          patternHits[trackId] = activeInBar * barsToAudit;
        }
      });

      const totalSteps = barsToAudit * STEPS;
      const hits = {};
      const density = {};
      trackIds.forEach((id) => {
        hits[id] = Math.max(arrangementHits[id], patternHits[id]);
        density[id] = hits[id] / totalSteps;
      });

      return {
        totalBars: barsToAudit,
        totalSteps,
        tracks: trackIds,
        hits,
        arrangementHits,
        patternHits,
        density,
        clipCount: (window.arrangementState?.clips || []).length,
        managedClipCount: (window.arrangementState?.clips || [])
          .filter((c) => c && c.__autoDjManaged).length,
      };
    }, BARS_TO_AUDIT);
    report.genre = GENRE;

    // Debug: agrupar clips por trackId + inspeccionar midi del guitar_rhythm
    const clipsByTrack = await page.evaluate(() => {
      const grouped = {};
      (window.arrangementState?.clips || []).forEach((c) => {
        if (!c) return;
        const k = String(c.trackId || '?');
        grouped[k] = (grouped[k] || 0) + 1;
      });
      return grouped;
    });

    const hasRhythmCheck = await page.evaluate(() => {
      const rhythmClips = (window.arrangementState?.clips || [])
        .filter((c) => c && String(c.trackId) === 'guitar_rhythm');
      const rhythmClip = rhythmClips[0];
      if (!rhythmClip) return { found: false };
      const midiClip = window.getMidiClip?.(rhythmClip.midiClipId);
      if (midiClip) delete midiClip._cachedPlaybackMeta;
      const arrEnabled = window.arrangementState?.enabled;
      const STEPS = window.STEPS || 16;
      const samples = [0, 15, 16, 17, 32, 48, 100, 200].map((absStep) => {
        const currentBar = Math.floor(absStep / STEPS);
        const clip = window.getActiveArrangementClipForTrack?.('guitar_rhythm', absStep);
        // Reproducir la logica del find: cuantos clips matchean currentBar in range
        const matchingFind = (window.arrangementState?.clips || []).filter((c) =>
          c && c.trackId === 'guitar_rhythm' && !c.muted
          && currentBar >= (c.startBar || 0)
          && currentBar < ((c.startBar || 0) + (c.durationBars || 1))
        );
        return {
          step: absStep,
          bar: currentBar,
          clipFound: !!clip,
          clipId: clip?.id,
          matchCount: matchingFind.length,
          arrEnabled,
        };
      });
      return {
        rhythmClipCount: rhythmClips.length,
        rhythmClipStart: rhythmClip.startBar,
        rhythmClipDur: rhythmClip.durationBars,
        rhythmClipMuted: rhythmClip.muted,
        arrEnabled,
        samples,
      };
    });
    console.log('[DEBUG has-midi samples]:', JSON.stringify(hasRhythmCheck, null, 2));

    // Inspeccion de progresion armonica: extrae los chord degrees por bar del phrasePlan
    const harmonyDebug = await page.evaluate(() => {
      const plan = window.getAutoComposerPhrasePlan?.('lead');
      if (!plan || !Array.isArray(plan.progression)) return { found: false };
      return {
        found: true,
        root: plan.root,
        scale: plan.scale,
        progression: plan.progression.slice(0, 8).map((p) => ({
          bar: p.bar,
          degree: p.degree,
          quality: p.quality,
        })),
      };
    });
    console.log('[DEBUG harmony]:', JSON.stringify(harmonyDebug, null, 2));

    const rhythmDebug = await page.evaluate(() => {
      const rhythmClip = (window.arrangementState?.clips || [])
        .find((c) => c && String(c.trackId) === 'guitar_rhythm');
      if (!rhythmClip) return { found: false };
      const midiClipId = String(rhythmClip.midiClipId || '');
      const midiClip = typeof window.getMidiClip === 'function' ? window.getMidiClip(midiClipId) : null;
      const notes = midiClip?.notes || [];
      // Analisis de voice leading: saltos entre pitches consecutivos
      // (solo notas root, identificadas por ser la mas baja de cada step)
      const byStep = new Map();
      notes.forEach((n) => {
        if (!n || !Number.isFinite(n.pitch)) return;
        const s = Math.round(Number(n.startStep) || 0);
        if (!byStep.has(s) || n.pitch < byStep.get(s)) byStep.set(s, n.pitch);
      });
      const roots = [...byStep.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
      const jumps = [];
      for (let i = 1; i < roots.length; i += 1) {
        jumps.push(Math.abs(roots[i] - roots[i - 1]));
      }
      const avgJump = jumps.length ? jumps.reduce((a, b) => a + b, 0) / jumps.length : 0;
      const maxJump = jumps.length ? Math.max(...jumps) : 0;
      return {
        found: true,
        midiNotesCount: notes.length,
        rootsSample: roots.slice(0, 12),
        avgJump: avgJump.toFixed(2),
        maxJump,
        jumpsOverSixth: jumps.filter((j) => j > 7).length,
      };
    });
    console.log('\n[DEBUG guitar_rhythm midiClip]:', JSON.stringify(rhythmDebug, null, 2));

    const leadDebug = await page.evaluate(() => {
      // Buscar en guitar_lead (rock/metal/blues), lead (pop/ambient), melody.
      const LEAD_TRACK_IDS = ['guitar_lead', 'lead', 'melody'];
      const leadClips = (window.arrangementState?.clips || [])
        .filter((c) => c && LEAD_TRACK_IDS.includes(String(c.trackId)))
        .sort((a, b) => (a.startBar || 0) - (b.startBar || 0));
      const allPitches = [];
      leadClips.forEach((c) => {
        const midiClip = window.getMidiClip?.(c.midiClipId);
        if (!midiClip || !Array.isArray(midiClip.notes)) return;
        midiClip.notes.slice().sort((a, b) => (a.startStep || 0) - (b.startStep || 0))
          .forEach((n) => {
            if (n && Number.isFinite(n.pitch)) allPitches.push(n.pitch);
          });
      });
      // Pitch classes histograma + match contra escalas conocidas
      const tonic = Number(window.state?.autoComposerPhraseRoot) || 48;
      const classCounts = new Array(12).fill(0);
      allPitches.forEach((p) => {
        const pc = ((p - tonic) % 12 + 12) % 12;
        classCounts[pc] += 1;
      });
      const SCALES = {
        major: [0, 2, 4, 5, 7, 9, 11],
        minor: [0, 2, 3, 5, 7, 8, 10],
        minorPentatonic: [0, 3, 5, 7, 10],
        blues: [0, 3, 5, 6, 7, 10],
        phrygian: [0, 1, 3, 5, 7, 8, 10],
        dorian: [0, 2, 3, 5, 7, 9, 10],
        mixolydian: [0, 2, 4, 5, 7, 9, 10],
        harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
      };
      const total = classCounts.reduce((a, b) => a + b, 0) || 1;
      const scaleMatch = {};
      for (const [name, pattern] of Object.entries(SCALES)) {
        const set = new Set(pattern);
        const inScale = classCounts.reduce((acc, count, pc) => acc + (set.has(pc) ? count : 0), 0);
        scaleMatch[name] = (inScale / total).toFixed(3);
      }
      const bestScale = Object.entries(scaleMatch).sort((a, b) => Number(b[1]) - Number(a[1]))[0];
      // Analisis de contorno
      const jumps = [];
      for (let i = 1; i < allPitches.length; i += 1) {
        jumps.push(allPitches[i] - allPitches[i - 1]);
      }
      const absJumps = jumps.map(Math.abs);
      const avgAbsJump = absJumps.length ? absJumps.reduce((a, b) => a + b, 0) / absJumps.length : 0;
      const maxAbsJump = absJumps.length ? Math.max(...absJumps) : 0;
      const bigJumps = absJumps.filter((j) => j > 12).length;
      const stepwise = absJumps.filter((j) => j > 0 && j <= 2).length;
      const leaps = absJumps.filter((j) => j >= 3 && j <= 7).length;
      const ups = jumps.filter((j) => j > 0).length;
      const downs = jumps.filter((j) => j < 0).length;
      const pitchRange = allPitches.length
        ? Math.max(...allPitches) - Math.min(...allPitches)
        : 0;
      // Pitch classes usadas (ordenadas por frecuencia)
      const usedClasses = classCounts
        .map((count, pc) => ({ pc, count }))
        .filter((x) => x.count > 0)
        .sort((a, b) => b.count - a.count);
      return {
        totalNotes: allPitches.length,
        pitchRange,
        avgAbsJump: avgAbsJump.toFixed(2),
        maxAbsJump,
        stepwiseCount: stepwise,
        leapCount: leaps,
        bigJumpCount: bigJumps,
        upMovements: ups,
        downMovements: downs,
        stepwiseRatio: absJumps.length ? (stepwise / absJumps.length).toFixed(2) : '0',
        tonic,
        usedPitchClasses: usedClasses.map((x) => `${x.pc}:${x.count}`).join(', '),
        bestScale: bestScale?.[0],
        bestScaleMatch: bestScale?.[1],
      };
    });
    console.log('\n[DEBUG guitar_lead contorno]:', JSON.stringify(leadDebug, null, 2));

    const bandSourcesDebug = await page.evaluate(() => {
      return {
        hasBassRiff: Array.isArray(window.state?.autoComposerBandBassRiff),
        bassRiffLen: window.state?.autoComposerBandBassRiff?.length || 0,
        hasLeadMelody: Array.isArray(window.state?.autoComposerBandLeadMelody),
        leadMelodyLen: window.state?.autoComposerBandLeadMelody?.length || 0,
        hasGuitarRiff: Array.isArray(window.state?.autoComposerBandGuitarRiff),
        guitarRiffLen: window.state?.autoComposerBandGuitarRiff?.length || 0,
        bandSection: window.state?.autoComposerBandSection,
        genre: window.state?.autoComposerGenre,
      };
    });
    console.log('[DEBUG bandSources]:', JSON.stringify(bandSourcesDebug));

    console.log('\n=== AUDIT REPORT ===');
    console.log(`Genre:        ${report.genre}`);
    console.log(`Bars:         ${report.totalBars} (${report.totalSteps} steps)`);
    console.log(`Total clips:  ${report.clipCount}`);
    console.log(`Managed clips:${report.managedClipCount}`);
    console.log(`Clips by track:`);
    Object.entries(clipsByTrack).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
    console.log('\nTrack        | TOTAL | ARR  | PAT  | Density | Status');
    console.log('-------------|-------|------|------|---------|-------');
    const required = REQUIRED_TRACKS_BY_GENRE[GENRE] || [];
    const failures = [];
    const warnings = [];
    report.tracks.forEach((trackId) => {
      const hits = report.hits[trackId];
      const arrHits = report.arrangementHits[trackId];
      const patHits = report.patternHits[trackId];
      const density = report.density[trackId];
      const minDensity = MIN_DENSITY_BY_TRACK[trackId] ?? 0;
      const isRequired = required.includes(trackId);
      let status = 'OK';
      if (isRequired && hits === 0) { status = 'FAIL (muted)'; failures.push(`${trackId}: 0 hits (requerido)`); }
      else if (isRequired && density < minDensity) { status = 'WARN (sparse)'; warnings.push(`${trackId}: density ${density.toFixed(3)} < min ${minDensity}`); }
      else if (hits === 0) { status = '. (silent)'; }
      console.log(
        `${trackId.padEnd(13)}| ${String(hits).padStart(5)} | ${String(arrHits).padStart(4)} | ${String(patHits).padStart(4)} | ${density.toFixed(3).padStart(7)} | ${status}`
      );
    });

    console.log('\nPage errors:', pageErrors.length);
    pageErrors.slice(0, 5).forEach((e, i) => console.log(`  ${i + 1}. ${e}`));

    const ok = failures.length === 0;
    console.log('\n=== SUMMARY ===');
    console.log(`Failures: ${failures.length}`);
    failures.forEach((f) => console.log(`  ✗ ${f}`));
    console.log(`Warnings: ${warnings.length}`);
    warnings.forEach((w) => console.log(`  ! ${w}`));
    console.log(`\nOVERALL: ${ok ? 'PASS' : 'FAIL'}`);

    await browser.close();
    process.exit(ok ? 0 : 1);
  } catch (err) {
    console.error('[audit] fatal:', err);
    await browser.close();
    process.exit(2);
  }
})();
