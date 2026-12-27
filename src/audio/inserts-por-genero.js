/**
 * CONTUNDENCIA POR PISTA — el procesamiento que estaba cableado y vacío.
 *
 * QUÉ HABÍA (2026-08-29). El grafo de audio construye para CADA canal una cadena de
 * insert completa: waveshaper con curva seleccionable (softclip/hardclip/tanh/bitcrush),
 * filtro tilt, low-cut y mezcla dry/wet. Todo montado, todo funcionando… y
 * `DEFAULT_CHANNEL_INSERTS` deja sus canales en `type: "none", amount: 0`. Nadie lo
 * poblaba: solo existía si el usuario lo tocaba a mano en la mesa.
 *
 * ESTADO REAL (2026-11-01): ESTA TABLA ESTÁ APAGADA. Es opt-in y nadie la enciende, así que lo
 * de abajo es la intención, no lo que suena: hoy no se aplica ningún insert por género. Y aun
 * encendida solo llegaría a kick, snare, hihat, bass y clap, las claves de `state.channelInserts`
 * (TRACKS). Las filas de guitar_rhythm, guitar_lead, lead, synth_stab y bass_synth no tienen
 * canal con insert: la distorsión de guitarra que prometen sus comentarios no existe.
 *
 * POR QUÉ IMPORTA. Todo el color del motor vive en el MÁSTER — drive, fuzz, compresión y
 * EQ al final de la cadena. Pero la pegada de un disco no se hace ahí: se hace elemento a
 * elemento (el bombo con su saturación, la caja con la suya, el bajo con su distorsión
 * armónica) y el máster solo pega el conjunto. Saturar en el máster comprime TODO junto,
 * y lo que se gana en fuerza se pierde en definición: por eso subir el drive general
 * emborrona en vez de golpear.
 *
 * CRITERIO DE LOS VALORES. Deliberadamente CONSERVADORES, y por una razón medida hoy:
 * fusión ya llevaba el drive de máster más alto del catálogo (8) y aun así sonaba
 * apagada, porque la suciedad global emborrona los transitorios. Aquí se busca lo
 * contrario: poco drive, en el sitio exacto, sobre el elemento que tiene que pegar.
 * El bombo y el bajo llevan algo más (son los que sostienen el cuerpo), la caja lo justo
 * para que el ataque muerda, y las voces melódicas quedan LIMPIAS salvo en los géneros
 * cuya identidad es la distorsión.
 *
 * Knobs: window.INSERTS_POR_GENERO = true lo enciende (cualquier otro valor, apagado);
 *        window.INSERTS_MUL (0..2) escala todas las cantidades a la vez.
 */
(function() {
  'use strict';

  // amount va 0..1 y el drive real es 8 + amount*36, así que 0,2 ya es audible.
  const INSERTS_POR_GENERO = {
    // — Electrónica con pegada: el bombo y el sub llevan el peso —
    fusion:      { kick: 0.22, snare: 0.16, clap: 0.14, bass: 0.26, bass_synth: 0.24 },
    breakbeat:   { kick: 0.24, snare: 0.22, clap: 0.16, bass: 0.26 },
    drumandbass: { kick: 0.20, snare: 0.24, bass: 0.30, bass_synth: 0.28 },
    jungle:      { kick: 0.20, snare: 0.26, bass: 0.30 },
    dubstep:     { kick: 0.22, snare: 0.20, bass: 0.32, bass_synth: 0.30 },
    techno:      { kick: 0.24, snare: 0.14, clap: 0.14, bass: 0.22 },
    hardtechno:  { kick: 0.30, snare: 0.18, clap: 0.16, bass: 0.24 },
    industrial:  { kick: 0.28, snare: 0.22, clap: 0.18, bass: 0.24, synth_stab: 0.20 },
    // — Club melódico: el bombo marca, pero el color no puede comerse el brillo —
    house:       { kick: 0.20, snare: 0.14, clap: 0.14, bass: 0.20 },
    deephouse:   { kick: 0.16, snare: 0.12, clap: 0.12, bass: 0.18 },
    techhouse:   { kick: 0.22, snare: 0.14, clap: 0.14, bass: 0.22 },
    edm:         { kick: 0.22, snare: 0.16, clap: 0.16, bass: 0.22 },
    trance:      { kick: 0.18, snare: 0.12, clap: 0.12, bass: 0.20 },
    // minimal: casi nada, el click limpio ES el género (su tipo de saturación ya es 'soft').
    minimal:     { kick: 0.14, snare: 0.10, bass: 0.16 },
    // psy/goa/acid: el bombo cerrado y el bajo pegado a él; la 303 se queda limpia porque
    // su grito ya lo da la resonancia — saturarla encima la convierte en ruido.
    psytrance:   { kick: 0.24, snare: 0.12, bass: 0.24 },
    goa:         { kick: 0.22, snare: 0.12, bass: 0.22 },
    acid:        { kick: 0.22, snare: 0.14, bass: 0.22 },
    // synthwave: cuidado — su carácter es la CINTA, no el transistor. Lo justo para que
    // la caja grande de los 80 tenga cuerpo, y nada en el bajo, que va redondo.
    synthwave:   { kick: 0.16, snare: 0.18, clap: 0.14, bass: 0.14 },
    dark:        { kick: 0.20, snare: 0.16, clap: 0.14, bass: 0.22 },
    // — Híbridos étnico-electrónicos: máquina debajo, instrumentos reales encima —
    asiandub:    { kick: 0.20, snare: 0.16, bass: 0.26 },
    raggamuffin: { kick: 0.20, snare: 0.18, bass: 0.26 },
    balkanbeats: { kick: 0.20, snare: 0.18, bass: 0.22 },
    // — Banda que faltaba —
    pop:         { kick: 0.14, snare: 0.14, bass: 0.16 },
    reggae:      { kick: 0.14, snare: 0.14, bass: 0.22 },   // el bajo ES el género: cuerpo
    ska:         { kick: 0.16, snare: 0.18, bass: 0.18 },
    afrobeats:   { kick: 0.16, snare: 0.14, bass: 0.20 },
    blues:       { kick: 0.14, snare: 0.16, bass: 0.16 },   // ampli con carácter, sin ensuciar
    // — Los que viven DE la distorsión: también las voces —
    gabber:      { kick: 0.38, snare: 0.24, clap: 0.20, bass: 0.26, lead: 0.22 },
    hardcore:    { kick: 0.36, snare: 0.24, clap: 0.20, bass: 0.26, lead: 0.20 },
    // — Banda: el ataque de la caja y el cuerpo del bajo, nada más —
    rock:        { kick: 0.18, snare: 0.20, bass: 0.20 },
    punk:        { kick: 0.20, snare: 0.24, bass: 0.22, guitar_rhythm: 0.18 },
    // LAS GUITARRAS SON EL GÉNERO (2026-08-30): metal era el único de la familia sin
    // insert en la guitarra —punk (0,18) y grunge (0,20) sí lo tenían— mientras toda su
    // distorsión venía del máster. Ahora la lleva donde se oye como un ampli: en la pista.
    // Más que sus vecinos porque el metal es el más saturado de los tres, y el drive
    // global ha bajado de 16 a 9 para dejarle sitio.
    metal:       { kick: 0.22, snare: 0.22, bass: 0.24, guitar_rhythm: 0.32, guitar_lead: 0.26 },
    grunge:      { kick: 0.18, snare: 0.22, bass: 0.22, guitar_rhythm: 0.20 },
    hardrock:    { kick: 0.20, snare: 0.20, bass: 0.22, guitar_rhythm: 0.22, guitar_lead: 0.18 },
    funkrock:    { kick: 0.18, snare: 0.20, bass: 0.22 },
    // — Funk y soul: el bajo con cuerpo, la caja seca, y NADA en los teclados —
    funk:        { kick: 0.16, snare: 0.18, bass: 0.20 },
    soul:        { kick: 0.14, snare: 0.14, bass: 0.18 },
    disco:       { kick: 0.16, snare: 0.14, bass: 0.20 },
    country:     { kick: 0.12, snare: 0.14, bass: 0.14 },   // limpio, un poco de carácter en la caja (2026-10-27)
    gospel:      { kick: 0.12, snare: 0.12, bass: 0.16 },
    rnb:         { kick: 0.14, snare: 0.12, bass: 0.20 },   // el bajo con cuerpo, como soul
    // — Urbano: el 808 quiere saturación, es su carácter —
    trap:        { kick: 0.20, snare: 0.16, bass: 0.30 },
    drill:       { kick: 0.20, snare: 0.18, bass: 0.30 },
    hiphop:      { kick: 0.18, snare: 0.20, bass: 0.24 },
    reggaeton:   { kick: 0.18, snare: 0.16, bass: 0.24 },
  };

  // Los acústicos, orquestales y étnicos NO aparecen a propósito: ahí la nitidez ES el
  // género, y ya hay una tabla entera (SUCIEDAD_TOLERADA) que los protege del drive del
  // máster. Meterles saturación por pista sería deshacer esa decisión por otra puerta.

  function aplicarInsertsDelGenero(genreKey) {
    // Opt-in (2026-08-29): enciende saturación en 5-6 canales de cada género y es el
    // candidato de CPU si algo va lento. INSERTS_POR_GENERO = true para probarlo.
    if (window.INSERTS_POR_GENERO !== true) return 0;
    const genero = String(genreKey || window.state?.autoComposerGenre || '').toLowerCase();
    const perfil = INSERTS_POR_GENERO[genero];
    const state = window.state;
    if (!state || !state.channelInserts) return 0;

    const escala = Number.isFinite(Number(window.INSERTS_MUL))
      ? Math.max(0, Math.min(2, Number(window.INSERTS_MUL))) : 1;

    let aplicados = 0;
    for (const canal of Object.keys(state.channelInserts)) {
      const cfg = state.channelInserts[canal];
      if (!cfg) continue;
      // NO PISAR LO QUE HAYA PUESTO EL USUARIO: si la mesa tiene un insert a mano, manda
      // él. Solo se gobiernan los que están en 'none' o los que puso esta misma función
      // (marcados abajo), que es la regla que evita que el motor y la persona se peleen
      // por el mismo mando — el error que más veces ha aparecido en este proyecto.
      if (cfg.type !== 'none' && cfg.__puestoPorElGenero !== true) continue;

      const cantidad = perfil && Number.isFinite(Number(perfil[canal]))
        ? Math.max(0, Math.min(1, Number(perfil[canal]) * escala)) : 0;
      if (cantidad <= 0) {
        if (cfg.__puestoPorElGenero) { cfg.type = 'none'; cfg.amount = 0; delete cfg.__puestoPorElGenero; }
        else continue;
      } else {
        cfg.type = 'drive';
        // tanh en vez del softclip por defecto: satura más suave y conserva el transitorio,
        // que es justo lo que se busca aquí (pegar, no aplastar).
        cfg.curveType = 'tanh';
        cfg.amount = cantidad;
        cfg.__puestoPorElGenero = true;
      }
      if (typeof window.applyChannelInsertState === 'function') {
        try { window.applyChannelInsertState(canal); aplicados += 1; } catch (_e) { window.RedDeFallos?.avisar(_e, "un canal no rompe el resto"); }
      }
    }
    return aplicados;
  }

  window.aplicarInsertsDelGenero = aplicarInsertsDelGenero;
  window.INSERTS_POR_GENERO_TABLA = INSERTS_POR_GENERO;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[InsertsPorGenero] cargado');
})();
