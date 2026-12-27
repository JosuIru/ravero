#!/usr/bin/env node
/**
 * COSTE DEL HILO DE AUDIO — cuánto gasta el hilo de audio y qué se ahorra apagando cada cosa (2026-11-03).
 * ================================================================================================
 * El usuario: «en un PC viejo me sale en rojo, recortando 4/4, y aun así va fatal, ralentizado». Medido en su
 * pestaña (gailu.net, psytrance): el hilo RealtimeAudio de Chrome al 57-64 % de un núcleo de 4,5 GHz. Los peldaños
 * del vigía recortan poco de eso. Antes de abaratar nada hay que saber QUÉ pesa.
 *
 * La traza de Chrome por nodo (`disabled-by-default-webaudio.audionode`) no cabe en memoria (150.000 eventos por
 * segundo). Aquí se mide lo que importa de otra forma, honesta y barata: el tiempo de CPU del hilo de audio del
 * renderizador (en /proc, Linux) con el motor tal cual y con cada ahorro candidato puesto desde el arranque:
 *   · sin sobremuestreo en los saturadores (SATURADORES_OVERSAMPLE = 'none'; es el techo del vigía 4),
 *   · sin abanico supersaw (SUPERSAW_UNISON = false: 4 osciladores menos por nota),
 *   · motor ligero (AUDIO_ENGINE_LITE: atmósfera, dron, psicoacústica, cyber-fx, reverb y delay del máster),
 *   · voz económica (__VOZ_ECONOMICA: LFO por nota, movimiento de filtro, granular, tanpura).
 * Lo que se imprime es % de un núcleo por configuración y el ahorro frente al motor completo.
 *
 * Uso: node scripts/eval/coste-del-hilo-de-audio.js --generos=psytrance,rock --segundos=25 [--ronda=1|2|3|4|5]
 *   --ronda=5: qué capa (batería, bajo, armonía, melodía) se come el hilo, callándolas una a una.
 * Pesada (Chrome entero, una vez por configuración): de una en una, con el usuario sin escuchar.
 */
'use strict';
const fs = require('fs');
const { execSync } = require('child_process');
const { abrirMotorEnVivo } = require('../lib/sonda-en-vivo');
const { capaDePista } = require('../lib/capa-de-pista');

const valor = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENEROS = valor('generos', 'psytrance,rock').split(',').filter(Boolean);
const SEGUNDOS = Math.max(10, Number(valor('segundos', '25')) || 25);
const ASENTAR_S = 15;
// --ronda=2: piezas grandes del grafo que ningún knob de la ronda 1 toca (en psytrance la ronda 1 no movió nada).
const RONDA_2 = [
  { nombre: 'motor completo', knobs: {} },
  { nombre: 'sin production fx', knobs: { PRODUCTION_FX: false } },
  { nombre: 'sin rumble del bombo', knobs: { KICK_RUMBLE_ENABLED: false } },
  { nombre: 'sin PWM por nota', knobs: { PWM_ENABLED: false } },
  { nombre: 'sin bombeo electrónico', knobs: { ELECTRONIC_PUMP: false } },
  { nombre: 'sin risers EDM', knobs: { EDM_RISERS_ENABLED: false } },
  { nombre: 'todo lo anterior', knobs: { PRODUCTION_FX: false, KICK_RUMBLE_ENABLED: false, PWM_ENABLED: false, ELECTRONIC_PUMP: false, EDM_RISERS_ENABLED: false, SATURADORES_OVERSAMPLE: 'none', AUDIO_ENGINE_LITE: true, SUPERSAW_UNISON: false, __VOZ_ECONOMICA: true } },
];
const CONFIGURACIONES_RONDA_1 = [
  { nombre: 'motor completo', knobs: {} },
  { nombre: 'sin sobremuestreo', knobs: { SATURADORES_OVERSAMPLE: 'none' } },
  { nombre: 'sin abanico supersaw', knobs: { SUPERSAW_UNISON: false } },
  { nombre: 'motor ligero (lite)', knobs: { AUDIO_ENGINE_LITE: true } },
  { nombre: 'voz económica', knobs: { __VOZ_ECONOMICA: true } },
];
// --ronda=3: el SUELO del grafo. Con todos los knobs de la ronda 2 apagados, psytrance seguía en 67 %: lo que queda
// es el grafo fijo (máster, worklets, capas siempre encendidas) más las notas en sí. Aquí se separa: la misma canción
// PARADA tras tocar (el grafo montado, sin notas) frente a tocando.
const RONDA_3 = [
  { nombre: 'motor completo', knobs: {} },
  { nombre: 'parado tras tocar (solo grafo)', knobs: {}, pararAntesDeMedir: true },
  { nombre: 'parado + todo apagado', knobs: RONDA_2[RONDA_2.length - 1].knobs, pararAntesDeMedir: true },
];
// --ronda=4: la voz de sinte en worklet (11-03) frente a la cadena nativa de ~20 nodos por nota. Misma música.
// RESULTADO 11-03: ni por nota ni por pista ahorra (psytrance 51 ↔ 52 ↔ 51 %); el worklet quedó apagado de serie.
// (equivalencia bit a bit en eval:vozworklet); aquí solo se mide lo que cuesta cada una en el hilo de audio.
const RONDA_4 = [
  { nombre: 'voz nativa (~20 nodos/nota)', knobs: { VOZ_EN_WORKLET: false } },
  { nombre: 'worklet: un nodo POR NOTA', knobs: { VOZ_EN_WORKLET: true, VOZ_EN_WORKLET_POR_PISTA: false } },
  { nombre: 'worklet: un nodo POR PISTA', knobs: { VOZ_EN_WORKLET: true } },
  { nombre: 'voz nativa (repetición)', knobs: { VOZ_EN_WORKLET: false } },
  { nombre: 'worklet por pista (repetición)', knobs: { VOZ_EN_WORKLET: true } },
];
// --ronda=5 (2026-11-06): ¿QUÉ CAPA se come el hilo? La ronda 4 enseñó que las voces de sinte no son el cuello, y la 3
// que las notas son ~50-58 puntos. Aquí se callan las pistas de una capa entera (state.muted: track-step-trigger no
// dispara, así que no se crean sus nodos) con la canción ya asentada. Capas de scripts/lib/capa-de-pista.js. La
// repetición del motor completo al final es el control: su diferencia con la primera es el ruido de la tanda.
const RONDA_5 = [
  { nombre: 'motor completo', knobs: {} },
  { nombre: 'sin batería', knobs: {}, silenciarCapas: ['bateria'] },
  { nombre: 'sin bajo', knobs: {}, silenciarCapas: ['bajo'] },
  { nombre: 'sin armonía', knobs: {}, silenciarCapas: ['armonia'] },
  { nombre: 'sin melodía', knobs: {}, silenciarCapas: ['melodia'] },
  { nombre: 'todo callado', knobs: {}, silenciarCapas: ['bateria', 'bajo', 'armonia', 'melodia'] },
  { nombre: 'motor completo (control)', knobs: {} },
];
const RONDAS = { 1: CONFIGURACIONES_RONDA_1, 2: RONDA_2, 3: RONDA_3, 4: RONDA_4, 5: RONDA_5 };
const CONFIGURACIONES = RONDAS[valor('ronda', '1')] || CONFIGURACIONES_RONDA_1;
const TICKS_POR_SEGUNDO = Number(execSync('getconf CLK_TCK').toString().trim()) || 100;

function descendientesDe(pid) {
  // El renderizador cuelga del zygote, no del navegador: se baja el árbol entero.
  let salida = '';
  try { salida = execSync(`pgrep -P ${pid}`).toString(); } catch (_e) { return []; }
  const hijos = salida.trim().split('\n').filter(Boolean);
  return hijos.concat(...hijos.map(descendientesDe));
}
function hilosDeAudioDe(pidDelNavegador) {
  const hijos = descendientesDe(pidDelNavegador);
  const hilos = [];
  for (const pid of hijos) {
    let tareas = [];
    try { tareas = fs.readdirSync(`/proc/${pid}/task`); } catch (_e) { continue; }
    for (const tid of tareas) {
      let nombre = '';
      try { nombre = fs.readFileSync(`/proc/${pid}/task/${tid}/comm`, 'utf8').trim(); } catch (_e) { continue; }
      if (/^Realtime|AudioOutputDevice|^AudioThread/.test(nombre)) hilos.push(`/proc/${pid}/task/${tid}/stat`);
    }
  }
  return hilos;
}
function ticksDe(rutas) {
  let total = 0;
  for (const ruta of rutas) {
    try { const campos = fs.readFileSync(ruta, 'utf8').split(' '); total += Number(campos[13]) + Number(campos[14]); } catch (_e) { /* hilo muerto */ }
  }
  return total;
}

(async () => {
  for (const genero of GENEROS) {
    const filas = [];
    for (const configuracion of CONFIGURACIONES) {
      // MISMA CANCIÓN en todas las configuraciones (semilla en Math.random, como pc-flojo-y-memoria.js): sin ella, la
      // primera pasada comparó una intro con un pico y dio «ahorros» negativos. Y sin alivio reactivo, que si no
      // mide el alivio y no la configuración.
      const motor = await abrirMotorEnVivo({ genero, antesDeCargar: (pagina) => pagina.evaluateOnNewDocument((knobs) => {
        let estadoDelGenerador = 7;
        Math.random = function aleatorioConSemilla() {
          estadoDelGenerador = (estadoDelGenerador + 0x6D2B79F5) >>> 0;
          let mezcla = estadoDelGenerador;
          mezcla = Math.imul(mezcla ^ (mezcla >>> 15), mezcla | 1);
          mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
          return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
        };
        window.ALIVIO_DE_CARGA = false;
        Object.assign(window, knobs);
      }, configuracion.knobs) });
      try {
        await new Promise((resolver) => setTimeout(resolver, ASENTAR_S * 1000));
        if (configuracion.pararAntesDeMedir) {
          await motor.pagina.evaluate(() => { if (typeof window.stop === 'function') window.stop(); });
          await new Promise((resolver) => setTimeout(resolver, 6000));   // que se apaguen las colas
        }
        let pistasCalladas = [];
        if (configuracion.silenciarCapas) {
          const pistas = await motor.pagina.evaluate(() => {
            const delArreglo = (window.arrangementState?.tracks || []).map((pista) => String(pista.id || ''));
            return Array.from(new Set([...delArreglo, ...Object.keys(window.state?.channels || {})])).filter(Boolean);
          });
          pistasCalladas = pistas.filter((pista) => configuracion.silenciarCapas.includes(capaDePista(pista)));
          await motor.pagina.evaluate((ids) => {
            if (!(window.state.muted instanceof Set)) window.state.muted = new Set();
            for (const id of ids) window.state.muted.add(id);
          }, pistasCalladas);
          await new Promise((resolver) => setTimeout(resolver, 6000));   // que se apaguen las colas
        }
        const hilos = hilosDeAudioDe(motor.navegador.process().pid);
        const antes = ticksDe(hilos);
        await new Promise((resolver) => setTimeout(resolver, SEGUNDOS * 1000));
        const despues = ticksDe(hilos);
        const voces = await motor.pagina.evaluate(() => ({ cara: window.state?.autoComposerSongRecipe?.name || null, vigia: window.VigiaDeFluidez?.estado?.().nivel, compas: Math.floor((Number(window.state?.playbackStepCounter) || 0) / 16), fase: window.state?.autoComposerBandSection || window.state?.autoComposerMacroPhase || null }));
        if (configuracion.silenciarCapas) console.log(`  [${genero}] ${configuracion.nombre}: calladas ${pistasCalladas.join(', ') || '(ninguna)'}`);
        filas.push({ configuracion: configuracion.nombre, porcentaje: ((despues - antes) / TICKS_POR_SEGUNDO / SEGUNDOS) * 100, hilos: hilos.length, cara: voces.cara, vigia: voces.vigia, compas: voces.compas, fase: voces.fase });
      } finally { await motor.cerrar(); }
    }
    const base = filas[0].porcentaje;
    console.log(`\n${genero} (cara ${filas[0].cara || '?'}) · hilo de audio, % de un núcleo, ${SEGUNDOS} s tras ${ASENTAR_S} s de asentar`);
    for (const fila of filas) {
      const ahorro = base > 0 ? ((base - fila.porcentaje) / base) * 100 : 0;
      console.log(`  ${fila.porcentaje.toFixed(1).padStart(6)} %  ${fila.configuracion.padEnd(24)} ${fila === filas[0] ? '' : `ahorro ${ahorro.toFixed(0).padStart(3)} %`}${fila.hilos !== 1 ? `  (${fila.hilos} hilos)` : ''}${fila.vigia ? `  vigía ${fila.vigia}` : ''}  (compás ${fila.compas}, ${fila.fase || '?'})`);
    }
  }
})().catch((error) => { console.error(error); process.exit(1); });
