/**
 * LA ÚLTIMA VUELTA DEL ACOMPAÑAMIENTO TRAE ALGO (2026-12-18)
 * ============================================================================
 * Juez de caras: COLA-RECICLADA del stab en gabber rave, rotterdam y uptempo (encargo de coordinación). En el club vuelve
 * el drop (seccion-que-vuelve.js), y en gabber el último pico devolvía el stab del primero hasta el outro: medido en rave,
 * 32 compases con 3 figuras ya oídas y ninguna nueva. En un pico único y largo (rave 2: 68 compases) el propio escritor
 * (AcompAcoplado) repetía 2 figuras. El acompañamiento llegaba al final más pobre que el solista, que sí tiene su última
 * vuelta (VozQueCanta, el gancho que se completa en el último pico).
 *
 * Aquí, en la SEGUNDA MITAD DEL ÚLTIMO PICO, la figura da una vuelta de tuerca sacada de ella misma —no material ajeno—,
 * elegida por canción: se DESPLAZA una semicorchea (del contratiempo al «e»), REBOTA de octava (los golpes alternos de
 * cada compás arriba), o se toca en HEMIOLIA (el acorde del primer golpe de cada compás cada tres semicorcheas, contra el
 * bombo a negras). Cada vuelta es UNA figura que se repite, así que en el ÚLTIMO CUARTO entra la siguiente de la lista: en
 * un pico largo no queda más de un cuarto sin estrenar (medido: con una sola, rave 2 seguía 32 compases igual).
 *
 * Por género, solo gabber, industrial y órbita; las demás, la cara que lo pide en su receta (abajo): en house y techno el acompañamiento estrena hasta el final (medido); minimal y deep-dub piden estatismo.
 * No es un dueño más de la repetición: la llama SeccionQueVuelve, que es quien devuelve el drop, sobre lo que devuelve y
 * sobre la primera escritura del pico (guardada en su memoria sin la vuelta).
 *
 *   window.SeccionQueVuelve.ultimaVuelta.aplicar(notas, clip, pista) → 'desplazada' | 'rebote' | 'hemiolia' | 'abierta' | 'espejo' | 'picada' | null
 *   window.SeccionQueVuelve.ultimaVuelta.aplicarAlBajo(notas, compasInicial) → notas (el bajo de la última vuelta)
 *   window.SeccionQueVuelve.ultimaVuelta.tramo(compas) → 0 | 1 | 2 (fuera o primera mitad, tercer cuarto, último cuarto)
 *   window.SeccionQueVuelve.ultimaVuelta.stats() → { aplicadas, ultima }
 */
(function () {
  'use strict';

  // INDUSTRIAL (2026-12-21, juez: COLA-RECICLADA del stab en rhythmic-noise y warehouse-dark, 24-26 compases, al darles el
  // acorde único de su carta): mismos golpes de principio a fin sobre una raíz quieta. Sus vueltas son las de gabber.
  const GENEROS_CON_ULTIMA_VUELTA = /^(gabber|industrial)$/;
  // ÓRBITA (2026-12-18, juez a mano de sus diez caras: COLA-RECICLADA de chords en 9 de 10, el último material nuevo en el
  // compás 31 y 28-36 compases más del mismo). Sus acordes los escribe IngravidezSustain, TENIDOS, un golpe por compás: el
  // rebote no cambia nada (no hay golpes alternos) y la hemiolia los volvería stabs. Su vuelta es de voz: la nota grave de
  // cada acorde sube una octava (el acorde se ABRE) o el acorde entra una semicorchea tarde. Ninguna carta de órbita pide
  // acordes quietos (profunda: «el acorde es ritmo»).
  const VUELTAS_POR_GENERO = { gabber: ['desplazada', 'rebote', 'hemiolia'], industrial: ['rebote', 'desplazada', 'hemiolia'], orbita: ['abierta', 'desplazada'] };
  const esOrbita = () => typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode() === true;
  // POR CARA (2026-12-22, juez: COLA-RECICLADA del arp de edm rave, 24 compases, y del stab de minimal túnel, 36). En el
  // club no vale el género entero: en house y techno el acompañamiento estrena hasta el final y deep-dub pide estatismo.
  // La cara que recicla su cola lo pide con `ultimaVuelta: ['desplazada', …]` en su receta, y solo con las vueltas que
  // nombra: un arp no se vuelve stabs en hemiolia si su cara no la ha pedido.
  const VUELTAS_CONOCIDAS = new Set(['desplazada', 'rebote', 'hemiolia', 'abierta', 'espejo', 'picada']);
  // Dos pistas con vueltas distintas (2026-12-25): `ultimaVuelta: { keys: ['rebote'], lead: ['espejo'] }`; solo esas pistas.
  const vueltasPorPista = (receta) => (receta && receta.ultimaVuelta && !Array.isArray(receta.ultimaVuelta) ? receta.ultimaVuelta : null);
  function vueltasDeLaCara(pista) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || null;
    const declaradas = vueltasPorPista(receta) ? vueltasPorPista(receta)[String(pista || '')] : receta && receta.ultimaVuelta;
    const pedidas = Array.isArray(declaradas) ? declaradas.filter((vuelta) => VUELTAS_CONOCIDAS.has(vuelta)) : [];
    return pedidas.length ? pedidas : null;
  }
  const PISTAS_DEL_ACOMPANAMIENTO = /^(synth_stab|chords|keys|arp)$/;
  // LA SEGUNDA VOZ TAMBIÉN RECICLA (2026-12-22, juez: `instrument` de edm melódico, 26 compases). No es acompañamiento y
  // no entra por defecto: la cara nombra sus pistas con `pistasDeLaUltimaVuelta`, y entonces solo se tocan esas.
  function leTocaVuelta(pista) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || null;
    if (vueltasPorPista(receta)) return String(pista || '') in receta.ultimaVuelta;
    const nombradas = receta && Array.isArray(receta.ultimaVuelta) && Array.isArray(receta.pistasDeLaUltimaVuelta) ? receta.pistasDeLaUltimaVuelta : null;
    return nombradas ? nombradas.includes(String(pista || '')) : PISTAS_DEL_ACOMPANAMIENTO.test(String(pista || ''));
  }
  const TECHO_DEL_REBOTE = 84;   // el rebote no sube el stab por encima de Do6
  const COMPASES_DEL_PICO_CON_VUELTA = 16;   // un pico más corto no llega a reciclar: su segunda mitad ya es el final
  const PASOS_DE_LA_HEMIOLIA = [2, 5, 8, 11, 14];
  const contadores = { aplicadas: 0, ultima: null };

  const pasosPorCompas = () => Number(window.STEPS) || 16;

  /** En qué parte del último pico cae el clip: 0 = fuera o primera mitad, 1 = tercer cuarto, 2 = último cuarto. */
  // `conPicoCorto` (2026-12-25, raíz-tribal, canción 4: el último estribillo dura doce compases, cierra en un break y el riff
  // llevaba 55 compases sin estrenar): el riff de banda pide la vuelta también ahí, en la última frase de cuatro.
  function tramoDelUltimoPico(compasDeReproduccion, conPicoCorto = false) {
    const plan = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    // `final` es el clímax de cierre en órbita (sus dos picos se llaman final); en gabber no aparece.
    const picos = (plan && Array.isArray(plan.segmentos) ? plan.segmentos : []).filter((segmento) => /^(peak|drop|final)$/.test(String(segmento.key || '')));
    if (!picos.length) return 0;
    const ultimo = { ...picos[picos.length - 1] };
    // EL FINAL CORTO PEGADO AL PICO ES EL MISMO PICO (2026-12-26, juez: tabla-step, pico de 36 compases + `final` de 8). El
    // último segmento, solo, no llegaba a la talla y la vuelta no sonaba nunca, justo donde más se había repetido la línea.
    // El oyente no oye dos bloques: se cuentan juntos.
    for (let indice = picos.length - 2; indice >= 0 && ultimo.hasta - ultimo.desde + 1 < 12 && picos[indice].hasta + 1 === ultimo.desde; indice -= 1) ultimo.desde = picos[indice].desde;
    const largo = ultimo.hasta - ultimo.desde + 1;
    if (largo < COMPASES_DEL_PICO_CON_VUELTA && !(conPicoCorto && largo >= 12)) return 0;
    const compasDelArreglo = Math.round(Number(compasDeReproduccion) || 0);
    const compas = typeof window.normalizarCompasAlRelojMusical === 'function' ? window.normalizarCompasAlRelojMusical(compasDelArreglo) : compasDelArreglo;
    if (largo < COMPASES_DEL_PICO_CON_VUELTA) return compas <= ultimo.hasta && compas > ultimo.hasta - 4 ? 1 : 0;
    if (compas > ultimo.hasta || compas < ultimo.desde + Math.floor(largo / 2)) return 0;
    return compas >= ultimo.desde + Math.floor((largo * 3) / 4) ? 2 : 1;
  }

  function desplazar(notas, pasos) {
    for (const nota of notas) {
      const local = Number(nota.startStep) % pasos;
      if (local + 1 < pasos) {
        nota.startStep = Number(nota.startStep) + 1;
        nota.duration = Math.max(1, Math.min(Number(nota.duration) || 1, pasos - local - 1));
      }
    }
  }

  // Los golpes alternos de cada compás suben una octava. La figura entera arriba no cambiaba ni el ritmo ni el contorno:
  // el oído la reconoce igual y las varas no la veían (medido el 12-18). El rebote sí.
  function rebotar(notas, pasos) {
    const golpesPorCompas = new Map();
    for (const nota of notas) {
      const compas = Math.floor(Number(nota.startStep) / pasos);
      if (!golpesPorCompas.has(compas)) golpesPorCompas.set(compas, new Set());
      golpesPorCompas.get(compas).add(Number(nota.startStep));
    }
    for (const nota of notas) {
      const golpes = [...golpesPorCompas.get(Math.floor(Number(nota.startStep) / pasos))].sort((a, b) => a - b);
      if (golpes.indexOf(Number(nota.startStep)) % 2 === 1) nota.pitch = Number(nota.pitch) + 12;
    }
  }

  // El acorde del primer golpe de cada compás, en 2·5·8·11·14: grupos de tres que cruzan el bombo a negras.
  function enHemiolia(notas, pasos) {
    const primerGolpe = new Map();
    for (const nota of notas) {
      const compas = Math.floor(Number(nota.startStep) / pasos);
      const visto = primerGolpe.get(compas);
      if (!visto || Number(nota.startStep) < visto.paso) primerGolpe.set(compas, { paso: Number(nota.startStep), notas: [nota] });
      else if (Number(nota.startStep) === visto.paso) visto.notas.push(nota);
    }
    const nuevas = [];
    for (const [compas, { notas: acorde }] of primerGolpe) {
      for (const paso of PASOS_DE_LA_HEMIOLIA) for (const nota of acorde) nuevas.push({ ...nota, startStep: compas * pasos + paso, duration: 2 });
    }
    notas.splice(0, notas.length, ...nuevas);
  }

  // La nota grave de cada acorde (de cada golpe) sube una octava: el mismo acorde, abierto.
  function abrir(notas) {
    const golpes = new Map();
    for (const nota of notas) {
      const paso = Number(nota.startStep);
      if (!golpes.has(paso) || Number(nota.pitch) < Number(golpes.get(paso).pitch)) golpes.set(paso, nota);
    }
    for (const grave of golpes.values()) grave.pitch = Number(grave.pitch) + 12;
  }

  // LA RESPUESTA EN ESPEJO (2026-12-25, juez: COLA-RECICLADA del arpegio de chillout —triphop, balearic, nocturno—, 28
  // compases con el arpegio del primer pico). El segundo compás de cada pareja dice sus alturas al revés sobre los mismos
  // golpes: el arpegio que subía baja. Las notas son las del compás, así que ni el acorde ni el registro se mueven.
  // El acompañamiento de un clip de dos compases vuelve sin el último, que está recién compuesto: ahí el espejo es el primero.
  function enEspejo(notas, pasos) {
    const porCompas = new Map();
    const compasDe = (nota) => Math.floor(Number(nota.startStep) / pasos);
    const soloElPrimero = notas.every((nota) => compasDe(nota) === 0);
    for (const nota of notas) {
      const compas = compasDe(nota);
      if (compas % 2 === 0 && !soloElPrimero) continue;
      if (!porCompas.has(compas)) porCompas.set(compas, []);
      porCompas.get(compas).push(nota);
    }
    for (const delCompas of porCompas.values()) {
      delCompas.sort((a, b) => Number(a.startStep) - Number(b.startStep) || Number(a.pitch) - Number(b.pitch));
      const alReves = delCompas.map((nota) => nota.pitch).reverse();
      delCompas.forEach((nota, indice) => { nota.pitch = alReves[indice]; });
    }
  }

  // EL CORO SE PICA (2026-12-25, juez: COLA-RECICLADA de la solista en buzzsaw y post-punk al quedarse el estribillo con un
  // solo tema). Las notas largas se tocan a corcheas con la púa, acentuando la negra: la misma frase, con más prisa. Donde
  // la frase aterriza (cada cuarto compás) la nota se queda tenida: es la respiración del coro.
  function picar(notas, pasos, compasInicial) {
    const picadas = notas.flatMap((nota) => {
      const compas = Math.round(Number(compasInicial) || 0) + Math.floor(Number(nota.startStep) / pasos);
      const largo = Math.round(Number(nota.durationSteps) || 0);
      if (largo < 8 || compas % 4 === 3) return [nota];
      return Array.from({ length: Math.floor(largo / 2) }, (_, pulso) => ({ ...nota, startStep: Number(nota.startStep) + pulso * 2, durationSteps: 2,
        velocity: Math.round((Number(nota.velocity) || 90) * (pulso % 2 === 0 ? 1 : 0.85)) }));
    });
    notas.splice(0, notas.length, ...picadas);
  }

  function aplicar(notas, clip, pista) {
    const generoVivo = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const genero = esOrbita() ? 'orbita' : generoVivo;
    if (!leTocaVuelta(pista) || !Array.isArray(notas) || !notas.length || !clip) return null;
    const delGenero = (GENEROS_CON_ULTIMA_VUELTA.test(genero) || genero === 'orbita') ? VUELTAS_POR_GENERO[genero] : null;
    const vueltas = delGenero || vueltasDeLaCara(pista);
    if (!vueltas) return null;
    const tramo = tramoDelUltimoPico(clip.startBar);
    if (!tramo) return null;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    let tipo = vueltas[(cancion * 7 + 3 + (tramo - 1)) % vueltas.length];
    const pasos = pasosPorCompas();
    // Sin sitio para el rebote: la hemiolia, salvo que la cara no la haya pedido (entonces, la desplazada).
    if (tipo === 'rebote' && Math.max(...notas.map((nota) => Number(nota.pitch) || 0)) + 12 > TECHO_DEL_REBOTE) tipo = vueltas.includes('hemiolia') ? 'hemiolia' : 'desplazada';
    if (tipo === 'abierta' && Math.max(...notas.map((nota) => Number(nota.pitch) || 0)) + 12 > TECHO_DEL_REBOTE) tipo = 'desplazada';
    if (tipo === 'desplazada') desplazar(notas, pasos);
    else if (tipo === 'rebote') rebotar(notas, pasos);
    else if (tipo === 'abierta') abrir(notas);
    else if (tipo === 'espejo') enEspejo(notas, pasos);
    else if (tipo === 'picada') picar(notas, pasos, clip.startBar);
    else enHemiolia(notas, pasos);
    contadores.aplicadas += 1;
    contadores.ultima = tipo;
    return tipo;
  }

  // Y EL BAJO (2026-12-25, juez: COLA-RECICLADA del bajo en cinco caras de órbita, 24-35 compases: el pico de vuelta y el
  // final tocaban la misma línea de dieciséis compases del primer pico). El bajo no pasa por SeccionQueVuelve; lo escribe
  // su generador con el compás de la sección, así que cada pico le sale igual. Aquí, en la segunda mitad del último, los
  // gestos de la canción (variacion-de-la-figura.js) sobre las notas débiles: los apoyos y las alturas del acorde no se
  // tocan. Una cara fuera de órbita lo pide con `ultimaVueltaDelBajo: ['color', …]`, los gestos que admite su figura.
  const GESTOS_DEL_BAJO_DE_ORBITA = ['mover', 'fantasma', 'color'];
  function aplicarAlBajo(notas, compasInicial) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const gestos = Array.isArray(receta.ultimaVueltaDelBajo) ? receta.ultimaVueltaDelBajo : (esOrbita() ? GESTOS_DEL_BAJO_DE_ORBITA : []);
    const tocarConGestos = window.RiffDeBajoDeCancion?.tocarConGestos;
    if (!gestos.length || typeof tocarConGestos !== 'function' || !Array.isArray(notas) || !notas.length) return notas;
    const pasos = pasosPorCompas();
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const tramoDeLaNota = (nota) => tramoDelUltimoPico((Number(compasInicial) || 0) + Math.floor((Number(nota.startStep) || 0) / pasos));
    const porTramo = [[], [], []];
    for (const nota of notas) porTramo[tramoDeLaNota(nota)].push(nota);
    if (!porTramo[1].length && !porTramo[2].length) return notas;
    const variar = (delTramo, pasada) => tocarConGestos(delTramo, pasos, ['ultima-vuelta', cancion, String(receta.name || '')], gestos, pasada);
    const dibujo = (linea) => linea.map((nota) => `${nota.startStep}:${nota.pitch}`).join(' ');
    // EL ÚLTIMO CUARTO NO REPITE EL TERCERO (2026-12-26, juez: jump-up, canción 1, 40 compases con la misma variación). Con
    // una figura de tres golpes hay pocos gestos posibles y los dos sorteos podían caer en el mismo: se vuelve a tirar.
    const variarElUltimo = (delTramo) => {
      const comoElTercero = dibujo(variar(delTramo, 'tramo-1'));
      const tiradas = ['tramo-2', 'tramo-3', 'tramo-4', 'tramo-5', 'tramo-6'].map((pasada) => variar(delTramo, pasada));
      return tiradas.find((linea) => dibujo(linea) !== comoElTercero) || tiradas[0];
    };
    const variadas = (porTramo[1].length ? variar(porTramo[1], 'tramo-1') : []).concat(porTramo[2].length ? variarElUltimo(porTramo[2]) : []);
    // El color de la octava baja cuando arriba no cabe (la franja de las bandas): aquí el fantasma caía a 29-31, por debajo
    // de toda la línea. El suelo es el de la línea que ya sonaba.
    const suelo = Math.min(...notas.map((nota) => Number(nota.pitch) || 0));
    for (const nota of variadas) while (nota.pitch < suelo) nota.pitch += 12;
    contadores.aplicadas += 1;
    contadores.ultima = 'bajo';
    return porTramo[0].concat(variadas).sort((a, b) => a.startStep - b.startStep);
  }

  // INDUS-JUNGLE EMPUJA AL FINAL (2026-12-25, juez: COLA-RECICLADA del reese, 53 compases con ocho figuras). Sus dos golpes
  // van con el bombo y no se mueven; en la segunda mitad del último pico el segundo se acorta y entra una corchea de aviso
  // que lleva al compás siguiente.
  function avisoDelBajo(notas, compas, aviso) {
    if (!tramoDelUltimoPico(compas)) return notas;
    const ultima = notas[notas.length - 1];
    ultima.durationSteps = Math.max(1, aviso.startStep - ultima.startStep);
    return notas.concat(aviso);
  }

  // Sin global nuevo (censo congelado): cuelga de SeccionQueVuelve, que es quien la llama y se carga antes.
  if (window.SeccionQueVuelve) window.SeccionQueVuelve.ultimaVuelta = { aplicar, aplicarAlBajo, avisoDelBajo, tramo: tramoDelUltimoPico, stats: () => ({ ...contadores }) };
})();
