/**
 * PanelMedidores — las varas de medir del panel, en un archivo aparte.
 *
 * Están juntas porque son lo que más ha fallado de todo el panel, y conviene poder leerlas
 * de una sentada. El historial, que es la razón de que cada una lleve su porqué escrito:
 *   · el % fuera de escala contaba como error las notas del ACORDE (25-51 % en seis pistas);
 *   · el racimo se medía en clases de altura, y una séptima mayor salía como semitono;
 *   · la repetición exigía compases IDÉNTICOS: seis pistas marcadas "nada vuelve" a la vez;
 *   · y no había ninguna medida de ALTURA, con lo que "suena estridente" no lo veía nadie.
 * Cuando una medida acusa a todas las pistas a la vez, lo que falla es la vara.
 *
 * Cada una se autocomprueba en la pestaña PRUEBAS contra un caso fabricado Y contra uno
 * limpio que NO debe disparar. Un solo global: window.PanelMedidores.
 */
(function () {
  'use strict';

  const num = (v, def = 0) => (Number.isFinite(Number(v)) ? Number(v) : def);
  // Igual que en el panel: el acceso al global va por una función para que el módulo no
  // reviente si se carga fuera del navegador (los guardianes lo ejecutan en sandbox).
  const ventana = () => ((typeof window !== 'undefined') ? window : {});

/** Semitonos SIMULTÁNEOS dentro de la misma pista: un acorde que se muerde a sí mismo. */
function detectarRacimos(notas) {
  const porGolpe = new Map();
  for (const n of notas) {
    const clave = n.compas + ':' + (n.paso % (window.STEPS || 16));
    if (!porGolpe.has(clave)) porGolpe.set(clave, []);
    // Se agrupa por paso Y por microShift: dos notas escritas en el mismo paso pero con
    // desplazamiento fino distinto NO suenan a la vez. Es como se escriben los ADORNOS —el
    // mordente del clarinete balcánico va en el mismo paso que su nota y medio paso después
    // en el audio—, y contarlos como acorde mordiéndose daba 13 racimos en un lead que es
    // MONOFÓNICO: un violín no puede tocar dos notas a semitono a la vez, y ahí estaba la
    // pista de que el defecto era de la vara y no de la música.
    porGolpe.get(clave).push({ pitch: n.pitch, micro: Number(n.micro) || 0 });
  }
  const hallazgos = [];
  for (const [clave, voces] of porGolpe) {
    // Sólo compiten entre sí las que comparten desplazamiento fino: las demás van una
    // detrás de otra por muy pegadas que estén en la rejilla.
    const porMicro = new Map();
    for (const v of voces) {
      const k = String(v.micro);
      if (!porMicro.has(k)) porMicro.set(k, new Set());
      porMicro.get(k).add(v.pitch);
    }
    for (const alturas of porMicro.values()) {
      const orden = [...alturas].sort((a, b) => a - b);
      for (let i = 1; i < orden.length; i++) {
        if (orden[i] - orden[i - 1] === 1) hallazgos.push({ golpe: clave, par: orden[i - 1] + '+' + orden[i] });
      }
    }
  }
  return hallazgos;
}

/**
 * Notas que no están ni en la escala NI en el acorde de su compás.
 *
 * Lo segundo es la mitad del asunto, y sin ello el panel miente: en un informe real de
 * asiandub el bajo daba 53 % "fuera", y su nota más repetida —48 veces— era la RAÍZ DEL
 * ACORDE al que iba la progresión. Una nota que no pertenece a la escala pero sí al
 * acorde que suena no es un error: es armonía. Contarla como fallo hacía que las seis
 * pistas salieran entre el 25 % y el 51 % a la vez, y cuando falla todo a la vez lo que
 * falla es la vara de medir. `npm run audita` ya distinguía las dos cosas ("fuera" y
 * "fueraDeTodo"); el panel no, y por eso daba porcentajes de alarma.
 */
function detectarFuraDeEscala(notas, gradosEscala, tonica) {
  if (!Array.isArray(gradosEscala) || !gradosEscala.length) return [];
  const clases = new Set(gradosEscala.map((g) => (((num(g) + num(tonica)) % 12) + 12) % 12));
  const acordeEnCompas = new Map();
  const clasesDelAcorde = (compas) => {
    if (acordeEnCompas.has(compas)) return acordeEnCompas.get(compas);
    let conjunto = null;
    try {
      if (typeof ventana().getArrangementDiatonicChord === 'function') {
        const notasAcorde = ventana().getArrangementDiatonicChord(compas);
        if (Array.isArray(notasAcorde) && notasAcorde.length) {
          conjunto = new Set(notasAcorde.map((x) => ((Math.round(num(x)) % 12) + 12) % 12));
        }
      }
    } catch (error) { conjunto = null; }
    acordeEnCompas.set(compas, conjunto);
    return conjunto;
  };
  // BANDA EN BLUES O PENTATÓNICA (2026-09-11, misma vara que audita-genero): el IV y el V mayores de la
  // progresión de rock sobre una melodía blues son idioma. Con esas escalas y en banda, las dos terceras del
  // acorde del compás, su quinta y su séptima menor no cuentan como fuera.
  const st = ventana().state || {};
  const esBandaEnBlues = typeof ventana().isBandGenre === 'function'
    && ventana().isBandGenre(String(st.autoComposerGenre || '').toLowerCase())
    && /blues|pentatonic/i.test(String(st.autoComposerScale || ''));
  const clasesDeBanda = (compas) => {
    const acorde = clasesDelAcorde(compas);
    if (!esBandaEnBlues || !acorde || !acorde.size) return acorde;
    let raiz = null;
    try {
      const notasAcorde = ventana().getArrangementDiatonicChord(compas);
      if (Array.isArray(notasAcorde) && notasAcorde.length) raiz = ((Math.round(num(notasAcorde[0])) % 12) + 12) % 12;
    } catch (error) { raiz = null; }
    if (raiz === null) return acorde;
    return new Set([...acorde, ...[0, 3, 4, 7, 10].map((i) => (raiz + i) % 12)]);
  };
  return notas.filter((n) => {
    const clase = ((n.pitch % 12) + 12) % 12;
    if (clases.has(clase)) return false;
    const delAcorde = clasesDeBanda(n.compas);
    return !(delAcorde && delAcorde.has(clase));
  });
}

/** Repetición: cuántas figuras de compás se repiten literalmente (0 = todo nuevo, 1 = bucle). */
/**
 * El REGISTRO de una pista: mediana y máximo en MIDI, y cuánto de lo que suena vive por
 * encima de 72 (do5), que es la banda donde el oído es más sensible y donde una sierra
 * empieza a cortar.
 *
 * Por qué hace falta: el panel medía notas, fader, racimos y afinación — todo menos la
 * ALTURA. Y en esta base ya ha pasado dos veces que "suena muy alto y estridente" no era
 * ganancia sino registro (el stab de gabber, 2026-08-10). Sin este número, "agudo" no lo
 * capta ninguna medida y la conversación se vuelve una discusión de impresiones.
 * Se usa la MEDIANA y no la media: una sola nota disparada no debe mover el diagnóstico.
 */
function medirRegistro(notas) {
  const alturas = notas.map((n) => Math.round(num(n.pitch))).filter((p) => Number.isFinite(p) && p > 0);
  if (!alturas.length) return null;
  const orden = alturas.slice().sort((a, b) => a - b);
  const mediana = orden[Math.floor(orden.length / 2)];
  const agudas = alturas.filter((p) => p > 72).length;
  return { mediana, maximo: orden[orden.length - 1], pctAgudo: Math.round((agudas / alturas.length) * 100) };
}

/**
 * ¿Vuelve algo? Medido como PARECIDO entre compases, no como igualdad.
 *
 * La primera versión comparaba la figura del compás como un texto exacto: bastaba UNA nota
 * distinta para que contara como material nuevo. Con eso, seis de las siete pistas de un
 * informe real salían marcadas como "nada vuelve" y el eje del gancho se quedaba clavado en
 * 0 — y no era verdad: un arpegio que repite catorce de sus dieciséis notas SÍ vuelve, y el
 * oído lo reconoce igual. Peor: la misma pista daba 0,4 en una muestra y 0 en la siguiente,
 * porque una variación mínima cambiaba el texto entero.
 *
 * Ahora cada compás se compara con los ocho anteriores —la memoria del oyente es corta— y
 * se queda con el mejor parecido (notas en común sobre notas totales). Un compás calcado da
 * 1; uno que repite el ritmo cambiando alguna nota da 0,8; material nuevo da casi 0.
 */
function medirRepeticion(notas) {
  const porCompas = new Map();
  for (const n of notas) {
    if (!porCompas.has(n.compas)) porCompas.set(n.compas, new Set());
    porCompas.get(n.compas).add((n.paso % (window.STEPS || 16)) + ':' + n.pitch);
  }
  const compases = [...porCompas.keys()].sort((a, b) => a - b).map((c) => porCompas.get(c));
  if (compases.length < 2) return 0;
  const parecido = (a, b) => {
    if (!a.size || !b.size) return 0;
    let comunes = 0;
    for (const ev of a) if (b.has(ev)) comunes += 1;
    return comunes / Math.max(a.size, b.size);
  };
  let suma = 0;
  for (let i = 1; i < compases.length; i += 1) {
    let mejor = 0;
    for (let j = Math.max(0, i - 8); j < i; j += 1) mejor = Math.max(mejor, parecido(compases[i], compases[j]));
    suma += mejor;
  }
  return +(suma / (compases.length - 1)).toFixed(2);
}

/**
 * FLUIDEZ (2026-09-07, oído: "las melodías dan sensación de poco fluidas a veces"). Tres huellas
 * que deja una melodía a trompicones: SALTOS (intervalo ≥ 7 semitonos entre notas consecutivas
 * cercanas), HUECOS (más de media compás de silencio entre una nota y la siguiente) y AUTORES
 * (cuántos generadores distintos escribieron la pista en la ventana — eso lo cuenta el registro).
 * Se mide sobre las notas ordenadas por tiempo; las simultáneas (acorde) no cuentan como salto.
 */
function medirFluidez(notas) {
  if (!Array.isArray(notas) || notas.length < 6) return null;
  const pasosPorCompas = Number(window.STEPS) || 16;
  // EL COMPÁS SE CONTABA DOS VECES (2026-11-04, panel del usuario en industrial: «instrument poco fluida, huecos > medio
  // compás en el 100 %» con la cama de techno, una nota tenida por compás sin un solo silencio). `paso` es el startStep
  // DENTRO del clip y `compas` ya suma los compases del clip: en un clip de 4 compases la nota del segundo caía en el
  // paso 32 en vez del 16, y entre cada dos notas salía un compás de «silencio». Se usa el paso dentro de su compás,
  // como ya hacían medirRepeticion y detectarRacimos. Arrastraba también la fluidez del TEMAZO.
  const pasoEnSuCompas = (nota) => ((Number(nota.paso) % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
  const orden = notas.slice().sort((a, b) => (a.compas - b.compas) || (pasoEnSuCompas(a) - pasoEnSuCompas(b)) || (a.pitch - b.pitch));
  let pares = 0; let saltos = 0; let huecos = 0; let sumaIntervalo = 0;
  for (let i = 1; i < orden.length; i += 1) {
    const t0 = orden[i - 1].compas * pasosPorCompas + pasoEnSuCompas(orden[i - 1]);
    const t1 = orden[i].compas * pasosPorCompas + pasoEnSuCompas(orden[i]);
    const dt = t1 - t0;
    if (dt <= 0) continue;                       // simultánea: acorde, no melodía
    pares += 1;
    // HUECO = SILENCIO, no distancia entre ataques (2026-09-17, el panel del usuario en rock:
    // "keys poco fluida, huecos > medio compás en el 100 %" — era el Hammond SOSTENIDO, un acorde
    // por compás que no deja un instante de silencio). Se descuenta lo que la nota anterior dura.
    const silencio = dt - Math.max(0, Number(orden[i - 1].dura) || 0);
    if (silencio > pasosPorCompas / 2) huecos += 1;
    const intervalo = Math.abs(orden[i].pitch - orden[i - 1].pitch);
    sumaIntervalo += intervalo;
    if (dt <= pasosPorCompas / 2 && intervalo >= 7) saltos += 1;
  }
  if (!pares) return null;
  return {
    saltos: Math.round((saltos / pares) * 100),
    huecos: Math.round((huecos / pares) * 100),
    intervaloMedio: +(sumaIntervalo / pares).toFixed(1),
  };
}

  window.PanelMedidores = { detectarRacimos, detectarFuraDeEscala, medirRegistro, medirRepeticion, medirFluidez };
}());
