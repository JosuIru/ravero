#!/usr/bin/env node
/**
 * EMPAQUETAR EL MOTOR COMO LIBRERÍA DE NODE — `ravero-motor` (2026-09-18).
 *
 * Deja en dist/paquete/ravero-motor/ un paquete npm instalable que MIRA COMO EL REPO (mismas rutas
 * relativas: src/**, app.js, dist/motor/*, scripts/motor/node/*, assets/models…), así el motor y su
 * entorno de Node no cambian ni una línea entre el repo y el paquete. Dentro va lo que el motor lee del
 * disco para componer (censado con RAVERO_TRAZA_FETCH): los 868 scripts del perfil, los stubs, el DOM
 * mínimo, los modelos n-gram, los manifests de bancos, las atmósferas y los worklets. Los SAMPLES
 * (≈1 GB) no viajan: `ravero-motor bancos` los descarga de la web publicada a una carpeta que se pasa
 * con RAVERO_ASSETS; `bancos-lista.json` (sacado del árbol publicado en web-deploy/) dice cuáles hay.
 *
 * Uso: node scripts/motor/build-paquete.js   (antes: npm run motor:build, para que dist/motor esté al día)
 *      Se niega a empaquetar si `scripts/motor/node/prueba.js` falla (--sin-prueba lo salta).
 * Después:  cd dist/paquete/ravero-motor && npm install --omit=dev && npx ravero-motor --generos
 */
'use strict';
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const salida = path.join(repo, 'dist', 'paquete', 'ravero-motor');
const perfil = JSON.parse(fs.readFileSync(path.join(repo, 'dist', 'motor', 'perfil-motor.json'), 'utf8'));
// La versión del paquete ES la del motor (src/motor/motor.js): es el contrato de "misma semilla,
// misma canción". El package.json del repo versiona la app, que va por otro camino.
const versionMotor = (fs.readFileSync(path.join(repo, 'src', 'motor', 'motor.js'), 'utf8')
  .match(/const VERSION = '([^']+)'/) || ['', '0.0.0'])[1];

// EL CONTRATO ANTES DE EMPAQUETAR (2026-09-29): el 18-09 se publicó la 0.2.0 con sus huellas y el motor
// siguió moviendo notas sin subir la versión; el 29-09 la prueba del paquete fallaba 3/3 y nadie lo
// sabía, porque no corre en `npm run check` (allí obligaría a subir versión en cada commit de
// composición). Donde importa es aquí: no se empaqueta una versión que no compone lo que promete.
if (!process.argv.includes('--sin-prueba')) {
  const { spawnSync } = require('child_process');
  const prueba = spawnSync(process.execPath, [path.join(repo, 'scripts', 'motor', 'node', 'prueba.js')], { cwd: repo, encoding: 'utf8' });
  if (prueba.status !== 0) {
    console.error(`✗ No se empaqueta ravero-motor ${versionMotor}: el motor no compone lo que dicen sus huellas.\n${(prueba.stdout || '') + (prueba.stderr || '')}`
      + '  Sube la versión MENOR en src/motor/motor.js y regenera: node scripts/motor/node/prueba.js --update');
    process.exit(1);
  }
}

fs.rmSync(salida, { recursive: true, force: true });
fs.mkdirSync(salida, { recursive: true });

let bytes = 0;
const copiar = (relativa) => {
  const origen = path.join(repo, relativa);
  if (!fs.existsSync(origen)) return false;
  const destino = path.join(salida, relativa);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.copyFileSync(origen, destino);
  bytes += fs.statSync(origen).size;
  return true;
};
const copiarCarpeta = (relativa, filtro = () => true) => {
  const origen = path.join(repo, relativa);
  if (!fs.existsSync(origen)) return 0;
  let n = 0;
  for (const nombre of fs.readdirSync(origen)) {
    const ruta = path.join(relativa, nombre);
    if (fs.statSync(path.join(repo, ruta)).isDirectory()) n += copiarCarpeta(ruta, filtro);
    else if (filtro(ruta) && copiar(ruta)) n += 1;
  }
  return n;
};

// 1) El motor: los scripts del perfil (en su ruta) + lo generado.
let scripts = 0;
for (const ruta of perfil.dentro) if (copiar(ruta)) scripts += 1;
for (const ruta of ['dist/motor/stubs-interfaz.js', 'dist/motor/dom-minimo.html', 'dist/motor/dom-minimo-ids.json', 'dist/motor/perfil-motor.json', 'dist/motor/acoplamiento.json']) copiar(ruta);
// 2) El entorno de Node y la CLI.
for (const ruta of ['scripts/motor/node/entorno-node.js', 'scripts/motor/node/motor-node.js', 'scripts/motor/node/componer-node.js', 'scripts/motor/node/bancos.js', 'scripts/motor/node/taller.js', 'scripts/motor/node/prueba.js', 'scripts/motor/node/huellas-esperadas.json', 'scripts/motor/traza-voces.js']) copiar(ruta);
// 3) Datos que el motor lee del disco (censo con RAVERO_TRAZA_FETCH, 2026-09-18).
copiarCarpeta('assets/models', (r) => /\.json$/.test(r));
copiar('assets/training/guitar-voicings.json');
copiarCarpeta('assets/multisamples', (r) => /^assets\/multisamples\/[^/]+\.json$/.test(r));
copiarCarpeta('assets/atmosphere', (r) => /\.(mp3|ogg|wav)$/.test(r));
copiarCarpeta('audio-worklet');
// 4) Licencias y créditos: van SIEMPRE con el código.
for (const ruta of ['LICENSE', 'NOTICE.md', 'THIRD_PARTY_NOTICES.md', 'TRADEMARKS.md']) copiar(ruta);

// 5) Lista de bancos publicados (el árbol de web-deploy/, ya sin material bloqueado por licencia).
const raizPublicada = path.join(repo, 'web-deploy', 'assets', 'multisamples');
const archivosPublicados = [];
const recorrer = (carpeta) => {
  for (const nombre of fs.readdirSync(carpeta)) {
    const ruta = path.join(carpeta, nombre);
    if (fs.statSync(ruta).isDirectory()) recorrer(ruta);
    else if (/\.(flac|wav|ogg|mp3)$/i.test(nombre)) archivosPublicados.push(path.relative(path.join(repo, 'web-deploy', 'assets'), ruta).split(path.sep).join('/'));
  }
};
if (fs.existsSync(raizPublicada)) recorrer(raizPublicada);
fs.writeFileSync(path.join(salida, 'bancos-lista.json'), JSON.stringify({ generado: new Date().toISOString().slice(0, 10), origen: 'web-deploy/assets (FLAC, sin material bloqueado por licencia)', archivos: archivosPublicados.sort() }, null, 0));

// 6) El `bin` tiene que ser ejecutable: npm crea el enlace pero no arregla los permisos del origen.
fs.chmodSync(path.join(salida, 'scripts', 'motor', 'node', 'componer-node.js'), 0o755);

// 7) package.json del paquete.
const paquete = {
  name: 'ravero-motor',
  version: versionMotor,
  description: 'El compositor de Ravero como librería de Node: compone canciones enteras por género, cara y semilla (reproducibles) y las saca en MIDI, JSON y WAV.',
  license: 'SEE LICENSE IN LICENSE',
  main: 'scripts/motor/node/motor-node.js',
  bin: { 'ravero-motor': 'scripts/motor/node/componer-node.js' },
  engines: { node: '>=18' },
  optionalDependencies: { 'node-web-audio-api': '^2.2.0' },
  scripts: { test: 'node --no-warnings scripts/motor/node/prueba.js' },
  keywords: ['música', 'generativa', 'midi', 'web-audio', 'compositor'],
};
fs.writeFileSync(path.join(salida, 'package.json'), JSON.stringify(paquete, null, 2) + '\n');
fs.writeFileSync(path.join(salida, 'README.md'), `# ravero-motor

El compositor de Ravero como librería de Node. Compone canciones enteras por **género**, **cara** y
**semilla**: misma semilla, misma canción, en la app, en el navegador y aquí, nota a nota.

## Instalar

\`\`\`sh
npm install                 # trae node-web-audio-api (opcional: solo para renderizar WAV)
npx ravero-motor --generos  # catálogo: id, tempo y caras de cada género
\`\`\`

Node ≥ 18 compone y saca MIDI/JSON. **Renderizar WAV pide Node ≥ 22.12** (node-web-audio-api).

## Bancos de samples (≈1 GB, aparte)

Sin ellos compone igual, pero los instrumentos de muestras suenan con sintetizadores de reserva.

\`\`\`sh
npx ravero-motor bancos --destino=./assets            # todo lo publicado (FLAC)
npx ravero-motor bancos --destino=./assets --solo=drumkit-club,piano-iowa
export RAVERO_ASSETS=$PWD/assets
\`\`\`

## CLI

\`\`\`sh
npx ravero-motor --genero=house --semilla=20260709 --compases=32 --out=house.mid --json=house.json
npx ravero-motor --genero=celtic --cara=zortziko --semilla=7 --compases=24 --wav=celtic.wav --stems=celtic-stems
\`\`\`

## API

\`\`\`js
const { cargarMotor } = require('ravero-motor');
const motor = await cargarMotor({ audioReal: true, assets: '/ruta/a/assets' }); // un motor por proceso
await motor.preparar('house');
const cancion = motor.componer({ genero: 'house', semilla: 20260709, compases: 32, completa: true });
fs.writeFileSync('house.mid', await motor.aMidi());
for (const a of await motor.renderizar(cancion, { stems: true })) fs.writeFileSync(\`\${a.clave}.wav\`, a.wav);
\`\`\`

\`cancion\` trae \`pistas[]\` (id, instrumento, generador, notas en pasos de 1/16), \`tempo\`, \`cara\`,
\`escala\`, \`fadersPorCompas\` (volúmenes y ajustes por compás, para reproducirla tal cual) y \`huella\`.

## Varias canciones: un proceso por pieza

El motor vive en el ámbito global del proceso, así que **un proceso compone una canción**: la segunda
en el mismo proceso hereda la receta y el plan de la primera (medido: otra cara, otro tempo). El
taller lo hace por ti, con varios procesos a la vez:

\`\`\`js
const { componerPiezas } = require('ravero-motor/scripts/motor/node/taller.js');
const piezas = await componerPiezas([
  { genero: 'house', semilla: 1, compases: 32, midi: true },
  { genero: 'celtic', semilla: 7, compases: 24, wav: true },
], { paralelo: 2, assets: process.env.RAVERO_ASSETS });
\`\`\`

## Comprobar que compone lo de siempre

\`\`\`sh
npm test   # compone 3 géneros con semilla fija y compara la huella con huellas-esperadas.json
\`\`\`

## Límites, sin adornar

- Una canción por proceso (ver el taller). \`cargarMotor\` avisa por consola si compones una segunda.
- Misma semilla = misma canción **para la misma versión MAYOR.MENOR**. Un cambio que mueva una nota
  sube la MENOR: si la semilla es un asset (una pieza de un juego), fija la versión en package.json.
- El WAV de Node sigue la misma música que el del navegador (envolventes 0,91), no es idéntico: los
  bancos FLAC decodifican con pequeñas diferencias y hay un puñado de golpes de más en Chrome.

## Licencias

Código: ver LICENSE. Bancos: CC0 y libres, atribuciones en THIRD_PARTY_NOTICES.md y NOTICE.md.
`);

console.log(`ravero-motor ${versionMotor}: ${scripts}/${perfil.dentro.length} scripts, ${archivosPublicados.length} bancos en lista, ${(bytes / 1048576).toFixed(1)} MB → ${path.relative(repo, salida)}`);
