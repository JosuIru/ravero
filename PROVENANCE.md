# Procedencia de assets (samples, IRs, grabaciones y datasets)

Complemento de `THIRD_PARTY_NOTICES.md`: de dónde viene cada recurso empaquetado
y bajo qué licencia. El código de la aplicación es AGPL-3.0-or-later (ver `LICENSE` y `NOTICE.md`); los
assets conservan cada uno su propia licencia.

Estado: **auditoría de trazabilidad en curso.** Las fuentes de abajo están
verificadas (licencia citada en la fuente original); los bancos no listados en
la tabla proceden de estas mismas bibliotecas pero les falta el apunte
individual — completar antes de anunciar una build como íntegramente
comercial-compatible.

## Estado a 2026-11-16 (puesta al día)

Medido hoy con `npm run audit:procedencia` y leyendo el campo `license` de cada manifest que
`src/config/instruments-real.js` carga: **98 bancos, 97 con evidencia verificable (99 %) y 100 % con
rastro documental**. En cola queda uno sin riesgo: el manifest de la travesera recta (U Iowa MIS, como la
travesera de siempre). El stab propio queda apuntado en la tabla de abajo: lo genera
`scripts/build/generar-juno-stab.py` sin material de terceros.

Lo que SUENA hoy, por licencia (66 manifests distintos):

| Licencia | Manifests | Redistribuir el audio renderizado (mezclas, pistas sueltas, conjuntos de datos) |
|---|---|---|
| CC0 1.0 (VCSL, VSCO-2 CE, FreePats, Karoryfer, Freesound por sonido) | 36 | sin condiciones |
| U Iowa MIS — "may be downloaded and used for any projects, without restrictions" (releído en origen el 2026-11-16) | 19 | permitido; concesión informal, riesgo bajo |
| MIT — FluidR3 GM (celesta, clavinet, musicbox, sitar, panflute, bass-slap) | 6 | permitido con el aviso de licencia |
| CC BY 3.0 — Greg Sullivan E-Pianos (`epiano-wurli-gs` = banco `rhodes`, `epiano-cp80`, `epiano-pianet`) | 3 | permitido con atribución |
| Material propio sintetizado (`juno-stab`, `piano-fm` desde 2026-12-27; también `assets/maquinas/`) | 2 | sin condiciones |
| freewavesamples.com (`fm-piano`) — **YA NO SUENA (2026-12-27)**: el banco `fm-piano` usa `piano-fm`, propio; carpeta excluida del deploy | 0 | **mezcla sí, pista suelta NO**: "You may not place copies of samples available on this site on your own website for download" (releído en origen el 2026-11-16). Suena en ambient, chillout y palimpsesto |

**Nada de Philharmonia, del sf2 del oud/ney, del Rickenbacker ni de jRhodes suena ya**: ningún manifest vivo
apunta a esas carpetas (las menciones que quedan en los manifests son el campo `__sustituye`, historia) y
`npm run check:licenciadeploy` vigila 32 rutas bloqueadas en cada árbol de despliegue. Las carpetas siguen en
`assets/` como fuente local: cualquier fábrica de audio debe partir del árbol de despliegue o respetar esa lista.

Para publicar audio fuera de la app (conjunto de datos, packs): apagar o sustituir `fm-piano`, apagar la capa
de atmósfera (las grabaciones anteriores al 2026-11-04 constan como CC0 sin el ID de cada sonido) y acompañar
la atribución de Greg Sullivan y el aviso MIT de FluidR3. Los corpus de los modelos siguen pendientes (abajo).

Las secciones que siguen son el HISTORIAL de cómo se llegó aquí: sus cifras (81 bancos, 77/81) y sus
"quedan huérfanos" son de la fecha que llevan.

## Cobertura medida (2026-09-07, tras la segunda pasada)

No hace falta estimarla: `npm run audit:procedencia` la mide. De los **81 bancos
con manifest declarado** en `src/config/instruments-real.js`:

| Evidencia | Bancos | Qué significa |
|---|---|---|
| **DURA** | 5 | el texto de licencia viaja embebido con el material (`LICENSE.txt` en la carpeta del banco o de su fuente `raw/`) |
| **AUDITADA** | 65 | tiene apunte individual en este documento, revisado a mano |
| **MANIFEST** | 0 | el manifest declara `license` pero nadie ha contrastado la afirmación (cola de auditoría, hoy vacía) |
| **PISTA** | 0 | el comentario de `instruments-real.js` declara origen o cita una licencia, sin verificar |
| **NINGUNA** | 4 (djembe y drums-808 sin identificar; oud y ney con licencia INDETERMINADA — sin acentos graves aquí a propósito: una fila de tabla que nombre la clave cuenta como apunte) | no hay evidencia de ningún tipo en el repo |

**Cobertura verificable: 77/81 (95 %)** — venía de 70/81 (86 %) y 50/81 (62 %) esa misma jornada y de 20/81 (25 %) el 2026-09-04.

### Qué pasó el 2026-09-07: el censo medía de menos y el reconocedor era un colador

Dos fallos opuestos en la misma herramienta.

**1. Medía de menos.** El censo miraba tres sitios y se dejaba fuera el más obvio:
**el campo `license` del propio manifest**, que ya lo traían 41 de 87 manifests y
que viaja pegado a los samples. Por eso `piano-acoustic` ("U Iowa MIS, dominio
público"), `pipe-organ` ("CC0 1.0, VSCO-2 CE") y `folk-harp` ("CC0 1.0 — VCSL")
figuraban como bancos **sin ninguna evidencia** teniendo la procedencia escrita al
lado. Además sólo reconocía **nombres de biblioteca** de una lista fija, así que
`ukulele` ("thgrund CC0") y `oud` ("ArabTurk.sf2, dominio público") tampoco
contaban pese a declarar su licencia. 29 huérfanos aparentes eran 16.

**2. Medía de más.** `documentadoEnProvenance` aceptaba la clave del banco *como
palabra suelta* en cualquier fila. Al escribir la fila de `folk-harp` —"VCSL — Folk
Harp"— el banco `harp` (arpa de concierto, **otro instrumento**) pasó a contar como
documentado; `organ` (Hammond) hizo lo mismo con el "Keys/Organ" de `pipe-organ`, y
`violin`, `cello` y `tuba` llevaban colándose por menciones sueltas. Ahora sólo vale
la clave entre acentos graves. Es el mismo error que ya mordió el 2026-09-04 (buscar
en todo el texto en vez de en las filas), reaparecido un nivel más abajo.

**Auditados hoy (29 + 3):** las 12 filas de bibliotecas ya verificadas en origen
(VCSL, VSCO-2, U Iowa) más las 17 de tres fuentes que **no estaban en la tabla** y
se han verificado hoy en origen — Philharmonia, Karoryfer Black and Blue Basses y
thgrund/samples-ukulele —, más `violin`, `cello` y `tuba`, a los que se les ha
escrito el `license` que les faltaba en el manifest.

**Quedan 15 huérfanos reales:** `accordion`/`accordion-real`, `guitar-classical`,
`guitar-spanish`, `harp` (de concierto, distinto de `folk-harp`),
`glass`, `tubular-bells`, `kalimba`, `rhodes`, `drums-808`, `fm-piano`, `timpani` y
las percusiones de mano (`bongo`/`conga`/`djembe`). Ése es el trabajo que queda.

### Rastreo del historial (2026-09-07): `scripts/download-samples.sh` NO es evidencia

Se rastreó el origen de los 16 huérfanos por el historial de git. Resultado: **sólo
`organ` quedó resuelto** (FreePats *Rock Organ Emulation*, render de setBfree; los
ficheros `C2R.wav` son la nomenclatura del pack, y la verificación estaba hecha el
2026-08-23 en `SAMPLES-CC0-PENDIENTES.md`).

Los commits que los trajeron (`dd845fbc` "pre-refactor checkpoint", `742fe53b`,
`c076027e`) son de infraestructura y **no dicen procedencia de ninguno**.

**La trampa, anotada para que nadie vuelva a caer:** `scripts/download-samples.sh`
*parece* la respuesta — se titula "samples reales gratuitos (dominio público / CC0)" y
trae funciones `download_rhodes`, `download_latin_percussion`, `download_djembe`,
`download_timpani` con URLs de `freepats.zenvoid.org`. **No es evidencia de lo que hay
en disco.** Tres razones, todas comprobadas:

1. **Los nombres no coinciden.** El script baja `Conga-low.wav`, `Bongo-high.wav`,
   `Djembe-bass.wav`; en disco hay `LowConga_v3_01_01.flac`, `1_01.flac`,
   `djembe-low.flac`. Sólo `timpani` (`Timpani-C3.wav`) encaja con su patrón.
2. **Las URLs no existen.** FreePats no tiene `/Percussion/Congas` ni `/Percussion/Bongos`
   ni un Rhodes; su percusión de mano vive en *World and Rare Percussion* (que sí es
   CC0, pero con otra estructura).
3. **Los fallos se tragaban en silencio:** cada `curl` lleva `2>/dev/null || true`.

Es decir: un script que declara CC0 en su cabecera, cita una fuente real y muy
probablemente **nunca descargó nada**. Tomarlo por procedencia sería exactamente el
razonamiento que ya costó 482 MB no redistribuibles: *el documento lo dice, luego está
bien*. Lo que cuenta es que el fichero que suena coincida con el que la fuente publica.

También se descartó VCSL como origen de `conga`/`bongo`/`kalimba`/`tubular-bells`/
`timpani`: el repo los tiene, pero con otra nomenclatura (`Conga_HitFM_v1_rr1_Sum.wav`
frente a `LowConga_v3_01_01.flac`), y los bancos VCSL confirmados de este repo fueron
renombrados al hornear (`marimba_43.wav`), no conservan el nombre original.

**Quedaban 15 huérfanos sin resolver** (resuelto a medias en la segunda pasada, ver sección siguiente). Para ellos la vía barata está agotada: hay que
identificar el material (comparar el audio contra los packs candidatos) o sustituirlo
por fuente CC0 conocida. Lo que NO vale es darlos por libres porque el resto lo sea.

### Identificación por audio y nombre de fichero (2026-09-07, segunda pasada)

La vía "leer el comentario" estaba agotada para 15 bancos. Se usó otra: **el fichero que
suena contra el fichero que la fuente publica.** Tres herramientas, por orden de fuerza:

1. **Correlación de audio** con el original descargado de la fuente (`ffmpeg` → mono →
   correlación cruzada por FFT). Un 0,97 no se falsifica: `harp/A2_mf1.wav` ES
   `KSHarp_A2_mf1.wav` de VCSL; `rhodes/A_029__F1.ogg` ES `A_029__F1_1.flac` de jRhodes3d.
2. **Nombres idénticos al árbol del repo fuente** (API de GitHub, listado recursivo): un
   nombre suelto no prueba nada, once o veintisiete seguidos sí.
3. **Etiquetas embebidas** en el propio WAV (`ffprobe -show_entries format_tags`):
   `timpani` y `fm-piano` llevan grabado "freewavesamples.com" con modelo y año.

Resultado de la segunda pasada sobre los 15 sin evidencia: **7 identificados** (arpa, rhodes,
timpani, FM piano, dos guitarras Philharmonia por el `source` del manifest); el resto no casaba
con la nomenclatura de VCSL/VSCO/jRhodes — hasta que se bajaron los packs de FreePats (abajo).

**Tercera pasada, misma tarde:** el `scripts/download-samples.sh` mentía en las URLs pero
acertaba en la BIBLIOTECA. Bajando los packs actuales de FreePats y correlando fichero a
fichero salieron **seis más con correlación 1,0** (idénticos bit a bit salvo transcodificación):
`glass`, `tubular-bells`, `accordion`(+`-with-rel`), `bongo`, `conga`, `kalimba`. La etiqueta
"Modified by FL Studio 20" del acordeón era del reencode a 22 kHz, no del origen — el autor
del proyecto confirmó que no lo grabó él, y efectivamente es el Button Accordion HN de FreePats.
Los textos de licencia de cada pack están ahora copiados junto al banco (`LICENSE.txt` /
`README-FreePats.txt` / `SOURCE.txt`), que es evidencia DURA.

**Siguen sin identificar (2):** `djembe` (3 ficheros `djembe-low/mid/high.flac`, 48 kHz) y
`drums-808` (13 `.ogg` mono 48 kHz). No casan por nombre ni por audio con VCSL, VSCO-2,
FreePats ni jRhodes. **ACTIVADOS el 2026-09-07 por decisión del autor (sin A/B de oído previo; los bancos viejos
quedan en `assets/` y fuera del deploy por si hay que volver):**

- `drums-808-fp` — FreePats *Synthesizer Percussion* 2022-07-18, CC0 (`README-FreePats.txt` y
  `SOURCE.txt` en `ready-lite/drums-808-fp/`), 14 golpes con el mismo mapeo GM. El pack no
  trae congas ni cencerro: van toms y claves en esas notas.
- `djembe-fs` — Freesound pack 9826 "Djembe Hits" (carlmartin), CC0 comprobado sonido a
  sonido, 12 golpes en las cuatro zonas del banco actual, con round-robin
  (`SOURCE.txt` con los ids en `ready-lite/djembe-fs/`). Previews HQ, como saz y harmonium.

Cuando uno gane de oído: apuntar el `manifestUrl` del banco original al candidato y sacar
el banco viejo del deploy (`assets-excluidos-deploy.txt`).

**Oud y ney (INDETERMINADA): no hay sustituto CC0 con notas sueltas.** Se ha buscado en
VCSL, VSCO-2, FreePats, GitHub y Freesound (filtro CC0): el oud de hammondman son 3 notas
(g2/a2/c3), el pack Arabic Oud de tarane468 es un ROM de Yamaha Motif "encontrado en la
red" (peor procedencia que la actual), y kaval/bansuri/ney son frases, no notas. La única
pista con licencia limpia es **MFA Oud** (musical-artifacts.com/artifacts/3061, Mr
Fuzzywump, **CC BY 3.0**, atribución y uso comercial permitido): descargado con navegador y
abierto (sha256 8aeb503f…): es UNA sola muestra de 0,94 s en bucle con raíz en do4. Frente a
las 23 notas reales del oud actual no es "igual o mejor": descartado. Para el ney no hay candidato.
También buscado sin éxito en Zenodo, Wikimedia Commons, archive.org, HuggingFace, los repos de
sfzinstruments y Karoryfer, y laúdes (pariente tímbrico) en Freesound: solo frases y loops.

**Tres hallazgos que cambian la premisa "todo es CC0":**

- `rhodes` es **CC BY-NC**: la app gratuita puede servirlo con atribución; una build o
  servicio de pago, no. Es el primer banco con un bloqueo comercial REAL (el
  Rickenbacker ya no se sirve). Sustituto pendiente de oído.
  **Candidato montado (misma tarde):** `epiano-wurli-gs`, el Wurlitzer EP200 de Greg
  Sullivan, CC BY 3.0, 4 capas de velocidad. No existe un Rhodes con notas sueltas y licencia
  libre en ninguna fuente revisada (los de musical-artifacts son renders de Pianoteq o sin
  procedencia); el Wurlitzer es el pariente más cercano y ya está en la lista de modelos de
  piano eléctrico del motor. PENDIENTE DE OÍDO.
- `timpani` y `fm-piano` son royalty-free de freewavesamples.com: servirlos en la web
  app está expresamente permitido; listarlos "para descarga" no.
- `oud` y `ney` vienen de un sf2 que es una **compilación de obras huérfanas**: nadie
  puede probar que sean libres. Para el árabe/turco conviene buscar fuente con licencia.

**El censo no vale para esto** (y no debe): mide si hay evidencia escrita, no la busca.
Lo que se ha hecho es dejar la evidencia donde el censo la lee — campo `license` +
`source` en cada manifest identificado, y la fila de la tabla de abajo.

### CERRADO 2026-09-16: Philharmonia RETIRADO y sustituido por CC0 (18 bancos)

**15 bancos** vienen de Philharmonia Orchestra. Verificado en origen el 2026-09-07:

> "You are free to use these samples as you wish, including releasing them as part
> of a commercial work. The only restriction is that they must not be sold or made
> available 'as is' (i.e. as samples or as a sampler instrument)."

Son `sax`, `viola`, `cello`, `double-bass`, `tuba`, `french-horn`,
`french-horn-swell`, `trumpet-stab-phil` y la familia de articulaciones de cuerda
(`violin-lead-phil`, `violin-sord`, `violin-trill`, `violin-spic`, `violin-trem`,
`violin-pizz`, `cello-spic`).

La licencia es **más permisiva de lo que sugería la nota anterior**: el uso
comercial está expresamente permitido. Lo prohibido es venderlos o ponerlos a
disposición *"as is"* como samples o como instrumento de sampler. Dónde roza esto a
Ravero, en orden de riesgo:

1. **Licenciar el motor a un tercero** entregándole los bancos: es entregar un
   instrumento de sampler. Aquí hay que decidir a conciencia.
2. **La app publicada sirve los `.flac`/`.ogg` por URL** y son descargables. No se
   venden, y no van "as is" (`build-philharmonia-bank.py` los recorta, mapea y
   afina en cents), pero la frase dice *"sold **or made available**"*. Merece una
   lectura tranquila antes de una build comercial.
3. **Export de stems/WAV como producto vendible**: es obra derivada, que la
   licencia permite explícitamente ("releasing them as part of a commercial work").

**DECIDIDO EL 2026-09-16: se retira.** El punto 2 de esa lista era el que mandaba —
la app sirve los `.flac` crudos por URL, y "sold **or made available** as is" incluye
ponerlos a descargar aunque nadie los venda. Es el mismo razonamiento que retiró el
Rickenbacker el 2026-09-04, y no tenía sentido aplicarlo allí y no aquí.

Los 18 bancos se sustituyeron por material CC0 (ver
`docs/LICENCIAS-SUSTITUTOS-2026-09-16.md` y `scripts/build/sustituir-philharmonia.sh`):

| Banco | Sustituto CC0 | Nota |
|---|---|---|
| `violin-lead`, `violin-pizz`, `violin-trem`, `violin-spic` | VSCO-2 CE Solo Violin (Arco Vib / Pizz / Trem / spic) | menos notas muestreadas (cada ~3 semitonos, antes cromático) |
| `viola`, `cello`, `cello-spic` | VSCO-2 CE Viola y Cello Section | son SECCIÓN, no solista |
| `double-bass` | VSCO-2 CE Solo Contrabass SusVib | |
| `french-horn`, `tuba`, `trumpet-stab` | VSCO-2 CE F Horn sus / Tuba sus / Trumpet stac | |
| `sax` | Weresax (Karoryfer, CC0) — saxo alto | 2 capas p/f en vez de 3; rango 49-80, el REAL del alto |
| `sax-tenor` | FreePats Tenor Saxophone (CC0, de VCSL) | |
| `guitar-spanish`, `guitar-classical` | FreePats Spanish Classical Guitar (CC0) | ya estaba en el repo como `guitar-flamenca`: comparten archivos |
| `violin-sord`, `violin-trill`, `french-horn-swell` | DERIVADOS del arco y la trompa CC0 | no existen muestreados en ningún CC0 conocido; ver `scripts/build/derivar-articulaciones.py` |

Dos cosas que costaron una tarde y conviene no repetir:
 · **La octava de VSCO-2 no es la misma en todas sus carpetas.** El violín solista y el
   pizzicato nombran con C4=60; viola, cello, contrabajo, trompa, tuba, trémolo, spiccato
   y trompeta van una octava por debajo. Medido con `scripts/audit/sample-pitch.py`, no
   supuesto: sin corregirlo el banco entra una octava entera desafinado.
 · **El bucle se hornea ANTES de recortar la cola**, y probando varias longitudes. Con la
   toma recortada primero, la costura mediana de las cuerdas era 0,23 (un clic por vuelta);
   horneando con la toma entera y probando diez longitudes baja a 0,04-0,15. La diferencia
   es el vibrato: un bucle que no contiene un número entero de ciclos no empalma.

**Por qué esto se mide y no se rellena a mano:** una tabla escrita de memoria
invita a poner "CC0" junto a un banco porque su vecino lo es. Esa clase exacta de
razonamiento —"lo cita un manifest, luego está bien"— mantuvo 482 MB no
redistribuibles publicados durante meses (nota de riesgo 1). Y la lección gemela
del 2026-09-07: **un medidor que no mira toda la evidencia declara huérfano trabajo
ya hecho, y un reconocedor generoso da por auditado lo que nadie miró.** Los dos
errores inventan trabajo o lo ocultan; ninguno de los dos avisa.

## Bibliotecas fuente (licencia verificada en origen)

| Fuente | Licencia | URL | Cita de licencia |
|---|---|---|---|
| VCSL — Versilian Community Sample Library | CC0 1.0 | github.com/sgossner/VCSL | "CC0 Public Domain dedication" |
| VSCO-2 CE | CC0 1.0 | github.com/sgossner/VSCO-2-CE | "public domain, no rules, no royalties" |
| U Iowa MIS (Electronic Music Studios) | Dominio público (informal) | theremin.music.uiowa.edu/MIS.html | "may be downloaded and used for any projects, without restrictions" |
| Virtuosity Drums (Versilian + Karoryfer) | CC0 1.0 | github.com/sfzinstruments/virtuosity_drums | "any purpose, commercial or not, without attribution" |
| FreePats (bagpipe, percusión world) | CC0 1.0 | freepats.zenvoid.org | "Creative Commons CC0 1.0 public domain dedication" |
| Freesound (packs/sonidos CC0 concretos) | CC0 1.0 | freesound.org | por ítem — ver tabla de bancos |
| NASA (grabaciones espaciales) | Dominio público | nasa.gov (Media Usage Guidelines) | ver `assets/atmosphere/LICENSE-NASA.txt` |
| NOAA/NPS (cetáceos, archive.org) | Dominio público | archive.org | obra del gobierno de EE. UU. |
| Signature Sounds — Metal Scrapes SFX | CC0 1.0 | (pack redistribuido con licencia embebida) | ver `assets/multisamples/raw/industrial-dark/.../LICENSE_*.txt` |
| Project16 — Rickenbacker 4001 (Olivier Loiseau) | **CC BY-NC-SA 3.0 modificada (prohíbe redistribuir como sampling library)** | project16.altervista.org/rickenbacker | "You are not allowed to use this product in a sampling library or in a related product" |
| Philharmonia Orchestra | **Uso libre, comercial incluido; NO vendibles ni distribuibles "as is" como samples o instrumento de sampler** | philharmonia.co.uk/resources/sound-samples | "You are free to use these samples as you wish, including releasing them as part of a commercial work. The only restriction is that they must not be sold or made available 'as is' (i.e. as samples or as a sampler instrument)." (verificado en origen 2026-09-07) |
| Karoryfer — Black and Blue Basses v1.002 | CC0 1.0 | github.com/sfzinstruments/karoryfer.black-and-blue-basses | texto CC0 completo embebido en `assets/multisamples/raw/karoryfer-basses/license` |
| thgrund — samples-ukulele (Ortega Lizard) | CC0 1.0 | github.com/thgrund/samples-ukulele | licencia CC0-1.0 declarada en el repo (verificado en origen 2026-09-07) |

## Bancos con procedencia documentada

| Banco (`assets/multisamples/ready-lite/`) | Fuente | Licencia |
|---|---|---|
| `bass-electric-cc0` (Growlybass, **banco por defecto**) | Karoryfer Samples (grant CC0 en shop.karoryfer.com/pages/free-samples; release v1.002) | CC0 (LICENSE.txt embebido) |
| `bass-electric-real` (Rickenbacker, **sin uso y EXCLUIDO del deploy**) | Project16 Rickenbacker 4001 | **CC BY-NC-SA 3.0 modificada — prohibida su redistribución en una sampling library, comercial o no** |
| `latin-aux` (claves, cowbell, güiro) | Virtuosity Drums | CC0 (LICENSE.txt embebido) |
| timbales / maracas / cabasa / agogó | Virtuosity Drums | CC0 |
| kits de batería reales (`drumkit*`, `drums-acoustic`) | Virtuosity Drums / Swirly Drums (Karoryfer, escobillas) | CC0 |
| `flute` (es un Soprano Recorder) | VCSL | CC0 |
| `didgeridoo` | VCSL | CC0 |
| `metal-perc` (yunques/chapas) | VCSL | CC0 |
| `taller` (maquinaria y trabajo: prensas, astillero, yunque, martillo neumático, taladro, amoladora, hormigonera, locomotora, gas, cristales, mina, martinete, remachado, cuadrillas, fundición, derrumbes; 63 cortes, 11-04) | Freesound — 63 cortes de 58 grabaciones (lista de IDs y autores en el campo `license` de `assets/multisamples/taller-manifest.json`); licencia CC0 comprobada en la página de cada sonido, previews HQ recortados y nivelados | CC0 1.0 |
| `coro` (un grupo de unas treinta personas cantando vocales tenidas: aah, ooh, oh, eh, uh y a boca cerrada, y gritando golpes cortos; 36 notas y 6 golpes de 13 tomas, 12-07 y 12-11) | Freesound — sonidos 763824, 763830, 763890-763894 y 763909-763914 del pack 42098 «GameSoundCon2024 Walla XY-AKG214-96k» (ShangusBurger; grabación de Shane Vincent); previas HQ recortadas, afinadas, transportadas con formantes conservados y niveladas (`scripts/ingest/coro/`) | CC0 1.0, comprobado sonido a sonido |
| `raspado-de-cuerda` (púa arrastrada a lo largo de las cuerdas entorchadas de un bajo: 4 raspados × 4 tomas, 15-11) | Karoryfer Growlybass, carpeta `scrape` (`assets/multisamples/raw/growlybass/`); recortado el silencio, 16 bits mono, picos a −3 dBFS | CC0 1.0 |
| `ruidos-de-guitarra` (los dedos rozando las cuerdas, la púa que se posa y la mano que apaga: 21 tomas, 15-11) | Karoryfer Emily, carpeta `noises` (`assets/multisamples/raw/emilyguitar/`): fingering, pickrest y muted; normalizado, recortado el silencio, 16 bits mono | CC0 1.0 |
| `finger-cymbals` (sagat) | VCSL | CC0 |
| `bagpipe` (gaita) | FreePats | CC0 |
| `guitar-kar-steel` (acústica de cuerdas de acero, banco `guitar-acoustic-steel`) | Karoryfer Shinyguitar v1.002, vía micrófono (github.com/sfzinstruments/karoryfer.shinyguitar) | CC0 1.0 (LICENSE en el repo) |
| `guitar-flamenca` (guitarra flamenca/clásica española) | FreePats — Spanish Classical Guitar 2019-06-18 (freepats.zenvoid.org/Guitar) | CC0 1.0 (cc0.txt embebido) |
| trompeta / trombón / trompa / tuba / cuerdas solistas (violin, cello) / `upright-bass` | U Iowa MIS (capas de velocidad procesadas en ingesta) | Dominio público (informal) |
| secciones de cuerda (`strings-ensemble`) | VSCO-2 CE | CC0 |
| `saz` | Freesound — pack 40093 (fcerim) | CC0 |
| `harmonium` | Freesound — pack 29512 (cabled_mess) | CC0 |
| `qanun` | Freesound — sonido 211133 (barisbozkurt) | CC0 |
| texturas industriales (`industrial-texture`, metal scrapes) | Signature Sounds | CC0 (licencia embebida en raw/) |

<!-- Auditados el 2026-09-07: subidos de nivel MANIFEST a AUDITADA. La licencia la
     declaraba ya el manifest del banco; lo que se ha hecho aquí es contrastar esa
     afirmación contra la biblioteca fuente de la tabla de arriba (todas verificadas
     en origen) y dejar la fila escrita. -->
| `pipe-organ` (órgano de tubos) | VSCO-2 CE (Keys/Organ, grabado por Simon Dalzell / Ivy Audio) | CC0 1.0 — redistribución autorizada por Versilian Studios LLC |
| `folk-harp` (arpa celta) | VCSL — Folk Harp | CC0 1.0 |
| `panflute` (flauta de pan; también suena como sustituto del `ney`) | FluidR3 GM SoundFont (Frank Wen) — `LICENSE.txt` embebido en `ready-lite/panflute-gm/` | MIT. OJO: el manifest declaraba "CC0 — VCSL" hasta el 2026-09-16; era falso, VCSL no tiene flauta de pan |
| `vibraphone` | VCSL — Vibraphone | CC0 1.0 |
| `marimba` | VCSL — Marimba | CC0 1.0 |
| `dantranh` (đàn tranh) | VCSL — Dan Tranh | CC0 1.0 |
| `dizi` (flauta china, 25 notas G4-G6) | Freesound — pack 21613 «Flute Dizi C all notes» (Hypnotriod); previews HQ recortados y nivelados (`scripts/ingest/asia/`) | CC0 1.0 |
| `gayageum` (cítara coreana, 23 notas C2-D5) | Freesound — pack 1534 «kayageum1» (spt3125) | CC0 1.0 |
| `saron-pelog` (saron + demung de Java, pelog de 7 notas) | Freesound — packs 1797 «saron_pelog» y 14 «demung_pelog» (tedthetrumpet) | CC0 1.0 |
| `gangsa` (pemadé + kantilan de gong kebyar, Bali) | Freesound — pack 12954 «Bwana Kumala» (cpolcyn, gamelan de la Univ. of North Texas) | CC0 1.0 |
| `percusion-asia` (gongs de Bali y de China, ceng-ceng, kempli, dagu, temple blocks, taiko; 36 piezas) | Freesound — IDs y autores en el campo `license` de `assets/multisamples/percusion-asia-manifest.json` (cpolcyn, Logicogonist, sazanami12, dirtydowntowner) | CC0 1.0 |
| `framedrum` | VCSL — Frame Drum | CC0 1.0 |
| `pandeireta` (pandereta) | VCSL — Tambourine 1 | CC0 1.0 |
| `txalaparta` (cuatro tablas) | Síntesis propia (`scripts/build/generar-txalaparta.py`) con los modos medidos en «Txalaparta» de kushif, Freesound 201160 (CC0) | CC0 1.0 |
| `txalaparta-piedra`, `txalaparta-hierro`, `txalaparta-hielo` (cuatro tablas) | Síntesis propia (`scripts/build/generar-txalaparta.py`) | CC0 1.0 |
| `tapa-de-madera` (slap del cajón flamenco) | VCSL — Slit Drum / Log Drum | CC0 1.0 |
| `piano-acoustic` (3 capas pp/mf/ff) | U Iowa MIS, vía `scripts/build-piano-velocity-layers.py` | Dominio público (informal) |
| `trombone` | U Iowa MIS | Dominio público (informal) |
| `clarinet` | U Iowa MIS | Dominio público (informal) |
| `transverse-flute` | U Iowa MIS | Dominio público (informal) |
| `violin` (arco mf+ff, split por silencio) | U Iowa MIS | Dominio público (informal) |
| `organ` (Hammond/rock organ) | FreePats — *Rock Organ Emulation* (render de setBfree) | CC0 1.0 (verificado 2026-08-23; los ficheros `C2R.wav` son la nomenclatura del pack) |
| `bass-pick-kar`, `bass-ghost-kar`, `bass-stac-kar` | Karoryfer Black and Blue Basses v1.002 | CC0 1.0 (texto completo en `assets/multisamples/raw/karoryfer-basses/license`) |
| `ukulele` (Ortega Lizard) | thgrund/samples-ukulele | CC0 1.0 |
| `viola`, `cello`, `double-bass`, `french-horn`, `violin-pizz` | U Iowa MIS, vía `scripts/build/trocear-escala-iowa.py` sobre `assets/multisamples/raw/iowa` (carpetas `*-iowa-loop` / `violin-pizz-iowa`). Hasta el 2026-09-16 eran Philharmonia; pasaron por VSCO-2 CE y desde octubre son Iowa | Dominio público (informal) |
| `violin-sord`, `violin-trill`, `violin-spic`, `violin-trem`, `cello-spic`, `french-horn-swell` | DERIVADOS del arco y la trompa de U Iowa MIS (`scripts/build/derivar-articulaciones.py`); hasta el 2026-09-16 eran Philharmonia | Dominio público (informal), derivado |
| `sax` (saxo alto) | Weresax, Karoryfer (`assets/multisamples/raw/weresax/LICENSE`); hasta el 2026-09-16 era Philharmonia | CC0 1.0 |
| `tuba` | War Tuba, Karoryfer (`assets/multisamples/raw/war-tuba/LICENSE`); hasta el 2026-09-16 era Philharmonia | CC0 1.0 |
| `trumpet-stab-phil` (la clave conserva el nombre viejo; el manifest es `trumpet-stab-manifest.json`) y el manifest `violin-lead` | VSCO-2 CE — Brass/Trumpet/stac y Strings/Solo Violin/Arco Vib; hasta el 2026-09-16 eran Philharmonia | CC0 1.0 |

<!-- Identificados el 2026-09-07 (segunda pasada, ver sección "Identificación por audio y
     nombre de fichero"): los bancos de abajo no tenían NINGUNA evidencia en el repo y se
     identificaron contra la fuente, no por el comentario del código. -->
| `harp` (arpa de concierto) | VCSL — Concert Harp (`KSHarp_*`, prefijo quitado) | CC0 1.0 (22 nombres idénticos al repo; `A2_mf1` correlación de audio 0,974 con el original) |
| `psaltery` | VCSL — Bowed Psaltery (11/11 nombres idénticos al repo) | CC0 1.0 |
| `renaissance-organ` | VCSL — Renaissance Organ (27/27 nombres idénticos al repo) | CC0 1.0 |
| `xylophone` | VCSL — Xylophone (fuente cruda `data-raw/vcsl-xylophone`, 16/16 en el repo) | CC0 1.0 |
| `trumpet-stac` | VSCO-2 CE — Brass/Trumpet/stac (fuente cruda `raw/trumpet-vsco`, 10/10 en el repo) | CC0 1.0 |
| `trumpet` (sostenido, capas ff/mf) | U Iowa MIS (`raw/trumpet-uiowa`, `Trumpet.novib.ff.*.aiff`) | Dominio público (informal) |
| `sitar`, `clavinet`, `banjo`, `celesta`, `musicbox` (horneados `*-baked`) | FluidR3 GM SoundFont, Frank Wen (`LICENSE.txt` en cada carpeta `*-gm/` hermana; `bake-gm-loops.py`) | MIT |
| `darbuka` | Freesound — pack 38695 (hollandm, "Doumbek / darbuka / goblet drum"; la página declara CC0) | CC0 1.0 |
| `guitar-electric`, `guitar-electric-clean`, `guitar-electric-jazz` (bancos `guitar-kar-black/green/jazz`) | Karoryfer Shinyguitar (`raw/karoryfer-shinyguitar/Shinyguitar/LICENSE`) | CC0 1.0 |
| `guitar-classical`, `guitar-spanish` | FreePats — Spanish Classical Guitar 2019-06-18: las MISMAS muestras que `guitar-flamenca` (carpeta compartida). Hasta el 2026-09-16 eran Philharmonia | CC0 1.0 (cc0.txt embebido) |
| `fm-piano` (y la carpeta `ready-lite/timpani/`, **sin uso y excluida del deploy desde 2026-09-07**) | freewavesamples.com (Jason Champion) — etiquetas ID3 embebidas en los WAV ("Korg M3R KettleDrum", "Yamaha DX7 E. Piano 1", "Ensoniq ESQ-1 FM Piano") | **Royalty-free; hospedar en una web app SÍ, ofrecerlos "para descarga" NO; atribución agradecida** (verificado 2026-09-07 en /about-us-license) |
| carpeta `ready-lite/rhodes/` (jRhodes3d; **SIN USO y EXCLUIDA del deploy desde 2026-09-07**) | jRhodes3d, Jim Learman (correlación de audio 0,924) | **CC BY-NC 4.0 al redistribuir — NO COMERCIAL**; sustituido por el Wurlitzer de Greg Sullivan |
| `oud`, `ney` | **RETIRADOS el 2026-09-16** (salían de ArabTurk.sf2, obra huérfana de licencia INDETERMINADA). Desde entonces la clave `oud` toca el banco `saz` (Freesound pack 40093) y la clave `ney` toca `panflute` (FluidR3 GM). Las carpetas viejas siguen en `assets/` y fuera de todo despliegue | CC0 1.0 (saz) y MIT (panflauta) |
| `glass` (copas de agua) | FreePats — Glass 2019-12-27 (`cc0.txt` copiado al banco) | CC0 1.0 (20/20 ficheros idénticos, correlación 1,0) |
| `tubular-bells` | FreePats — Tubular Bells small 2024-11-30, hecho de VCSL (`LICENSE.txt` copiado) | CC0 1.0 (10/10 idénticos, correlación 1,0) |
| `accordion`, `accordion-real` (`accordion-with-rel`) | FreePats — Button Accordion HN 2024-03-29, Jeff Stauffer (`LICENSE.txt` copiado) | CC0 1.0 (17/17 idénticos, correlación 1,0; el "Modified by FL Studio" era el reencode) |
| `bongo` | FreePats — World Percussion 2020-09-05 (`LICENSE.txt` copiado) | CC0 1.0 (33/33 idénticos, correlación 1,0) |
| `conga` | FreePats — World Percussion 2020-09-05, hecha de VCSL (`LICENSE.txt` copiado) | CC0 1.0 (15/15 idénticos, correlación 1,0) |
| `kalimba` | FreePats — Kalimba 2019-07-23 (`README-FreePats.txt` copiado; la página declara CC0) | CC0 1.0 (8/8 originales idénticos, correlación 1,0) |
| `epiano-wurli-gs` (**es el banco `rhodes` desde 2026-09-07**) | Greg Sullivan E-Pianos — Wurlitzer EP200 (github.com/sfzinstruments/GregSullivan.E-Pianos; `LICENSE.txt` copiado) | **CC BY 3.0** — comercial permitido con atribución a Greg Sullivan |
| `timpani` (banco `timpani-vcsl`) | VCSL — Timpani 1 / Hit, 5 tambores × 3 capas × 2 rr (`LICENSE.txt` copiado); altura por tono principal 90-282 Hz | CC0 1.0 |
| `banjo` (banco `banjo-ganjo`) | sfzinstruments/ganjo — banjo real, 27 notas + round-robin, reafinado −41 c de media (`LICENSE.txt` copiado) | CC0 1.0 |
| `djembe` (banco `djembe-fs`) | Freesound pack 9826 "Djembe Hits" (carlmartin), 12 golpes, CC0 por sonido | CC0 1.0 |
| `drums-808` (banco `drums-808-fp`) | FreePats Synthesizer Percussion 2022-07-18, 14 golpes (`README-FreePats.txt` copiado) | CC0 1.0 |
| `epiano-cp80`, `epiano-pianet` (nuevos 2026-09-07) | Greg Sullivan E-Pianos — Yamaha CP80 (3 capas) y Hohner Pianet T (2 capas) (`LICENSE.txt` copiado) | **CC BY 3.0** — atribución a Greg Sullivan |
| `erhu` (nuevo 2026-09-07) | sfzinstruments/aliexpress-erhu — articulación sostenida, 20 notas × 2 rr (`LICENSE.txt` copiado) | CC0 1.0 |
| `hang` (nuevo 2026-09-07) | FreePats — Hang D minor 2022-03-30, 9 notas × rr (`LICENSE.txt` copiado) | CC0 1.0 |
| `ocarina` (nuevo 2026-09-07) | FreePats — Ocarina 2024-10-02, 12 notas (`LICENSE.txt` copiado) | CC0 1.0 |
| `jaw-harp` (nuevo 2026-09-07) | FreePats — Jaw Harp 2020-06-06, 48 golpes cromáticos (readme copiado; la página declara CC0) | CC0 1.0 |

## Grabaciones de ambiente (`assets/atmosphere/`)

- Sonidos espaciales `nasa-*`: NASA, dominio público (LICENSE-NASA.txt).
- Ballenas y cetáceos: NOAA/NPS vía archive.org, dominio público.
- Resto de one-shots (aves, lobos, truenos, cuencos, multitudes…): declarados
  CC0 de Freesound en la ingesta. **Pendiente**: registrar aquí el ID/URL de
  cada ítem para trazabilidad completa.
- Pájaros y naturaleza (2026-11-04, 39 frases: mirlo, alondra, zarapito, gaviotas, cuervos,
  águila, ratoneros, koel, pavo real, loros, ranas, arroyo, cencerros…): CC0 1.0 de Freesound,
  licencia comprobada sonido a sonido; ID, autor y título de cada archivo en
  `assets/atmosphere/LICENSE-FREESOUND-CC0.txt`.

## Datasets

- **Chordonomicon** (progresiones de acordes para el entrenamiento del
  enriquecedor armónico): las progresiones extraídas que se incluyen son datos
  factuales de baja protegibilidad; **pendiente** verificar los términos del
  dataset original antes de una build comercial formal.

### Corpus de los modelos del compositor (revisado el 2026-09-29)

Los modelos de `assets/models/` (acordes, melodía, bajo, batería y groove) salen de los corpus de
`assets/training/` (`npm run check:modelos` vigila que coincidan). Esos corpus se construyeron con
`scripts/ingest/`; licencias tal como las declara cada script:

| Fuente | Licencia declarada | Alimenta | Estado |
| --- | --- | --- | --- |
| Groove MIDI / E-GMD (Magenta) | CC BY 4.0 | batería, groove | atribución en THIRD_PARTY_NOTICES |
| GuitarSet | CC BY 4.0 | voces de guitarra | atribución en THIRD_PARTY_NOTICES |
| When in Rome | **CC BY-SA 4.0** (comprobado el 2026-12-26; antes ponía CC BY 4.0) | acordes | sin rastro de que se llegara a mezclar: `dark`, su género de destino, sigue con las 16 progresiones semilla |
| Chordonomicon | etiquetas que no coinciden: Apache-2.0 en GitHub, MIT y CC BY-NC 4.0 en la ficha según la fecha | acordes | **YA NO SE REPARTE (2026-12-26)**: el modelo de acordes y su corpus quedan fuera de la web y del dispositivo de Ableton. Lo único que el motor sacaba del modelo eran 171 progresiones fijas, ahora escritas en `src/config/chord-ngram-sampler.js` (misma música, comprobado). De las 171, contra el corpus anterior a Chordonomicon (`728930dcc^`): 130 están en fuentes de licencia clara (121 como pasaje seguido, 9 empezando por otro acorde de la rueda), 40 en ninguna fuente y una sola (psytrance, `I-biii_dim-iii-ii`) solo en lo añadido de Chordonomicon, cambiada por la semilla de psytrance escrita a mano `i-bII-bVII-i`: ya no se reparte ninguna progresión que exista solo allí. Dos de las armadas por el sorteo (metal y latin) llevaban un tramo de cuatro acordes solo de Chordonomicon y se cambiaron por progresiones del corpus limpio de su género. De las 40 sin fuente, todos sus pasos de tres acordes están en las fuentes de licencia clara. Modelo y corpus siguen en el repo privado como historial: no publicarlos con el repo |
| ChoCo (Billboard, Isophonics, Real Book, Robbie Williams, Rock Corpus, Wikifonia) | CC BY 4.0 (`LICENSE.md` de ChoCo, 2026-12-26); ninguna es de las tres particiones CC BY-NC-SA | acordes | cerrado: atribución en THIRD_PARTY_NOTICES. 32.528 de las 74.315 progresiones distintas del corpus |
| The Session | licencia propia del volcado (2026-12-26): libre también para uso comercial, prohíbe usarlo o procesarlo con modelos de lenguaje | melodía | cerrado para este uso: lo lee un script y alimenta una tabla de n-gramas, no un modelo de lenguaje. No pasar `data-raw/thesession/` a un asistente de IA |
| Nottingham, JSB Chorales, repertorio medieval | dominio público | melodía, bajo | ok |

**OJO al discurso comercial:** el motor NO genera audio con un modelo entrenado, pero SÍ usa
estadísticas (grados y ritmos) aprendidas de corpus que incluyen canciones con derechos. «Sin IA
entrenada con música ajena» no es exacto; lo exacto es «sin modelo generativo; estadísticas de
grados y ritmos de corpus abiertos, con su atribución». Falta además registrar la procedencia por
entrada en los corpus (hoy el `_meta` de `chord-corpus.json` ni menciona Chordonomicon ni ChoCo).

## Notas de riesgo

1. **`bass-electric-real` es el único asset no comercial detectado** en el
   barrido completo del árbol (2026-07-06). **RESUELTO por defecto**
   (2026-07-06): el banco activo es ahora Growlybass (Karoryfer, CC0); el
   Rickenbacker queda en el repo sin uso — excluirlo de cualquier build
   comercial que redistribuya assets (485 MB, además, de peso muerto).
   Gotcha de licencia Karoryfer: el grant CC0 vigente está en su tienda
   oficial; espejos antiguos de GitHub pueden llevar un LICENSE CC-BY 4.0
   previo.

   **CORRECCIÓN (2026-09-04): no es sólo un problema de builds COMERCIALES, y
   la exclusión no estaba ocurriendo.** El readme del propio banco dice
   textualmente *"You may use this sound in a commercial music production for
   free! You are not allowed to use this product in a sampling library or in a
   related product"*: lo que prohíbe es la REDISTRIBUCIÓN como librería de
   samples, comercial o no. Ravero sirve los `.wav` por HTTP, así que cualquier
   despliegue público —incluido uno gratuito— cae dentro de la prohibición.

   Medido el 2026-09-04 pesando `web-deploy/`: los 482 MB **seguían subiéndose
   en cada despliegue** (el 30 % del bundle web), porque la decisión vivía en la
   configuración del motor mientras `deploy-web.sh` copiaba el árbol de assets
   entero. Cero bytes de ese material llegaron nunca a servirse: ningún manifest
   vivo lo pide.

   **Ya aplicado**: `deploy-web.sh` excluye el banco y su manifest huérfano
   (`bass-electric-manifest.json`, el único que apunta ahí), y
   `scripts/validate/deploy-sin-material-bloqueado.js` —encadenado en
   `npm run check`— falla si vuelve a aparecer en el deploy. La copia en
   `assets/` se conserva como fuente local (está gitignorada). Bundle web tras
   la limpieza: 1,4 GB → 910 MB.
2. **U Iowa MIS** no usa un texto de licencia formal (CC0/PD-dedication); su
   declaración "sin restricciones" se acepta ampliamente para uso comercial,
   pero es una concesión informal. Riesgo bajo; documentado aquí.
3. Los descartes por licencia (packs que NO se usaron por ser CC-BY/NC/EULA)
   están registrados en las notas internas del proyecto; regla del proyecto:
   solo CC0/dominio público entra al repo.
- Karoryfer Black and Blue Basses (bass-finger-kar, bass-pick-kar, bass-ghost-kar, bass-stac-kar) | CC0-1.0 | github.com/sfzinstruments/karoryfer.black-and-blue-basses | 2026-08-23
