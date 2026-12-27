#!/usr/bin/env node
/**
 * MEDIR EL MATERIAL DE LOS INSTRUMENTOS — rellena MATERIAL en src/config/fichas-de-instrumento.js.
 * ============================================================================
 * Por cada banco real (INSTRUMENT_REAL_SAMPLER_BANKS): rango muestreado del manifest, cuántas
 * muestras existen en disco y cuántas traen bucle, si es pulsado, duración mediana y ATAQUE
 * medido sobre la señal (ms desde el inicio del archivo hasta el 50 % y el 70 % del pico), que
 * es lo que se oye cuando el sampler dispara la muestra desde su principio.
 *
 * Por qué medir y no declarar: el 09-11 el violín solista de celta "no llegaba a oírse" en las
 * notas cortas — su arco tarda 159 ms en llegar a media potencia — y la tabla de emisión de la
 * sección de metales daba para la trompa con swell un número que no se había medido sobre sus
 * muestras. Un ataque declarado a mano se queda viejo en cuanto cambia el banco.
 *
 * Toma hasta 5 muestras repartidas por el registro (capa media si hay capas). Usa ffmpeg.
 * Uso: node scripts/build/medir-material-instrumentos.js [--solo banco1,banco2]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_FICHAS = path.join(RAIZ, 'src/config/fichas-de-instrumento.js');
const argSolo = process.argv.indexOf('--solo');
const soloEstos = argSolo > 0 ? new Set(String(process.argv[argSolo + 1] || '').split(',')) : null;

const sandbox = { console: { log() {}, warn() {} } };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src/config/instruments-real.js'), 'utf8'), sandbox);
const bancos = sandbox.INSTRUMENT_REAL_SAMPLER_BANKS || {};

const mediana = (valores) => {
  const ordenados = valores.slice().sort((a, b) => a - b);
  return ordenados.length ? ordenados[Math.floor(ordenados.length / 2)] : null;
};

function medirAtaque(rutaMuestra) {
  const FRECUENCIA = 22050;
  let crudo;
  try {
    crudo = execFileSync('ffmpeg', ['-v', 'error', '-i', rutaMuestra, '-ac', '1', '-ar', String(FRECUENCIA), '-f', 'f32le', '-'], { maxBuffer: 256 * 1024 * 1024 });
  } catch (error) { return null; }
  const senal = new Float32Array(crudo.buffer, crudo.byteOffset, Math.floor(crudo.length / 4));
  if (senal.length < 1000) return null;
  const VENTANA = Math.round(FRECUENCIA * 0.01);   // envolvente en ventanas de 10 ms
  const envolvente = [];
  for (let inicio = 0; inicio + VENTANA <= senal.length; inicio += VENTANA) {
    let maximo = 0;
    for (let i = inicio; i < inicio + VENTANA; i += 1) maximo = Math.max(maximo, Math.abs(senal[i]));
    envolvente.push(maximo);
  }
  const pico = Math.max(...envolvente);
  if (!(pico > 0)) return null;
  const hasta = (fraccion) => envolvente.findIndex((valor) => valor >= fraccion * pico) * 10;
  return { ataque50: hasta(0.5), ataque70: hasta(0.7), duracion: senal.length / FRECUENCIA };
}

const material = {};
for (const [banco, spec] of Object.entries(bancos)) {
  if (soloEstos && !soloEstos.has(banco)) continue;
  let archivos = [];
  try { archivos = JSON.parse(fs.readFileSync(path.join(RAIZ, spec.manifestUrl), 'utf8')).files || []; } catch (error) { archivos = []; }
  const presentes = archivos.filter((archivo) => archivo && archivo.file && fs.existsSync(path.join(RAIZ, archivo.file)));
  const alturas = presentes.map((archivo) => Number(archivo.midi)).filter(Number.isFinite);
  const capaMedia = presentes.filter((archivo) => /_mf|mf\./.test(archivo.file));
  const candidatas = (capaMedia.length ? capaMedia : presentes).slice().sort((a, b) => Number(a.midi) - Number(b.midi));
  const elegidas = candidatas.length <= 5 ? candidatas
    : [0, 1, 2, 3, 4].map((i) => candidatas[Math.round(i * (candidatas.length - 1) / 4)]);
  const medidas = elegidas.map((archivo) => medirAtaque(path.join(RAIZ, archivo.file))).filter(Boolean);
  material[banco] = {
    grave: alturas.length ? Math.min(...alturas) : null,
    agudo: alturas.length ? Math.max(...presentes.map((archivo) => Number(archivo.midiHigh ?? archivo.midi)).filter(Number.isFinite)) : null,
    muestras: presentes.length,
    declaradas: archivos.length,
    conBucle: presentes.filter((archivo) => Number.isFinite(Number(archivo.loopStart))).length,
    pulsado: spec.plucked === true,
    duracion: medidas.length ? +mediana(medidas.map((m) => m.duracion)).toFixed(2) : null,
    ataque50: medidas.length ? mediana(medidas.map((m) => m.ataque50)) : null,
    ataque70: medidas.length ? mediana(medidas.map((m) => m.ataque70)) : null,
  };
  process.stdout.write(`  ${banco.padEnd(26)} ${material[banco].muestras} muestras · ataque50 ${material[banco].ataque50} ms · ${material[banco].duracion} s\n`);
}

const fuente = fs.readFileSync(RUTA_FICHAS, 'utf8');
const inicio = fuente.indexOf('  // <material-generado>');
const fin = fuente.indexOf('  // </material-generado>');
if (inicio < 0 || fin < 0) { console.error('✗ no encuentro las marcas <material-generado> en fichas-de-instrumento.js'); process.exit(1); }
let previo = {};
if (soloEstos) {
  try {
    const bloque = fuente.slice(inicio, fin);
    previo = JSON.parse(bloque.slice(bloque.indexOf('{'), bloque.lastIndexOf('}') + 1).replace(/,\s*}$/, '}'));
  } catch (error) { previo = {}; }
}
const combinado = { ...previo, ...material };
const ordenado = Object.fromEntries(Object.keys(combinado).sort().map((clave) => [clave, combinado[clave]]));
const lineas = Object.entries(ordenado).map(([clave, valor]) => `    ${JSON.stringify(clave)}: ${JSON.stringify(valor)},`);
const bloqueNuevo = '  // <material-generado> — NO EDITAR: node scripts/build/medir-material-instrumentos.js\n'
  + '  const MATERIAL = {\n' + lineas.join('\n') + '\n  };\n';
fs.writeFileSync(RUTA_FICHAS, fuente.slice(0, inicio) + bloqueNuevo + fuente.slice(fin));
console.log(`\n✓ ${Object.keys(material).length} bancos medidos → src/config/fichas-de-instrumento.js`);
