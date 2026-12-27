/**
 * PRIORIDAD vs BLUEPRINTS — dos listas que tienen que crecer juntas.
 *
 * El gobernador de densidad ordena las voces por `PRIORIDAD` para decidir quién calla
 * cuando no caben todas. Una pista que NO esté en esa lista cae automáticamente la ÚLTIMA
 * (`PRIORIDAD.indexOf(id) === -1 ? PRIORIDAD.length`), o sea PEOR que el pad — y con el
 * reparto por densidad eso es hambruna permanente y silenciosa.
 *
 * Ya se pagó (medido 2026-08-26 con `eval:hambruna`):
 *   · `organ` — el colchón sostenido que se le añadió a la orquesta el 08-23 justo para
 *     tapar un hueco: 312 negaciones contra 30 permisos.
 *   · `texture` — la cama de la electrónica dura, en techno 288 contra 20.
 *   · `bass_mid` — la capa de medios del bajo, colándose en los turnos por el mismo
 *     agujero del ancla `^bass$` que ya se le había tapado a `bass_synth`.
 *
 * Es el mismo patrón que KNOWN_BLUEPRINT_TRACKS, y allí ya se aprendió que un comentario
 * pidiéndolo por favor no evita la reincidencia. Esto sí.
 *
 *   node scripts/validate/prioridad-cubre-los-blueprints.js
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

const gobernador = leer('src/autocomposer/gobernador-de-densidad.js');

const bloquePrioridad = gobernador.match(/const PRIORIDAD = \[([\s\S]*?)\];/);
if (!bloquePrioridad) {
  console.error('✗ No encuentro `const PRIORIDAD = [...]` en gobernador-de-densidad.js');
  process.exit(1);
}
const prioridad = [...bloquePrioridad[1].matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1]);

const bloqueNunca = gobernador.match(/const NUNCA_GOBERNADAS = \/\^\(([^)]+)\)\$\//);
if (!bloqueNunca) {
  console.error('✗ No encuentro `const NUNCA_GOBERNADAS` en gobernador-de-densidad.js');
  process.exit(1);
}
const nuncaGobernadas = new RegExp(`^(${bloqueNunca[1]})$`);

// Ids de pista que los blueprints crean de verdad.
const blueprints = leer('src/autodj/composer-track-blueprints.js');
const idsDeBlueprint = [...new Set([...blueprints.matchAll(/id: "([a-z_0-9]+)"/g)].map((m) => m[1]))].sort();

const gobernadas = idsDeBlueprint.filter((id) => !nuncaGobernadas.test(id));
const ausentes = gobernadas.filter((id) => !prioridad.includes(id));

console.log('\nPRIORIDAD vs BLUEPRINTS — ¿alguna voz gobernada se cae al final de la cola?\n');
console.log(`  blueprints declaran ${idsDeBlueprint.length} ids · el gobernador gobierna ${gobernadas.length} · PRIORIDAD lista ${prioridad.length}`);

// Al revés también informa (no es error): una entrada de PRIORIDAD que ningún blueprint
// crea no hace daño, pero suele ser un id viejo que sobrevive a un renombrado.
const sobrantes = prioridad.filter((id) => !idsDeBlueprint.includes(id));
if (sobrantes.length) {
  console.log(`  (en PRIORIDAD pero ningún blueprint las crea: ${sobrantes.join(', ')} — ¿renombradas?)`);
}

if (ausentes.length) {
  console.log(`\n  ✗ ${ausentes.length} pista(s) de blueprint FUERA de PRIORIDAD: ${ausentes.join(', ')}`);
  console.log('    Caen las últimas por defecto = hambruna permanente. Añádelas donde les toque');
  console.log('    musicalmente, o a NUNCA_GOBERNADAS si son suelo rítmico que no debe callar.');
  process.exitCode = 1;
} else {
  console.log('\n  ✓ Todas las pistas gobernadas de los blueprints tienen su sitio en PRIORIDAD.');
}
