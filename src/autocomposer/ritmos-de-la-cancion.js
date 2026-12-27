/**
 * RITMOS DE LA CANCIÓN — el vocabulario rítmico propio de cada canción para el solista que improvisa. (2026-12-27)
 * ================================================================================================
 * Usuario: «cuando llevas un rato oyendo siempre al final las melodías las reconoces; es como que siempre son las mismas
 * canciones». Medido en la voz que canta (12 canciones de lofi): el 74 % de sus compases llevaba un ritmo que ya sonaba en
 * otra canción. La causa: el generador del lofi (jazz-melody.js) sacaba cada compás de una bolsa de NUEVE ritmos, la misma
 * para todas las canciones, y sin relación entre un compás y el siguiente. Las notas cambiaban; lo que se reconoce no.
 *
 * Aquí cada canción se queda con un puñado de ritmos SUYOS, sacados de la tabla de música real (tablas-reales-de-motivo.js),
 * y los usa como los usa quien compone: motivo, respuesta que empieza igual y acaba distinto, contraste y cierre que
 * descansa. La estrofa y el estribillo llevan cada uno los suyos; el estribillo, con más notas.
 * Determinista por (género, canción, sección): el enlace de una canción la reproduce igual.
 *
 * PILOTO en lofi, pendiente del oído del usuario.
 * Namespace: window.RitmosDeLaCancion = { duracionesDelCompas, vocabulario }.
 */
(function () {
  'use strict';

  const PASOS = 16;
  // Notas por compás que admite el solista en cada sección: [mínimo, máximo].
  const NOTAS_POR_SECCION = {
    lofi: { estrofa: [3, 5], estribillo: [4, 6] },
  };
  const DESCANSO_DEL_CIERRE = 6;   // el cierre acaba en una nota de negra y media o más: es donde la frase respira

  let ritmosLeidos = null;
  // Los ritmos reales que entran en el 1, como duraciones hasta la nota siguiente: el generador no escribe silencios.
  function ritmosReales() {
    if (ritmosLeidos) return ritmosLeidos;
    const tablas = window.PartituraDeCancion && window.PartituraDeCancion.tablasReales;
    if (!tablas || !Array.isArray(tablas.ritmos)) return [];
    ritmosLeidos = tablas.ritmos.map((entrada) => entrada.split(':')[0].split(' ').map((nota) => Number(nota.split('.')[0])))
      .filter((ataques) => ataques[0] === 0 && ataques.length >= 2)
      .map((ataques) => ataques.map((ataque, indice) => (ataques[indice + 1] ?? PASOS) - ataque));
    const vistos = new Set();
    ritmosLeidos = ritmosLeidos.filter((duraciones) => !vistos.has(duraciones.join()) && vistos.add(duraciones.join()));
    return ritmosLeidos;
  }

  const todasIguales = (duraciones) => duraciones.every((duracion) => duracion === duraciones[0]);

  let ultimoVocabulario = { clave: '', valor: null };
  /** { motivo, respuesta, contraste, cierre } de la canción para esa sección, o null si el género no pasa por aquí. */
  function vocabulario(genero, cancion, seccion) {
    const limites = (NOTAS_POR_SECCION[genero] || {})[seccion];
    const reales = limites && window.Semillas ? ritmosReales() : [];
    if (!reales.length) return null;
    const clave = `${genero}|${cancion}|${seccion}`;
    if (ultimoVocabulario.clave === clave) return ultimoVocabulario.valor;
    const azar = window.Semillas.azar('ritmos-de-la-cancion', genero, cancion, seccion);
    const elegir = (lista) => lista[Math.floor(azar() * lista.length) % lista.length];
    // Un compás de valores todos iguales no es un motivo: es lo que tienen en común todas las canciones.
    const caben = reales.filter((duraciones) => duraciones.length >= limites[0] && duraciones.length <= limites[1] && !todasIguales(duraciones));
    const motivo = elegir(caben);
    const parientes = caben.filter((duraciones) => duraciones !== motivo && duraciones[0] === motivo[0] && duraciones[1] === motivo[1]);
    const respuesta = parientes.length ? elegir(parientes) : motivo;
    const lejanos = caben.filter((duraciones) => duraciones[0] !== motivo[0]);
    const contraste = elegir(lejanos.length ? lejanos : caben);
    const descansan = reales.filter((duraciones) => duraciones.length >= 2 && duraciones.length <= 4 && duraciones[duraciones.length - 1] >= DESCANSO_DEL_CIERRE);
    const delMotivo = descansan.filter((duraciones) => duraciones[0] === motivo[0]);
    const cierre = elegir(delMotivo.length ? delMotivo : descansan);
    ultimoVocabulario = { clave, valor: { motivo, respuesta, contraste, cierre } };
    return ultimoVocabulario.valor;
  }

  /** Las duraciones (en pasos) de un compás del solista, o null. `sitio`: compás dentro de la frase; `cierra`: es el último. */
  function duracionesDelCompas({ genero, compas, sitio, cierra }) {
    const estado = window.state || {};
    const claveDelGenero = String(genero || '').toLowerCase();
    if (!NOTAS_POR_SECCION[claveDelGenero]) return null;
    const fase = typeof window.getAutoComposerPhaseAtBar === 'function' && Number.isFinite(Number(compas)) ? window.getAutoComposerPhaseAtBar(Number(compas)) : null;
    const seccion = /^(peak|drop|final)$/.test(String((fase && fase.key) || '')) ? 'estribillo' : 'estrofa';
    const suyos = vocabulario(claveDelGenero, Number(estado.autoComposerSongCounter) || 0, seccion);
    if (!suyos) return null;
    if (cierra) return suyos.cierre.slice();
    return [suyos.motivo, suyos.respuesta, suyos.contraste, suyos.motivo][sitio % 4].slice();
  }

  window.RitmosDeLaCancion = { duracionesDelCompas, vocabulario };
})();
