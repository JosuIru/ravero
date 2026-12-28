/**
 * TABLAS DE LA BANDA — el material del que se compone: riffs, estructuras, patrones de
 * batería, fills y plantillas de frase.
 * ============================================================================
 * SALEN de `band-composer.js` el 2026-09-21. Ese archivo tenía 4.279 líneas y **el 49 % eran
 * DATOS**: RIFF_TEMPLATES sola ocupaba 729. Mezclar el material con las reglas que lo usan
 * engorda el archivo sin que crezca la lógica — y luego el guardián de tamaño acusa al
 * compositor de lo que en realidad es un catálogo.
 *
 * Son LITERALES PUROS, comprobado con parser: ni una llamada, ni una referencia a nada de
 * fuera. Por eso se pueden mover sin tocar una sola línea de las reglas: `band-composer.js`
 * las recupera con una desestructuración de `window.BandComposerData` y todos sus usos
 * siguen escritos igual. (CHORD_PROGRESSIONS se queda: llama a `conDominantes()`.)
 *
 * CARGA ANTES que band-composer.js — está en el manifest en ese orden, y check:load-order
 * lo vigila.
 */
(function() {
  'use strict';

  const SONG_STRUCTURES = {
    // ROCK — el ÓRGANO/PAD DE RELLENO ENTRA (2026-07-25). El blueprint de la familia rock
    // crea 4 capas y dice de la última: "Organ/Keys — 4ª capa (relleno): rellena el espectro,
    // menos vacío". Pero esta tabla no nombraba los roles 'keys' ni 'pad' en NINGUNA sección
    // → resolveTrackVolumes les daba 0 en las 31 fronteras medidas y la intención nunca se
    // cumplía: se COMPONÍAN sus notas (95 en keys en un snapshot) para no sonar jamás. Lo
    // único que los colaba eran resurrecciones accidentales de la siembra (parpadeo de 1-2
    // compases), ya corregido en seed-mix-profile.js.
    // Dosis conservadora: keys en verso/estribillo/puente y pad SOLO en estribillo (el
    // momento pleno). Intro y outro se quedan a batería+bajo — su escasez es deliberada y
    // es la que da el contraste. Ambos son ACCOMPANIMENT_ROLES → entran ya atenuados
    // (×0.82, y ×CHORUS_PAD_DUCK más en el estribillo), por debajo del solista.
    // REVERTIR A OÍDO: si enturbia o tapa las guitarras, quitar "keys"/"pad" de estas listas.
    rock: [
      { section: "intro", bars: 4, energy: 0.5, instruments: ["drums", "bass"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys"] },
      { section: "chorus", bars: 8, energy: 0.85, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys"] },
      { section: "chorus", bars: 8, energy: 0.85, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      // EL PUENTE ES EL VALLE (2026-09-23, lector `dramaturgia`: SIN-RESPIRO, ningún bloque bajaba del
      // 85 % del más lleno). Breakdown clásico antes del último estribillo —el que además modula—: la
      // rítmica se calla y quedan órgano, solista, bajo y batería. Solo aquí: los versos se quedan
      // llenos, que "las bandas suenan vacías" (09-18) fue por adelgazarlos.
      { section: "bridge", bars: 8, energy: 0.62, instruments: ["drums", "bass", "guitar-lead", "keys"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "outro", bars: 4, energy: 0.4, instruments: ["drums", "bass"] },
    ],
    // JAZZ - forma de estándar: cabeza (AABA) → solos → cabeza out. Sin guitarras rock;
    // piano (keys) + contrabajo + viento solista. Antes jazz caía a la estructura de rock.
    jazz: [
      { section: "intro", bars: 4, energy: 0.4, instruments: ["drums", "bass", "keys"] },
      // LOS METALES TOCAN EL TEMA, NO LOS SOLOS (2026-08-10). jazz declaraba `brass` en su mapa
      // de instrumentos y esta estructura tenía CERO secciones con horns, así que el canal
      // pasaba la vida entera a fader 0: pista compuesta y jamás oída. Y encima declaraba
      // `sax`, que es lo que ya suena por `guitar_lead` — habría sido un tercer saxo.
      // El reparto es el del hard bop: el TEMA lo tocan los dos vientos juntos (exposición,
      // puente y vuelta al tema) y en el SOLO se calla la trompeta para dejar al solista.
      { section: "verse", bars: 8, energy: 0.55, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm", "horns"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm"] },
      { section: "bridge", bars: 8, energy: 0.7, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm", "horns"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm"] },
      { section: "solo", bars: 16, energy: 0.82, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm"] },
      // `vueltaAlTema` (2026-12-28, censo de 6 canciones: jazz.brass mudo 19-27 compases en el último verso, 6 de 6): el
      // plan de arreglo trae DOS versos (tema · solo · tema) y el segundo cogía la plantilla del SEGUNDO verso de aquí
      // (la segunda A, sin trompeta): la vuelta al tema que esta nota describe a dos vientos no llegaba a sonar nunca.
      { section: "verse", bars: 8, energy: 0.62, vueltaAlTema: true, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm", "horns"] },
      { section: "outro", bars: 4, energy: 0.4, instruments: ["drums", "bass", "keys"] },
    ],
    punk: [
      { section: "intro", bars: 2, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm"] },
      // Verso de trío puro (2026-09-01): keys era la única voz sostenida del verso y
      // tapaba el idioma; ahora es gesto de estribillo, como el lead.
      { section: "verse", bars: 8, energy: 0.75, instruments: ["drums", "bass", "guitar-rhythm"] },
      { section: "chorus", bars: 4, energy: 0.95, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      // Verso de trío puro (2026-09-01): keys era la única voz sostenida del verso y
      // tapaba el idioma; ahora es gesto de estribillo, como el lead.
      { section: "verse", bars: 8, energy: 0.75, instruments: ["drums", "bass", "guitar-rhythm"] },
      { section: "chorus", bars: 4, energy: 0.95, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      // EL PUENTE VUELVE AL TRÍO (2026-10-01): sin plantilla heredaba el estribillo entero (18
      // notas por compás contra 20). Aquí se quitan el solista, las teclas y el colchón y queda la
      // banda del verso; NO el bajo y la batería solos del breakdown, que a ocho compases es el
      // "vacío, sin ganas" del 09-07.
      { section: "bridge", bars: 2, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm"] },
      { section: "breakdown", bars: 2, energy: 0.25, instruments: ["bass", "drums"] },
      { section: "build", bars: 2, energy: 0.8, instruments: ["bass", "drums"] },
      { section: "chorus", bars: 8, energy: 1.0, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "outro", bars: 2, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm"] },
    ],
    // ORGAN = el bubble (2026-09-01): escritor (BubbleOrgan), mapeo y blueprint existían
    // desde el 08-24 pero NINGUNA fila lo nombraba — la textura que define el reggae
    // estaba muda (sonda de voces: organ 0 disparos). El dub y los extremos siguen
    // desnudos a propósito: el bubble entra con la banda, no con el esqueleto.
    // COUNTRY / GOSPEL / RNB (2026-09-07). Eran géneros de banda SIN estructura propia: caían a
    // la de rock, cuyas secciones nombran guitar-rhythm/guitar-lead/keys, y la orquestación
    // silenciaba todo lo demás. Ficha: country con chords (acústica de acero, 414 notas) y
    // strings (fiddle) a fader 0; gospel con chords (piano a dos manos, 488 notas), horns y
    // strings a 0. "Suena a cualquier cosa menos a country: ni percusión ni cuerda".
    country: [
      { section: "intro", bars: 4, energy: 0.45, instruments: ["drums", "bass", "chords"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "chords", "strings", "instrument", "organ-pad"] },
      { section: "chorus", bars: 8, energy: 0.75, instruments: ["drums", "bass", "chords", "strings", "instrument", "organ-pad", "lead"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "chords", "strings", "instrument", "organ-pad"] },
      { section: "chorus", bars: 8, energy: 0.75, instruments: ["drums", "bass", "chords", "strings", "instrument", "organ-pad", "lead"] },
      { section: "bridge", bars: 8, energy: 0.65, instruments: ["drums", "bass", "chords", "strings", "lead"] },   // el solo de fiddle/Telecaster
      { section: "chorus", bars: 8, energy: 0.8, instruments: ["drums", "bass", "chords", "strings", "instrument", "organ-pad", "lead"] },
      { section: "outro", bars: 4, energy: 0.4, instruments: ["drums", "bass", "chords", "strings"] },
    ],
    gospel: [
      { section: "intro", bars: 4, energy: 0.4, instruments: ["organ-pad", "chords"] },              // el órgano y el piano abren, sin batería
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "chords", "organ-pad", "strings"] },
      { section: "chorus", bars: 8, energy: 0.8, instruments: ["drums", "bass", "chords", "organ-pad", "strings", "horns", "lead"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "chords", "organ-pad", "strings"] },
      { section: "chorus", bars: 8, energy: 0.8, instruments: ["drums", "bass", "chords", "organ-pad", "strings", "horns", "lead"] },
      { section: "bridge", bars: 8, energy: 0.55, instruments: ["chords", "organ-pad", "strings", "lead"] },       // el respiro: sin batería
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "chords", "organ-pad", "strings", "horns", "lead"] },   // el shout
      { section: "outro", bars: 4, energy: 0.45, instruments: ["chords", "organ-pad"] },
    ],
    rnb: [
      { section: "intro", bars: 4, energy: 0.45, instruments: ["drums", "bass", "chords"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "chords", "keys", "organ-pad"] },
      { section: "chorus", bars: 8, energy: 0.75, instruments: ["drums", "bass", "chords", "keys", "organ-pad", "strings", "lead", "horns"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "chords", "keys", "organ-pad"] },
      { section: "chorus", bars: 8, energy: 0.75, instruments: ["drums", "bass", "chords", "keys", "organ-pad", "strings", "lead", "horns"] },
      // horns (2026-09-07, ficha: brass componía 242-305 notas a fader 0 porque ninguna sección lo
      // nombraba): metales de sección en estribillos y puente, el arreglo quiet-storm con cuerpo.
      { section: "bridge", bars: 8, energy: 0.6, instruments: ["drums", "bass", "chords", "organ-pad", "strings", "horns"] },
      { section: "chorus", bars: 8, energy: 0.8, instruments: ["drums", "bass", "chords", "keys", "organ-pad", "strings", "lead", "horns"] },
      { section: "outro", bars: 4, energy: 0.4, instruments: ["chords", "organ-pad"] },
    ],
    reggae: [
      // LA INTRO YA ES REGGAE (2026-09-11, el usuario: "las intros parece que están ensayando más que tocando
      // reggae"). Con solo batería y bajo, un one-drop —nada en el 1, bombo y caja en el 3— sonaba a prueba de
      // sonido: lo que dice "reggae" desde el compás 1 es el SKANK en el contratiempo y el BUBBLE del órgano.
      // Entran ya; teclas, colchón, solista y metales siguen reservados para el verso y el coro.
      { section: "intro", bars: 4, energy: 0.4, instruments: ["drums", "bass", "guitar-rhythm", "organ"] },
      // verse y chorus difieren SOLO en horns, a propósito: el verso lleva el cuerpo (skank,
      // bubble, colchón, licks) y los metales entran en el coro (guardián de gemelas: consciente).
      { section: "verse", bars: 8, energy: 0.55, instruments: ["drums", "bass", "guitar-rhythm", "keys", "organ", "chords", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ", "chords", "guitar-lead"] },
      { section: "verse", bars: 8, energy: 0.55, instruments: ["drums", "bass", "guitar-rhythm", "keys", "organ", "chords", "guitar-lead"] },
      // EL DUB NO ES EL PICO (2026-09-06, informe del usuario en steppers: "capas por fase:
      // peak 4,7 [bass 1.0]" — teclas, skank, órgano y metales a 0 justo en el clímax). Con
      // intro 4 + verse 8 + chorus 8 + verse 8 + chorus 8 = 36, el dub caía en los compases
      // 36-44, que son el PEAK del reloj macro (0,50-0,72 de 64): el pico del tema sonaba con
      // bajo y batería solos, y el usuario lo oía como "sin ganas, pobre". Ahora el pico lleva
      // dos coros seguidos y el dub cae en 44-52, donde el reloj macro pone el BREAK.
      { section: "chorus", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ", "chords", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.78, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ", "chords", "guitar-lead"] },
      { section: "dub", bars: 8, energy: 0.45, instruments: ["drums", "bass"] },
      { section: "chorus", bars: 8, energy: 0.75, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ", "chords", "guitar-lead"] },
      { section: "outro", bars: 4, energy: 0.35, instruments: ["drums", "bass"] },
    ],
    ska: [
      { section: "intro", bars: 4, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm"] },
      // horns TAMBIÉN en los versos (2026-08-04, oído: "las trompetas ahí andan" — 20
      // compases de verse sin un solo stab era más monacal que el ska jamaicano de los 60, que mete
      // respuestas de metales entre frases también en las estrofas). El CONTENIDO sigue
      // siendo el de verse (respuestas escasas, no el tema del chorus): aquí solo se abre
      // el fader; la densidad la decide el generador por sección, como siempre.
      { section: "verse", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ"] },
      { section: "chorus", bars: 8, energy: 0.85, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ"] },
      { section: "verse", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ"] },
      { section: "chorus", bars: 8, energy: 0.85, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ"] },
      { section: "bridge", bars: 8, energy: 0.6, instruments: ["drums", "bass", "horns"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns", "organ"] },
      { section: "outro", bars: 4, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm"] },
    ],
    // EL HAMMOND DESCANSA EN EL VERSO (2026-09-01). Tras el reparto en franjas seguían
    // conviviendo 4 voces melódicas en ~48 semitonos: lo que queda de amontonamiento es
    // intrínseco y se cura CALLANDO a alguien por sección, no repartiendo más registro.
    // Candidato: keys (Hammond, 62-74) — el chug y el bajo son el idioma y no se tocan.
    // Verso sin órgano = el chug respira; el Hammond pasa a ser gesto de estribillo.
    // Sin guitar-rhythm2: ningún blueprint crea esa pista, así que declararla era un
    // descarte silencioso (2026-09-01). Si algún día se quiere doble rítmica, primero
    // hay que crear la pista en composer-track-blueprints (y KNOWN_BLUEPRINT_TRACKS).
    metal: [
      { section: "intro", bars: 4, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm"] },
      { section: "verse", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "verse", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      // El solo es el lead sobre el chug: el órgano también calla aquí.
      { section: "solo", bars: 8, energy: 0.85, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "breakdown", bars: 4, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm"] },
      // EL PUENTE ES EL BREAKDOWN (2026-10-01). El plan de arreglo de metal nombra "Bridge", esta
      // tabla solo tenía "breakdown" y un nombre sin plantilla hereda la sección MÁS LLENA: el
      // puente sonaba como un estribillo (3,5 voces en los dos, batería 28 contra 31 golpes) y no
      // había valle antes del último. Con nombre propio es lo que es en el género: el chug solo,
      // sin solista ni teclas — el mismo criterio que el puente de rock del 09-23.
      { section: "bridge", bars: 4, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 1.0, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "outro", bars: 4, energy: 0.4, instruments: ["drums", "bass"] },
    ],
    // FUNK ROCK - Dinámico con secciones funk y rock
    funkrock: [
      { section: "intro", bars: 4, energy: 0.6, instruments: ["drums", "bass"] },
      { section: "verse", bars: 8, energy: 0.65, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys"] },
      { section: "prechorus", bars: 4, energy: 0.75, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "organ-pad", "horns"] },
      { section: "verse", bars: 8, energy: 0.65, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys"] },
      { section: "prechorus", bars: 4, energy: 0.75, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "organ-pad", "horns"] },
      { section: "bridge", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "keys"] },
      { section: "solo", bars: 8, energy: 0.85, instruments: ["drums", "bass", "guitar-lead", "keys"] },
      { section: "chorus", bars: 8, energy: 0.95, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "organ-pad", "horns"] },
      { section: "outro", bars: 4, energy: 0.5, instruments: ["drums", "bass"] },
    ],
    // GRUNGE - Soft/Loud dinámico característico
    grunge: [
      { section: "intro", bars: 4, energy: 0.4, instruments: ["drums", "bass"] },
      // Soft/loud de verdad (2026-09-01): verso limpio sin keys; el órgano entra con la
      // pared del estribillo. El bridge ya era el hueco y no se toca.
      { section: "verse", bars: 8, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.95, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      // Soft/loud de verdad (2026-09-01): verso limpio sin keys; el órgano entra con la
      // pared del estribillo. El bridge ya era el hueco y no se toca.
      { section: "verse", bars: 8, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.95, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "bridge", bars: 8, energy: 0.35, instruments: ["guitar-rhythm", "keys"] },
      { section: "solo", bars: 8, energy: 0.8, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys"] },
      { section: "chorus", bars: 8, energy: 1.0, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "outro", bars: 4, energy: 0.3, instruments: ["drums", "bass"] },
    ],
    // BLUES - 12-bar structure
    blues: [
      { section: "intro", bars: 4, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm"] },
      { section: "verse", bars: 12, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys"] },
      // EL SAXO SONABA EN 1 DE 6 SECCIONES (2026-08-10). El mapa de instrumentos declara
      // `brass: "sax"` para blues con el comentario "el blues de sección (jump, Chicago) lleva
      // el saxo al frente"… y esta estructura solo metía `horns` en el solo. Como es esta tabla
      // la que decide qué pistas reciben volumen (SectionOrchestration traduce horns→brass), el
      // canal pasaba el 100 % del tiempo medido a fader 0: pista compuesta y nunca oída.
      // En un blues de sección los vientos RESPONDEN a la voz en los verses, no solo en el solo.
      // Entran en los dos verses de más energía; el primero se queda limpio para que la entrada
      // construya, y intro/outro siguen a guitarra y ritmo.
      { section: "verse", bars: 12, energy: 0.65, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "horns"] },
      { section: "solo", bars: 12, energy: 0.75, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "horns"] },
      { section: "verse", bars: 12, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "horns"] },
      { section: "outro", bars: 4, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm"] },
    ],
    // POP - Verso/Coro/Bridge estándar, 4 min aprox, chorus dominante
    pop: [
      { section: "intro", bars: 4, energy: 0.55, instruments: ["drums", "bass", "guitar-rhythm"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "chords"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "chords", "strings"] },
      { section: "verse", bars: 8, energy: 0.65, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "chords"] },
      { section: "chorus", bars: 8, energy: 0.95, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "chords", "strings"] },
      { section: "bridge", bars: 8, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm", "keys", "chords", "strings"] },
      { section: "chorus", bars: 8, energy: 1.0, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "chords", "strings"] },
      { section: "outro", bars: 4, energy: 0.4, instruments: ["drums", "bass"] },
    ],
    // HARDROCK - Classic rock con solos, mid-tempo con punch
    hardrock: [
      { section: "intro", bars: 4, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm"] },
      // Entrada progresiva del Hammond (2026-09-01): primer verso sin keys, segundo con
      // él — el patrón de entrada por verses que ya usan blues y salsa.
      { section: "verse", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "verse", bars: 8, energy: 0.7, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys"] },
      { section: "chorus", bars: 8, energy: 0.9, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "solo", bars: 16, energy: 0.85, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys"] },
      { section: "bridge", bars: 8, energy: 0.75, instruments: ["drums", "bass", "guitar-rhythm", "keys"] },
      { section: "chorus", bars: 8, energy: 1.0, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "keys", "pad"] },
      { section: "outro", bars: 4, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm"] },
    ],
    // SALSA - combo: piano (keys) + bajo tumbao + viento solista (guitar-lead) + metales. Sin guitarra rítmica rock.
    salsa: [
      // CUERDA de charanga (strings=violines): 2º verso sutil → chorus → solo/último
      // chorus plenos (arco orquestal; pedido a oído "más cuerda en salsa").
      // METALES EN TODA LA CANCIÓN (2026-09-30, el usuario: "salsa más metales"). Solo sonaban en
      // chorus y solo (medido: 0 de 8 compases en la intro, 0 de 24 en los versos). La salsa ABRE con la
      // sección de metales, en el verso hace moñas entre las frases del pregón (el director les da
      // 'responde': pocas notas y en la segunda mitad del compás) y cierra con ellos.
      { section: "intro", bars: 4, energy: 0.5, instruments: ["drums", "bass", "keys", "horns"] },
      { section: "verse", bars: 8, energy: 0.6, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 0.88, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings", "guitar-rhythm"] },
      { section: "verse", bars: 8, energy: 0.66, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 0.92, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings", "guitar-rhythm"] },
      { section: "solo", bars: 16, energy: 0.96, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 1.0, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings", "guitar-rhythm"] },
      { section: "outro", bars: 4, energy: 0.6, instruments: ["drums", "bass", "keys", "horns"] },
    ],
    // LATIN - como salsa pero energías 0.05 más bajas. Sin guitarra rítmica rock.
    latin: [
      { section: "intro", bars: 4, energy: 0.45, instruments: ["drums", "bass", "keys"] },
      { section: "verse", bars: 8, energy: 0.55, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 0.83, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "guitar-rhythm", "strings"] },
      { section: "verse", bars: 8, energy: 0.61, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 0.87, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "guitar-rhythm", "strings"] },
      { section: "solo", bars: 16, energy: 0.91, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 0.95, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "guitar-rhythm", "strings"] },
      { section: "outro", bars: 4, energy: 0.55, instruments: ["drums", "bass", "keys"] },
    ],
    // BOSSA NOVA - SÍ usa guitarra rítmica (nylon/spanish). Viento solista suave.
    // VIOLÃO Y PIANO SE ALTERNAN (2026-09-11, barrido de fichas + decisión del usuario "sí, que se alternen por
    // secciones"): los dos acompañaban a la vez en el mismo registro (violão 45-64, piano 48-67) y chocaban
    // Mi contra Fa 22 veces por ficha — la séptima mayor de uno contra la fundamental del otro. En la bossa real
    // acompaña uno: el violão sostiene intro, versos, puente y outro; el piano entra con el estribillo y le da
    // el cambio de color que antes no tenía.
    bossanova: [
      { section: "intro", bars: 4, energy: 0.4, instruments: ["drums", "bass", "guitar-rhythm"] },
      { section: "verse", bars: 8, energy: 0.5, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.62, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings"] },
      { section: "verse", bars: 8, energy: 0.55, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.66, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings"] },
      { section: "bridge", bars: 8, energy: 0.6, instruments: ["drums", "bass", "guitar-rhythm", "guitar-lead", "strings"] },
      // Chorus FINAL tras el puente: era el único género de banda anti-climático
      // (terminaba desinflándose bridge→outro sin retorno). Suave pero pico (0.72).
      { section: "chorus", bars: 8, energy: 0.72, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings"] },
      { section: "outro", bars: 4, energy: 0.4, instruments: ["drums", "bass", "guitar-rhythm"] },
    ],
    // SOUL - keys (rhodes) + bajo + viento solista + metales. Sin guitarra rítmica rock.
    soul: [
      // CUERDA (strings) Motown: entra en el 2º verso (sutil), se queda en los
      // chorus y protagoniza el bridge — arco orquestal clásico del soul, y da
      // el "lift" de estribillo (cada chorus suma una capa más que el verso).
      { section: "intro", bars: 4, energy: 0.45, instruments: ["drums", "bass", "keys"] },
      { section: "verse", bars: 8, energy: 0.58, instruments: ["drums", "bass", "keys", "guitar-lead", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 0.8, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings", "guitar-rhythm"] },
      { section: "verse", bars: 8, energy: 0.62, instruments: ["drums", "bass", "keys", "guitar-lead", "strings", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 0.86, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings", "guitar-rhythm"] },
      { section: "bridge", bars: 8, energy: 0.7, instruments: ["drums", "bass", "keys", "horns", "strings", "guitar-rhythm"] },
      { section: "chorus", bars: 8, energy: 0.92, instruments: ["drums", "bass", "keys", "guitar-lead", "horns", "strings", "guitar-rhythm"] },
      { section: "outro", bars: 4, energy: 0.5, instruments: ["drums", "bass", "keys", "strings"] },
    ],
    funk: [
      { section: "intro", bars: 4, energy: 0.55, instruments: ["drums", "bass", "guitar-rhythm", "keys"] },
      { section: "verse", bars: 8, energy: 0.70, instruments: ["drums", "bass", "guitar-rhythm", "keys", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.85, instruments: ["drums", "bass", "guitar-rhythm", "keys", "guitar-lead", "horns"] },
      { section: "verse", bars: 8, energy: 0.72, instruments: ["drums", "bass", "guitar-rhythm", "keys", "guitar-lead"] },
      { section: "chorus", bars: 8, energy: 0.90, instruments: ["drums", "bass", "guitar-rhythm", "keys", "guitar-lead", "horns"] },
      { section: "bridge", bars: 8, energy: 0.78, instruments: ["drums", "bass", "guitar-rhythm", "keys", "horns"] },
      { section: "chorus", bars: 8, energy: 0.95, instruments: ["drums", "bass", "guitar-rhythm", "keys", "guitar-lead", "horns"] },
      { section: "outro", bars: 4, energy: 0.50, instruments: ["drums", "bass", "guitar-rhythm", "keys"] },
    ],
  };

  const RIFF_TEMPLATES = {
    // ============================================
    // SALSA / LATIN - mambos y moñas de TROMPETA (melódicos, NO power-chords).
    // Antes salsa/latin no tenían riffs propios → caían a RIFF_TEMPLATES.rock, y en el
    // verso el lead doblaba un riff rock de baja densidad que oscilaba entre 2-3 notas
    // ("la trompeta toca como si fueran solo dos notas"). Estos son figuras sincopadas
    // con arpegios y escalas idiomáticas (6-8 alturas distintas) sobre un bajo tumbao.
    // ============================================
    // Bajos TUMBAO variados (antes los 6 templates de salsa/latin repetían UN bajo idéntico
    // → si fallaba la ruta tumbao viva, el fallback sonaba clavado). Tres figuras: B1 root-5ª
    // on-beat, B2 anticipado (entra en el 2-and, idioma del tumbao), B3 con paso a la 4ª.
    // ============================================
    // JAZZ / SOUL / FUNK / BOSSANOVA — bajos idiomáticos. Antes NO tenían entrada → caían a
    // RIFF_TEMPLATES.rock y el BAJO tocaba plantillas de rock (getGuitarRiff veta la guitarra
    // de jazz, pero getBassRiff no vetaba nada). Walking (jazz), Motown sincopado (soul),
    // "the One" con octava (funk) y root-5ª con anticipación (bossa).
    // ============================================
    jazz: [
      { guitar: [null, null, 4, null, null, null, null, 7, null, null, null, null, 11, null, null, null],
        bass:   [0, null, null, null, 4, null, null, null, 7, null, null, null, 9, null, null, null], name: "walkingUp" },
      { guitar: [null, null, null, 7, null, null, null, null, null, 4, null, null, null, null, null, null],
        bass:   [12, null, null, null, 9, null, null, null, 7, null, null, null, 4, null, null, null], name: "walkingDown" },
      { guitar: [null, 4, null, null, null, null, 7, null, null, null, null, 9, null, null, null, null],
        bass:   [0, null, null, null, 7, null, null, null, 9, null, null, null, 11, null, null, null], name: "walkingChroma" },
    ],
    soul: [
      { guitar: [null, null, 4, null, null, null, null, null, null, null, 7, null, null, null, null, null],
        bass:   [0, null, null, 7, null, null, 0, null, 10, null, 7, null, 0, null, null, null], name: "motown" },
      { guitar: [null, null, null, null, 7, null, null, null, null, null, null, null, 4, null, null, null],
        bass:   [0, null, 0, null, null, 7, null, null, 0, null, null, 10, null, 7, null, null], name: "motownSincopado" },
    ],
    funk: [
      { guitar: [null, null, 10, null, null, null, 10, null, null, null, 10, null, null, null, null, null],
        bass:   [0, null, 0, null, null, null, 12, null, null, 0, null, 10, null, 0, null, null], name: "theOne" },
      { guitar: [null, 10, null, null, null, 10, null, null, null, null, null, 10, null, null, null, null],
        bass:   [0, null, null, 0, null, 12, null, null, 0, null, 0, null, 10, null, 7, null], name: "octavePop" },
    ],
    bossanova: [
      { guitar: [null, null, 4, null, null, null, 7, null, null, null, 4, null, null, null, null, null],
        bass:   [0, null, null, null, null, null, 7, null, 0, null, null, null, null, null, 7, null], name: "bossaBase" },
      { guitar: [null, null, null, 7, null, null, null, null, null, null, null, 4, null, null, null, null],
        bass:   [0, null, null, null, null, null, 7, null, null, 0, null, null, null, null, 7, null], name: "bossaAnticipada" },
    ],
    salsa: [
      { guitar: [0, null, 4, 7, null, 9, null, 7, 12, null, 9, 7, null, 5, 4, null],
        bass:   [0, null, null, null, 7, null, 0, null, null, null, 7, null, null, null, 0, null], name: "mamboUp" },
      { guitar: [12, null, 10, 9, null, 7, 9, null, 7, null, 5, 4, null, 2, null, 0],
        bass:   [null, null, 0, null, null, null, 7, null, null, null, 0, null, null, null, 7, null], name: "monaDown" },
      { guitar: [7, null, 9, 7, null, 4, null, 7, 9, null, 12, null, 9, 7, 4, null],
        bass:   [0, null, null, 7, null, null, 0, null, 5, null, null, 7, null, null, 0, null], name: "repique" },
      { guitar: [0, 2, 4, null, 5, 7, null, 9, 7, null, 5, 4, 2, null, 0, null],
        bass:   [0, null, null, null, 7, null, 0, null, null, null, 7, null, null, null, 0, null], name: "escalaMambo" },
    ],
    // LATIN ampliado de 2 → 6 contornos idiomáticos distintos (arpegios, cascadas, guajira,
    // son, descarga): antes solo 2 plantillas → el riff/lead alternaba entre 2 figuras fijas
    // por módulo-2 ("siempre la misma"). 6-8 alturas distintas cada uno, sobre bajos variados.
    latin: [
      { guitar: [0, null, null, 4, null, 7, null, null, 9, null, 7, null, null, 4, null, 0],
        bass:   [0, null, null, null, 7, null, 0, null, null, null, 7, null, null, null, 0, null], name: "latinArp" },
      { guitar: [7, null, 9, null, 12, null, 9, 7, null, 5, null, 7, null, 4, 2, null],
        bass:   [null, null, 0, null, null, null, 7, null, null, null, 0, null, null, null, 7, null], name: "latinMona" },
      { guitar: [12, null, 9, null, 7, null, 5, 4, null, 7, null, 9, null, 7, null, 4],
        bass:   [0, null, null, 7, null, null, 0, null, 5, null, null, 7, null, null, 0, null], name: "latinCascada" },
      { guitar: [0, null, 2, 4, null, 5, 7, null, 5, 4, null, 2, 0, null, null, 7],
        bass:   [0, null, null, null, 7, null, 0, null, null, null, 7, null, null, null, 0, null], name: "latinGuajira" },
      { guitar: [4, null, 7, null, 9, 7, null, 4, null, 2, null, 0, 2, null, 4, null],
        bass:   [null, null, 0, null, null, null, 7, null, null, null, 0, null, null, null, 7, null], name: "latinSon" },
      { guitar: [9, null, 7, null, 5, 4, null, 7, null, 9, null, 12, null, 9, 7, null],
        bass:   [0, null, null, 7, null, null, 0, null, 5, null, null, 7, null, null, 0, null], name: "latinDescarga" },
    ],
    // ============================================
    // ROCK - Gran variedad de estilos
    // ============================================
    rock: [
      // Riffs PROPIOS (2026-10-16): sin plantillas de canciones de terceros (ver docs/AUDITORIA-GENERAL-2026-10-16.md §2.3). Vocabulario de rock —pentatónica, mixolidio, octavas, cromatismo—, no citas.
      // pedal en la raíz con la séptima de respuesta — verso, 6 golpes
      {
        guitar: [0, null, null, 0, null, null, 10, null, 0, null, null, 0, null, 5, null, null],
        bass:   [0, null, null, 0, null, null, null, null, 0, null, null, 0, null, 5, null, null],
        name: "pedalSeptima"
      },
      // subida por la pentatónica que vuelve a caer — estribillo, denso
      {
        guitar: [0, null, 0, 3, null, 5, null, 5, 7, null, 7, null, 10, null, 7, 5],
        bass:   [0, null, null, 0, null, null, 5, null, 7, null, null, 7, null, null, 5, null],
        name: "subidaYCaida"
      },
      // pregunta arriba, respuesta en el grave (una 7ª menor por debajo)
      {
        guitar: [7, null, 5, null, 7, null, null, null, 0, null, -2, null, 0, null, null, null],
        bass:   [0, null, null, null, 0, null, null, null, 0, null, -2, null, 0, null, null, null],
        name: "preguntaGrave"
      },
      // arpegio abierto de quinta y octava con la 7ª como pasaje
      {
        guitar: [0, null, 7, null, 12, null, 7, null, 10, null, 5, null, 7, null, 3, null],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 3, null, null, null],
        name: "arpegioAbierto"
      },
      // empuje de octavas a corcheas con síncopa al final del compás
      {
        guitar: [0, null, 12, null, 0, 0, null, 12, null, 0, null, 12, 0, null, 10, null],
        bass:   [0, null, null, null, 0, null, null, 0, null, 0, null, null, 0, null, null, null],
        name: "empujeOctavas"
      },
      // mixolidio claro: 3ª mayor y 6ª, el rock con sol
      {
        guitar: [0, null, null, 4, null, null, 7, null, 9, null, 7, null, 4, null, 2, null],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 7, null, null, null],
        name: "mixolidioClaro"
      },
      // dos golpes y aire — intro y outro
      {
        guitar: [0, null, null, null, null, null, 0, null, null, null, 5, null, null, null, null, null],
        bass:   [0, null, null, null, null, null, 0, null, null, null, 5, null, null, null, null, null],
        name: "dosGolpesAire"
      },
      // bajada cromática de la 7ª a la 5ª — puente y vuelta
      {
        guitar: [0, null, 0, null, 10, null, 9, null, 8, null, 7, null, null, null, null, null],
        bass:   [0, null, null, null, 10, null, 9, null, 8, null, 7, null, null, null, null, null],
        name: "bajadaCromatica"
      },
    ],
    // ============================================
    // PUNK - Desde clásico hasta hardcore español
    // ============================================
    punk: [
      // === PUNK CLÁSICO ===
      // Punk de downstrokes constantes - corcheas sin respirar
      {
        guitar: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        bass:   [0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null],
        name: "punkCorcheasSinTregua"
      },
      // Punk británico - power chords con pausa
      {
        guitar: [0, 0, 0, 0, null, null, 5, 5, 5, 5, null, null, 7, 7, 5, 5],
        bass:   [0, null, 0, null, null, null, 5, null, 5, null, null, null, 7, null, 5, null],
        name: "punkConPausa"
      },
      // === PUNK ESPAÑOL ===
      // Punk español de energía máxima
      {
        guitar: [0, 0, 0, 0, 5, 5, 5, 5, 7, 7, 7, 7, 5, 5, 0, 0],
        bass:   [0, 0, null, null, 5, 5, null, null, 7, 7, null, null, 5, null, 0, null],
        name: "punkEnergiaMaxima"
      },
      // Punk crudo y agresivo, feedback
      {
        guitar: [0, 0, 0, null, 0, 0, 0, null, 0, 0, 0, null, 5, 5, 7, null],
        bass:   [0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 5, null, 7, null],
        name: "punkCrudo"
      },
      // Punk español con humor, rítmico
      {
        guitar: [0, 0, 0, 0, 3, 3, 5, 5, 7, 7, 5, 5, 3, 3, 0, 0],
        bass:   [0, null, 0, null, 3, null, 5, null, 7, null, 5, null, 3, null, 0, null],
        name: "punkSaltarin"
      },
      // Punk radical vasco
      {
        guitar: [0, 0, null, 0, 0, null, 5, 5, null, 5, 5, null, 7, 7, null, null],
        bass:   [0, null, null, 0, null, null, 5, null, null, 5, null, null, 7, null, null, null],
        name: "punkRadical"
      },
      // === HARDCORE ===
      // Hardcore - D-beat (bombo-caja galopante)
      {
        guitar: [0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5],
        bass:   [0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5],
        name: "dbeat"
      },
      // Hardcore melódico español
      {
        guitar: [0, null, 0, 0, null, 5, 5, null, 7, null, 7, 7, null, 5, 0, null],
        bass:   [0, null, null, 0, null, 5, null, null, 7, null, null, 7, null, 5, 0, null],
        name: "hardcoreMelodico"
      },
      // === PUNK CALIFORNIANO ===
      // Punk californiano melódico
      {
        guitar: [0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 7, 7, 7, 7],
        bass:   [0, null, null, 0, null, null, 0, null, 5, null, null, 5, 7, null, null, 7],
        name: "punkCaliforniano"
      },
      // Punk californiano rápido con cambios
      {
        guitar: [0, 0, 0, 0, 5, 0, 0, 0, 7, 7, 7, 7, 5, 0, 5, 0],
        bass:   [0, null, 0, null, 5, null, 0, null, 7, null, 7, null, 5, null, 5, null],
        name: "punkCalifornianoRapido"
      },
    ],
    // ============================================
    // REGGAE - Desde roots hasta dancehall
    // ============================================
    reggae: [
      // === REGGAE ROOTS CLÁSICO ===
      // One Drop clásico - guitarra skank + bajo one-drop
      {
        guitar: [null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0],
        bass:   [null, null, null, null, null, null, 0, null, null, null, null, null, 5, null, 7, null],
        name: "oneDropClasico"
      },
      // === DUB ===
      // Dub - espacios y énfasis en bajo
      {
        guitar: [null, 0, null, null, null, 0, null, null, null, 0, null, null, null, 0, null, null],
        bass:   [0, null, null, null, null, null, 5, null, null, null, 7, null, 5, null, null, null],
        name: "dub"
      },
      // Dub experimental
      {
        guitar: [null, 0, null, null, null, null, null, 0, null, null, null, 0, null, null, null, null],
        bass:   [0, null, null, 5, null, null, 7, null, null, 5, null, null, 0, null, null, null],
        name: "dubExperimental"
      },
      // === ROOTS ===
      // Roots más rítmico
      {
        guitar: [null, 0, 0, null, null, 0, 0, null, null, 0, 0, null, null, 0, 0, null],
        bass:   [0, null, null, null, 5, null, null, null, 7, null, null, null, 5, null, 0, null],
        name: "roots"
      },
      // Roots militante
      {
        guitar: [null, 0, null, 0, null, null, 0, null, null, 0, null, 0, null, null, 0, null],
        bass:   [0, null, null, null, null, null, 5, null, 0, null, null, null, null, null, 7, null],
        name: "rootsMilitante"
      },
      // Roots hipnótico
      {
        guitar: [null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 5, null, null, null],
        name: "rootsHipnotico"
      },
    ],
    // ============================================
    // SKA - Desde tradicional hasta ska-punk
    // ============================================
    ska: [
      // === SKA TRADICIONAL (2-TONE) ===
      // Ska 2-tone - offbeat clásico
      {
        guitar: [null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0],
        bass:   [0, null, 3, null, 5, null, 3, null, 0, null, 3, null, 5, null, 7, null],
        name: "skaDosTonos"
      },
      // === SKA ESPAÑOL ===
      // Ska-punk español energético
      {
        guitar: [null, 0, 0, null, null, 0, 0, null, null, 0, 0, null, null, 0, 0, null],
        bass:   [0, null, null, 5, null, null, 7, null, 5, null, null, 3, null, null, 0, null],
        name: "skaPunkEnergetico"
      },
      // Ska-punk español combativo
      {
        guitar: [0, 0, null, 0, 0, null, 0, 0, null, 0, 0, null, 0, 0, null, null],
        bass:   [0, null, null, 0, null, null, 5, null, null, 5, null, null, 7, null, 5, null],
        name: "skaPunkCombativo"
      },
      // === SKA-PUNK ===
      // Ska-punk de la costa oeste
      {
        guitar: [0, 0, null, 0, 0, null, 5, 5, null, 5, 5, null, 7, 7, null, null],
        bass:   [0, null, 0, null, 0, null, 5, null, 5, null, 5, null, 7, null, 7, null],
        name: "skaPunkCostaOeste"
      },
      // Ska-punk con metales al frente
      {
        guitar: [null, 0, null, 0, null, 0, 0, null, null, 0, null, 0, null, 0, 0, null],
        bass:   [0, null, 3, null, 5, null, null, 5, 3, null, 0, null, 3, null, null, 5],
        name: "skaPunkDeMetales"
      },
      // Ska-punk rápido y festivo
      {
        guitar: [0, null, 0, null, 0, null, 0, null, 5, null, 5, null, 7, null, 5, null],
        bass:   [0, null, null, 3, null, null, 5, null, null, 3, null, null, 7, null, 5, null],
        name: "skaPunkFestivo"
      },
    ],
    // ============================================
    // METAL - Desde heavy hasta thrash y groove
    // ============================================
    metal: [
      // === HEAVY METAL CLÁSICO ===
      // Heavy clásico - galope
      {
        guitar: [0, null, 0, 0, null, 0, 0, null, 0, 0, null, 0, 0, null, 5, 7],
        bass:   [0, null, null, 0, null, null, 0, null, null, 0, null, null, 0, null, 5, 7],
        name: "gallop"
      },
      // === THRASH METAL ===
      // Thrash extremo - tremolo picking
      {
        guitar: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 3, 0],
        bass:   [0, null, 0, null, 1, null, 0, null, 0, null, 0, null, 1, null, 3, null],
        name: "thrashTremolo"
      },
      // Thrash rápido
      {
        guitar: [0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 7, 0, 5, 0],
        bass:   [0, null, 0, null, 0, null, 5, null, 0, null, 0, null, 7, null, 5, null],
        name: "thrashRapido"
      },
      // Thrash técnico
      {
        guitar: [0, null, 3, 0, null, 5, 3, null, 0, null, 3, 0, null, 6, 5, null],
        bass:   [0, null, null, 0, null, null, 3, null, 0, null, null, 0, null, null, 5, null],
        name: "thrashTecnico"
      },
      // === GROOVE METAL ===
      // Groove metal - breakdown
      {
        guitar: [0, null, null, null, 0, null, null, 0, null, null, 0, null, null, null, 1, 0],
        bass:   [0, null, null, null, 0, null, null, 0, null, null, 0, null, null, null, 1, 0],
        name: "grooveMetalBreakdown"
      },
      // === NU METAL ===
      // Nu metal - 7 string drop tuning feel
      {
        guitar: [0, null, null, 0, 0, null, null, 0, null, null, 0, 0, null, null, 0, null],
        bass:   [0, null, null, 0, 0, null, null, 0, null, null, 0, 0, null, null, 0, null],
        name: "nuMetalGrave"
      },
      // === RIFFS PROPIOS QUE SE MUEVEN (2026-10-24, «¿al metal le falta para parecerse a las muestras?») ===
      // Medido contra cinco grupos de thrash y groove metal de referencia (composicion.py): sus
      // guitarras recorren 8-12 clases de nota por compás y la nuestra 3-4, y no por la distorsión (A/B de drive
      // idéntico) sino por el riff: de los seis de arriba solo la plantilla de thrash técnico se mueve, y en un tercio de los clips el chug
      // no tenía riff que seguir. El idioma, sin citar canciones: el chug en la cuerda grave RESPONDIDO por la 2ª menor
      // (frigio), la 3ª menor, el tritono, la 5ª y la 7ª menor, con carrera cromática al cerrar. Densidades repartidas
      // para que la elección por sección (estrofa ~0,38, estribillo ~0,7) encuentre candidato. El bajo dobla al riff,
      // como en el metal. Knob RIFFS_DE_METAL_QUE_SE_MUEVEN (en false: solo los seis de antes).
      // chug frigio: la tónica machacada, contestada por la 2ª menor y cerrada bajando desde el tritono
      {
        guitar: [0, 0, 1, 0, 0, 0, 3, 0, 0, 0, 1, 0, 6, 5, 3, 1],
        bass:   [0, null, 1, null, 0, null, 3, null, 0, null, 1, null, 6, 5, 3, 1],
        name: "chugFrigio", idiomaDeMetal: true
      },
      // galope que salta al tritono y vuelve por la 3ª menor
      {
        guitar: [0, null, 0, 0, 6, null, 6, 6, 0, null, 0, 0, 5, null, 3, 1],
        bass:   [0, null, 0, null, 6, null, 6, null, 0, null, 0, null, 5, null, 3, null],
        name: "galopeTritono", idiomaDeMetal: true
      },
      // escalera cromática: cada tiempo sube un escalón sobre el pedal de la tónica
      {
        guitar: [0, 0, 0, 1, 0, 0, 0, 3, 0, 0, 0, 5, 0, 6, 7, null],
        bass:   [0, null, 0, null, 0, null, 0, null, 0, null, 0, null, 0, 6, 7, null],
        name: "escaleraCromatica", idiomaDeMetal: true
      },
      // groove sincopado con hueco: el golpe a contratiempo y la 7ª menor arriba
      {
        guitar: [0, null, null, 0, null, 3, null, 0, null, 5, 6, null, 0, null, 10, null],
        bass:   [0, null, null, 0, null, 3, null, 0, null, 5, 6, null, 0, null, 10, null],
        name: "grooveSincopado", idiomaDeMetal: true
      },
      // carrera de thrash: pares de semicorcheas que suben hasta la 5ª
      {
        guitar: [0, 0, 0, 0, 3, 3, 0, 0, 5, 5, 0, 0, 6, 6, 7, 7],
        bass:   [0, null, 0, null, 3, null, 0, null, 5, null, 0, null, 6, null, 7, null],
        name: "carreraThrash", idiomaDeMetal: true
      },
    ],
    // ============================================
    // FUNK ROCK / ALTERNATIVO (rock alternativo funky de los 90)
    // ============================================
    funkrock: [
      // Riffs PROPIOS (2026-10-16), en lugar de los siete que citaban canciones.
      // bajo slap de octavas bajo un chank a contratiempo
      {
        guitar: [null, null, 0, null, null, 0, null, null, null, null, 0, null, null, 0, null, 0],
        bass:   [0, null, 12, 0, null, 0, 10, null, 0, null, 12, null, 7, null, 10, null],
        name: "slapOctava"
      },
      // pentatónica seca contra un bajo que deja el hueco
      {
        guitar: [0, null, null, 3, null, 0, null, 5, null, null, 3, null, 0, null, 10, null],
        bass:   [0, null, null, 0, null, null, 0, null, 10, null, null, 0, null, null, 7, null],
        name: "pentaSeca"
      },
      // guitarra y bajo al unísono, con la blue note
      {
        guitar: [0, null, 0, null, 3, 0, null, 5, null, 6, 5, null, 3, null, 0, null],
        bass:   [0, null, 0, null, 3, 0, null, 5, null, 6, 5, null, 3, null, 0, null],
        name: "unisonoBlue"
      },
      // acordes limpios a contratiempo — el verso que respira
      {
        guitar: [null, null, 0, null, null, null, 10, null, null, null, 0, null, null, null, 7, null],
        bass:   [0, null, null, null, null, null, null, 0, null, null, 0, null, null, null, null, null],
        name: "contratiempoLimpio"
      },
      // ritmo apagado a semicorcheas para el estribillo
      {
        guitar: [0, 0, null, 0, null, 0, 0, null, 0, null, 0, 0, null, 10, null, 0],
        bass:   [0, null, null, 0, null, null, 0, null, null, 0, null, null, 10, null, null, null],
        name: "apagadoDenso"
      },
      // respuesta con wah: bajada de la 5ª a la raíz
      {
        guitar: [0, null, null, null, 7, null, 5, null, null, null, 3, null, 0, null, null, null],
        bass:   [0, null, 0, null, null, null, null, 0, null, 0, null, null, 0, null, null, 0],
        name: "bajadaWah"
      },
      // Funk metal con bajo protagonista
      {
        guitar: [null, 0, null, null, 0, null, null, 0, null, 0, null, null, 0, null, null, 0],
        bass:   [0, null, 5, 7, null, 5, 3, null, 0, null, 5, 7, null, 5, 0, null],
        name: "funkMetalDeBajo"
      },
    ],
    // ============================================
    // GRUNGE - Seattle sound
    // ============================================
    grunge: [
      // Riffs PROPIOS (2026-10-16): el idioma de Seattle —2ª menor, tritono, contraste limpio/muro— sin citar canciones.
      // pesado en la raíz con la 2ª menor y la 4ª aumentada al final
      {
        guitar: [0, 0, null, 0, null, null, 1, null, 0, 0, null, 0, null, null, 6, 5],
        bass:   [0, null, null, 0, null, null, 1, null, 0, null, null, 0, null, null, 6, 5],
        name: "raizSucia"
      },
      // verso limpio: arpegio con 9ª a ritmo de puntillo
      {
        guitar: [0, null, null, 7, null, null, 14, null, null, 7, null, null, 3, null, null, null],
        bass:   [0, null, null, null, null, null, null, null, 0, null, null, null, 3, null, null, null],
        name: "versoPuntillo"
      },
      // lodo: tres notas largas, la 7ª y la 2ª menor
      {
        guitar: [0, null, null, null, null, null, null, null, -2, null, null, null, 1, null, null, null],
        bass:   [0, null, null, null, null, null, null, null, -2, null, null, null, 1, null, null, null],
        name: "lodoLento"
      },
      // estribillo muro: bloques por tercera menor que bajan a la 2ª
      {
        guitar: [0, null, 0, 0, null, 5, null, 5, 3, null, 3, 3, null, 1, null, null],
        bass:   [0, null, null, 0, null, 5, null, null, 3, null, null, 3, null, 1, null, null],
        name: "muroQueBaja"
      },
      // tritono que se arrastra a la 4ª — tensión del verso
      {
        guitar: [0, null, null, 0, 6, null, null, 5, null, 0, null, null, 3, null, null, null],
        bass:   [0, null, null, 0, null, null, null, 5, null, 0, null, null, 3, null, null, null],
        name: "tritonoArrastrado"
      },
      // semitono que vuelve: la raíz pisada por la 2ª menor
      {
        guitar: [0, null, 1, null, 0, null, null, null, 0, null, 1, null, 3, null, 1, null],
        bass:   [0, null, null, null, 0, null, null, null, 0, null, null, null, 3, null, null, null],
        name: "semitonoVuelve"
      },
      // puente: tres acordes largos y silencio
      {
        guitar: [0, null, null, null, null, null, 3, null, null, null, null, null, 5, null, null, null],
        bass:   [0, null, null, null, null, null, 3, null, null, null, null, null, 5, null, null, null],
        name: "puenteLargo"
      },
    ],
    // ============================================
    // BLUES - 12-bar y variaciones
    // ============================================
    blues: [
      // === BLUES ELÉCTRICO ===
      // Una nota que canta - single notes melódicos
      {
        guitar: [0, null, 3, 0, null, null, null, 0, null, 3, 5, null, 3, null, 0, null],
        bass:   [0, null, null, 0, null, null, 0, null, null, 0, null, null, 0, null, null, null],
        name: "notaQueCanta"
      },
      // Texas shuffle
      {
        guitar: [0, null, 0, 3, 0, null, 0, 3, 0, null, 0, 3, 5, null, 3, null],
        bass:   [0, null, null, null, 0, null, null, null, 0, null, null, null, 5, null, null, null],
        name: "shuffleTejano"
      },
      // === CHICAGO BLUES ===
      // Blues de Chicago - slide-like
      {
        guitar: [0, null, null, 5, null, null, 0, null, null, 5, null, null, 7, null, 5, null],
        bass:   [0, null, null, 0, null, null, 0, null, null, 0, null, null, 7, null, 5, null],
        name: "chicagoSlide"
      },
      // Blues de Chicago pesado
      {
        guitar: [0, 0, null, null, 0, 0, null, null, 5, 5, null, null, 7, null, 5, null],
        bass:   [0, null, 0, null, 0, null, 0, null, 5, null, 5, null, 7, null, 5, null],
        name: "chicagoPesado"
      },
      // === BLUES SHUFFLE ===
      // Standard shuffle
      {
        guitar: [0, null, 4, null, 0, null, 4, null, 5, null, 9, null, 7, null, 4, null],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 7, null, null, null],
        name: "shuffle"
      },
      // Boogie pattern
      {
        guitar: [0, 4, 5, 4, 0, 4, 5, 4, 0, 4, 5, 4, 0, 4, 5, 4],
        bass:   [0, null, null, null, 0, null, null, null, 0, null, null, null, 0, null, null, null],
        name: "boogie"
      },
      // 12-bar turnaround
      {
        guitar: [0, null, 3, null, 5, null, 6, null, 7, null, null, null, null, null, null, null],
        bass:   [0, null, null, null, 5, null, null, null, 7, null, null, null, null, null, null, null],
        name: "turnaround"
      },
    ],
    // ============================================
    // POP - Melódicos, progresiones estables, dulces
    // ============================================
    pop: [
      // Pachelbel-like melodic hook
      {
        guitar: [0, 4, 7, 4, 0, 5, 9, 5, 0, 7, 12, 7, 5, 9, 7, 5],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 7, null, null, null],
        name: "canonPop"
      },
      // Pop melódico – melodic arpeggio
      {
        guitar: [0, 4, 7, 4, 5, 9, 7, 9, 7, 4, 0, 4, 5, 9, 7, 5],
        bass:   [0, null, null, null, 5, null, null, null, 7, null, null, null, 0, null, null, null],
        name: "arpegioMelodico"
      },
      // Pop sincopado
      {
        guitar: [0, null, 4, null, 7, null, 4, 7, null, 0, null, 5, null, 7, null, 4],
        bass:   [0, null, null, 5, null, null, 7, null, null, 0, null, null, 5, null, null, null],
        name: "syncoPop"
      },
      // Pop de estadio – arpeggio dreamy
      {
        guitar: [0, 7, 4, 7, 0, 7, 9, 7, 5, 12, 9, 7, 5, 9, 4, 0],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 5, null, null, null],
        name: "dreamyArp"
      },
      // Pop acústico - pick pattern
      {
        guitar: [0, 4, 7, 9, 7, 4, 0, 4, 5, 9, 12, 9, 7, 4, 0, null],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 0, null, null, null],
        name: "punteoAcustico"
      },
      // Bubblegum pop - repetición pegadiza
      {
        guitar: [0, 0, 4, 4, 7, 7, 4, 4, 0, 0, 5, 5, 9, 9, 7, 7],
        bass:   [0, null, 0, null, 5, null, null, null, 0, null, 0, null, 5, null, null, null],
        name: "bubblegum"
      },
      // Modern pop with rest
      {
        guitar: [0, null, null, 4, null, 7, null, 9, 7, 4, null, 5, null, 9, null, 7],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 0, null, null, null],
        name: "modernPop"
      },
    ],
    // ============================================
    // HARDROCK - Classic rock, bluesy, mid-tempo potente
    // ============================================
    hardrock: [
      // Hard rock de medio tiempo - mid-tempo groove
      {
        guitar: [0, null, 0, null, 5, null, 7, null, 5, null, 0, null, 7, 5, null, null],
        bass:   [0, null, null, null, 5, null, null, null, 5, null, 0, null, 7, null, null, null],
        name: "medioTiempoHardRock"
      },
      // Rock de estadio - arpegiado con power
      {
        guitar: [0, 4, 7, 9, 7, 4, 0, null, 5, 9, 12, 9, 7, 4, 5, null],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 5, null, null, null],
        name: "estadioArpegiado"
      },
      // Rock de estadio - armonías mayores
      {
        guitar: [0, null, 4, 7, 9, 7, 4, null, 5, null, 9, 12, 9, 5, 4, 0],
        bass:   [0, null, null, null, 0, null, null, null, 5, null, null, null, 5, null, null, null],
        name: "estadioMayor"
      },
      // Hard rock - dual guitar feel
      {
        guitar: [0, 4, 7, 12, 7, 4, 0, null, 7, 10, 12, 10, 7, 4, 0, null],
        bass:   [0, null, null, null, 7, null, null, null, 7, null, null, null, 0, null, null, null],
        name: "guitarrasDobladas"
      },
      // Boogie de blues rock tejano
      {
        guitar: [0, null, 3, null, 0, null, 5, null, 7, null, 5, null, 3, null, 0, null],
        bass:   [0, null, null, null, 0, null, null, null, 7, null, null, null, 0, null, null, null],
        name: "boogieTejano"
      },
    ],
  };

  const DRUM_FILLS = {
    rock: [
      // 4-bar fill típico
      { kick: [1,0,1,0,1,0,1,1,1,1,0,1,0,1,0,1], snare: [0,0,1,0,0,1,0,1,0,1,1,0,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Tom roll
      { kick: [1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,1,0,1,0,1,1,0,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1] },
      // Snare crescendo clásico
      { kick: [1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0], snare: [0,0,0,1,0,1,1,1,1,1,1,1,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Pickup al final del bar
      { kick: [1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,1,0,1,1,1,1], hihat: [1,0,1,0,1,0,1,0,0,0,0,0,0,0,0,1] },
    ],
    punk: [
      // Fast fill
      { kick: [1,1,1,1,0,0,0,0,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,1,1,1,0,0,0,0,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Linear attack (kick+snare alternando)
      { kick: [1,0,1,0,1,0,1,0,0,0,0,0,1,1,1,1], snare: [0,1,0,1,0,1,0,1,1,1,1,1,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Breakdown stop
      { kick: [1,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1], snare: [0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    ],
    reggae: [
      // Subtle fill
      { kick: [0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0], snare: [0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,1], hihat: [0,1,0,1,0,1,0,0,0,1,0,1,0,0,0,0] },
      // Rimshot sparse
      { kick: [0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,1,0,1,0,1,1], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,0,0] },
      // Hi-hat roll laid-back
      { kick: [0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,1,0,0,0,0,0,1,0,1,0], hihat: [0,1,0,1,0,1,0,1,0,1,1,1,1,1,1,1] },
    ],
    ska: [
      // Ska fill
      { kick: [1,0,0,0,1,0,0,0,1,0,1,0,1,1,0,0], snare: [0,0,1,0,0,0,1,0,0,0,1,1,0,0,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1] },
      // Offbeat crescendo
      { kick: [1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0], snare: [0,1,0,1,0,1,0,1,0,1,0,1,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Horn-stab anticipation
      { kick: [1,0,0,1,0,0,1,0,0,0,0,0,1,0,0,0], snare: [0,0,1,0,0,1,0,0,0,1,1,1,0,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    ],
    metal: [
      // Double bass fill
      { kick: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Blast beat intro
      { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,1,1,1], snare: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Gravity blast (all limbs)
      { kick: [1,1,1,1,0,0,1,1,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,1,0,0,1,1,1,1,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Half-time stop-start
      { kick: [1,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    ],
    funkrock: [
      // Funk fill con ghost notes
      { kick: [1,0,0,0,1,0,1,0,1,0,0,0,1,1,0,0], snare: [0,0,1,0,0,1,0,1,0,1,1,0,0,0,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1] },
      // Sixteenth note pickup
      { kick: [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,1,1,0,1,1,0,1,0,1,1,0,1,1,1,1], hihat: [1,0,1,0,1,0,1,0,0,0,0,0,0,0,0,0] },
      // Linear groove fill
      { kick: [1,0,1,0,0,0,1,0,1,0,0,1,0,0,0,0], snare: [0,1,0,1,1,1,0,1,0,1,1,0,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    ],
    grunge: [
      // Grunge fill - pesado y simple
      { kick: [1,0,0,0,1,0,0,0,1,1,1,1,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Tom roll
      { kick: [1,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1], snare: [0,0,1,0,1,0,1,0,1,0,1,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1] },
      // Cavernoso (kicks esparcidos + snare crash)
      { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,1,0,1,0,1,1,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Pounding floor tom
      { kick: [1,1,0,0,1,1,0,0,1,1,0,0,1,1,1,1], snare: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    ],
    blues: [
      // Shuffle fill
      { kick: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0], snare: [0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1] },
      // Simple blues fill
      { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,1,0,0,0,1,0,1,0,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Triplet pickup
      { kick: [1,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,1,1,0,1,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      // Turnaround con rim
      { kick: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,0,0], snare: [0,0,1,0,0,1,0,1,0,1,0,1,1,0,1,1], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    ],
  };

  const DRUM_PATTERNS = {
    // COUNTRY / GOSPEL / RNB (2026-09-07): sin patrón propio tocaban el de rock ("todo es una
    // fiesta"). Country = train beat (bombo en 1 y 3, caja en 2 y 4, charles a corcheas).
    // Gospel = backbeat pesado con el charles a corcheas y remate al final de frase. RNB =
    // medio tiempo (bombo en 1 y el "y" del 3, caja en 2 y 4).
    country: {
      verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      bridge: { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    },
    gospel: {
      verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0], hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1] },
      bridge: { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    },
    rnb: {
      verse:  { kick: [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      chorus: { kick: [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,1] },
      bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0], snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    },
    rock: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      chorus: { kick: [1,0,0,0,1,0,1,0,1,0,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      // EL PUENTE A MEDIO TIEMPO (2026-10-16, revisión «de músico»: SIN-RESPIRO en rock 3/3). Este
      // puente tenía la densidad del verso (bombo 4, caja 2, charles a corcheas) y la batería no bajaba
      // nunca. El de una banda es medio tiempo: caja en el 3, charles a negras. `bridgeLleno` es el de
      // antes (knob PUENTE_A_MEDIO_TIEMPO = false en window).
      bridgeLleno: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      bridge: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
    },
    // JAZZ — swing de verdad: el CYMBAL (hihat slot) hace el "spang-a-lang" (ride swing:
    // negra + corchea swingada), la CAJA hace comping suave de escobillas en contratiempos
    // (no backbeat de rock), y el KICK "feathering" muy ligero en 1 y 3. Sin esto, jazz
    // caía a la batería de ROCK → "no suena a jazz". El swing del timing lo da el
    // microtiming por género.
    jazz: {
      verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0], hihat: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0] },
      chorus: { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,1,0, 0,0,1,0, 0,1,0,0, 0,0,1,0], hihat: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0] },
      bridge: { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,1,0, 0,0,1,0, 0,1,1,0], hihat: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0] },
      solo:   { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [0,0,1,0, 0,1,0,0, 0,0,1,0, 0,1,1,0], hihat: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,1,0] },
      // DETRÁS DEL SOLO DE CONTRABAJO (ver combo-solo-turns.js): el batería se queda en el pie del
      // charles en el 2 y el 4 y casi nada más — el bajo solo se oye en ese hueco.
      soloDeBajo: { kick: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], hihat: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0] },
    },
    punk: {
      verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      chorus: { kick: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      breakdown: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    // ONE DROP de verdad (oído 07-20 "cada uno con su ritmo"): el bombo iba en los
    // pasos 3 y 11 (semicorcheas sueltas, en ningún tiempo) → la base no anclaba y
    // las capas de arriba parecían ir cada una a lo suyo. El one drop es bombo+caja
    // JUNTOS en el tiempo 3 (paso 8) y el 1 VACÍO — ese hueco es el género.
    reggae: {
      verse: { kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
      chorus: { kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,0,1,0,1,0,1,1,1,0,1,0,1,0,1] },
      dub: { kick: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    ska: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
      chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
      bridge: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1] },
    },
    metal: {
      verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      chorus: { kick: [1,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      breakdown: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      solo: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
    },
    // FUNK ROCK - groove funk con acentos
    funkrock: {
      verse: { kick: [1,0,0,0,1,0,1,0,0,0,1,0,1,0,0,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      prechorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      chorus: { kick: [1,0,0,0,1,0,1,0,1,0,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      // A medio tiempo, como el de rock (12-17): el de antes tenía la densidad de la estrofa y la batería no bajaba nunca.
      bridge: { kick: [1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
      solo: { kick: [1,0,0,0,1,0,1,0,0,0,1,0,1,0,0,0], snare: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
    },
    // GRUNGE - dinámica soft/loud
    grunge: {
      verse: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      bridge: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0] },
      solo: { kick: [1,0,0,0,1,0,1,0,1,0,0,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
    },
    // BLUES - shuffle feel
    blues: {
      verse: { kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,0] },
      chorus: { kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      solo: { kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,0] },
    },
    // POP - groove mid-tempo, backbeat claro, hihats constantes
    pop: {
      verse: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      // El puente a medio tiempo, como el de rock (PUENTE_A_MEDIO_TIEMPO).
      bridgeLleno: { kick: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      bridge: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
    },
    // HARDROCK - classic mid-tempo, open hats, backbeat pesado
    hardrock: {
      verse: { kick: [1,0,0,0,1,0,0,1,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      chorus: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      // El puente a medio tiempo, como el de rock (PUENTE_A_MEDIO_TIEMPO).
      bridgeLleno: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
      bridge: { kick: [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
    },
    // SALSA - el snare ES la clave 3-2 (sagrada: igual en TODAS las secciones); el
    // CONTRASTE lo dan kick (tumbao) y hihat (cáscara→campana). Antes el hihat era
    // IDÉNTICO en todas las secciones y faltaban intro/outro (caían a verse) → el
    // auditor audible medía repetición 0.911 ("casi clónica"). Ahora cada sección
    // tiene su densidad: intro/outro = clave casi desnuda; verse = cáscara;
    // chorus = campana densa; bridge = respiro; solo = cáscara a 16avos.
    salsa: {
      intro:  { kick: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
      verse:  { kick: [1,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,1,1, 0,1,1,0, 1,0,1,1, 0,1,1,0] },
      chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,1,0], hihat: [1,0,1,1, 1,1,1,0, 1,0,1,1, 1,1,1,0] },
      bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0] },
      solo:   { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,1,1,0, 1,0,1,0], hihat: [1,1,1,1, 0,1,1,1, 1,1,1,1, 0,1,1,1] },
      outro:  { kick: [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    },
    // LATIN - espejo de salsa, un punto menos denso (chorus/solo sin campana plena).
    latin: {
      intro:  { kick: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
      verse:  { kick: [1,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,1,1, 0,1,1,0, 1,0,1,1, 0,1,1,0] },
      chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,1,0], hihat: [1,0,1,1, 0,1,1,1, 1,0,1,1, 0,1,1,1] },
      bridge: { kick: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0] },
      solo:   { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [1,0,0,1, 0,0,1,0, 0,1,1,0, 1,0,1,0], hihat: [1,0,1,1, 1,1,1,0, 1,0,1,1, 1,1,1,0] },
      outro:  { kick: [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0] },
    },
    // BOSSA NOVA - clave suave, brushes
    bossanova: {
      verse:  { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      chorus: { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [1,0,0,1, 0,0,1,0, 0,1,0,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      bridge: { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [1,0,0,1, 0,0,1,0, 0,0,1,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      solo:   { kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0], snare: [1,0,0,1, 0,0,1,0, 0,1,1,0, 1,0,0,0], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
    },
    // SOUL - backbeat con ghost notes
    soul: {
      verse:  { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [0,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,0,1], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      chorus: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,1, 0,0,1,0], snare: [0,0,1,0, 1,0,0,1, 0,0,1,0, 1,0,1,1], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      bridge: { kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0], snare: [0,0,1,0, 1,0,0,0, 0,0,1,0, 1,0,0,1], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      solo:   { kick: [1,0,0,0, 0,0,1,0, 1,0,0,1, 0,0,1,0], snare: [0,0,1,0, 1,0,0,1, 0,1,1,0, 1,0,1,1], hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0] },
      fill:   { kick: [1,0,0,0, 0,1,0,1, 1,0,1,0, 1,0,1,0], snare: [0,0,1,0, 1,0,1,1, 0,0,1,0, 1,1,0,1], hihat: [1,1,1,0, 1,1,1,1, 1,1,1,0, 1,1,1,1] },
    },
    funk: {
      verse:  { kick: [1,0,0,0,0,0,1,0, 1,0,0,1,0,0,1,0], snare: [0,0,1,0,1,0,0,1, 0,0,1,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1, 1,1,1,1,1,1,1,1] },
      chorus: { kick: [1,0,0,1,0,0,1,0, 1,0,0,1,0,1,0,0], snare: [0,0,1,0,1,0,0,1, 0,1,1,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1, 1,1,1,1,1,1,1,1] },
      bridge: { kick: [1,0,0,0,0,0,1,0, 1,0,0,0,0,0,1,0], snare: [0,0,1,0,1,0,0,0, 0,0,1,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1, 1,1,1,1,1,1,1,1] },
      solo:   { kick: [1,0,0,1,0,0,1,0, 1,0,0,1,0,0,1,0], snare: [0,0,1,0,1,0,1,1, 0,0,1,0,1,1,0,1], hihat: [1,1,1,1,1,1,1,1, 1,1,1,1,1,1,1,1] },
    },
    // ============================================
    // ELECTRÓNICOS — patrones específicos por género
    // Antes caían a fallback rock → techno sonaba "rock lento"
    // ============================================
    // HOUSE - kick 4-on-floor, hihat 8ths offbeat, clap en 5 y 13
    house: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,1,0,0,1,1,0,0,1,1,0,0,1,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      // DROP SIN ESCOBILLAS (2026-10-11, el usuario: «las escobillas igual suenan demasiado en house?»). El charles del
      // drop eran 16 semicorcheas seguidas: renderizado SOLO en el drop de house peak, tenía MÁS energía de 5-16 kHz
      // que la mezcla entera (188-316 %) — un siseo continuo de escobilla. Ahora el «tss-ts» del contratiempo con la
      // anacrusa al final del compás: 9 golpes en vez de 16, sigue llenando más que el verso.
      drop:   { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,1,0,0,1,1,0,0,1,1,0,0,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // DISCO (2026-10-29): a negras siempre — el bombo no se rompe nunca —; lo que crece por sección es el charles y la
    // caja. Verso: charles en corcheas (abre en el «y»). Estribillo: el charles de Philadelphia en semicorcheas y la
    // palmada doblando la caja. Puente/break: sin caja, el charles a contratiempo y el bombo solo, para que vuelva el
    // estribillo. Las caras cambian el esqueleto con su variante (philly, palmas, funky): ver song-drum-variant.
    disco: {
      verse:  { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      bridge: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    // TECHNO - kick 4-on-floor seco, hihats 16ths mecánicos
    techno: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // INGRAVIDEZ - percusión SUSPENDIDA. Sin entrada propia caía al patrón "mixed"
    // del seed (snare+clap en backbeat) → "demasiado tambor/caja todo el rato" a
    // ~50 BPM. Sin caja NI clap en ninguna sección ("más desnudo", pedido a oído);
    // kick = latido lejano; hihat = shimmer esporádico; bridge/break ≈ silencio
    // percusivo, queda el ambiente.
    // CERO percusión: el hihat "shimmer" en steps fijos sonaba a CASCABEL CÍCLICO
    // ("no quiero sonidos cíclicos, da continuidad") — en ingravidez la respiración
    // la dan las oleadas del colchón y la capa psicoactiva, no un pulso.
    ingravidez: {
      verse:  { kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      bridge: { kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      break:  { kick: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    // HARDTECHNO - kick distorsionado con acentos
    hardtechno: {
      verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,1,1,0,1,0,1,1,1,1,1,0,1,0,1,1], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // GABBER / HARDCORE - kick saturado 4/4 rápido
    gabber: {
      verse: { kick: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // HARDCORE (2026-10-29, ya con caras propias: happy, UK, makina, early rave, doom): el bombo en corcheas era el de
    // gabber/speedcore, de cuando hardcore copiaba sus caras. El hardcore de rave es FOUR-ON-THE-FLOOR con el bombo
    // distorsionado, el charles a contratiempo y la palmada en 2 y 4; el estribillo llena el charles y remata con caja.
    hardcore: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // TRANCE - kick 4/4 + hihat 16ths uplifting
    trance: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      build: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // PSYTRANCE / GOA - kick 4/4 + bass offbeat en 8ths
    psytrance: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,1,1,0,0,0,1,0,0,1,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    goa: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,0,1,1,1,0,1,0,1,0,1,1,1,0,1], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // DUBSTEP - halftime, snare en 9, sub hit en 1
    dubstep: {
      verse: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0] },
      drop:   { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,1], hihat: [1,0,1,1,0,1,1,0,1,0,1,1,0,1,1,1], clap: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0] },
    },
    // DRUM AND BASS - break roll, snare en 5 y 13, kick syncopado
    drumandbass: {
      verse: { kick: [1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    breakbeat: {
      verse: { kick: [1,0,0,1,0,0,1,0,0,1,0,1,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,1,0,1,0,0,1,0,1,0,0,1,0,0], snare: [0,0,0,0,1,0,1,0,0,0,0,0,1,0,0,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    // JUNGLE - amen TROCEADO: más ghost snares y chop que dnb (la seña ragga jungle), sub a
    // medio tiempo. Sin bloque propio caía a batería de banda genérica.
    jungle: {
      verse: { kick: [1,0,0,1,0,0,1,0,0,1,0,1,0,0,1,0], snare: [0,0,1,0,1,0,0,1,0,0,1,0,1,0,0,1], hihat: [1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,1,0,1,1,0,0,1,0,1,0,0,1,0], snare: [0,0,1,0,1,0,1,1,0,0,1,0,1,0,1,1], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // TRAP - hihat rolls rápidos, 808 en 1, clap en 5+13
    trap: {
      verse: { kick: [1,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    drill: {
      verse: { kick: [1,0,0,1,0,0,0,0,1,1,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,1,0,1,1,1,1,0,1,1,0,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,1,0,1,0,0,1,0,1,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // MINIMAL - muy sparse, solo kick 4/4 y 1 hihat por compás
    minimal: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,1,1,0,0,0,1,0,0,1,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // TECHHOUSE - kick 4/4 + clap con groove shuffle
    techhouse: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,1,0,0,1,1,0,0,1,1,0,0,1,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1] },
    },
    deephouse: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,1,0,0,1,1,0,0,1,1,0,0,1,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // ACID - similar techno con acentos
    acid: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // SYNTHWAVE - 80s mid-tempo con gated snare feel
    synthwave: {
      verse: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    // REGGAETON - dembow pattern (kick boom + snare ticki)
    reggaeton: {
      verse: { kick: [1,0,0,1,1,0,1,0,1,0,0,1,1,0,1,0], snare: [0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], clap: [0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0] },
      chorus: { kick: [1,0,0,1,1,0,1,0,1,0,0,1,1,0,1,0], snare: [0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0] },
    },
    // AFROBEATS - polirritmico, claves offbeat
    afrobeats: {
      verse: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,1,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,1,1,0,0,0], hihat: [0,0,1,0,1,0,1,0,0,1,0,1,0,1,0,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,0,0,1,0,1,0,1,0,0,0,1,1,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,1,1,0,0,0], hihat: [1,0,1,1,1,1,1,0,1,1,1,1,1,1,0,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
    // AMBIENT - apenas percusión, solo kick suave cada 8 steps
    ambient: {
      verse: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], hihat: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    lofi: {
      verse: { kick: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
      chorus: { kick: [1,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], clap: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0] },
    },
    industrial: {
      verse: { kick: [1,0,0,1,1,0,0,0,1,0,0,1,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
      chorus: { kick: [1,0,1,1,1,1,0,0,1,1,0,1,1,0,1,1], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hihat: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], clap: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
    },
  };

  // ── RELOJ DE SECCIÓN UNIFICADO (Fase 3) ─────────────────────────────────────
  // Mapa del vocabulario de secciones del ARRANGEMENT (arrangement-sections.js:
  // "Intro/Verse/Chorus/Bridge/Outro/Build/Drop/Break/Breakdown/Pre-Chorus/
  // Groove/Variation/Loop/Theme/Solo/Hook/Drop"...) al vocabulario de
  // SONG_STRUCTURES ("intro/verse/chorus/bridge/outro/solo/bridge/build/
  // breakdown/prechorus/dub"). Necesario porque ambos sistemas nombran las
  // secciones distinto y SectionOrchestration.resolveLeadMode lee el nombre
  // canónico de SONG_STRUCTURES (LEAD_FORWARD_SECTIONS = chorus/solo/bridge/final).
  const ARRANGEMENT_TO_SONG_SECTION = {
    intro: "intro",
    verse: "verse",
    chorus: "chorus",
    bridge: "bridge",
    outro: "outro",
    solo: "solo",
    build: "build",
    breakdown: "breakdown",
    "pre-chorus": "prechorus",
    prechorus: "prechorus",
    hook: "chorus",          // el "hook" del hiphop ES el estribillo
    drop: "chorus",          // el "drop" electrónico = clímax → trata como chorus
    theme: "verse",          // tema de jazz/chillout = cuerpo → como verso
    groove: "verse",         // groove de funk/arabic = cuerpo
    variation: "verse",      // variación = cuerpo
    loop: "verse",           // loop de minimal = cuerpo
    break: "bridge",         // break = sección de respiro → puente
    dub: "dub",
  };

  /**
   * Plantillas de frases melódicas (antecedente-consecuente)
   * Cada frase tiene 8 steps: 4 de antecedente (pregunta) + 4 de consecuente (respuesta)
   * Los offsets son relativos a la escala del género
   */
  const MELODIC_PHRASE_TEMPLATES = {
    // Frases estándar (rock, punk, metal)
    standard: [
      // Pregunta ascendente, respuesta descendente
      { antecedent: [0, 2, 4, 5], consequent: [7, 5, 4, 2], climax: 7, tension: 0.6 },
      // Pregunta con salto, respuesta escalar
      { antecedent: [0, null, 4, 5], consequent: [4, 2, 0, null], climax: 5, tension: 0.5 },
      // Arpegio ascendente, resolución
      { antecedent: [0, 4, 7, 9], consequent: [7, 4, 2, 0], climax: 9, tension: 0.7 },
      // Motivo repetido con variación
      { antecedent: [0, 2, 0, 4], consequent: [0, 2, 4, 0], climax: 4, tension: 0.4 },
      // Variantes añadidas: más opciones = ciclo más largo, menos repetición melódica.
      { antecedent: [0, 4, 2, 5], consequent: [7, 4, 2, 0], climax: 7, tension: 0.55 },
      { antecedent: [4, 5, 7, 5], consequent: [4, 2, 0, 2], climax: 7, tension: 0.5 },
      { antecedent: [0, 2, 4, 7], consequent: [9, 7, 4, 2], climax: 9, tension: 0.65 },
      { antecedent: [7, 5, 4, 2], consequent: [0, 2, 4, 0], climax: 7, tension: 0.45 },
    ],
    // Frases blues (con blue notes)
    blues: [
      // Blue note típica
      { antecedent: [0, 3, 4, 5], consequent: [4, 3, 0, null], climax: 5, tension: 0.5 },
      // Bend simulado
      { antecedent: [0, null, 3, 4], consequent: [3, 0, null, 0], climax: 4, tension: 0.4 },
      // Call and response clásico
      { antecedent: [0, 4, 7, 7], consequent: [5, 4, 3, 0], climax: 7, tension: 0.6 },
    ],
    // Frases reggae/ska (sincopadas)
    offbeat: [
      // Skank típico con melodía
      { antecedent: [null, 0, null, 2], consequent: [null, 4, null, 0], climax: 4, tension: 0.3 },
      // One drop melódico
      { antecedent: [0, null, null, 4], consequent: [5, null, null, 0], climax: 5, tension: 0.4 },
      // Roots con espacio
      { antecedent: [0, 2, null, 4], consequent: [2, 0, null, null], climax: 4, tension: 0.35 },
    ],
    // Frases para clímax (chorus)
    climactic: [
      // Clímax alto
      { antecedent: [0, 4, 7, 9], consequent: [12, 9, 7, 4], climax: 12, tension: 0.9 },
      // Ascenso dramático
      { antecedent: [0, 2, 5, 7], consequent: [9, 7, 5, 0], climax: 9, tension: 0.8 },
      // Octava con resolución
      { antecedent: [0, 7, 12, 12], consequent: [9, 7, 4, 0], climax: 12, tension: 0.85 },
      // Intensidad sostenida
      { antecedent: [7, 9, 7, 9], consequent: [12, 9, 7, 4], climax: 12, tension: 0.75 },
      // Variantes de clímax añadidas: el chorus/solo SIEMPRE usa este pool para todos los
      // géneros de banda → con solo 4 frases se repetía. Ahora 8 = estribillos más variados.
      { antecedent: [7, 9, 11, 12], consequent: [11, 9, 7, 4], climax: 12, tension: 0.85 },
      { antecedent: [0, 5, 9, 12], consequent: [11, 9, 5, 2], climax: 12, tension: 0.8 },
      { antecedent: [4, 7, 9, 12], consequent: [14, 12, 9, 7], climax: 14, tension: 0.9 },
      { antecedent: [12, 11, 9, 7], consequent: [9, 7, 4, 0], climax: 12, tension: 0.7 },
    ],
    // Frases oscuras (grunge, metal)
    dark: [
      // Tensión cromática
      { antecedent: [0, 1, 0, 3], consequent: [1, 0, null, 0], climax: 3, tension: 0.7 },
      // Tritono con resolución
      { antecedent: [0, 6, 5, 6], consequent: [5, 3, 1, 0], climax: 6, tension: 0.8 },
      // Disonancia controlada
      { antecedent: [0, null, 1, 3], consequent: [1, 0, null, 0], climax: 3, tension: 0.65 },
    ],
    // Frases LATINAS (salsa/latin/bossa): mambos y moñas con arpegios y síncopa, en vez
    // del 'standard' genérico de rock. Da carácter idiomático a la trompeta/piano.
    latin: [
      { antecedent: [0, 4, 7, 9], consequent: [7, 5, 4, 2], climax: 9, tension: 0.6 },
      { antecedent: [12, 9, 7, 9], consequent: [5, 4, 2, 0], climax: 12, tension: 0.65 },
      { antecedent: [0, 2, 4, 5], consequent: [7, 9, 7, 4], climax: 9, tension: 0.55 },
      { antecedent: [7, null, 9, 12], consequent: [9, 7, 5, 4], climax: 12, tension: 0.6 },
      { antecedent: [4, 7, 5, 4], consequent: [2, 4, 2, 0], climax: 7, tension: 0.5 },
    ],
  };

  /**
   * Mapeo de géneros a tipos de frase
   */
  const GENRE_PHRASE_TYPE = {
    rock: 'standard',
    punk: 'standard',
    metal: 'dark',
    grunge: 'dark',
    blues: 'blues',
    reggae: 'offbeat',
    ska: 'offbeat',
    funkrock: 'standard',
    pop: 'climactic',
    hardrock: 'standard',
    salsa: 'latin',
    latin: 'latin',
    bossanova: 'latin',
    soul: 'blues',
    funk: 'standard',
  };

  // Las VARIANTES DE BATERÍA de los géneros de banda (BAND_DRUM_VARIANTS) viven en variantes-de-bateria-de-banda.js
  // desde el 2026-11-21: cuelgan de este mismo namespace (window.BandComposerData), que ese archivo completa.

  // EL ROL QUE NO SE VA (2026-10-18, PLAN-DIEZ F6, lector compone-y-no-suena: bossanova.guitar_rhythm muda en
  // TODOS los estribillos y solos, 3 de 3 canciones). Las listas de sección de arriba describen qué ENTRA y SALE;
  // hay géneros donde un instrumento es el motor y no sale nunca: la batida del violão es la bossa (la de
  // finales de los 50), y el estribillo con teclado, metales y cuerdas sin ella suena a otra música. Se declara aquí, una vez,
  // en vez de copiarlo en cada fila. Knob: window.ROLES_QUE_NO_SE_VAN = false.
  const ROLES_QUE_NO_SE_VAN = {
    bossanova: ['guitar-rhythm'],
  };

  window.BandComposerData = {
    SONG_STRUCTURES,
    ROLES_QUE_NO_SE_VAN,
    RIFF_TEMPLATES,
    DRUM_FILLS,
    DRUM_PATTERNS,
    ARRANGEMENT_TO_SONG_SECTION,
    MELODIC_PHRASE_TEMPLATES,
    GENRE_PHRASE_TYPE,
  };
})();
