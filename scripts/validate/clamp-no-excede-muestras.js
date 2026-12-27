#!/usr/bin/env node
/**
 * GUARDIÁN: el clamp de reproducción no pide notas donde no hay muestras.
 *
 * `REAL_BANK_PLAYBACK_PROFILE` (sampler-banks.js) define, por banco, el rango
 * [midiMin, midiMax] al que se PLIEGAN por octavas las notas antes de buscar zona. Si ese
 * rango es más ancho que el de las muestras del manifest, las notas de la franja sobrante no
 * se pliegan a ninguna parte: se sirven estirando la muestra del extremo, y a partir de ±3
 * semitonos un instrumento deja de sonar a sí mismo (umbral del detector
 * `registro-fuera-de-banco`).
 *
 * Encontrado 2026-07-30 midiendo los "bancos pobres": el timpani dejaba pedir hasta la 72
 * teniendo su muestra más aguda en la 54 — DIECIOCHO semitonos de estirado. Y fm-piano tenía
 * el diagnóstico escrito al lado ("zonas reales 48-72 (+5≈+7)") sin aplicar.
 *
 * PERCUSIÓN EXENTA: en los bancos de batería/percusión el número MIDI selecciona PIEZA (mapa
 * GM: 36=bombo, 38=caja…), no altura, así que "estirar" no significa lo mismo y medirlo así
 * da falsos positivos de ±26. Se detectan por `type: "drums"|"percussion"`, salvo el timpani,
 * que es percusión AFINADA y sí toca notas.
 *
 * Umbral: se falla a partir de 6 semitonos (el doble del ±3 en que se pierde el timbre).
 * Entre 3 y 6 se avisa sin fallar: estrechar un clamp MUEVE el registro en que toca el
 * instrumento y eso hay que oírlo, no decidirlo por una cifra.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const UMBRAL_FALLO = 6;
const UMBRAL_AVISO = 3;
// Percusión afinada: el MIDI SÍ es altura aunque el perfil lo marque como percusión.
const PERCUSION_AFINADA = new Set(['timpani', 'vibraphone', 'marimba', 'xylophone', 'celesta',
  'kalimba', 'tubular-bells', 'glass', 'steel-drum']);

const fuente = fs.readFileSync(path.join(RAIZ, 'src/instruments/sampler-banks.js'), 'utf8');
const inicio = fuente.indexOf('const REAL_BANK_PLAYBACK_PROFILE = {');
const fin = fuente.indexOf('\n  };', inicio);
const cuerpo = fuente.slice(inicio, fin === -1 ? undefined : fin);

/**
 * Ruta REAL del manifest de cada banco, leída de instruments-real.js.
 *
 * Antes se construía como `${banco}-manifest.json`, adivinando (auditoría 08-03). Fallaba
 * en tres bancos y siempre hacia el mismo lado — el silencioso:
 *   · bass-electric      → medía bass-electric-manifest.json (el Rickenbacker LEGACY, que
 *                          ya no se carga y además es CC BY-NC-SA) en vez del -cc0
 *   · bass-electric-slap → adivinaba un archivo inexistente y SE SALTABA el banco, que sí
 *                          tenía un aviso real que dar (+4 semitonos en el agudo)
 *   · accordion-real     → igual: saltado en silencio
 * Un guardián que se salta lo que no encuentra da un ✓ que no ha comprobado nada.
 */
function rutasDeManifestPorBanco() {
  const texto = fs.readFileSync(path.join(RAIZ, 'src/config/instruments-real.js'), 'utf8');
  const rutas = new Map();
  // Cada entrada de banco declara su clave y, más abajo, su manifestUrl. Se recorre en
  // orden asociando cada manifestUrl a la última clave de banco vista.
  let bancoActual = null;
  for (const linea of texto.split('\n')) {
    const clave = /^\s*"?([a-zA-Z0-9_-]+)"?:\s*\{/.exec(linea);
    if (clave) bancoActual = clave[1];
    const manifest = /manifestUrl:\s*["']([^"']+)["']/.exec(linea);
    if (manifest && bancoActual && !rutas.has(bancoActual)) rutas.set(bancoActual, manifest[1]);
  }
  return rutas;
}
const manifestDe = rutasDeManifestPorBanco();
const sinManifestResoluble = [];

const problemas = [];
const avisos = [];
let revisados = 0;

for (const entrada of cuerpo.matchAll(/^\s*"?([a-zA-Z0-9_-]+)"?:\s*\{([^}]*)\}/gm)) {
  const banco = entrada[1];
  const cuerpoEntrada = entrada[2];
  const min = /midiMin:\s*(-?\d+)/.exec(cuerpoEntrada);
  const max = /midiMax:\s*(-?\d+)/.exec(cuerpoEntrada);
  if (!min || !max) continue;
  const esPercusionDePieza = /type:\s*["'](drums|percussion)["']/.test(cuerpoEntrada)
    && !PERCUSION_AFINADA.has(banco);
  if (esPercusionDePieza) continue;

  // Ruta declarada; si el banco no la declara, se cae al nombre por convención (que es lo
  // que hacía siempre) — pero si NINGUNA de las dos existe se DICE, en vez de callar.
  const rutaDeclarada = manifestDe.get(banco);
  const manifest = rutaDeclarada
    ? path.join(RAIZ, rutaDeclarada)
    : path.join(RAIZ, 'assets/multisamples', `${banco}-manifest.json`);
  if (!fs.existsSync(manifest)) {
    sinManifestResoluble.push(`${banco} → ${rutaDeclarada || `assets/multisamples/${banco}-manifest.json`} (no existe)`);
    continue;
  }
  const notas = [...new Set((JSON.parse(fs.readFileSync(manifest)).files || [])
    .map((f) => Number(f.midi)).filter(Number.isFinite))].sort((a, b) => a - b);
  if (!notas.length) continue;
  revisados += 1;

  const clampMin = Number(min[1]);
  const clampMax = Number(max[1]);
  const sobraGrave = notas[0] - clampMin;
  const sobraAgudo = clampMax - notas[notas.length - 1];
  const peor = Math.max(sobraGrave, sobraAgudo);
  // …Y EL ERROR CONTRARIO (2026-08-05): un clamp MÁS ESTRECHO que las muestras no
  // estira nada — PLIEGA UNA OCTAVA. Es peor de oír que el estirado y este guardián
  // era ciego a él: el bajo eléctrico tenía el clamp en 36 con muestras desde la 28
  // (puesto cuando el banco era pobre, evidencia caducada), así que TODA la octava
  // grave del bajo sonaba una octava arriba — "el bajo machaca todo y parece que no
  // sabe tocar" (oído del usuario), con saltos de octava a mitad de frase cada vez que
  // la línea cruzaba el 36. Mismo caso en el Rhodes (43 con muestras desde 29).
  // Umbral propio: 6 st desperdiciados = media octava perdida. Es AVISO, no fallo:
  // ampliar el clamp mueve el registro y hay que oírlo (mismo criterio que arriba).
  const desperdicioGrave = clampMin - notas[0];
  const desperdicioAgudo = notas[notas.length - 1] - clampMax;
  const peorDesperdicio = Math.max(desperdicioGrave, desperdicioAgudo);
  if (peorDesperdicio >= 6) {
    avisos.push(`${banco}: clamp ${clampMin}-${clampMax} MÁS ESTRECHO que sus muestras ${notas[0]}-${notas[notas.length - 1]}`
      + (desperdicioGrave >= 6 ? ` · ${desperdicioGrave} st graves PLEGADOS una octava arriba` : '')
      + (desperdicioAgudo >= 6 ? ` · ${desperdicioAgudo} st agudos plegados una octava abajo` : ''));
  }
  if (peor < UMBRAL_AVISO) continue;
  const detalle = `${banco}: clamp ${clampMin}-${clampMax} · muestras ${notas[0]}-${notas[notas.length - 1]}`
    + (sobraGrave >= UMBRAL_AVISO ? ` · estira ±${sobraGrave} en el grave` : '')
    + (sobraAgudo >= UMBRAL_AVISO ? ` · estira ±${sobraAgudo} en el agudo` : '');
  (peor >= UMBRAL_FALLO ? problemas : avisos).push(detalle);
}

console.log(`CLAMP vs MUESTRAS — ${revisados} banco(s) melódico(s) con perfil y manifest\n`);
if (sinManifestResoluble.length) {
  // No es fallo (un perfil puede nombrar un banco que aún no tiene manifest), pero SÍ se
  // dice: antes estos bancos desaparecían del recuento sin dejar rastro y el ✓ final
  // parecía cubrirlos.
  console.log(`  ${sinManifestResoluble.length} banco(s) NO revisados (sin manifest en disco):`);
  for (const b of sinManifestResoluble) console.log('    · ' + b);
  console.log('');
}
if (avisos.length) {
  console.log(`  ${avisos.length} aviso(s) (3-5 semitonos: estrechar el clamp MUEVE el registro, hace falta oído):`);
  for (const a of avisos) console.log('    · ' + a);
  console.log('');
}
if (problemas.length) {
  console.error(`  ✗ ${problemas.length} banco(s) con el clamp MUY por fuera de sus muestras (≥${UMBRAL_FALLO} st):`);
  for (const p of problemas) console.error('    · ' + p);
  console.error('\n  Esas notas no se pliegan a ninguna parte: se sirven estirando la muestra del');
  console.error('  extremo, y pasado ±3 el instrumento deja de sonar a sí mismo. Ajusta midiMin/');
  console.error('  midiMax al rango real del manifest en REAL_BANK_PLAYBACK_PROFILE.');
  process.exit(1);
}
console.log('  ✓ Ningún clamp pide notas más allá de sus muestras (por encima del umbral).');
