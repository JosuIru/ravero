/**
 * EL GANCHO SE QUEDA QUIETO Y LA ARMONÍA CAMBIA DEBAJO (2026-11-03, PLAN-DIEZ F3.7).
 * ============================================================================
 * Cuando el gancho volvía, o sonaba con los mismos acordes o se transponía con la raíz del compás: dos maneras de no
 * contar nada nuevo. Lo que hace un arreglista en el último estribillo es lo contrario: la MISMA melodía, que el oyente
 * ya canta, y debajo otros acordes que le cambian la luz. Aquí, en el ÚLTIMO estribillo (el último tramo culminante de
 * la canción), los compases donde la partitura canta su gancho (A y A' del período) cambian su acorde por un sustituto
 * del idioma del género; en jazz, que improvisa, los compases de la apoteosis del tema en el clímax (song-theme):
 *   · banda (pop)             — IV en vez de I, el relativo, ii o iii; en menor, VI y VII (el bVI-bVII);
 *   · jazz                    — el ii-V: el primer compás al ii, el segundo al V;
 *   · cine (cinematic)        — el relativo y el IV, la luz que se abre;
 *   · pedal (trance, edm)     — la tónica tenida debajo mientras el gancho canta: el pedal del drop (en trance, solo la
 *                               primera mitad del último pico; después vuelve la rueda).
 * Un sustituto solo vale si las notas largas y las de los tiempos fuertes del gancho son del acorde nuevo, y si la
 * regla del solista (FuerteEsAcorde.juzgarNotasDelTema) no movería ninguna: así la melodía sale intacta en vez de
 * acabar corregida nota a nota. Si ninguno vale, el compás conserva su acorde. Lo demás no cambia.
 *
 * Una sola fuente para toda la banda: lo consulta chordMomentOffsetAtBar (chord-moment.js), que ya es la autoridad de
 * acorde por compás de la banda, del composeBar vivo y de las ramas sin banda de refresh-managed-clip-midi. Géneros
 * que no lo usan: el club hipnótico, metal y punk (su gancho es el riff sobre su acorde), rock, soul y gospel (ver la
 * tabla) y todo lo que no esté en ella. Determinista por canción (window.Semillas). Diagnóstico: window.GanchoRearmonizado.estado().
 */
(function () {
  'use strict';

  // Qué idioma de re-armonización usa cada género. Fuera de la tabla, el gancho vuelve como siempre.
  // ROCK, SOUL Y GOSPEL SE QUEDAN FUERA (medido 11-03, lector gancho-rearmonizado, 3 canciones): su gancho no lo canta la
  // partitura sino otra voz (keys en soul y gospel, la guitarra en rock), así que el sustituto se juzgaba contra una
  // melodía que no suena y la que suena quedaba colgando: negras fuera del acorde en las vueltas re-armonizadas soul
  // 0 → 60 %, gospel → 63 %, rock 19 → 32 %. Entran cuando el juicio lea la voz que canta el gancho de verdad.
  const IDIOMA_DEL_GENERO = { pop: 'banda', jazz: 'jazz', cinematic: 'cine', trance: 'pedal', edm: 'pedal' };
  // Grados (0 = tónica … 6 = séptimo de la escala madre) en orden de preferencia; la canción rota el arranque.
  const SUSTITUTOS = {
    banda: [3, 5, 1, 2, 6],
    jazz: [1, 3, 5],
    cine: [5, 3, 2, 1],
    pedal: [0, 5, 3],
  };
  const NOTA_LARGA = 4;          // pasos: una negra o más es una nota que se oye contra el acorde
  const PASOS = () => window.STEPS || 16;

  const estado = { consultas: 0, rearmonizados: 0, sinSustituto: 0, sinTema: 0, rechazosPorLaMelodia: 0, rechazosDelJuez: 0, porGenero: {}, ultimaVentana: {}, historial: [] };
  let calculando = false;
  let cache = { clave: null, temaDeLaPartitura: null, offsets: null };

  function escalaMadre() {
    const clasesDe = (intervalos) => (Array.isArray(intervalos)
      ? [...new Set(intervalos.map((intervalo) => ((Number(intervalo) % 12) + 12) % 12))].sort((a, b) => a - b) : []);
    let clases = clasesDe(typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null);
    // En escalas cortas (pentatónicas) se mira la madre, como el acorde-momento: el acorde se construye sobre siete grados.
    // Se cuentan CLASES de altura, no intervalos: la pentatónica viene en dos octavas (11 intervalos, 5 clases) y con
    // cinco grados ninguna tríada tiene quinta justa.
    if (clases.length < 7 && typeof window.gradosParaJuzgarAfinacion === 'function') clases = clasesDe(window.gradosParaJuzgarAfinacion('ganchoRearmonizado'));
    return clases.length === 7 ? clases : null;
  }
  // La tríada sobre un grado de la escala madre; null si es disminuida (no es un sustituto que pueda sostener un gancho).
  function triadaDelGrado(escala, grado) {
    const notas = [0, 2, 4].map((salto) => escala[(grado + salto) % escala.length]);
    const tercera = (notas[1] - notas[0] + 12) % 12;
    const quinta = (notas[2] - notas[0] + 12) % 12;
    return quinta === 7 && (tercera === 3 || tercera === 4) ? notas : null;
  }

  // Las notas del gancho tal como las escribirá la apoteosis planificada: identidad (la altura de la captura, con la
  // modulación) y la octava que elija el registro, que no cambia la clase de altura. Por compás de la ventana.
  function notasDelGancho(tema, tonica) {
    const desplazamiento = (Number(window.state?.autoComposerKeyShift) || 0) - (Number(tema.keyShiftCaptura) || 0);
    let altura = (Number.isFinite(tema.primerPitch) ? tema.primerPitch : tonica) + desplazamiento;
    const porCompas = Array.from({ length: Math.max(1, tema.anchoBars) }, () => []);
    tema.startsRel.forEach((inicio, indice) => {
      if (indice > 0) altura += Number(tema.deltas[indice - 1]) || 0;
      const compas = Math.floor(inicio / PASOS());
      if (compas >= porCompas.length) return;
      porCompas[compas].push({ startStep: inicio - compas * PASOS(), pitch: altura, durationSteps: Math.max(1, Number(tema.dursSteps[indice]) || 1) });
    });
    return porCompas;
  }
  // ¿Aguanta el gancho este acorde? Sus notas largas y la del uno son del acorde, o resuelven por grado: la siguiente,
  // a uno o dos semitonos, sí lo es (la apoyatura que se deja oír y cae). Y la regla del solista no movería ninguna
  // (la que ya juzga cada tema antes de escribirse, F3.3).
  function aguanta(notas, triada, tonica, raizSiguiente) {
    const clases = new Set(triada.map((intervalo) => (tonica + intervalo) % 12));
    const esDelAcorde = (nota) => clases.has(((Math.round(nota.pitch) % 12) + 12) % 12);
    const enOrden = [...notas].sort((a, b) => a.startStep - b.startStep);
    const sostiene = enOrden.every((nota, indice) => {
      if (nota.durationSteps < NOTA_LARGA && nota.startStep !== 0) return true;
      if (esDelAcorde(nota)) return true;
      const siguiente = enOrden[indice + 1];
      return Boolean(siguiente) && Math.abs(Math.round(siguiente.pitch) - Math.round(nota.pitch)) <= 2 && esDelAcorde(siguiente);
    });
    if (!sostiene) { estado.rechazosPorLaMelodia += 1; return false; }
    const juez = window.FuerteEsAcorde && window.FuerteEsAcorde.juzgarNotasDelTema;
    if (typeof juez !== 'function') return true;
    try { const movidas = juez('lead', notas, [tonica + triada[0], raizSiguiente]).length; if (movidas) estado.rechazosDelJuez += 1; return movidas === 0; } catch (error) { window.RedDeFallos?.avisar(error, 'GanchoRearmonizado.aguanta'); return true; }
  }

  // El acorde que tendría el compás sin esto (solo se sabe en la banda): el sustituto tiene que ser OTRO.
  function acordeDeSiempre(genero, compas) {
    if (typeof window.getBandChordOffsetForBar !== 'function') return null;
    calculando = true;
    try { const offset = window.getBandChordOffsetForBar(genero, compas); return Number.isFinite(offset) ? ((offset % 12) + 12) % 12 : null; } catch (error) { window.RedDeFallos?.avisar(error, 'GanchoRearmonizado.acordeDeSiempre'); return null; } finally { calculando = false; }
  }

  // DÓNDE VUELVE EL GANCHO EN EL ÚLTIMO ESTRIBILLO. Dos fuentes, cada una con la melodía que va a sonar ya escrita:
  //   · la partitura (pop, trance, edm, cinematic): en el último tramo culminante, los compases A y A'
  //     del período (posiciones 0, 1, 4 y 5); sus grados se conocen desde el arranque de la canción. Se respetan los dos
  //     últimos compases del tramo: son el acorde-momento (el escalofrío de la submediante) y la llegada a la cadencia.
  //   · el jazz improvisa (PeriodoDelSolista no escribe su tema): ahí el gancho vuelve con la apoteosis planificada de
  //     song-theme en el compás del clímax, y se re-armonizan sus compases.
  const POSICIONES_DEL_GANCHO = new Set([0, 1, 4, 5]);
  const COMPASES_DEL_MOMENTO = 2;
  function compasesDelUltimoTramo() {
    const reloj = window.GestoDeFinal && typeof window.GestoDeFinal.relojDelCiclo === 'function' ? window.GestoDeFinal.relojDelCiclo() : null;
    const perfil = typeof window.getAutoComposerMacroPhaseProfile === 'function' ? window.getAutoComposerMacroPhaseProfile() : null;
    if (!reloj || !Array.isArray(perfil)) return [];
    // El ÚLTIMO tramo culminante, sea pico o final: en la banda el último estribillo es el `final` y el `peak` es el primero.
    let tramo = null;
    for (const segmento of perfil) if (/^(peak|final)$/i.test(String(segmento && segmento.key || ''))) tramo = segmento;
    if (!tramo) return [];
    const desde = reloj.inicioCicloBar + Math.ceil((Number(tramo.start) || 0) * reloj.totalBars);
    const hasta = reloj.inicioCicloBar + Math.floor((Number(tramo.end) || 0) * reloj.totalBars) - COMPASES_DEL_MOMENTO;
    const compases = [];
    for (let compas = desde; compas < hasta; compas += 1) compases.push(compas);
    return compases;
  }
  // EL PEDAL RETIENE Y LUEGO SUELTA (2026-12-22, el usuario dio el sí): en trance el último pico dura unos 50 compases y la
  // tónica tenida lo ocupaba casi entero, quieto justo donde más tiene que abrirse. Ahora retiene en la primera mitad y en
  // la segunda vuelve la rueda de cuatro acordes con el mismo gancho encima. El corte cae a principio de período.
  const PEDAL_SOLO_EN_LA_PRIMERA_MITAD = new Set(['trance']);
  function compasEnQueVuelveLaRueda() {
    const compases = compasesDelUltimoTramo();
    const segundaMitad = compases.slice(Math.floor(compases.length / 2));
    const posicionDe = window.PeriodoDelSolista && window.PeriodoDelSolista.posicionEnElPeriodo;
    const arranque = typeof posicionDe === 'function' ? segundaMitad.find((compas) => posicionDe(compas) === 0) : undefined;
    if (Number.isFinite(arranque)) return arranque;
    return segundaMitad.length ? segundaMitad[0] : Infinity;
  }
  // La cara con melodía escrita (cinematic batalla y asombro, 2026-12-25) no canta la partitura: se juzga la que suena. Antes
  // se elegía el acorde para un gancho mudo y la fanfarria del pico salía corregida nota a nota.
  function ventanaDeLaMelodiaEscrita() {
    const melodiaDelCompas = window.FraseRealYTema?.melodiaDelCompas;
    const compases = compasesDelUltimoTramo();
    if (!melodiaDelCompas || !compases.length || !melodiaDelCompas(compases[0], 0)) return null;
    const subidaDeTono = Number(window.state?.autoComposerKeyShift) || 0;
    return compases.filter((compas) => POSICIONES_DEL_GANCHO.has(compas % 8)).map((compas) => ({
      compas, notas: melodiaDelCompas(compas, subidaDeTono).notas.map((nota) => ({ startStep: nota.paso, pitch: nota.pitch, durationSteps: nota.dur })) }));
  }
  function ventanaDeLaPartitura() {
    const escrita = ventanaDeLaMelodiaEscrita();
    if (escrita) return escrita;
    const partitura = window.PartituraDeCancion;
    const periodo = window.PeriodoDelSolista;
    if (!partitura || typeof partitura.notasDelCompas !== 'function' || !periodo || typeof periodo.posicionEnElPeriodo !== 'function') return [];
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || !intervalos.length) return [];
    return compasesDelUltimoTramo().flatMap((compas) => {
      const posicion = periodo.posicionEnElPeriodo(compas);
      if (!POSICIONES_DEL_GANCHO.has(posicion)) return [];
      // Sin acorde: los grados tal como los escribió la partitura (la octava no importa para juzgar).
      const notas = partitura.notasDelCompas(posicion, 72, intervalos, null);
      return Array.isArray(notas) && notas.length ? [{ compas, notas: notas.map((nota) => ({ startStep: nota.paso, pitch: nota.pitch, durationSteps: nota.dur })) }] : [];
    });
  }
  function ventanaDelClimax(tonica) {
    const plan = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    const info = typeof window.songThemeInfo === 'function' ? window.songThemeInfo() : null;
    const tema = info && info.tema;
    if (!plan || !Number.isFinite(plan.climaxEnBar) || !tema || !Array.isArray(tema.startsRel) || !tema.startsRel.length) return [];
    return notasDelGancho(tema, tonica).map((notas, indice) => ({ compas: plan.climaxEnBar + indice, notas }));
  }

  // Los acordes de la ventana del gancho: { compás → offset desde la tónica }.
  function escribirVentana(genero, idioma) {
    const escala = escalaMadre();
    const tonica = window.KeyModulation && typeof window.KeyModulation.tonicaViva === 'function' ? window.KeyModulation.tonicaViva() : 0;
    if (!escala) return {};
    const ventana = idioma === 'jazz' && genero === 'jazz' ? ventanaDelClimax(tonica) : ventanaDeLaPartitura();
    estado.ultimaVentana = {};
    if (!ventana.length) { estado.sinTema += 1; return {}; }
    const cancion = Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    const lista = SUSTITUTOS[idioma];
    // El jazz no rota: su gesto es el ii-V en ese orden. Los demás empiezan la lista donde diga la canción.
    const arranque = idioma === 'jazz' || !window.Semillas ? 0 : window.Semillas.indiceEstable(`gancho-rearmonizado|${genero}|${cancion}`, lista.length);
    const offsets = {};
    const vuelveLaRueda = PEDAL_SOLO_EN_LA_PRIMERA_MITAD.has(genero) ? compasEnQueVuelveLaRueda() : Infinity;
    ventana.forEach(({ compas, notas }, indice) => {
      if (compas >= vuelveLaRueda) return;
      const deSiempre = acordeDeSiempre(genero, compas);
      const segundoDelPar = indice > 0 && ventana[indice - 1].compas === compas - 1;
      const preferidos = idioma === 'jazz' ? (segundoDelPar ? [4, 1, 5, 3] : [1, 4, 3, 5]) : [...lista.slice(arranque), ...lista.slice(0, arranque)];
      const intentos = [];
      for (const grado of preferidos) {
        const triada = triadaDelGrado(escala, grado);
        if (!triada) { intentos.push(`${grado}:disminuido`); continue; }
        if (triada[0] === deSiempre) { intentos.push(`${grado}:el de siempre`); continue; }
        // El pedal es la tónica aunque el gancho no la toque: el bajo aguanta y la melodía canta encima.
        if (!(idioma === 'pedal' && grado === 0) && !aguanta(notas, triada, tonica, tonica + triada[0])) { intentos.push(`${grado}:no aguanta`); continue; }
        offsets[compas] = triada[0];
        break;
      }
      if (!Number.isFinite(offsets[compas])) estado.sinSustituto += 1;
      estado.ultimaVentana[compas] = { deSiempre, elegido: Number.isFinite(offsets[compas]) ? offsets[compas] : null, intentos, notas: notas.map((nota) => `${nota.startStep}:${nota.pitch % 12}/${nota.durationSteps}`).join(' ') };
    });
    return offsets;
  }

  /** El acorde re-armonizado del compás (offset desde la tónica), o null si este compás no lo lleva. */
  function offsetEn(compasAbsoluto) {
    if (calculando) return null;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    const idioma = IDIOMA_DEL_GENERO[genero];
    if (!idioma) return null;
    estado.consultas += 1;
    // Se consulta decenas de miles de veces por canción: la clave compara referencias, no serializa nada.
    const plan = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    const info = typeof window.songThemeInfo === 'function' ? window.songThemeInfo() : null;
    const partitura = window.PartituraDeCancion && typeof window.PartituraDeCancion.actual === 'function' ? window.PartituraDeCancion.actual() : null;
    const reloj = window.GestoDeFinal && typeof window.GestoDeFinal.relojDelCiclo === 'function' ? window.GestoDeFinal.relojDelCiclo() : null;
    // La forma se fija al arrancar la canción y puede llegar después de la primera consulta: su firma entra en la clave.
    const perfil = typeof window.getAutoComposerMacroPhaseProfile === 'function' ? window.getAutoComposerMacroPhaseProfile() : null;
    const ultimoDelPerfil = Array.isArray(perfil) && perfil.length ? perfil[perfil.length - 1] : null;
    const clave = [genero, plan && plan.cancion, plan && plan.climaxEnBar, info && info.tema && info.tema.capturadoEnBar, info && info.tema && info.tema.primerPitch,
      window.state?.autoComposerKeyShift, reloj && reloj.totalBars, reloj && reloj.inicioCicloBar, Array.isArray(perfil) ? perfil.length : 0, ultimoDelPerfil && ultimoDelPerfil.start].join('|');
    const temaDeLaPartitura = partitura && partitura.tema;
    if (cache.clave !== clave || cache.temaDeLaPartitura !== temaDeLaPartitura) {
      cache = { clave, temaDeLaPartitura, offsets: escribirVentana(genero, idioma) };
      estado.historial.push({ clave, compases: Object.keys(cache.offsets).join(',') });
      if (estado.historial.length > 8) estado.historial.shift();
    }
    const offset = cache.offsets[Math.round(Number(compasAbsoluto))];
    if (!Number.isFinite(offset)) return null;
    estado.rearmonizados += 1;
    estado.porGenero[genero] = (estado.porGenero[genero] || 0) + 1;
    return offset;
  }

  // Para depurar en vivo: dónde busca el último estribillo y qué compases del período encuentra en él.
  function diagnostico() {
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    return {
      compases: compasesDelUltimoTramo(),
      posiciones: compasesDelUltimoTramo().map((compas) => (window.PeriodoDelSolista && window.PeriodoDelSolista.posicionEnElPeriodo ? window.PeriodoDelSolista.posicionEnElPeriodo(compas) : null)),
      hayTema: Boolean(window.PartituraDeCancion && window.PartituraDeCancion.actual && window.PartituraDeCancion.actual()?.tema),
      intervalos, escala: escalaMadre(), ventana: ventanaDeLaPartitura().map((entrada) => entrada.compas),
    };
  }

  window.GanchoRearmonizado = { offsetEn, diagnostico, estado: () => ({ ...estado, porGenero: { ...estado.porGenero }, ultimaVentana: { ...estado.ultimaVentana }, historial: estado.historial.slice(), ventana: cache.offsets ? { ...cache.offsets } : null }) };
})();
