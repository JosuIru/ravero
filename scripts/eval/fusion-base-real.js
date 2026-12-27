#!/usr/bin/env node
/**
 * VARA "fusion-base-real" — ¿qué gana fusión si la BASE es un género electrónico real? (2026-10-19)
 * ================================================================================================
 * Tanda 0 del plan «fusión que aprovecha el motor». Fusión hoy imita a sus bases con tablas propias
 * (kit big beat para todas las caras, máster de fusión, bajo y stab propios). El mezclador del
 * deslizador (RepartoDePapeles) ya cruza dos géneros REALES: con la base como primario llega entera
 * (kit, bajo con idioma, carácter, máster) y el alma pone escala, progresión y voz.
 *
 * Para cada pareja (base, alma) graba tres canciones con el arnés y las pone una al lado de otra:
 *   fusión     · el género `fusion` tal cual (la cara que toque; se anota su cruce)
 *   base       · el género base puro (lo que fusión debería heredar)
 *   mezcla     · base + alma real al 50 % (voz del alma), con la deriva apagada
 *   fusión dirige · `fusion` con el director (director-de-fusion.js) y la pareja fijada: debe
 *                   coincidir con `mezcla`; si no, el director no monta el cruce que dice
 * Por pista: compases que suena, quién la escribe (generador) y con qué instrumento. Lo que importa
 * es si en `mezcla` la batería y el bajo los escriben los generadores de la base y la voz el del alma,
 * y si alguna pista se queda muda o cae a por defecto. No mide audio: eso es del oído.
 *
 * Uso: node scripts/eval/fusion-base-real.js [--compases=48] [--parejas=breakbeat:balkan,techno:arabic]
 */
'use strict';
const arnes = require('../lib/arnes-cancion');

const argumentos = Object.fromEntries(process.argv.slice(2).map((argumento) => {
  const [clave, valor] = argumento.replace(/^--/, '').split('=');
  return [clave, valor === undefined ? true : valor];
}));
const COMPASES = Number(argumentos.compases) || 48;
// Parejas de partida: la de control (techno + árabe es la única mezcla OÍDA, 10-07) y tres cruces
// de los referentes de fusión (Balkan Beat Box, Fun-Da-Mental, !DelaDap / flamenco sobre break).
const PAREJAS = String(argumentos.parejas || 'techno:arabic,breakbeat:balkan,industrial:arabic,drumandbass:flamenco')
  .split(',').map((pareja) => pareja.split(':'));
const CANCIONES_DE_FUSION = Number(argumentos.fusion) || 3;

// Fija la mezcla JUSTO antes del reroll de la canción: el arnés aplica el género (que limpia el
// estado de mezcla) y después rerollea; si se fijara antes, la receta nacería sin alma.
function espiaDeMezcla(alma, cantidad) {
  return `(() => {
    const rerollOriginal = window.rerollAutoComposerSongVariation;
    window.rerollAutoComposerSongVariation = function (...resto) {
      const estado = window.state;
      estado.autoComposerSecondaryGenre = ${JSON.stringify(alma)};
      estado.autoComposerGenreBlend = ${cantidad};
      try { window.RepartoDePapeles?.contenerElCentro?.(${cantidad}); } catch (e) {}
      try { window.applyBlendedGenreSettings?.(); } catch (e) { window.__espia.push('blend: ' + e.message); }
      return rerollOriginal.apply(this, resto);
    };
  })()`;
}

const RECOGER = `(() => {
  const receta = window.getActiveSongRecipe?.() || window.state.autoComposerSongRecipe || {};
  let reparto = null;
  try { reparto = window.RepartoDePapeles?.actual?.() || null; } catch (e) {}
  return {
    cruce: receta.cruce || null,
    reparto: reparto && { activo: reparto.activo, base: reparto.base, alma: reparto.alma, nivel: reparto.nivel },
    escala: String(window.state.autoComposerScale || ''),
    progresion: String(window.state.autoComposerProgression || receta.progression || ''),
    secundario: String(window.state.autoComposerSecondaryGenre || ''),
    blend: Number(window.state.autoComposerGenreBlend),
  };
})()`;

const masFrecuente = (cuenta) => Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

// Resumen por pista: compases con notas que suenan, generador e instrumento más frecuentes.
function resumir(grabacion) {
  const porPista = {};
  for (const fila of grabacion.porCompas || []) {
    for (const [pista, datos] of Object.entries(fila.pistas || {})) {
      const entrada = porPista[pista] || (porPista[pista] = { compases: 0, generadores: {}, instrumentos: {} });
      const suena = datos.notas > 0 && datos.volumen > 0.01 && !datos.muted && datos.permiso !== false;
      if (!suena) continue;
      entrada.compases += 1;
      const generador = (fila.generadores || {})[pista];
      if (generador) entrada.generadores[generador] = (entrada.generadores[generador] || 0) + 1;
      const destino = (datos.resuelto && datos.resuelto.destino) || datos.instrumento || '';
      if (destino) entrada.instrumentos[destino] = (entrada.instrumentos[destino] || 0) + 1;
    }
    for (const [pista, notas] of Object.entries(fila.bateria || {})) {
      if (!notas) continue;
      const entrada = porPista['🥁' + pista] || (porPista['🥁' + pista] = { compases: 0, generadores: {}, instrumentos: {} });
      entrada.compases += 1;
    }
  }
  return porPista;
}

function imprimir(etiqueta, grabacion) {
  const recogido = grabacion.recogido || {};
  const cruce = recogido.cruce ? ` · cruce ${recogido.cruce.base} × ${recogido.cruce.alma} + ${(recogido.cruce.colores || []).join(' + ') || '—'}` : '';
  const reparto = recogido.reparto && recogido.reparto.activo ? ` · reparto base ${recogido.reparto.base} / alma ${recogido.reparto.alma} (${recogido.reparto.nivel})` : '';
  console.log(`\n── ${etiqueta}: ${grabacion.generoMotor} cara=${grabacion.cara} ${grabacion.bpm} BPM · escala ${recogido.escala} · prog ${recogido.progresion}${cruce}${reparto}`);
  if ((grabacion.espia || []).length) console.log('   espía:', grabacion.espia.join(' | '));
  const resumen = resumir(grabacion);
  const filas = Object.entries(resumen).filter(([, datos]) => datos.compases > 0).sort((a, b) => a[0].localeCompare(b[0]));
  for (const [pista, datos] of filas) {
    const tocado = pista.startsWith('🥁') ? '' : `  ${masFrecuente(datos.generadores).padEnd(34)} ${masFrecuente(datos.instrumentos)}`;
    console.log(`   ${pista.padEnd(14)} ${String(datos.compases).padStart(3)}/${grabacion.compases}${tocado}`);
  }
  const mudas = Object.entries(resumen).filter(([pista, datos]) => !pista.startsWith('🥁') && datos.compases === 0).map(([pista]) => pista);
  if (mudas.length) console.log(`   mudas: ${mudas.join(', ')}`);
}

(async () => {
  const sesion = await arnes.abrir();
  try {
    for (let numero = 1; numero <= CANCIONES_DE_FUSION; numero += 1) {
      imprimir(`fusión #${numero}`, await sesion.grabar({ genero: 'fusion', numeroCancion: numero, compases: COMPASES, recoger: RECOGER }));
    }
    for (const [base, alma] of PAREJAS) {
      console.log(`\n════ ${base} × ${alma} ════`);
      imprimir('base', await sesion.grabar({ genero: base, numeroCancion: 1, compases: COMPASES, recoger: RECOGER }));
      imprimir('mezcla', await sesion.grabar({
        genero: base, numeroCancion: 1, compases: COMPASES, recoger: RECOGER,
        knobs: { DERIVA_DE_GENERO: false }, espia: espiaDeMezcla(alma, 0.5),
      }));
      // El director de fusión con la pareja fijada: debe salir igual que `mezcla` (tanda 1).
      imprimir('fusión dirige', await sesion.grabar({
        genero: 'fusion', numeroCancion: 1, compases: COMPASES, recoger: RECOGER,
        espia: `window.DirectorDeFusion.fijarCruce(${JSON.stringify(base + ':' + alma)})`,
      }));
    }
  } finally { await sesion.cerrar(); }
})().catch((error) => { console.error(error); process.exit(1); });
