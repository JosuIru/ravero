# Auto-Composer — Refactor Fase 1 (EN CURSO)

## Estado actual

| Archivo | Funciones migradas | Líneas |
|---|---|---|
| `genre-blend.js` | `applyAutoComposerVariation`, `applyAutoComposerEvolution`, `applyBlendedGenreSettings` | ~120 |
| `index.js` | Registro del módulo | - |

Total migrado: ~120 líneas. **Restan ~7.400 líneas del plan Fase 1.**

## Funciones pendientes (ver `app.js`)

### `runner.js` (por crear)
- `runAutoComposerBar()` — `app.js:35256+` (~1042L — FUNCIÓN MÁS GRANDE)

### `genre-apply.js`
- `applyAutoComposerGenreImmediate()` — `app.js:25972` (~386L)
- `applyAutoComposerInstrumentLayer()` — `app.js:~28400` (~423L)
- `applyAutoComposerGenreVoicing()` — `app.js:24475` (~150L)
- `applyAutoComposerMixEnhancements()` — `app.js:26721`
- `applyAutoComposerInstrumentEffects()` — `app.js:26839`
- `applyAutoComposerMultiband()` — `app.js:26934`

### `mood-apply.js`
- `applyAutoComposerMoodImmediate()` — `app.js:30192` (~317L)

### `song-plan.js`
- `buildAutoComposer*` — `app.js:10680, 28516, 28707, 28876, 29318, 30640`
- `refreshAutoComposer*` — múltiples

### `controls.js`
- `setAutoComposerEnabled()` — `app.js:34573`
- `toggleAutoDjFromHeader()` — `app.js:34721`
- `syncGenreInstrumentsToMelodicTracks()` — `app.js:26358`
- `pickNextAutoComposerGenre()` — `app.js:~`

## Patrón de extracción (demostrado)

```js
// src/autocomposer/<modulo>.js
(function() {
  'use strict';

  function miFuncion(/*...*/) { /* código movido */ }

  // Alias para compatibilidad (mantener 1 sprint mínimo)
  window.miFuncion = miFuncion;
})();
```

Luego borrar la definición original de `app.js` y registrar el script en
`index.html` **antes** de `app.js`.

## Verificación

Tras cada extracción:
```bash
node --check src/autocomposer/<archivo>.js
python3 -m http.server 8765 &
node smoke-test.js  # debe ser 9/9 PASS
```
