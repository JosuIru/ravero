/**
 * TALLER — una canción por proceso, varias a la vez (2026-09-18).
 *
 * El motor vive en el ámbito global del proceso (window.*), así que UN proceso compone UNA canción:
 * medido, componer celtic después de house en el mismo proceso da otra canción (la receta, la fase
 * y el plan de la anterior siguen en el estado: 175 campos distintos). Para un servicio, un lote o
 * un juego que pide varias piezas, el taller lanza un proceso hijo por canción con la CLI y
 * devuelve el resultado ya leído. Es lo mismo que hace el CLI de Anarkopia, empaquetado.
 *
 *   const { componerPiezas } = require('ravero-motor/scripts/motor/node/taller.js');
 *   const piezas = await componerPiezas([
 *     { genero: 'house', semilla: 1, compases: 32, midi: true },
 *     { genero: 'celtic', semilla: 7, compases: 24, wav: true },
 *   ], { paralelo: 2, assets: '/ruta/assets' });
 *   piezas[0].cancion.huella.hash; piezas[0].midi; piezas[1].wav;
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const CLI = path.join(__dirname, 'componer-node.js');

function ejecutar(args, opciones) {
  return new Promise((resolver, rechazar) => {
    execFile(process.execPath, ['--no-warnings', CLI, ...args], opciones, (error, salida, errores) => {
      if (error) rechazar(new Error(`${error.message}\n${String(errores || '').slice(-400)}`));
      else resolver(String(salida));
    });
  });
}

/** Una pieza: {genero, cara, semilla, compases, parrilla, midi, wav, stems}. Devuelve {cancion, midi, wav, stems, registro}. */
async function componerPieza(pieza, opciones = {}) {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'ravero-motor-'));
  try {
    const base = path.join(carpeta, 'pieza');
    const args = [`--genero=${pieza.genero}`, `--semilla=${pieza.semilla ?? ''}`, `--compases=${pieza.compases || 32}`, `--json=${base}.json`];
    if (pieza.cara) args.push(`--cara=${pieza.cara}`);
    if (pieza.parrilla) args.push('--parrilla');
    if (pieza.midi) args.push(`--out=${base}.mid`);
    if (pieza.wav || pieza.stems) args.push(`--wav=${base}.wav`);
    if (pieza.stems) args.push(`--stems=${base}-stems`);
    if (opciones.assets) args.push(`--assets=${opciones.assets}`);
    if (opciones.knobs) args.push(`--knobs=${JSON.stringify(opciones.knobs)}`);
    const registro = await ejecutar(args, {
      cwd: opciones.cwd || path.join(__dirname, '..', '..', '..'),
      maxBuffer: 16 * 1024 * 1024,
      timeout: Number(opciones.tiempoMaximoMs) || 0,
      env: { ...process.env, ...(opciones.assets ? { RAVERO_ASSETS: opciones.assets } : {}) },
    });
    const resultado = { cancion: JSON.parse(fs.readFileSync(`${base}.json`, 'utf8')), registro };
    if (pieza.midi) resultado.midi = fs.readFileSync(`${base}.mid`);
    if (pieza.wav) resultado.wav = fs.readFileSync(`${base}.wav`);
    if (pieza.stems) {
      resultado.stems = {};
      for (const archivo of fs.readdirSync(`${base}-stems`)) resultado.stems[path.basename(archivo, '.wav')] = fs.readFileSync(path.join(`${base}-stems`, archivo));
    }
    return resultado;
  } finally {
    try { fs.rmSync(carpeta, { recursive: true, force: true }); } catch (_e) { /* carpeta temporal */ }
  }
}

/** Varias piezas, `paralelo` procesos a la vez (por defecto la mitad de los núcleos). */
async function componerPiezas(piezas, opciones = {}) {
  const enParalelo = Math.max(1, Number(opciones.paralelo) || Math.max(1, Math.floor(os.cpus().length / 2)));
  const resultados = new Array(piezas.length);
  let siguiente = 0;
  const trabajador = async () => {
    while (siguiente < piezas.length) {
      const indice = siguiente;
      siguiente += 1;
      resultados[indice] = await componerPieza(piezas[indice], opciones);
      if (typeof opciones.alTerminar === 'function') opciones.alTerminar(indice, resultados[indice]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(enParalelo, piezas.length) }, trabajador));
  return resultados;
}

module.exports = { componerPieza, componerPiezas };
