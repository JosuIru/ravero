/**
 * EL MOTOR COMO LIBRERÍA DE NODE (2026-09-17).
 *
 *   const { cargarMotor } = require('./scripts/motor/node/motor-node.js');
 *   const motor = await cargarMotor({ audioReal: true });
 *   await motor.preparar('house');
 *   const cancion = motor.componer({ genero: 'house', semilla: 20260709, compases: 32, completa: true });
 *   fs.writeFileSync('house.mid', await motor.aMidi());
 *   for (const archivo of await motor.renderizar(cancion)) fs.writeFileSync(`${archivo.clave}.wav`, archivo.wav);
 *
 * Carga el perfil `motor` (dist/motor/perfil-motor.json + stubs) script a script en el contexto
 * global de ESTE proceso, como hace el navegador con cada <script>. Es global por diseño del motor
 * (window.*): un proceso, un motor. Para varias canciones en paralelo, varios procesos.
 *
 * `audioReal: true` usa node-web-audio-api (Node ≥ 22) y entonces `renderizar` devuelve WAV de
 * verdad, con los bancos decodificados y los worklets. Sin ella, compone igual (MIDI, JSON) pero
 * el render sale mudo. La composición es la misma que en el navegador nota a nota: misma semilla,
 * misma canción (verificado con el espía de tiradas, house completa 42e291e5).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const repo = path.resolve(__dirname, '..', '..', '..');
const { instalarEntorno } = require('./entorno-node.js');

let motorCargado = null;

async function cargarMotor(opciones = {}) {
  if (motorCargado) return motorCargado;
  const silencioso = opciones.silencioso !== false;
  const entorno = instalarEntorno({ repo, silencioso, audioReal: Boolean(opciones.audioReal) });
  const perfil = JSON.parse(fs.readFileSync(path.join(repo, 'dist', 'motor', 'perfil-motor.json'), 'utf8'));
  const scripts = ['dist/motor/stubs-interfaz.js', ...perfil.dentro];
  const erroresDeCarga = [];
  for (const ruta of scripts) {
    let codigo;
    try { codigo = fs.readFileSync(path.join(repo, ruta), 'utf8'); } catch (error) { erroresDeCarga.push({ ruta, error: `no existe (${error.message})` }); continue; }
    try { vm.runInThisContext(codigo, { filename: ruta }); } catch (error) { erroresDeCarga.push({ ruta, error: String(error && error.message || error).slice(0, 140) }); }
  }
  const ventana = globalThis;
  if (typeof ventana.Motor !== 'object' || typeof ventana.state !== 'object') {
    throw new Error(`el perfil no dejó Motor/state cargados (${erroresDeCarga.length} scripts con error)`);
  }
  // Los inits enganchados a DOMContentLoaded/load (y el timer que crea las pistas del arreglo).
  await entorno.dispararEventosDeCarga();

  async function preparar(genero, opcionesPreparar) {
    try { ventana.scheduleModelLoad?.flushNow?.(); } catch (_error) { /* política móvil: sin flush */ }
    return ventana.Motor.preparar(genero, { tiempoMaximoMs: 60000, ...(opcionesPreparar || {}) });
  }

  // UNA CANCIÓN POR PROCESO (medido 2026-09-18): el motor vive en el ámbito global, y componer una
  // segunda canción aquí arrastra la receta, la fase y el plan de la primera —175 campos del estado
  // distintos, otra cara y otro tempo—. No se bloquea (para una prueba rápida vale), pero se avisa:
  // el silencio aquí sería un bug de reproducibilidad en casa de quien use la librería. Para varias
  // canciones: `taller.js` (un proceso por pieza) o un proceso por canción.
  let cancionesCompuestas = 0;
  function componer(peticion) {
    cancionesCompuestas += 1;
    if (cancionesCompuestas === 2) {
      console.warn('[ravero-motor] Segunda canción en el MISMO proceso: no será la que saldría en un proceso limpio'
        + ' (la receta y el plan de la anterior siguen en el estado). Usa taller.js (un proceso por pieza).');
    }
    const cancion = ventana.Motor.componer(peticion);
    if (cancionesCompuestas > 1) cancion.avisoDeProceso = 'segunda o posterior canción en este proceso: no reproducible';
    return cancion;
  }

  /** El arrangement recién compuesto como Standard MIDI File (Buffer). */
  async function aMidi() {
    const blob = ventana.Motor.aMidi();
    return Buffer.from(await blob.arrayBuffer());
  }

  /**
   * Render offline de la canción compuesta: máster y, con `stems: true`, una pista por stem.
   * Mismo camino y misma siembra que el CLI de Chrome (scripts/motor/componer.js): la canción tal
   * cual (componer:false), faders grabados por compás, y el azar de las voces resembrado desde la
   * semilla justo antes del bucle de pasos.
   */
  async function renderizar(cancion, opcionesRender = {}) {
    if (typeof ventana.exportarCancionOffline !== 'function' || typeof ventana.audioBufferToWav !== 'function') {
      throw new Error('el perfil no trae exportarCancionOffline/audioBufferToWav');
    }
    if (!entorno.audioReal) throw new Error(`sin audio real: ${entorno.motivoSinAudioReal}`);
    ventana.state.playing = false;
    const marcar = (etiqueta) => { try { ventana.__trazaVoces && ventana.__trazaVoces.marca(etiqueta); } catch (_e) { /* sin traza */ } };
    marcar('antes del export');
    const sembrarAzarDelRender = () => {
      let estadoAzar = ((Number(cancion.semilla) || 0) ^ 0x2545F491) >>> 0;
      Math.random = function azarDelRender() {
        estadoAzar |= 0; estadoAzar = (estadoAzar + 0x6D2B79F5) | 0;
        let mezcla = Math.imul(estadoAzar ^ (estadoAzar >>> 15), 1 | estadoAzar);
        mezcla = (mezcla + Math.imul(mezcla ^ (mezcla >>> 7), 61 | mezcla)) ^ mezcla;
        return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
      };
    };
    const segundos = Number(opcionesRender.segundos)
      || Math.max(5, Math.ceil(cancion.compases * 4 * (60 / (Number(cancion.tempo) || 120))) + 2);
    const informe = await ventana.exportarCancionOffline({
      segundos, stems: Boolean(opcionesRender.stems), componer: false, download: false, conservarBuffers: true,
      fadersPorCompas: cancion.fadersPorCompas, antesDelGrafo: () => { marcar('antesDelGrafo'); sembrarAzarDelRender(); }, antesDeComponer: () => { marcar('antesDeComponer'); sembrarAzarDelRender(); },
      sampleRate: opcionesRender.sampleRate, soloPista: opcionesRender.soloPista || '', soloEsGrupo: Boolean(opcionesRender.soloEsGrupo),
    });
    if (!informe || informe.error) throw new Error(`render offline: ${informe ? informe.error : 'sin informe'}`);
    const archivos = [];
    for (const archivo of informe.archivos || []) {
      const wav = ventana.audioBufferToWav(archivo.buffer);
      const bytes = wav instanceof Blob ? Buffer.from(await wav.arrayBuffer()) : Buffer.from(wav instanceof ArrayBuffer ? wav : (wav.buffer || wav));
      archivos.push({ clave: archivo.clave, pico: archivo.pico, rms: archivo.rms, mudo: archivo.mudo, wav: bytes, segundos });
    }
    return archivos;
  }

  motorCargado = { Motor: ventana.Motor, ventana, entorno, erroresDeCarga, preparar, componer, aMidi, renderizar, generos: () => ventana.Motor.generos(), version: ventana.Motor.VERSION };
  return motorCargado;
}

module.exports = { cargarMotor, repo };
