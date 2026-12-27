#!/usr/bin/env node
/**
 * FICHA DE CANCIÓN — análisis de excelencia musical de lo COMPUESTO, por canción.
 * ============================================================================
 * Qué responde: para cada canción capturada (snapshot del navegador con lo que el motor
 * escribió de verdad), dónde se aleja de lo que hace un músico competente en su género.
 * No pregunta "¿es buena?" — pregunta "¿a qué distancia está de la referencia, y en qué
 * dimensión?". Es la capa AUTOMÁTICA que le faltaba al informe de excelencia: la cobertura
 * de tablas dice cuánto trabajo tiene puesto un género; esto dice qué salió al componer.
 *
 * LAS CINCO REGLAS (cada una viene de una vara que ya se cayó en este repo):
 *  1. HECHOS ANTES QUE INFERENCIAS. Cada clip lleva `__compositionTrace` (generador, sección,
 *     raíz, escala) y la `lineaDeTiempo` dice fase y raíz por compás. Se publica eso primero;
 *     las métricas se calculan encima, nunca adivinando.
 *  2. FRANJAS, NO DIANAS. Ninguna métrica tiene un valor "correcto". Cada una tiene una
 *     franja de referencia (el corpus real del género en assets/training/melody-corpus.json
 *     cuando existe; si no, el percentil 10-90 del resto de canciones medidas, que es el
 *     control negativo). Dentro de la franja no se dice nada. Fuera, se dice CUÁNTO y hacia
 *     dónde. Así hay sitio para la improvisación y la sorpresa: una canción rara no es una
 *     canción mala, es una canción que hay que OÍR.
 *  3. LA SORPRESA ES UNA DIMENSIÓN CON DOS BORDES. Entropía de intervalos, notas fuera de la
 *     escala, cambios de raíz inesperados: poca = previsible, mucha = no se sostiene. La
 *     franja buena está en medio y la fija el corpus, no el gusto del que escribe esto.
 *  4. UNA CANCIÓN NO PRUEBA NADA. La ficha es por canción, pero el veredicto por género solo
 *     aparece con ≥3 canciones y siempre como distribución (mediana y extremos).
 *  5. NINGÚN NÚMERO SUSTITUYE AL OÍDO. La ficha termina en `paraOir`: qué merece escucharse
 *     de esa canción y por qué. Lo que entra en docs/banco-de-oido.jsonl es el juicio; esto
 *     es la lista de sospechosos.
 *
 * Dimensiones y qué mide cada una (todo sobre notas ESCRITAS, determinista, sin audio):
 *   melodía   · conjunto/salto, ámbito, entropía de intervalos (sorpresa), repetición de
 *               motivos (n-gramas de 4 intervalos que vuelven), frases (silencios ≥ 1 negra)
 *               y cómo cierran (nota larga = reposo; corta = corte).
 *   armonía   · movimiento de raíz por 8 compases, variedad de raíces, notas fuera de la
 *               escala declarada (con la transgresión presupuestada como franja, no como 0),
 *               y si la canción VUELVE a la tónica al final.
 *   ritmo     · densidad de batería por sección y su varianza (¿pasa algo?), síncopa del bajo
 *               (onsets fuera de negra).
 *   forma     · fases recorridas y en qué orden, cuántas veces se repite el arco completo
 *               (el "bucle" que denunció la auditoría del 07-23), dónde cae el pico.
 *   intención · lo que el motor DECLARÓ (emoción, receta, escala, tempo) — se publica para
 *               que eval:artistica lo cruce con lo realizado; aquí no se juzga.
 *
 * Uso:
 *   node scripts/eval/ficha-de-cancion.js                       # reportes/artistica-snapshots/*.json
 *   node scripts/eval/ficha-de-cancion.js --dir reportes/otros  # otro lote de snapshots
 *   node scripts/eval/ficha-de-cancion.js --json reportes/ficha-de-cancion.json   (lo lee el informe)
 *   node scripts/eval/ficha-de-cancion.js --genero jazz         # solo ese género, con detalle
 * Refrescar los snapshots (Chrome headless — NO mientras se escucha en directo):
 *   node scripts/eval/auditoria-artistica.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const arg = (nombre, defecto) => {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : defecto;
};
const DIR_SNAPSHOTS = path.resolve(RAIZ, arg('dir', 'reportes/artistica-snapshots'));
const SALIDA_JSON = arg('json', null);
const SOLO_GENERO = arg('genero', null);
const PASOS_POR_COMPAS = 16;   // clips a 1/16
const NEGRA = 4;

// ── utilidades ────────────────────────────────────────────────────────────────
const mediana = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const percentil = (xs, p) => { const s = xs.slice().sort((a, b) => a - b); if (!s.length) return null; const k = (s.length - 1) * p; const lo = Math.floor(k); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (k - lo); };
const redondea = (x, d = 2) => (x == null || Number.isNaN(x) ? null : Number(x.toFixed(d)));
function entropia(cuentas) {
  const total = Object.values(cuentas).reduce((a, b) => a + b, 0);
  if (!total) return 0;
  return -Object.values(cuentas).reduce((h, c) => { const p = c / total; return h + p * Math.log2(p); }, 0);
}
const ESCALAS = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonicminor: [0, 2, 3, 5, 7, 8, 11], pentatonic: [0, 2, 4, 7, 9], minorpentatonic: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10], wholetone: [0, 2, 4, 6, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10],
};
function gradosEscala(nombre) {
  const clave = String(nombre || 'major').toLowerCase().replace(/[^a-z]/g, '');
  return ESCALAS[clave] || (clave.includes('minor') ? ESCALAS.minor : ESCALAS.major);
}

// ── referencia: corpus real por género (melodía) ──────────────────────────────
// Tokens "grado:duración" por acorde. De ahí salen las franjas de conjunto/salto,
// entropía de intervalos y variedad de duraciones que el género REAL exhibe.
function referenciaDelCorpus() {
  let corpus;
  try { corpus = JSON.parse(fs.readFileSync(path.join(RAIZ, 'assets/training/melody-corpus.json'), 'utf8')); } catch { return {}; }
  const GRADO = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
  const porGenero = {};
  for (const [genero, porAcorde] of Object.entries(corpus.genres || {})) {
    const frases = Object.values(porAcorde).flat().filter(Array.isArray);
    const conj = [], ent = [], durs = [];
    for (const frase of frases) {
      const alturas = [], duraciones = [];
      for (const tok of frase) {
        const m = /^([b#]?)(\d)(?::(\d+))?$/.exec(String(tok));
        if (!m) continue;
        let st = GRADO[m[2]] ?? 0; if (m[1] === 'b') st -= 1; if (m[1] === '#') st += 1;
        alturas.push(st); duraciones.push(Number(m[3] || 2));
      }
      if (alturas.length < 3) continue;
      const iv = alturas.slice(1).map((a, i) => Math.abs(a - alturas[i]));
      conj.push(iv.filter((x) => x <= 2).length / iv.length);
      const cuentas = {}; iv.forEach((x) => { cuentas[Math.min(x, 12)] = (cuentas[Math.min(x, 12)] || 0) + 1; });
      ent.push(entropia(cuentas));
      const cd = {}; duraciones.forEach((d) => { cd[d] = (cd[d] || 0) + 1; }); durs.push(entropia(cd));
    }
    if (conj.length >= 5) {
      porGenero[genero] = {
        frases: conj.length,
        conjunto: [percentil(conj, 0.1), percentil(conj, 0.9)],
        entropiaIntervalos: [percentil(ent, 0.1), percentil(ent, 0.9)],
        variedadDuraciones: [percentil(durs, 0.1), percentil(durs, 0.9)],
      };
    }
  }
  return porGenero;
}

// ── métricas por canción ──────────────────────────────────────────────────────
function notasDePista(snapshot, filtro) {
  const clips = Object.values(snapshot.midiClips || {}).filter((c) => filtro(c));
  const notas = [];
  for (const clip of clips) {
    const traza = clip.__compositionTrace || {};
    const inicio = Number(traza.startBar || 0) * PASOS_POR_COMPAS;
    for (const n of clip.notes || []) notas.push({ ...n, abs: inicio + n.startStep, seccion: traza.section || null, clip: clip.id });
  }
  return notas.sort((a, b) => a.abs - b.abs);
}
function metricasMelodia(notas) {
  if (notas.length < 8) return { notas: notas.length, insuficiente: true };
  const alturas = notas.map((n) => n.pitch);
  const iv = alturas.slice(1).map((a, i) => Math.abs(a - alturas[i]));
  const cuentas = {}; iv.forEach((x) => { cuentas[Math.min(x, 12)] = (cuentas[Math.min(x, 12)] || 0) + 1; });
  const cd = {}; notas.forEach((n) => { cd[n.durationSteps] = (cd[n.durationSteps] || 0) + 1; });
  // motivos: n-gramas de 4 intervalos con signo; proporción de n-gramas que aparecen ≥2 veces
  const firmados = alturas.slice(1).map((a, i) => a - alturas[i]);
  const ngr = {}; for (let i = 0; i + 4 <= firmados.length; i++) { const k = firmados.slice(i, i + 4).join(','); ngr[k] = (ngr[k] || 0) + 1; }
  const totalNgr = Object.values(ngr).reduce((a, b) => a + b, 0);
  const repetidos = Object.values(ngr).filter((c) => c >= 2).reduce((a, b) => a + b, 0);
  // frases: hueco ≥ 1 negra entre fin de nota y siguiente ataque
  const frases = []; let actual = [notas[0]];
  for (let i = 1; i < notas.length; i++) {
    const fin = notas[i - 1].abs + notas[i - 1].durationSteps;
    if (notas[i].abs - fin >= NEGRA) { frases.push(actual); actual = []; }
    actual.push(notas[i]);
  }
  frases.push(actual);
  const cierres = frases.map((f) => f[f.length - 1].durationSteps);
  return {
    notas: notas.length,
    conjunto: redondea(iv.filter((x) => x <= 2).length / iv.length),
    saltosGrandes: redondea(iv.filter((x) => x >= 7).length / iv.length),
    ambito: Math.max(...alturas) - Math.min(...alturas),
    entropiaIntervalos: redondea(entropia(cuentas)),
    variedadDuraciones: redondea(entropia(cd)),
    motivosRepetidos: redondea(totalNgr ? repetidos / totalNgr : 0),
    frases: frases.length,
    largoMedioFrase: redondea(notas.length / frases.length, 1),
    cierresEnReposo: redondea(cierres.filter((d) => d >= NEGRA).length / cierres.length),
  };
}
function metricasArmonia(snapshot, notasMelodia, notasAcordes) {
  // La raíz POR COMPÁS sale de las trazas de los clips de acordes/bajo (chordRootMidi +
  // startBar): `lineaDeTiempo.raiz` es la raíz de la CANCIÓN (cambia solo al modular), y
  // medir el movimiento armónico con ella daba "0,1 cambios por 8 compases" en jazz.
  // Solo compases DENTRO de la canción: los clips se escriben por delante (hasta el 66 en una
  // canción de 64) y la "última raíz" era la de la canción siguiente → 35/48 "sin cadencia".
  const largoCancion = largoEfectivo(snapshot).largo;
  const porCompas = new Map();
  for (const c of Object.values(snapshot.midiClips || {})) {
    const t = c.__compositionTrace || {};
    if (!/^(chords|bass|pad|keys)$/i.test(t.trackId || c.trackId || '')) continue;
    const raiz = Number(t.chordRootMidi); const desde = Number(t.startBar); const largo = Number(t.durationBars || 1);
    if (!Number.isFinite(raiz) || !Number.isFinite(desde)) continue;
    for (let b = desde; b < desde + largo; b++) if (b < largoCancion && !porCompas.has(b)) porCompas.set(b, raiz);
  }
  const linea = Array.isArray(snapshot.lineaDeTiempo) ? snapshot.lineaDeTiempo : [];
  const raices = porCompas.size >= 4
    ? [...porCompas.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r)
    : linea.map((b) => b.raiz).filter((r) => Number.isFinite(r));
  const cambios = raices.slice(1).filter((r, i) => r !== raices[i]).length;
  const compases = raices.length || 1;
  // La TÓNICA es la de la canción (raíz de frase del estado / lineaDeTiempo), no el primer
  // acorde: medir "fuera de escala" contra el primer acorde daba 60 % en un jazz correcto.
  const raizCancion = Number(snapshot.state && snapshot.state.autoComposerPhraseRoot);
  const tonica = Number.isFinite(raizCancion) ? raizCancion % 12 : (linea.length && Number.isFinite(linea[0].raiz) ? linea[0].raiz % 12 : (raices.length ? raices[0] % 12 : null));
  const ultima = raices.length ? raices[raices.length - 1] % 12 : null;
  const escala = gradosEscala(snapshot.state && snapshot.state.autoComposerScale);
  const fuera = (notas) => {
    if (!notas.length || tonica == null) return null;
    // raíz por compás para medir contra la ESCALA de la tónica de la canción, no del acorde
    const f = notas.filter((n) => !escala.includes(((n.pitch - tonica) % 12 + 12) % 12)).length;
    return redondea(f / notas.length);
  };
  // CADENCIA FINAL EN LAS NOTAS, no en la traza: la traza guarda el acorde BASE del clip y el
  // clip que contiene el último compás puede ser ya la intro siguiente. Se mira el bajo real:
  // clase de altura más grave en el último compás de la canción (I = cierra) y en el
  // penúltimo (V = cadencia auténtica; otra cosa = plagal/modal/rota).
  // Si el bajo va por el sinte de pasos (bassDelegadoAlSinte, electrónicos) no hay clip de
  // bajo: se mira la nota más grave de acordes/pad en ese compás.
  const notasBajo = notasDePista(snapshot, (c) => /^bass/i.test(c.trackId || ''));
  const notasGraves = notasBajo.length ? notasBajo : notasDePista(snapshot, (c) => /chords|pad|keys/i.test(c.trackId || ''));
  const pcGraveEn = (bar) => { const xs = notasGraves.filter((n) => Math.floor(n.abs / PASOS_POR_COMPAS) === bar); return xs.length ? ((Math.min(...xs.map((n) => n.pitch)) - (tonica ?? 0)) % 12 + 12) % 12 : null; };
  // VENTANA DE CIERRE, no compás exacto (medido 2026-09-07 sobre 144 canciones): la cadencia
  // V→I de chord-moment cae un compás ANTES de la frontera de fase en classical/orchestral/
  // cinematic (60-61 de 63) y un compás DESPUÉS en pop/trance (62-63): los relojes de fase,
  // de sección de banda y de chord-moment difieren en ±1 compás en la frontera. Aquí se
  // acepta la tónica en cualquiera de los dos últimos compases antes de la fase intro; el
  // desfase en sí queda anotado como hallazgo (ver PROVENANCE/memoria), no se tapa.
  // Para el CIERRE manda la frontera de FASE (intro siguiente), no la etiqueta de sección de
  // los clips: el contexto de arreglo marca 'Intro' un compás antes y dejaba fuera la tónica
  // de pop/rock/soul, que cae en el último compás antes de la fase intro.
  const lineaFase = Array.isArray(snapshot.lineaDeTiempo) ? snapshot.lineaDeTiempo : [];
  const reintroFase = lineaFase.find((b) => b.bar > 8 && /intro/i.test(b.fase) && !/intro/i.test((lineaFase[b.bar - 1] || {}).fase || ''));
  const finReal = reintroFase ? reintroFase.bar : (Number.isFinite(largoCancion) ? largoCancion : raices.length);
  const ultimos = [finReal - 1, finReal - 2].map((b) => [b, tonica == null ? null : pcGraveEn(b)]).filter(([, pc]) => pc != null);
  const barTonica = ultimos.find(([, pc]) => pc === 0);
  const gradoFinal = ultimos.length ? ultimos[0][1] : null;
  const gradoPenultimo = barTonica ? pcGraveEn(barTonica[0] - 1) : (ultimos[1] ? ultimos[1][1] : null);
  const cierraEnTonica = gradoFinal == null ? null : !!barTonica;
  const cadenciaFinal = gradoFinal == null ? null : (barTonica ? `${gradoPenultimo === 7 ? 'auténtica V→I' : gradoPenultimo === 5 ? 'plagal IV→I' : `${gradoPenultimo}→I`}${barTonica[0] === finReal - 1 ? '' : ' (un compás antes del fin)'}` : `sin cierre (acaba en ${gradoFinal})`);
  return {
    compasesMedidos: raices.length,
    cadenciaFinal,
    gradoFinal,
    cambiosDeRaizPor8: redondea(cambios / compases * 8, 1),
    raicesDistintas: new Set(raices.map((r) => r % 12)).size,
    vuelveALaTonica: cierraEnTonica,
    fueraDeEscalaMelodia: fuera(notasMelodia),
    fueraDeEscalaAcordes: fuera(notasAcordes),
  };
}
function metricasRitmo(snapshot, notasBajo) {
  const barras = Array.isArray(snapshot.drumBars) ? snapshot.drumBars : [];
  const porSeccion = {};
  for (const b of barras) { (porSeccion[b.section] = porSeccion[b.section] || []).push(b.totalHits || 0); }
  const densidad = {}; for (const [s, xs] of Object.entries(porSeccion)) densidad[s] = redondea(mediana(xs), 1);
  const todas = barras.map((b) => b.totalHits || 0);
  const media = todas.length ? todas.reduce((a, b) => a + b, 0) / todas.length : 0;
  const varianza = todas.length ? Math.sqrt(todas.reduce((a, x) => a + (x - media) ** 2, 0) / todas.length) : 0;
  const fuera = notasBajo.filter((n) => n.abs % NEGRA !== 0).length;
  return {
    compasesBateria: barras.length,
    densidadPorSeccion: densidad,
    contrasteDeDensidad: redondea(media ? varianza / media : 0),
    fills: barras.filter((b) => b.fill).length,
    sincopaBajo: redondea(notasBajo.length ? fuera / notasBajo.length : null),
  };
}
// LARGO EFECTIVO de la canción. El estado declara 64 (autoComposerSongLengthBars) pero el reloj
// unificado hace canción = ciclo efectivo (48 en EDM, 40 en el resto no-banda, 64 en géneros de
// forma; apply-macro-structure.js). Los lotes viejos no capturan autoComposerEffectiveCycleBars,
// así que se infiere: la canción termina donde la fase vuelve a "intro" después del compás 8.
function largoEfectivo(snapshot) {
  const explicito = Number(snapshot.state && snapshot.state.autoComposerEffectiveCycleBars);
  if (Number.isFinite(explicito) && explicito > 0) return { largo: explicito, origen: 'ciclo efectivo publicado' };
  const declarado = Number(snapshot.state && snapshot.state.autoComposerSongLengthBars) || Infinity;
  const linea = Array.isArray(snapshot.lineaDeTiempo) ? snapshot.lineaDeTiempo : [];
  const reintro = linea.find((b) => b.bar > 8 && /intro/i.test(b.fase) && !/intro/i.test((linea[b.bar - 1] || {}).fase || ''));
  // Los clips se escriben con la sección de band-composer: el primer clip 'Intro' después de
  // material que no lo era marca la canción siguiente UN compás antes que la fase macro
  // (medido: cadencia V→I en 60-61, clips 'Intro' desde el 62, fase 'intro' en el 63).
  let reintroClips = null; let vistoNoIntro = false;
  for (const c of Object.values(snapshot.midiClips || {}).sort((a, b) => Number((a.__compositionTrace || {}).startBar || 0) - Number((b.__compositionTrace || {}).startBar || 0))) {
    const t = c.__compositionTrace || {}; const sb = Number(t.startBar); const sec = String(t.section || '');
    if (!Number.isFinite(sb)) continue;
    if (!/intro/i.test(sec)) vistoNoIntro = true;
    else if (vistoNoIntro && sb > 8) { reintroClips = sb; break; }
  }
  const candidatos = [reintro ? reintro.bar : null, reintroClips].filter((x) => Number.isFinite(x));
  if (candidatos.length) return { largo: Math.min(...candidatos), origen: reintroClips && reintroClips === Math.min(...candidatos) ? 'inferido: los clips pasan a Intro' : 'inferido: la fase vuelve a intro' };
  return { largo: declarado, origen: 'declarado' };
}
function metricasForma(snapshot) {
  // La captura llega hasta el compás 63 y el 63 ya es la INTRO de la canción siguiente (y los
  // clips se escriben por delante, hasta el 66): sin recortar, TODAS las canciones daban "el
  // arco vuelve a empezar". Se recorta a la longitud declarada y se ignora una fase final de
  // ≤2 compases que sea intro.
  const { largo, origen: origenLargo } = largoEfectivo(snapshot);
  const linea = (Array.isArray(snapshot.lineaDeTiempo) ? snapshot.lineaDeTiempo : []).filter((b) => b.bar < largo);
  const fases = []; for (const b of linea) { if (!fases.length || fases[fases.length - 1].fase !== b.fase) fases.push({ fase: b.fase, desde: b.bar, compases: 0 }); fases[fases.length - 1].compases++; }
  if (fases.length > 1 && /intro/i.test(fases[fases.length - 1].fase) && fases[fases.length - 1].compases <= 2) fases.pop();
  const secuencia = fases.map((f) => f.fase);
  const picos = fases.filter((f) => /peak|drop|climax|chorus/i.test(f.fase));
  const outros = fases.filter((f) => /outro|ending/i.test(f.fase)).length;
  const total = linea.length || 1;
  const primerPico = picos.length ? picos[0].desde / total : null;
  // energía por compás: suma de volúmenes de pistas activas → ¿el arco crece?
  const energia = linea.map((b) => Object.values(b.volumenes || {}).reduce((a, v) => a + (v > 0 ? v : 0), 0));
  const tercios = [0, 1, 2].map((t) => { const xs = energia.slice(Math.floor(t * energia.length / 3), Math.floor((t + 1) * energia.length / 3)); return xs.length ? redondea(xs.reduce((a, b) => a + b, 0) / xs.length, 2) : null; });
  return {
    compases: linea.length,
    largoEfectivo: Number.isFinite(largo) ? largo : linea.length,
    origenLargo,
    fases: secuencia,
    vueltasDelArco: Math.max(0, secuencia.filter((f) => /intro/i.test(f)).length - 1) + (outros > 1 ? outros - 1 : 0),
    primerPicoEn: redondea(primerPico),
    energiaPorTercio: tercios,
    despedidas: outros,
  };
}

// ── franjas: corpus si lo hay, si no el resto de canciones (control negativo) ─
function fueraDeFranja(valor, franja) {
  if (valor == null || !franja || franja[0] == null) return null;
  if (valor < franja[0]) return { lado: 'bajo', distancia: redondea(franja[0] - valor) };
  if (valor > franja[1]) return { lado: 'alto', distancia: redondea(valor - franja[1]) };
  return null;
}

function main() {
  if (!fs.existsSync(DIR_SNAPSHOTS)) { console.error(`✗ no existe ${path.relative(RAIZ, DIR_SNAPSHOTS)} — genera snapshots con node scripts/eval/auditoria-artistica.js`); process.exit(1); }
  const ficheros = fs.readdirSync(DIR_SNAPSHOTS).filter((f) => f.endsWith('.json')).sort();
  const referencia = referenciaDelCorpus();
  const canciones = [];
  for (const f of ficheros) {
    let s; try { s = JSON.parse(fs.readFileSync(path.join(DIR_SNAPSHOTS, f), 'utf8')); } catch { continue; }
    const genero = String((s.state && s.state.autoComposerGenre) || s.auditGenre || '').toLowerCase();
    if (!genero || (SOLO_GENERO && genero !== SOLO_GENERO)) continue;
    const melodia = notasDePista(s, (c) => /melody|lead/i.test(c.trackId || ''));
    const bajo = notasDePista(s, (c) => /^bass/i.test(c.trackId || ''));
    const acordes = notasDePista(s, (c) => /chords|pad|keys/i.test(c.trackId || ''));
    const generadores = {}; for (const c of Object.values(s.midiClips || {})) { const g = (c.__compositionTrace || {}).generator; if (g) generadores[g] = (generadores[g] || 0) + 1; }
    canciones.push({
      fichero: f, genero,
      hechos: {
        escala: s.state && s.state.autoComposerScale, raiz: s.state && s.state.autoComposerPhraseRoot, bpm: s.state && s.state.bpm,
        emocion: s.state && s.state.autoComposerSongEmotion, receta: s.runtimeInspector && s.runtimeInspector.recipe && s.runtimeInspector.recipe.name,
        largoCancion: s.state && s.state.autoComposerSongLengthBars, generadores,
        capturadoEn: s.createdAt ? new Date(s.createdAt).toISOString().slice(0, 10) : null,
      },
      melodia: metricasMelodia(melodia),
      armonia: metricasArmonia(s, melodia, acordes),
      ritmo: metricasRitmo(s, bajo),
      forma: metricasForma(s),
    });
  }
  if (!canciones.length) { console.error('✗ ningún snapshot con género'); process.exit(1); }

  // franjas de control: percentil 10-90 entre TODAS las canciones medidas
  const campos = [['melodia', 'conjunto'], ['melodia', 'entropiaIntervalos'], ['melodia', 'variedadDuraciones'], ['melodia', 'motivosRepetidos'], ['melodia', 'cierresEnReposo'], ['melodia', 'ambito'],
    ['armonia', 'cambiosDeRaizPor8'], ['armonia', 'fueraDeEscalaMelodia'], ['ritmo', 'contrasteDeDensidad'], ['ritmo', 'sincopaBajo'], ['forma', 'primerPicoEn']];
  const control = {};
  for (const [dim, campo] of campos) {
    const xs = canciones.map((c) => c[dim] && c[dim][campo]).filter((x) => typeof x === 'number');
    control[`${dim}.${campo}`] = xs.length >= 5 ? [redondea(percentil(xs, 0.1)), redondea(percentil(xs, 0.9))] : null;
  }
  for (const c of canciones) {
    c.avisos = []; c.paraOir = [];
    const ref = referencia[c.genero];
    for (const [dim, campo] of campos) {
      const valor = c[dim] && c[dim][campo];
      // La entropía del corpus sale BAJA por construcción (frases de 4-8 tokens): para esa
      // métrica manda el control (resto de canciones), no el corpus.
      const usarCorpus = ref && ref[campo] && campo !== 'entropiaIntervalos';
      const franja = usarCorpus ? ref[campo] : control[`${dim}.${campo}`];
      const origen = usarCorpus ? 'corpus del género' : 'resto de canciones';
      const fuera = fueraDeFranja(valor, franja);
      if (fuera) c.avisos.push({ dimension: dim, metrica: campo, valor, franja: franja.map((x) => redondea(x)), lado: fuera.lado, distancia: fuera.distancia, referencia: origen });
    }
    if (c.forma.vueltasDelArco > 0) c.avisos.push({ dimension: 'forma', metrica: 'vueltasDelArco', valor: c.forma.vueltasDelArco, lado: 'alto', referencia: 'la canción repite intro/outro: el bucle de la auditoría 07-23' });
    if (c.forma.largoEfectivo <= 40 && c.forma.fases.length >= 5) c.paraOir.push(`canción de ${c.forma.largoEfectivo} compases con ${c.forma.fases.length} fases (≈${Math.round(c.forma.largoEfectivo / c.forma.fases.length)} compases por fase): ¿le da tiempo a contarse? (synthwave 09-06)`);
    if (c.armonia.vuelveALaTonica === false) c.avisos.push({ dimension: 'armonia', metrica: 'vuelveALaTonica', valor: c.armonia.cadenciaFinal, lado: 'bajo', referencia: 'el bajo no acaba en la tónica: sin cadencia final (chord-moment la excluye en hipnóticos y blues)' });
    // qué merece oído: lo raro NO es lo malo — es lo que hay que escuchar antes de tocar nada
    for (const a of c.avisos) {
      if (a.metrica === 'entropiaIntervalos' && a.lado === 'alto') c.paraOir.push('melodía más impredecible que su género: ¿improvisación viva o ruido? — oír el lead');
      if (a.metrica === 'entropiaIntervalos' && a.lado === 'bajo') c.paraOir.push('melodía muy previsible para su género — ¿se recuerda o aburre?');
      if (a.metrica === 'fueraDeEscalaMelodia' && a.lado === 'alto') c.paraOir.push('transgresión alta: notas fuera de escala — ¿color (blue note, cromatismo) o desafine?');
      if (a.metrica === 'motivosRepetidos' && a.lado === 'bajo') c.paraOir.push('sin motivos que vuelvan: variedad sin hilo, o libertad — oír si hay tema');
      if (a.metrica === 'contrasteDeDensidad' && a.lado === 'bajo') c.paraOir.push('la batería no cambia entre secciones: ¿hipnosis buscada o plano?');
    }
  }
  // agregado por género (solo con ≥3 canciones se hace veredicto)
  const porGenero = {};
  for (const c of canciones) (porGenero[c.genero] = porGenero[c.genero] || []).push(c);
  const generos = {};
  for (const [g, lista] of Object.entries(porGenero)) {
    const avisos = {}; lista.forEach((c) => c.avisos.forEach((a) => { const k = `${a.dimension}.${a.metrica}:${a.lado}`; avisos[k] = (avisos[k] || 0) + 1; }));
    generos[g] = { canciones: lista.length, veredictoValido: lista.length >= 3, avisosRecurrentes: Object.entries(avisos).filter(([, n]) => n >= Math.max(1, Math.ceil(lista.length / 2))).map(([k, n]) => ({ aviso: k, canciones: n })), referenciaDeCorpus: !!referencia[g] };
  }
  const salida = { generadoEn: new Date().toISOString(), snapshots: path.relative(RAIZ, DIR_SNAPSHOTS), metodo: 'franjas p10-p90 del corpus del género (melodía) o del resto de canciones; fuera de franja = aviso, no defecto', control, canciones, generos };

  // consola
  console.log(`\n  FICHA DE CANCIÓN — ${canciones.length} canción(es), ${Object.keys(generos).length} género(s), ${Object.keys(referencia).length} con corpus de referencia\n`);
  for (const c of canciones.slice().sort((a, b) => b.avisos.length - a.avisos.length)) {
    const h = c.hechos; const m = c.melodia; const ar = c.armonia; const fo = c.forma;
    console.log(`  ${c.genero.padEnd(14)} ${String(h.escala || '').padEnd(10)} ${String(h.bpm || '').padStart(3)} bpm  emoción=${h.emocion || '-'}  fases=${fo.fases.length}  avisos=${c.avisos.length}`);
    if (SOLO_GENERO) {
      console.log(`      melodía: conjunto ${m.conjunto} · entropía ${m.entropiaIntervalos} · motivos ${m.motivosRepetidos} · frases ${m.frases} (cierran en reposo ${m.cierresEnReposo}) · ámbito ${m.ambito} st`);
      console.log(`      armonía: ${ar.cambiosDeRaizPor8} cambios de raíz/8 compases · ${ar.raicesDistintas} raíces · fuera de escala ${ar.fueraDeEscalaMelodia} · vuelve a la tónica: ${ar.vuelveALaTonica}`);
      console.log(`      ritmo:   contraste de densidad ${c.ritmo.contrasteDeDensidad} · fills ${c.ritmo.fills} · síncopa del bajo ${c.ritmo.sincopaBajo}`);
      console.log(`      forma:   ${fo.fases.join(' → ')} · pico en ${fo.primerPicoEn} · energía por tercios ${fo.energiaPorTercio.join(' / ')}`);
      for (const a of c.avisos) console.log(`      ⚑ ${a.dimension}.${a.metrica} = ${a.valor} (${a.lado}${a.franja ? `, franja ${a.franja.join('–')} según ${a.referencia}` : `: ${a.referencia}`})`);
      for (const p of c.paraOir) console.log(`      👂 ${p}`);
    }
  }
  const recurrentes = Object.entries(generos).filter(([, g]) => g.avisosRecurrentes.length);
  if (!SOLO_GENERO) console.log(`\n  Con ≥3 canciones por género: ${Object.values(generos).filter((g) => g.veredictoValido).length}/${Object.keys(generos).length} (con una sola canción la ficha es una PISTA, no un veredicto).`);
  if (!SOLO_GENERO) console.log('  Detalle de una canción: --genero <clave>. Para el informe: --json reportes/ficha-de-cancion.json');
  if (SALIDA_JSON) { fs.mkdirSync(path.dirname(path.resolve(RAIZ, SALIDA_JSON)), { recursive: true }); fs.writeFileSync(path.resolve(RAIZ, SALIDA_JSON), JSON.stringify(salida, null, 2)); console.log(`  JSON: ${SALIDA_JSON}`); }
  void recurrentes;
}
main();
