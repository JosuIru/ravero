/**
 * CHECK EN PARALELO (2026-09-17)
 * ================================================================================================
 * `npm run check` encadenaba 76 guardianes con `&&`: uno detrás de otro, un `npm run` por paso
 * (arranque de npm incluido) y parándose en el primer rojo — así un fallo escondía los siguientes.
 * Este lanzador lee la MISMA cadena de package.json (la fuente de verdad sigue siendo "check"),
 * resuelve cada paso a su comando real y los corre en paralelo. Mismos scripts, mismos códigos de
 * salida: no cambia qué se vigila, solo cuánto se espera.
 *
 * Al final: todos los rojos juntos con su salida, y los pasos más lentos (para saber qué optimizar).
 *
 *   node scripts/check-paralelo.js                 # hilos = núcleos − 2
 *   node scripts/check-paralelo.js --hilos=4 --solo=check:reads,check:tamano
 *   node scripts/check-paralelo.js --script=check:quick
 */
'use strict';
const { spawn } = require('child_process');
const os = require('os');
const path = require('path');
const paquete = require('../package.json');

const RAIZ = path.resolve(__dirname, '..');
function argOf(nombre, porDefecto) {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hit ? hit.slice(nombre.length + 3) : porDefecto;
}
const SCRIPT_RAIZ = argOf('script', 'check');
const HILOS = Math.max(1, Number(argOf('hilos', Math.max(2, os.cpus().length - 2))));
const SOLO = String(argOf('solo', '')).split(',').filter(Boolean);

// "npm run -s check:x" → nombre del script; se aplana recursivamente (un check que llama a otros).
function aplanar(nombreScript, visitados = new Set()) {
  const comando = paquete.scripts[nombreScript];
  if (!comando) throw new Error(`no existe el script "${nombreScript}"`);
  if (visitados.has(nombreScript)) return [];
  visitados.add(nombreScript);
  const pasos = [];
  for (const trozo of comando.split('&&').map((s) => s.trim()).filter(Boolean)) {
    const llamada = trozo.match(/^npm run(?: -s)? ([^\s]+)$/);
    if (llamada && paquete.scripts[llamada[1]] && /&&/.test(paquete.scripts[llamada[1]])) pasos.push(...aplanar(llamada[1], visitados));
    else if (llamada) pasos.push({ nombre: llamada[1], comando: paquete.scripts[llamada[1]] });
    else pasos.push({ nombre: trozo.slice(0, 40), comando: trozo });
  }
  return pasos;
}

function correr(paso) {
  return new Promise((resolver) => {
    const inicio = Date.now();
    const hijo = spawn('bash', ['-c', paso.comando], {
      cwd: RAIZ,
      // node_modules/.bin en el PATH, como hace npm run.
      env: { ...process.env, PATH: `${path.join(RAIZ, 'node_modules', '.bin')}:${process.env.PATH}`, FORCE_COLOR: '0' },
    });
    let salida = '';
    hijo.stdout.on('data', (trozo) => { salida += trozo; });
    hijo.stderr.on('data', (trozo) => { salida += trozo; });
    hijo.on('close', (codigo) => resolver({ ...paso, codigo, segundos: (Date.now() - inicio) / 1000, salida }));
  });
}

(async () => {
  let pasos = aplanar(SCRIPT_RAIZ);
  if (SOLO.length) pasos = pasos.filter((paso) => SOLO.includes(paso.nombre));
  const inicio = Date.now();
  const resultados = [];
  const cola = pasos.slice();
  let hechos = 0;
  await Promise.all(Array.from({ length: Math.min(HILOS, cola.length) }, async () => {
    while (cola.length) {
      const resultado = await correr(cola.shift());
      resultados.push(resultado);
      hechos += 1;
      process.stdout.write(`\r[check] ${hechos}/${pasos.length} · ${resultado.codigo === 0 ? '✓' : '✗'} ${resultado.nombre.padEnd(30)}`);
    }
  }));
  const rojos = resultados.filter((resultado) => resultado.codigo !== 0);
  console.log(`\n\n${pasos.length} pasos en ${((Date.now() - inicio) / 1000).toFixed(1)} s con ${HILOS} hilos `
    + `(en serie habrían sido ${resultados.reduce((suma, r) => suma + r.segundos, 0).toFixed(1)} s)`);
  console.log('\nlos más lentos:');
  for (const resultado of resultados.slice().sort((a, b) => b.segundos - a.segundos).slice(0, 8)) {
    console.log(`  ${resultado.segundos.toFixed(1).padStart(6)} s  ${resultado.nombre}`);
  }
  for (const rojo of rojos) {
    console.log(`\n✗ ${rojo.nombre} (código ${rojo.codigo})\n${rojo.salida.trim().split('\n').slice(-25).join('\n')}`);
  }
  console.log(rojos.length ? `\n✗ ${rojos.length} guardián(es) en rojo: ${rojos.map((r) => r.nombre).join(', ')}` : '\n✓ todos en verde');
  process.exitCode = rojos.length ? 1 : 0;
})();
