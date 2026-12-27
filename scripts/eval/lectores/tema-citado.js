/**
 * LECTOR "tema-citado" — ¿lo que toca el solista DERIVA del tema escrito de la canción? (2026-10-07)
 * ================================================================================================
 * Fase E1 del plan de compositores. PartituraDeCancion escribe un tema por canción ANTES que los
 * clips (motivo, A', secuencia, ápice, cadencia), pero hay siete motores de motivo más que no lo
 * conocen, y solo el período del solista lo cita (en build/peak). `tema` mide si ALGÚN motivo vuelve;
 * esto mide si vuelve EL tema escrito.
 *
 * Las notas del solista se pasan a pasos de la escala madre del compás y se cortan en celdas de tres
 * intervalos; el tema, igual (ya está en grados). Citado = % de celdas del solista que están entre
 * las del tema. CONTROL en la misma medida: el tema INVERTIDO (intervalos con el signo cambiado),
 * que tiene la misma probabilidad de coincidir por azar. Lo que cuenta es la distancia entre los dos.
 *
 *   TEMA-CITADO      informativo por fase: citado X % · control Y %
 *   TEMA-SIN-CITAR   en las secciones fuertes (build/peak/drop/chorus/final) lo citado no supera al
 *                    control en ≥ 5 puntos. UMBRAL PROVISIONAL (2026-10-07); recalibrar con el oído.
 *
 * NOTAS DE PASO (2026-10-16): el solista de órbita tocaba el tema entero y la vara daba 0 %. El tema es
 * «Sol Sol Do» y lo que suena es «Sol Sol Si♭ Do»: una pasada posterior rellena el salto con una
 * semicorchea de paso, y la celda de intervalos exactos ya no casa. Antes de cortar celdas se quita del
 * solista la nota de PASO: más corta que sus dos vecinas, como mucho de dos pasos de rejilla, y dentro
 * del salto que rellena (las vecinas a un lado y a otro de ella). Las escalas de corcheas iguales
 * no se tocan, porque ahí ninguna nota es más corta que las demás. Pero hay temas que YA traen su nota
 * de paso (pop, rock), y quitársela solo al solista los descuadraba: el pico de pop caía del 35 al 9 %.
 * El tema llega en grados, sin duraciones, así que no se le puede quitar lo mismo. Por eso se mide la
 * fase de las dos maneras, la línea tal cual y su esqueleto, y vale la que más cita. El control pasa
 * por las mismas dos lecturas, así que la distancia entre citado y control sigue significando lo mismo.
 */
'use strict';

const PISTAS_SOLISTAS = ['lead', 'melody', 'guitar_lead'];
const FUERTES = /^(build|peak|drop|chorus|final)$/;
const MARGEN = 0.05;
const CELDAS_MINIMAS = 12;
const PASO_MAS_LARGO = 2; // en pasos de rejilla (semicorcheas): una nota de paso es un adorno, no una nota del tema

const celdas = (pasos) => {
  const intervalos = pasos.slice(1).map((paso, indice) => paso - pasos[indice]);
  const lista = [];
  for (let indice = 0; indice + 3 <= intervalos.length; indice += 1) {
    const celda = intervalos.slice(indice, indice + 3);
    if (celda.some((intervalo) => intervalo !== 0)) lista.push(celda.join(','));
  }
  return lista;
};

// Altura MIDI → paso de escala (7 por octava) en la escala madre del compás.
function aPaso(altura, clases) {
  const escala = [...new Set(clases)].sort((a, b) => a - b);
  const clase = ((altura % 12) + 12) % 12;
  let indice = escala.indexOf(clase);
  if (indice < 0) indice = escala.reduce((mejor, grado, i) => (Math.abs(grado - clase) < Math.abs(escala[mejor] - clase) ? i : mejor), 0);
  return Math.floor(altura / 12) * escala.length + indice;
}

// Quita las notas de paso: [paso, duración] → pasos del esqueleto melódico.
function sinNotasDePaso(notas) {
  return notas.filter((nota, indice) => {
    const anterior = notas[indice - 1];
    const siguiente = notas[indice + 1];
    if (!anterior || !siguiente) return true;
    const [paso, duracion] = nota;
    const esCorta = duracion <= PASO_MAS_LARGO && duracion < anterior[1] && duracion < siguiente[1];
    const rellenaElSalto = (anterior[0] < paso && paso < siguiente[0]) || (anterior[0] > paso && paso > siguiente[0]);
    return !(esCorta && rellenaElSalto);
  }).map(([paso]) => paso);
}

function medir(grabacion) {
  // EN ALTURAS SI LAS HAY (2026-12-16): los grados del tema se cuentan sobre la escala VIVA, y con una pentatónica no
  // son los pasos de la escala madre con los que aquí se mide al solista. Con las alturas, tema y solista pasan por la
  // misma conversión. Las grabaciones anteriores no las traen y se leen por grados, como siempre.
  const clasesDeLaCancion = ((grabacion.porCompas || []).find((fila) => fila.armonia && Array.isArray(fila.armonia.clases)) || { armonia: {} }).armonia.clases;
  const enAlturas = Array.isArray(grabacion.temaEnAlturas) ? grabacion.temaEnAlturas.flat().filter(Number.isFinite) : [];
  // …PERO LAS ALTURAS SON LAS DE UN SOLO ESCRITOR (2026-12-16, soul). `temaEnAlturas` sale de notasDelCompas, que lee
  // los grados sobre las siete primeras entradas de la escala viva; con la escala de blues de soul (seis notas) eso da
  // «la la la do la la», y la voz que canta —otro escritor— dice el mismo tema por grados vecinos: «la sol la si la sol».
  // El estribillo cantaba el tema y la vara decía 5 %. Se mide con las dos lecturas del tema y vale la que más cita en
  // toda la canción; el control de esa misma lectura la acompaña.
  const porGrados = Array.isArray(grabacion.temaEscrito) ? grabacion.temaEscrito.flat().filter(Number.isFinite) : [];
  const porAlturas = enAlturas.length >= 4 && Array.isArray(clasesDeLaCancion) ? enAlturas.map((altura) => aPaso(altura, clasesDeLaCancion)) : [];
  const lecturas = [porAlturas, porGrados].filter((tema) => tema.length >= 4);
  if (!lecturas.length) return null;
  const medidas = lecturas.map((tema) => medirContra(grabacion, tema));
  const citadoEnTotal = (porFase) => Object.values(porFase).reduce((suma, ficha) => suma + ficha.citadas - ficha.control, 0);
  return medidas.reduce((mejor, medida) => (citadoEnTotal(medida) > citadoEnTotal(mejor) ? medida : mejor));
}

function medirContra(grabacion, tema) {
  const delTema = new Set(celdas(tema));
  const invertido = new Set(celdas(tema.map((grado) => -grado)));
  const porFase = {};
  let pasosDeLaFase = [];
  let faseEnCurso = null;
  const cerrar = () => {
    if (!faseEnCurso || pasosDeLaFase.length < 4) return;
    const contar = (pasos) => {
      const cuenta = { celdas: 0, citadas: 0, control: 0 };
      for (const celda of celdas(pasos)) {
        cuenta.celdas += 1;
        if (delTema.has(celda)) cuenta.citadas += 1;
        if (invertido.has(celda)) cuenta.control += 1;
      }
      return cuenta;
    };
    const tocado = contar(pasosDeLaFase.map(([paso]) => paso));
    const esqueleto = sinNotasDePaso(pasosDeLaFase);
    const sinPaso = contar(esqueleto);
    const proporcion = (cuenta, campo) => (cuenta.celdas ? cuenta[campo] / cuenta.celdas : 0);
    const ficha = porFase[faseEnCurso] || (porFase[faseEnCurso] = { celdas: 0, citadas: 0, control: 0, dePaso: 0 });
    // Cada lectura se suma con su propio denominador; la que gana es la que más cita (y el control, igual).
    const lecturaCitada = proporcion(sinPaso, 'citadas') > proporcion(tocado, 'citadas') ? sinPaso : tocado;
    const lecturaControl = proporcion(sinPaso, 'control') > proporcion(tocado, 'control') ? sinPaso : tocado;
    ficha.celdas += tocado.celdas;
    ficha.citadas += tocado.celdas * proporcion(lecturaCitada, 'citadas');
    ficha.control += tocado.celdas * proporcion(lecturaControl, 'control');
    if (lecturaCitada === sinPaso && sinPaso.citadas > tocado.citadas) ficha.dePaso += pasosDeLaFase.length - esqueleto.length;
  };
  for (const fila of grabacion.porCompas || []) {
    const fase = String(fila.fase || '?').toLowerCase();
    if (fase !== faseEnCurso) { cerrar(); faseEnCurso = fase; pasosDeLaFase = []; }
    if (!fila.armonia || !Array.isArray(fila.armonia.clases)) continue;
    const pista = (grabacion.leadDeLaCara && (fila.notas || {})[grabacion.leadDeLaCara]) ? grabacion.leadDeLaCara
      : PISTAS_SOLISTAS.find((nombre) => ((fila.notas || {})[nombre] || []).length);
    if (!pista) continue;
    const notas = fila.notas[pista].slice().sort((a, b) => a[0] - b[0]);
    for (const [, altura, duracion] of notas) if (Number.isFinite(altura)) pasosDeLaFase.push([aPaso(altura, fila.armonia.clases), Number(duracion) || 0]);
  }
  cerrar();
  return porFase;
}

module.exports = {
  nombre: 'tema-citado',
  pregunta: '¿lo que toca el solista deriva del tema escrito de la canción?',
  medir,
  leer(grabacion) {
    const porFase = medir(grabacion);
    if (!porFase) return [];
    const hallazgos = [];
    for (const [fase, ficha] of Object.entries(porFase)) {
      if (ficha.celdas < CELDAS_MINIMAS) continue;
      const citado = ficha.citadas / ficha.celdas;
      const control = ficha.control / ficha.celdas;
      const detalle = `[tema ${grabacion.temaDeLaCancion || '?'}] ${fase}: citado ${Math.round(100 * citado)} % · control ${Math.round(100 * control)} % (${ficha.celdas} celdas${ficha.dePaso ? `, ${ficha.dePaso} notas de paso fuera` : ''})`;
      hallazgos.push({ clase: FUERTES.test(fase) && citado - control < MARGEN ? 'TEMA-SIN-CITAR' : 'TEMA-CITADO', pista: fase, detalle });
    }
    return hallazgos;
  },
  // Control: un solista que toca el tema (transpuesto) en el estribillo, y uno que toca su inversión; los
  // dos otra vez con una semicorchea de paso en cada salto, que no debe cambiar el veredicto.
  autoprueba() {
    const tema = [[0, 2, 4, 2], [0, 2, 4, 5], [4, 3, 1, 0]];
    const doMayor = [0, 2, 4, 5, 7, 9, 11];
    const PASO_A_MIDI = (paso) => 60 + Math.floor(paso / 7) * 12 + doMayor[((paso % 7) + 7) % 7];
    const conPaso = (grados) => grados.flatMap((grado, indice) => {
      const siguiente = grados[indice + 1];
      return siguiente !== undefined && Math.abs(siguiente - grado) >= 2 ? [[grado, 3], [(grado + siguiente) / 2 | 0, 1]] : [[grado, 4]];
    });
    const grabacion = (signo, adornada) => ({
      temaEscrito: tema, leadDeLaCara: 'lead',
      porCompas: Array.from({ length: 12 }, (_, compas) => {
        const figura = adornada ? conPaso(tema[compas % 3]) : tema[compas % 3].map((grado) => [grado, 4]);
        let inicio = 0;
        return {
          fase: 'chorus', armonia: { clases: doMayor },
          notas: { lead: figura.map(([grado, duracion]) => { const nota = [inicio, PASO_A_MIDI(2 + signo * grado), duracion, 90]; inicio += duracion; return nota; }) },
        };
      }),
    });
    const clase = (g) => (module.exports.leer(g)[0] || {}).clase;
    const cita = clase(grabacion(1, false));
    const invierte = clase(grabacion(-1, false));
    const citaAdornada = clase(grabacion(1, true));
    const invierteAdornada = clase(grabacion(-1, true));
    const ok = cita === 'TEMA-CITADO' && invierte === 'TEMA-SIN-CITAR' && citaAdornada === 'TEMA-CITADO' && invierteAdornada === 'TEMA-SIN-CITAR';
    return { ok, detalle: `toca el tema → ${cita} · su inversión → ${invierte} · el tema con notas de paso → ${citaAdornada} · la inversión con notas de paso → ${invierteAdornada}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} tema-citado: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}
