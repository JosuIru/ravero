# Bancos de Asia oriental y sudeste (2026-11-09)

Cómo salieron `dizi`, `gayageum`, `saron-pelog`, `gangsa` y `percusion-asia`. Freesound sin API: la búsqueda
filtrada por `license:"Creative Commons 0"` y las previas HQ (128k), como el taller de industrial. La licencia
se comprueba por sonido (la página de búsqueda y la del pack la dicen; `bajar-asia.py` solo baja CC0).

Ejecutar desde una carpeta de trabajo FUERA del repo (los scripts escriben ahí candidatas, packs y `asia-raw/`):

1. `recoger-asia.py [consultas…]` — candidatas por consulta (Freesound corta con 429 si vas deprisa: 5 s entre páginas).
2. `packs-asia.py sonido:<id> | pack:<usuario>/<id> | usuario:<nombre>` — el contenido completo de un pack.
3. `bajar-asia.py` — previas de los grupos elegidos + `asia-raw/indice.json` (procedencia).
4. `analizar-asia.py <repo> asia-raw [grupo…]` y `seguir-altura.py <archivos>` — duración, golpes, f0 por dos métodos,
   parcial sostenido (la nota de un metalófono) y estabilidad de altura.
5. `montar-bancos-asia.py <repo>` — corta, nivela y escribe WAV + manifests.

Lo que se aprendió midiendo:
- **Dizi**: el número del nombre (`_067_G5`) es la nota MIDI (67 = G4, 395,6 Hz); la letra del nombre va una octava arriba.
- **Gayageum**: el estimador del repo acusa las agudas (C5, D5, E4…) y es falso: el pico espectral está en la nota declarada.
- **Gamelan**: el f0 de los estimadores no sirve en metalófonos; la nota es el parcial que QUEDA cuando se apagan los altos
  (ventana 0,5-3 s tras el golpe). Saron y demung salen la misma escala a una octava, lo que confirma la medida.
  La tecla grave del pemadé (Pemadé 02/03) tiene la fundamental en 310 Hz (D#4), no donde dicen los parciales.
- **Gamelan sin corregir**: cada tecla va a su semitono más cercano y SIN `centsDeAfinacion`; la escala del género solo
  pide esas ranuras. Pelog (Java, relativo a D): 0 1 3 6 7 8 10. Selisir (Bali, relativo a D#): 0 1 5 6 11
  (el kantilan más agudo, C#7−20, ocupa la ranura del D7 para cerrar la octava).
- **Shakuhachi**: lo de PhonosUPF son técnicas extendidas (soplido, ruido), sin notas estables: no hay banco.
  **Taiko**: las tomas «taiko» de Anuj son ruido; los seis golpes salen a mano de una toma de conjunto (dirtydowntowner).
