/**
 * SONDA DEL HUECO — ¿respira de verdad, o solo lo dice la tabla?
 * ============================================================================
 * Frente B del plan artístico 2026-08-31: "el sistema apila capas y casi nunca calla
 * con intención". La identidad de un género está en lo que NO toca —el skank del reggae
 * es hueco, el silencio antes del drop ES el drop, y el breakdown de metalcore no son las
 * notas sino la distancia entre ellas—, pero hasta ahora el único dato disponible era el
 * DECLARADO: cuántas capas apaga `GENRE_SECTION_LAYER_PLANS` por fase (medido: 1,47 de
 * media). Eso dice lo que la tabla pretende, no lo que suena.
 *
 * Esta sonda mide el hueco REAL sobre los clips vivos del arreglo: qué porcentaje de los
 * pasos de cada pista NO lleva ataque. Un género que vive del hueco (reggae, ska, dub,
 * minimal) debe salir MUY por encima de uno denso (thrash, gabber). Si la diferencia
 * medida es pequeña, el hueco es decorativo y el frente B está justificado.
 *
 * En vivo y a petición —como quienSono()—, nunca en un proceso aparte: el usuario escucha
 * en directo y una sonda headless le robaría CPU al render (regla de la casa).
 *
 * Uso en consola:
 *     huecoStats()        → tabla por pista: % de pasos sin ataque, notas, y la densidad
 *     huecoStats(true)    → además, el desglose por compás de cada pista
 */
(function () {
  'use strict';

  function huecoStats(detalle) {
    try {
      const st = (typeof window !== 'undefined' && window.state) ? window.state : null;
      const arr = (typeof window !== 'undefined' && window.arrangementState) ? window.arrangementState : null;
      if (!arr || !Array.isArray(arr.clips) || !arr.clips.length) {
        return { error: 'No hay clips en el arreglo (¿está sonando el AutoDJ?).' };
      }
      const PASOS = Number(window.STEPS) || 16;
      const genero = String((st && st.autoComposerGenre) || '?').toLowerCase();
      const seccion = String((st && (st.autoComposerBandSection || st.autoComposerMacroPhase)) || '?').toLowerCase();
      const leerMidi = (typeof window.getMidiClip === 'function') ? window.getMidiClip : null;

      // SOLO LA VENTANA VIVA (2026-08-31, corregido MIDIENDO EN VIVO con el navegador).
      // La primera versión sumaba TODOS los clips del arreglo —184 en una sesión corta: 24
      // posiciones de kick, 24 de hihat…—, o sea la canción entera acumulada. Consecuencia:
      // el número NO se movía al cambiar de género (reggae y gabber daban el mismo 77,5 %),
      // porque medía el histórico —restos de géneros anteriores incluidos— y no lo que suena
      // AHORA. Una sonda que da el mismo número para todo no mide nada.
      //   Se acota a los compases alrededor de la posición de reproducción. Sin transporte
      // corriendo se mide desde el principio, que es lo razonable.
      const VENTANA_COMPASES = 8;
      const compasActual = Math.floor((Number(st && st.playbackStepCounter) || 0) / PASOS);
      const desdeCompas = Math.max(0, compasActual - VENTANA_COMPASES);
      const hastaCompas = compasActual + 1;
      const porPista = Object.create(null);
      for (const clip of arr.clips) {
        if (!clip || !clip.midiClipId || !leerMidi) continue;
        // ¿Cae este clip dentro de la ventana? (solape de rangos)
        const clipDesde = Math.max(0, Math.round(Number(clip.startBar) || 0));
        const clipHasta = clipDesde + Math.max(1, Math.round(Number(clip.lengthBars) || 1));
        if (clipHasta <= desdeCompas || clipDesde >= hastaCompas) continue;
        const pista = String(clip.trackId || '?').toLowerCase();
        let midi = null;
        try { midi = leerMidi(clip.midiClipId); } catch (e) { midi = null; }
        if (!midi || !Array.isArray(midi.notes)) continue;
        // Los compases que ocupa el clip: sin esto, un clip largo con pocas notas y otro
        // corto y apretado darían el mismo número y el dato no significaría nada.
        const compases = Math.max(1, Math.round(Number(clip.lengthBars) || Number(midi.lengthBars) || 1));
        const f = (porPista[pista] = porPista[pista] || { notas: 0, pasos: 0, ocupados: null, clips: 0 });
        f.clips += 1;
        f.notas += midi.notes.length;
        f.pasos += compases * PASOS;
        // Pasos DISTINTOS con ataque: dos notas en el mismo paso (un acorde) son UN ataque,
        // no dos. Contar notas sueltas haría parecer densa a una pista que sostiene acordes.
        const ocupados = f.ocupados || (f.ocupados = new Set());
        const pasosDelClip = compases * PASOS;
        for (const nota of midi.notes) {
          const paso = Math.round(Number(nota && nota.startStep) || 0);
          if (!Number.isFinite(paso)) continue;
          // FUERA DEL CLIP NO CUENTA (2026-08-31, cazado midiendo en vivo: el `bass_synth`
          // de gabber daba un hueco NEGATIVO, -15,3 %, o sea más ataques que pasos). Un
          // midiClip puede llevar notas con startStep más allá de su propia longitud
          // declarada —restos de una versión más larga, o un patrón que no se recortó al
          // acortar el clip—: contarlas infla los ataques por encima del total y el
          // porcentaje se va por debajo de cero. Solo cuentan las que caen dentro.
          if (paso < 0 || paso >= pasosDelClip) continue;
          ocupados.add(`${clip.id || clip.midiClipId}:${paso}`);
        }
      }

      const filas = [];
      for (const [pista, f] of Object.entries(porPista)) {
        const conAtaque = f.ocupados ? f.ocupados.size : 0;
        const hueco = f.pasos > 0 ? (1 - conAtaque / f.pasos) : 1;
        filas.push({
          pista,
          '% hueco': Number((hueco * 100).toFixed(1)),
          'pasos con ataque': conAtaque,
          'pasos totales': f.pasos,
          notas: f.notas,
          clips: f.clips,
        });
      }
      filas.sort((a, b) => a['% hueco'] - b['% hueco']);

      const totalPasos = filas.reduce((a, r) => a + r['pasos totales'], 0);
      const totalAtaques = filas.reduce((a, r) => a + r['pasos con ataque'], 0);
      const huecoGlobal = totalPasos ? (1 - totalAtaques / totalPasos) * 100 : 100;

      if (typeof console !== 'undefined' && typeof console.table === 'function') {
        console.log(`  HUECO REAL — género: ${genero} · sección: ${seccion} · ${filas.length} pistas`);
        console.log(`  Hueco global: ${huecoGlobal.toFixed(1)} %  (la primera fila es la pista MÁS densa)`);
        console.table(filas);
        if (detalle) {
          console.log('  Pistas ordenadas de más densa a más aireada; una pista al 0 % no calla nunca.');
        }
      }
      return { genero, seccion, huecoGlobal: Number(huecoGlobal.toFixed(1)), pistas: filas };
    } catch (e) {
      return { error: String((e && e.message) || e) };
    }
  }

  window.huecoStats = huecoStats;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[HuecoStats] cargado');
})();
