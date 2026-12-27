/**
 * LECTOR "que-suena-en-el-build" — ¿qué pistas suenan en la subida (fase build) y cuál se lo come todo? (2026-11-14)
 * ================================================================================================
 * Usuario: «en los builds de hard techno, industrial y otros salvajes suena todo el rato el del guitarreo; teníamos
 * muchos más preparados». Por canción: compases de build y, por pista melódica, en cuántos tiene notas audibles y
 * qué generador la escribió. GUITARRA_EN_TODO_EL_BUILD = guitarra_metal en ≥ 75 % de los compases de build.
 *   npm run censo -- --lectores=que-suena-en-el-build --genres=hardtechno,industrial,gabber,hardcore --canciones=3
 */
'use strict';

const ES_BATERIA = /kick|snare|hihat|clap|tom|cymbal|ride|crash|perc|808/i;

module.exports = {
  nombre: 'que-suena-en-el-build',
  pregunta: '¿qué pistas suenan en la subida y cuál se la come?',
  leer(grabacion) {
    const enBuild = grabacion.porCompas.filter((fila) => /build/i.test(fila.fase));
    if (!enBuild.length) return [{ clase: 'SIN_BUILD', pista: '-', detalle: `fases: ${[...new Set(grabacion.porCompas.map((fila) => fila.fase))].join(',')}` }];
    const porPista = {};
    for (const fila of enBuild) {
      for (const [pista, datos] of Object.entries(fila.pistas || {})) {
        if (ES_BATERIA.test(pista) || !datos.notas || datos.muted || !(datos.volumen > 0.05)) continue;
        const ficha = porPista[pista] || (porPista[pista] = { compases: 0, generadores: new Set(), instrumento: (datos.resuelto && datos.resuelto.destino) || datos.instrumento });
        ficha.compases += 1;
        const generador = (fila.generadores || {})[pista];
        if (generador) ficha.generadores.add(String(generador));
      }
    }
    const filas = Object.entries(porPista).sort((a, b) => b[1].compases - a[1].compases).map(([pista, ficha]) => ({
      clase: pista === 'guitarra_metal' && ficha.compases / enBuild.length >= 0.75 ? 'GUITARRA_EN_TODO_EL_BUILD' : 'SUENA',
      pista,
      detalle: `${ficha.compases}/${enBuild.length} compases de build · ${ficha.instrumento || '?'} · ${[...ficha.generadores].join('|') || '?'}`,
    }));
    filas.push({ clase: 'BUILD', pista: '-', detalle: `${enBuild.length} compases de build · ${enBuild[0].seccion}` });
    // POR FRASES (2026-11-14, baraja-de-builds): qué capas suenan en cada frase de 8 del primer build y la batería de sus
    // cuatro últimos compases. Si todas las frases traen las mismas capas, el build no se mueve por dentro: MISMAS_CAPAS.
    // OJO: la batería es la rejilla del compositor; en los géneros con batería en clips el clip la pisa en el paso 0, y
    // los golpes de las cartas de baraja-de-builds se deciden al sonar (schedule-note): ni lo uno ni lo otro se ve aquí.
    const primero = [];
    for (let indice = 0; indice < grabacion.porCompas.length; indice += 1) {
      const fila = grabacion.porCompas[indice];
      if (/build/i.test(fila.fase)) primero.push(fila); else if (primero.length) break;
    }
    const frases = [];
    for (let desde = 0; desde < primero.length; desde += 8) {
      const capas = new Set();
      for (const fila of primero.slice(desde, desde + 8)) {
        for (const [pista, datos] of Object.entries(fila.pistas || {})) {
          if (!ES_BATERIA.test(pista) && datos.notas && !datos.muted && datos.volumen > 0.05) capas.add(pista);
        }
      }
      frases.push([...capas].sort().join('+'));
    }
    const bateriaFinal = primero.slice(-4).map((fila) => Object.entries(fila.bateria || {}).map(([pieza, golpes]) => `${pieza}${golpes}`).join(',')).join(' | ');
    if (frases.length > 1) {
      filas.push({ clase: new Set(frases).size === 1 ? 'MISMAS_CAPAS' : 'CAPAS_QUE_SE_MUEVEN', pista: '-', detalle: `${frases.join(' / ')} · final: ${bateriaFinal}` });
    }
    return filas;
  },
};
module.exports.autoprueba = function autoprueba() {
  const fila = (fase, capas) => ({ fase, seccion: '', generadores: {}, bateria: {}, pistas: Object.fromEntries(['guitarra_metal', 'lead', 'synth_stab'].map((pista) => [pista, { notas: capas.includes(pista) ? 4 : 0, volumen: 0.8 }])) });
  const quieto = module.exports.leer({ porCompas: Array.from({ length: 16 }, () => fila('build', ['guitarra_metal', 'lead'])) });
  const movido = module.exports.leer({ porCompas: Array.from({ length: 16 }, (_, compas) => fila('build', compas < 8 ? ['lead'] : ['synth_stab'])) });
  const clases = (filas) => filas.map((resultado) => resultado.clase);
  const ok = clases(quieto).includes('GUITARRA_EN_TODO_EL_BUILD') && clases(quieto).includes('MISMAS_CAPAS') && clases(movido).includes('CAPAS_QUE_SE_MUEVEN');
  return { ok, detalle: `guitarra entera → GUITARRA_EN_TODO_EL_BUILD+MISMAS_CAPAS · capas por frase → CAPAS_QUE_SE_MUEVEN` };
};
