/**
 * PARTITURA DESDE EL ARCO — la forma y el arreglo de la partitura única para el resto del club (2026-10-12).
 * ================================================================================================
 * El usuario oyó el piloto (techno y minimal) y pidió llevarlo al resto. Esos dos géneros tienen siluetas
 * escritas a mano en partitura-unica.js; el resto del club ya tiene un ARCO PROPIO afinado de oído
 * (get-macro-phase-profile: house cálido y apoteósico, psy, doble drop, duros). Aquí no se reescribe:
 *
 *   forma   — la candidata 0 ES el arco de hoy; las demás lo varían dentro del idioma (largos, doble caída,
 *             el groove que vuelve, corte temprano, una sola caída), copiando las energías del propio arco.
 *   arreglo — la candidata 0 no trae filas (manda el plan de capas de siempre, con su `fiel` y sus rescates);
 *             las demás mueven una o dos entradas una sección y cambian quién se queda en el break.
 *
 * Lo llama partitura-unica.js (que compone, recuerda y elige). Namespace: window.PartituraDesdeElArco.
 */
(function () {
  'use strict';

  const ORDEN_DE_ENTRADA = ['intro', 'groove', 'build', 'peak'];

  const largoDe = (fase) => Math.max(0.01, Math.min(1, Number(fase.end)) - Number(fase.start));
  // Variaciones del arco que siguen siendo el idioma. Cada una devuelve [{ key, largo, datos }] o null si no
  // aplica a este arco (sin groove no hay groove que vuelva; con dos picos no hay doble caída que añadir).
  const MUTACIONES_DEL_ARCO = {
    largos: (tramos) => tramos,
    'doble-caida': (tramos) => {
      const picos = tramos.filter((tramo) => tramo.key === 'peak');
      const subida = tramos.find((tramo) => tramo.key === 'build');
      if (picos.length !== 1 || !subida) return null;
      const indice = tramos.indexOf(picos[0]);
      const largo = picos[0].largo;
      const segundo = { ...picos[0], largo: largo * 0.6, datos: { ...picos[0].datos, energy: Math.min(0.97, Number(picos[0].datos.energy) + 0.02) } };
      return [...tramos.slice(0, indice), { ...picos[0], largo: largo * 0.65 }, { ...subida, largo: largo * 0.3 }, segundo, ...tramos.slice(indice + 1)];
    },
    'vuelve-el-groove': (tramos) => {
      const picos = tramos.filter((tramo) => tramo.key === 'peak');
      const groove = tramos.find((tramo) => tramo.key === 'groove');
      if (picos.length !== 1 || !groove) return null;
      const indice = tramos.indexOf(picos[0]);
      const largo = picos[0].largo;
      return [...tramos.slice(0, indice), { ...picos[0], largo: largo * 0.6 }, { ...groove, largo: largo * 0.35 }, { ...picos[0], largo: largo * 0.6 }, ...tramos.slice(indice + 1)];
    },
    'corte-temprano': (tramos) => {
      const primerPico = tramos.findIndex((tramo) => tramo.key === 'peak');
      for (let indice = 0; indice < primerPico - 1; indice += 1) {
        const par = tramos[indice].key + '>' + tramos[indice + 1].key;
        if (par === 'build>break' || par === 'break>build') {
          const copia = tramos.slice();
          [copia[indice], copia[indice + 1]] = [copia[indice + 1], copia[indice]];
          return copia;
        }
      }
      return null;
    },
    'una-caida': (tramos) => {
      const picos = tramos.map((tramo, indice) => (tramo.key === 'peak' ? indice : -1)).filter((indice) => indice >= 0);
      if (picos.length < 2) return null;
      const [primero, ultimo] = [picos[0], picos[picos.length - 1]];
      const quitado = tramos.slice(primero + 1, ultimo + 1).reduce((suma, tramo) => suma + tramo.largo, 0);
      return [...tramos.slice(0, primero), { ...tramos[primero], largo: tramos[primero].largo + quitado * 0.7 }, ...tramos.slice(ultimo + 1)];
    },
  };

  // `permitidas`: las mutaciones que admite el idioma (null = todas). La travesía del taqsim solo respira sus largos.
  function formaDesdeArco(arco, azar, candidata, permitidas) {
    const copia = () => arco.map((fase) => ({ ...fase }));
    if (candidata === 0) return copia();   // la canción de siempre
    let tramos = arco.map((fase) => ({ key: fase.key, largo: largoDe(fase), datos: { ...fase } }));
    const aplicables = Object.keys(MUTACIONES_DEL_ARCO).filter((nombre) => (!permitidas || permitidas.includes(nombre)) && MUTACIONES_DEL_ARCO[nombre](tramos));
    const mutacion = aplicables[Math.floor(azar() * aplicables.length)] || 'largos';
    tramos = MUTACIONES_DEL_ARCO[mutacion](tramos) || tramos;
    // Los largos respiran siempre un poco; con la mutación «largos» es lo único que cambia y respiran más.
    const margen = mutacion === 'largos' ? [0.7, 1.35] : [0.85, 1.18];
    const largos = tramos.map((tramo) => tramo.largo * (margen[0] + azar() * (margen[1] - margen[0])));
    const total = largos.reduce((suma, largo) => suma + largo, 0);
    let inicio = 0;
    return tramos.map((tramo, indice) => {
      const fin = indice === tramos.length - 1 ? 1.01 : inicio + largos[indice] / total;
      const fase = { ...tramo.datos, key: tramo.key, start: Math.round(inicio * 1000) / 1000, end: Math.round(fin * 1000) / 1000, mutacion };
      inicio = fin;
      return fase;
    });
  }

  const SECCIONES_DEL_ARREGLO = ['intro', 'groove', 'build', 'break', 'peak', 'outro'];
  // El plan de capas de hoy para este género y cara (lo que section-layer-plan usaría sin partitura).
  function planDeCapasDeHoy(genero, receta) {
    const planDelGenero = (window.GENRE_SECTION_LAYER_PLANS || {})[genero] || null;
    const planDeLaCara = window.PLAN_DE_CAPAS_POR_CARA !== false && receta && receta.planDeCapas
      && String(receta.genre || '').toLowerCase() === genero ? receta.planDeCapas : null;
    if (!planDelGenero && !planDeLaCara) return null;
    const filas = {};
    for (const seccion of SECCIONES_DEL_ARREGLO) {
      const fila = (planDeLaCara && planDeLaCara[seccion]) || (planDelGenero && planDelGenero[seccion]) || null;
      if (fila) filas[seccion] = { ...fila, off: Array.isArray(fila.off) ? fila.off.slice() : [] };
    }
    return Object.keys(filas).length ? filas : null;
  }
  function entradasDeLasFilas(filas, pistas) {
    const entradas = {};
    for (const pista of pistas) {
      const primera = ORDEN_DE_ENTRADA.find((seccion) => filas[seccion] && !filas[seccion].off.includes(pista));
      if (primera) entradas[pista] = primera;
    }
    return entradas;
  }

  // Candidata 0: ninguna fila (manda el plan de siempre, con su `fiel` y sus rescates). Las demás mueven una o
  // dos entradas una sección y cambian quién se queda en el break. Reglas del plan de capas que se respetan:
  // las dos primeras capas melódicas del blueprint no se retrasan (son las continuas desde el compás 0: GOTCHA
  // de section-layer-plan), nada se calla en el pico, el protagonista del pico no entra en la intro ni en el groove y el break
  // nunca se queda sin ninguna capa.
  function arregloDesdeElPlan(genero, receta, azar, candidata) {
    const filasDeHoy = planDeCapasDeHoy(genero, receta);
    if (!filasDeHoy) return { entradas: {}, enBreak: {}, filas: null };
    const pistas = [...new Set(Object.values(filasDeHoy).flatMap((fila) => [...fila.off, fila.spotlight].filter(Boolean)))];
    if (candidata === 0) return { entradas: entradasDeLasFilas(filasDeHoy, pistas), enBreak: {}, filas: null };
    const filas = {};
    for (const [seccion, fila] of Object.entries(filasDeHoy)) filas[seccion] = { ...fila, off: fila.off.slice() };
    const blueprint = (typeof window.getAutoDjComposerTrackBlueprints === 'function' ? window.getAutoDjComposerTrackBlueprints(genero) || [] : [])
      .map((pista) => String((pista && pista.id) || '').toLowerCase())
      .filter((id) => id && !/^(perc|drums|kick|snare|hihat|clap|tom|fx)/.test(id) && !/(bass|sub|808)/.test(id));
    const continuas = blueprint.slice(0, 2);
    const protagonistaDelPico = filas.peak && filas.peak.spotlight;
    const cambios = 1 + Math.floor(azar() * 2);
    for (let cambio = 0; cambio < cambios; cambio += 1) {
      const pista = pistas[Math.floor(azar() * pistas.length)];
      const entradas = entradasDeLasFilas(filas, [pista]);
      const indice = ORDEN_DE_ENTRADA.indexOf(entradas[pista]);
      if (indice < 0) continue;
      if (azar() < 0.5) {   // antes
        const destino = ORDEN_DE_ENTRADA[indice - 1];
        // EL PROTAGONISTA DEL PICO NO SE ADELANTA A LA ESTROFA (2026-12-14, juez: uk-drill SIN-RESPIRO, valle 67 %). Adelantar
        // la campana de drill del pico al groove la dejaba sonando en todos los versos: el hook ya no traía nada y en una forma
        // sin break (verso, hook, verso…) desaparecía el único valle. Puede anticiparse en la subida, no antes.
        if (!destino || !filas[destino] || (pista === protagonistaDelPico && (destino === 'intro' || destino === 'groove'))) continue;
        filas[destino].off = filas[destino].off.filter((otra) => otra !== pista);
      } else {              // después
        const seccion = ORDEN_DE_ENTRADA[indice];
        if (seccion === 'peak' || continuas.includes(pista) || !filas[seccion]) continue;
        filas[seccion].off.push(pista);
      }
    }
    if (filas.break) {
      const pista = pistas[Math.floor(azar() * pistas.length)];
      const callada = filas.break.off.includes(pista);
      const suenanEnBreak = pistas.filter((otra) => !filas.break.off.includes(otra));
      if (callada) filas.break.off = filas.break.off.filter((otra) => otra !== pista);
      else if (suenanEnBreak.length > 1) filas.break.off.push(pista);
    }
    for (const fila of Object.values(filas)) if (fila.spotlight && fila.off.includes(fila.spotlight)) delete fila.spotlight;
    return { entradas: entradasDeLasFilas(filas, pistas), enBreak: {}, filas };
  }

  window.PartituraDesdeElArco = { formaDesdeArco, arregloDesdeElPlan, mutaciones: Object.keys(MUTACIONES_DEL_ARCO) };
})();
