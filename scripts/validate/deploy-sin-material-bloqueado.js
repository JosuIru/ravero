#!/usr/bin/env node
/**
 * GUARDIÁN: no se publica material cuya licencia prohíbe redistribuirlo.
 *
 * El caso (2026-09-04, medido pesando el bundle): `bass-electric-real` es el
 * Rickenbacker de Project16, CC BY-NC-SA 3.0 MODIFICADA. Su propio readme dice:
 *
 *     "You are not allowed to use this product in a sampling library or in a
 *      related product (like sampling CD's)"
 *
 * Ravero sirve los .wav por HTTP: es exactamente una sampling library. El motor ya
 * había migrado a Growlybass CC0 hace tiempo (instruments-real.js) y ningún manifest
 * vivo pide el Rickenbacker — pero `deploy-web.sh` rsyncaba `assets/` entera, así que
 * los 482 MB se subían igual en cada despliegue. Material no redistribuible,
 * publicado, y encima muerto: nadie descargaba un solo byte.
 *
 * Por qué hace falta un guardián y no basta el --exclude: el fallo no fue no saberlo
 * (estaba documentado en las notas del proyecto), fue que la decisión "no usar" vivía
 * en la configuración del MOTOR mientras el DEPLOY copiaba por directorio. Cualquier
 * exclude se pierde en el próximo refactor del script si nadie lo comprueba.
 *
 * Se ejecuta contra `web-deploy/` si existe; si no hay deploy todavía, no falla
 * (no hay nada que comprobar y no queremos romper el check en un clon limpio).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
// DOS árboles de despliegue, y hay que vigilar los dos (medido 2026-09-04):
//   web-deploy/            → es el que subir-ftp.sh espeja al hosting. LO QUE SE PUBLICA.
//   dist/web/neon-grid-web/ → es el que construye deploy-web.sh (su OUT_DIR).
// Que el script de build y el de subida apunten a sitios distintos es un problema
// aparte (ver la auditoría), pero mientras exista, el material bloqueado tiene dos
// puertas de salida y ninguna puede quedar sin vigilar.
const DIRS_DEPLOY = [
  { etiqueta: 'web-deploy (lo que sube subir-ftp.sh)', ruta: path.join(RAIZ, 'web-deploy') },
  { etiqueta: 'dist/web/neon-grid-web (lo que construye deploy-web.sh)', ruta: path.join(RAIZ, 'dist', 'web', 'neon-grid-web') },
];

// Material que NO puede salir publicado, y por qué. Añadir aquí cualquier banco
// cuya licencia bloquee la redistribución (no el uso local).
const MATERIAL_BLOQUEADO = [
  {
    ruta: 'assets/multisamples/ready-lite/rhodes',
    motivo: 'jRhodes3d (Jim Learman): samples CC BY-NC 4.0 al redistribuir — no comercial. Identificado por correlación de audio el 2026-09-07 y sustituido ese día.',
    sustituto: 'Wurlitzer EP200 de Greg Sullivan, CC BY 3.0 (epiano-wurli-gs-manifest.json), ya cableado como "rhodes"',
  },
  {
    ruta: 'assets/multisamples/ready-lite/bass-electric-real',
    motivo: 'Rickenbacker (Project16), CC BY-NC-SA 3.0 modificada: prohíbe incluirlo en una sampling library',
    sustituto: 'Growlybass CC0 (bass-electric-cc0-manifest.json), ya cableado como "bass-electric"',
  },
  // CHORDONOMICON (2026-12-26): licencia sin aclarar y retirado por sus autores. El modelo de acordes y su corpus
  // llevan estadísticas suyas; Ravero compone con la tabla congelada y no necesita publicarlos.
  {
    ruta: 'assets/models/chord-ngram-v1.json',
    motivo: 'n-grama de acordes entrenado en parte con Chordonomicon (licencia sin aclarar, retirado por sus autores)',
    sustituto: 'la tabla PROGRESIONES_CONGELADAS de src/config/chord-ngram-sampler.js: las mismas 171 progresiones',
  },
  {
    ruta: 'assets/training/chord-corpus.json',
    motivo: 'corpus de acordes con progresiones sacadas de Chordonomicon',
    sustituto: 'no hace falta en la web: nadie lo pide',
  },
  {
    ruta: 'assets/training/ingested',
    motivo: 'material ingerido de los corpus: la web no lo pide y no hay por qué repartirlo',
    sustituto: 'no hace falta en la web',
  },
  {
    ruta: 'assets/multisamples/bass-electric-manifest.json',
    motivo: 'manifest huérfano: el único que apunta al Rickenbacker bloqueado',
    sustituto: 'bass-electric-cc0-manifest.json',
  },
  // PHILHARMONIA RETIRADO (2026-09-16). Su licencia permite USAR los samples pero
  // prohíbe venderlos o ponerlos "as is" a disposición de nadie, y servirlos crudos por
  // HTTP es exactamente eso — el mismo razonamiento que retiró el Rickenbacker. Los 18
  // bancos se sustituyeron por VSCO-2 CE / Weresax / FreePats (todo CC0); ver
  // PROVENANCE.md y docs/LICENCIAS-SUSTITUTOS-2026-09-16.md.
  ...['violin-lead-loop', 'violin-lead-phil', 'violin-pizz-phil', 'violin-sord-loop',
    'violin-sord-phil', 'violin-trem-phil', 'violin-trill-phil', 'violin-spic-phil',
    'viola-loop', 'viola-phil', 'cello-loop', 'cello-phil', 'cello-spic-phil',
    'cello-split', 'double-bass-loop', 'double-bass-phil', 'sax-loop', 'sax-phil',
    'sax-tuned', 'tuba-loop', 'tuba-phil', 'french-horn-loop', 'french-horn-phil',
    'french-horn-swell-phil', 'trumpet-stab-phil', 'guitar-spanish-split',
  ].map((carpeta) => ({
    ruta: `assets/multisamples/ready-lite/${carpeta}`,
    motivo: 'Philharmonia Orchestra: no vendible ni distribuible "as is" como samples, y la app los sirve crudos por HTTP',
    sustituto: 'material CC0 (VSCO-2 CE / Weresax / FreePats) — ver scripts/build/sustituir-philharmonia.sh',
  })),
  // OUD Y NEY RETIRADOS (2026-09-16): salían de ArabTurk.sf2, cuyo autor declara ser solo
  // el compilador de sf2 "distribuidos libremente sin aviso de copyright". Eso no es una
  // licencia. No hay sustituto CC0 verificable; suenan saz y panflauta mientras tanto.
  ...['oud', 'ney', 'ney-loop'].map((carpeta) => ({
    ruta: `assets/multisamples/ready-lite/${carpeta}`,
    motivo: 'licencia INDETERMINADA (ArabTurk.sf2, obra huérfana): no se puede publicar lo que no se sabe si se puede publicar',
    sustituto: 'saz (oud) y panflute (ney), los dos CC0 y ya integrados',
  })),
];

const arbolesPresentes = DIRS_DEPLOY.filter((d) => fs.existsSync(d.ruta));
if (!arbolesPresentes.length) {
  console.log('  No hay ningún árbol de despliegue todavía. Guardián omitido.');
  process.exit(0);
}

function pesoDe(rutaAbsoluta) {
  let total = 0;
  const stat = fs.statSync(rutaAbsoluta);
  if (stat.isFile()) return stat.size;
  for (const entrada of fs.readdirSync(rutaAbsoluta, { withFileTypes: true })) {
    total += pesoDe(path.join(rutaAbsoluta, entrada.name));
  }
  return total;
}

// DISCRECIÓN (2026-12-27): ni páginas de trabajo ni documentos internos. Por nombre y por contenido.
const { SOLO_PARA_CASA, FRASES_INTERNAS } = require('../build/solo-para-casa.js');
const indiscreciones = [];
function buscarFrasesInternas(arbol, carpeta) {
  for (const entrada of fs.readdirSync(path.join(arbol.ruta, carpeta), { withFileTypes: true })) {
    const relativa = path.join(carpeta, entrada.name);
    // assets/ son sonidos y tablas: decenas de miles de archivos sin prosa.
    if (entrada.isDirectory()) { if (relativa !== 'assets') buscarFrasesInternas(arbol, relativa); continue; }
    if (!/\.(html|js|json|md|txt|php|css|webmanifest|maxpat|xml)$/i.test(entrada.name)) continue;
    const texto = fs.readFileSync(path.join(arbol.ruta, relativa), 'utf8');
    for (const frase of FRASES_INTERNAS) {
      const hallazgo = frase.exec(texto);
      if (hallazgo) indiscreciones.push(`${relativa}: «${texto.slice(Math.max(0, hallazgo.index - 30), hallazgo.index + 60).replace(/\s+/g, ' ')}»`);
    }
  }
}
for (const arbol of arbolesPresentes) {
  for (const ruta of SOLO_PARA_CASA) if (fs.existsSync(path.join(arbol.ruta, ruta))) indiscreciones.push(`${ruta} (página o carpeta de trabajo, en ${arbol.etiqueta})`);
  buscarFrasesInternas(arbol, '');
}
if (indiscreciones.length) {
  console.error('\n  ✗ En lo que se va a publicar hay cosas internas:');
  for (const linea of indiscreciones) console.error(`      ${linea}`);
  console.error('  Las listas, en scripts/build/solo-para-casa.js.\n');
  process.exit(1);
}

const encontrados = [];
for (const arbol of arbolesPresentes) {
  for (const bloqueado of MATERIAL_BLOQUEADO) {
    const destino = path.join(arbol.ruta, bloqueado.ruta);
    if (fs.existsSync(destino)) {
      encontrados.push({ ...bloqueado, arbol: arbol.etiqueta, megas: pesoDe(destino) / 1048576 });
    }
  }
}

if (encontrados.length) {
  console.error('\n  ✗ El deploy contiene material que NO se puede redistribuir:');
  let megasTotal = 0;
  for (const e of encontrados) {
    megasTotal += e.megas;
    console.error(`\n      ${e.ruta}  (${e.megas.toFixed(0)} MB)`);
    console.error(`        en:        ${e.arbol}`);
    console.error(`        motivo:    ${e.motivo}`);
    console.error(`        sustituto: ${e.sustituto}`);
  }
  console.error(`\n  Total publicado indebidamente: ${megasTotal.toFixed(0)} MB.`);
  console.error('  deploy-web.sh debe excluirlo (ver sus --exclude). Para limpiar un');
  console.error('  árbol ya construido sin regenerarlo entero, borra esas rutas de él.');
  process.exit(1);
}

console.log(`✓ Ningún árbol de despliegue contiene material bloqueado por licencia `
  + `(${MATERIAL_BLOQUEADO.length} rutas × ${arbolesPresentes.length} árbol(es)).`);
