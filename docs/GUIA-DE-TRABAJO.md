# Guía de trabajo: el porqué de las reglas

Texto completo de lo que `CLAUDE.md` resume (sacado de allí el 2026-12-22 para que no se cargue en cada sesión).

## Regla de oro: UNA sola definición global por símbolo

`app.js` (~15k líneas) es el **último** `<script>` de `index.html` → **PISA cualquier
definición de `src/`**. Si una función global se define en `app.js` *y* en `src/`, la
de `app.js` gana y editar la de `src/` **no tiene efecto** (no-op silencioso).

- **No redefinas en `app.js` algo que ya viva en `src/`.** La fuente de verdad es `src/`.
- Cada función/constante global se define en **un único archivo**.
- Antes de commitear: `npm run check` (guardián de colisiones + ESLint de errores).
- Deuda: quedan colisiones en baseline (el guardián impide añadir NUEVAS; historia en
  `AUDITORIA-MONOLITO-app-js.md`). OJO: el patrón monolito se reproduce en `src/` (ha llegado
  a crecer 176 líneas/día). Por encima de **2.000 líneas** `check:tamano --update` exige
  `--forzar`: engordar un monolito es un acto consciente y se cuenta en el commit. Antes de
  meter otro bloque en un archivo gordo: partirlo (skill `trocear-monolito`).

## Red de seguridad (córrela antes de commitear)

```sh
npm run check            # guardián de colisiones globales + ESLint (solo errores)
npm run lint             # ESLint completo (errores + warnings)
npm run lint:fix         # autocorrige lo trivial
npm run check:duplicates # solo el guardián cross-file app.js↔src/
npm run check:tamano     # tope de líneas/archivo: margen ≤200 y, pasadas 2.000, --update exige --forzar
npm run check:globalsnuevos # censo window.* congelado — global nuevo = acto consciente
npm run check:statehuerfano # campos state.X leídos y que NADIE escribe (state.audioContext no existe: es window.audioCtx)
npm run check:cuerposgemelos # misma función copiada en dos archivos (cuerpo idéntico) — deja una y que la otra la use
npm run check:cuerposextraidos # lo sacado del monolito sigue siendo IDÉNTICO al original (tres fallos de portado lo justifican)
npm run eval:golden      # golden files del compositor simbólico (red para refactors)
npm run check:paralelo   # la MISMA cadena de `check`, en paralelo: todos los rojos juntos y los pasos lentos (desde el 10-06 incluye check:huella, ~2 min: el selfcheck de la huella de house)
npm run que "<sintoma>"  # ¿qué vara responde a esto? (catálogo: docs/HERRAMIENTAS.md)
npm run palanca "<concepto>" # ¿dónde se decide esto? knob/tabla/función + aviso de dos dueños
npm run ver <nombre>     # UNA función con su comentario, no el archivo de 5.788 líneas
npm run censo            # canción entera × géneros × caras: mudas, caídas a por defecto, rol ajeno, ociosas
```

- **Antes de abrir un archivo de `src/`: `npm run ver <nombre>`.** Enseña UNA función —con su
  comentario, su `archivo:línea` y, si hace falta, quién la llama (`--usos`) o solo su firma
  (`--firma`)— en vez de las 5.788 líneas del monolito donde vive. Medido: 36 líneas frente a
  5.788, **160×**. Y si el nombre está definido en varios sitios lo avisa: aquí eso no es una
  curiosidad, es la regla de oro de más arriba (app.js gana y editar `src/` no hace nada).

- **Antes de ESCRIBIR una función, tabla o knob: `npm run palanca "<concepto>"`** ("suelo del bombo",
  "swing hiphop"). Responde "¿dónde se decide esto?" sin saber el nombre —knobs, tablas y funciones,
  con su porqué y `archivo:línea`— y avisa si una palanca la escriben varios archivos (dos dueños =
  "toco y no cambia nada"). Lo que no se encuentra se reescribe: así nacen las tablas gemelas y el
  literal que pisa a la tabla. Si ya existe, se ajusta esa; si no, se escribe UNA.

- **Dos sesiones a la vez = un `git worktree` por sesión** (`git worktree add ../mesa-<tema> -b sesion/<tema>`).
  En el mismo árbol, una sesión se ha llevado archivos de otra en su commit y otra borró un archivo ajeno.

- **Antes de buscar una vara: `npm run que "el bajo de funk suena vacío"`.** Hay ~300 varas de
  diagnóstico; el catálogo `docs/HERRAMIENTAS.md` es GENERADO (`npm run docs:herramientas`) desde la
  cabecera de cada una — no se edita a mano, se arregla la cabecera. Sin catálogo salieron cien varas
  nuevas en dos meses, 72 huérfanas. Si `que` no encuentra nada, ESA es la respuesta: la vara no
  existe. Sus **candidatas a poda** son decisiones pendientes (alias, lector o archivo).

- **Pregunta nueva sobre lo que el motor decide = LECTOR, no sonda nueva.** `scripts/lib/arnes-cancion.js`
  recorre la canción UNA vez (reloj virtual, cara fijada, página limpia, caché por huella del código) y
  los lectores de `scripts/eval/lectores/` la leen en 20-40 líneas. `--knobs='{"X":false}'` atribuye
  apagando una autoridad; `--control` siembra defectos y falla si no los caza.

- **Trocear otro monolito**: skill `trocear-monolito` (`scripts/refactor/trocear-familia.js` +
  huella de equivalencia; trampas de las guardas `typeof` sin paréntesis).

- **Plan antifrágil** (2026-09-01, `docs/historico/planes-cumplidos/PLAN-ANTIFRAGIL-2026-09-01.md`): los tres
  guardianes de arriba + tablas de config congeladas (`congelarTablaConfig`, piloto en
  mix-target-table). Código nuevo: agrupar globals en UN namespace por módulo
  (`window.MiModulo = {…}`), no N funciones sueltas. NO convertir archivos a módulos ES
  todavía: el bundler de deploy los perdería en silencio — el camino está en el doc.

- **Hook pre-commit** (ya configurado vía `core.hooksPath`): si clonas el repo, actívalo
  con `git config core.hooksPath scripts/hooks`. Bloquea colisiones nuevas y errores de
  ESLint **en los archivos que tocas** (lint incremental; no exige limpiar el legacy).
- ESLint solo marca como **error** los bugs de verdad (claves duplicadas, redeclaración,
  código inalcanzable, `typeof` inválido, **uso de una `const`/`let` antes de declararla en
  el mismo ámbito** — el TDZ que mató production-fx el 2026-09-01…). El ruido estilístico es `warn`.

## Editar audio / src

- Para validar de oído: `python3 scripts/dev-server.py` y abrir `localhost:8123/index.html`.
  Es multihilo y sirve con no-cache (el `python3 -m http.server` clásico era monohilo —
  arranque lento y cuelgues tras sesiones largas — y servía `src/*.js` rancio tras cada
  commit; con él hacía falta hard-reload Ctrl+Shift+R). El AudioContext real es
  `window.audioCtx` (no `window.audioContext`).

## Documentos de referencia

- `docs/TESTING.md` — red de seguridad + checklist OBLIGATORIO de cierre de género/
  modo/banco nuevo (los validadores/evals que hay que correr y las lecciones de
  bugs recurrentes: progresión inerte, género virtual, integración de banco).
  **Antes de medir nada en vivo, leer "Medir en vivo: ventana larga y control
  negativo"**: aquí una ventana corta no da "no sé", da "no hay efecto" — y sin un
  control negativo en la misma tanda un porcentaje no significa nada. Cinco hipótesis
  y dos arreglos se cayeron por saltarse esas dos reglas.
- `docs/ARQUITECTURA-MUSICAL.md` — quién decide qué (directores, autoridades de armonía/
  tempo/mezcla, compositores y generadores por familia, gobernadores, guardianes) y cómo se
  combinan en cada familia de género. Construido desde las fichas de `npm run audita` (09-09).
  Su resumen para el usuario: `docs/usuario/como-funciona-el-motor.md`.
- `docs/INVENTARIO-MOTOR.md` — GENERADO (`npm run docs:inventario`, regenéralo tras tocar tablas o
  generadores): todos los módulos con sus globals, todos los generadores con archivo:línea, todos los
  guardianes, y la ficha de cada género (caras, mapa, kit, plan de capas, quién escribió cada pista,
  qué módulos lo nombran). Antes de tocar un género, léela: ahí está quién interactúa con él.
- `docs/PLAN-SINTESIS-2026-09-09.md` — plan de las siete síntesis que faltan (pequeñas del sinte,
  formantes, FM, wavetable, cuerda por worklet, modal de parches, granular): orden, cómo entra
  cada una, vara, riesgo y checklist de cierre.
- `docs/ESTADO-2026-11-03.md` — **cómo está el proyecto y qué queda por hacer**. Salió de la
  segunda pasada de arqueología (11-03): red, ramas, worktrees, plan vivo, lo pendiente de oír y la
  deuda abierta, diciendo qué se verificó y qué viene de la memoria. Empieza por aquí antes de abrir
  cualquier auditoría antigua (la del 09-19 está en `docs/historico/planes-cumplidos/`).
- `docs/README.md` — índice de los documentos vivos, por temas.
- `AUDITORIA-MONOLITO-app-js.md` — el problema de los duplicados y el plan por lotes.
- `docs/historico/` — todo lo cumplido o superado (legado de feb-jun, handoffs, auditorías
  cerradas, planes ejecutados). Su README avisa de las tres trampas de leer una auditoría
  vieja: las cifras caducan, las secciones de falsos positivos valen más que los hallazgos,
  y un `✅ ARREGLADO` de agosto puede haberse revertido.
