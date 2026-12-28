/**
 * DIRECTOR MUSICAL v1 (auditoría composición 07-23 — "falta un director por género que decida
 * quién habla, quién responde, quién acompaña y quién se calla").
 * ============================================================================
 * CONTRATO ÚNICO declarativo: (género, fase-macro) → { trackId: { papel, vol } }.
 * Los APLICADORES existentes lo CONSULTAN y, si el director habla, OBEDECEN; si el
 * director no tiene tabla para el género, devuelven null y cada aplicador conserva su
 * lógica actual → despliegue de RIESGO CERO género a género.
 *
 * v1 gobierna el VOLUMEN por fase (el "quién habla" audible) en el governor de
 * respiración de run-bar — el punto con doble gobierno (breathe vs arco étnico vs
 * spotlight, 4 knobs-parche arbitrando). Papeles declarados (para consumo futuro de
 * generadores): protagonista · responde · acompana · colchon · descansa.
 *
 * ALCANCE v1 (los géneros donde la auditoría oyó el problema):
 *   - techno/minimal/techhouse ("sin motivo → el arp presenta, el lead entra después")
 *   - psytrance/goa/trance/acid ("bucle denso sin escenas → valles con 303 presente")
 *   - celtic ("la flauta no dialoga, drone estático → flauta entra POR SECCIONES")
 *   - indian (mismo modelo de sesión que celta: saz protagonista, bansuri responde)
 * EXCLUIDOS a propósito: flamenco y arabic (tienen su propio director de texturas:
 * applyFlamencoSectionDynamics / applyArabicSectionDynamics), banda (SectionOrchestration
 * es su director) y atmosféricos (dramaturgia propia).
 *
 * Trace: window.__directorTrace (último contrato servido, para headless).
 */
(function () {
  'use strict';

  // Fase macro → clave de escena del director.
  function escenaDeFase(fase) {
    const f = String(fase || 'groove').toLowerCase();
    if (/intro/.test(f)) return 'intro';
    if (/build/.test(f)) return 'build';
    if (/peak|drop|chorus/.test(f)) return 'clímax';
    if (/break|breakdown/.test(f)) return 'valle';
    if (/final/.test(f)) return 'final';
    if (/outro/.test(f)) return 'outro';
    return 'groove';
  }

  // ── PARTITURAS DEL DIRECTOR ─────────────────────────────────────────────────────────
  // Por género: escena → { trackId: [papel, vol 0..1] }. vol es el multiplicador sobre el
  // volumen pleno melódico (mismo dominio que targetMul del governor de respiración).
  const PARTITURAS = {

    // AMPLIACIÓN 2026-07-28 (Fase 6 del plan). El director existía con papeles declarados
    // —protagonista/responde/acompana/colchon/descansa— pero solo cubría CUATRO géneros de
    // 58: el resto no tenía partitura, así que todas sus voces sonaban con la misma
    // importancia todo el rato. Ese es exactamente el "denso pero plano" del diagnóstico:
    // no falta contenido, falta JERARQUÍA. Una mezcla se entiende porque en cada momento
    // hay UNA voz delante y las demás le hacen sitio.
    //
    // El criterio no es genérico: en cada familia manda quien manda de verdad.

    // HOUSE: el acorde ES el género (piano/stab). El lead entra tarde y nunca tapa.
    house: {
      intro: { chords: ['protagonista', 0.65], lead: ['descansa', 0.0], pad: ['colchon', 0.35], arp: ['descansa', 0.0], synth_stab: ['descansa', 0.0], keys: ['colchon', 0.3] },
      groove: { chords: ['protagonista', 0.8], lead: ['responde', 0.6], pad: ['colchon', 0.5], arp: ['acompana', 0.5], synth_stab: ['acompana', 0.55], keys: ['acompana', 0.55] },
      build: { chords: ['protagonista', 0.85], lead: ['responde', 0.7], pad: ['colchon', 0.6], arp: ['acompana', 0.6], synth_stab: ['acompana', 0.65], keys: ['acompana', 0.6] },
      'clímax': { lead: ['protagonista', 0.95], chords: ['acompana', 0.8], pad: ['colchon', 0.65], arp: ['acompana', 0.7], synth_stab: ['responde', 0.75], keys: ['acompana', 0.6] },
      valle: { pad: ['protagonista', 0.6], chords: ['acompana', 0.45], lead: ['descansa', 0.0], arp: ['descansa', 0.0], synth_stab: ['descansa', 0.0], keys: ['colchon', 0.3] },
      final: { lead: ['protagonista', 0.95], chords: ['acompana', 0.8], pad: ['colchon', 0.6], arp: ['acompana', 0.65], synth_stab: ['responde', 0.7], keys: ['acompana', 0.55] },
      outro: { chords: ['protagonista', 0.6], pad: ['colchon', 0.4], lead: ['descansa', 0.0], arp: ['descansa', 0.0], synth_stab: ['descansa', 0.0], keys: ['colchon', 0.25] },
    },
    // FUSIÓN (2026-08-26, oído: "las trompetas/tubas quedan tapadas"): los metales son
    // MEDIA IDENTIDAD del género (acid jazz/breaks de cine/fanfarria) y vivían bajo la respiración
    // genérica a nivel de colchón. Partitura propia: el lead cuenta la historia, el
    // brass RESPONDE audible en el cuerpo y MANDA en el clímax (el tutti de metales es
    // el momento fusión por excelencia); pad/arp son la máquina — colchón que nunca
    // desaparece del todo, pero detrás.
    fusion: {
      intro: { instrument: ['colchon', 0.4], lead: ['responde', 0.45], brass: ['descansa', 0.0], pad: ['colchon', 0.5], arp: ['acompana', 0.5], chords: ['colchon', 0.4], keys: ['colchon', 0.35], synth_stab: ['descansa', 0.0] },
      groove: { instrument: ['acompana', 0.7], lead: ['protagonista', 0.85], brass: ['responde', 0.8], arp: ['acompana', 0.7], pad: ['colchon', 0.6], chords: ['acompana', 0.55], keys: ['acompana', 0.5], synth_stab: ['acompana', 0.6] },
      build: { instrument: ['acompana', 0.72], lead: ['protagonista', 0.9], brass: ['acompana', 0.8], arp: ['acompana', 0.75], pad: ['colchon', 0.65], chords: ['colchon', 0.55], keys: ['colchon', 0.5], synth_stab: ['acompana', 0.65] },
      'clímax': { instrument: ['responde', 0.75], brass: ['protagonista', 0.95], lead: ['responde', 0.9], arp: ['acompana', 0.8], pad: ['colchon', 0.7], chords: ['colchon', 0.6], keys: ['colchon', 0.55], synth_stab: ['responde', 0.72] },
      valle: { instrument: ['colchon', 0.45], pad: ['protagonista', 0.6], lead: ['responde', 0.35], brass: ['descansa', 0.0], arp: ['descansa', 0.0], chords: ['colchon', 0.4], keys: ['colchon', 0.3], synth_stab: ['descansa', 0.0] },
      final: { instrument: ['responde', 0.75], brass: ['protagonista', 1.0], lead: ['responde', 0.9], arp: ['acompana', 0.8], pad: ['colchon', 0.7], chords: ['colchon', 0.6], keys: ['colchon', 0.55], synth_stab: ['responde', 0.7] },
      outro: { instrument: ['colchon', 0.3], pad: ['protagonista', 0.55], brass: ['descansa', 0.0], lead: ['descansa', 0.0], arp: ['acompana', 0.4], chords: ['colchon', 0.3], keys: ['colchon', 0.25], synth_stab: ['descansa', 0.0] },
    },
    // FUSIÓN, BANDO MÁQUINA (oído 08-26 "algunas canciones no parecen temazos"): la
    // partitura de arriba se escribió cuando fusión era solo electro-funk — brass
    // protagonista del clímax vale para la banda, pero en las 22 caras máquina era o
    // una trompeta mandando sobre un hard-techno o un clímax SIN protagonista (plano).
    // Aquí manda el LEAD (la voz de la cara), el brass/voz invitada RESPONDE y el
    // arp es el motor que nunca cede.
    'fusion-maquina': {
      intro: { instrument: ['descansa', 0.0], arp: ['acompana', 0.55], pad: ['colchon', 0.5], lead: ['responde', 0.4], brass: ['descansa', 0.0], chords: ['colchon', 0.4], keys: ['colchon', 0.3], synth_stab: ['descansa', 0.0], perc: ['descansa', 0.0] },
      groove: { instrument: ['colchon', 0.4], lead: ['protagonista', 0.78], arp: ['acompana', 0.68], brass: ['responde', 0.72], pad: ['colchon', 0.55], chords: ['acompana', 0.5], keys: ['colchon', 0.4], synth_stab: ['acompana', 0.55], perc: ['descansa', 0.0] },
      build: { instrument: ['colchon', 0.42], lead: ['protagonista', 0.86], arp: ['acompana', 0.76], brass: ['responde', 0.78], pad: ['colchon', 0.62], chords: ['colchon', 0.52], keys: ['colchon', 0.42], synth_stab: ['acompana', 0.62], perc: ['acompana', 0.55] },
      'clímax': { instrument: ['acompana', 0.5], lead: ['protagonista', 1.0], arp: ['acompana', 0.85], brass: ['responde', 0.85], pad: ['colchon', 0.72], chords: ['colchon', 0.6], keys: ['colchon', 0.5], synth_stab: ['responde', 0.74], perc: ['acompana', 0.68] },
      valle: { instrument: ['colchon', 0.35], pad: ['protagonista', 0.62], lead: ['responde', 0.35], arp: ['descansa', 0.0], brass: ['descansa', 0.0], chords: ['colchon', 0.4], keys: ['colchon', 0.3], synth_stab: ['descansa', 0.0], perc: ['descansa', 0.0] },
      final: { instrument: ['acompana', 0.5], lead: ['protagonista', 1.0], arp: ['acompana', 0.85], brass: ['responde', 0.8], pad: ['colchon', 0.72], chords: ['colchon', 0.6], keys: ['colchon', 0.5], synth_stab: ['responde', 0.72], perc: ['acompana', 0.6] },
      outro: { instrument: ['descansa', 0.0], pad: ['protagonista', 0.55], arp: ['acompana', 0.4], lead: ['descansa', 0.0], brass: ['descansa', 0.0], chords: ['colchon', 0.3], keys: ['colchon', 0.25], synth_stab: ['descansa', 0.0] },
    },
    // ── TANDA A-C (plan dirección artística 2026-08-26) ─────────────────────────
    // FLAMENCO: el cante/falseta manda, el rasgueo contesta — y el respiro del valle
    // lo lleva la guitarra sola (el tablao no conoce el tutti constante).
    flamenco: {
      // LA GUITARRA ABRE (2026-12-26, «un flamenco lo más bonito y escuchable»). La entrada era el rasgueo solo, a media
      // voz, con la falseta apagada: medido en una soleá, 45 segundos a −29,9 dB antes de que la canción (a −19,9)
      // empezara de verdad. En el tablao es al revés: la guitarra abre con su falseta, templando, y el compás entra
      // después. La falseta ya estaba escrita para esos compases; solo tenía el fader en cero.
      intro: { lead: ['protagonista', 0.85], guitar_rhythm: ['acompana', 0.6] },
      groove: { lead: ['protagonista', 0.9], guitar_rhythm: ['acompana', 0.68] },
      build: { lead: ['protagonista', 0.95], guitar_rhythm: ['acompana', 0.75] },
      'clímax': { lead: ['protagonista', 1.0], guitar_rhythm: ['acompana', 0.8] },
      // EL VALLE ES EL SOLO DE FALSETA (2026-11-10, espía de setChannelVolume). Aquí ponía al rasgueo de protagonista y
      // a la falseta a descansar, al revés de lo que el género compone: flamenco-melody escribe el solo en el break
      // («la guitarra se luce») y el rasgueo no escribe nada, y la textura de sección (flamenco-idiom) sube la falseta
      // y deja el rasgueo en un golpe fantasma. Resultado medido: la falseta entraba a 1,00 y este contrato la apagaba
      // a la mitad cada compás (0,50 → 0,25 → 0,13 → 0,06): ocho compases de break con el solista inaudible y nadie
      // más tocando.
      valle: { lead: ['protagonista', 1.0], guitar_rhythm: ['colchon', 0.14] },
      final: { lead: ['protagonista', 1.0], guitar_rhythm: ['acompana', 0.8] },
      outro: { guitar_rhythm: ['protagonista', 0.55], lead: ['descansa', 0.0] },
    },
    // BALKAN: la fanfarria por TURNOS — el clarinete cuenta, los metales responden y
    // toman el clímax (el tutti de fanfarria), el acordeón sostiene el oom-pah.
    balkan: {
      intro: { chords: ['protagonista', 0.6], lead: ['descansa', 0.0], brass: ['descansa', 0.0], instrument: ['colchon', 0.35] },
      groove: { lead: ['protagonista', 0.88], brass: ['responde', 0.7], chords: ['acompana', 0.55], instrument: ['acompana', 0.5] },
      build: { brass: ['protagonista', 0.9], lead: ['responde', 0.75], chords: ['acompana', 0.6], instrument: ['acompana', 0.5] },
      'clímax': { brass: ['protagonista', 1.0], lead: ['responde', 0.8], chords: ['acompana', 0.62], instrument: ['acompana', 0.55] },
      valle: { chords: ['protagonista', 0.6], lead: ['responde', 0.4], brass: ['descansa', 0.0], instrument: ['colchon', 0.35] },
      final: { brass: ['protagonista', 1.0], lead: ['responde', 0.82], chords: ['acompana', 0.62], instrument: ['acompana', 0.55] },
      outro: { chords: ['protagonista', 0.5], lead: ['descansa', 0.0], brass: ['descansa', 0.0], instrument: ['colchon', 0.3] },
    },
    // BALKANBEATS: mismo modelo con su plantilla (violín/flauta/cuerdas + beat).
    balkanbeats: {
      intro: { chords: ['protagonista', 0.55], lead: ['descansa', 0.0], brass: ['descansa', 0.0], flute: ['descansa', 0.0], strings: ['colchon', 0.35], pad: ['colchon', 0.35] },
      groove: { lead: ['protagonista', 0.88], brass: ['responde', 0.68], flute: ['responde', 0.55], chords: ['acompana', 0.55], strings: ['colchon', 0.4], pad: ['colchon', 0.4] },
      build: { brass: ['protagonista', 0.9], lead: ['responde', 0.75], flute: ['acompana', 0.6], chords: ['acompana', 0.6], strings: ['colchon', 0.45], pad: ['colchon', 0.4] },
      'clímax': { brass: ['protagonista', 1.0], lead: ['responde', 0.8], flute: ['acompana', 0.65], chords: ['acompana', 0.62], strings: ['acompana', 0.5], pad: ['colchon', 0.45] },
      valle: { strings: ['protagonista', 0.55], chords: ['acompana', 0.45], lead: ['descansa', 0.0], brass: ['descansa', 0.0], flute: ['responde', 0.4], pad: ['colchon', 0.35] },
      final: { brass: ['protagonista', 1.0], lead: ['responde', 0.82], flute: ['acompana', 0.65], chords: ['acompana', 0.62], strings: ['acompana', 0.5], pad: ['colchon', 0.45] },
      outro: { chords: ['protagonista', 0.5], strings: ['colchon', 0.35], lead: ['descansa', 0.0], brass: ['descansa', 0.0], flute: ['descansa', 0.0], pad: ['colchon', 0.3] },
    },
    // SOUL: el sax cuenta la historia, los stabs de trombón son el personaje que
    // responde — y en el clímax la sección ENTERA toma el frente (Memphis).
    soul: {
      intro: { keys: ['protagonista', 0.7], guitar_lead: ['descansa', 0.0], brass: ['descansa', 0.0], strings: ['colchon', 0.3] },
      groove: { guitar_lead: ['protagonista', 0.85], brass: ['responde', 0.7], keys: ['acompana', 0.55], strings: ['colchon', 0.35] },
      build: { guitar_lead: ['protagonista', 0.9], brass: ['responde', 0.78], keys: ['acompana', 0.58], strings: ['colchon', 0.4] },
      'clímax': { brass: ['protagonista', 0.95], guitar_lead: ['responde', 0.85], keys: ['acompana', 0.6], strings: ['acompana', 0.5] },
      valle: { keys: ['protagonista', 0.65], guitar_lead: ['descansa', 0.0], brass: ['descansa', 0.0], strings: ['colchon', 0.35] },
      final: { brass: ['protagonista', 0.95], guitar_lead: ['responde', 0.88], keys: ['acompana', 0.6], strings: ['acompana', 0.5] },
      outro: { keys: ['protagonista', 0.55], guitar_lead: ['descansa', 0.0], brass: ['descansa', 0.0], strings: ['colchon', 0.3] },
    },
    // FUNK: el clavinet es el motor (nunca protagonista, nunca callado), el rhodes
    // canta, y los vientos son el personaje que entra a rematar.
    funk: {
      intro: { keys: ['acompana', 0.6], lead: ['descansa', 0.0], brass: ['descansa', 0.0], pad: ['colchon', 0.3] },
      groove: { lead: ['protagonista', 0.85], keys: ['acompana', 0.65], brass: ['responde', 0.7], pad: ['colchon', 0.35] },
      build: { lead: ['protagonista', 0.9], keys: ['acompana', 0.68], brass: ['responde', 0.78], pad: ['colchon', 0.38] },
      'clímax': { brass: ['protagonista', 0.95], lead: ['responde', 0.85], keys: ['acompana', 0.7], pad: ['colchon', 0.4] },
      valle: { keys: ['protagonista', 0.62], lead: ['descansa', 0.0], brass: ['descansa', 0.0], pad: ['colchon', 0.32] },
      final: { brass: ['protagonista', 0.95], lead: ['responde', 0.88], keys: ['acompana', 0.7], pad: ['colchon', 0.4] },
      outro: { keys: ['protagonista', 0.55], lead: ['descansa', 0.0], brass: ['descansa', 0.0], pad: ['colchon', 0.3] },
    },
    // DUBSTEP: el BAJO es el protagonista — el lead comenta, el pad da el aire.
    dubstep: {
      intro: { pad: ['protagonista', 0.55], reese: ['descansa', 0.0], bass_synth: ['colchon', 0.4], lead: ['descansa', 0.0], chords: ['colchon', 0.3], instrument: ['colchon', 0.3] },
      groove: { reese: ['protagonista', 0.9], bass_synth: ['acompana', 0.7], lead: ['responde', 0.6], pad: ['colchon', 0.5], chords: ['acompana', 0.45], instrument: ['acompana', 0.4] },
      build: { lead: ['protagonista', 0.85], reese: ['acompana', 0.75], bass_synth: ['acompana', 0.7], pad: ['colchon', 0.55], chords: ['colchon', 0.45], instrument: ['colchon', 0.4] },
      'clímax': { reese: ['protagonista', 1.0], bass_synth: ['acompana', 0.8], lead: ['responde', 0.7], pad: ['colchon', 0.55], chords: ['colchon', 0.45], instrument: ['acompana', 0.45] },
      valle: { pad: ['protagonista', 0.6], reese: ['descansa', 0.0], bass_synth: ['colchon', 0.4], lead: ['responde', 0.35], chords: ['colchon', 0.35], instrument: ['colchon', 0.3] },
      final: { reese: ['protagonista', 1.0], bass_synth: ['acompana', 0.8], lead: ['responde', 0.72], pad: ['colchon', 0.55], chords: ['colchon', 0.45], instrument: ['acompana', 0.45] },
      outro: { pad: ['protagonista', 0.5], reese: ['descansa', 0.0], bass_synth: ['colchon', 0.35], lead: ['descansa', 0.0], chords: ['colchon', 0.3], instrument: ['colchon', 0.25] },
    },
    // TANDA D (plan 08-26): la ORQUESTA — el género del tutti y el solo. El modelo es
    // la ALTERNANCIA: solo (una voz con la orquesta detrás) → tutti (todas al frente,
    // solo en el clímax). Sin esto la orquesta sonaba a colchón continuo sin dramaturgia.
    classical: {
      intro: { keys: ['protagonista', 0.65], lead: ['descansa', 0.0], strings: ['colchon', 0.4], winds: ['descansa', 0.0], instrument: ['descansa', 0.0], chords: ['colchon', 0.35], pad: ['colchon', 0.3] },
      groove: { lead: ['protagonista', 0.85], strings: ['acompana', 0.55], winds: ['responde', 0.5], keys: ['acompana', 0.5], instrument: ['responde', 0.4], chords: ['colchon', 0.4], pad: ['colchon', 0.35] },
      build: { strings: ['protagonista', 0.8], lead: ['responde', 0.65], winds: ['acompana', 0.55], keys: ['acompana', 0.5], instrument: ['acompana', 0.45], chords: ['acompana', 0.45], pad: ['colchon', 0.4] },
      'clímax': { lead: ['protagonista', 0.95], strings: ['acompana', 0.75], winds: ['acompana', 0.65], keys: ['acompana', 0.55], instrument: ['acompana', 0.55], chords: ['acompana', 0.5], pad: ['colchon', 0.45] },
      valle: { winds: ['protagonista', 0.6], keys: ['acompana', 0.45], lead: ['descansa', 0.0], strings: ['colchon', 0.35], instrument: ['responde', 0.35], chords: ['colchon', 0.3], pad: ['colchon', 0.3] },
      final: { lead: ['protagonista', 1.0], strings: ['acompana', 0.8], winds: ['acompana', 0.7], keys: ['acompana', 0.6], instrument: ['acompana', 0.55], chords: ['acompana', 0.55], pad: ['colchon', 0.5] },
      outro: { strings: ['protagonista', 0.5], keys: ['acompana', 0.4], lead: ['descansa', 0.0], winds: ['descansa', 0.0], instrument: ['descansa', 0.0], chords: ['colchon', 0.3], pad: ['colchon', 0.3] },
    },
    // CINEMATIC: el cello narra grave, el horn responde, y el clímax es el TUTTI de
    // trailer (cuerda al frente con el metal encima); el valle es el piano solo.
    cinematic: {
      intro: { pad: ['protagonista', 0.5], keys: ['responde', 0.4], lead: ['descansa', 0.0], strings: ['colchon', 0.35], brass: ['descansa', 0.0], winds: ['descansa', 0.0], arp: ['colchon', 0.3] },
      groove: { lead: ['protagonista', 0.85], strings: ['acompana', 0.55], brass: ['responde', 0.5], keys: ['acompana', 0.45], pad: ['colchon', 0.4], winds: ['responde', 0.4], arp: ['colchon', 0.35] },
      build: { strings: ['protagonista', 0.85], brass: ['acompana', 0.65], lead: ['responde', 0.7], keys: ['acompana', 0.5], pad: ['colchon', 0.45], winds: ['acompana', 0.5], arp: ['acompana', 0.4] },
      'clímax': { strings: ['protagonista', 0.95], brass: ['acompana', 0.85], lead: ['responde', 0.8], keys: ['acompana', 0.55], pad: ['colchon', 0.5], winds: ['acompana', 0.6], arp: ['acompana', 0.45] },
      valle: { keys: ['protagonista', 0.6], pad: ['colchon', 0.4], lead: ['descansa', 0.0], strings: ['colchon', 0.3], brass: ['descansa', 0.0], winds: ['descansa', 0.0], arp: ['colchon', 0.3] },
      final: { strings: ['protagonista', 1.0], brass: ['acompana', 0.9], lead: ['responde', 0.85], keys: ['acompana', 0.6], pad: ['colchon', 0.5], winds: ['acompana', 0.65], arp: ['acompana', 0.5] },
      outro: { keys: ['protagonista', 0.5], pad: ['colchon', 0.4], lead: ['descansa', 0.0], strings: ['colchon', 0.3], brass: ['descansa', 0.0], winds: ['descansa', 0.0], arp: ['descansa', 0.0] },
    },
    // TANDA E-F (plan 08-26): árabe, jamaicanos, urbanos, synthwave, pop y blues.
    // ÁRABE: el takht por turnos — el oud narra, el ney contesta en los huecos, el qanun
    // borda; el clímax NO es un tutti occidental: es el solista en su registro más alto.
    arabic: {
      intro: { instrument: ['protagonista', 0.6], lead: ['descansa', 0.0], ney: ['descansa', 0.0], strings: ['colchon', 0.35], pad: ['colchon', 0.3], chords: ['colchon', 0.3] },
      groove: { lead: ['protagonista', 0.88], ney: ['responde', 0.6], instrument: ['acompana', 0.5], strings: ['colchon', 0.4], pad: ['colchon', 0.35], chords: ['acompana', 0.4] },
      build: { ney: ['protagonista', 0.85], lead: ['responde', 0.65], instrument: ['acompana', 0.5], strings: ['acompana', 0.45], pad: ['colchon', 0.35], chords: ['colchon', 0.4] },
      'clímax': { lead: ['protagonista', 0.95], ney: ['responde', 0.7], instrument: ['acompana', 0.55], strings: ['acompana', 0.5], pad: ['colchon', 0.4], chords: ['acompana', 0.45] },
      valle: { instrument: ['protagonista', 0.6], lead: ['descansa', 0.0], ney: ['responde', 0.4], strings: ['colchon', 0.3], pad: ['colchon', 0.3], chords: ['colchon', 0.3] },
      final: { lead: ['protagonista', 0.95], ney: ['responde', 0.7], instrument: ['acompana', 0.55], strings: ['acompana', 0.5], pad: ['colchon', 0.4], chords: ['acompana', 0.45] },
      outro: { instrument: ['protagonista', 0.5], lead: ['descansa', 0.0], ney: ['descansa', 0.0], strings: ['colchon', 0.3], pad: ['colchon', 0.25], chords: ['colchon', 0.25] },
    },
    // REGGAE (+ska por alias): el riddim manda — el skank y el bubble NUNCA protagonizan
    // pero nunca callan; la trompeta entra a frasear y el dub del valle es órgano y aire.
    // + chords/instrument (2026-09-08): asiandub entra por alias y su blueprint llama `chords` al
    // skank y tiene `instrument` (sitar, 2ª voz); sin papel, el arco étnico los apagaba en groove.
    reggae: {
      intro: { organ: ['acompana', 0.5], guitar_rhythm: ['acompana', 0.55], lead: ['descansa', 0.0], brass: ['descansa', 0.0], keys: ['descansa', 0.0], pad: ['colchon', 0.3], chords: ['acompana', 0.55], instrument: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.82], guitar_rhythm: ['acompana', 0.6], organ: ['acompana', 0.5], brass: ['responde', 0.6], keys: ['colchon', 0.35], pad: ['colchon', 0.3], chords: ['acompana', 0.6], instrument: ['acompana', 0.45] },
      build: { brass: ['protagonista', 0.85], lead: ['responde', 0.65], guitar_rhythm: ['acompana', 0.62], organ: ['acompana', 0.52], keys: ['colchon', 0.35], pad: ['colchon', 0.32], chords: ['acompana', 0.62], instrument: ['acompana', 0.5] },
      'clímax': { brass: ['protagonista', 0.9], lead: ['responde', 0.75], guitar_rhythm: ['acompana', 0.65], organ: ['acompana', 0.55], keys: ['acompana', 0.4], pad: ['colchon', 0.35], chords: ['acompana', 0.65], instrument: ['responde', 0.55] },
      valle: { organ: ['protagonista', 0.6], guitar_rhythm: ['acompana', 0.5], lead: ['descansa', 0.0], brass: ['descansa', 0.0], keys: ['descansa', 0.0], pad: ['colchon', 0.3], chords: ['acompana', 0.5], instrument: ['responde', 0.35] },
      final: { brass: ['protagonista', 0.9], lead: ['responde', 0.78], guitar_rhythm: ['acompana', 0.65], organ: ['acompana', 0.55], keys: ['acompana', 0.4], pad: ['colchon', 0.35], chords: ['acompana', 0.65], instrument: ['responde', 0.55] },
      outro: { organ: ['protagonista', 0.5], guitar_rhythm: ['acompana', 0.45], lead: ['descansa', 0.0], brass: ['descansa', 0.0], keys: ['descansa', 0.0], pad: ['colchon', 0.25], chords: ['acompana', 0.45], instrument: ['descansa', 0.0] },
    },
    // ASIANDUB PROPIO (2026-09-29, «me suena fatal»; referentes del usuario: el asian
    // underground londinense de los 90 —dub, tabla y drum and bass— y el dub francés de
    // Lyon). Antes heredaba la partitura de REGGAE, cuyo clímax lo protagoniza `brass`
    // —que asiandub no tiene—: el lead BAJABA en el peak y groove y clímax sonaban con las
    // mismas capas (dramaturgia 1/100). El asian underground no es un riddim de banda: es
    // breakbeat con bajo dub, y lo indio entra a RÁFAGAS. Pistas de su blueprint: lead (sitar,
    // flauta o clarinete según la cara), instrument (2ª voz india), strings (drone), pad, chords
    // (el skank). Idea: cada fase suena distinta y el clímax es el momento MÁS lleno.
    //   intro  — la voz india sola sobre el drone (como abre el asian underground).
    //   groove — entra el solista con el riddim; el pad aún calla (hay a dónde crecer).
    //   build  — las ráfagas indias toman el mando y las cuerdas empujan.
    //   clímax — todas las capas: el solista arriba del todo y las ráfagas contestándole.
    //   valle  — el break dub: aire, ecos de la voz india, sin solista ni skank.
    // (Knob DIRECTOR_ASIANDUB_PROPIO pagado el 2026-10-20: partitura propia siempre.)
    asiandub: {
      intro: { instrument: ['protagonista', 0.6], strings: ['colchon', 0.4], pad: ['colchon', 0.3], lead: ['descansa', 0.0], chords: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.82], chords: ['acompana', 0.55], instrument: ['responde', 0.5], strings: ['colchon', 0.35], pad: ['descansa', 0.0] },
      build: { instrument: ['protagonista', 0.8], lead: ['responde', 0.62], strings: ['acompana', 0.5], chords: ['acompana', 0.58], pad: ['colchon', 0.32] },
      'clímax': { lead: ['protagonista', 0.95], instrument: ['responde', 0.7], strings: ['acompana', 0.6], chords: ['acompana', 0.65], pad: ['colchon', 0.42] },
      valle: { pad: ['protagonista', 0.5], instrument: ['responde', 0.42], strings: ['colchon', 0.35], lead: ['descansa', 0.0], chords: ['descansa', 0.0] },
      final: { lead: ['protagonista', 0.98], instrument: ['responde', 0.72], strings: ['acompana', 0.62], chords: ['acompana', 0.66], pad: ['colchon', 0.44] },
      outro: { instrument: ['protagonista', 0.5], pad: ['colchon', 0.3], strings: ['colchon', 0.3], lead: ['descansa', 0.0], chords: ['descansa', 0.0] },
    },
    // GYPSYSWING PROPIO (2026-09-29, lista de gypsyswing: "acordeón a 0.025"). Heredaba la de JAZZ,
    // donde `pad` es un pad de sinte y descansa siempre — pero aquí `pad` es el ACORDEÓN, la voz del
    // musette, y tocaba 200-300 notas por canción aparcado en 0,025 (la rampa lo dividía entre dos
    // cada compás). Y la de jazz da la intro, el valle y el outro al piano (`keys`), que gypsyswing no
    // tiene: tres fases sin nadie delante. El Hot Club se toca por TURNOS: el tema, el chorus del
    // solista, el del otro, el tema otra vez. La pompe y el contrabajo no salen aquí: no los dirige
    // nadie y no callan nunca (son el pulso). Pistas: lead (violín o guitarra jazz), pad (acordeón),
    // strings (colchón), brass (trompeta, a ratos). `instrument` tampoco: casi nunca existe (4 compases
    // en 3 canciones) y con papel se comía la plaza del acordeón cuando la premisa aprieta (tutti-roto
    // deja 2 voces en el clímax y ganaba él por rango).
    //   intro  — el solista expone el tema; el acordeón le contesta de lejos.
    //   groove — el primer chorus es del solista a solas con la pompe (con el acordeón también aquí
    //            la canción salía PLANA y sin respiro en el censo: no quedaba a dónde crecer).
    //   build  — cambio de turno: el chorus es del acordeón y el solista contesta.
    //   clímax — el solista vuelve arriba con todos detrás.
    //   valle  — el acordeón solo con la pompe (el vals musette).
    // (Knob DIRECTOR_GYPSYSWING_PROPIO pagado el 2026-10-20: partitura propia siempre.)
    gypsyswing: {
      intro: { lead: ['protagonista', 0.72], pad: ['responde', 0.35], strings: ['descansa', 0.0], brass: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.85], pad: ['descansa', 0.0], strings: ['descansa', 0.0], brass: ['descansa', 0.0] },
      build: { pad: ['protagonista', 0.8], lead: ['responde', 0.6], strings: ['colchon', 0.25], brass: ['descansa', 0.0] },
      'clímax': { lead: ['protagonista', 0.95], pad: ['responde', 0.55], brass: ['acompana', 0.4], strings: ['colchon', 0.3] },
      valle: { pad: ['protagonista', 0.45], lead: ['descansa', 0.0], strings: ['descansa', 0.0], brass: ['descansa', 0.0] },
      final: { lead: ['protagonista', 0.95], pad: ['responde', 0.55], brass: ['acompana', 0.4], strings: ['colchon', 0.3] },
      outro: { pad: ['protagonista', 0.5], lead: ['responde', 0.4], strings: ['descansa', 0.0], brass: ['descansa', 0.0] },
    },
    // TRAP (+drill/hiphop por alias): MENOS es el idioma — la campana/melodía flota sola
    // sobre el 808; el valle es casi vacío (el beat desnudo es un momento, no un fallo).
    trap: {
      intro: { pad: ['protagonista', 0.5], lead: ['descansa', 0.0], keys: ['colchon', 0.3], chords: ['colchon', 0.3] },
      groove: { lead: ['protagonista', 0.85], pad: ['colchon', 0.45], keys: ['acompana', 0.4], chords: ['colchon', 0.35] },
      build: { lead: ['protagonista', 0.88], pad: ['colchon', 0.5], keys: ['acompana', 0.42], chords: ['colchon', 0.38] },
      'clímax': { lead: ['protagonista', 0.95], pad: ['colchon', 0.55], keys: ['acompana', 0.45], chords: ['acompana', 0.4] },
      valle: { pad: ['protagonista', 0.45], lead: ['descansa', 0.0], keys: ['descansa', 0.0], chords: ['descansa', 0.0] },
      final: { lead: ['protagonista', 0.95], pad: ['colchon', 0.55], keys: ['acompana', 0.45], chords: ['acompana', 0.4] },
      outro: { pad: ['protagonista', 0.4], lead: ['descansa', 0.0], keys: ['descansa', 0.0], chords: ['descansa', 0.0] },
    },
    // SYNTHWAVE: el arp motorik nunca cede (es la autopista), el fm-piano narra encima
    // y el clímax es lead pleno CON el arp — nunca el arp solo.
    // 'motor' (2026-09-08): papel sin tope de notas por compás — 'acompana' lo dejaba en 5 (un pedal).
    synthwave: {
      intro: { arp: ['protagonista', 0.6], pad: ['colchon', 0.45], lead: ['descansa', 0.0], keys: ['colchon', 0.3], chords: ['colchon', 0.3] },
      groove: { lead: ['protagonista', 0.85], arp: ['motor', 0.7], pad: ['colchon', 0.5], keys: ['acompana', 0.4], chords: ['colchon', 0.35] },
      // LA MELODÍA SE RETIRA PARA LLEGAR (2026-09-24, "esas referencias tienen intención"): en la subida
      // el lead DESCANSA. El plan de capas ya lo pedía ("el lead calla para volver") pero aquí decía
      // 'responde 0.7' y ganaba: medido, el primer build sonaba con el lead a 0,62-0,78 y 5 voces, más
      // lleno que el estribillo que preparaba. Con la rampa del fader (×0,5 por compás) se oye como
      // una retirada de 4 compases mientras el arp sube, y el estribillo vuelve a ser la llegada.
      build: { arp: ['protagonista', 0.8], lead: ['descansa', 0.0], pad: ['colchon', 0.55], keys: ['acompana', 0.42], chords: ['colchon', 0.38] },
      'clímax': { lead: ['protagonista', 0.95], arp: ['motor', 0.78], pad: ['colchon', 0.6], keys: ['acompana', 0.45], chords: ['acompana', 0.4] },
      valle: { pad: ['protagonista', 0.55], arp: ['descansa', 0.0], lead: ['responde', 0.5], keys: ['colchon', 0.3], chords: ['colchon', 0.3] },   // el puente es el único respiro del motor (como el plan de capas)
      final: { lead: ['protagonista', 0.95], arp: ['motor', 0.8], pad: ['colchon', 0.6], keys: ['acompana', 0.45], chords: ['acompana', 0.42] },
      outro: { arp: ['protagonista', 0.5], pad: ['colchon', 0.4], lead: ['descansa', 0.0], keys: ['descansa', 0.0], chords: ['colchon', 0.28] },
    },
    // POP: la canción es la VOZ (lead) — todo lo demás le hace sitio siempre; el valle
    // es piano y voz (el momento íntimo del single).
    pop: {
      intro: { chords: ['protagonista', 0.6], lead: ['descansa', 0.0], keys: ['acompana', 0.45], guitar_rhythm: ['colchon', 0.35], pad: ['colchon', 0.3] },
      groove: { lead: ['protagonista', 0.88], chords: ['acompana', 0.5], keys: ['acompana', 0.45], guitar_rhythm: ['acompana', 0.45], pad: ['colchon', 0.35] },
      build: { lead: ['protagonista', 0.9], chords: ['acompana', 0.55], keys: ['acompana', 0.48], guitar_rhythm: ['acompana', 0.5], pad: ['colchon', 0.4] },
      'clímax': { lead: ['protagonista', 1.0], chords: ['acompana', 0.6], keys: ['acompana', 0.5], guitar_rhythm: ['acompana', 0.55], pad: ['colchon', 0.45] },
      valle: { keys: ['protagonista', 0.6], lead: ['responde', 0.45], chords: ['colchon', 0.35], guitar_rhythm: ['descansa', 0.0], pad: ['colchon', 0.3] },
      final: { lead: ['protagonista', 1.0], chords: ['acompana', 0.62], keys: ['acompana', 0.52], guitar_rhythm: ['acompana', 0.55], pad: ['colchon', 0.45] },
      outro: { keys: ['protagonista', 0.5], lead: ['descansa', 0.0], chords: ['colchon', 0.35], guitar_rhythm: ['descansa', 0.0], pad: ['colchon', 0.28] },
    },
    // BLUES: la guitarra cuenta SU pena, el sax contesta (twelve-bar de llamada y
    // respuesta), el órgano sostiene la iglesia; el valle es la guitarra casi sola.
    blues: {
      intro: { guitar_lead: ['responde', 0.5], pad: ['acompana', 0.45], lead: ['descansa', 0.0], brass: ['descansa', 0.0], guitar_rhythm: ['acompana', 0.5] },
      groove: { lead: ['protagonista', 0.85], brass: ['responde', 0.6], guitar_rhythm: ['acompana', 0.55], pad: ['acompana', 0.45], guitar_lead: ['responde', 0.5] },
      build: { lead: ['protagonista', 0.88], brass: ['responde', 0.68], guitar_rhythm: ['acompana', 0.58], pad: ['acompana', 0.48], guitar_lead: ['acompana', 0.5] },
      'clímax': { lead: ['protagonista', 0.95], brass: ['responde', 0.75], guitar_rhythm: ['acompana', 0.6], pad: ['acompana', 0.5], guitar_lead: ['acompana', 0.55] },
      valle: { lead: ['protagonista', 0.6], guitar_rhythm: ['acompana', 0.4], brass: ['descansa', 0.0], pad: ['colchon', 0.3], guitar_lead: ['descansa', 0.0] },
      final: { lead: ['protagonista', 0.95], brass: ['responde', 0.78], guitar_rhythm: ['acompana', 0.6], pad: ['acompana', 0.5], guitar_lead: ['acompana', 0.55] },
      outro: { guitar_rhythm: ['protagonista', 0.5], lead: ['responde', 0.4], brass: ['descansa', 0.0], pad: ['colchon', 0.3], guitar_lead: ['descansa', 0.0] },
    },
    // TRANCE: el pad NUNCA calla (es el colchón emocional) y el lead es el que cuenta la
    // historia; el valle lo deja solo, que es el breakdown clásico del género.
    // LA MELODÍA DE TRANCE SE REVELA EN EL BREAKDOWN Y LLEGA EN EL DROP (2026-09-24, el usuario: "esas
    // referencias tienen intención… no homogenices, que tengan mordida y carisma"). Esta partitura
    // contradecía su propia frase de arriba y al plan de capas (que calla al lead en groove y build y
    // lo pone de protagonista en el break): daba al lead 'protagonista 0.9' en el BUILD y solo
    // 'responde 0.35' en el VALLE — y como el director manda sobre los vetos del plan, la melodía sonaba
    // en todas partes (medido: sin pausa antes del primer clímax) y el breakdown no era de nadie.
    // El gesto de trance no es el de synthwave (callar para volver): es REVELAR e INSINUAR. El groove
    // la lleva ligera, el build la insinúa bajo el arp y la caja (0,4), el breakdown la desnuda sobre
    // el pad y el drop la suelta entera: de 0,4 a 1,0, unos +8 dB de llegada.
    trance: {
      intro: { pad: ['protagonista', 0.55], arp: ['acompana', 0.5], lead: ['descansa', 0.0], chords: ['colchon', 0.35], synth_stab: ['descansa', 0.0], keys: ['descansa', 0.0] },
      groove: { arp: ['protagonista', 0.75], lead: ['responde', 0.5], pad: ['colchon', 0.6], chords: ['colchon', 0.5], synth_stab: ['acompana', 0.55], keys: ['colchon', 0.4] },
      build: { arp: ['protagonista', 0.85], lead: ['responde', 0.4], pad: ['colchon', 0.7], chords: ['colchon', 0.55], synth_stab: ['responde', 0.65], keys: ['colchon', 0.45] },
      'clímax': { lead: ['protagonista', 1.0], arp: ['acompana', 0.85], pad: ['colchon', 0.8], chords: ['colchon', 0.6], synth_stab: ['responde', 0.8], keys: ['colchon', 0.5] },
      valle: { lead: ['protagonista', 0.85], pad: ['colchon', 0.7], arp: ['descansa', 0.0], chords: ['colchon', 0.4], synth_stab: ['descansa', 0.0], keys: ['descansa', 0.0] },
      final: { lead: ['protagonista', 1.0], arp: ['acompana', 0.8], pad: ['colchon', 0.75], chords: ['colchon', 0.6], synth_stab: ['responde', 0.75], keys: ['colchon', 0.5] },
      outro: { pad: ['protagonista', 0.6], arp: ['acompana', 0.45], lead: ['descansa', 0.0], chords: ['colchon', 0.3], synth_stab: ['descansa', 0.0], keys: ['descansa', 0.0] },
    },
    // BANDA DE ROCK: manda la guitarra solista, y el teclado NO compite con ella —
    // meterlos a la vez al frente es el error clásico que hace que una banda suene a papilla.
    rock: {
      intro: { guitar_rhythm: ['protagonista', 0.7], guitar_lead: ['descansa', 0.0], keys: ['colchon', 0.3], pad: ['colchon', 0.25], strings: ['descansa', 0.0], lead: ['descansa', 0.0] },
      groove: { guitar_rhythm: ['acompana', 0.75], guitar_lead: ['protagonista', 0.85], keys: ['acompana', 0.45], pad: ['colchon', 0.3], strings: ['colchon', 0.3], lead: ['responde', 0.6] },
      build: { guitar_lead: ['protagonista', 0.9], guitar_rhythm: ['acompana', 0.8], keys: ['acompana', 0.5], pad: ['colchon', 0.35], strings: ['colchon', 0.4], lead: ['responde', 0.65] },
      'clímax': { guitar_lead: ['protagonista', 1.0], guitar_rhythm: ['acompana', 0.85], keys: ['acompana', 0.55], pad: ['colchon', 0.4], strings: ['acompana', 0.5], lead: ['responde', 0.7] },
      valle: { keys: ['protagonista', 0.6], guitar_rhythm: ['acompana', 0.45], guitar_lead: ['descansa', 0.0], pad: ['colchon', 0.35], strings: ['colchon', 0.35], lead: ['descansa', 0.0] },
      final: { guitar_lead: ['protagonista', 1.0], guitar_rhythm: ['acompana', 0.85], keys: ['acompana', 0.5], pad: ['colchon', 0.35], strings: ['acompana', 0.45], lead: ['responde', 0.7] },
      outro: { guitar_rhythm: ['protagonista', 0.6], guitar_lead: ['responde', 0.4], keys: ['colchon', 0.3], pad: ['colchon', 0.25], strings: ['descansa', 0.0], lead: ['descansa', 0.0] },
    },
    // JAZZ: el modelo es la RUEDA DE SOLOS. Cada sección cambia de solista y el resto
    // acompaña — es lo contrario de una mezcla pop, donde el protagonista no se mueve.
    jazz: {
      intro: { keys: ['protagonista', 0.7], lead: ['descansa', 0.0], brass: ['descansa', 0.0], strings: ['descansa', 0.0], pad: ['descansa', 0.0], chords: ['acompana', 0.4] },
      groove: { lead: ['protagonista', 0.85], keys: ['acompana', 0.55], brass: ['responde', 0.5], chords: ['acompana', 0.5], strings: ['descansa', 0.0], pad: ['descansa', 0.0] },
      build: { brass: ['protagonista', 0.85], lead: ['responde', 0.6], keys: ['acompana', 0.55], chords: ['acompana', 0.5], strings: ['colchon', 0.3], pad: ['descansa', 0.0] },
      'clímax': { lead: ['protagonista', 0.95], brass: ['responde', 0.75], keys: ['acompana', 0.6], chords: ['acompana', 0.55], strings: ['colchon', 0.35], pad: ['descansa', 0.0] },
      valle: { keys: ['protagonista', 0.65], chords: ['acompana', 0.4], lead: ['descansa', 0.0], brass: ['descansa', 0.0], strings: ['descansa', 0.0], pad: ['descansa', 0.0] },
      final: { brass: ['protagonista', 0.9], lead: ['responde', 0.7], keys: ['acompana', 0.6], chords: ['acompana', 0.55], strings: ['colchon', 0.35], pad: ['descansa', 0.0] },
      outro: { keys: ['protagonista', 0.55], lead: ['responde', 0.35], brass: ['descansa', 0.0], chords: ['acompana', 0.35], strings: ['descansa', 0.0], pad: ['descansa', 0.0] },
    },
    // SALSA: manda la sección de METALES en los mambos, y el piano lleva el montuno
    // debajo SIN parar. En el valle canta el piano solo, que es el descanso del arreglo.
    salsa: {
      intro: { brass: ['protagonista', 0.85], keys: ['acompana', 0.7], guitar_lead: ['descansa', 0.0], strings: ['descansa', 0.0], pad: ['descansa', 0.0], chords: ['acompana', 0.45] },   // los metales abren (2026-09-30)
      groove: { keys: ['acompana', 0.7], guitar_lead: ['protagonista', 0.8], brass: ['responde', 0.65], strings: ['colchon', 0.35], chords: ['acompana', 0.5], pad: ['descansa', 0.0] },
      build: { brass: ['protagonista', 0.9], guitar_lead: ['responde', 0.7], keys: ['acompana', 0.7], strings: ['colchon', 0.4], chords: ['acompana', 0.5], pad: ['descansa', 0.0] },
      'clímax': { brass: ['protagonista', 1.0], guitar_lead: ['responde', 0.8], keys: ['acompana', 0.75], strings: ['acompana', 0.5], chords: ['acompana', 0.55], pad: ['descansa', 0.0] },
      valle: { keys: ['protagonista', 0.7], chords: ['acompana', 0.4], brass: ['descansa', 0.0], guitar_lead: ['descansa', 0.0], strings: ['colchon', 0.3], pad: ['descansa', 0.0] },
      final: { brass: ['protagonista', 1.0], guitar_lead: ['responde', 0.8], keys: ['acompana', 0.75], strings: ['acompana', 0.5], chords: ['acompana', 0.55], pad: ['descansa', 0.0] },
      outro: { keys: ['protagonista', 0.6], brass: ['responde', 0.4], guitar_lead: ['descansa', 0.0], strings: ['descansa', 0.0], chords: ['acompana', 0.35], pad: ['descansa', 0.0] },
    },
    // MEDIEVAL: el BORDÓN no calla nunca (es el suelo del periodo) y el protagonista rota
    // entre laúd, salterio y flauta. El valle deja la voz sola, que es el canto llano.
    medieval: {
      intro: { pad: ['protagonista', 0.55], lead: ['descansa', 0.0], chords: ['acompana', 0.4], strings: ['colchon', 0.3], flute: ['descansa', 0.0], keys: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.8], pad: ['colchon', 0.55], chords: ['acompana', 0.55], strings: ['acompana', 0.45], flute: ['responde', 0.5], keys: ['colchon', 0.35] },
      build: { lead: ['protagonista', 0.85], flute: ['responde', 0.6], pad: ['colchon', 0.6], chords: ['acompana', 0.6], strings: ['acompana', 0.5], keys: ['colchon', 0.4] },
      'clímax': { lead: ['protagonista', 0.9], flute: ['responde', 0.7], chords: ['acompana', 0.65], pad: ['colchon', 0.65], strings: ['acompana', 0.55], keys: ['colchon', 0.45] },
      valle: { lead: ['protagonista', 0.6], pad: ['colchon', 0.5], chords: ['descansa', 0.0], strings: ['descansa', 0.0], flute: ['descansa', 0.0], keys: ['descansa', 0.0] },
      final: { lead: ['protagonista', 0.9], flute: ['responde', 0.65], chords: ['acompana', 0.6], pad: ['colchon', 0.6], strings: ['acompana', 0.5], keys: ['colchon', 0.4] },
      outro: { pad: ['protagonista', 0.5], lead: ['responde', 0.35], chords: ['descansa', 0.0], strings: ['descansa', 0.0], flute: ['descansa', 0.0], keys: ['descansa', 0.0] },
    },
    // (La fila de TECHNO no está aquí: vive más abajo, junto a acustico, con su comentario
    //  del 2026-09-21 sobre por qué la voz melódica es `instrument` y no `lead`.)
    // TANDA H (2026-08-28): los últimos pendientes del plan con idioma propio.
    // INDUSTRIAL (gabber/hardcore/hardtechno por alias): el MARTILLO — el stab metálico
    // es el gesto del género (EBM/fábrica): protagonista rítmico junto al lead
    // distorsionado; la cama (instrument) y el drone nunca callan (la fábrica no para);
    // el clang (perc) es capa dramática que entra al subir. El valle es cama+drone:
    // la máquina respirando sola — amenaza, no descanso.
    industrial: {
      intro: { instrument: ['colchon', 0.5], drone: ['colchon', 0.45], synth_stab: ['acompana', 0.5], lead: ['descansa', 0.0], pad: ['colchon', 0.3], chords: ['descansa', 0.0], perc: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.85], synth_stab: ['responde', 0.72], instrument: ['colchon', 0.5], drone: ['colchon', 0.45], pad: ['colchon', 0.4], chords: ['colchon', 0.35], perc: ['descansa', 0.0] },
      build: { lead: ['protagonista', 0.9], synth_stab: ['responde', 0.78], perc: ['acompana', 0.6], instrument: ['colchon', 0.52], drone: ['colchon', 0.48], pad: ['colchon', 0.5], chords: ['colchon', 0.4] },
      'clímax': { lead: ['protagonista', 1.0], synth_stab: ['responde', 0.85], perc: ['acompana', 0.72], instrument: ['colchon', 0.55], drone: ['colchon', 0.5], pad: ['colchon', 0.6], chords: ['colchon', 0.45] },
      valle: { instrument: ['protagonista', 0.55], drone: ['colchon', 0.5], lead: ['descansa', 0.0], synth_stab: ['descansa', 0.0], perc: ['descansa', 0.0], pad: ['colchon', 0.35], chords: ['descansa', 0.0] },
      final: { lead: ['protagonista', 1.0], synth_stab: ['responde', 0.85], perc: ['acompana', 0.7], instrument: ['colchon', 0.55], drone: ['colchon', 0.5], pad: ['colchon', 0.6], chords: ['colchon', 0.45] },
      outro: { instrument: ['colchon', 0.5], drone: ['protagonista', 0.55], synth_stab: ['descansa', 0.0], lead: ['descansa', 0.0], perc: ['descansa', 0.0], pad: ['colchon', 0.3], chords: ['descansa', 0.0] },
    },
    // HARD TECHNO, CON SU PROPIA ESCENA (2026-11-11, el usuario: «en hard techno aún quedan muy tapados algunos instrumentos»).
    // Iba por alias a la de industrial, donde `instrument` es la CAMA (colchón a 0,5) y la voz es `lead`. En hard techno es
    // al revés: `instrument` es el stab protagonista (HypnoStab, ProcesoTechno), `lead` no toca y la cama es `texture`.
    // Medido: el fader del stab se quedaba en 0,40-0,47 (0,85 × 0,5-0,55) y en su informe del monitor el bombo le iba 23 dB
    // por encima en medios. Aquí el stab lleva la voz como el lead de industrial, y la cama acompaña donde estaba.
    // La cama a 0,6-0,72: a 0,5 bajaba 7 dB frente a lo que le daba el aplicador sin escena (fader 0,575 medido en el monitor).
    hardtechno: {
      intro: { instrument: ['protagonista', 0.6], texture: ['colchon', 0.6], pad: ['colchon', 0.3], chords: ['descansa', 0.0], synth_stab: ['acompana', 0.5], perc: ['descansa', 0.0] },
      groove: { instrument: ['protagonista', 0.85], texture: ['colchon', 0.68], pad: ['colchon', 0.4], chords: ['colchon', 0.35], synth_stab: ['responde', 0.72], perc: ['descansa', 0.0] },
      build: { instrument: ['protagonista', 0.9], texture: ['colchon', 0.7], pad: ['colchon', 0.5], chords: ['colchon', 0.4], synth_stab: ['responde', 0.78], perc: ['acompana', 0.6] },
      'clímax': { instrument: ['protagonista', 1.0], texture: ['colchon', 0.72], pad: ['colchon', 0.6], chords: ['colchon', 0.45], synth_stab: ['responde', 0.85], perc: ['acompana', 0.72] },
      valle: { instrument: ['protagonista', 0.55], texture: ['colchon', 0.68], pad: ['colchon', 0.35], chords: ['descansa', 0.0], synth_stab: ['descansa', 0.0], perc: ['descansa', 0.0] },
      final: { instrument: ['protagonista', 1.0], texture: ['colchon', 0.72], pad: ['colchon', 0.6], chords: ['colchon', 0.45], synth_stab: ['responde', 0.85], perc: ['acompana', 0.7] },
      outro: { instrument: ['colchon', 0.5], texture: ['protagonista', 0.7], pad: ['colchon', 0.3], chords: ['descansa', 0.0], synth_stab: ['descansa', 0.0], perc: ['descansa', 0.0] },
    },
    // LATIN (afrobeats por alias): el GROOVE CONTINUO — la percusión es el idiom y no se
    // gobierna aquí; los teclados acompañan SIEMPRE (el montuno no calla), los vientos
    // RESPONDEN a golpes (hits, no colchón), y el lead rota como cantante. El valle es
    // keys+percusión: el groove desnudo que invita a bailar más, no un parón.
    latin: {
      intro: { keys: ['acompana', 0.55], lead: ['responde', 0.4], brass: ['descansa', 0.0], chords: ['colchon', 0.4], pad: ['colchon', 0.3], guitar_rhythm: ['acompana', 0.45], strings: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.85], keys: ['acompana', 0.6], brass: ['responde', 0.68], chords: ['colchon', 0.45], pad: ['colchon', 0.35], guitar_rhythm: ['acompana', 0.5], strings: ['colchon', 0.35] },
      build: { lead: ['protagonista', 0.9], brass: ['responde', 0.78], keys: ['acompana', 0.65], chords: ['colchon', 0.5], pad: ['colchon', 0.4], guitar_rhythm: ['acompana', 0.52], strings: ['colchon', 0.4] },
      'clímax': { brass: ['protagonista', 0.95], lead: ['responde', 0.85], keys: ['acompana', 0.7], chords: ['colchon', 0.55], pad: ['colchon', 0.45], guitar_rhythm: ['acompana', 0.55], strings: ['colchon', 0.45] },
      valle: { keys: ['protagonista', 0.62], lead: ['descansa', 0.0], brass: ['descansa', 0.0], chords: ['colchon', 0.4], pad: ['colchon', 0.3], guitar_rhythm: ['acompana', 0.45], strings: ['descansa', 0.0] },
      final: { brass: ['protagonista', 0.95], lead: ['responde', 0.85], keys: ['acompana', 0.7], chords: ['colchon', 0.55], pad: ['colchon', 0.45], guitar_rhythm: ['acompana', 0.55], strings: ['colchon', 0.45] },
      outro: { keys: ['protagonista', 0.55], lead: ['responde', 0.4], brass: ['descansa', 0.0], chords: ['colchon', 0.35], pad: ['colchon', 0.3], guitar_rhythm: ['acompana', 0.4], strings: ['descansa', 0.0] },
    },
    // ACÚSTICO: el CANTAUTOR — la voz (lead/guitarra que canta) manda siempre y suave;
    // la guitarra rítmica es la otra mano del mismo intérprete (nunca calla mientras se
    // canta); todo lo demás es color que entra con cuentagotas. El valle es la guitarra
    // sola — el momento de intimidad, no un hueco. Clímax contenido: 0.92, no 1.0
    // (un cantautor no revienta, se acerca).
    acustico: {
      intro: { guitar_rhythm: ['protagonista', 0.6], lead: ['descansa', 0.0], keys: ['descansa', 0.0], strings: ['descansa', 0.0], pad: ['colchon', 0.2], chords: ['colchon', 0.3] },
      groove: { lead: ['protagonista', 0.8], guitar_rhythm: ['acompana', 0.55], keys: ['colchon', 0.35], strings: ['descansa', 0.0], pad: ['colchon', 0.25], chords: ['colchon', 0.35] },
      build: { lead: ['protagonista', 0.86], guitar_rhythm: ['acompana', 0.58], keys: ['colchon', 0.4], strings: ['colchon', 0.4], pad: ['colchon', 0.3], chords: ['colchon', 0.4] },
      'clímax': { lead: ['protagonista', 0.92], guitar_rhythm: ['acompana', 0.6], strings: ['responde', 0.55], keys: ['colchon', 0.45], pad: ['colchon', 0.35], chords: ['colchon', 0.45] },
      valle: { guitar_rhythm: ['protagonista', 0.6], lead: ['descansa', 0.0], keys: ['descansa', 0.0], strings: ['descansa', 0.0], pad: ['colchon', 0.2], chords: ['descansa', 0.0] },
      final: { lead: ['protagonista', 0.92], guitar_rhythm: ['acompana', 0.6], strings: ['responde', 0.5], keys: ['colchon', 0.4], pad: ['colchon', 0.3], chords: ['colchon', 0.4] },
      outro: { guitar_rhythm: ['protagonista', 0.55], lead: ['responde', 0.35], keys: ['descansa', 0.0], strings: ['descansa', 0.0], pad: ['colchon', 0.2], chords: ['descansa', 0.0] },
    },
    // ── LA VOZ MELÓDICA DE TECHNO ES `instrument` (2026-09-21) ───────────────────────────
    // Oído del usuario, tras media jornada de cambios que no se oían: "no noto nada".
    // Medido en el snapshot (deep-dub · variante 2 · /tmp/snap-frigio), con la traza
    // compás a compás del runtimeInspector: `instrument` era la ÚNICA capa melódica SIN
    // papel en esta fila, así que no la dirigía nadie y caía a la respiración genérica de
    // RELLENO más el recorte de electrónicos del 07-31 (run-bar.js: padTargetMul × 0.5).
    // En el clímax daba 0,297 = 0,85 × 0,697 × 0,5 exacto, contra 0,476 del pad, 0,482 de
    // los acordes y 0,83 del kick. La melodía del ProcesoTechno —el generador que canta el
    // motivo— iba 4 dB por debajo del colchón, con un timbre de golpe corto
    // (fm-golpe-oscuro, decay 0,12) que ya de por sí tiene poca densidad: RMS −38,5 dB
    // contra −20,9 del pad. De ahí que ningún cambio de notas se notara.
    // La causa de fondo: `lead`, `arp`, `keys` y `synth_stab` son LETRA MUERTA en techno.
    // El censo del snapshot da catorce canales —kick, snare, hihat, bass, clap, instrument,
    // theremin, sawblade, bass_synth, bass_mid, pad, perc, chords, texture—, así que el
    // papel de protagonista iba a un canal que no existe. Aquí se le da a `instrument`, que
    // es quien lo lleva, con los mismos valores que la fila daba a `lead`.
    // No se declara en intro/valle/outro A PROPÓSITO: ahí manda el veto del plan de capas
    // (section-layer-plans-data-2), que es la dramaturgia drop↔break del género (arranque
    // desnudo de stab+kick, breakdown de solo pad, vaciado final).
    techno: {
      intro: { arp: ['protagonista', 0.7], lead: ['descansa', 0.0], synth_stab: ['descansa', 0.0], pad: ['colchon', 0.3], chords: ['colchon', 0.25], keys: ['descansa', 0.0], texture: ['descansa', 0.0] },
      groove: { instrument: ['protagonista', 0.85], texture: ['colchon', 0.12], lead: ['protagonista', 0.85], arp: ['acompana', 0.65], synth_stab: ['responde', 0.6], pad: ['colchon', 0.5], chords: ['colchon', 0.45], keys: ['colchon', 0.4] },
      build: { instrument: ['protagonista', 0.92], texture: ['colchon', 0.16], lead: ['protagonista', 0.92], arp: ['acompana', 0.8], synth_stab: ['responde', 0.7], pad: ['colchon', 0.6], chords: ['colchon', 0.5], keys: ['colchon', 0.45] },
      'clímax': { instrument: ['protagonista', 1.0], texture: ['colchon', 0.18], lead: ['protagonista', 1.0], arp: ['acompana', 0.85], synth_stab: ['responde', 0.8], pad: ['colchon', 0.7], chords: ['colchon', 0.6], keys: ['colchon', 0.55] },
      valle: { lead: ['descansa', 0.0], arp: ['protagonista', 0.5], synth_stab: ['descansa', 0.0], pad: ['colchon', 0.45], chords: ['colchon', 0.3], keys: ['descansa', 0.0] },
      final: { instrument: ['protagonista', 1.0], texture: ['colchon', 0.18], lead: ['protagonista', 1.0], arp: ['acompana', 0.8], synth_stab: ['responde', 0.75], pad: ['colchon', 0.65], chords: ['colchon', 0.55], keys: ['colchon', 0.5] },
      outro: { lead: ['acompana', 0.5], arp: ['protagonista', 0.6], synth_stab: ['descansa', 0.0], pad: ['colchon', 0.35], chords: ['colchon', 0.25], keys: ['descansa', 0.0] },
    },
    // TECH HOUSE PROPIO (2026-09-24, "no homogenices, que tengan mordida y carisma"). Usaba la de
    // techno por alias, que da al lead 'protagonista' en groove, build y clímax: medido en 3 canciones,
    // el gancho sonaba 23/24 en el groove, 8/8 en el build y 22/24 en el pico — nunca se iba, así que
    // nunca VOLVÍA. Su carisma no es el de trance ni el de synthwave: el gancho
    // ES el groove y se queda en él (aquí no se obedece el veto de groove del plan, que lo dejaría sin
    // identidad); la mordida es que en el build SE VA —quedan batería, stab y acordes empujando— y en el
    // drop vuelve de golpe. La de techno no se toca: su voz se afina aparte.
    techhouse: {
      intro: { chords: ['protagonista', 0.55], instrument: ['acompana', 0.45], arp: ['acompana', 0.5], pad: ['colchon', 0.35], lead: ['descansa', 0.0], synth_stab: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.85], chords: ['acompana', 0.55], synth_stab: ['responde', 0.6], instrument: ['acompana', 0.5], arp: ['acompana', 0.55], texture: ['colchon', 0.12], pad: ['descansa', 0.0] },
      build: { synth_stab: ['protagonista', 0.8], chords: ['acompana', 0.6], instrument: ['responde', 0.5], arp: ['acompana', 0.7], pad: ['colchon', 0.5], texture: ['colchon', 0.16], lead: ['descansa', 0.0] },
      'clímax': { lead: ['protagonista', 1.0], synth_stab: ['responde', 0.8], chords: ['acompana', 0.6], instrument: ['acompana', 0.6], arp: ['acompana', 0.8], pad: ['colchon', 0.6], texture: ['colchon', 0.18] },
      valle: { pad: ['protagonista', 0.55], instrument: ['responde', 0.4], lead: ['descansa', 0.0], synth_stab: ['descansa', 0.0], chords: ['descansa', 0.0], arp: ['descansa', 0.0] },
      final: { lead: ['protagonista', 1.0], synth_stab: ['responde', 0.78], chords: ['acompana', 0.6], instrument: ['acompana', 0.6], arp: ['acompana', 0.8], pad: ['colchon', 0.6], texture: ['colchon', 0.18] },
      outro: { pad: ['colchon', 0.4], chords: ['acompana', 0.4], arp: ['acompana', 0.5], lead: ['descansa', 0.0], synth_stab: ['descansa', 0.0], instrument: ['descansa', 0.0] },
    },
    // PSY/TRANCE: el 303/arp es el hilo CONTINUO (nunca muere — la firma); el lead dipea en
    // los valles sin desaparecer; el clímax abre todo.
    psytrance: {
      intro: { arp: ['protagonista', 0.65], lead: ['acompana', 0.45], synth_stab: ['descansa', 0.0], pad: ['colchon', 0.35], chords: ['colchon', 0.3], keys: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.9], arp: ['acompana', 0.7], synth_stab: ['responde', 0.6], pad: ['colchon', 0.55], chords: ['colchon', 0.45], keys: ['colchon', 0.4] },
      build: { lead: ['protagonista', 0.95], arp: ['acompana', 0.85], synth_stab: ['responde', 0.7], pad: ['colchon', 0.65], chords: ['colchon', 0.5], keys: ['colchon', 0.45] },
      'clímax': { lead: ['protagonista', 1.0], arp: ['acompana', 0.9], synth_stab: ['responde', 0.85], pad: ['colchon', 0.72], chords: ['colchon', 0.6], keys: ['colchon', 0.5] },
      valle: { lead: ['acompana', 0.5], arp: ['protagonista', 0.62], synth_stab: ['descansa', 0.0], pad: ['colchon', 0.4], chords: ['colchon', 0.3], keys: ['descansa', 0.0] },
      final: { lead: ['protagonista', 1.0], arp: ['acompana', 0.88], synth_stab: ['responde', 0.8], pad: ['colchon', 0.7], chords: ['colchon', 0.55], keys: ['colchon', 0.5] },
      outro: { lead: ['acompana', 0.55], arp: ['protagonista', 0.6], synth_stab: ['descansa', 0.0], pad: ['colchon', 0.4], chords: ['colchon', 0.3], keys: ['descansa', 0.0] },
    },
    // CELTA (sesión irlandesa): el fiddle abre la tonada casi a solas con el bordón; la
    // FLAUTA entra por SECCIONES (responde en groove, dobla en el clímax — el diálogo que
    // faltaba); el acordeón se suma progresivo; el valle es fiddle+drone (íntimo).
    celtic: {
      intro: { lead: ['protagonista', 0.88], flute: ['descansa', 0.0], strings: ['colchon', 0.5], pad: ['descansa', 0.2], chords: ['descansa', 0.0], keys: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.9], flute: ['responde', 0.6], strings: ['colchon', 0.55], pad: ['acompana', 0.55], chords: ['colchon', 0.4], keys: ['colchon', 0.35] },
      build: { lead: ['protagonista', 0.92], flute: ['responde', 0.75], strings: ['colchon', 0.6], pad: ['acompana', 0.68], chords: ['colchon', 0.45], keys: ['colchon', 0.4] },
      'clímax': { lead: ['protagonista', 1.0], flute: ['responde', 0.88], strings: ['colchon', 0.68], pad: ['acompana', 0.8], chords: ['colchon', 0.55], keys: ['colchon', 0.5] },
      valle: { lead: ['protagonista', 0.82], flute: ['descansa', 0.0], strings: ['colchon', 0.5], pad: ['descansa', 0.22], chords: ['descansa', 0.0], keys: ['descansa', 0.0] },
      final: { lead: ['protagonista', 1.0], flute: ['responde', 0.9], strings: ['colchon', 0.7], pad: ['acompana', 0.82], chords: ['colchon', 0.55], keys: ['colchon', 0.5] },
      outro: { lead: ['protagonista', 0.75], flute: ['descansa', 0.0], strings: ['colchon', 0.5], pad: ['descansa', 0.25], chords: ['descansa', 0.0], keys: ['descansa', 0.0] },
    },
    // INDIO (mismo modelo de sesión): saz protagonista continuo (el raga no se corta), el
    // bansuri responde por secciones, el drone siempre debajo.
    indian: {
      intro: { lead: ['protagonista', 0.85], flute: ['descansa', 0.0], strings: ['colchon', 0.55], pad: ['colchon', 0.4], chords: ['colchon', 0.35], keys: ['descansa', 0.0] },
      groove: { lead: ['protagonista', 0.9], flute: ['responde', 0.55], strings: ['colchon', 0.55], pad: ['acompana', 0.5], chords: ['colchon', 0.4], keys: ['colchon', 0.35] },
      build: { lead: ['protagonista', 0.92], flute: ['responde', 0.7], strings: ['colchon', 0.6], pad: ['acompana', 0.6], chords: ['colchon', 0.45], keys: ['colchon', 0.4] },
      'clímax': { lead: ['protagonista', 1.0], flute: ['responde', 0.85], strings: ['colchon', 0.65], pad: ['acompana', 0.7], chords: ['colchon', 0.5], keys: ['colchon', 0.45] },
      valle: { lead: ['protagonista', 0.8], flute: ['descansa', 0.0], strings: ['colchon', 0.55], pad: ['colchon', 0.3], chords: ['descansa', 0.0], keys: ['descansa', 0.0] },
      final: { lead: ['protagonista', 1.0], flute: ['responde', 0.88], strings: ['colchon', 0.68], pad: ['acompana', 0.72], chords: ['colchon', 0.5], keys: ['colchon', 0.45] },
      outro: { lead: ['protagonista', 0.72], flute: ['descansa', 0.0], strings: ['colchon', 0.5], pad: ['colchon', 0.3], chords: ['descansa', 0.0], keys: ['descansa', 0.0] },
    },
  };
  // Alias: géneros que comparten partitura.
  const ALIAS = { minimal: 'techno', goa: 'psytrance', trance: 'psytrance', acid: 'psytrance', drumandbass: 'dubstep', orchestral: 'classical', ska: 'reggae', drill: 'trap', hiphop: 'trap', reggaeton: 'trap',
    // Tanda G: banda dura = modelo rock (mismas pistas de guitarra); edm = modelo trance.
    metal: 'rock', punk: 'rock', hardrock: 'rock', grunge: 'rock', funkrock: 'rock', country: 'rock', edm: 'trance',
    // Tanda H: la familia dura al modelo del martillo; el groove latino comparte modelo;
    // manouche = combo de jazz (turnos); ragga = riddim de reggae; dark/breakbeat = club.
    gabber: 'industrial', hardcore: 'industrial',
    afrobeats: 'latin', raggamuffin: 'reggae',
    dark: 'techno', breakbeat: 'techno' };

  // Bando máquina de fusión (mismo censo que dominio/forma/escritura — si se añade
  // una cara allí, añadirla aquí o dirigirá la partitura de banda).
  const CARAS_MAQUINA_FUSION = /^(bigbeat|rave|darkpop|dublento|cine|psicobeat|indusjungle|hardtek|flamenca|arabe|celta|balcan|clasica|ragga|trip|indietronica|art|fundamental|digitalduro|ebm|electrofrances|sintenocturno|indusrock|riffsaturado|raiztribal|rabia)$/;

  function partituraDe(genero) {
    const g = String(genero || '').toLowerCase();
    if (g === 'fusion') {
      let caraDir = '';
      try {
        caraDir = String((typeof window.getActiveSongRecipe === 'function'
          ? (window.getActiveSongRecipe() || {}) : {}).subgenre || '').toLowerCase();
      } catch (e) { caraDir = ''; }
      if (CARAS_MAQUINA_FUSION.test(caraDir)) return PARTITURAS['fusion-maquina'];
    }
    // A/B a oído: sin su partitura propia, asiandub vuelve a la de reggae (la de antes).
    return PARTITURAS[g] || PARTITURAS[ALIAS[g]] || null;
  }

  // ── PRESUPUESTO DE VOCES (2026-09-01) ──────────────────────────────────────────────
  // El usuario, sobre fusión: "no tiene pegada… se queda en música experimental más que
  // bailable". La partitura de máquina daba papel a las NUEVE pistas del blueprint en
  // groove/build/clímax/final: sin nadie callado no hay hueco, y sin hueco no hay golpe.
  // Los referentes (big beat) tocan el drop con tres cosas y aire alrededor.
  // Aquí no se reescriben las filas: se recorta el reparto a las N voces de más rango de
  // la escena (protagonista > responde > acompaña > colchón, desempate por volumen) y el
  // resto DESCANSA — que es el mismo papel que ya existía, con su sello y su silencio.
  // Se aplica solo al bando MÁQUINA: el de banda es un grupo de electro-funk tocando, y
  // ahí ocho voces son el idioma. Knobs: window.FUSION_VOCES_MAX (def 4),
  //         FUSION_PRESUPUESTO_VOCES (inlineado el 2026-10-16: siempre activo) = false lo desactiva.
  const RANGO_DE_PAPEL = { protagonista: 4, responde: 3, motor: 2, acompana: 2, colchon: 1, descansa: 0 };   // motor = acompaña sin tope de notas
  // FUERA DEL PRESUPUESTO: las pistas que el gobernador de respiración NO visita
  // (MELODIC_BREATHE_TRACKS en run-bar.js no lleva perc ni guitar_rhythm). Mandarlas a
  // 'descansa' no las callaría —la fila sería no-op— y encima gastarían una plaza de las
  // que sí puedo silenciar: el hueco saldría a medias. Se quedan como estén.
  const FUERA_DEL_PRESUPUESTO = new Set(['perc', 'guitar_rhythm']);
  // EL MOTOR NO CEDE: el arp es el pulso de las caras máquina ("el rave melódico ES un arpegio", y
  // esta misma partitura lo escribe: "el arp es el motor que nunca cede"). Por rango de
  // papel es solo 'acompaña', así que un brass invitado con 'responde' lo echaba fuera al
  // apretar el presupuesto — quitar el motor no es hacer hueco, es parar la canción.
  const MOTOR_DE_MAQUINA = new Set(['arp']);
  const cachePresupuesto = new Map();
  // QUIEN NO VA A SONAR NO OCUPA PLAZA (2026-09-22, fusion.keys: 16 compases escritos y mudos en el
  // primer groove). Las plazas se repartían entre TODAS las pistas con papel, incluidas las que el
  // PLAN DE CAPAS acaba de vetar en esa sección: en el groove de fusión una plaza se iba en `chords`
  // o `synth_stab` —apagados por el plan— y el comping que ese mismo plan designa (`keys`) se quedaba
  // fuera. El presupuesto es para repartir lo que SUENA.
  function vetadasPorElPlan(genero, escena, contrato) {
    if (typeof window.sectionLayerPlanSaysRest !== 'function') return null;
    const vetadas = new Set(Object.keys(contrato).filter((pista) => window.sectionLayerPlanSaysRest(genero, escena, pista)));
    return vetadas.size ? vetadas : null;
  }

  function aplicarPresupuestoDeVoces(contrato, claveCache, maximo, indultadas, vetadas) {
    const cacheado = cachePresupuesto.get(claveCache);
    if (cacheado && cacheado.maximo === maximo && cacheado.origen === contrato) return cacheado.contrato;
    const pistas = Object.keys(contrato);
    const conPapel = pistas.filter((t) => (Number(contrato[t][1]) || 0) > 0
      && !FUERA_DEL_PRESUPUESTO.has(t) && !(vetadas && vetadas.has(t)));
    if (conPapel.length <= maximo) return contrato;
    // La indultada entra con rango por encima del motor: es la ÚNICA escena en la que puede
    // sonar en toda la canción, así que aquí no la echa nadie.
    const rangoDe = (t) => {
      if (indultadas && indultadas.has(t)) return 6;
      return MOTOR_DE_MAQUINA.has(t) ? 5 : (RANGO_DE_PAPEL[String(contrato[t][0])] ?? 1);
    };
    conPapel.sort((a, b) => {
      const rangoA = rangoDe(a);
      const rangoB = rangoDe(b);
      if (rangoA !== rangoB) return rangoB - rangoA;
      return (Number(contrato[b][1]) || 0) - (Number(contrato[a][1]) || 0);
    });
    const sobreviven = new Set(conPapel.slice(0, maximo));
    const recortado = {};
    for (const t of pistas) {
      recortado[t] = sobreviven.has(t) || FUERA_DEL_PRESUPUESTO.has(t)
        || (Number(contrato[t][1]) || 0) <= 0
        ? contrato[t]
        : ['descansa', 0.0];
    }
    cachePresupuesto.set(claveCache, { maximo, origen: contrato, contrato: recortado });
    return recortado;
  }

  // ── INDULTO DE VOZ (2026-09-17, censo de fallos silenciosos) ───────────────────────
  // Medido: `arabic.pad` escribía 48 compases y `fusion.keys` 90, y su canal estaba a CERO
  // en los 96. La partitura les da papel en las siete escenas (arabic.pad 0,25-0,40), pero
  // el presupuesto de voces las recortaba en TODAS, el director sellaba el silencio y el
  // compositor seguía escribiéndolas. Una pista que la partitura quiere siempre y el
  // presupuesto calla siempre no es una canción austera: es una voz que no existe.
  //
  // El indulto NO afloja el presupuesto —el hueco es el que era— sino que decide MEJOR a
  // quién se calla: la pista condenada sobrevive en UNA escena, la que su partitura más
  // quiere, y gasta plaza como cualquier otra (alguien de menos rango sale en su lugar).
  // Knob para el A/B: INDULTO_DE_VOZ (inlineado el 2026-10-16: siempre activo) = false.
  const cacheIndulto = new Map();
  /** Plazas de voz de UNA escena: la fuente más estricta manda. null = sin recorte. */
  function presupuestoDeEscena(partitura, escena) {
    const presupuestos = [];
    if (partitura === PARTITURAS['fusion-maquina']) {
      presupuestos.push(Number.isFinite(Number(window.FUSION_VOCES_MAX))
        ? Math.max(1, Math.round(Number(window.FUSION_VOCES_MAX))) : 4);
    }
    if (typeof window.PremisaDeCancion?.presupuestoDeVoces === 'function') {
      const dePremisa = window.PremisaDeCancion.presupuestoDeVoces(escena);
      if (Number.isFinite(dePremisa)) presupuestos.push(Math.max(1, Math.round(dePremisa)));
    }
    return presupuestos.length ? Math.min(...presupuestos) : null;
  }
  function escenasDeLaPartitura(partitura) {
    return Object.keys(partitura).filter((escena) => partitura[escena] && typeof partitura[escena] === 'object');
  }
  /** escena → Set(pistas que deben sobrevivir ahí porque el presupuesto las calla en todas). */
  function indultosDe(partitura, claveBase, genero) {
    const clave = claveBase;
    if (cacheIndulto.has(clave)) return cacheIndulto.get(clave);
    const escenas = escenasDeLaPartitura(partitura);
    const porEscena = new Map();
    const condenadas = new Map();   // pista → escena donde más la quiere su partitura
    for (const pista of new Set(escenas.flatMap((escena) => Object.keys(partitura[escena])))) {
      let mejorEscena = null;
      let mejorVolumen = 0;
      let vivaEnAlguna = false;
      let quiereEnTodas = true;
      for (const escena of escenas) {
        const fila = partitura[escena][pista];
        const volumenBase = fila ? Number(fila[1]) || 0 : 0;
        if (volumenBase <= 0) { quiereEnTodas = false; continue; }
        // Una escena que OTRA autoridad anula entera no cuenta como salvación: en los géneros
        // de club, la ventana de mezcla del DJ calla las melódicas en intro y outro, y una
        // pista cuyo único papel cae ahí no suena en toda la canción (fusion.keys). Sin esto
        // el indulto la daba por viva y no la rescataba nunca.
        if (window.AireDeLaCancion?.anulaLaEscena?.(genero, escena, pista)) continue;
        // …ni una escena donde el PLAN DE CAPAS la veta (2026-09-22, fusion.pad: 62 compases
        // escritos y CERO sonando). Dos autoridades razonables se cruzaban: el presupuesto de
        // cuatro voces la callaba en build y pico, y el indulto no la rescataba porque la veía
        // "viva" en el valle — donde el plan de capas la apaga. Misma regla que la línea de
        // arriba: una escena que otro apaga no salva a nadie.
        if ((typeof window.sectionLayerPlanSaysRest === 'function')
            && window.sectionLayerPlanSaysRest(genero, escena, pista)) continue;
        if (volumenBase > mejorVolumen) { mejorVolumen = volumenBase; mejorEscena = escena; }
        const plazas = presupuestoDeEscena(partitura, escena);
        const recortado = plazas === null
          ? partitura[escena]
          : aplicarPresupuestoDeVoces(partitura[escena], clave + '|' + escena + '|' + plazas, plazas, null);
        if ((Number((recortado[pista] || [])[1]) || 0) > 0) vivaEnAlguna = true;
      }
      // Solo se indulta a la que la partitura quiere en TODAS las escenas y el presupuesto
      // calla en todas: una pista pensada para entrar y salir no necesita rescate.
      if (quiereEnTodas && !vivaEnAlguna && mejorEscena) condenadas.set(pista, mejorEscena);
    }
    for (const [pista, escena] of condenadas) {
      if (!porEscena.has(escena)) porEscena.set(escena, new Set());
      porEscena.get(escena).add(pista);
    }
    cacheIndulto.set(clave, porEscena);
    return porEscena;
  }

  // Contrato completo para (género, fase) — null si el director no dirige este género.
  function resolver(genero, fase) {
    const partitura = partituraDe(genero);
    if (!partitura) return null;
    const escena = escenaDeFase(fase);
    let contrato = partitura[escena] || partitura.groove || null;
    // PRESUPUESTO DE VOCES: dos fuentes, manda la más estricta.
    //   · fusión máquina — el recorte fijo del género (su clímax daba papel a NUEVE voces).
    //   · la PREMISA de la canción (premisa-de-cancion.js) — la decisión de nivel superior,
    //     que vale para CUALQUIER género dirigido: austera, creciente o tutti-roto. Donde no
    //     hay exceso de voces no corta nada, así que no necesita lista de exclusiones.
    if (contrato) {
      const maximo = presupuestoDeEscena(partitura, escena);
      if (maximo !== null) {
        const premisaActiva = String(window.state?.__premisaDeLaCancion || '-');
        const claveBase = String(genero).toLowerCase() + '|' + premisaActiva;
        const indultadas = indultosDe(partitura, claveBase, genero).get(escena) || null;
        const vetadas = vetadasPorElPlan(genero, escena, contrato);
        contrato = aplicarPresupuestoDeVoces(
          contrato, claveBase + '|' + escena + '|' + maximo + (indultadas ? '|indulto' : '')
            + (vetadas ? '|veta:' + [...vetadas].sort().join(',') : ''), maximo, indultadas, vetadas);
      }
    }
    // EN LA CARA QUE CANTA EN ONDA, EL ACORDE TENIDO ES COLCHÓN (2026-10-11, monitor del usuario en house progressive:
    // «acordes por encima de solista» 35 veces, 11 dB, lo tapan 27 dB en medios y saturan su canal). La partitura de
    // house dice «el acorde ES el género» —protagonista en intro/groove/build— y con stabs cortos de piano es verdad;
    // pero con `fraseo: 'onda'` los acordes son TENIDOS (AcordesSostenidos): un colchón de 3-4 voces sostenidas con
    // fader de protagonista es una pared. Ahí pasa a colchón (×0,6, ~−4,4 dB) y el solista que respondía pasa a
    // protagonista. Copia del contrato: la partitura no se toca. Knob: window.ONDA_ACORDE_COLCHON = false.
    if (contrato && window.ONDA_ACORDE_COLCHON !== false && String(genero || '').toLowerCase() === 'house'
        && typeof window.getActiveSongRecipe === 'function') {
      const recetaDeLaOnda = window.getActiveSongRecipe();
      if (recetaDeLaOnda && recetaDeLaOnda.fraseo === 'onda'
          && (!recetaDeLaOnda.genre || String(recetaDeLaOnda.genre).toLowerCase() === 'house')) {
        const enOnda = { ...contrato };
        const acordes = enOnda.chords;
        if (acordes && /^(protagonista|acompana)$/.test(String(acordes[0]))) enOnda.chords = ['colchon', Number(acordes[1]) * 0.6];
        const solista = enOnda.lead;
        if (solista && String(solista[0]) === 'responde' && Number(solista[1]) > 0) enOnda.lead = ['protagonista', Math.max(Number(solista[1]), 0.8)];
        contrato = enOnda;
      }
    }
    // EN EL DUBSTEP MELÓDICO EL SOLISTA CANTA SOBRE EL DROP (2026-12-06, juez de caras, dubstep:melodic: su carta es la
    // melodía cantable en el drop, cuatro notas o más por compás). La partitura de dubstep dice «el bajo es el
    // protagonista, el lead comenta», y con 'responde' al solista solo le queda la cola de la frase: tres notas por
    // compás, medio compás en silencio. La cara que declara `solistaProtagonista` lo lleva de protagonista en el drop
    // (clímax y final); el bajo sigue como está, debajo. Copia del contrato: la partitura no se toca.
    if (contrato && /^(clímax|final)$/.test(String(escena)) && typeof window.getActiveSongRecipe === 'function') {
      const recetaDelSolista = window.getActiveSongRecipe();
      const solistaDelDrop = contrato.lead;
      if (recetaDelSolista && recetaDelSolista.solistaProtagonista === true
          && String(recetaDelSolista.genre || genero || '').toLowerCase() === String(genero || '').toLowerCase()
          && solistaDelDrop && String(solistaDelDrop[0]) === 'responde') {
        contrato = { ...contrato, lead: ['protagonista', Math.max(Number(solistaDelDrop[1]) || 0, 0.8)] };
      }
    }
    contrato = window.VocesQueAsoman?.conSuPapel?.(genero, escena, contrato) || contrato;   // la voz que asoma en la intro de techno
    if (contrato) {
      window.__directorTrace = { genero: String(genero || ''), fase: String(fase || ''), escena, contrato };
    }
    return contrato;
  }

  // Volumen objetivo (0..1) para un track — null si el director no habla (el aplicador
  // conserva su lógica). Es LA consulta del governor de respiración.
  function volObjetivo(genero, fase, trackId) {
    const contrato = resolver(genero, fase);
    if (!contrato) return null;
    const entrada = contrato[String(trackId || '').toLowerCase()];
    if (!entrada) return null;   // track sin papel declarado → lógica del aplicador
    const vol = Number(entrada[1]);
    if (!Number.isFinite(vol)) return null;
    let acotado = Math.max(0, Math.min(1, vol));
    // EL PAD DE TRANCE SE APARTA DEL SOLISTA (2026-10-08, «lead enterrado» en trance y edm). Medido con track-balance:
    // con el lead a fader de protagonista y el pad a 0,5-0,8 de colchón, el lead quedaba 6-12 dB BAJO el pad —con
    // campana y también con supersaw—, porque el colchón son 3-4 voces sostenidas y el solista una: cuatro voces
    // tienen ~6 dB más que una, y el reparto lo hacía solo el fader. Como colchón (no como protagonista de intro y
    // outro), −3 dB. edm usa el modelo de trance. Knob: window.TRANCE_PAD_DEBAJO = false.
    const modeloTrance = /^(trance|edm)$/.test(String(genero || '').toLowerCase());
    if (modeloTrance && window.TRANCE_PAD_DEBAJO !== false && String(trackId || '').toLowerCase() === 'pad'
        && String(entrada[0]) === 'colchon') acotado *= 0.7;
    // LA GUITARRA DEL ALMA NO VA A NIVEL DE STAB (2026-10-08, el usuario en techno + flamenco: «suenan mucho
    // más bajas que el techno»; pidió «a la par del bajo de medios»). Cuando la pista de armonía de la base
    // lleva el rasgueo con la guitarra del alma (CapasDelAlma.instrumentoDelColorDe), el papel de fondo que
    // el director da al stab la dejaba a −28 dB RMS contra −21 del bass_mid (medido en vivo, fader lineal).
    // ×2,2 son esos +7 dB. Knob: window.GUITARRA_DEL_ALMA_A_LA_PAR = false.
    if (window.GUITARRA_DEL_ALMA_A_LA_PAR !== false && window.CapasDelAlma
        && typeof window.CapasDelAlma.instrumentoDelColorDe === 'function'
        && (() => {
          // Solo si la pista SUENA ya con esa guitarra (banco cargado): si no, es el stab de la base y se doblaría.
          const guitarra = window.CapasDelAlma.instrumentoDelColorDe(genero, String(trackId || '').toLowerCase());
          return !!guitarra && typeof window.getGenreTrackInstrument === 'function' && window.getGenreTrackInstrument(genero, trackId) === guitarra;
        })()) acotado = Math.min(1, acotado * 2.2);
    // COLCHÓN POR EXCEPCIÓN (09-08, frente 0 del plan del compositor): el pad, las cuerdas y el
    // órgano solo suenan donde el género de referencia los tiene. Ver colchon-por-excepcion.js.
    return (window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.acotar === 'function')
      ? window.ColchonPorExcepcion.acotar(genero, fase, trackId, acotado) : acotado;
  }

  // Papel declarado ('protagonista'|'responde'|'acompana'|'colchon'|'descansa') — para que
  // los GENERADORES puedan preguntar quién son en la escena (consumo futuro).
  // EL ARP DEL DROP DE TRANCE RUEDA (2026-10-15, usuario: «hazlas 3»). El TranceArp escribe el drop a corcheas o
  // semicorcheas según la cara, y medido con un espía sobre el clip, el acabado (aplicarDirectorDeFrasePorPapel) lo
  // dejaba en 5 notas por compás —8 → 5, en todas las caras—, porque aquí el arp del clímax y del final es
  // 'acompana', y ese papel topa en 5: el mismo pedal de negras que se le quitó a synthwave el 09-08 con el papel
  // 'motor'. Resultado: el arp sonaba MÁS denso en el groove que en el drop. El volumen no cambia (sigue 0,85/0,8
  // bajo el lead): solo deja de raleársele. Knob: window.ARP_MOTOR_EN_EL_DROP_TRANCE = false.
  // + EDM (mismo día, usuario: «edm»): usa la partitura de trance (ALIAS) y le pasaba lo mismo. Knob propio:
  // window.ARP_MOTOR_EN_EL_DROP_EDM = false.
  const ESCENAS_DEL_DROP = new Set(['clímax', 'final']);
  const KNOB_DEL_ARP_MOTOR = { trance: 'ARP_MOTOR_EN_EL_DROP_TRANCE', edm: 'ARP_MOTOR_EN_EL_DROP_EDM' };
  // EN HOUSE EL ARPEGIO DE LA CARA ES SU FIRMA (2026-10-30, cartas de idioma: melodic-house «arp 8-16 notas/compás»,
  // medido 5). Las caras que declaran `arpegio: true` (melodic-house, progressive, peak, dark) se reconocen por ese
  // pluck que rueda bajo el pad —el melodic house y techno actuales—; con 'acompana' el acabado lo dejaba en 0-4-8-10-12, un
  // pedal de negras. Motor en todas las escenas: no tiene tope de notas y baja un punto de velocity bajo la voz.
  function arpegioEsLaFirmaDeLaCara(genero) {
    if (String(genero || '').toLowerCase() !== 'house' || typeof window.getActiveSongRecipe !== 'function') return false;
    return (window.getActiveSongRecipe() || {}).arpegio === true;
  }
  // EL GOLPE CON COLA NO ES UN COLCHÓN (10-30, carta de techno deep-dub: «stab con eco, duración ≤2 pasos», medido 0 %
  // de notas). En las caras de techno que tocan el acorde con cola (generarAcordeDeTechnoConCola) el papel 'colchon' lo
  // raleaba a dos voces y lo sostenía hasta el fin del compás: el eco del dub se convertía en un pad. Lo que suena largo
  // es la cola del preset; la nota escrita es corta. 'motor' no ralea ni alarga.
  function acordeConColaDeTechno(genero, pista) {
    if (String(genero || '').toLowerCase() !== 'techno' || pista !== 'chords' || typeof window.getActiveSongRecipe !== 'function') return false;
    return /^(tk-deepdub|tk-hipnotico|tk-peaktime|tk-push)$/.test(String((window.getActiveSongRecipe() || {}).subgenre || ''));
  }
  // EL PLUCK DEL DRUM AND BASS NO ES UN COLCHÓN (2026-11-06, F3: el tope del director le quitaba 146 notas por canción).
  // Drum and bass lee la partitura de dubstep (ALIAS), donde `instrument` es colchón; aquí esa pista es un pluck
  // (genre-track-instrument-map) que escribe una figura de 4 golpes por compás: el colchón la raleaba a 3 y la alargaba
  // como a un pad. Un pluck acompaña.
  function pluckQueAcompana(genero, pista) {
    return String(genero || '').toLowerCase() === 'drumandbass' && pista === 'instrument';
  }
  function papelDe(genero, fase, trackId) {
    // CON LA PALABRA DEL OYENTE, EL PROTAGONISTA ES ÉL (2026-11-18, dirigir-la-banda.js): el músico de acompañamiento que
    // solea seguía con su papel de la partitura —acompaña (5 golpes por compás) o responde (3)— y la cadena de acabado
    // le raleaba el solo (medido en funk: de 10 notas escritas quedaban 6; los metales, 1-2 por compás).
    if (window.DirigirLaBanda?.soleaLaPista?.(trackId) === true) return 'protagonista';
    if (window.PasajeInstrumental?.soleaAhora?.(trackId) === true) return 'protagonista';   // el pasaje instrumental (11-21)
    const contrato = resolver(genero, fase);
    if (!contrato) return null;
    const pista = String(trackId || '').toLowerCase();
    const entrada = contrato[pista];
    if (!entrada) return null;
    const papel = String(entrada[0]);
    const knobDelArp = KNOB_DEL_ARP_MOTOR[String(genero || '').toLowerCase()];
    if (papel === 'acompana' && pista === 'arp' && knobDelArp
        && window[knobDelArp] !== false && ESCENAS_DEL_DROP.has(escenaDeFase(fase))) return 'motor';
    if (papel === 'acompana' && pista === 'arp' && arpegioEsLaFirmaDeLaCara(genero)) return 'motor';
    if ((papel === 'colchon' || papel === 'acompana') && acordeConColaDeTechno(genero, pista)) return 'motor';
    if (papel === 'colchon' && pluckQueAcompana(genero, pista)) return 'acompana';
    return papel;
  }

  // ¿Descansa esta pista en TODAS las escenas de la canción? (2026-09-17, censo de fallos silenciosos)
  // OJO: solo significa "no suena" donde el director es QUIEN APLICA el volumen. Probado en general y
  // retirado: en gypsyswing y salsa la partitura dice 'descansa' y la pista suena (manda otra autoridad).
  // Hoy lo consulta el compositor solo para fusión, donde el espía lo confirmó (run-bar, rama del director).
  const FASES_DE_LA_CANCION = ['intro', 'groove', 'build', 'peak', 'break', 'final', 'outro'];
  function descansaSiempre(genero, trackId) {
    const pista = String(trackId || '').toLowerCase();
    if (!partituraDe(genero)) return false;
    return FASES_DE_LA_CANCION.every((fase) => {
      const volumen = volObjetivo(genero, fase, pista);
      return Number.isFinite(volumen) && volumen <= 0.001;
    });
  }

  // __indultosDe: ventana de diagnóstico al reparto del indulto (consola y arnés), no motor.
  window.DirectorMusical = {
    resolver, volObjetivo, papelDe, escenaDeFase, descansaSiempre,
    __indultosDe: (genero) => {
      const partitura = partituraDe(genero);
      if (!partitura) return null;
      const premisa = String(window.state?.__premisaDeLaCancion || '-');
      const porEscena = indultosDe(partitura, String(genero).toLowerCase() + '|' + premisa, genero);
      return { premisa, indultos: [...porEscena].map(([escena, pistas]) => [escena, [...pistas]]) };
    },
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[DirectorMusical] cargado');
})();
