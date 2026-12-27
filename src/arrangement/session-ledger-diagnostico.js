/**
 * DIAGNÓSTICO SOBRE EL LEDGER — las tres preguntas de siempre, en una línea.
 *
 * El registro por compás ya contesta casi cualquier duda del directo, pero leerlo a mano
 * significa desplegar objetos en la consola compás a compás. Esto lo consulta por ti.
 *
 * QUÉ PUEDE Y QUÉ NO. Aquí solo hay NOTAS Y GOLPES, no sonido: "está mudo" significa
 * "no se escribió nada para esa pista", NO "no se oye". La diferencia es justo lo útil —
 * separa la mitad compositiva de la mitad de audio — pero por eso mismo un veredicto de
 * este módulo nunca cierra un caso de timbre, mezcla o loudness. Para eso están las
 * sondas de saturación y loudness, que miden otra cosa.
 *
 * LA VENTANA IMPORTA. Por defecto mira los últimos 32 compases. Una ventana corta no
 * dice "no sé", dice "no hay efecto": ocho compases de break bastan para que media
 * orquesta parezca muda. Cuando el veredicto sorprenda, ampliar la ventana ANTES de
 * creérselo.
 */
(function() {
  'use strict';

  const VENTANA_POR_DEFECTO = 32;

  function ventana(compases) {
    const ledger = window.SessionLedger;
    if (!ledger) return [];
    const registrado = ledger.getSpan();
    if (!registrado.compases) return [];
    const cuantos = Math.max(1, Math.round(Number(compases) || VENTANA_POR_DEFECTO));
    const desde = Math.max(registrado.primerCompas, registrado.ultimoCompas - cuantos + 1);
    return ledger.getRange(desde, cuantos);
  }

  function pistasDeclaradas(genero) {
    const declaradas = [];
    try {
      if (typeof window.getAutoDjFoundationTrackBlueprints === "function") {
        declaradas.push(...(window.getAutoDjFoundationTrackBlueprints(genero) || []));
      }
      if (typeof window.getAutoDjComposerTrackBlueprints === "function") {
        declaradas.push(...(window.getAutoDjComposerTrackBlueprints(genero) || []));
      }
    } catch (_e) { window.RedDeFallos?.avisar(_e, "un blueprint roto no debe tumbar el diagnóstico"); }
    return declaradas.map((pista) => String(pista?.id || "").trim()).filter(Boolean);
  }

  function firmaDeNotas(notas) {
    // El pitch Y el sitio: dos compases con las mismas notas movidas NO son el mismo
    // compás, y confundirlos haría que un groove con desplazamiento pareciera repetido.
    return notas.map((nota) => `${nota.startStep}:${nota.pitch}`).join(',');
  }

  /**
   * QUIÉN ESTÁ MUDO. Pistas que el blueprint del género declara y para las que no se
   * escribió NADA en la ventana. Un mudo aquí es un problema del compositor; una pista
   * que sí aparece y no se oye es un problema de audio, y ese es el valor del informe.
   */
  function quienEstaMudo(compases = VENTANA_POR_DEFECTO) {
    const registros = ventana(compases);
    if (registros.length === 0) return { error: "El ledger no tiene compases registrados." };

    const genero = registros[registros.length - 1].genero;
    const conMaterial = new Map();
    for (const entrada of registros) {
      if (entrada.genero !== genero) continue; // solo el género vigente
      for (const [trackId, pista] of Object.entries(entrada.pistas || {})) {
        conMaterial.set(trackId, (conMaterial.get(trackId) || 0) + pista.notas.length);
      }
      for (const [trackId, fila] of Object.entries(entrada.percusion || {})) {
        const golpes = String(fila).split('').filter((paso) => paso === '1').length;
        conMaterial.set(trackId, (conMaterial.get(trackId) || 0) + golpes);
      }
    }

    const declaradas = pistasDeclaradas(genero);
    const mudas = declaradas.filter((trackId) => !conMaterial.has(trackId));
    const compasesDelGenero = registros.filter((entrada) => entrada.genero === genero).length;

    return {
      genero,
      ventana: compasesDelGenero,
      mudas,
      // Lo que suena sin estar declarado también interesa: es como suena el género
      // anterior encima del actual (clips de blueprint ajeno que la poda no cazó).
      noDeclaradas: [...conMaterial.keys()].filter((trackId) => !declaradas.includes(trackId)),
      material: Object.fromEntries([...conMaterial.entries()].sort((a, b) => b[1] - a[1])),
      nota: compasesDelGenero < 16
        ? `Solo ${compasesDelGenero} compases de ${genero} en la ventana: amplíala antes de creerte un mudo.`
        : null,
    };
  }

  /**
   * QUÉ SE REPITE. Compases consecutivos idénticos por pista. Un pad sostenido repite y
   * está bien; un lead que repite 16 compases seguidos es una melodía congelada, y un
   * hihat que nunca repite puede ser variación real o ruido aleatorio.
   */
  function queSeRepite(compases = VENTANA_POR_DEFECTO) {
    const registros = ventana(compases);
    if (registros.length === 0) return { error: "El ledger no tiene compases registrados." };

    const firmasPorPista = new Map();
    for (const entrada of registros) {
      for (const [trackId, pista] of Object.entries(entrada.pistas || {})) {
        if (!firmasPorPista.has(trackId)) firmasPorPista.set(trackId, []);
        firmasPorPista.get(trackId).push(firmaDeNotas(pista.notas));
      }
      for (const [trackId, fila] of Object.entries(entrada.percusion || {})) {
        if (!firmasPorPista.has(trackId)) firmasPorPista.set(trackId, []);
        firmasPorPista.get(trackId).push(String(fila));
      }
    }

    const informe = {};
    for (const [trackId, firmas] of firmasPorPista.entries()) {
      let repeticionMasLarga = 1;
      let repeticionActual = 1;
      for (let i = 1; i < firmas.length; i += 1) {
        if (firmas[i] === firmas[i - 1]) repeticionActual += 1;
        else { repeticionMasLarga = Math.max(repeticionMasLarga, repeticionActual); repeticionActual = 1; }
      }
      repeticionMasLarga = Math.max(repeticionMasLarga, repeticionActual);
      const distintos = new Set(firmas).size;
      informe[trackId] = {
        compases: firmas.length,
        variantes: distintos,
        rachaMasLarga: repeticionMasLarga,
        // Un solo compás distinto en toda la ventana = congelado, sin matices.
        veredicto: distintos === 1 ? 'CONGELADO'
          : (repeticionMasLarga >= Math.max(8, firmas.length * 0.5) ? 'muy repetitivo' : 'varía'),
      };
    }
    return informe;
  }

  /**
   * QUÉ CAMBIÓ AL SALTAR DE GÉNERO. Las fronteras dentro de la ventana, con qué pistas
   * se fueron, cuáles llegaron y cuáles SIGUIERON sonando: esas últimas son las
   * candidatas a "el género anterior se arrastra".
   */
  function queCambioAlSaltarDeGenero(compases = VENTANA_POR_DEFECTO * 2) {
    const registros = ventana(compases);
    if (registros.length === 0) return { error: "El ledger no tiene compases registrados." };

    const fronteras = [];
    for (let i = 1; i < registros.length; i += 1) {
      const previo = registros[i - 1];
      const actual = registros[i];
      if (previo.genero === actual.genero) continue;

      const pistasDe = (entrada) => new Set([
        ...Object.keys(entrada.pistas || {}),
        ...Object.keys(entrada.percusion || {}),
      ]);
      const antes = pistasDe(previo);
      const despues = pistasDe(actual);
      const declaradasAhora = pistasDeclaradas(actual.genero);

      fronteras.push({
        compas: actual.bar,
        de: previo.genero,
        a: actual.genero,
        seFueron: [...antes].filter((trackId) => !despues.has(trackId)),
        llegaron: [...despues].filter((trackId) => !antes.has(trackId)),
        // Siguen sonando Y no las declara el género nuevo: arrastre del anterior.
        arrastradas: [...despues].filter((trackId) => antes.has(trackId) && !declaradasAhora.includes(trackId)),
        tonicaAntes: previo.tonicaDeFrase,
        tonicaDespues: actual.tonicaDeFrase,
        bpmAntes: previo.bpm,
        bpmDespues: actual.bpm,
      });
    }

    return fronteras.length > 0
      ? fronteras
      : { nota: `Sin cambios de género en los últimos ${registros.length} compases registrados.` };
  }

  /** Los tres informes de una vez. */
  function diagnostico(compases = VENTANA_POR_DEFECTO) {
    return {
      mudos: quienEstaMudo(compases),
      repeticion: queSeRepite(compases),
      cambiosDeGenero: queCambioAlSaltarDeGenero(compases * 2),
    };
  }

  if (window.SessionLedger) {
    Object.assign(window.SessionLedger, {
      diagnostico,
      quienEstaMudo,
      queSeRepite,
      queCambioAlSaltarDeGenero,
    });
  }

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[SessionLedger] diagnóstico cargado');
})();
