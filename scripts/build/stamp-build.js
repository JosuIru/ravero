#!/usr/bin/env node
/**
 * SELLO DE BUILD — que el marcador de versión no vuelva a mentir.
 * ============================================================================
 * `window.__BUILD__` (src/core/logger.js) existe para una sola cosa: saber si el
 * navegador está sirviendo el código actual o un bundle rancio cacheado. Es lo primero
 * que se mira cuando algo "no cambia después de arreglarlo".
 *
 * Estaba escrito A MANO y se quedó clavado en 'r256+wip' durante 22 revisiones. Un sello
 * manual que no se actualiza es PEOR que no tener sello: cuando el panel de la radio decía
 * r256 con el código de r278 ya cargado, la señal apuntaba justo al revés de la realidad y
 * mandaba a depurar una caché que no era el problema.
 *
 * Ahora se genera solo, con dos partes que se leen de un vistazo:
 *   · la revisión rNN del último commit (se extrae de su asunto, donde ya va)
 *   · el hash corto del ÁRBOL de trabajo — cambia con cualquier edición, aunque no se
 *     haya commiteado. Es lo que distingue "recargué y tengo lo último" de "sigo con lo
 *     de antes", que es la pregunta que el sello tiene que responder.
 *
 * Uso:
 *   node scripts/build/stamp-build.js            → sella src/core/logger.js
 *   node scripts/build/stamp-build.js --check     → solo informa (no escribe); sale 1 si
 *                                                   el sello está desactualizado
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
// `crypto` a secas es global en Node 18+ (webcrypto) y redeclararlo es error; y el
// global NO trae createHash, que vive en el módulo. De ahí el nombre propio.
const cripto = require('node:crypto');

const repo = path.resolve(__dirname, '..', '..');
const FICHERO_LOGGER = path.join(repo, 'src', 'core', 'logger.js');

function gitSilencioso(comando, porDefecto) {
  try {
    return execSync(comando, { cwd: repo, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch (e) {
    return porDefecto;
  }
}

// El fichero donde vive el sello se EXCLUYE de su propio cálculo. Sin esto el sello era
// circular y no convergía nunca: stamp-build escribe en logger.js → eso ensucia el árbol
// → el hash del árbol cambia → el sello siguiente es otro → y así indefinidamente. Tres
// ejecuciones seguidas sin tocar una sola línea de código daban aa66eef, ffdedc2 y
// 2e53a3c, y encima todas con "+wip" porque el script se detectaba a sí mismo como
// trabajo pendiente. Un sello que cambia solo no sirve para lo único que existe: decir
// si el navegador tiene el código actual.
const EXCLUIR_SELLO = ':(exclude)src/core/logger.js';

function calcularSello() {
  // rNN del asunto del commit: "fix(radio): ... 📻 (r277)" → r277.
  //
  // SE BUSCA HACIA ATRÁS, no solo en el último (2026-07-28). Mirando únicamente HEAD, el
  // sello salía "r?" en cuanto el último commit era un `chore:` o un `docs:` sin número —
  // y el commit que graba el propio sello es justo uno de esos, así que sellar y commitear
  // el sello dejaba el build publicado como "r?·hash". Es lo que se vio en producción.
  // La ventana era de 12 y volvió a salir "r?" en producción (auditoría 08-03): el último
  // commit numerado estaba a NOVENTA Y DOS de HEAD, porque el proyecto lleva tiempo sin
  // numerar. Doce commits de margen daban por supuesto un ritmo de numeración que ya no
  // existe, y el sello se quedaba sin decir nada.
  //
  // Se busca mucho más atrás y se declara la DISTANCIA: "r414+92" = la última revisión
  // numerada es la 414 y HEAD va 92 commits por delante. Así el sello no miente en ninguno
  // de los dos sentidos — ni calla como "r?", ni se hace pasar por una revisión que ya no
  // es (el fallo histórico de quedarse clavado en r256 durante 22 revisiones). Quien lo lee
  // ve de un vistazo si el número sigue significando algo.
  // La HUELLA de al lado es la que identifica el build; esto es orientación humana.
  // LA VENTANA TAMBIÉN CADUCÓ (2026-08-13): una sesión larga pasó de 400 commits sin
  // numerar y el sello volvió a "r?" en producción — tercera vez que una ventana fija
  // da por supuesto un ritmo que ya no existe. Sin ventana: se recorren los asuntos de
  // TODA la historia (pocos miles, milisegundos) y el índice ES la distancia.
  const asuntos = gitSilencioso('git log --pretty=%s', '').split('\n');
  let revision = 'r?';
  for (let distancia = 0; distancia < asuntos.length; distancia += 1) {
    const coincidencia = String(asuntos[distancia]).match(/\(r(\d+)\)/);
    if (coincidencia) {
      revision = distancia === 0 ? `r${coincidencia[1]}` : `r${coincidencia[1]}+${distancia}`;
      break;
    }
  }


  // ¿Hay cambios REALES sin commitear? (los del propio sello no cuentan)
  const pendiente = gitSilencioso(`git status --porcelain -- . "${EXCLUIR_SELLO}"`, '');
  const limpio = pendiente === '';

  // Huella ESTABLE, que es la propiedad que hace útil al sello:
  //  · árbol limpio     → el commit de HEAD. Dos builds seguidos dan lo MISMO.
  //  · con cambios      → hash del diff (sin el sello). Cambia solo si cambia el código,
  //                       y vuelve a ser el mismo si se deshace la edición.
  let huella;
  if (limpio) {
    huella = gitSilencioso('git rev-parse HEAD', '');
  } else {
    const diff = gitSilencioso(`git diff HEAD -- . "${EXCLUIR_SELLO}"`, '');
    huella = diff
      ? cripto.createHash('sha1').update(diff).digest('hex')
      : gitSilencioso('git rev-parse HEAD', '');
  }
  const hashCorto = huella ? huella.slice(0, 7) : 'sin-git';
  return `${revision}·${hashCorto}${limpio ? '' : '+wip'}`;
}

function selloActual(contenido) {
  const m = contenido.match(/window\.__BUILD__ = '([^']*)';/);
  return m ? m[1] : null;
}

function main() {
  // --sello-solo: imprime el sello y nada más. Lo usa build-web-bundle para estampar la
  // COPIA servida sin modificar el fuente (el árbol se queda limpio tras el build).
  if (process.argv.includes('--sello-solo')) {
    process.stdout.write(calcularSello());
    return;
  }
  const soloComprobar = process.argv.includes('--check');
  const contenido = fs.readFileSync(FICHERO_LOGGER, 'utf8');
  const sello = calcularSello();
  const previo = selloActual(contenido);
  if (previo === null) {
    console.error('✗ No se encontró window.__BUILD__ en src/core/logger.js');
    process.exit(soloComprobar ? 0 : 1);
  }
  if (previo === sello) {
    console.log(`✓ Sello de build al día: ${sello}`);
    return;
  }
  if (soloComprobar) {
    console.log(`⚠ Sello de build desactualizado: dice "${previo}", debería decir "${sello}"`);
    process.exit(1);
  }
  fs.writeFileSync(FICHERO_LOGGER, contenido.replace(/window\.__BUILD__ = '[^']*';/, `window.__BUILD__ = '${sello}';`));
  console.log(`✓ Sello de build: ${previo} → ${sello}`);
}

main();
