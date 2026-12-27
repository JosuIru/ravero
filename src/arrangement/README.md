# Arrangement Engine — Refactor Fase 3

Destino de extracciones del motor de arrangement según `REFACTOR_PLAN.md`.

## ⚠️ RIESGO ALTO — corazón del audio loop (~30 Hz)

## Archivos previstos

### `midi-resolver.js`
- `getArrangementInstrumentMidi()` — `app.js:16497` (~704L)

### `step-trigger.js`
- `triggerArrangementTrackStep()` — `app.js:17201` (~327L)
- `playClipStep()` — `app.js:17528` (~189L)

### `scheduler-core.js`
- `scheduleNote()` — `app.js:17717`
- `runSequencerStep()` — `app.js:17874`
- `scheduler()` — `app.js:17897`

### `track-filter.js`
- `shouldTrackPlay()` — `app.js:5170`
- `shouldTrackPlayWithArrangement()` — `app.js:5385`

### `section-transitions.js`
- `setSongSection()` — `app.js:24843` (~720L)

## Pre-flight obligatorio

Antes de tocar el audio loop:
```bash
# Baseline evento-log (rock, 30s)
# Comparar hash de notas pre/post extracción
```

## Checklist extracción

Ver `REFACTOR_PLAN.md` § Fase 3. Requiere:
1. `git tag refactor-fase3-pre`
2. Grabar evento-log baseline
3. Extraer función + smoke test + evento-log diff
4. Commit solo si diff = 0

Si algo cambia timing o pitches → `git reset --hard refactor-fase3-pre`.
