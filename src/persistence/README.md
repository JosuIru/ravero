# Persistencia — Refactor Fase 2

Destino de extracciones del área de persistencia de proyecto según `REFACTOR_PLAN.md`.

## Archivos previstos

### `project-snapshot.js`
- `getProjectSnapshot()` — `app.js:22880` (~146L)
- `applyProjectSnapshot()` — `app.js:23182` (~249L)

### `preset-store.js`
- `getMixSnapshot()` — `app.js:21722` (~541L)
- `applyPreset()` — `app.js:22316` (~564L)
- `savePreset/loadPreset/saveScene/loadScene`

### `autosave-livesync.js`
- `setupProjectAutosave()` — `app.js:23062`
- `initLiveWindowSync()`, `scheduleLiveSyncSnapshot()`
- History stack (`app.js:23062-23860`)

## Checklist extracción

Seguir protocolo `REFACTOR_PLAN.md` § "Checklist anti-regresión obligatorio":
1. `git tag refactor-fase2-pre`
2. Extraer función a archivo destino manteniendo `window.*` alias
3. Borrar del app.js
4. Registrar `<script>` en `index.html` antes de `app.js`
5. `node smoke-test.js` debe pasar 9/9
6. Commit
