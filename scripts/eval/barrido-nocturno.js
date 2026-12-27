#!/usr/bin/env node
/**
 * BARRIDO NOCTURNO — el informe de "¿qué género suena peor?" listo por la mañana (2026-10-07)
 * ================================================================================================
 * El usuario: "es un rollo cada vez que queremos revisar tener que estar horas esperando". Las varas que
 * miden el SONIDO (balance real por pista) van a reloj de pared —reproducen de verdad— y el portátil se
 * calienta; un barrido de los 68 géneros eran 2 h. Esto lo hace de madrugada y solo con lo que cambió:
 *
 *   1. HUELLA MIDI de cada género (clip-midi-fingerprint --semilla-por-genero: una sesión de Chrome).
 *   2. CLAVE por género = su huella MIDI + una firma de los archivos que cambian el NIVEL sin cambiar las
 *      notas (audio, instrumentos, efectos, tablas de mezcla, gobernadores de volumen, las propias varas).
 *      Si la clave no cambió desde la última noche, se reutiliza su medida: un arreglo en ska no obliga a
 *      remedir los otros 67. OJO: es una heurística de archivos; `--todo` la ignora, y los domingos se
 *      remide todo para que nada se quede rancio más de una semana.
 *   3. Para los que cambian: PRIMERO el censo de fallos objetivos (LECTORES_DE_LA_NOCHE: roce, afinación,
 *      "compone y no suena", fallos silenciosos, timbre duplicado, silencio pegado) y DESPUÉS eval:balance
 *      (ventana pronto: --settle=10 --measure=4, la que no cae en el puente). En TANDAS, esperando ENTRE
 *      tandas a que el portátil baje de 85 °C: pausar a mitad de una medida provocaba timeouts. Cada tanda
 *      se guarda al acabar; pasado --horas (2,5) o si el calor no cede, se corta y el informe sale PARCIAL.
 *   4. INFORME: lo NUEVO desde el informe anterior y los peores, con su causa →
 *      reportes/barrido-nocturno/ultimo.md (+ fecha + json).
 *
 *   node scripts/eval/barrido-nocturno.js                 # lo que cambió desde la última vez
 *   node scripts/eval/barrido-nocturno.js --todo          # todo
 *   node scripts/eval/barrido-nocturno.js --genres=ska,jazz --salida=/ruta/a/reportes
 * Programado con scripts/eval/barrido-nocturno.sh (systemd --user, 01:30 desde el 12-13): ver su cabecera.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const criptografia = require('crypto');
const { execFileSync, spawnSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const argOf = (nombre, porDefecto) => {
  const hallado = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hallado ? hallado.slice(nombre.length + 3) : porDefecto;
};
const SALIDA = path.resolve(argOf('salida', path.join(RAIZ, 'reportes', 'barrido-nocturno')));
const TODO = process.argv.includes('--todo') || new Date().getDay() === 0;
const TANDA = Math.max(1, Number(argOf('tanda', 6)) || 6);
const SEMILLA = Number(argOf('semilla', 7)) || 7;   // --semilla=N: una segunda opinión con otra canción
// 75 → 85 °C (2026-11-07): con Ravero sonando en la pestaña del usuario toda la noche el portátil no baja de 79-81 °C
// ni en reposo, y el barrido esperaba 40 min y se rendía: 13 noches seguidas sin informe (10-25 → 11-07). Aquí 90 °C
// trabajando es normal (10-08); el apagón del 09-25 fue MIDIENDO por encima de 90, y eso sigue sin pasar.
const TEMPERATURA_MAXIMA = Number(argOf('temperatura', 85)) || 85;
// PRESUPUESTO DE NOCHE (2026-11-09). systemd mata el servicio a las 4 h y el lanzador puede esperar una al candado:
// el 11-09 midió el balance de 72 géneros durante 4 h, lo mataron antes del censo y no quedó NADA (la caché se
// escribía al final). Ahora cada tanda se guarda al acabar y, pasado el presupuesto o si el calor no cede, el
// barrido se CORTA y escribe el informe con lo que hay: una noche a medias suma, no se repite entera.
// 2,5 → 3 h (2026-11-19): el balance de los 73 géneros son ~2,3 h y con 2,5 h de noche se quedaban sin medir entre 13 y
// 31 cada madrugada. Con el arranque a las 03:30 y una hora de espera al candado como mucho, 3 h caben en las 4 de systemd.
const HORAS_DE_NOCHE = Number(argOf('horas', 3)) || 3;
const FIN_DE_LA_NOCHE = Date.now() + HORAS_DE_NOCHE * 3600e3;
class BarridoCortado extends Error {}
// Lo que el censo de la noche lee: fallos OBJETIVOS (el motor no hace lo que dice), no de gusto. Salen de
// clasificar los fixes de sep-nov: «escrito y no suena» y «timbre duplicado o ajeno» eran ~75 arreglos y solo
// compone-y-no-suena se miraba cada noche. tempo-de-la-cara no entra: su clase TEMPO describe, no acusa.
// registro-del-banco (11-09): calibrado sobre 439 canciones cacheadas de 69 géneros, acusa 7 pistas — no hace ruido.
// ciclo-de-ocho (12-22): la armonía giró semanas cada 7 compases en once géneros sin que nada lo viera; 0 falsos en 12 canciones sanas.
const LECTORES_DE_LA_NOCHE = ['roce', 'afinacion', 'compone-y-no-suena', 'fallos-silenciosos', 'timbre', 'silencio-pegado', 'registro-del-banco', 'ciclo-de-ocho'];
// hardstyle e indusjungle (2026-12-08): tienen ficha en el inventario pero no son géneros del motor, son CARAS (la receta
// 'hardstyle' de edm y la 'indus-jungle' de fusión). Medidas como género caían a uno por defecto: «género-sin-mapa», cara
// vacía y las dos con la misma gravedad 23,9 y los mismos motivos. Un fantasma en «Los peores»; sus caras ya se miden dentro.
const GENEROS_VIRTUALES = new Set(['mixed', 'orbita', 'sueno', 'palimpsesto-hard', 'hardstyle', 'indusjungle']);
const PREFIJO_CPU = ['taskset', '-c', '0-1', 'nice', '-n', '19'];

// Lo que cambia lo que el CENSO lee sin cambiar las notas. Va aparte de la firma de nivel: retocar un lector
// no obliga a remedir el balance (la medida cara, a reloj de pared) de los 72 géneros.
const ARCHIVOS_DE_CENSO = ['scripts/eval/lectores', 'scripts/eval/censo.js', 'scripts/lib/arnes-cancion.js'];
// Lo que cambia el NIVEL sin cambiar las notas: si cambia, se remide todo.
const ARCHIVOS_DE_NIVEL = [
  'src/audio', 'src/instruments', 'src/effects', 'src/config/mix-target-table.js',
  'src/autocomposer/apply-volume-balance.js', 'src/autodj/colchon-por-excepcion.js',
  'src/autodj/section-orchestration.js', 'src/autodj/director-musical.js', 'src/core/set-channel-volume.js',
  'scripts/eval/track-balance.js', 'scripts/lib/arnes-cancion.js',
];

// Hora y fecha LOCALES (2026-11-19): toISOString da la UTC, así que el registro iba una hora por detrás del reloj de
// systemd y un barrido lanzado antes de la 01:00 se habría fechado en la víspera (le pasaba al juez de caras).
const ahoraLocal = () => { const ahora = new Date(); return new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000).toISOString(); };
function registro(texto) { console.log(`[${ahoraLocal().slice(11, 19)}] ${texto}`); }

function generosDelCatalogo() {
  const inventario = fs.readFileSync(path.join(RAIZ, 'docs/INVENTARIO-MOTOR.md'), 'utf8');
  return [...inventario.matchAll(/^### ([a-z][a-z-]*)\s*$/gm)].map((m) => m[1]).filter((g) => !GENEROS_VIRTUALES.has(g));
}

function firmaDe(rutas) {
  const archivos = execFileSync('git', ['ls-files', ...rutas], { cwd: RAIZ }).toString().split('\n').filter(Boolean).sort();
  const hash = criptografia.createHash('sha1');
  for (const archivo of archivos) hash.update(archivo).update(fs.readFileSync(path.join(RAIZ, archivo)));
  return hash.digest('hex').slice(0, 12);
}

// LA FILA DE MEZCLA DE CADA GÉNERO (2026-11-19). La firma de nivel es de todos a la vez: basta un commit al día en audio,
// instrumentos o mezcla (hay unos seis) para que los 73 géneros queden «por medir» cada noche, y el balance, que va a
// reloj de pared (~2 min por género), no llega a todos. No se puede saber a qué géneros toca un cambio en el motor de
// sonido, pero sí cuáles cambiaron ELLOS: su huella MIDI (otras notas) o su fila en la tabla de mezcla. Esos van primero.
function filasDeMezclaPorGenero(generos) {
  let tabla = '';
  try { tabla = fs.readFileSync(path.join(RAIZ, 'src/config/mix-target-table.js'), 'utf8'); } catch (e) { return {}; }
  const lineas = tabla.split('\n');
  return Object.fromEntries(generos.map((genero) => {
    const suyas = lineas.filter((linea) => new RegExp(`^\\s+["']?${genero}["']?\\s*:`).test(linea));
    return [genero, criptografia.createHash('sha1').update(suyas.join('\n')).digest('hex').slice(0, 10)];
  }));
}

function temperatura() {
  try {
    const salida = execFileSync('sensors', { encoding: 'utf8' });
    const m = salida.match(/Package id 0:\s*\+?([\d.]+)/);
    return m ? Number(m[1]) : null;
  } catch (e) { return null; }
}

// SIN RENDIRSE A LOS 40 MIN (2026-12-15): el 12-14 y el 12-15 el barrido esperó 40 min a 91-95 °C, se rindió a las 03:00
// con hora y media de noche por delante y no midió el balance de NINGÚN género dos noches seguidas. Ahora espera lo que
// quede de noche: medir no empieza por encima de TEMPERATURA_MAXIMA (eso no cambia), pero si el portátil enfría a las
// 03:30 aún mide una tanda; y lo que mida se guarda y mañana sigue por lo pendiente.
function esperarAQueEnfrie() {
  for (let intento = 0; ; intento += 1) {
    const grados = temperatura();
    if (grados === null || grados < TEMPERATURA_MAXIMA) {
      // Que el registro diga que ESPERÓ y cuánto: con solo la línea de "espero" parecía que seguía sin
      // esperar (leído así el 10-08: bajaba de 78 a <75 en 20 s y el lote siguiente volvía a subir a 80).
      if (intento > 0) registro(`  ${grados} °C tras ${intento * 20} s: sigo`);
      return;
    }
    if (intento === 0) registro(`${grados} °C: espero a que baje de ${TEMPERATURA_MAXIMA}`);
    if (Date.now() > FIN_DE_LA_NOCHE) throw new BarridoCortado(`se acabó la noche esperando a que enfríe (${grados} °C)`);
    // Cada 10 min, una línea: que el registro diga que sigue esperando y a cuánto.
    if (intento > 0 && intento % 30 === 0) registro(`  sigue a ${grados} °C tras ${intento / 3} min`);
    spawnSync('sleep', ['20']);
  }
}

function correr(argumentos, etiqueta) {
  if (Date.now() > FIN_DE_LA_NOCHE) throw new BarridoCortado(`se acabaron las ${HORAS_DE_NOCHE} h de la noche`);
  esperarAQueEnfrie();
  registro(etiqueta);
  const resultado = spawnSync(PREFIJO_CPU[0], PREFIJO_CPU.slice(1).concat(argumentos), { cwd: RAIZ, encoding: 'utf8', maxBuffer: 256 << 20 });
  if (resultado.status !== 0 && resultado.status !== 1) registro(`  ⚠ salió con ${resultado.status}: ${String(resultado.stderr || '').slice(-300)}`);
  return resultado;
}

function huellasPorGenero(generos) {
  const temporal = path.join(SALIDA, '.huellas.json');
  correr(['node', 'scripts/eval/clip-midi-fingerprint.js', `--genres=${generos.join(',')}`, '--semilla-por-genero', `--out=${temporal}`],
    `huella MIDI de ${generos.length} géneros`);
  const datos = JSON.parse(fs.readFileSync(temporal, 'utf8'));
  return Object.fromEntries((datos.porGenero || []).map((g) => [g.genre, g.hash]));
}

function medirBalance(generos, alAcabarLaTanda) {
  for (let inicio = 0; inicio < generos.length; inicio += TANDA) {
    const tanda = generos.slice(inicio, inicio + TANDA);
    const temporal = path.join(SALIDA, '.balance.json');
    correr(['node', 'scripts/eval/track-balance.js', `--genres=${tanda.join(',')}`, `--semilla=${SEMILLA}`, '--measure=4', '--settle=10', `--out=${temporal}`],
      `balance ${inicio + 1}-${inicio + tanda.length} de ${generos.length}: ${tanda.join(', ')}`);
    try {
      const porGenero = {};
      for (const r of JSON.parse(fs.readFileSync(temporal, 'utf8')).resultados || []) porGenero[r.genre] = r;
      alAcabarLaTanda(porGenero);
    } catch (e) { registro(`  ⚠ sin balance para ${tanda.join(', ')}`); }
  }
}

function medirCenso(generos, alAcabarLaTanda) {
  for (let inicio = 0; inicio < generos.length; inicio += TANDA) {
    const tanda = generos.slice(inicio, inicio + TANDA);
    const temporal = path.join(SALIDA, '.censo.json');
    correr(['node', 'scripts/eval/censo.js', `--lectores=${LECTORES_DE_LA_NOCHE.join(',')}`, `--genres=${tanda.join(',')}`, '--canciones=2', `--out=${temporal}`],
      `censo ${inicio + 1}-${inicio + tanda.length} de ${generos.length}`);
    try {
      const porGenero = {};
      for (const cancion of JSON.parse(fs.readFileSync(temporal, 'utf8')).informe || []) {
        // Una canción que dio ERROR no cuenta como «limpia»: su género se queda sin entrada y se reintenta mañana.
        if (cancion.error) continue;
        const lista = porGenero[cancion.genero] || (porGenero[cancion.genero] = []);
        for (const h of cancion.hallazgos || []) if (!h.informativo) lista.push({ cancion: cancion.numeroCancion, clase: h.clase, pista: h.pista, detalle: h.detalle });
      }
      alAcabarLaTanda(porGenero);
    } catch (e) { registro(`  ⚠ sin censo para ${tanda.join(', ')}`); }
  }
}

// Gravedad de un género: lo que más se oye primero. Voz principal enterrada o muda (el fallo de ska), luego
// desafinado y roces del censo, luego el resto de pistas fuera de su objetivo.
const PESO_CENSO = {
  DESAFINADO: 6, 'ROCE-TENIDO': 3, ROZA: 1, MUDA: 2, 'COMPONE-Y-NO-SUENA': 2, 'NUNCA-SUENA': 2,
  'CAE-DEFECTO': 4, 'SIN-SAMPLES': 4, 'ROL-AJENO': 4, 'SIN-MAPA': 2, 'GÉNERO-SIN-MAPA': 2, OCIOSA: 1,
  'TIMBRE-DUPLICADO': 3, 'SILENCIO-PEGADO': 4, 'FUERA-DEL-BANCO': 3, 'NOTA-IMPOSIBLE': 6,
};
function medirTimbre() {
  const resultado = correr(['node', 'scripts/timbre/banco-de-timbre.js', '--comprobar'], 'timbre: instrumentos principales contra su huella');
  try {
    const informe = JSON.parse(fs.readFileSync(path.join(RAIZ, 'reportes/timbre/comprobar/informe.json'), 'utf8'));
    return informe.casos.map((caso) => ({ caso: caso.caso, ...(caso.huella || {}) }));
  } catch (error) {
    registro(`  ⚠ timbre sin informe (${resultado.status}): ${String(resultado.stderr || '').slice(-200)}`);
    return null;
  }
}

// LO QUE EL OÍDO YA JUZGÓ (2026-11-15, scripts/eval/barrido-oido.json): el balance acusaba «voz principal enterrada» a la
// guitarra solista de rock cada noche y el usuario la oye. Como juez-idioma.json para el juez de caras: con su razón, o no vale.
const OIDO = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'barrido-oido.json'), 'utf8')).oido
      .filter((fila) => fila.genero && fila.pista && fila.veredicto && fila.razon);
  } catch (error) { return []; }
})();
const yaJuzgadoDeOido = (genero, pista, veredicto) => OIDO.find((fila) => fila.genero === genero && fila.pista === pista
  && new RegExp(fila.veredicto).test(veredicto)) || null;

function evaluar(genero, balance, censo) {
  const motivos = [];
  let gravedad = 0;
  for (const [pista, t] of Object.entries((balance && balance.tracks) || {})) {
    const veredicto = String(t.veredicto || '');
    if (/EN-PAUSA|no-en-blueprint|opinión/.test(veredicto)) continue;
    const desv = Number(t.desvObjetivoDb);
    // VOZ PRINCIPAL = la que el DIRECTOR hace protagonista EN LA FASE MEDIDA (2026-10-08). La tabla de
    // roles de la mezcla dice "lead = protagonista" siempre; el director reparte papeles por fase, y la
    // ventana del barrido cae en el groove. En trance eso acusaba al lead (que en groove 'responde 0,5'
    // a propósito) y dejaba sin mirar al arp, que es quien manda ahí. Si el director no habla de la
    // pista, se queda la tabla de roles. Lo que el director tiene en 'descansa' no se acusa: es silencio.
    const papelDirector = t.papelDirector || null;
    if (papelDirector === 'descansa') continue;
    const deOido = yaJuzgadoDeOido(genero, pista, veredicto);
    if (deOido) { motivos.push(`${pista} ${veredicto.toLowerCase()} — apartada: el oído (${deOido.fecha}) dice que no`); continue; }
    const esVoz = papelDirector ? papelDirector === 'protagonista' : t.rol === 'protagonista';
    const notaDelPapel = papelDirector && papelDirector !== 'protagonista' && t.rol === 'protagonista'
      ? ` — el director la tiene en '${papelDirector}${Number.isFinite(t.volDirector) ? ' ' + t.volDirector : ''}' en ${t.faseDelSolo || 'esta fase'}`
      : '';
    if (/ENTERRADA|MUDA/.test(veredicto)) {
      const peso = Math.min(25, Math.abs(Number.isFinite(desv) ? desv : 15)) * (esVoz ? 1 : 0.5);
      gravedad += peso;
      motivos.push(`${pista} ${veredicto.toLowerCase()}${Number.isFinite(desv) ? ` (${desv > 0 ? '+' : ''}${desv} dB)` : ''}${esVoz ? ' — es voz principal' : notaDelPapel}`);
    } else if (/ATRONA/.test(veredicto)) {
      gravedad += Math.min(15, Math.abs(desv || 8)) * 0.6;
      motivos.push(`${pista} atrona${Number.isFinite(desv) ? ` (+${desv} dB)` : ''}`);
    }
  }
  const porClase = {};
  for (const h of censo || []) porClase[h.clase] = (porClase[h.clase] || 0) + 1;
  for (const [clase, veces] of Object.entries(porClase)) {
    gravedad += (PESO_CENSO[clase] || 1) * veces;
    const ejemplo = (censo || []).find((h) => h.clase === clase);
    motivos.push(`${clase.toLowerCase()} ×${veces} (${ejemplo.pista})`);
  }
  return { genero, cara: (balance && balance.cara) || null, gravedad: Math.round(gravedad * 10) / 10, motivos };
}

function main() {
  fs.mkdirSync(SALIDA, { recursive: true });
  const rutaCache = path.join(SALIDA, 'cache.json');
  const cache = fs.existsSync(rutaCache) ? JSON.parse(fs.readFileSync(rutaCache, 'utf8')) : {};
  const pedidos = argOf('genres', '').split(',').map((g) => g.trim()).filter(Boolean);
  const generos = pedidos.length ? pedidos : generosDelCatalogo();
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: RAIZ }).toString().trim();
  const nivel = firmaDe(ARCHIVOS_DE_NIVEL);
  const firmaDelCenso = firmaDe(ARCHIVOS_DE_CENSO);
  registro(`commit ${commit} · firma de nivel ${nivel} · firma del censo ${firmaDelCenso} · ${generos.length} géneros${TODO ? ' · TODO' : ''} · ${HORAS_DE_NOCHE} h`);

  // Los más rancios primero: si la noche se corta, mañana se sigue por donde hoy no llegó.
  const masRanciosPrimero = (campoDeFecha) => (a, b) => String((cache[a] || {})[campoDeFecha] || '').localeCompare(String((cache[b] || {})[campoDeFecha] || ''));
  const guardarCache = () => fs.writeFileSync(rutaCache, JSON.stringify(cache));
  // Hasta que la huella diga qué cambió, nada se da por «al día»: un corte antes de ella no puede decir 72 de 72.
  let pendientesDeCenso = generos.slice();
  let pendientesDeBalance = generos.slice();
  let conCambioPropio = () => true;   // hasta que la huella diga cuáles cambiaron ellos
  let motivoDelCorte = '';
  const balanceDeEstaNoche = [];
  let ruido = null;
  let timbre = null;
  try {
    const huellas = huellasPorGenero(generos);
    const claveDeCenso = (genero) => `${huellas[genero] || '?'}·${firmaDelCenso}·${LECTORES_DE_LA_NOCHE.join('+')}`;
    const claveDeBalance = (genero) => `${huellas[genero] || '?'}·${nivel}`;
    pendientesDeCenso = generos.filter((g) => TODO || !cache[g] || cache[g].claveCenso !== claveDeCenso(g) || !huellas[g]).sort(masRanciosPrimero('censoEn'));
    // Primero los que cambiaron ELLOS (notas o fila de mezcla) desde su última medida; después, los más rancios.
    const filasDeMezcla = filasDeMezclaPorGenero(generos);
    conCambioPropio = (g) => !cache[g] || !cache[g].balanceEn || cache[g].huellaDelBalance !== huellas[g] || cache[g].filaDeMezcla !== filasDeMezcla[g];
    const propiosPrimero = (a, b) => (Number(conCambioPropio(b)) - Number(conCambioPropio(a))) || masRanciosPrimero('balanceEn')(a, b);
    pendientesDeBalance = generos.filter((g) => TODO || !cache[g] || cache[g].claveBalance !== claveDeBalance(g) || !huellas[g]).sort(propiosPrimero);
    const urgentes = pendientesDeBalance.filter(conCambioPropio);
    registro(`censo: ${pendientesDeCenso.length} géneros por leer · balance: ${pendientesDeBalance.length} por medir (de ${generos.length}), ${urgentes.length} con cambio propio: ${urgentes.slice(0, 12).join(', ') || '—'}`);

    // El CENSO va primero: lee la partitura con reloj virtual (~5 min por tanda) y caza lo que está ROTO; el
    // balance reproduce a reloj de pared y es quien se come la noche. Al revés, el 11-09 no llegó a leerse nada.
    medirCenso(pendientesDeCenso, (porGenero) => {
      for (const [genero, hallazgos] of Object.entries(porGenero)) {
        cache[genero] = { ...(cache[genero] || {}), claveCenso: claveDeCenso(genero), censoEn: new Date().toISOString(), commit, censo: hallazgos };
        pendientesDeCenso = pendientesDeCenso.filter((g) => g !== genero);
      }
      guardarCache();
    });
    // EL TIMBRE DE LOS INSTRUMENTOS PRINCIPALES contra su huella (scripts/timbre/, 11-12): ~3 min, después del censo y
    // antes del balance (que se come la noche). Dice qué instrumento cambió de sonido con los commits del día, queriendo
    // o no: el arreglo que deshace otro salta aquí.
    timbre = medirTimbre();
    const alAcabarLaTandaDeBalance = (porGenero) => {
      for (const [genero, medida] of Object.entries(porGenero)) {
        balanceDeEstaNoche.push(genero);
        cache[genero] = { ...(cache[genero] || {}), claveBalance: claveDeBalance(genero), balanceEn: new Date().toISOString(), commit, balance: medida,
          huellaDelBalance: huellas[genero], filaDeMezcla: filasDeMezcla[genero] };
        pendientesDeBalance = pendientesDeBalance.filter((g) => g !== genero);
      }
      guardarCache();
    };
    const colaDeBalance = pendientesDeBalance.slice();
    medirBalance(colaDeBalance.slice(0, TANDA), alAcabarLaTandaDeBalance);
    // EL RUIDO DE LA MEDIDA (2026-11-16; docs/TESTING.md, «ventana larga y control negativo»): sin saber cuánto se mueve
    // la medida sola, un «⬆ +8» no significa nada —la ventana de 4 s salta de un silencio a una frase—. Dos géneros ya
    // medidos HOY se miden otra vez con el mismo código y la misma semilla: lo que cambie es ruido.
    // TRAS LA PRIMERA TANDA, NO AL FINAL (2026-11-19): al final nunca llegaba —el balance se come la noche y la corta—, y
    // el informe llevaba semanas diciendo «sin control todavía». Son ~4 min que hacen legibles todas las flechas.
    const deControl = balanceDeEstaNoche.slice(0, 2);
    if (deControl.length) {
      const temporalControl = path.join(SALIDA, '.control.json');
      correr(['node', 'scripts/eval/track-balance.js', `--genres=${deControl.join(',')}`, `--semilla=${SEMILLA}`, '--measure=4', '--settle=10', `--out=${temporalControl}`],
        `control de ruido: ${deControl.join(', ')} otra vez`);
      try {
        const segunda = Object.fromEntries((JSON.parse(fs.readFileSync(temporalControl, 'utf8')).resultados || []).map((r) => [r.genre, r]));
        const diferencias = deControl.filter((g) => segunda[g]).map((g) => ({ genero: g,
          diferencia: Math.abs(evaluar(g, segunda[g], (cache[g] || {}).censo).gravedad - evaluar(g, (cache[g] || {}).balance, (cache[g] || {}).censo).gravedad) }));
        if (diferencias.length) ruido = { generos: diferencias, gravedad: Math.round(Math.max(...diferencias.map((d) => d.diferencia)) * 10) / 10 };
        registro(`  ruido de la medida: ±${ruido ? ruido.gravedad : '?'} de gravedad (${diferencias.map((d) => `${d.genero} ${d.diferencia.toFixed(1)}`).join(', ')})`);
      } catch (e) { registro('  ⚠ sin control de ruido'); }
      try { fs.unlinkSync(temporalControl); } catch (e) { /* no estaba */ }
    }
    medirBalance(colaDeBalance.slice(TANDA), alAcabarLaTandaDeBalance);
  } catch (error) {
    if (!(error instanceof BarridoCortado)) throw error;
    motivoDelCorte = error.message;
    registro(`CORTADO: ${motivoDelCorte} — informe con lo guardado (faltan censo ${pendientesDeCenso.length} · balance ${pendientesDeBalance.length})`);
  }
  guardarCache();

  const anterior = fs.existsSync(path.join(SALIDA, 'ultimo.json')) ? JSON.parse(fs.readFileSync(path.join(SALIDA, 'ultimo.json'), 'utf8')) : null;
  const gravedadAnterior = Object.fromEntries(((anterior && anterior.ranking) || []).map((r) => [r.genero, r.gravedad]));
  const caraAnterior = Object.fromEntries(((anterior && anterior.ranking) || []).map((r) => [r.genero, r.cara || null]));
  const ranking = generos.map((g) => evaluar(g, (cache[g] || {}).balance, (cache[g] || {}).censo))
    .sort((a, b) => b.gravedad - a.gravedad);
  const fecha = ahoraLocal().slice(0, 10);
  // LO NUEVO: un fallo objetivo que anoche no estaba es lo primero que hay que mirar (las canciones del censo
  // son las mismas cada noche, así que un hallazgo que aparece lo trajo un commit, no el dado).
  const hallazgosCenso = generos.flatMap((g) => [...new Set(((cache[g] || {}).censo || []).map((h) => `${g} · ${h.clase} · ${h.pista}`))]).sort();
  const deAntes = anterior && Array.isArray(anterior.hallazgosCenso) ? new Set(anterior.hallazgosCenso) : null;
  const deAhora = new Set(hallazgosCenso);
  const nuevos = deAntes ? hallazgosCenso.filter((clave) => !deAntes.has(clave)) : [];
  const resueltos = deAntes ? [...deAntes].filter((clave) => !deAhora.has(clave)) : [];
  const detalleDe = (clave) => {
    const [genero, clase, pista] = clave.split(' · ');
    const hallazgo = ((cache[genero] || {}).censo || []).find((h) => h.clase === clase && h.pista === pista);
    return hallazgo ? String(hallazgo.detalle || '').slice(0, 160) : '';
  };
  const json = {
    generadoEn: new Date().toISOString(), commit, firmaDeNivel: nivel, firmaDelCenso, lectores: LECTORES_DE_LA_NOCHE,
    cortado: motivoDelCorte || null, sinCenso: pendientesDeCenso, sinBalance: pendientesDeBalance,
    sinBalanceConCambioPropio: pendientesDeBalance.filter((g) => conCambioPropio(g)),
    hallazgosCenso, nuevos, resueltos, ranking, timbre, ruido,
  };
  fs.writeFileSync(path.join(SALIDA, 'ultimo.json'), JSON.stringify(json, null, 1));
  fs.writeFileSync(path.join(SALIDA, `${fecha}.json`), JSON.stringify(json, null, 1));

  // El margen de esta noche o, si no hubo control (noche cortada), el de la anterior.
  const margenDeRuido = (ruido && ruido.gravedad) || (anterior && anterior.ruido && anterior.ruido.gravedad) || null;
  const flecha = (r) => {
    if (!(r.genero in gravedadAnterior)) return '';
    // OTRA CARA NO ES UNA REGRESIÓN (2026-11-16): si anoche sonó otra cara, la diferencia es de canción, no de commit.
    if (r.cara && caraAnterior[r.genero] && caraAnterior[r.genero] !== r.cara) return ` ↔ otra cara (${caraAnterior[r.genero]} → ${r.cara})`;
    const d = Math.round((r.gravedad - gravedadAnterior[r.genero]) * 10) / 10;
    if (margenDeRuido !== null && Math.abs(d) > 2 && Math.abs(d) <= margenDeRuido) return ` ≈ ruido (${d > 0 ? '+' : ''}${d}, margen ±${margenDeRuido})`;
    return d > 2 ? ` ⬆ +${d}` : (d < -2 ? ` ⬇ ${d}` : '');
  };
  const lineas = [
    `# Barrido nocturno — ${fecha}`,
    '',
    `Commit \`${commit}\` · censo al día en ${generos.length - pendientesDeCenso.length} de ${generos.length} géneros · balance al día en ${generos.length - pendientesDeBalance.length} (el resto, de su última medida).`,
    ...(motivoDelCorte ? [`**PARCIAL** — ${motivoDelCorte}. Sin censo de hoy: ${pendientesDeCenso.join(', ') || '—'}. Sin balance de hoy: ${pendientesDeBalance.length} (${pendientesDeBalance.filter((g) => conCambioPropio(g)).length} con cambio propio: ${pendientesDeBalance.filter((g) => conCambioPropio(g)).join(', ') || 'ninguno'}; el resto solo arrastra el cambio general del motor y conserva su última medida).`] : []),
    'Gravedad: voz principal enterrada o muda primero, luego desafinado y roces, luego el resto. Medida objetiva: el veredicto es del oído.',
    `Ruido de la medida: ${ruido ? `±${ruido.gravedad} de gravedad (${ruido.generos.map((g) => g.genero).join(', ')} medidos dos veces esta noche)` : (margenDeRuido ? `±${margenDeRuido} (de la noche anterior: esta no llegó al control)` : 'sin control todavía')}; los cambios por debajo salen como «≈ ruido».`,
    '',
    `## Nuevo desde el informe anterior (${deAntes ? nuevos.length : 'sin referencia: primera noche con esta lista'})`,
    '',
    ...(nuevos.length ? nuevos.map((clave) => `- ${clave} — ${detalleDe(clave)}`) : ['—']),
    '',
    // Corto (2026-11-19): la lista entera (38 entradas una noche) no decide nada; la completa está en el .json.
    `Dejaron de salir (${resueltos.length}): ${resueltos.length ? resueltos.slice(0, 6).join('; ') + (resueltos.length > 6 ? `; … y ${resueltos.length - 6} más (en ${fecha}.json)` : '') : '—'}`,
    '',
    '## Los peores',
    '',
    ...ranking.filter((r) => r.gravedad > 0).slice(0, 8).map((r, i) => `${i + 1}. **${r.genero}**${r.cara ? ` (${r.cara})` : ''} — gravedad ${r.gravedad}${flecha(r)}\n   ${r.motivos.slice(0, 5).join(' · ')}`),
    '',
    `## Timbre: instrumentos que cambiaron de sonido (${timbre ? timbre.filter((t) => t.movido).length + ' de ' + timbre.length : 'sin medir esta noche'})`,
    '',
    ...(timbre ? (timbre.filter((t) => t.movido).map((t) => `- ${t.caso}: peor banda ${t.peorDb >= 0 ? '+' : ''}${t.peorDb} dB, nivel ${t.nivelDb >= 0 ? '+' : ''}${t.nivelDb} dB (huella de ${t.desde}) — ¿querido? \`npm run timbre -- --casos=${t.caso}\` y, si sí, --guardar-huella`)) : []),
    ...(timbre && !timbre.some((t) => t.movido) ? ['— (todos como su huella)'] : []),
    '',
    `## Sin nada que señalar (${ranking.filter((r) => r.gravedad === 0).length})`,
    '',
    'Lista en el .json.',
    '',
  ];
  fs.writeFileSync(path.join(SALIDA, 'ultimo.md'), lineas.join('\n'));
  fs.writeFileSync(path.join(SALIDA, `${fecha}.md`), lineas.join('\n'));
  for (const temporal of ['.huellas.json', '.balance.json', '.censo.json', '.control.json']) {
    try { fs.unlinkSync(path.join(SALIDA, temporal)); } catch (e) { /* no estaba */ }
  }
  registro(`informe → ${path.join(SALIDA, 'ultimo.md')}`);
}

main();
