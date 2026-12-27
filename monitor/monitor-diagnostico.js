/**
 * Monitor del motor — diagnóstico: el estado de cada pista y los hallazgos de la sesión.
 *
 * Cinco preguntas, las del usuario: ¿suena?, ¿queda tapada o por debajo?, ¿llega?, ¿sobra?,
 * ¿se la pisan? Las reglas son deliberadamente simples y dicen su porqué en el hallazgo: el
 * monitor señala dónde mirar; el veredicto sigue siendo del oído. Un acompañante bajo no es un
 * fallo (está para eso), por eso casi todo se juzga contra el PAPEL que le da el director.
 */
(function () {
  'use strict';

  const { nombreLegible, motivoLegible, BANDAS, PAPELES } = window.MonitorVocabulario;
  const VENTANA_DE_ACTIVIDAD_S = 2.5;
  // Lo que se considera «presente» en una banda: por debajo de esto la pista no compite ahí.
  const SUELO_DE_BANDA_DB = -60;
  const MARGEN_DE_TAPADO_DB = { protagonista: 9, responde: 10, acompana: 15, colchon: 18, descansa: 99 };
  // Un mismo hallazgo cuenta una vez más solo si reaparece tras este hueco: episodios, no pulsos.
  const HUECO_ENTRE_EPISODIOS_MS = 5000;
  // Caídas que son una decisión y no un fallo: el turno de densidad reparte el aire a propósito.
  const CAIDAS_DE_DISENO = new Set(['densidad-turno', 'grave-delegado-a-bass_synth', 'sin-clip-activo', 'nivel-de-seccion-cero']);

  const hallazgos = new Map();
  // Racha mínima (en pulsos de 250 ms) antes de acusar: lo que dura menos de ~1 s es un
  // instante, no un fallo de mezcla. La saturación no espera: un pico es un pico.
  const RACHA_MINIMA = 4;
  const UMBRAL_DE_PICO_DEL_CANAL_DB = 4;
  const rachas = new Map();
  let clavesVistasEnEstePulso = new Set();
  const oyentesDeHallazgos = [];

  function papelEfectivo(ficha) { return ficha.papel || 'acompana'; }
  // null = sin medida (la pista no tiene canal propio). OJO: en JS `null > -70` es true.
  function tieneMedida(ficha) { return Number.isFinite(ficha.nivelSuave); }
  function seOye(ficha) { return tieneMedida(ficha) && ficha.nivelSuave > -70; }

  function actividadReciente(eventos, desde) {
    const porPista = new Map();
    for (let indice = eventos.length - 1; indice >= 0; indice -= 1) {
      const evento = eventos[indice];
      if (evento.local < desde) break;
      if (!evento.pista) continue;
      const cuenta = porPista.get(evento.pista) || { suenan: 0, caidas: 0, motivos: new Map(), faders: [] };
      if (evento.tipo === 'nota' || evento.tipo === 'golpe') cuenta.suenan += 1;
      else if (evento.tipo === 'caida' && !CAIDAS_DE_DISENO.has(evento.motivo)) {
        cuenta.caidas += 1;
        cuenta.motivos.set(evento.motivo, (cuenta.motivos.get(evento.motivo) || 0) + 1);
      } else if (evento.tipo === 'fader') cuenta.faders.push(evento);
      porPista.set(evento.pista, cuenta);
    }
    return porPista;
  }

  function bandaPrincipal(bandas) {
    if (!Array.isArray(bandas)) return -1;
    let mejor = -1;
    for (let banda = 0; banda < bandas.length; banda += 1) {
      if (bandas[banda] > SUELO_DE_BANDA_DB && (mejor < 0 || bandas[banda] > bandas[mejor])) mejor = banda;
    }
    return mejor;
  }

  function apuntar(hallazgo, contexto) {
    // Por GÉNERO y CARA: el informe del 10-11 mezclaba seis canciones bajo una sola fila y los
    // compases salían al revés (c.1011–106). Cada canción cuenta lo suyo.
    const clave = `${hallazgo.tipo}|${hallazgo.pista}|${hallazgo.otra || ''}|${contexto.genero}|${contexto.cara}`;
    clavesVistasEnEstePulso.add(clave);
    const racha = (rachas.get(clave) || 0) + 1;
    rachas.set(clave, racha);
    const esInstantaneo = hallazgo.tipo === 'pisada' || /pico muy alto/.test(hallazgo.titulo);
    if (!esInstantaneo && racha < RACHA_MINIMA) return false;
    const ahoraMs = Date.now();
    let registro = hallazgos.get(clave);
    if (!registro) {
      registro = Object.assign({ clave, veces: 0, primerCompas: contexto.compas, primeraVezMs: ahoraMs, ultimoMs: 0, secciones: new Set() }, hallazgo);
      hallazgos.set(clave, registro);
    }
    if (ahoraMs - registro.ultimoMs > HUECO_ENTRE_EPISODIOS_MS) registro.veces += 1;
    Object.assign(registro, hallazgo, { ultimoMs: ahoraMs, ultimoCompas: contexto.compas, genero: contexto.genero, cara: contexto.cara });
    if (contexto.seccion) registro.secciones.add(contexto.seccion);
    return true;
  }

  // ¿Llega? Lo escrito o pedido que no sale.
  function juzgarLlegada(ficha, actividad, contexto) {
    if (actividad.caidas >= 3 && actividad.suenan === 0) {
      const [motivo] = [...actividad.motivos.entries()].sort((a, b) => b[1] - a[1])[0];
      // Fader a cero porque el director la manda descansar: no es que no llegue, es que se
      // escribe para nadie. Eso es lo que SOBRA (trabajo del compositor que nadie oirá).
      const callaAPropósito = /cero/.test(motivo) && (papelEfectivo(ficha) === 'descansa' || ficha.silencioIntencional || (Number.isFinite(ficha.fader) && ficha.fader < 0.02));
      if (callaAPropósito) {
        if (!apuntar({ tipo: 'sobra', pista: ficha.nombre, titulo: `${nombreLegible(ficha.nombre)}: se escribe para nadie`, detalle: `Le llegan ${actividad.caidas} notas con el fader a cero (${ficha.silencioIntencional || 'el director la manda descansar'}). Escribirlas es trabajo tirado.` }, contexto)) return null;
        return { estado: 'calla', motivo: 'descansa (con notas escritas)' };
      }
      if (!apuntar({ tipo: 'nollega', pista: ficha.nombre, titulo: `${nombreLegible(ficha.nombre)} no llega`, detalle: `Pide ${actividad.caidas} notas y no suena ninguna: ${motivoLegible(motivo)}.` }, contexto)) return null;
      return { estado: 'nollega', motivo: motivoLegible(motivo) };
    }
    const escritura = ficha.ultimaEscritura;
    const cubreAhora = escritura && escritura.notas > 0 && contexto.compas >= escritura.compas && contexto.compas < escritura.compas + escritura.compases;
    if (cubreAhora && actividad.suenan === 0 && tieneMedida(ficha) && ficha.nivelSuave < -75 && !ficha.silencioIntencional && papelEfectivo(ficha) !== 'descansa' && contexto.sonando) {
      if (!apuntar({ tipo: 'nollega', pista: ficha.nombre, titulo: `${nombreLegible(ficha.nombre)}: escrita y muda`, detalle: `${escritura.quien} le escribió ${escritura.notas} notas para este compás y no se oye nada.` }, contexto)) return null;
      return { estado: 'nollega', motivo: 'escrita y muda' };
    }
    return null;
  }

  // ¿Sobra? Satura, o un acompañante pasa por encima de quien lleva la voz, o suena quien descansa.
  function juzgarExceso(ficha, contexto, protagonistaMasFuerte, acompananteMasFuerte) {
    if (!tieneMedida(ficha)) return null;
    // Un canal por encima de 0 dBFS NO recorta: la mezcla va en coma flotante y el que corta es el
    // limitador del máster. El informe del 10-11 acusó 79 veces «satura» por picos de +0,7 dB: ruido.
    // Solo se avisa si el pico es tan alto que el limitador tendrá que aplastarlo.
    if (Number.isFinite(ficha.pico) && ficha.pico > UMBRAL_DE_PICO_DEL_CANAL_DB) {
      if (!apuntar({ tipo: 'sobra', pista: ficha.nombre, titulo: `${nombreLegible(ficha.nombre)}: pico muy alto`, detalle: `Pico de +${ficha.pico.toFixed(1)} dBFS en su canal: el limitador del máster tendrá que aplastarlo.` }, contexto)) return null;
      return { estado: 'sobra', motivo: 'pico muy alto' };
    }
    const papel = papelEfectivo(ficha);
    // Solo se acusa al acompañante MÁS fuerte: con un solista enterrado, los demás que lo
    // superan son consecuencia, y acusarlos a todos esconde al culpable.
    if (ficha === acompananteMasFuerte && protagonistaMasFuerte && ficha.nivelSuave > protagonistaMasFuerte.nivelSuave + 3) {
      if (!apuntar({ tipo: 'sobra', pista: ficha.nombre, otra: protagonistaMasFuerte.nombre, titulo: `${nombreLegible(ficha.nombre)} por encima de ${nombreLegible(protagonistaMasFuerte.nombre)}`, detalle: `${PAPELES[papel]} y suena ${(ficha.nivelSuave - protagonistaMasFuerte.nivelSuave).toFixed(0)} dB más fuerte que quien lleva la voz.` }, contexto)) return null;
      return { estado: 'sobra', motivo: 'tapa al protagonista' };
    }
    if (papel === 'descansa' && ficha.nivelSuave > -35) {
      if (!apuntar({ tipo: 'sobra', pista: ficha.nombre, titulo: `${nombreLegible(ficha.nombre)} no descansa`, detalle: `El director le dice que descanse en esta escena y suena a ${ficha.nivelSuave.toFixed(0)} dB.` }, contexto)) return null;
      return { estado: 'sobra', motivo: 'debía descansar' };
    }
    return null;
  }

  // ¿Tapada? Otra pista domina su banda principal por más del margen que su papel tolera.
  function juzgarTapado(ficha, fichasQueSuenan, contexto) {
    if (!tieneMedida(ficha)) return null;
    // La percusión no se juzga por tapado salvo el bombo: el informe del 10-11 dio «caja tapada por
    // bajo en graves» 39 veces, y lo que se oye de una caja es su chasquido en medios y presencia,
    // no el cuerpo que mide la media. El bombo contra el bajo sí es un choque clásico de graves.
    if (ficha.familia.clave === 'ritmo' && ficha.nombre !== 'kick') return null;
    const banda = bandaPrincipal(ficha.bandasSuaves);
    if (banda < 0) return null;
    const margen = MARGEN_DE_TAPADO_DB[papelEfectivo(ficha)] ?? 15;
    let tapadora = null;
    for (const otra of fichasQueSuenan) {
      if (otra === ficha || !Array.isArray(otra.bandasSuaves)) continue;
      // EL SUB Y LOS GRAVES SON DEL BOMBO Y DEL BAJO (informe del usuario 11-10, techno warehouse: 11 de 16
      // hallazgos eran «colchón/acordes/instrumento tapada por bombo en graves»). Que el bombo y el bajo
      // vayan 20-40 dB por encima de un colchón en sus bandas no tapa nada: es la mezcla de club que se
      // busca. Solo cuenta si quien queda debajo lleva la voz (protagonista).
      const bandaDelGrave = banda <= 1 && (otra.nombre === 'kick' || otra.familia?.clave === 'grave');
      if (bandaDelGrave && papelEfectivo(ficha) !== 'protagonista') continue;
      const exceso = otra.bandasSuaves[banda] - ficha.bandasSuaves[banda];
      if (exceso > margen && (!tapadora || exceso > tapadora.exceso)) tapadora = { ficha: otra, exceso };
    }
    if (!tapadora) return null;
    if (!apuntar({ tipo: 'tapada', pista: ficha.nombre, otra: tapadora.ficha.nombre, banda, titulo: `${nombreLegible(ficha.nombre)} tapada por ${nombreLegible(tapadora.ficha.nombre)}`, detalle: `En ${BANDAS[banda]}, ${nombreLegible(tapadora.ficha.nombre)} va ${tapadora.exceso.toFixed(0)} dB por encima (${PAPELES[papelEfectivo(ficha)] || 'acompaña'}: tolera ${margen}).` }, contexto)) return null;
    return { estado: 'tapada', motivo: `por ${nombreLegible(tapadora.ficha.nombre)} en ${BANDAS[banda]}`, tapadora: tapadora.ficha.nombre, banda };
  }

  // ¿Pisada? Dos escritores para una pista, o dos gobernadores tirando del fader en sentidos opuestos.
  // «PeriodoDelSolista(HouseStab)» sobre «HouseStab» NO son dos dueños: es la cadena de acabado
  // retocando lo que escribió el mismo compositor (le envuelve el nombre). El informe del 10-11
  // (15:58) los contaba como pisotones.
  function nucleoDelAutor(autor) {
    let nombre = String(autor || '');
    for (let vuelta = 0; vuelta < 4; vuelta += 1) {
      const envuelto = nombre.match(/^[\w:+-]+\((.+)\)$/);
      if (!envuelto) break;
      nombre = envuelto[1];
    }
    return nombre;
  }
  function esPisotonDeVerdad(escritura) {
    if (!escritura || !escritura.pisados || !escritura.pisados.length) return false;
    const pisado = escritura.pisados[escritura.pisados.length - 1];
    // El plan de capas que calla una pista en una sección (SectionLayerPlan vacía el clip) no es un
    // segundo dueño: es la forma de la canción. Lo mismo el bajo exclusivo, que por diseño sustituye
    // a la línea genérica (informe 11-10: «colchón: dos dueños», «bajo: dos dueños»).
    if (/^(SectionLayerPlan|BassSynthExclusivo)$/.test(nucleoDelAutor(escritura.quien))) return false;
    return nucleoDelAutor(pisado) !== nucleoDelAutor(escritura.quien);
  }

  function juzgarPisotones(ficha, actividad, contexto) {
    const escritura = ficha.ultimaEscritura;
    if (esPisotonDeVerdad(escritura) && contexto.local - escritura.local < 6) {
      const pisado = escritura.pisados[escritura.pisados.length - 1];
      if (!apuntar({ tipo: 'pisada', pista: ficha.nombre, otra: pisado, titulo: `${nombreLegible(ficha.nombre)}: dos dueños`, detalle: `${escritura.quien} reescribió lo que había escrito ${pisado}.` }, contexto)) return null;
      return { estado: 'pisada', motivo: `${escritura.quien} pisa a ${pisado}` };
    }
    const suben = new Set(); const bajan = new Set();
    for (const evento of actividad.faders) {
      if (evento.usuario) continue;
      (evento.despues > evento.antes ? suben : bajan).add(evento.quien);
    }
    const tiranDistinto = [...suben].some((quien) => [...bajan].some((otro) => otro !== quien));
    if (tiranDistinto) {
      const quienSube = [...suben][0]; const quienBaja = [...bajan].find((otro) => otro !== quienSube);
      if (!apuntar({ tipo: 'pisada', pista: ficha.nombre, otra: `${quienSube}↔${quienBaja}`, titulo: `${nombreLegible(ficha.nombre)}: tira y afloja`, detalle: `${quienSube} la sube y ${quienBaja} la baja en los mismos segundos.` }, contexto)) return null;
      return { estado: 'pisada', motivo: `${quienSube} sube, ${quienBaja} baja` };
    }
    return null;
  }

  function evaluar() {
    const { datos, ahora } = window.MonitorDatos;
    const cancion = datos.cancion || {};
    const local = ahora();
    const contexto = { compas: cancion.compas || 0, genero: cancion.genero || '', cara: cancion.cara || '', seccion: cancion.seccion || '', sonando: cancion.sonando !== false, local };
    const actividadPorPista = actividadReciente(datos.eventos, local - VENTANA_DE_ACTIVIDAD_S);
    const fichas = [...datos.pistas.values()];
    const queSuenan = fichas.filter(seOye);
    const protagonistas = queSuenan.filter((ficha) => ficha.papel === 'protagonista');
    const protagonistaMasFuerte = protagonistas.sort((a, b) => b.nivelSuave - a.nivelSuave)[0] || null;
    const acompananteMasFuerte = queSuenan
      .filter((ficha) => (ficha.papel === 'colchon' || ficha.papel === 'acompana') && ficha.familia.clave !== 'ritmo' && ficha.familia.clave !== 'grave')
      .sort((a, b) => b.nivelSuave - a.nivelSuave)[0] || null;
    for (const ficha of fichas) {
      const actividad = actividadPorPista.get(ficha.nombre) || { suenan: 0, caidas: 0, motivos: new Map(), faders: [] };
      const suena = seOye(ficha) || actividad.suenan > 0;
      const veredicto = juzgarLlegada(ficha, actividad, contexto)
        || (suena && juzgarExceso(ficha, contexto, protagonistaMasFuerte, acompananteMasFuerte))
        || juzgarPisotones(ficha, actividad, contexto)
        || (suena && juzgarTapado(ficha, queSuenan, contexto))
        || { estado: suena ? 'suena' : 'calla', motivo: suena ? '' : (ficha.silencioIntencional || (ficha.papel === 'descansa' ? 'descansa' : '')) };
      ficha.estado = veredicto.estado;
      ficha.motivo = veredicto.motivo || '';
      ficha.tapadora = veredicto.tapadora || null;
      ficha.bandaTapada = Number.isInteger(veredicto.banda) ? veredicto.banda : -1;
    }
    for (const clave of [...rachas.keys()]) if (!clavesVistasEnEstePulso.has(clave)) rachas.delete(clave);
    clavesVistasEnEstePulso = new Set();
    for (const oyente of oyentesDeHallazgos) oyente(hallazgos);
  }

  function lista() {
    return [...hallazgos.values()].sort((a, b) => b.ultimoMs - a.ultimoMs);
  }

  function informe() {
    const { datos } = window.MonitorDatos;
    const pistas = [...datos.pistas.values()].map((ficha) => ({
      pista: ficha.nombre, familia: ficha.familia.clave, papel: ficha.papel, estado: ficha.estado, motivo: ficha.motivo,
      autores: Object.fromEntries(ficha.autoresVistos), notas: ficha.notasTotales, caidas: Object.fromEntries(ficha.caidasPorMotivo),
      nivel: ficha.nivel, fader: ficha.fader,
    }));
    return {
      fecha: new Date().toISOString(),
      origen: datos.origen,
      cancion: datos.cancion,
      hallazgos: lista().map((registro) => Object.assign({}, registro, { secciones: [...registro.secciones] })),
      pistas,
      ultimosEventos: datos.eventos.slice(-400).map((evento) => Object.assign({}, evento)),
    };
  }

  function vaciar() { hallazgos.clear(); }

  window.MonitorDiagnostico = {
    evaluar, lista, informe, vaciar, esPisotonDeVerdad,
    alCambiar: (oyente) => oyentesDeHallazgos.push(oyente),
  };
})();
