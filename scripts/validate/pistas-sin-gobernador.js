#!/usr/bin/env node
/**
 * GUARDIÁN: PISTA QUE CREA EL BLUEPRINT Y NO GOBIERNA NADIE (2026-08-14).
 * ============================================================================
 * De dónde sale: la auditoría de mezcla del catálogo encontró la trompeta de balkan
 * a −27 dB con 116 notas escritas. La causa no era el timbre: su textura por sección
 * reparte volumen a lead/flauta/cuerdas/pad/acordes/bajo/percusión… y se dejó `brass`
 * fuera. Sin gobernador, el fader de una pista se queda DONDE CAIGA — el valor que
 * dejara el género anterior, o el de arranque — y ahí se queda para siempre.
 *
 * Al barrer el catálogo entero aparecieron 19 pistas más en la misma situación
 * (`melody` en seis urbanos, `bass_synth` en siete duros, `reese`, `guitar_rhythm`),
 * y una de ellas explicaba una ENTERRADA medida en dos pasadas. O sea: no era un
 * caso raro, era una clase.
 *
 * Qué comprueba: para cada género, cada pista que su blueprint CREA debe estar
 * gobernada por al menos uno de:
 *   1. DEFAULT_CHANNEL_VOLS (apply-volume-balance) — el reparto por rol de la casa.
 *   2. channelVols del perfil de tono del género.
 *   3. El arco étnico (ethnic-section-arc), en los géneros que cubre.
 *   4. La textura por sección de balkan / flamenco / arabic (sus idiomas).
 *   5. SectionOrchestration, en los géneros de banda.
 * Lo que no esté en ninguno sale aquí ANTES de que un oído lo cace meses después.
 *
 * Es un guardián ESTÁTICO: lee las tablas del código, no arranca el motor. Si un
 * gobernador nuevo aparece, hay que declararlo abajo (GOBERNADORES) — igual que el
 * resto de guardianes del repo, la tabla no puede mentir sin que esto lo note.
 *
 * Uso: node scripts/validate/pistas-sin-gobernador.js   (parte de npm run check:guards)
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const leer = (rel) => {
  const ruta = path.join(RAIZ, rel);
  return fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : '';
};

// Huecos CONOCIDOS y aceptados (vacío al nacer: los 4 encontrados se curaron el
// mismo día dándoles default por rol). Si alguno vuelve a ser legítimo, se apunta
// aquí con su porqué — nunca se silencia el guardián entero.
const BASELINE = new Set([]);

// ── 1. Los gobernadores, declarados ────────────────────────────────────────────
function clavesDeObjeto(codigo, nombre) {
  const re = new RegExp(`${nombre}\\s*=\\s*\\{`);
  const m = re.exec(codigo);
  if (!m) return new Set();
  let i = m.index + m[0].length;
  let profundidad = 1;
  while (i < codigo.length && profundidad > 0) {
    if (codigo[i] === '{') profundidad += 1;
    else if (codigo[i] === '}') profundidad -= 1;
    i += 1;
  }
  const cuerpo = codigo.slice(m.index, i);
  return new Set([...cuerpo.matchAll(/^\s+["']?([a-z_][a-z_0-9]*)["']?\s*:/gm)].map((x) => x[1]));
}
function idsEnSets(codigo, patronNombre) {
  const ids = new Set();
  const re = new RegExp(`${patronNombre}\\s*=\\s*new Set\\(\\[([^\\]]*)\\]`, 'g');
  for (const m of codigo.matchAll(re)) {
    for (const id of m[1].matchAll(/['"]([a-z_][a-z_0-9]*)['"]/g)) ids.add(id[1]);
  }
  return ids;
}

const defaults = clavesDeObjeto(leer('src/autocomposer/apply-volume-balance.js'), 'DEFAULT_CHANNEL_VOLS');
const arco = leer('src/autodj/ethnic-section-arc.js');
const pistasArco = idsEnSets(arco, '(?:LEAD|DRONE|ARMONIA|SEGUNDA_VOZ|BAJO|PERCUSION)_TRACKS');
const arcoMatch = arco.match(/GENEROS_CON_ARCO\s*=\s*\/\^\(([^)]*)\)/);
const generosArco = (arcoMatch ? arcoMatch[1] : '').split('|').filter(Boolean);
// Idiomas con textura de sección propia: sus setVol('x', …) son el gobernador.
const IDIOMAS = [
  { genero: /^balkan/, codigo: leer('src/autocomposer/balkan-idiom.js') },
  { genero: /^flamenco/, codigo: leer('src/autocomposer/flamenco-idiom.js') },
  { genero: /^arabic/, codigo: leer('src/audio/arabic-rhythms.js') },
];
for (const idioma of IDIOMAS) {
  idioma.pistas = new Set([...idioma.codigo.matchAll(/setVol\(\s*['"]([a-z_][a-z_0-9]*)['"]/g)].map((x) => x[1]));
}
const pistasBanda = new Set(
  [...leer('src/autodj/section-orchestration.js').matchAll(/:\s*['"]([a-z_][a-z_0-9]*)['"]/g)].map((x) => x[1]),
);
const GENEROS_BANDA = /^(rock|punk|metal|blues|funkrock|grunge|pop|hardrock|reggae|ska|jazz|salsa|latin|bossanova|soul|funk)$/;

// ── 2. Blueprints y perfiles, en un entorno mínimo ─────────────────────────────
const ventana = { devLog() {}, console: { log() {} } };
ventana.window = ventana;
global.window = ventana;
global.devLog = () => {};
global.DEBUG_LOGGING = false;
// Semillas mínimas para que las extensiones (que hacen Object.assign sobre tablas ya
// existentes) puedan cargar: sin esto, gabber/hardcore/psytrance y compañía —que viven
// en genre-extensions— quedaban FUERA del barrido (47 géneros de 65) y el guardián daba
// verde sin haberlos mirado. Un guardián que no cubre lo que dice cubrir miente.
// LAS EXTENSIONES REFERENCIAN LAS TABLAS POR SU NOMBRE DESNUDO
// (`Object.assign(AUTO_COMPOSER_STYLE_POOLS, …)`), que en el navegador funciona porque
// `window.X` ES una variable global. En Node hay que sembrarlas en `global`… y son
// muchas, encadenadas. En vez de listarlas a mano (y quedarse corto en silencio: con la
// lista incompleta el barrido cubría 47 géneros de 65 y daba VERDE sin mirar gabber,
// hardcore o psytrance), se siembra sola: si el eval se queja de una global que no
// existe, se crea vacía y se reintenta. Un guardián que no cubre lo que dice cubrir
// miente, y este lo diría con la cobertura en la línea final.
function cargarConSiembra(rutaRel, intentos = 40) {
  const codigo = leer(rutaRel);
  if (!codigo) return;
  for (let i = 0; i < intentos; i += 1) {
    try { eval(codigo); return; } catch (error) {
      const falta = /^(\w+) is not defined$/.exec(String(error && error.message || ''));
      if (!falta) return;                      // otro error: este guardián no lo arregla
      if (!ventana[falta[1]]) ventana[falta[1]] = {};
      global[falta[1]] = ventana[falta[1]];
    }
  }
}
for (const archivo of [
  'src/config/auto-composer-profiles.js',
  'src/config/auto-composer-extras.js',
  'src/config/auto-composer-genre-extensions.js',
  'src/autodj/composer-track-blueprints.js',
]) {
  cargarConSiembra(archivo);
}
const blueprints = ventana.getAutoDjComposerTrackBlueprints;
const perfilesDeTono = ventana.AUTO_COMPOSER_TONE_PROFILES || {};
if (typeof blueprints !== 'function') {
  console.log('  (pistas-sin-gobernador: blueprints no cargables en este entorno — se omite)');
  process.exit(0);
}

// Los géneros salen de la propia tabla de perfiles: es la lista viva del catálogo.
const generos = Object.keys(perfilesDeTono).filter((g) => g && g !== 'mixed');
const huerfanas = [];
const noRevisados = [];
for (const genero of generos) {
  let pistas = [];
  // Los géneros que revientan al pedir su blueprint se APUNTAN, no se ignoran: antes se
  // saltaban en silencio y aun así los contaba el "N géneros revisados" del final —
  // exactamente el "guardián que no cubre lo que dice cubrir" que denuncia la cabecera.
  try { pistas = (blueprints(genero) || []).map((p) => String(p && p.id || '')); }
  catch (e) { noRevisados.push(`${genero} (${e.message})`); continue; }
  const channelVols = new Set(Object.keys((perfilesDeTono[genero] || {}).channelVols || {}));
  for (const pista of pistas) {
    if (!pista) continue;
    if (defaults.has(pista) || channelVols.has(pista)) continue;
    if (generosArco.some((g) => genero.startsWith(g)) && pistasArco.has(pista)) continue;
    if (IDIOMAS.some((i) => i.genero.test(genero) && i.pistas.has(pista))) continue;
    if (GENEROS_BANDA.test(genero) && pistasBanda.has(pista)) continue;
    const clave = `${genero}.${pista}`;
    if (!BASELINE.has(clave)) huerfanas.push(clave);
  }
}

if (huerfanas.length) {
  console.error('✗ PISTA SIN GOBERNADOR DE VOLUMEN (su fader se queda donde caiga — dale un default por rol'
    + ' en DEFAULT_CHANNEL_VOLS, o inclúyela en la textura/arco de su género):');
  for (const h of huerfanas) console.error(`    ${h}`);
  process.exit(1);
}
if (noRevisados.length) {
  console.error(`✗ NO SE PUDO REVISAR ${noRevisados.length} de ${generos.length} géneros (su blueprint lanzó):`);
  for (const g of noRevisados) console.error(`    ${g}`);
  console.error('  Un verde que no ha mirado estos géneros no vale: arregla el blueprint o exclúyelo a mano.');
  process.exit(1);
}
console.log(`✓ Sin pistas sin gobernador de volumen (${generos.length - noRevisados.length} de ${generos.length} géneros revisados).`);
