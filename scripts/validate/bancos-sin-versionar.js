#!/usr/bin/env node
/**
 * GUARDIÁN DE BANCOS SIN VERSIONAR — que el hueco de la tuba no vuelva en silencio.
 *
 * El caso (2026-08-05): tuba-manifest.json apuntaba desde julio a ready-lite/tuba-phil/
 * (126 FLAC) pero la excepción del .gitignore seguía en el directorio VIEJO — el banco
 * vivo llevaba un mes sin versionar y en un clone la tuba caía a fallback sin que nada
 * avisara. Un barrido encontró 29 bancos más en el mismo estado (~691 MB).
 *
 * Versionar 691 MB no es decisión de un guardián (doblaría el repo): la política es que
 * cada banco vivo esté (a) TRACKEADO en git, o (b) DECLARADO a sabiendas en la lista
 * BANCOS_SOLO_LOCALES de abajo — con lo que el estado deja de ser accidental. Si un
 * manifest nuevo apunta a un directorio ni trackeado ni declarado, esto FALLA:
 * o le añades la excepción al .gitignore (+ git add), o lo declaras aquí.
 *
 * El deploy NO depende de git para estos bancos (rsync assets/ → web-deploy/assets/
 * desde esta máquina, ver deploy-web-flow); el riesgo declarado es clone/otra máquina.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const DIR_MANIFESTS = path.join(ROOT, 'assets', 'multisamples');

// Bancos vivos que se quedan SOLO EN LOCAL a sabiendas (2026-08-05, ~691 MB en total —
// versionarlos doblaría el .git de 841 MB; pendiente de decisión LFS/tarball de release).
const BANCOS_SOLO_LOCALES = new Set([
  // Sintetizado (2026-12-27): en un clon se rehace igual con scripts/build/generar-piano-fm.py.
  'piano-fm',
  // LOOPS HORNEADOS 2026-09-09 cuyos predecesores ya eran solo-locales (sax-tuned, french-horn-phil,
  // panflute/panflute-gm, double-bass-phil, violin-sord-phil): misma política, llegan por rsync.
  'sax-loop', 'french-horn-loop', 'panflute-loop', 'double-bass-loop', 'violin-sord-loop',
  'banjo-gm', 'bass-electric-real', 'bass-electric-muted', 'bass-slap-fluid', 'bongo',
  'celesta-gm', 'cello-spic-phil', 'clavinet-gm', 'conga', 'djembe', 'double-bass-phil',
  'drums-808', 'drums-acoustic', 'french-horn-phil', 'french-horn-swell-phil',
  'guitar-spanish-split', 'musicbox-gm', 'panflute-gm', 'piano-uiowa', 'rhodes',
  'sax-tuned', 'sitar-gm', 'viola-phil', 'violin-pizz-phil', 'violin-sord-phil',
  'violin-spic-phil', 'violin-trem-phil', 'violin-trill-phil',
]);

function primeraRutaDelManifest(manifest) {
  const lista = manifest.files || manifest.samples || manifest.zones || [];
  if (!Array.isArray(lista) || !lista.length) return null;
  return String(lista[0].file || lista[0].url || '');
}

const problemas = [];
const ausentes = [];
for (const fichero of fs.readdirSync(DIR_MANIFESTS).filter((f) => f.endsWith('-manifest.json'))) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(DIR_MANIFESTS, fichero), 'utf8')); } catch (e) { continue; }
  const primera = primeraRutaDelManifest(manifest);
  if (!primera || !primera.includes('ready-lite')) continue;
  const carpetaRel = primera.split('/').slice(0, 4).join('/');
  const nombreBanco = carpetaRel.split('/').pop();
  if (!fs.existsSync(path.join(ROOT, primera))) {
    ausentes.push(`${fichero} → ${primera} (NO EXISTE en disco: banco a fallback también AQUÍ)`);
    continue;
  }
  let trackeados = 0;
  try {
    trackeados = Number(execSync(`git ls-files -- "${carpetaRel}" | wc -l`, { cwd: ROOT }).toString().trim()) || 0;
  } catch (e) { /* sin git: no adjudicable, no fallamos */ continue; }
  if (trackeados === 0 && !BANCOS_SOLO_LOCALES.has(nombreBanco)) {
    problemas.push(`${fichero} → ${carpetaRel} (0 ficheros en git y NO declarado en BANCOS_SOLO_LOCALES)`);
  }
}

if (ausentes.length) {
  console.error(`\n  ✗ ${ausentes.length} manifest(s) apuntan a ficheros AUSENTES:`);
  for (const a of ausentes) console.error(`      ${a}`);
}
if (problemas.length) {
  console.error(`\n  ✗ ${problemas.length} banco(s) vivo(s) sin versionar NI declarar:`);
  for (const p of problemas) console.error(`      ${p}`);
  console.error(`\n  El banco existe aquí pero en un clone caerá a FALLBACK en silencio (el caso`);
  console.error(`  de la tuba). Arréglalo: excepción en .gitignore + git add, o decláralo en`);
  console.error(`  BANCOS_SOLO_LOCALES (scripts/validate/bancos-sin-versionar.js) si es a sabiendas.`);
}
if (ausentes.length || problemas.length) process.exit(1);
console.log(`✓ Bancos vivos: versionados o declarados solo-locales (${BANCOS_SOLO_LOCALES.size} declarados a sabiendas).`);
