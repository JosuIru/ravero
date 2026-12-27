/**
 * Instruments Real & Virtual - Consolidated module
 * Contains: INSTRUMENT_REAL_SAMPLER_BANKS, GARAGEBAND_VIRTUAL_INSTRUMENTS
 */
(function() {
  'use strict';

  // ========== INSTRUMENT_REAL_SAMPLER_BANKS ==========
  // gain: multiplicador de volumen (1.0 = normal, <1 = más bajo, >1 = más alto)
  // Los instrumentos melódicos deben estar más bajos que la percusión para una mezcla equilibrada
  const INSTRUMENT_REAL_SAMPLER_BANKS = {
    // MEDIEVAL (2026-07-27, VCSL CC0-1.0, 44.1 kHz/24 bits). Los dos sustituyen proxies
    // que no son del periodo: el salterio al qanun (árabe) y el órgano renacentista al
    // harmonium (s. XIX, indio). rootMidi ya lleva la corrección de octava +12 medida con
    // scripts/audit/sample-pitch.py — el nombre del fichero de VCSL no coincide con su f0.
    psaltery: {
      label: "Salterio (VCSL)",
      manifestUrl: "assets/multisamples/psaltery-manifest.json",
      rootMidi: 84,
      grain: 0.30,
      gain: 0.52,
    },
    // ÓRGANO DE TUBOS (2026-08-23, VSCO-2 CE / Ivy Audio, CC0): 21 notas cada 3 st
    // (36-96) en dos registraciones — flautado suave hasta velocity 99 y PLENO a partir
    // de 100 (un órgano no tiene dinámica de tecla: la capa fuerte es OTRO registro, así
    // que entra solo en los picos, como cuando el organista tira de registros).
    // No confundir con `organ`, que es el Hammond de rock/jazz (FreePats, CC0).
    "pipe-organ": {
      label: "Organo de tubos (VSCO-2 / Ivy Audio CC0)",
      manifestUrl: "assets/multisamples/pipe-organ-manifest.json",
      rootMidi: 66,
      grain: 0.50,
      gain: 0.38,
    },
    "renaissance-organ": {
      label: "Organo renacentista 8' (VCSL)",
      manifestUrl: "assets/multisamples/renaissance-organ-manifest.json",
      rootMidi: 72,
      grain: 0.50,
      gain: 0.38,
    },
    "accordion-real": {
      label: "Acordeon Real (base+rel)",
      manifestUrl: "assets/multisamples/accordion-with-rel-manifest.json",
      rootMidi: 60,
      grain: 0.44,
      gain: 0.42, // 0.32→0.42: en celta el acordeón (trikitixa) es voz protagonista y
                  // quedaba muy por debajo del bajo (0.85). Sube a ~0.78 tras el makeup.
    },
    accordion: {
      label: "Acordeon Real",
      manifestUrl: "assets/multisamples/accordion-manifest.json",
      rootMidi: 60,
      grain: 0.42,
      gain: 0.42, // ver accordion-real
    },
    "guitar-classical": {
      label: "Guitarra Clasica Real",
      manifestUrl: "assets/multisamples/guitar-classical-manifest.json",
      rootMidi: 52,
      grain: 0.3,
      gain: 0.30, // Reducido significativamente
    },
    "guitar-electric": {
      // KARORYFER BLACK (2026-08-04, CC0 verificado — SPDX en el repo): Höfner hollowbody
      // limpia, 46 notas CROMÁTICAS × 3 capas de velocidad (p/mf/f). Sustituye al banco de
      // 18 notas y UNA capa: el informe integral midió que las tres guitarras de todas las
      // bandas no podían responder a la dinámica (48 de 77 bancos con 1 capa). Limpia a
      // propósito: el carácter de rock/metal lo pone el ampli por voz con el drive del
      // género, igual que hacía la DI anterior. Recortada a midi ≤76 (el extremo agudo no
      // pasó audit:afinacion — armónicos ambiguos). Volver atrás: manifestUrl anterior.
      // EPIPHONE de cuerpo macizo (2026-10-20, Karoryfer Emilyguitar CC0): «las guitarras de
      // rock suenan cutres» es queja repetida, y la mano derecha y el ampli ya se habían
      // trabajado; quedaba el instrumento. Una hollowbody archtop distorsionada es caja y
      // acople; el rock se toca con cuerpo macizo y humbuckers, que es esta (DI, las dos
      // pastillas, 15 notas cada 3 st de Re♭2 a Fa#5 × 4 capas). Estaba descargada desde
      // el 09-16 y nunca se integró. Knob GUITARRA_ELECTRICA_EMILY=false vuelve a la Höfner
      // (se lee al cargar el banco: el A/B se hace con página nueva).
      get manifestUrl() {
        return window.GUITARRA_ELECTRICA_EMILY === false
          ? "assets/multisamples/guitar-kar-black-manifest.json"
          : "assets/multisamples/guitar-kar-emily-manifest.json";
      },
      rootMidi: 60,
      grain: 0.25,
      gain: 0.28, // Reducido - muy alta naturalmente
    },
    // Guitarra eléctrica LIMPIA (DI cruda, FreePats FSBS, CC0): para géneros que NO
    // quieren la distorsión de fábrica (blues/funk/reggae/ska). Pasa por el ampli por
    // voz con el drive del género (blues crunch ligero, reggae casi limpio).
    "guitar-electric-clean": {
      // KARORYFER GREEN (2026-08-04, CC0): Gretsch hollowbody twang, 46 notas cromáticas
      // × 3 capas — el skank de ska/reggae por fin cambia de timbre con la fuerza.
      label: "Guitarra Electrica Limpia (Karoryfer CC0, 3 capas)",
      manifestUrl: "assets/multisamples/guitar-kar-green-manifest.json",
      rootMidi: 60,
      grain: 0.25,
      gain: 0.42,
    },
    // Guitarra eléctrica JAZZ (FreePats FSBS bridge-jazz, CC0): el MISMO instrumento que
    // la clean pero con AMP VALVULAR CÁLIDO GRABADO (no simulado) y 2 capas de velocidad
    // (soft/hard). Para blues/jazz: cuerpo y dulzura de fábrica — NO pasa por el ampli
    // por voz (ya viene amplificada; ver connectGuitarVoiceAmp).
    "guitar-acoustic-steel": {
      // KARORYFER SHINYGUITAR vía MICRÓFONO (2026-09-03, CC0, release v1.002): la misma
      // archtop de cuerdas de ACERO captada por el micro en vez de la pastilla. Cierra un
      // hueco real del catálogo: no había ninguna acústica de acero (classical/spanish/
      // flamenca son nylon). 17 notas × 4 capas × 1 RR = 68 archivos (tope 72), FLAC
      // normalizado a RMS −17,5. La búsqueda de una fingerstyle CC0 documentada (plan
      // 08-28, "el 20 % final de «dedos»") no dio fuente: ninguna librería CC0 declara la
      // técnica. Esta es la mejor cuerda de acero libre que existe; el tacto lo pone la
      // capa pp/mf (velSuave del guitarrista). Medido: b3 de origen es C4 (relabelada).
      label: "Guitarra Acustica de Acero (Karoryfer Shinyguitar CC0, 4 capas)",
      manifestUrl: "assets/multisamples/guitar-kar-steel-manifest.json",
      rootMidi: 52,
      grain: 0.25,
      gain: 0.42,
      plucked: true,
    },
    "guitar-electric-jazz": {
      // KARORYFER SHINYGUITAR pastilla (2026-08-04, CC0): archtop real, 16 notas × 4
      // capas de velocidad — antes 2 capas en 13/19 notas.
      label: "Guitarra Electrica Jazz (Karoryfer CC0, 4 capas)",
      manifestUrl: "assets/multisamples/guitar-kar-jazz-manifest.json",
      rootMidi: 52,
      grain: 0.25,
      gain: 0.42,
    },
    "guitar-spanish": {
      label: "Guitarra Espanola Real",
      manifestUrl: "assets/multisamples/guitar-spanish-manifest.json",
      rootMidi: 52,
      grain: 0.28,
      gain: 0.30,
    },
    // Guitarra clásica española FreePats (CC0, 2019): 48 notas casi cromáticas (G1-C6) →
    // MUCHO más densa que guitar-spanish (9 notas) = sin el estirado sintético. Para flamenco.
    "guitar-flamenca": {
      label: "Guitarra Flamenca Real (FreePats CC0)",
      manifestUrl: "assets/multisamples/guitar-flamenca-manifest.json",
      rootMidi: 52,
      // grain BAJO = ventana de reproducción CORTA + sustain bajo + filtro BRILLANTE (start-sample-voice.js):
      // la nota suena PULSADA/PERCUSIVA y seca (el ataque flamenco), no la cola sostenida que sonaba
      // a arpa/piano. Es lo que separa la flamenca (seca/brillante) de la clásica (cálida/con cola).
      // REGRESIÓN CORREGIDA: esta sesión lo subió 0.10→0.14 (más oscuro/largo = "suena a piano"); vuelta a 0.10.
      grain: 0.10,
      gain: 0.34,
      // PULSADA: la cuerda se pulsa y DECAE — start-sample-voice pone source.loop=false y decaimiento
      // exponencial (en vez del bucle sostenido que sonaba a arpa). Es LO que la hace guitarra, no pad.
      plucked: true,
    },
    // KARORYFER BLACK AND BLUE BASSES (2026-08-23, CC0-1.0, github.com/sfzinstruments/
    // karoryfer.black-and-blue-basses). Dos bajos de 5 cuerdas: negro hollowbody a DEDOS
    // (p/mf/f + ghost notes + staccato) y azul solidbody a PÚA (f/ff). trigger-one-shot
    // los elige en vez de bass-electric por género (púa en punk/metal/…) y por gesto
    // (ghost en las dead notes). Misma trampa de octava que Growlybass: los SFZ mapean
    // la altura ESCRITA; el manifest va en altura SONANTE (transpose −12, medido FFT).
    // Knob: KARORYFER_BASSES (inlineado el 2026-10-16: siempre activo) = false → vuelve a bass-electric.
    "bass-finger-kar": {
      label: "Bajo a dedos (Karoryfer darkblack, CC0)",
      manifestUrl: "assets/multisamples/bass-finger-kar-manifest.json",
      rootMidi: 43, grain: 0.25, gain: 0.5,
    },
    "bass-pick-kar": {
      label: "Bajo a púa (Karoryfer babyblue, CC0)",
      manifestUrl: "assets/multisamples/bass-pick-kar-manifest.json",
      rootMidi: 43, grain: 0.25, gain: 0.5,
    },
    "bass-ghost-kar": {
      label: "Bajo ghost notes (Karoryfer darkblack, CC0)",
      manifestUrl: "assets/multisamples/bass-ghost-kar-manifest.json",
      rootMidi: 41, grain: 0.25, gain: 0.5,
    },
    "bass-stac-kar": {
      label: "Bajo staccato (Karoryfer darkblack, CC0)",
      manifestUrl: "assets/multisamples/bass-stac-kar-manifest.json",
      rootMidi: 41, grain: 0.25, gain: 0.5,
    },
    "bass-electric": {
      // Growlybass (Karoryfer, CC0) sustituye al Rickenbacker (Project16,
      // CC BY-NC-SA modificada). Ver PROVENANCE.md y LICENSE.txt del banco.
      // NO HAY VUELTA ATRÁS: el readme del Rickenbacker prohíbe expresamente
      // incluirlo "in a sampling library or in a related product", y Ravero sirve
      // los .wav por HTTP. No es "bloqueo comercial" (su licencia sí permite usarlo
      // en una producción musical): es bloqueo de REDISTRIBUCIÓN, que es justo lo
      // que hace esta app. El manifest bass-electric-manifest.json sigue en assets/
      // como fuente local, pero está excluido del deploy y vigilado por
      // scripts/validate/deploy-sin-material-bloqueado.js. Antes decía aquí
      // "Volver atrás: manifestUrl bass-electric-manifest.json": no lo hagas.
      label: "Bajo Electrico Real (Growlybass CC0)",
      manifestUrl: "assets/multisamples/bass-electric-cc0-manifest.json",
      // OJO octava: los WAV de Karoryfer SUENAN una octava bajo su nombre/keycenter
      // (tono escrito; medido f0 e2=42Hz=E1). El manifest etiqueta el tono SONANTE
      // y está RECORTADO a zonas ≥36 (C2, 65Hz): las líneas de bajo piden notas
      // 28-35 y el clamp del trigger las empuja al suelo del banco — el banco
      // viejo tenía ese mismo suelo y AHÍ vive el "bajo que suena a bajo"; con
      // el suelo real de Growlybass (25=34Hz) todo caía a territorio SUB
      // inaudible en altavoces normales ("no suena a bajo en ningún género").
      rootMidi: 36,
      grain: 0.22,
      gain: 0.82, // +3.5 dB vs Rickenbacker medido por RMS activo TRAS normalizar capas (pp0.60→ff0.95)
    },
    // SLAP y MUTED (2026-07-28): el bajo solo tenía articulación SOSTENIDA, y el slap
    // ES el funk/disco igual que el muted ES el reggae/Motown. El banco Rickenbacker que
    // hay en disco los trae pero sigue bloqueado por licencia (ver bass-electric arriba),
    // así que se han traído de fuentes redistribuibles. Ambos recortados a zonas >=36 por
    // la misma razón que el Growlybass (bajo ese suelo es SUB inaudible; medido).
    "bass-electric-slap": {
      // FluidR3 GM (Frank Wen), MIT: permite distribuir conservando el aviso de
      // copyright. 5 zonas 36-48. OJO: sus nombres son CUERDA+TRASTE, no alturas —
      // las alturas están medidas y confirmadas con los rootKey de MuseScore General.
      label: "Bajo Electrico Slap (FluidR3, MIT)",
      manifestUrl: "assets/multisamples/bass-slap-manifest.json",
      rootMidi: 36,
      grain: 0.22,
      gain: 0.82,   // mismo nivel que el bajo sostenido: los tres bancos van a -2 dBFS de pico
    },
    "bass-electric-muted": {
      // Karoryfer Pastabass, CC0, con permiso explícito de redistribución dentro de
      // librerías mayores. 13 zonas 37-73 x 3 capas de velocidad.
      label: "Bajo Electrico Muted (Pastabass, CC0)",
      manifestUrl: "assets/multisamples/bass-electric-muted-manifest.json",
      rootMidi: 36,
      grain: 0.22,
      gain: 0.82,
      velocityLayers: true,
    },
    // ── INSTRUMENTOS DE FluidR3 GM (MIT) — 2026-07-28 ─────────────────────────
    // Seis instrumentos que el motor modelaba con SÍNTESIS o con un proxy de otra
    // cultura. El caso peor era el indio, que tocaba con saz (laúd TURCO) y oud
    // (ÁRABE) por no haber sitar. Al aceptar MIT —que permite redistribuir
    // conservando el aviso de copyright— el hueco se cierra.
    // Las alturas salen de los GENERADORES del soundfont, no de los nombres: dentro
    // del mismo archivo `sitar_c3` tiene raíz 60, `Celesta F# 3` tiene 54 y
    // `Music Box G#3` tiene 44 (ver scripts/audit/sf2-preset-zones.py).
    // plucked:true es OBLIGATORIO en los pulsados/percutidos: sin él, una nota larga
    // activa el bucle de sostenido y el sitar suena a órgano zumbando.
    sitar: {
      label: "Sitar (FluidR3, MIT)",
      manifestUrl: "assets/multisamples/sitar-manifest.json",
      rootMidi: 72, grain: 0.28, gain: 0.8, plucked: true,
    },
    clavinet: {
      label: "Clavi (FluidR3, MIT)",
      manifestUrl: "assets/multisamples/clavinet-manifest.json",
      rootMidi: 60, grain: 0.18, gain: 0.8, plucked: true,
    },
    panflute: {
      // ÚNICO de los seis que NO es plucked: la flauta de pan sostiene, y el motor
      // necesita poder hacerle bucle para las notas largas.
      label: "Flauta de Pan (FluidR3, MIT)",
      manifestUrl: "assets/multisamples/panflute-manifest.json",
      rootMidi: 72, grain: 0.3, gain: 0.8,
    },
    banjo: {
      // 2026-09-07: era FluidR3 GM (6 notas horneadas); ahora ganjo CC0, banjo real, 27 notas + round-robin.
      label: "Banjo (ganjo CC0)",
      manifestUrl: "assets/multisamples/banjo-ganjo-manifest.json",
      rootMidi: 62, grain: 0.24, gain: 0.8, plucked: true,
    },
    celesta: {
      label: "Celesta (FluidR3, MIT)",
      manifestUrl: "assets/multisamples/celesta-manifest.json",
      rootMidi: 78, grain: 0.3, gain: 0.8, plucked: true,
    },
    musicbox: {
      label: "Caja de Musica (FluidR3, MIT)",
      manifestUrl: "assets/multisamples/musicbox-manifest.json",
      rootMidi: 68, grain: 0.3, gain: 0.8, plucked: true,
    },
    "upright-bass": {
      label: "Contrabajo Real",
      manifestUrl: "assets/multisamples/upright-bass-manifest.json",
      rootMidi: 40,
      grain: 0.32,
      // +3 dB: el contrabajo real (sample) sonaba más flojo que el bajo synth que
      // sustituyó en jazz ("el bajo muy bajo"). 0.42 → 0.6.
      gain: 0.6,
    },
    trumpet: {
      label: "Trompeta Real (U Iowa MIS, 3 capas)",
      manifestUrl: "assets/multisamples/trumpet-manifest.json",
      rootMidi: 60,
      grain: 0.32,
      // La trompeta estaba demasiado atrás frente a sax/bajo real: el banco ya es limpio
      // y normalizado, pero 0.46 + reverb de preset la dejaba "sorda/lejana". Subida
      // moderada; el limiter/master y el makeup específico en trigger-one-shot controlan picos.
      gain: 0.58,
    },
    sax: {
      label: "Saxofón Tenor Real",
      manifestUrl: "assets/multisamples/sax-manifest.json",
      rootMidi: 60,
      grain: 0.34,
      gain: 0.56, // Solista de jazz: más presencia (0.32→0.46→0.56; "se oye bajo/enterrado"). Sin saturar (makeup 1.25).
    },
    trombone: {
      label: "Trombón Real (VSCO CC0)",
      manifestUrl: "assets/multisamples/trombone-manifest.json",
      rootMidi: 48,
      grain: 0.3,
      gain: 0.5, // metal de ska/salsa, registro grave-medio (MIDI 29-55)
    },
    "piano-acoustic": {
      label: "Piano Acústico Real (vertical)",
      manifestUrl: "assets/multisamples/piano-acoustic-manifest.json",
      rootMidi: 60,
      grain: 0.36,
      gain: 0.40,
    },
    organ: {
      label: "Órgano Hammond Real",
      manifestUrl: "assets/multisamples/organ-manifest.json",
      rootMidi: 48,
      grain: 0.40,
      gain: 0.42,
    },
    // Arpa de FOLK (arpa celta) — VCSL CC0. Más pequeña/resonante que el arpa de concierto;
    // es la solista/acompañamiento icónico del celta (irlandesa/escocesa/galaica). Samples
    // normalizados a -3dB → gain moderado (no el 2.6 del arpa de concierto, que viene suave).
    "folk-harp": {
      label: "Folk Harp (arpa celta, VCSL CC0)",
      manifestUrl: "assets/multisamples/folk-harp-manifest.json",
      rootMidi: 60,
      grain: 0.32,
      gain: 1.0,
    },
    harp: {
      label: "Arpa de Concierto Real",
      manifestUrl: "assets/multisamples/harp-manifest.json",
      rootMidi: 60,
      grain: 0.32,
      // 0.40→0.85→2.6: los samples vienen grabados MUY suaves. Medido en vivo
      // (analyser en instrumentBus): nota a velocity máxima con bankGain 3.0 daba
      // pico 0.062 — la voz salía al ~5% de lo audible ("no se oye el arpa" como
      // lead de ingravidez). Este gain se HORNEA al cargar el banco.
      gain: 2.6,
    },
    glass: {
      label: "Glass (vasos afinados) Real",
      manifestUrl: "assets/multisamples/glass-manifest.json",
      rootMidi: 72,
      grain: 0.30,
      gain: 0.36,
    },
    "tubular-bells": {
      label: "Campanas Tubulares Real",
      manifestUrl: "assets/multisamples/tubular-bells-manifest.json",
      rootMidi: 60,
      grain: 0.30,
      gain: 0.34,
    },
    kalimba: {
      label: "Kalimba Real",
      manifestUrl: "assets/multisamples/kalimba-manifest.json",
      rootMidi: 60,
      grain: 0.28,
      gain: 0.40,
    },
    clarinet: {
      label: "Clarinete Real",
      manifestUrl: "assets/multisamples/clarinet-manifest.json",
      rootMidi: 60,
      grain: 0.34,
      gain: 0.32,
    },
    violin: {
      label: "Violin Real",
      manifestUrl: "assets/multisamples/violin-manifest.json",
      rootMidi: 67,
      grain: 0.26,
      gain: 0.47, // 0.32→0.40→0.47: el FIDDLE es la voz solista de celta y "apenas se
                  // escuchaba". Sube al techo del makeup (0.85) para mandar como protagonista.
                  // (Las cuerdas eran las más bajas de los melódicos.)
    },
    // V3 ARTICULACIONES (2026-07-10): bancos de gesto orquestal desde Philharmonia.
    // grain corto en spic/pizz (golpe), largo en trem (colchón nervioso).
    viola: {
      label: "Viola",
      manifestUrl: "assets/multisamples/viola-manifest.json",
      rootMidi: 60, grain: 0.32, gain: 0.45,
    },
    "double-bass": {
      label: "Contrabajo de arco",
      manifestUrl: "assets/multisamples/double-bass-manifest.json",
      rootMidi: 43, grain: 0.38, gain: 0.46,
    },
    // VIOLÍN SOLISTA RETIRADO (2026-09-16). Aquí vivía `violin-lead-phil`: un segundo
    // violín para los papeles de solista, porque "el Iowa troceado entra en swell y no hay
    // recorte que lo cure". Medido hoy, eso ya no es cierto —el Iowa ataca en 160 ms y él
    // en 250, y su capa suave sigue 15 dB bajo el pico a los 300 ms— y con el troceo nuevo
    // el Iowa son 44 notas × 3 capas contra sus 15 × 2. Tener dos violines solo producía el
    // "violín que cambia de instrumento a media frase" que su propio código parcheaba.
    "violin-sord": {
      label: "Violín con sordina",
      manifestUrl: "assets/multisamples/violin-sord-manifest.json",
      rootMidi: 67, grain: 0.4, gain: 0.42,
    },
    "violin-trill": {
      label: "Violín trino (cadencial)",
      manifestUrl: "assets/multisamples/violin-trill-manifest.json",
      rootMidi: 71, grain: 0.4, gain: 0.44,
    },
    "french-horn-swell": {
      label: "Trompa swell",
      manifestUrl: "assets/multisamples/french-horn-swell-manifest.json",
      rootMidi: 55, grain: 0.55, gain: 0.45,
    },
    "violin-spic": {
      label: "Violín spiccato",
      manifestUrl: "assets/multisamples/violin-spic-manifest.json",
      rootMidi: 67, grain: 0.12, gain: 0.47,
    },
    "cello-spic": {
      label: "Cello spiccato",
      manifestUrl: "assets/multisamples/cello-spic-manifest.json",
      rootMidi: 55, grain: 0.12, gain: 0.44,
    },
    "violin-trem": {
      label: "Violín trémolo",
      manifestUrl: "assets/multisamples/violin-trem-manifest.json",
      rootMidi: 67, grain: 0.4, gain: 0.44,
    },
    "violin-pizz": {
      label: "Violín pizzicato",
      manifestUrl: "assets/multisamples/violin-pizz-manifest.json",
      rootMidi: 67, grain: 0.1, gain: 0.46,
    },
    cello: {
      label: "Cello Real",
      manifestUrl: "assets/multisamples/cello-manifest.json",
      rootMidi: 55,
      grain: 0.3,
      gain: 0.44, // 0.35→0.44 (ver violin): cuerda grave de la orquesta, debe sostener.
    },
    "strings-ensemble": {
      label: "Cuerda Ensemble (VSCO-2 CC0)",
      manifestUrl: "assets/multisamples/strings-ensemble-manifest.json",
      rootMidi: 48,
      grain: 0.45,  // sección sostenida con vibrato: ataque lento, grano largo (colchón sinfónico)
      gain: 0.42,
    },
    "french-horn": {
      label: "French Horn (VSCO-2 CC0)",
      manifestUrl: "assets/multisamples/french-horn-manifest.json",
      rootMidi: 43,
      grain: 0.4,   // metal sostenido, cálido — sección de trompas sinfónica
      gain: 0.4,
    },
    tuba: {
      label: "Tuba (VSCO-2 CC0)",
      manifestUrl: "assets/multisamples/tuba-manifest.json",
      rootMidi: 33,
      grain: 0.38,  // metal grave sostenido
      gain: 0.46,
    },
    rhodes: {
      // 2026-09-07: era jRhodes3d (CC BY-NC, bloqueo comercial). Ahora Wurlitzer EP200 de Greg
      // Sullivan, CC BY 3.0 (atribución en legal.html), 4 capas de velocidad. La clave sigue
      // siendo "rhodes" porque 9 lectores del motor la piden por ese nombre.
      label: "Piano eléctrico de lengüetas (Greg Sullivan, CC BY)",
      manifestUrl: "assets/multisamples/epiano-wurli-gs-manifest.json",
      rootMidi: 60,
      grain: 0.38,
      gain: 0.38, // Reducido
    },
    // Vibráfono (mallets suaves) — VCSL CC0. El mallet icónico del jazz/lofi/chill.
    vibraphone: {
      label: "Vibraphone (VCSL CC0)",
      manifestUrl: "assets/multisamples/vibraphone-manifest.json",
      rootMidi: 60,
      grain: 0.3,
      gain: 0.4,
    },
    xylophone: {
      label: "Xilófono (VCSL CC0)",
      manifestUrl: "assets/multisamples/xylophone-manifest.json",
      rootMidi: 72,
      grain: 0.24,
      gain: 0.42, // mallet brillante de ataque seco; capas pp/ff reales
    },
    // Staccato de trompeta (VSCO-2 CE): para NOTAS CORTAS — el susvib recortado
    // a corchea sonaba "a pato" (ataque lento + vibrato truncado). Lo consume la
    // articulación por duración (trigger-one-shot), no es un lead independiente.
    // Stabs f/ff de trompeta (Philharmonia, tomas de 0,25 s): el "con ganas" que al
    // staccato VSCO (11 notas, mf) le faltaba. Mismo consumo: articulación por duración
    // en trigger-one-shot, preferido sobre trumpet-stac cuando está cacheado.
    "trumpet-stab-phil": {
      label: "Trompeta stab (VSCO-2 CE, staccato)",
      manifestUrl: "assets/multisamples/trumpet-stab-manifest.json",
      rootMidi: 69,
      grain: 0.3,
      gain: 0.5,
    },
    // SAXO TENOR REAL (2026-09-16). Su manifest existía desde antes y NADIE lo cargaba:
    // `sax-tenor` solo estaba declarado como PRESET DE SÍNTESIS, así que el banco de
    // muestras era un archivo huérfano y la familia de articulación del saxo apuntaba a
    // un sintetizador. Cazado en revisión el mismo día que se reconstruyó el banco.
    "sax-tenor": {
      label: "Saxo tenor (FreePats CC0, de VCSL)",
      manifestUrl: "assets/multisamples/sax-tenor-manifest.json",
      rootMidi: 62,
      grain: 0.32,
      gain: 0.45,
    },
    // SAXO STACCATO (2026-09-16). El alto de Weresax solo tiene notas sostenidas: sus
    // articulaciones son controles de vibrato, no muestras. El único staccato de saxo con
    // licencia libre es el tenor de VCSL, y como stab de sección funciona — es el gesto
    // corto y tocado con lengua que no se puede fingir acortando un sostenido.
    "sax-stac": {
      label: "Saxo staccato (VCSL tenor, CC0)",
      manifestUrl: "assets/multisamples/sax-stac-manifest.json",
      rootMidi: 62,
      grain: 0.3,
      gain: 0.5,
    },
    "trumpet-stac": {
      label: "Trompeta staccato (VSCO CC0)",
      manifestUrl: "assets/multisamples/trumpet-stac-manifest.json",
      rootMidi: 60,
      grain: 0.3,
      gain: 0.5,
    },
    // Marimba — VCSL CC0. Mallet cálido de madera: world/latin/salsa/afrobeats/pop.
    marimba: {
      label: "Marimba (VCSL CC0)",
      manifestUrl: "assets/multisamples/marimba-manifest.json",
      rootMidi: 60,
      grain: 0.28,
      gain: 0.42,
    },
    // Dan Tranh — cítara pulsada (VCSL CC0). Timbre brillante para world
    // y variedad de lead en arabic.
    dantranh: {
      label: "Dan Tranh (cítara, VCSL CC0)",
      manifestUrl: "assets/multisamples/dantranh-manifest.json",
      rootMidi: 60,
      grain: 0.26,
      gain: 0.4,
    },
    // ASIA ORIENTAL Y SUDESTE (2026-11-09, género asiático tradicional): grabaciones de Freesound CC0, medidas una a una
    // (scripts/ingest/asia/). Dizi: la flauta china con membrana (G4-G6). Gayageum: la cítara coreana de
    // 12 cuerdas, pariente del koto (C2-D5, notas naturales). Saron-pelog: saron y demung de un gamelan de Java, pelog de
    // 7 notas con su afinación PROPIA (cada tecla en su ranura MIDI, sin centsDeAfinacion: corregirla a 12-TET mataría
    // el pelog). Gangsa: pemadé y kantilan de un gong kebyar de Bali (selisir); cada pareja pengumbang/pengisep va
    // mezclada en estéreo, así que el batido (ombak) viene de la grabación.
    dizi: {
      label: "Dizi (Freesound CC0)",
      manifestUrl: "assets/multisamples/dizi-manifest.json",
      rootMidi: 79, grain: 0.3, gain: 0.4,
    },
    gayageum: {
      label: "Gayageum (Freesound CC0)",
      manifestUrl: "assets/multisamples/gayageum-manifest.json",
      rootMidi: 60, grain: 0.26, gain: 0.42,
    },
    "saron-pelog": {
      label: "Saron y demung pelog (Freesound CC0)",
      manifestUrl: "assets/multisamples/saron-pelog-manifest.json",
      rootMidi: 74, grain: 0.22, gain: 0.42,
    },
    gangsa: {
      label: "Gangsa de Bali (Freesound CC0)",
      manifestUrl: "assets/multisamples/gangsa-manifest.json",
      rootMidi: 81, grain: 0.22, gain: 0.4,
    },
    "drums-808": {
      // 2026-09-07: el banco anterior (13 ogg) no tenía procedencia; este es FreePats Synth Percussion CC0.
      label: "808 (FreePats CC0)",
      manifestUrl: "assets/multisamples/drums-808-fp-manifest.json",
      rootMidi: 36,
      grain: 0.15,
      gain: 0.75, // Drums base alto
      type: "drums",
    },
    bongo: {
      label: "Bongo Percussion",
      manifestUrl: "assets/multisamples/bongo-manifest.json",
      rootMidi: 60,
      grain: 0.12,
      gain: 0.70,
      type: "percussion",
    },
    conga: {
      label: "Conga Percussion",
      manifestUrl: "assets/multisamples/conga-manifest.json",
      rootMidi: 62,
      grain: 0.14,
      gain: 0.70,
      type: "percussion",
    },
    djembe: {
      // 2026-09-07: el banco anterior (3 flac) no tenía procedencia; este es Freesound carlmartin CC0.
      label: "Djembe (Freesound CC0)",
      manifestUrl: "assets/multisamples/djembe-fs-manifest.json",
      rootMidi: 60,
      grain: 0.12,
      gain: 0.72,
      type: "percussion",
    },
    // ── TANDA 2026-09-07: seis bancos nuevos con licencia limpia (ver PROVENANCE.md).
    // Pianos eléctricos de Greg Sullivan (CC BY 3.0, atribución en legal.html): el CP80 es el
    // eléctrico de cola de los 80 (pop/synthwave/soul) y el Pianet T la lengüeta de los 60/70
    // (lofi/chillout). Con el Wurlitzer en "rhodes" son tres teclados eléctricos distintos.
    "epiano-cp80": {
      label: "Yamaha CP80 (Greg Sullivan CC BY)",
      manifestUrl: "assets/multisamples/epiano-cp80-manifest.json",
      rootMidi: 60, grain: 0.34, gain: 0.36,
    },
    "epiano-pianet": {
      label: "Hohner Pianet T (Greg Sullivan CC BY)",
      manifestUrl: "assets/multisamples/epiano-pianet-manifest.json",
      rootMidi: 60, grain: 0.34, gain: 0.38,
    },
    // Stab de acorde de house estilo Juno-106 (2026-10-14): sintetizado offline con chorus y filtro de escalera,
    // lo que una voz en directo no se puede permitir (scripts/build/generar-juno-stab.py, material propio).
    "juno-stab": {
      label: "Stab de los 80 (propio)",
      manifestUrl: "assets/multisamples/juno-stab-manifest.json",
      rootMidi: 60, grain: 0.3, gain: 0.38,
    },
    // Erhu (sfzinstruments/aliexpress-erhu, CC0): solo la articulación sostenida. Voz para
    // asiandub/world; registro agudo (D4-C6), como el instrumento.
    erhu: {
      label: "Erhu (CC0)",
      manifestUrl: "assets/multisamples/erhu-manifest.json",
      rootMidi: 74, grain: 0.3, gain: 0.4,
    },
    // Hang en re menor (FreePats CC0): handpan, 9 notas — la escala la respeta el motor al
    // plegar; fuera de sus notas estira ≤2 st. Color para chillout/ambient/newage/world.
    hang: {
      label: "Hang (FreePats CC0)",
      manifestUrl: "assets/multisamples/hang-manifest.json",
      rootMidi: 62, grain: 0.28, gain: 0.42,
    },
    // Ocarina (FreePats CC0): F#4-E6. Celta/medieval/nativeamerican/newage.
    ocarina: {
      label: "Ocarina (FreePats CC0)",
      manifestUrl: "assets/multisamples/ocarina-manifest.json",
      rootMidi: 72, grain: 0.3, gain: 0.4,
    },
    // Arpa de boca (FreePats CC0): un golpe por tecla, cromático. Color balcánico.
    "jaw-harp": {
      label: "Arpa de boca (FreePats CC0)",
      manifestUrl: "assets/multisamples/jaw-harp-manifest.json",
      rootMidi: 48, grain: 0.15, gain: 0.5,
      type: "percussion",
    },
    "drums-acoustic": {
      label: "Acoustic Drums",
      manifestUrl: "assets/multisamples/drums-acoustic-manifest.json",
      rootMidi: 36,
      grain: 0.15,
      gain: 0.75,
      type: "drums",
    },
    // Percusión árabe real (darbuka Dum/Tak + riq) — samples CC0 de Freesound
    // (hollandm, pack 38695). Mapeo GM como drums-acoustic: Dum→kick(36),
    // Tak→snare(38), riq→hihat(42/46). Sustituye la síntesis electrónica en árabe.
    darbuka: {
      label: "Darbuka / Riq",
      manifestUrl: "assets/multisamples/darbuka-manifest.json",
      rootMidi: 36,
      grain: 0.15,
      gain: 0.78,
      type: "drums",
    },
    // Tambor de marco (bendir/def) — VCSL CC0. Capa de cuerpo grave bajo la darbuka
    // en arabic (el "boom" resonante que da peso al ritmo).
    framedrum: {
      label: "Frame Drum (bendir/def, VCSL CC0)",
      manifestUrl: "assets/multisamples/framedrum-manifest.json",
      rootMidi: 36,
      grain: 0.15,
      gain: 0.72,
      type: "drums",
    },
    // Pandeireta gallega (tambor de marco con sonajas) — VCSL CC0. La percusión de la
    // muiñeira/foliada; reemplaza al bodhrán en celta gallego (celtic-percussion.js).
    pandeireta: {
      label: "Pandeireta (Galician tambourine, VCSL CC0)",
      manifestUrl: "assets/multisamples/pandeireta-manifest.json",
      rootMidi: 38,
      grain: 0.12,
      gain: 0.7,
      type: "drums",
    },
    // Txalaparta vasca: cuatro tablas (36, 38, 41, 43) con los modos medidos en una de verdad
    // (scripts/build/generar-txalaparta.py, 12-24; hasta entonces era un tambor de hendidura).
    // Percusión del celta vasco (zortziko/arin-arin) en celtic-percussion.js, y la del mando.
    txalaparta: {
      label: "Txalaparta (cuatro tablas)",
      manifestUrl: "assets/multisamples/txalaparta-manifest.json",
      rootMidi: 36,
      grain: 0.1,
      gain: 0.78,
      type: "drums",
    },
    "txalaparta-piedra": {
      label: "Txalaparta de piedra (cuatro tablas)",
      manifestUrl: "assets/multisamples/txalaparta-piedra-manifest.json",
      rootMidi: 36,
      grain: 0.1,
      gain: 0.78,
      type: "drums",
    },
    "txalaparta-hierro": {
      label: "Txalaparta de hierro (cuatro tablas)",
      manifestUrl: "assets/multisamples/txalaparta-hierro-manifest.json",
      rootMidi: 36,
      grain: 0.1,
      gain: 0.78,
      type: "drums",
    },
    "txalaparta-hielo": {
      label: "Txalaparta de hielo (cuatro tablas)",
      manifestUrl: "assets/multisamples/txalaparta-hielo-manifest.json",
      rootMidi: 36,
      grain: 0.1,
      gain: 0.78,
      type: "drums",
    },
    // La TAPA del cajón flamenco (flamenco-idiom.js, triggerFlamencoSlap): el tambor de hendidura que antes
    // hacía también de txalaparta. Banco aparte para que mejorar una no cambie la otra.
    "tapa-de-madera": {
      label: "Tapa de madera (slap del cajón, VCSL CC0)",
      manifestUrl: "assets/multisamples/tapa-de-madera-manifest.json",
      rootMidi: 36,
      grain: 0.1,
      gain: 0.78,
      type: "drums",
    },
    // Címbalos de dedo (zills/sagat) — VCSL CC0. Acento metálico cristalino del riq
    // árabe (los que toca la bailarina). Capa en arabic.
    "finger-cymbals": {
      label: "Finger Cymbals (zills/sagat, VCSL CC0)",
      manifestUrl: "assets/multisamples/finger-cymbals-manifest.json",
      rootMidi: 42,
      grain: 0.12,
      gain: 0.6,
      type: "percussion",
    },
    // Percusión metálica (yunque + chapa de freno) — VCSL CC0. El clang mecánico que
    // define el INDUSTRIAL; se layerea sobre el backbeat (industrial-metal.js).
    "metal-perc": {
      label: "Metal Percussion (gong + golpes industriales CC0)",
      manifestUrl: "assets/multisamples/metal-perc-manifest.json",
      rootMidi: 36,
      grain: 0.12,
      gain: 1.0,
      type: "percussion",
    },
    // El taller de industrial (2026-11-04): maquinaria GRABADA (prensas, astillero, martillo neumático, taladro,
    // amoladora, hormigonera, locomotora, fugas de gas, cristales) — Freesound CC0. El usuario: «a ver si le hacemos
    // sonar a máquina de verdad»; la síntesis no lo conseguía. Lo toca TallerDeIndustrial (taller-de-industrial.js).
    // El coro de voces (2026-12-07): unas treinta personas cantando una vocal tenida (aah, ooh, oh, mmm; 12-11: eh y uh),
    // Freesound CC0, llevadas a seis notas por vocal con los formantes conservados (scripts/ingest/coro/), y desde el
    // 12-11 seis golpes sin nota del mismo grupo (cinco «¡hup!» y una ovación). Lo toca CoroDeVoces (coro-de-voces.js)
    // con su interruptor; no es un instrumento de pista: las ranuras MIDI son vocal × 12 + nota, y 108-113 los golpes.
    "coro": {
      label: "Coro (grupo de voces real CC0)",
      manifestUrl: "assets/multisamples/coro-manifest.json",
      rootMidi: 41,
      grain: 0.12,
      gain: 1.0,
      type: "percussion",
    },
    "taller": {
      label: "Taller (maquinaria real CC0)",
      manifestUrl: "assets/multisamples/taller-manifest.json",
      rootMidi: 36,
      grain: 0.12,
      gain: 1.0,
      type: "percussion",
    },
    // El raspado de cuerda (2026-11-15): la púa arrastrada a lo largo de las cuerdas entorchadas, el «zzzhhh» que abre
    // un riff — Karoryfer Growlybass (CC0). El usuario: «¿se podría imitar el roce de las cuerdas como en una guitarra de
    // verdad?… y usarlas de vez en cuando en los géneros que lo admitan». Lo tocan la guitarra del mando
    // (mando-guitarra.js) y RoceDeGuitarra (roce-de-guitarra.js) en las canciones con guitarra.
    "raspado-de-cuerda": {
      label: "Raspado de cuerda (púa, Karoryfer CC0)",
      manifestUrl: "assets/multisamples/raspado-de-cuerda-manifest.json",
      rootMidi: 36,
      grain: 0.1,
      gain: 1.0,
      type: "percussion",
    },
    // Los ruidos de la guitarra (2026-11-15): los dedos rozando las cuerdas, la púa que se posa y la mano que las apaga,
    // grabados (Karoryfer Emily, CC0: la misma guitarra que guitar-electric). El usuario: «que funcione con el roce de
    // verdad». Los toca RoceDeGuitarra (roce-de-guitarra.js).
    "ruidos-de-guitarra": {
      label: "Ruidos de guitarra (Karoryfer Emily CC0)",
      manifestUrl: "assets/multisamples/ruidos-de-guitarra-manifest.json",
      rootMidi: 36,
      grain: 0.1,
      gain: 1.0,
      type: "percussion",
    },
    // Percusión de Asia (2026-11-09): gong ageng, kempur, kempli, kajar y ceng-ceng de Bali; gongs chinos; dagu (bombo
    // chino: centro, borde y aro); temple blocks (5 bloques × 2 baquetas); taiko. Una pieza por tecla desde la 36: el
    // orden está en el `license` del manifest.
    "percusion-asia": {
      label: "Percusión de Asia (Freesound CC0)",
      manifestUrl: "assets/multisamples/percusion-asia-manifest.json",
      rootMidi: 36,
      grain: 0.12,
      gain: 1.0,
      type: "percussion",
    },
    flute: {
      label: "Flute",
      manifestUrl: "assets/multisamples/flute-manifest.json",
      rootMidi: 72,
      grain: 0.28,
      gain: 0.44, // 0.30→0.44: el tin whistle/flauta es co-solista en celta y "no se oía".
                  // Sube a ~0.81 tras el makeup. (Antes bajado por "penetrante", pero el
                  // limiter del máster ya contiene los picos.)
    },
    // Flauta TRAVESERA orquestal (VSCO-2 CE susvib, CC0): 10 zonas C4-C7 reales.
    // OJO: los archivos VSCO van nombrados una octava ABAJO (su "C4" suena C5);
    // el manifest ya lleva los pitch REALES verificados por autocorrelación.
    "transverse-flute": {
      label: "Flauta Travesera (VSCO CC0)",
      manifestUrl: "assets/multisamples/transverse-flute-manifest.json",
      rootMidi: 72,
      grain: 0.30,
      gain: 0.62, // 0.44→0.62: "la flauta baja" — es la solista de muiñeira/sean-nós, debe oírse
    },
    // TRAVESERA SIN BUCLE (2026-10-22, el usuario en asiandub: «la flauta estira sus notas de forma rara, como que
    // desafina»). Las muestras de Iowa llevan vibrato, y un bucle de un segundo sobre un vibrato se oye como una
    // nota que ondula sin dueño. Mismas muestras, sin bucle: hasta 2 s suena la grabación entera; más largo, se
    // apaga sola —un flautista que se queda sin aire—. `sinBucle` solo quita el bucle (no es `plucked`: conserva
    // ataque, brillo y vibrato de viento).
    "transverse-flute-recta": {
      label: "Flauta Travesera sin bucle (U Iowa MIS)",
      manifestUrl: "assets/multisamples/transverse-flute-recta-manifest.json",
      rootMidi: 72,
      grain: 0.30,
      gain: 0.62,
      sinBucle: true,
    },
    // Ukelele real (thgrund CC0, Ortega): 2 zonas (C4/C5) × 2 capas de velocidad
    // (soft/hard). Pocas zonas → color de acompañamiento/adorno, no lead cromático.
    ukulele: {
      label: "Ukelele (CC0)",
      manifestUrl: "assets/multisamples/ukulele-manifest.json",
      rootMidi: 60,
      grain: 0.26,
      gain: 0.34,
    },
    // OUD RETIRADO POR LICENCIA (2026-09-16). Salía de ArabTurk.sf2, cuyo autor declara
    // ser SOLO el compilador de sf2 "distribuidos libremente sin aviso de copyright":
    // eso no es una licencia, es la ausencia de una, y Ravero servía esos samples por
    // HTTP. Buscado sustituto CC0 el 2026-09-16 (sfzinstruments, VCSL, VSCO-2,
    // musical-artifacts, FreePats): NO EXISTE ninguno verificable. El único candidato,
    // "MFA Oud" (CC BY 3.0), es otro sf2 subido por un particular — el mismo riesgo.
    // Mientras tanto suena el SAZ, que es CC0, está ya integrado y es de la misma
    // familia (laúd de mástil largo pulsado con púa). No es un oud y no se pretende que
    // lo sea: es lo honesto hasta que haya material con licencia clara.
    oud: {
      label: "Oud → saz (CC0) mientras no haya oud con licencia clara",
      manifestUrl: "assets/multisamples/saz-manifest.json",
      rootMidi: 55,
      grain: 0.28,
      gain: 0.42,
    },
    // Saz/bağlama (laúd anatolio de mástil largo, la voz del folk turco/balcánico).
    // Freesound pack 40093 (fcerim, CC0); 17 zonas por semitono G2-E4 con afinación
    // MEDIDA por doble método en la ingesta (nombres del pack crípticos, no fiables).
    saz: {
      label: "Saz / Bağlama (Freesound CC0)",
      manifestUrl: "assets/multisamples/saz-manifest.json",
      rootMidi: 55,
      grain: 0.28,
      gain: 0.42,
    },
    // Harmonium índico (bhajan/qawwali): EL colchón devocional de la música india.
    // Freesound pack 29512 (cabled_mess, CC0); 39 notas cromáticas C2-C5 etiquetadas
    // (earOk en manifest: lengüeta libre — el detector discrepa igual que con el acordeón).
    harmonium: {
      label: "Harmonium (Freesound CC0)",
      manifestUrl: "assets/multisamples/harmonium-manifest.json",
      rootMidi: 60,
      grain: 0.32,
      gain: 0.38,
    },
    // NEY RETIRADO POR LICENCIA (2026-09-16), mismo sf2 huérfano que el oud. Tampoco
    // hay ney CC0: VCSL no tiene ninguno (sus aerófonos de bisel son flautas de pico,
    // ocarinas y órganos) y VSCO-2 tampoco. Suena la PANFLUTA de FluidR3 GM (MIT, Frank Wen;
    // NO es VCSL, el manifest lo decía mal hasta el 09-16): es el soplo aireado más
    // cercano que tenemos. Ver docs/LICENCIAS-SUSTITUTOS-2026-09-16.md.
    ney: {
      label: "Ney → panflauta (FluidR3, MIT) mientras no haya ney con licencia clara",
      manifestUrl: "assets/multisamples/panflute-manifest.json",
      rootMidi: 72,
      grain: 0.34,
      gain: 0.38,
    },
    // Gaita (chanter, FreePats CC0). Doble lengüeta nasal y penetrante: el sonido de
    // caña tipo "encantador de serpientes" que se buscaba para arabic, pero como
    // BANCO REAL (a diferencia del preset synth mizmar, no rompe la generación de
    // clips). Rango del chanter G4-G5; notas graves se pitch-shiftean desde G4.
    bagpipe: {
      label: "Gaita (chanter, FreePats CC0)",
      manifestUrl: "assets/multisamples/bagpipe-manifest.json",
      rootMidi: 72,
      grain: 0.30,
      gain: 0.52, // subido: el usuario "no la apreciaba"; la caña debe destacar
    },
    // Qanun (cítara pulsada del takht árabe). Sustituto CC0: salterio pulsado de
    // Versilian VCSL (prima hermana europea del qanun, mismo timbre cristalino).
    qanun: {
      label: "Qanun (salterio pulsado, VCSL CC0)",
      manifestUrl: "assets/multisamples/qanun-manifest.json",
      rootMidi: 60,
      grain: 0.26,
      gain: 0.40,
    },
    "fm-piano": {
      // 2026-12-27: eran tres muestras de freewavesamples (hospedables, no ofrecibles para descarga) estiradas a
      // nueve zonas. Ahora es un banco propio calculado por FM (scripts/build/generar-piano-fm.py): una nota cada
      // 2 semitonos, tres capas de fuerza, estéreo, timbre y caída afinados sobre las medidas del anterior.
      label: "Piano FM (propio)",
      manifestUrl: "assets/multisamples/piano-fm-manifest.json",
      rootMidi: 60,
      grain: 0.35,
      gain: 0.35,
    },
    timpani: {
      // 2026-09-07: era un Korg M3R sintético de freewavesamples (2 alturas); ahora VCSL CC0, 5 tambores reales.
      label: "Timpani (VCSL CC0)",
      manifestUrl: "assets/multisamples/timpani-vcsl-manifest.json",
      rootMidi: 54,
      grain: 0.18,
      gain: 0.68,
      type: "percussion",
    },
  };

  // MAKEUP DE NIVEL (2026-06): los instrumentos MELÓDICOS reales tenían el gain
  // hundido (0.28-0.42, "reducido por penetrantes") mientras synth y percusión van
  // a 0.7-1.0. Como el LEAD melódico es la voz protagonista, TODOS los géneros con
  // sample real (arabic=oud, jazz=rhodes/trumpet, metal=guitarra...) sonaban flojos
  // frente a un theremin/synth. Se sube ~1.85x SOLO los no-percusión (tope 0.85 para
  // no saturar; el limiter del master protege el resto).
  const MELODIC_REAL_GAIN_MAKEUP = 1.85;
  const MELODIC_REAL_GAIN_CEILING = 0.85;
  for (const bankSpec of Object.values(INSTRUMENT_REAL_SAMPLER_BANKS)) {
    if (bankSpec.type === "drums" || bankSpec.type === "percussion") continue;
    bankSpec.gain = Math.min(MELODIC_REAL_GAIN_CEILING, (Number(bankSpec.gain) || 0.4) * MELODIC_REAL_GAIN_MAKEUP);
  }

  // ========== GARAGEBAND_VIRTUAL_INSTRUMENTS ==========
  const GARAGEBAND_VIRTUAL_INSTRUMENTS = {
    // ========== SINTETIZADORES ==========
    alchemy: {
      name: "Alchemy Synth",
      category: "synth",
      icon: "🎛️",
      description: "Sintetizador avanzado con síntesis aditiva, granular, espectral, FM y analógica virtual",
      synthesis: ["additive", "granular", "spectral", "fm", "analog"],
      hasTransformPad: true,
      presets: {
        leads: ["Acid Lead", "Bright Lead", "Detuned Lead", "FM Lead", "Warm Lead"],
        pads: ["Ambient Pad", "Evolving Pad", "Granular Pad", "Spectral Pad", "Warm Pad"],
        bass: ["Analog Bass", "FM Bass", "Sub Bass", "Wobble Bass", "Growl Bass"],
        keys: ["Electric Keys", "Soft Keys", "Crystal Keys", "Vintage Keys"],
        plucks: ["Bell Pluck", "Guitar Pluck", "Harp Pluck", "Synth Pluck"],
        textures: ["Atmosphere", "Cinematic", "Drone", "Noise", "Sweep"]
      }
    },

    retroSynth: {
      name: "Retro Synth",
      category: "synth",
      icon: "🎹",
      description: "Sintetizador con 4 motores: Analog, FM, Wavetable y Sync",
      engines: ["analog", "fm", "table", "sync"],
      presets: {
        analog: ["Classic Saw", "Fat Bass", "Warm Pad", "Pulse Lead"],
        fm: ["DX Keys", "FM Bass", "Glass Bells", "Metallic"],
        table: ["Wave Pad", "Digital Lead", "PWM Strings", "Formant"],
        sync: ["Sync Lead", "Hard Sync", "Vintage Sync", "Screamer"]
      }
    },

    // ========== TECLADOS VINTAGE ==========
    vintageB3: {
      name: "Vintage B3",
      category: "keys",
      icon: "🎹",
      description: "Emulacion de organo Hammond B3 con gabinete Leslie",
      hasDrawbars: true,
      hasLeslie: true,
      presets: ["Gospel", "Jazz", "Rock", "Full Bars", "Ballad", "Percussive", "Mellow"]
    },

    vintageElectricPiano: {
      name: "Vintage Electric Piano",
      category: "keys",
      icon: "🎹",
      description: "Emulacion de Rhodes, Wurlitzer y otros pianos electricos",
      models: ["rhodes", "wurlitzer", "clavinet"],
      presets: {
        rhodes: ["Classic Rhodes", "Bright Rhodes", "Chorus Rhodes", "Phaser Rhodes"],
        wurlitzer: ["Classic Wurly", "Bright Wurly", "Tremolo Wurly"],
        clavinet: ["Funky Clav", "Muted Clav", "Wah Clav"]
      }
    },

    vintageClavinet: {
      name: "Vintage Clav",
      category: "keys",
      icon: "🎹",
      description: "Emulacion del Clavinet Hohner D6",
      pickupPositions: ["both", "upper", "lower"],
      presets: ["Funky", "Muted", "Brilliance", "Soft", "Classic"]
    },

    // ========== DRUMMER ==========
    drummer: {
      name: "Drummer",
      category: "drums",
      icon: "🥁",
      description: "28 bateristas virtuales + 3 percusionistas en 6 generos",
      genres: {
        rock: {
          drummers: ["Kyle", "Anders", "Logan", "Max"],
          kits: ["SoCal", "East Bay", "Stadium", "Vintage"]
        },
        alternative: {
          drummers: ["Finn", "Nikki", "Nicky", "Aidan"],
          kits: ["Brooklyn", "East Bay", "Bluebird", "Retro"]
        },
        songwriter: {
          drummers: ["Jesse", "Macy", "Kristin", "Tyrell"],
          kits: ["Nashville", "Detroit", "Austin", "Motown"]
        },
        rnb: {
          drummers: ["Dez", "Anton", "Leah", "Rose"],
          kits: ["Neo Soul", "Modern R&B", "Vintage Soul", "Trap Soul"]
        },
        electronic: {
          drummers: ["Magnus", "Chiara", "Julius", "Niklas"],
          kits: ["Techno", "House", "EDM", "Dubstep", "Trap"]
        },
        latin: {
          drummers: ["Beto", "Luis", "Rosa"],
          kits: ["Salsa", "Bossa", "Cumbia", "Reggaeton"]
        }
      },
      controls: {
        complexity: { min: 0, max: 1, default: 0.5 },
        loudness: { min: 0, max: 1, default: 0.6 },
        swing: { min: 0, max: 1, default: 0 },
        fillFrequency: { min: 0, max: 1, default: 0.3 }
      },
      pieces: ["kick", "snare", "hihat", "toms", "cymbals", "percussion"]
    },

    // ========== PERCUSIONISTAS ==========
    percussionists: {
      name: "Percussionists",
      category: "percussion",
      icon: "🪘",
      drummers: ["Rodrigo", "Emanuel", "Gabriel"],
      kits: ["Latin Percussion", "World Percussion", "Electronic Perc"]
    }
  };

  // ========== REAL_INSTRUMENT_PRESET_ALIASES ==========
  const REAL_INSTRUMENT_PRESET_ALIASES = {
    guitarelectrica: "guitar-electric",
    guitarelectric: "guitar-electric",
    guitarraspanish: "guitar-spanish",
    guitarraespanola: "guitar-spanish",
    guitarspanish: "guitar-spanish",
    guitarra: "guitar-spanish",
    bajoelectrico: "bass-electric",
    basselectric: "bass-electric",
    bassguitar: "bass-electric",
    bajo: "bass-electric",
    bass: "bass-electric",
    trompeta: "trumpet",
    trumpet: "trumpet",
    trombone: "trombone",
    trombon: "trombone",
    sax: "sax",
    saxo: "sax",
    saxofon: "sax",
    saxophone: "sax",
    tenorsax: "sax",
    pianoacoustic: "piano-acoustic",
    pianoacustico: "piano-acoustic",
    acousticpiano: "piano-acoustic",
    piano: "piano-acoustic",
    organ: "organ",
    organo: "organ",
    hammond: "organ",
    harp: "harp",
    arpa: "harp",
    glass: "glass",
    cp80: "epiano-cp80",
    pianet: "epiano-pianet",
    erhu: "erhu",
    hang: "hang",
    handpan: "hang",
    ocarina: "ocarina",
    jawharp: "jaw-harp",
    arpadeboca: "jaw-harp",
    tubularbells: "tubular-bells",
    campanas: "tubular-bells",
    kalimba: "kalimba",
    clarinet: "clarinet",
    clarinete: "clarinet",
    violin: "violin",
    cello: "cello",
    violoncello: "cello",
    acordeon: "accordion-real",
    accordion: "accordion-real",
    accordionreal: "accordion-real",
  };

  // REAL_INSTRUMENT_PLAY_PRESETS: consolidado en src/config/music-configs.js
  // (fuente única, que ya ganaba por orden de carga). Esta copia era idéntica y
  // muerta → eliminada para que tocar un preset no requiera editar 3 sitios.
  // Ver scripts/audit/find-duplicate-globals.js.

  // ── PULSADOS Y PERCUTIDOS: la nota DECAE, nunca se sostiene en bucle ────────────
  // El motor pone la muestra en LOOP cuando la nota dura más que el sample
  // (trigger-one-shot.js y start-sample-voice.js), salvo que el banco esté marcado
  // `plucked`. Es la diferencia entre un instrumento que sostiene mientras aguantas la
  // tecla (órgano, viento, cuerda con arco) y uno donde el sonido empieza a morir en
  // cuanto lo tocas (una cuerda pulsada, un piano, una campana).
  //
  // El flag existía desde hacía tiempo y sólo lo tenían SEIS bancos, así que todos los
  // demás pulsados entraban en bucle en las notas largas y sonaban "a órgano sostenido"
  // — el propio comentario del motor lo describía. Oído del usuario (2026-07-29): "el
  // final de la nota del lead a veces hace como un efecto alargado forzado". El "a veces"
  // encaja: sólo ocurre cuando la nota pasa de la duración del sample.
  //
  // El criterio para entrar en esta lista es físico, no de gusto: ¿el intérprete puede
  // alargar la nota sin volver a atacarla? Si no puede, va aquí. Por eso NO están el
  // órgano, el acordeón, el armonio, los vientos, la gaita ni la cuerda con arco.
  const BANCOS_PULSADOS = [
    // Cuerda pulsada
    'psaltery', 'guitar-classical', 'guitar-spanish',
    'guitar-electric', 'guitar-electric-clean', 'guitar-electric-jazz',
    'bass-electric', 'bass-electric-slap', 'bass-electric-muted',
    'upright-bass',              // el banco es PIZZICATO (build-upright-bass-split.py)
    'violin-pizz',               // pizzicato por definición
    'folk-harp', 'harp', 'kalimba', 'ukulele', 'oud', 'saz', 'qanun', 'dantranh',
    'gayageum',                  // 2026-11-09: cítara coreana, pulsada
    // Percutidos con decaimiento
    'piano-acoustic', 'rhodes', 'fm-piano',
    'marimba', 'xylophone', 'vibraphone',
    'glass', 'tubular-bells',    // una campana no se sostiene: se deja morir
    'saron-pelog', 'gangsa',     // 2026-11-09: metalófonos de gamelan, golpe y cola larga
    'timpani',
    // ── TANDA 2026-08-13 (oído: "todos los instrumentos suenan como estirados"). El
    // catálogo creció y estos quedaron fuera de la lista: sus notas largas entraban en
    // BUCLE (el estirón literal). Mismo criterio físico de arriba.
    'sitar',                     // cuerda pulsada (las simpáticas resuenan, pero no se re-alarga)
    'banjo', 'guitar-flamenca',  // pulsadas — la flamenca es el acompañamiento nuevo de acustico
    'musicbox', 'celesta', 'clavinet',   // percutidos con decaimiento
    'epiano-cp80', 'epiano-pianet', 'hang', 'jaw-harp',   // 2026-09-07: percutidos/pulsados nuevos
    'juno-stab',                         // 2026-10-14: el stab muere solo (1 s); estirarlo sería un pad roto
    'cello-spic', 'violin-spic',         // spiccato: el arco GOLPEA y la nota muere
    // percusiones de mano que a veces suenan por ruta melódica (industrial-perc/idioms)
    'bongo', 'conga', 'darbuka', 'djembe', 'framedrum', 'pandeireta',
    'metal-perc', 'txalaparta', 'txalaparta-piedra', 'txalaparta-hierro', 'txalaparta-hielo', 'tapa-de-madera', 'finger-cymbals', 'taller', 'percusion-asia', 'raspado-de-cuerda', 'ruidos-de-guitarra',
  ];
  // (PLUCKED_EXTRA, el A/B de esta tanda de 28 bancos: knob retirado el 2026-10-13 (sin tocar en 30+ días; la historia de git guarda la otra rama).)
  for (const clave of BANCOS_PULSADOS) {
      if (INSTRUMENT_REAL_SAMPLER_BANKS[clave]) INSTRUMENT_REAL_SAMPLER_BANKS[clave].plucked = true;
    }

  // Exports
  window.INSTRUMENT_REAL_SAMPLER_BANKS = INSTRUMENT_REAL_SAMPLER_BANKS;
  window.GARAGEBAND_VIRTUAL_INSTRUMENTS = GARAGEBAND_VIRTUAL_INSTRUMENTS;
  window.REAL_INSTRUMENT_PRESET_ALIASES = REAL_INSTRUMENT_PRESET_ALIASES;
  // REAL_INSTRUMENT_PLAY_PRESETS ya no se exporta aquí (consolidado en music-configs.js).

  console.log('[InstrumentsReal] Módulo cargado (3 constantes)');
})();
