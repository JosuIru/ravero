/**
 * LECTOR "pedal-del-bajo" — ¿el bajo se queda en su nota, y a qué altura? (2026-10-20)
 * ================================================================================================
 * Comparando goa con una psy grabada por el usuario (`npm run comparar`, 10-20): en la psy el bajo
 * rueda sobre UNA nota —Sol1, ~49 Hz, el 40 % de las ventanas de medio segundo en la misma— y el
 * espectrograma son rayas horizontales fijas. El nuestro repartía tres notas (Re2-Mi2, ~73-78 Hz)
 * a ~12 % cada una: el galope seguía la raíz de cada acorde frigio. Eso es lo más psy de todo y
 * ninguna vara lo veía: `riff` mide si la figura vuelve, no si la altura se queda.
 *
 * Mide, por pista de bajo y sobre las notas que escribe el motor (no el audio):
 *   reposo   — fracción de notas en la clase de altura más tocada (la nota «de casa»)
 *   mediana  — altura MIDI mediana; y cuántas notas caen por debajo de MIDI 28 (Mi1, 41 Hz),
 *              donde ya casi no hay nota que oír y sí margen del máster que se gasta
 *
 * Hallazgos:
 *   SIN-PEDAL      — un género cuyo bajo es un pedal (GENEROS_DE_PEDAL) y no pasa del 50 % en su nota
 *   BAJO-SOTANO    — más de un 25 % de las notas por debajo de MIDI 28, en cualquier género
 *   TONICA-QUE-VIAJA — en un género de pedal, la tónica viva (phraseRoot + keyShift) cambia dentro de la
 *                    canción: el pedal la sigue y la nota de casa se parte en dos (goa 10-20: Re/Mi)
 *   (y siempre un `informativo` con los números, para leerlos en el JSON del censo)
 *
 * Uso: npm run censo -- --lectores=pedal-del-bajo --genres=goa --canciones=3
 */
'use strict';

// Géneros cuyo bajo es, por idioma, un pedal sobre la tónica: el rodante psy no sigue los acordes.
const GENEROS_DE_PEDAL = /^(goa)$/;
const REPOSO_MINIMO = 0.5;
const SOTANO_MIDI = 28;
const SOTANO_MAXIMO = 0.25;
const PISTA_DE_BAJO = /^bass/;

function medir(grabacion) {
  const porPista = {};
  for (const fila of grabacion.porCompas) {
    for (const [pista, celda] of Object.entries(fila.celdas || {})) {
      if (!PISTA_DE_BAJO.test(pista)) continue;
      const alturas = String(celda || '').split(',').filter(Boolean)
        .map((trozo) => Number(trozo.split(':')[1])).filter((altura) => Number.isFinite(altura));
      (porPista[pista] || (porPista[pista] = [])).push(...alturas);
    }
  }
  const medidas = {};
  for (const [pista, alturas] of Object.entries(porPista)) {
    if (!alturas.length) continue;
    const porClase = {};
    for (const altura of alturas) {
      const clase = ((altura % 12) + 12) % 12;
      porClase[clase] = (porClase[clase] || 0) + 1;
    }
    const [claseDeCasa, vecesEnCasa] = Object.entries(porClase).sort((a, b) => b[1] - a[1])[0];
    const ordenadas = [...alturas].sort((a, b) => a - b);
    medidas[pista] = {
      notas: alturas.length,
      claseDeCasa: Number(claseDeCasa),
      reposo: vecesEnCasa / alturas.length,
      mediana: ordenadas[Math.floor(ordenadas.length / 2)],
      sotano: alturas.filter((altura) => altura < SOTANO_MIDI).length / alturas.length,
    };
  }
  return medidas;
}

// Tónica viva compás a compás (la graba el arnés en `armonia.clases[0]`), con la sección donde cambia.
function viajesDeTonica(grabacion) {
  const viajes = [];
  let anterior = null;
  grabacion.porCompas.forEach((fila, compas) => {
    const tonica = fila.armonia && Array.isArray(fila.armonia.clases) ? fila.armonia.clases[0] : null;
    if (!Number.isFinite(tonica)) return;
    if (anterior !== null && tonica !== anterior) viajes.push({ compas, de: anterior, a: tonica, seccion: fila.seccion || fila.fase || '?' });
    anterior = tonica;
  });
  return viajes;
}

const NOMBRES = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si'];

module.exports = {
  nombre: 'pedal-del-bajo',
  pregunta: '¿el bajo se queda en su nota, y a qué altura?',
  medir,
  leer(grabacion) {
    const hallazgos = [];
    const genero = String(grabacion.generoMotor || grabacion.genero || '').toLowerCase();
    for (const [pista, medida] of Object.entries(medir(grabacion))) {
      const resumen = `${medida.notas} notas · ${Math.round(medida.reposo * 100)} % en ${NOMBRES[medida.claseDeCasa]}`
        + ` · mediana MIDI ${medida.mediana} · ${Math.round(medida.sotano * 100)} % bajo Mi1`;
      hallazgos.push({ clase: 'PEDAL', pista, informativo: true, detalle: resumen, medida });
      if (GENEROS_DE_PEDAL.test(genero) && medida.reposo < REPOSO_MINIMO) {
        hallazgos.push({ clase: 'SIN-PEDAL', pista, detalle: `el bajo de ${genero} es un pedal y no se queda: ${resumen}` });
      }
      if (medida.sotano > SOTANO_MAXIMO) {
        hallazgos.push({ clase: 'BAJO-SOTANO', pista, detalle: `notas que ya casi no se oyen: ${resumen}` });
      }
    }
    const viajes = viajesDeTonica(grabacion);
    if (GENEROS_DE_PEDAL.test(genero) && viajes.length) {
      hallazgos.push({
        clase: 'TONICA-QUE-VIAJA', pista: 'tonica',
        detalle: viajes.map((viaje) => `c${viaje.compas} ${NOMBRES[viaje.de]}→${NOMBRES[viaje.a]} (${viaje.seccion})`).join(' · '),
      });
    }
    return hallazgos;
  },
};

// CONTROL DE LA PROPIA VARA: un bajo en pedal y uno que sigue los acordes; uno en su registro y uno
// en el sótano. Si deja de separarlos, sus números no valen.
module.exports.autoprueba = function autoprueba() {
  const grabacionDe = (celdaDelCompas) => ({
    genero: 'goa',
    porCompas: Array.from({ length: 32 }, (unused, compas) => ({ celdas: { bass: celdaDelCompas(compas) } })),
  });
  const enPedal = grabacionDe(() => '1:31,2:31,3:43,5:31,6:31,7:38');
  const sigueAcordes = grabacionDe((compas) => { const raiz = [38, 39, 41, 36][compas % 4]; return `1:${raiz},2:${raiz},3:${raiz + 12}`; });
  const enSotano = grabacionDe(() => '1:24,2:24,3:26');
  const clases = (grabacion) => module.exports.leer(grabacion).filter((h) => !h.informativo).map((h) => h.clase);
  const ok = clases(enPedal).length === 0 && clases(sigueAcordes).includes('SIN-PEDAL') && clases(enSotano).includes('BAJO-SOTANO');
  return {
    ok,
    detalle: `pedal ${Math.round(medir(enPedal).bass.reposo * 100)} % · sigue acordes ${Math.round(medir(sigueAcordes).bass.reposo * 100)} %`
      + ` · sótano ${Math.round(medir(enSotano).bass.sotano * 100)} %`,
  };
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`control: ${resultado.detalle}`);
  console.log(resultado.ok ? '✓ la vara separa los casos' : '✗ LA VARA NO SEPARA: no te fíes de sus números');
  process.exit(resultado.ok ? 0 : 1);
}
