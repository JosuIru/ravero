/**
 * CONTROL DE GUARDIANES — ¿el guardián caza el defecto que dice vigilar? (2026-09-22)
 * ================================================================================================
 * Un guardián que nunca se ha visto fallar puede no guardar nada: de 123 scripts de validate/ y
 * audit/, solo 6 sembraban el defecto que vigilan. Aquí, para cada guardián de la tabla:
 *
 *   1. se copia el código (src, scripts, app.js, index.html, package.json, dist/motor) a una
 *      carpeta temporal — el árbol real no se toca nunca, y aquí suele haber otra sesión en él;
 *   2. el guardián tiene que salir LIMPIO en la copia intacta (si no, el control no vale);
 *   3. se siembra su defecto con un par de líneas y tiene que salir ROJO;
 *   4. se restaura el archivo sembrado antes del siguiente.
 *
 * Aquí viven las siembras GENÉRICAS de código; las de dominio (tablas de género, caras, atril…)
 * están en control-de-guardianes-siembras.js. Guardián nuevo en `npm run check` → siembra nueva.
 *
 *   node scripts/audit/control-de-guardianes.js                 # todos los de la tabla
 *   node scripts/audit/control-de-guardianes.js --solo=check:catchmudos,check:reads
 *   node scripts/audit/control-de-guardianes.js --tabla=mis-siembras.js --solo=check:atril
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const A_COPIAR = ['src', 'scripts', 'app.js', 'index.html', 'package.json', 'dist/motor', '.eslintrc.json', 'eslint.config.js', 'eslint.config.mjs'];
const A_ENLAZAR = ['node_modules'];
// Los manifests de los bancos (≈1 MB) sí, los samples (11 GB) no: clamp, material y zonepick
// cruzan tablas contra los manifests, no contra el audio.
const MANIFESTS = 'assets/multisamples';
// Archivo sembrado por defecto: pequeño, cargado por index.html y dentro del perfil `motor`.
const SEMBRADO = 'src/autodj/fuerte-es-acorde.js';

const alFinal = (lineas) => ({ archivo: SEMBRADO, cambio: (texto) => `${texto}\n${lineas}\n` });
const funcionLarga = (nombre, lineas) => `function ${nombre}() {\n  let total = 0;\n${Array.from({ length: lineas }, (unused, indice) => `  total += ${indice};`).join('\n')}\n  return total;\n}`;
const cuerpoGemelo = (nombre) => `function ${nombre}(lista) {\n  const vistos = new Set();\n  const salida = [];\n  for (const elemento of lista) {\n    if (vistos.has(elemento)) continue;\n    vistos.add(elemento);\n    salida.push(elemento * 3 + 1);\n  }\n  salida.sort((a, b) => a - b);\n  return salida.filter((valor) => valor % 7 !== 0);\n}`;

// guardián (alias de package.json) → siembra(s). Cada siembra es { archivo, cambio(texto) }.
const TABLA = {
  ...require('./control-de-guardianes-siembras'),
  'check:duplicates': [{ archivo: 'app.js', cambio: (texto) => `${texto}\nfunction gradosParaJuzgarAfinacion() { return null; }\n` }],
  'check:globalsnuevos': [alFinal('window.SemillaDelControlDeGuardianes = { activo: true };')],
  'check:rejilla16': [alFinal('const semillaDeLaRejilla = (window.STEPS || 16) % 16 === 0 ? 16 : 0;')],
  'check:knobsmuertos': [alFinal('// Para apagarlo: window.SEMILLA_KNOB_FANTASMA = false')],
  'check:catchmudos': [alFinal('function semillaCatchMudo() { try { JSON.parse("x"); } catch (error) {} }\nwindow.semillaCatchMudo = semillaCatchMudo;')],
  'check:mudas': [alFinal('window.semillaImplementacionMuda = function semillaImplementacionMuda(valor) { return valor * 2; };')],
  'check:dead-calls': [alFinal('function semillaLlamadaMuerta() { if (typeof funcionSemillaQueNoExiste === "function") funcionSemillaQueNoExiste(); }')],
  'check:undefined': [alFinal('function semillaLlamaAlVacio() { return funcionSemillaInexistenteDos(3); }')],
  'check:reads': [alFinal('function semillaLeeAlVacio() { "use strict"; return variableSemillaInexistente + 1; }')],
  'check:statehuerfano': [alFinal('function semillaEstadoHuerfano() { return window.state.campoSemillaQueNadieEscribe; }')],
  'check:cuerposgemelos': [
    alFinal(cuerpoGemelo('semillaGemelaUno')),
    { archivo: 'src/music/escala-canonica.js', cambio: (texto) => `${texto}\n${cuerpoGemelo('semillaGemelaDos')}\n` },
  ],
  'check:guards': [alFinal('function semillaGuardImposible() { if (!window.state.campoSemillaGuardImposible) return; return 1; }')],
  'check:writers': [alFinal('function semillaEscritor() { window.state.autoComposerGenre = "rock"; }')],
  'check:faderusuario': [alFinal('function semillaPisaFader(pista) { window.state.channels[pista].volume = 0.2; }')],
  'check:tamano': [alFinal(Array.from({ length: 400 }, (unused, indice) => `window.__semillaRelleno${indice % 3} = ${indice};`).join('\n'))],
  'check:tamanofunciones': [alFinal(funcionLarga('semillaFuncionMonstruo', 420))],
  // Una pasada nueva que sube alturas al final del embudo, después del registro negociado: tiene que salir
  // como pasada sin declarar y como escritor de alturas tardío.
  'check:cadenaacabado': [{ archivo: 'src/autodj/refresh-managed-clip-midi.js', cambio: (texto) => texto.replace('    if (resultado && clip && window.RubatoNarrativo) {', '    if (resultado && clip) { (clip.midiClip?.notes || []).forEach((semilla) => { semilla.pitch += 1; }); }\n    if (resultado && clip && window.RubatoNarrativo) {') }],
  'check:motorpuro': [alFinal('function semillaTocaElDom() { return document.title + localStorage.getItem("x"); }')],
  // index.html a mano, sin pasar por el manifest: el bundler y el guardián de orden dejarían de ver lo mismo.
  'check:script-manifest': [{ archivo: 'index.html', cambio: (texto) => texto.replace('<script src="src/autodj/fuerte-es-acorde.js"></script>', '<script src="src/autodj/fuerte-es-acorde.js"></script>\n    <script src="src/autodj/semilla-a-mano.js"></script>') }],
  'check:load-order': [{ archivo: 'src/autodj/semilla-que-nadie-carga.js', cambio: () => 'window.semillaQueNadieCarga = function semillaQueNadieCarga() { return 1; };\n' }],
  'lint:errors': [alFinal('const semillaClaveDuplicada = { tono: 1, tono: 2 };')],
};

// Los que no se siembran desde fuera, y por qué. Se listan en cada pasada para que "no tiene siembra"
// sea una decisión escrita y no un olvido.
const SIN_SIEMBRA_EXTERNA = {
  'check:forma': 'control negativo INTERNO (FORMA_POR_SECCIONES=false); desde la tabla no se siembra: el motor repara la banda de un verso',
  'check:instrumentos': 'control negativo INTERNO (5 casos rotos en cada pasada)',
  'check:varasciegas': 'lista el código con git ls-files: la copia no es un repositorio',
  'check:cuerposextraidos': 'compara contra el original en git (296313a9): la copia no es un repositorio',
  'check:bancosgit': 'pregunta a git qué bancos están versionados: la copia no es un repositorio',
  'check:creditos': 'genera los créditos desde git: la copia no es un repositorio',
  'check:recorte': 'analiza el AUDIO de los bancos (11 GB), que la copia no lleva',
  'check:canales': 'lee capturas de reportes/*-snapshots de menos de 7 días; sin ellas sale 0 sea cual sea el código',
};

function argOf(nombre, porDefecto) {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hit ? hit.slice(nombre.length + 3) : porDefecto;
}

function prepararCopia() {
  const destino = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'control-guardianes-'));
  for (const relativo of A_COPIAR) {
    const origen = path.join(RAIZ, relativo);
    if (!fs.existsSync(origen)) continue;
    fs.mkdirSync(path.dirname(path.join(destino, relativo)), { recursive: true });
    fs.cpSync(origen, path.join(destino, relativo), { recursive: true, filter: (ruta) => !ruta.includes(`${path.sep}reportes${path.sep}`) });
  }
  fs.mkdirSync(path.join(destino, MANIFESTS), { recursive: true });
  for (const nombre of fs.readdirSync(path.join(RAIZ, MANIFESTS)).filter((archivo) => archivo.endsWith('.json'))) {
    fs.copyFileSync(path.join(RAIZ, MANIFESTS, nombre), path.join(destino, MANIFESTS, nombre));
  }
  for (const relativo of A_ENLAZAR) fs.symlinkSync(path.join(RAIZ, relativo), path.join(destino, relativo));
  return destino;
}

function correr(copia, alias) {
  const comando = require(path.join(RAIZ, 'package.json')).scripts[alias];
  const resultado = spawnSync('bash', ['-c', comando], { cwd: copia, encoding: 'utf8', timeout: 180000, env: { ...process.env, PATH: `${path.join(copia, 'node_modules', '.bin')}:${process.env.PATH}` } });
  const salida = `${resultado.stdout || ''}${resultado.stderr || ''}`.trim().split('\n');
  return { codigo: resultado.status, ultima: salida.filter((linea) => /✗|✘|NUEV|error|ERROR|falla|excede|supera/i.test(linea))[0] || salida[salida.length - 1] || '' };
}

// --tabla=ruta.js: siembras extra (module.exports = { alias: [siembras] }) — para probarlas antes de pasarlas aquí.
if (argOf('tabla', '')) Object.assign(TABLA, require(path.resolve(argOf('tabla', ''))));
const pedidos = String(argOf('solo', '')).split(',').filter(Boolean);
const guardianes = Object.keys(TABLA).filter((alias) => !pedidos.length || pedidos.includes(alias));
const copia = prepararCopia();
let rotos = 0;
try {
  for (const alias of guardianes) {
    const limpio = correr(copia, alias);
    if (limpio.codigo !== 0) { rotos += 1; console.log(`? ${alias.padEnd(22)} ya sale rojo SIN siembra: no se puede controlar (${limpio.ultima.slice(0, 110)})`); continue; }
    const originales = TABLA[alias].map(({ archivo }) => {
      const ruta = path.join(copia, archivo);
      return { ruta, texto: fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : null };
    });
    // Una siembra que no cambia nada (el código que buscaba se retocó) daría "NO CAZA" y acusaría
    // al guardián: se dice lo que es, siembra rancia (2026-09-25: el pad de techno y un comentario
    // de house dejaron así a check:declared y check:padesbajo).
    const rancias = [];
    TABLA[alias].forEach(({ archivo, cambio }, indice) => {
      fs.mkdirSync(path.dirname(originales[indice].ruta), { recursive: true });
      const textoSembrado = cambio(originales[indice].texto || '');
      if (textoSembrado === (originales[indice].texto || '')) rancias.push(archivo);
      fs.writeFileSync(originales[indice].ruta, textoSembrado);
    });
    if (rancias.length) {
      for (const { ruta, texto } of originales) { if (texto === null) fs.rmSync(ruta, { force: true }); else fs.writeFileSync(ruta, texto); }
      rotos += 1;
      console.log(`✗ ${alias.padEnd(22)} SIEMBRA RANCIA: no cambió nada en ${rancias.join(', ')} — el código que buscaba ya no está así; actualiza la siembra`);
      continue;
    }
    const sembrado = correr(copia, alias);
    for (const { ruta, texto } of originales) { if (texto === null) fs.rmSync(ruta, { force: true }); else fs.writeFileSync(ruta, texto); }
    const caza = sembrado.codigo !== 0;
    if (!caza) rotos += 1;
    console.log(`${caza ? '✓' : '✗'} ${alias.padEnd(22)} ${caza ? `caza la siembra → ${sembrado.ultima.slice(0, 110)}` : 'NO CAZA SU DEFECTO: sale limpio con la siembra dentro'}`);
  }
} finally { fs.rmSync(copia, { recursive: true, force: true }); }
// Guardianes de `npm run check` sin siembra ni motivo escrito: un guardián nuevo entra aquí solo.
const scriptsDelPaquete = require(path.join(RAIZ, 'package.json')).scripts;
const sinCubrir = scriptsDelPaquete.check.split('&&').map((paso) => paso.trim().replace(/^npm run (-s )?/, '').split(' ')[0])
  .filter((alias) => /^(check:|lint:)/.test(alias) && !TABLA[alias] && !SIN_SIEMBRA_EXTERNA[alias]);
if (!pedidos.length && sinCubrir.length) console.log(`! sin control negativo (ni siembra ni motivo): ${sinCubrir.join(' ')}`);
if (!pedidos.length) for (const [alias, motivo] of Object.entries(SIN_SIEMBRA_EXTERNA)) console.log(`· ${alias.padEnd(22)} sin siembra externa: ${motivo}`);
console.log(`\ncontrol de guardianes: ${guardianes.length - rotos}/${guardianes.length} cazan el defecto que vigilan`);
process.exit(rotos ? 1 : 0);
