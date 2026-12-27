#!/usr/bin/env node
/**
 * GUARDIÁN DE KNOBS MUERTOS — que la cabecera no prometa un interruptor que no existe
 * ============================================================================
 * Aquí casi todo se diagnostica apagando cosas: "pon `window.KICK_RUMBLE_ENABLED = false`
 * y mira si sigue petardeando". Ese método depende de que el knob que anuncia la cabecera
 * EXISTA de verdad. Cuando no existe, el experimento devuelve "no cambia nada" y se lee
 * como "esa capa no era" — un descarte FALSO, que es peor que no medir: cierra una
 * hipótesis correcta. Ya ha pasado dos veces: `--flags` que solo se aplicaba en --directo
 * (2026-09-15, tres hipótesis caídas de mentira) y `calibrar`, que la cabecera del oído
 * citaba y no estaba escrito (misma sesión, una tarde perdida).
 *
 * Medido el 2026-09-15: de 1.034 knobs documentados en cabeceras de `src/`, **57 no los
 * lee nadie**. Los peores son los que dicen apagar un sistema entero —USE_LEARNED_DRUMS,
 * USE_LEARNED_MELODY, BASS_LEARNED_ENABLED, MELODY_NGRAM_LEAD_ENABLED, AUTO_MIX_ENABLED,
 * CELTIC_PERCUSSION_ENABLED— porque invitan a descartar un sistema que sigue encendido.
 * La causa de esos cinco está identificada: se unificaron en `SYMBOLIC_SAMPLERS_ENABLED` y
 * las cabeceras se quedaron como estaban.
 *
 * QUÉ CUENTA COMO LEÍDO, y es deliberadamente generoso — el objetivo es no dar un solo
 * falso positivo, porque un guardián que cansa se acaba desactivando:
 *   · el identificador en código          `if (window.MI_KNOB === false)`
 *   · el nombre como STRING               `multiplicador('RESONANCIA_NIVEL', 1)`  ← se usa
 *   · ser PREFIJO de un knob real         `DJ_SCRATCH` documenta `DJ_SCRATCH_GAIN`
 *   · terminar en `_`                     `window.RUMBLE_` documenta una familia entera
 *
 * NO es un guardián de "knob sin usar": un knob leído en UN sitio está vivo. Es de knob
 * FANTASMA: documentado y no leído en ninguna parte del motor.
 *
 * El baseline congela los 57 actuales (no se exige limpiarlos de golpe) y bloquea los
 * NUEVOS. Un knob fantasma nuevo es documentación que nace mintiendo. Si de verdad hace
 * falta, se justifica en el commit y se consolida con --update; y cuando uno se arregla,
 * el guardián premia la bajada avisando de que se puede consolidar.
 *
 * Uso:  node scripts/audit/check-knobs-muertos.js [--update] [--lista]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const BASELINE_PATH = path.join(__dirname, 'knobs-muertos-baseline.json');

// Un knob es MAYÚSCULAS_CON_GUIONES de 5+ caracteres: lo bastante específico para no
// confundirlo con una constante local cualquiera.
const KNOB = '[A-Z][A-Z0-9_]{4,}';

function listarArchivos() {
  const resultado = ['app.js'];
  const recorrer = (dir) => {
    for (const entrada of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(rel);
      else if (entrada.name.endsWith('.js')) resultado.push(rel);
    }
  };
  recorrer('src');
  return resultado.sort();
}

/** Separa un archivo en lo que DOCUMENTA (comentarios) y lo que HACE (código). */
function partir(contenido) {
  const bloques = contenido.match(/\/\*[\s\S]*?\*\//g) || [];
  const lineas = contenido.match(/^[ \t]*\/\/.*$/gm) || [];
  const codigo = contenido
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^[ \t]*\/\/.*$/gm, '');
  return { comentarios: bloques.concat(lineas).join('\n'), codigo };
}

const documentados = new Map();   // knob → archivos que lo anuncian
const trozosDeCodigo = [];

for (const rel of listarArchivos()) {
  const { comentarios, codigo } = partir(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
  trozosDeCodigo.push(codigo);
  const anunciados = comentarios.match(new RegExp('window\\.' + KNOB, 'g')) || [];
  for (const crudo of anunciados) {
    const nombre = crudo.slice('window.'.length);
    if (!documentados.has(nombre)) documentados.set(nombre, []);
    if (!documentados.get(nombre).includes(rel)) documentados.get(nombre).push(rel);
  }
}

const codigoEntero = trozosDeCodigo.join('\n');
const leidosComoNombre = new Set(codigoEntero.match(new RegExp('\\b' + KNOB + '\\b', 'g')) || []);
const leidosComoTexto = new Set(
  (codigoEntero.match(new RegExp('[\'"]' + KNOB + '[\'"]', 'g')) || []).map((s) => s.slice(1, -1)),
);

function estaVivo(knob) {
  if (leidosComoNombre.has(knob) || leidosComoTexto.has(knob)) return true;
  if (knob.endsWith('_')) return true;                                   // familia documentada
  return new RegExp('\\b' + knob + '[A-Z0-9_]').test(codigoEntero);      // prefijo de uno real
}

const muertos = [...documentados.keys()].filter((k) => !estaVivo(k)).sort();

if (process.argv.includes('--lista')) {
  for (const knob of muertos) console.log(`${knob}  ${documentados.get(knob).join(', ')}`);
  process.exit(0);
}

if (process.argv.includes('--update')) {
  fs.writeFileSync(BASELINE_PATH, JSON.stringify(muertos, null, 2) + '\n');
  console.log(`Baseline de knobs muertos actualizado: ${muertos.length} conocidos.`);
  process.exit(0);
}

if (!fs.existsSync(BASELINE_PATH)) {
  console.error('No hay baseline de knobs muertos. Créalo con: node scripts/audit/check-knobs-muertos.js --update');
  process.exit(1);
}

const baseline = new Set(JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')));
const nuevos = muertos.filter((k) => !baseline.has(k));
const arreglados = [...baseline].filter((k) => !muertos.includes(k));

if (arreglados.length) {
  console.log(`✓ ${arreglados.length} knob(s) fantasma menos — consolida con --update:`);
  for (const knob of arreglados.slice(0, 10)) console.log(`    ${knob}`);
  if (arreglados.length > 10) console.log(`    … y ${arreglados.length - 10} más`);
}

if (nuevos.length) {
  console.error('\n✗ GUARDIÁN DE KNOBS MUERTOS: la cabecera anuncia un interruptor que el código no lee.');
  for (const knob of nuevos) console.error(`    window.${knob}  (${documentados.get(knob).join(', ')})`);
  console.error('\n  Un knob que no existe no es documentación inocente: cuando alguien lo use para');
  console.error('  aislar una hipótesis, el experimento dirá "no cambia nada" y cerrará en falso una');
  console.error('  hipótesis correcta. Dos opciones, las dos buenas:');
  console.error('    1) impleméntalo — si merecía documentarse, merece existir;');
  console.error('    2) quítalo de la cabecera, o corrígelo si se renombró (el caso más común).');
  console.error('  Si es consciente: node scripts/audit/check-knobs-muertos.js --update');
  process.exit(1);
}

console.log(`✓ Sin knobs fantasma nuevos (${muertos.length} conocidos de ${documentados.size} documentados).`);
