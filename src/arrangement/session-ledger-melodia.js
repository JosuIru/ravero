/**
 * ¿CANTA O ARPEGIA? — radiografía de la escritura melódica de una pista, en vivo.
 *
 * PARA QUÉ. "Suena a alguien que lleva tres años aprendiendo" es un juicio certero pero no
 * accionable: puede ser el ataque del sample, el nivel, o la escritura. Esto mide SOLO la
 * escritura, sobre lo que de verdad se escribió en los últimos compases, y devuelve las
 * cifras por las que un músico distingue una frase de un ejercicio:
 *
 *   · MOVIMIENTO: cuánto se mueve por grados conjuntos (2ª) frente a saltos de acorde.
 *     Una melodía cantable vive del grado conjunto con saltos puntuales; una que arpegia
 *     salta de 3ª en 3ª y suena a estudio de acordes, no a tonada.
 *   · REPETICIÓN DE NOTA: repetir la misma altura seguida es el recurso más barato para
 *     llenar un compás, y el que más delata al generador.
 *   · DIRECCIÓN: cuántas veces cambia de sentido. Poca = escalas mecánicas arriba y abajo;
 *     demasiada = zigzag sin arco.
 *   · FRASEO: si hay huecos donde respirar, o es un chorro continuo de notas.
 *   · FORMA: si algún contorno VUELVE (A … A') o cada compás es material nuevo, que es lo
 *     que hace que nada suene memorable.
 *   · RITMO: variedad de duraciones y cuántas notas caen a contratiempo.
 *
 * NO MIDE SONIDO. Ni ataque, ni vibrato, ni nivel, ni timbre. Una melodía impecable aquí
 * puede seguir sonando a principiante si el arco entra tarde; eso se mide en otro sitio.
 */
(function() {
  'use strict';

  const VENTANA_POR_DEFECTO = 16;

  function compasesConLaPista(trackId, compases) {
    const ledger = window.SessionLedger;
    if (!ledger) return [];
    const registrado = ledger.getSpan();
    if (!registrado.compases) return [];
    const cuantos = Math.max(1, Math.round(Number(compases) || VENTANA_POR_DEFECTO));
    const desde = Math.max(registrado.primerCompas, registrado.ultimoCompas - cuantos + 1);
    return ledger.getRange(desde, cuantos).filter((entrada) => entrada.pistas?.[trackId]);
  }

  /** Firma de contorno: la forma del compás, sin sus alturas absolutas. */
  function contornoDelCompas(notas) {
    const direcciones = [];
    for (let i = 1; i < notas.length; i += 1) {
      const salto = notas[i].pitch - notas[i - 1].pitch;
      direcciones.push(salto === 0 ? '=' : (salto > 0 ? '+' : '-'));
    }
    return direcciones.join('') || '·';
  }

  function comoCanta(trackId, compases = VENTANA_POR_DEFECTO) {
    const pista = String(trackId || '').trim();
    if (!pista) return { error: 'Dime qué pista: comoCanta("lead")' };
    const registros = compasesConLaPista(pista, compases);
    if (registros.length === 0) {
      return { error: `Sin material de "${pista}" en los últimos ${compases} compases registrados.` };
    }

    const pasosPorCompas = Number(window.STEPS) || 16;
    const intervalos = [];
    const duraciones = [];
    const contornos = [];
    let notasTotales = 0;
    let notasAContratiempo = 0;
    let pasosOcupados = 0;
    const alturas = [];

    for (const entrada of registros) {
      const notas = entrada.pistas[pista].notas.slice().sort((a, b) => a.startStep - b.startStep);
      notasTotales += notas.length;
      contornos.push(contornoDelCompas(notas));
      for (let i = 0; i < notas.length; i += 1) {
        alturas.push(notas[i].pitch);
        duraciones.push(notas[i].durationSteps);
        pasosOcupados += notas[i].durationSteps;
        if (notas[i].startStep % 2 !== 0) notasAContratiempo += 1;
        // Los intervalos se miden DENTRO del compás: entre el final de uno y el principio
        // del siguiente puede haber un silencio, y ahí el salto no es una decisión melódica.
        if (i > 0) intervalos.push(notas[i].pitch - notas[i - 1].pitch);
      }
    }

    if (intervalos.length === 0) {
      return { pista, compases: registros.length, notas: notasTotales, error: 'Menos de dos notas por compás: no hay melodía que medir.' };
    }

    const total = intervalos.length;
    const cuenta = (predicado) => intervalos.filter(predicado).length;
    const repetidas = cuenta((salto) => salto === 0);
    const conjuntos = cuenta((salto) => Math.abs(salto) >= 1 && Math.abs(salto) <= 2);
    const terceras = cuenta((salto) => Math.abs(salto) >= 3 && Math.abs(salto) <= 4);
    const saltosGrandes = cuenta((salto) => Math.abs(salto) >= 5);

    let cambiosDeDireccion = 0;
    let direccionPrevia = 0;
    for (const salto of intervalos) {
      if (salto === 0) continue;
      const direccion = salto > 0 ? 1 : -1;
      if (direccionPrevia !== 0 && direccion !== direccionPrevia) cambiosDeDireccion += 1;
      direccionPrevia = direccion;
    }

    const contornosDistintos = new Set(contornos);
    let recurrenciaMaxima = 0;
    for (const contorno of contornosDistintos) {
      recurrenciaMaxima = Math.max(recurrenciaMaxima, contornos.filter((c) => c === contorno).length);
    }

    const porcentaje = (valor) => Math.round((valor / total) * 100);
    const ocupacion = Math.round((pasosOcupados / (registros.length * pasosPorCompas)) * 100);

    const diagnostico = [];
    if (porcentaje(conjuntos) < 35) diagnostico.push('ARPEGIA: poco grado conjunto, la línea salta por el acorde en vez de cantar.');
    if (porcentaje(repetidas) > 20) diagnostico.push('REPITE NOTA: más de una de cada cinco notas es la misma altura que la anterior.');
    if (porcentaje(saltosGrandes) > 25) diagnostico.push('SALTA MUCHO: demasiados intervalos de 4ª o más, la línea no se sostiene.');
    if (cambiosDeDireccion / total < 0.2) diagnostico.push('MECÁNICA: casi no cambia de dirección — escalas arriba y abajo.');
    if (cambiosDeDireccion / total > 0.7) diagnostico.push('ZIGZAG: cambia de dirección casi en cada nota, sin arco de frase.');
    if (recurrenciaMaxima <= 1 && registros.length >= 4) diagnostico.push('SIN FORMA: ningún contorno vuelve, cada compás es material nuevo.');
    if (new Set(duraciones).size <= 1) diagnostico.push('RITMO PLANO: todas las notas duran lo mismo.');
    if (ocupacion > 90) diagnostico.push('SIN RESPIRAR: la línea ocupa casi todo el tiempo, no hay huecos de frase.');

    return {
      pista,
      compases: registros.length,
      genero: registros[registros.length - 1].genero,
      notasPorCompas: Math.round((notasTotales / registros.length) * 10) / 10,
      movimiento: {
        conjunto: porcentaje(conjuntos) + '%',
        tercera: porcentaje(terceras) + '%',
        salto: porcentaje(saltosGrandes) + '%',
        repetida: porcentaje(repetidas) + '%',
      },
      rango: Math.max(...alturas) - Math.min(...alturas),
      cambiosDeDireccionPorNota: Math.round((cambiosDeDireccion / total) * 100) / 100,
      duracionesDistintas: new Set(duraciones).size,
      contratiempo: Math.round((notasAContratiempo / notasTotales) * 100) + '%',
      ocupacion: ocupacion + '%',
      contornosDistintos: contornosDistintos.size,
      recurrenciaMaxima,
      diagnostico: diagnostico.length > 0 ? diagnostico : ['Sin patologías de escritura evidentes en esta ventana.'],
    };
  }

  /** Todas las pistas melódicas de la ventana, ordenadas por cuántos problemas acumulan. */
  function comoCantanTodos(compases = VENTANA_POR_DEFECTO) {
    const ledger = window.SessionLedger;
    if (!ledger) return { error: 'Ledger no disponible.' };
    const registrado = ledger.getSpan();
    if (!registrado.compases) return { error: 'Nada registrado todavía.' };
    const desde = Math.max(registrado.primerCompas, registrado.ultimoCompas - compases + 1);
    const pistas = new Set();
    for (const entrada of ledger.getRange(desde, compases)) {
      for (const trackId of Object.keys(entrada.pistas || {})) pistas.add(trackId);
    }
    const informes = [...pistas].map((trackId) => comoCanta(trackId, compases)).filter((informe) => !informe.error);
    informes.sort((a, b) => b.diagnostico.length - a.diagnostico.length);
    return informes;
  }

  /**
   * ¿HAY UN MOTIVO QUE VUELVE? Junta las tres fuentes que hacen falta para responderlo,
   * porque por separado ninguna basta:
   *   · el motor de tema: ¿capturó algo, y cuántas veces lo ha hecho sonar?
   *   · la traza de capas: ¿inyectó de verdad, o solo lo tiene guardado?
   *   · el ledger: ¿se NOTA en lo escrito? (contornos que se repiten)
   *
   * La tercera es la que manda. Un tema capturado que nunca vuelve, o que vuelve tan
   * transformado que ningún compás se parece a otro, es una canción sin gancho — que es
   * lo que se oye cuando "no hay nada que recordar".
   */
  function hayMotivo(compases = VENTANA_POR_DEFECTO) {
    const info = typeof window.songThemeInfo === 'function' ? window.songThemeInfo() : null;
    const estadisticas = window.__songThemeStats || null;
    const eventos = (window.AutoDJCompositionTrace?.getLayerEvents?.() || [])
      .filter((evento) => /theme|tema|reprise/i.test(String(evento.generator || '')));

    const ledger = window.SessionLedger;
    const registrado = ledger ? ledger.getSpan() : { compases: 0 };
    const contornosPorPista = {};
    if (registrado.compases) {
      const desde = Math.max(registrado.primerCompas, registrado.ultimoCompas - compases + 1);
      for (const entrada of ledger.getRange(desde, compases)) {
        for (const [trackId, pista] of Object.entries(entrada.pistas || {})) {
          if (!contornosPorPista[trackId]) contornosPorPista[trackId] = [];
          contornosPorPista[trackId].push(contornoDelCompas(pista.notas));
        }
      }
    }
    const repeticionPorPista = {};
    for (const [trackId, contornos] of Object.entries(contornosPorPista)) {
      let maxima = 0;
      for (const contorno of new Set(contornos)) {
        maxima = Math.max(maxima, contornos.filter((c) => c === contorno).length);
      }
      repeticionPorPista[trackId] = `${maxima} de ${contornos.length}`;
    }

    return {
      temaCapturado: Boolean(info?.tema),
      notasDelTema: info?.tema?.notas?.length ?? info?.tema?.length ?? null,
      apariciones: info?.apariciones?.length || 0,
      eventosDeTemaEnLaTraza: eventos.length,
      generadores: [...new Set(eventos.map((evento) => evento.generator))],
      estadisticas,
      repeticionDeContorno: repeticionPorPista,
      veredicto: !info?.tema
        ? 'SIN TEMA: el motor no ha capturado ningún motivo en esta canción.'
        : (eventos.length === 0
          ? 'TEMA GUARDADO PERO MUDO: capturado y nunca inyectado.'
          : `Tema capturado y ${eventos.length} evento(s) de inyección.`),
    };
  }

  /**
   * ¿VAN A UNA? — si las voces están tocando la misma música o cada una la suya.
   *
   * "Los instrumentos van a distinto rollo, no dicen lo mismo" es una queja de COHESIÓN, y
   * se descompone en tres preguntas que se arreglan en sitios distintos:
   *
   *   · TONAL: ¿comparten las mismas notas? Dos voces sobre acordes o escalas distintas
   *     chocan aunque cada una, por separado, esté bien escrita.
   *   · RÍTMICA: ¿caen juntas? Ni demasiado (si todas atacan en el mismo paso se tapan
   *     unas a otras) ni demasiado poco (si no coinciden nunca, no hay banda: hay cuatro
   *     solistas en habitaciones separadas).
   *   · MATERIAL: ¿alguna repite lo que dijo otra? Una banda que va a una se pasa frases;
   *     si ningún contorno se comparte, nadie está escuchando a nadie.
   *
   * El roce se mide solo entre notas que EMPIEZAN en el mismo paso: dos voces con notas
   * largas solapadas rozan de otra manera (y eso ya lo mira eval:roce), pero el choque que
   * se oye como "desafinado" es el ataque simultáneo a distancia de semitono o tritono.
   */
  function vanAUna(compases = VENTANA_POR_DEFECTO) {
    const ledger = window.SessionLedger;
    if (!ledger) return { error: 'Ledger no disponible.' };
    const registrado = ledger.getSpan();
    if (!registrado.compases) return { error: 'Nada registrado todavía.' };
    const desde = Math.max(registrado.primerCompas, registrado.ultimoCompas - compases + 1);
    const entradas = ledger.getRange(desde, compases);
    if (!entradas.length) return { error: 'Sin compases en la ventana.' };

    const pares = {};
    const claseDeAltura = (pitch) => ((pitch % 12) + 12) % 12;

    for (const entrada of entradas) {
      const pistas = Object.entries(entrada.pistas || {});
      for (let i = 0; i < pistas.length; i += 1) {
        for (let j = i + 1; j < pistas.length; j += 1) {
          const [pistaA, datosA] = pistas[i];
          const [pistaB, datosB] = pistas[j];
          const clave = pistaA + ' × ' + pistaB;
          const par = pares[clave] || (pares[clave] = {
            compases: 0, coincidencias: 0, choques: 0, paresSimultaneos: 0,
            pasosDeA: 0, pasosDeB: 0,
            onsetsA: 0, onsetsB: 0, contornosIguales: 0,
            clasesCompartidas: 0, clasesTotales: 0,
          });
          par.compases += 1;
          par.onsetsA += datosA.notas.length;
          par.onsetsB += datosB.notas.length;

          // COINCIDENCIAS POR PASO, NO POR PAR DE NOTAS (corregido 2026-08-28: la primera
          // versión daba sincronías del 300 %, que es la señal de que el divisor estaba
          // mal). Si una voz toca acordes, cada nota de la otra cruzaba con las TRES del
          // acorde y contaba tres veces. Lo que interesa es en cuántos PASOS coinciden las
          // dos voces; el roce, en cambio, sí se mide nota contra nota, porque un choque
          // con una sola nota del acorde ya se oye.
          const porPasoB = new Map();
          for (const nota of datosB.notas) {
            if (!porPasoB.has(nota.startStep)) porPasoB.set(nota.startStep, []);
            porPasoB.get(nota.startStep).push(nota.pitch);
          }
          const pasosDeA = new Set(datosA.notas.map((n) => n.startStep));
          for (const paso of pasosDeA) if (porPasoB.has(paso)) par.coincidencias += 1;
          par.pasosDeA += pasosDeA.size;
          par.pasosDeB += porPasoB.size;
          for (const nota of datosA.notas) {
            const simultaneas = porPasoB.get(nota.startStep);
            if (!simultaneas) continue;
            for (const otra of simultaneas) {
              par.paresSimultaneos += 1;
              const intervalo = Math.abs(nota.pitch - otra) % 12;
              if (intervalo === 1 || intervalo === 11 || intervalo === 6) par.choques += 1;
            }
          }

          const clasesA = new Set(datosA.notas.map((n) => claseDeAltura(n.pitch)));
          const clasesB = new Set(datosB.notas.map((n) => claseDeAltura(n.pitch)));
          const union = new Set([...clasesA, ...clasesB]);
          let comunes = 0;
          for (const clase of clasesA) if (clasesB.has(clase)) comunes += 1;
          par.clasesCompartidas += comunes;
          par.clasesTotales += union.size;

          if (contornoDelCompas(datosA.notas) === contornoDelCompas(datosB.notas)) par.contornosIguales += 1;
        }
      }
    }

    const informe = [];
    for (const [clave, par] of Object.entries(pares)) {
      // Sobre los PASOS de la voz que menos toca: "de las veces que esta voz ataca,
      // cuántas coinciden con la otra". Acotado a 100 por construcción.
      const pasosDeLaQueMenosToca = Math.min(par.pasosDeA, par.pasosDeB) || 1;
      const sincronia = Math.min(100, Math.round((par.coincidencias / pasosDeLaQueMenosToca) * 100));
      const acuerdoTonal = par.clasesTotales ? Math.round((par.clasesCompartidas / par.clasesTotales) * 100) : 0;
      const roce = par.paresSimultaneos ? Math.round((par.choques / par.paresSimultaneos) * 100) : 0;
      const avisos = [];
      // Los umbrales salen de lo que ya mide frases-y-forma: jazz coincide un 13 % (voces
      // independientes, y ahí es virtud) y orchestral un 67 % (bloque). Fuera de esa
      // horquilla es donde deja de sonar a conjunto.
      if (acuerdoTonal < 35) avisos.push('OTRO IDIOMA: apenas comparten notas — escalas o acordes distintos.');
      if (roce > 12) avisos.push('CHOCAN: demasiados ataques simultáneos a semitono o tritono.');
      if (sincronia < 10) avisos.push('SIN CONTACTO: casi nunca caen juntas; no hay conjunto.');
      if (sincronia > 70) avisos.push('SE PISAN: atacan casi siempre a la vez, se tapan.');
      informe.push({
        par: clave, compases: par.compases,
        acuerdoTonal: acuerdoTonal + '%', sincronia: sincronia + '%', roce: roce + '%',
        contornosIguales: par.contornosIguales,
        avisos: avisos.length ? avisos : ['—'],
      });
    }
    informe.sort((a, b) => parseInt(a.acuerdoTonal) - parseInt(b.acuerdoTonal));
    return informe;
  }

  if (window.SessionLedger) {
    Object.assign(window.SessionLedger, { comoCanta, comoCantanTodos, hayMotivo, vanAUna });
  }
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[SessionLedger] melodía cargado');
})();
