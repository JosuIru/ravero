#!/usr/bin/env node
/**
 * GUARDIÁN DE LA INTENCIÓN ARTÍSTICA.
 * ============================================================================
 * `artistic-director.js` traduce la INTENCIÓN de cada canción («¿qué quiere ser
 * esta pieza?») a un ajuste coherente de cinco palancas expresivas: arco,
 * apoyaturas, rubato, foco y cierre. Un género sin intención declarada cae al
 * perfil `neutra`, que es literalmente "ninguna dirección": todas sus palancas
 * corren con el valor global y una balada recibe el mismo rubato que un
 * peak-time.
 *
 * POR QUÉ ESTE GUARDIÁN. La auditoría de la paleta (2026-08-03) encontró tres
 * géneros cayendo a neutra — y eran justo los más contemplativos del catálogo:
 * medieval (canto llano, energía 0,52, la receta más baja de las 346), sueño y
 * órbita. El motor tenía el mecanismo bien construido y sin poblar del todo: el
 * patrón que este repo ya conoce (ver memoria arbitros-construidos-sin-poblar).
 * Sin guardián, cada género NUEVO reabre el hueco en silencio.
 *
 * Comprueba dos cosas:
 *  1. Todo género de AUTO_COMPOSER_ALL_GENRES tiene intención por defecto, o
 *     está en la lista de EXENTOS de aquí (con su motivo escrito).
 *  2. Toda intención citada —en el default de género o en una receta— existe de
 *     verdad en INTENT_PROFILES. Una intención mal escrita no falla: cae a
 *     neutra en silencio, que es el modo de fallo más caro de este proyecto.
 *
 * Uso:  node scripts/validate/intencion-artistica.js   (va en npm run check)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');
const RUTA_DIRECTOR = path.join(RAIZ, 'src/autocomposer/artistic-director.js');
const RUTA_RECETAS = path.join(RAIZ, 'src/autocomposer/reroll-song-variation.js');
const RUTA_CONFIG = path.join(RAIZ, 'src/core/auto-composer-config.js');

// Géneros SIN defecto a propósito, con el motivo. Si un género entra aquí, que
// sea por una razón musical escrita, no por olvido.
const EXENTOS = {
  synthwave: 'anota la intención receta a receta (neon-noir íntima, outrun visceral, retro-anthem épica): más fino que un default',
  world: 'cajón de sastre sin identidad única — cualquier defecto sería inventado',
};

function bloqueDeObjeto(fuente, nombreConst) {
  const inicio = fuente.indexOf(`const ${nombreConst}`);
  if (inicio < 0) return '';
  const fin = fuente.indexOf('\n  };', inicio);
  return fin < 0 ? '' : fuente.slice(inicio, fin);
}

function main() {
  const director = fs.readFileSync(RUTA_DIRECTOR, 'utf8');
  const recetas = fs.readFileSync(RUTA_RECETAS, 'utf8');
  const config = fs.readFileSync(RUTA_CONFIG, 'utf8');

  const bloquePerfiles = bloqueDeObjeto(director, 'INTENT_PROFILES');
  const perfiles = new Set([...bloquePerfiles.matchAll(/^\s{4}(\w+):\s*\{/gm)].map((m) => m[1]));
  const bloqueDefaults = bloqueDeObjeto(director, 'GENRE_DEFAULT_INTENT');
  // La clave puede ir ENTRECOMILLADA, y entonces lleva guion: "palimpsesto-hard" no es un
  // identificador JS válido sin comillas. El regex de antes (\w+ pelado) no la veía, así
  // que el guardián acusaba de "sin intención artística" a un género que la tenía declarada
  // dos líneas más arriba — un falso positivo que manda a arreglar lo que ya está bien.
  const defaults = new Map([...bloqueDefaults.matchAll(/"?([\w-]+)"?:\s*"(\w+)"/g)].map((m) => [m[1], m[2]]));

  // La lista de géneros se EJECUTA, no se parsea (mismo patrón que
  // genre-instrument-resolvability.js). Parsearla con regex tenía un punto ciego real:
  // el array lleva comentarios dentro y se perdían 7 géneros — flamenco, jungle,
  // gypsyswing… — que el guardián declaraba "alias inexistentes". Un guardián con
  // agujeros da falsa confianza, que es peor que no tenerlo.
  const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} }, state: {} };
  vm.createContext(sandbox);
  vm.runInContext(config, sandbox, { filename: 'auto-composer-config.js' });
  const generos = (sandbox.window.AUTO_COMPOSER_ALL_GENRES || []).filter((g) => g && g !== 'mixed');

  let fallos = 0;
  if (!perfiles.size || !defaults.size || !generos.length) {
    console.error('✗ no se pudieron leer las tablas (¿cambió la forma de artistic-director.js?)');
    process.exit(2);
  }

  const sinIntencion = generos.filter((g) => !defaults.has(g) && !EXENTOS[g]);
  if (sinIntencion.length) {
    fallos += 1;
    console.error(`✗ ${sinIntencion.length} género(s) sin intención artística (caen a NEUTRA): ${sinIntencion.join(', ')}`);
    console.error('  Añade su defecto en GENRE_DEFAULT_INTENT, o exímelo en este guardián CON SU MOTIVO.');
  }

  const intencionesCitadas = new Set([...defaults.values()]);
  for (const m of recetas.matchAll(/intencion:\s*'(\w+)'/g)) intencionesCitadas.add(m[1]);
  const inventadas = [...intencionesCitadas].filter((i) => !perfiles.has(i));
  if (inventadas.length) {
    fallos += 1;
    console.error(`✗ intención(es) citada(s) que NO existen en INTENT_PROFILES: ${inventadas.join(', ')}`);
    console.error('  Una intención mal escrita cae a neutra EN SILENCIO — el fallo más caro de este repo.');
  }

  const exentosFantasma = Object.keys(EXENTOS).filter((g) => !generos.includes(g));
  if (exentosFantasma.length) {
    console.warn(`⚠ exención para género inexistente (limpiar): ${exentosFantasma.join(', ')}`);
  }

  if (!fallos) {
    // Contar SOLO sobre géneros reales: la tabla lleva alias (dnb, disco…) que no
    // están en AUTO_COMPOSER_ALL_GENRES y harían decir "62 de 57", que es mentira.
    const reparto = {};
    let cubiertos = 0;
    for (const g of generos) {
      const perfil = defaults.get(g);
      if (!perfil) continue;
      cubiertos += 1;
      reparto[perfil] = (reparto[perfil] || 0) + 1;
    }
    const alias = [...defaults.keys()].filter((g) => !generos.includes(g));
    const resumen = Object.entries(reparto).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(' · ');
    console.log(`✓ intención artística: ${cubiertos}/${generos.length} géneros con dirección (${resumen})`
      + `, ${Object.keys(EXENTOS).length} exentos con motivo`
      + (alias.length ? `, ${alias.length} alias sin género propio (${alias.join(', ')})` : '') + '.');
  }
  process.exit(fallos ? 1 : 0);
}

main();
