/**
 * LECTOR "motor-de-sintesis" — ¿con qué motor suena cada pista: sustractivo, FM de cuatro operadores, tabla de ondas,
 * formantes, cuerda física o muestra? (2026-11-17)
 * El usuario pidió «profundidad de síntesis» en los electrónicos. Los motores ya existen (src/audio/fm-operadores.js,
 * wavetable.js, voz-formante.js, cuerda-fisica.js) y están repartidos por caras y sorteos; lo que no se sabía es qué
 * suena de verdad en cada cara. Cuenta las notas audibles por motor y dice con qué suena el bajo. INFORMATIVO: no es un
 * defecto (el reese sustractivo es idioma en jump-up) SALVO MOTOR-CONTRA-CARTA (12-18): toda la canción sustractiva y la
 * carta de la cara pide una muestra real u otro motor (piano, campana, cuerdas…); sirve para decidir dónde probar un bajo o un stab de FM o de tabla
 * con el banco de timbre. Va en el juez nocturno, que recorre todas las caras en una semana (reportes/juez/AAAA-MM-DD.json,
 * campo `informes`).
 *   npm run censo -- --lectores=motor-de-sintesis --genres=house,techno,dubstep --canciones=3
 * Síntomas: «suena plano», «todos los bajos iguales», «qué caras no usan FM ni tabla de ondas».
 * Límite: el motor se deduce del NOMBRE del parche (fm-, wt-, voz-, cuerda-) y del tipo resuelto (banco = muestra); un
 * parche nuevo con otro prefijo contaría como sustractivo.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { rasgosDeLaCara } = require('../../lib/rasgos-de-las-cartas');
const PISTAS_DE_BAJO = /bass|bajo|reese|sub/;

// MOTOR CONTRA CARTA (2026-12-18, encargo de coordinación). TODO-SUSTRACTIVO es informativo porque muchas veces ES el
// idioma (el hoover de la makina, el reese del jump-up). Es defecto solo cuando la carta de la cara pide un instrumento
// que el sustractivo no da —una muestra real o otro motor (FM, tabla, formante, cuerda)— y en toda la canción no suena
// ni una nota fuera del sustractivo. Dos fuentes en la carta, sin tocar su traductor:
//   · las comprobaciones de timbre de rasgosDeLaCara: se acusa si NINGUNO de sus permitidos es sustractivo (la makina
//     admite hoover y el liquid admite «pad» en los acordes: no se acusan);
//   · el rasgo de timbre que el traductor no supo comprobar (156 de 263 el 12-18): se leen sus palabras de instrumento
//     real, sin los trozos negados («sin muestras», «nada de bajo distorsionado»).
let bancosDeMuestra = null;
function bancosReales() {
  if (bancosDeMuestra) return bancosDeMuestra;
  const ventana = {};
  const caja = { window: ventana, console: { log() {}, warn() {}, error() {} } };
  caja.globalThis = caja;
  try { vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../../src/config/instruments-real.js'), 'utf8'), caja, { timeout: 5000 }); } catch (error) { /* sin bancos, todo id cuenta como sinte */ }
  const reales = new Set(Object.keys(ventana.INSTRUMENT_REAL_SAMPLER_BANKS || {}));
  for (const [alias, destino] of Object.entries(ventana.REAL_INSTRUMENT_PRESET_ALIASES || {})) if (reales.has(destino)) reales.add(alias);
  bancosDeMuestra = reales;
  return reales;
}
function motorDelPermitido(idDelMotor) {
  const id = String(idDelMotor || '').toLowerCase();
  const motorPorNombre = motorDe(id, null);
  if (motorPorNombre !== 'sustractivo') return motorPorNombre;
  const raiz = id.replace(/\*$/, '').replace(/-$/, '');
  return [...bancosReales()].some((banco) => banco === raiz || banco.startsWith(`${raiz}-`)) ? 'muestra' : 'sustractivo';
}
const ALTERNATIVA_DE_SINTE = /(\bsinte|\bsynth|sintétic|\bhoover\b|\bpad\b|\breese\b|supersaw|\bsaw\b|\bacid\b|\b303\b)/i;
const INSTRUMENTOS_QUE_NO_SON_SUSTRACTIVOS = /\b(piano|rhodes|wurli\w*|teclas eléctricas|guitarras?|contrabajo|bajo eléctrico|cuerdas|violín|violines|viola|chelo|violonchelo|flautas?|saxo\w*|trompetas?|trombón|metales|coros?|voz|voces|campanas?|marimba|vibráfono|arpa|sitar|kalimba|koto|kora)\b/i;
function loQueLaCartaPideFueraDelSustractivo(genero, cara) {
  const pedidos = [];
  for (const rasgo of rasgosDeLaCara(genero, cara) || []) {
    const deTimbre = (rasgo.comprobaciones || []).filter((comprobacion) => comprobacion.tipo === 'timbre' && Array.isArray(comprobacion.permitidos) && comprobacion.permitidos.length);
    for (const comprobacion of deTimbre) {
      if (comprobacion.permitidos.every((permitido) => motorDelPermitido(permitido) !== 'sustractivo')) pedidos.push(`${(comprobacion.pistas || []).join('/') || 'timbre'} ∈ ${comprobacion.permitidos.join(', ')}`);
    }
    if (rasgo.dimension !== 'timbre' || deTimbre.length || (rasgo.comprobaciones || []).some((comprobacion) => comprobacion.tipo === 'timbreProhibido')) continue;
    const trozosAfirmados = String(rasgo.regla || '').split(/[;,+]/).map((trozo) => trozo.trim()).filter((trozo) => trozo && !/^(sin|nada de|no)\b/i.test(trozo));
    // La regla que ya ofrece un sinte de alternativa («lead de sintetizador o voz», «pad/voz troceada», «cuerdas
    // sintéticas») la cumple el sustractivo: no se acusa.
    if (trozosAfirmados.some((trozo) => ALTERNATIVA_DE_SINTE.test(trozo))) continue;
    const nombrados = trozosAfirmados.map((trozo) => (INSTRUMENTOS_QUE_NO_SON_SUSTRACTIVOS.exec(trozo) || [])[0]).filter(Boolean);
    if (nombrados.length) pedidos.push(`«${String(rasgo.regla).slice(0, 80)}» (${[...new Set(nombrados.map((nombre) => nombre.toLowerCase()))].join(', ')})`);
  }
  return pedidos;
}
function motorDe(instrumento, resuelto) {
  const nombre = String(instrumento || '').toLowerCase();
  if (/^fm-/.test(nombre)) return 'FM4';
  if (/^wt-/.test(nombre)) return 'tabla';
  if (/^voz-/.test(nombre)) return 'formante';
  if (/^cuerda-/.test(nombre)) return 'cuerda';
  if (resuelto && /bank|sample|real/i.test(String(resuelto.kind || '') + ' ' + String(resuelto.source || ''))) return 'muestra';
  return 'sustractivo';
}
module.exports = {
  nombre: 'motor-de-sintesis',
  pregunta: '¿con qué motor de síntesis suena cada pista?',
  leer(grabacion) {
    const notasPorMotor = {};
    const bajos = {};
    for (const fila of grabacion.porCompas || []) {
      for (const [pista, datos] of Object.entries(fila.pistas || {})) {
        const notas = Array.isArray(datos.notas) ? datos.notas.length : Number(datos.notas) || 0;
        if (!notas || datos.muted || !(datos.volumen > 0.05)) continue;
        const motor = motorDe(datos.instrumento, datos.resuelto);
        notasPorMotor[motor] = (notasPorMotor[motor] || 0) + notas;
        if (PISTAS_DE_BAJO.test(pista)) bajos[`${pista}: ${datos.instrumento} (${motor})`] = true;
      }
    }
    const total = Object.values(notasPorMotor).reduce((suma, notas) => suma + notas, 0);
    if (!total) return [];
    const porMotor = Object.fromEntries(Object.entries(notasPorMotor).sort((a, b) => b[1] - a[1]).map(([motor, notas]) => [motor, Math.round(100 * notas / total)]));
    const soloSustractivo = (porMotor.sustractivo || 0) >= 100;
    const contraLaCarta = soloSustractivo && grabacion.genero && grabacion.cara ? loQueLaCartaPideFueraDelSustractivo(grabacion.genero, grabacion.cara) : [];
    const defecto = contraLaCarta.length ? [{
      clase: 'MOTOR-CONTRA-CARTA', pista: '(canción)',
      detalle: `toda la canción suena sustractiva y la carta pide ${contraLaCarta.join(' · ')}`.slice(0, 300),
    }] : [];
    return defecto.concat([{
      clase: soloSustractivo ? 'TODO-SUSTRACTIVO' : 'MOTORES', informativo: true, pista: '(canción)',
      detalle: `${Object.entries(porMotor).map(([motor, parte]) => `${motor} ${parte} %`).join(' · ')} | bajos: ${Object.keys(bajos).join(', ') || 'ninguno'}`,
      datos: { porMotor, bajos: Object.keys(bajos) },
    }]);
  },
};
module.exports.autoprueba = function autoprueba() {
  const pista = (instrumento, notas) => ({ instrumento, notas, volumen: 1, muted: false });
  const mixta = module.exports.leer({ porCompas: [{ pistas: { bass_synth: pista('sub', 6), pad: pista('wt-pad-pulso', 2), lead: pista('fm-bell', 2) } }] })[0];
  const plana = module.exports.leer({ porCompas: [{ pistas: { bass_synth: pista('reese', 4), lead: pista('acid', 4) } }] })[0];
  // Control sembrado: la misma canción toda sustractiva en una cara cuya carta pide piano/campana/cuerdas (uk-drill,
  // rasgo sin comprobación) y en una cuya carta pide el hoover sustractivo (makina). La primera se acusa; la segunda, no;
  // y la uk-drill con una nota de muestra ya no es «toda sustractiva».
  const claseDe = (genero, cara, pistas) => module.exports.leer({ genero, cara, porCompas: [{ pistas }] }).map((hallazgo) => hallazgo.clase);
  const sembrada = claseDe('drill', 'uk-drill', { bass: pista('sub', 4), lead: pista('pluck', 4) });
  const idioma = claseDe('hardcore', 'makina', { bass: pista('sub', 4), lead: pista('hoover', 4) });
  const conMuestra = claseDe('drill', 'uk-drill', { bass: pista('sub', 4), lead: { ...pista('piano-acoustic', 4), resuelto: { kind: 'real-bank' } } });
  // Reglas con un sinte de alternativa («lead de sintetizador o voz», «pad/voz troceada»): toda sustractiva, no se acusa.
  const conAlternativa = ['reggaeton:perreo', 'hiphop:cloud'].filter((genCara) => claseDe(...genCara.split(':'), { bass: pista('sub', 4), lead: pista('pluck', 4) }).includes('MOTOR-CONTRA-CARTA'));
  const ok = mixta.clase === 'MOTORES' && mixta.datos.porMotor.sustractivo === 60 && mixta.datos.porMotor.tabla === 20 && mixta.datos.porMotor.FM4 === 20 && plana.clase === 'TODO-SUSTRACTIVO'
    && sembrada.includes('MOTOR-CONTRA-CARTA') && !idioma.includes('MOTOR-CONTRA-CARTA') && !conMuestra.includes('MOTOR-CONTRA-CARTA') && !conAlternativa.length;
  return { ok, detalle: `mixta → ${mixta.detalle} · plana → ${plana.clase} · uk-drill sembrada → ${sembrada.join('+')} · makina → ${idioma.join('+')} · uk-drill con muestra → ${conMuestra.join('+')} · acusadas con alternativa de sinte: ${conAlternativa.join(', ') || 'ninguna'}` };
};
