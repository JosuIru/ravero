#!/usr/bin/env node
/**
 * BOLETÍN — la nota de cada área, medida, con su curva (PLAN-DIEZ §2, 2026-10-16).
 * ================================================================================================
 * La auditoría del 10-16 puso notas de JUICIO (cinco lectores opinando). Esto las sustituye por
 * notas MEDIDAS: lee el último censo (lectores sobre el arnés), los baselines de la red y git,
 * compara cada indicador con su franja de `docs/referencias-sonido/franjas.json` y puntúa de 0 a
 * 10. Guarda cada pasada en reportes/boletin/<fecha>.json para ver la curva, no solo el punto.
 *
 *   node scripts/eval/boletin.js                       # con el censo que haya (reportes/eval/censo.json)
 *   node scripts/eval/boletin.js --censo=reportes/eval/censo-creacion-10-16.json
 *   node scripts/eval/boletin.js --trinquete           # falla si alguna área baja respecto al boletín anterior
 *   npm run boletin:noche                              # censo de 12 géneros × 3 canciones y luego esto (DE NOCHE)
 *
 * REGLAS. Un indicador con franja 'provisional' no puede pasar de 9: el 10 exige franja de corpus o
 * de referencia real. La nota de área es la MEDIA de sus indicadores; la global, la media de áreas.
 * Puntuación: dentro de la franja = 10; fuera, baja linealmente con la distancia (escala = el valor
 * de partida del 10-16 vale 2). No mide lo artístico: eso es la ronda ciega del usuario.
 * Síntomas: «¿cómo vamos?», «¿ha mejorado la melodía?», «nota de partida».
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const argOf = (nombre, porDefecto) => { const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`)); return hit ? hit.slice(nombre.length + 3) : porDefecto; };
const FRANJAS = JSON.parse(fs.readFileSync(path.join(RAIZ, 'docs/referencias-sonido/franjas.json'), 'utf8')).indicadores;
const RUTA_CENSO = path.resolve(RAIZ, argOf('censo', 'reportes/eval/censo.json'));
const CARPETA = path.join(RAIZ, 'reportes', 'boletin');

function leerJson(ruta, porDefecto) { try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (error) { return porDefecto; } }
const censo = leerJson(RUTA_CENSO, null);

// ---- Fuentes -------------------------------------------------------------------------------
function medidaDelCenso(campo) {
  // Media, entre canciones, de un número del hallazgo informativo MELODIA («paso 41 %», «estribillo sobre verso 0.5 st»).
  if (!censo) return null;
  const valores = [];
  for (const entrada of censo.informe) for (const hallazgo of entrada.hallazgos) {
    if (hallazgo.clase !== 'MELODIA') continue;
    const trozo = hallazgo.detalle.split(' · ').find((t) => t.startsWith(campo + ' '));
    if (!trozo) continue;
    const numero = parseFloat(trozo.slice(campo.length).replace('%', '').trim());
    if (Number.isFinite(numero)) valores.push(numero);
  }
  return valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
}
function proporcionDeClase(clase) {
  // Canciones (no pistas) en las que el lector acusa, sobre las canciones censadas.
  if (!censo) return null;
  const canciones = censo.informe.filter((e) => !e.error);
  if (!canciones.length) return null;
  return canciones.filter((e) => e.hallazgos.some((h) => h.clase === clase && !h.informativo)).length / canciones.length;
}
function medidaInformativa(clase, campo) {
  // Media de un número de cualquier hallazgo informativo («resueltas 4 %» de EXPRESION).
  if (!censo) return null;
  const valores = [];
  for (const entrada of censo.informe) for (const hallazgo of entrada.hallazgos) {
    if (hallazgo.clase !== clase) continue;
    const trozo = hallazgo.detalle.split(' · ').find((t) => t.startsWith(campo + ' '));
    const numero = trozo ? parseFloat(trozo.slice(campo.length).replace('%', '').trim()) : NaN;
    if (Number.isFinite(numero)) valores.push(numero);
  }
  return valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
}
function parecidoEntreCanciones() {
  // Jaccard de las huellas motívicas (HUELLA-TEMA) entre canciones del MISMO género, promediado.
  if (!censo) return null;
  const porGenero = {};
  for (const entrada of censo.informe) {
    const huella = entrada.hallazgos.find((h) => h.clase === 'HUELLA-TEMA');
    if (!huella) continue;
    const celdas = new Set(((huella.detalle.match(/celdas=(\S*)/) || [])[1] || '').split('|').filter(Boolean));
    (porGenero[entrada.genero] = porGenero[entrada.genero] || []).push(celdas);
  }
  const parecidos = [];
  for (const huellas of Object.values(porGenero)) {
    for (let i = 0; i < huellas.length; i++) for (let j = i + 1; j < huellas.length; j++) {
      const union = new Set([...huellas[i], ...huellas[j]]);
      if (!union.size) continue;
      parecidos.push([...huellas[i]].filter((c) => huellas[j].has(c)).length / union.size);
    }
  }
  return parecidos.length ? parecidos.reduce((a, b) => a + b, 0) / parecidos.length : null;
}
function guardian(nombre) {
  const baseline = (archivo) => leerJson(path.join(RAIZ, 'scripts/audit', archivo), {});
  if (nombre === 'tamano-funciones>=500') return Object.values(baseline('tamano-funciones-baseline.json')).filter((n) => n >= 500).length;
  if (nombre === 'catch-mudos') return Object.values(baseline('catch-mudos-baseline.json')).reduce((a, b) => a + b, 0);
  if (nombre === 'globals') { const b = baseline('globals-baseline.json'); return Array.isArray(b) ? b.length : Object.keys(b).length; }
  if (nombre === 'knobs' || nombre === 'knobs-maduros') {
    try {
      const lista = JSON.parse(execSync('node scripts/audit/censo-de-knobs.js --json', { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
      return nombre === 'knobs' ? lista.length : lista.filter((k) => /MADURO/i.test(String(k.veredicto))).length;
    } catch (error) { return null; }
  }
  return null;
}
function git(que) {
  if (que === 'master..HEAD') { try { return Number(execSync('git rev-list --count master..HEAD', { cwd: RAIZ, encoding: 'utf8' }).trim()); } catch (error) { return null; } }
  return null;
}
function rondaCiega() {
  // La última ronda ciega del usuario (docs/escucha/ronda-ciega.json): % de aciertos al señalar el motor.
  const datos = leerJson(path.join(RAIZ, 'docs/escucha/ronda-ciega.json'), { rondas: [] });
  // Las rondas con `participante` son de invitados (2026-12-16): no mueven este indicador, que es el oído del autor.
  // Se leen juntas con `npm run ronda:resumen`.
  const delAutor = datos.rondas.filter((ronda) => !ronda.participante);
  const ultima = delAutor[delAutor.length - 1];
  if (!ultima) return null;
  // Solo cuenta distinguir el motor (2026-10-20). Antes, preferirlo ≥ 40 % valía como no distinguirlo, y la primera
  // ronda dio un 10 con 100 % de aciertos: las preferencias caían donde la referencia FMA ni era del género.
  return ultima.aciertos;
}
function veredictos() {
  const datos = leerJson(path.join(RAIZ, 'docs/escucha/veredictos.json'), { veredictos: {} }).veredictos;
  const lista = Object.values(datos).filter((v) => v.veredicto);
  return lista.length ? lista.filter((v) => (v.estado || 'oido') === 'oido' || v.estado === 'ciego').length / lista.length : null;
}
// ¿CORRIÓ EL LECTOR? (2026-11-05, auditoría: el boletín del 10-20 dio 7,6 con un censo pequeño). Una clase que nadie
// buscó no aparece en el censo, y `proporcionDeClase` la contaba como 0 % = nota 9-10: «ritmo 10» sin haber medido
// el ritmo. El censo apunta ahora qué lectores corrieron; en los viejos, se infiere de los hallazgos (un lector que no
// encontró nada se da por no corrido: mejor «sin dato» que un 10 falso).
function lectorCorrio(nombre) {
  if (!censo || !nombre) return true;
  if (Array.isArray(censo.lectores)) return censo.lectores.includes(nombre);
  return censo.informe.some((entrada) => (entrada.hallazgos || []).some((hallazgo) => hallazgo.lector === nombre));
}
function medir(indicador) {
  const [tipo, ...resto] = indicador.fuente.split(':');
  if (tipo === 'censo') {
    if (!lectorCorrio(indicador.lector)) return null;
    if (resto[0] === 'MELODIA') return medidaDelCenso(resto[1]);
    if (resto[0] === 'clase') return proporcionDeClase(resto[1]);
    if (resto[0] === 'parecido') return parecidoEntreCanciones();
    return medidaInformativa(resto[0], resto[1]);
  }
  if (tipo === 'guardian') return guardian(resto[0]);
  if (tipo === 'git') return git(resto[0]);
  if (tipo === 'veredictos') return veredictos();
  if (tipo === 'rondas') return rondaCiega();
  return null;
}

// ---- Puntuación ----------------------------------------------------------------------------
function puntuar(indicador, valor) {
  if (valor === null || !Number.isFinite(valor)) return null;
  const [minimo, maximo] = indicador.franja10;
  let nota;
  if (valor >= minimo && valor <= maximo) nota = 10;
  else {
    // Distancia a la franja, en unidades de «escala»: el valor de partida (auditoría 10-16) vale 2.
    const distancia = valor < minimo ? minimo - valor : valor - maximo;
    const partida = indicador.escala ? Math.abs(indicador.escala[0] - indicador.escala[1]) : Math.max(1, (maximo - minimo) || Math.abs(maximo) || 1);
    nota = Math.max(0, 10 - 8 * (distancia / partida));
  }
  if (indicador.estado === 'provisional') nota = Math.min(9, nota);
  return Math.round(nota * 10) / 10;
}

const filas = [];
for (const [nombre, indicador] of Object.entries(FRANJAS)) {
  const valor = medir(indicador);
  filas.push({ indicador: nombre, area: nombre.split('.')[0], valor, nota: puntuar(indicador, valor), estado: indicador.estado, franja10: indicador.franja10 });
}
const areas = {};
for (const fila of filas) if (fila.nota !== null) (areas[fila.area] = areas[fila.area] || []).push(fila.nota);
const notaDeArea = Object.fromEntries(Object.entries(areas).map(([area, notas]) => [area, Math.round(10 * notas.reduce((a, b) => a + b, 0) / notas.length) / 10]));
const global = Object.values(notaDeArea).length ? Math.round(10 * Object.values(notaDeArea).reduce((a, b) => a + b, 0) / Object.values(notaDeArea).length) / 10 : null;

// ---- Salida --------------------------------------------------------------------------------
const formato = (valor) => valor === null ? '—' : (Math.abs(valor) < 1 && valor !== 0 ? (100 * valor).toFixed(0) + ' %' : String(Math.round(valor * 10) / 10));
console.log(`BOLETÍN ${new Date().toISOString().slice(0, 10)}${censo ? ` · censo ${path.relative(RAIZ, RUTA_CENSO)} (${censo.informe.length} canciones, ${censo.generadoEn.slice(0, 10)})` : ' · SIN CENSO (solo código y proceso)'}`);
for (const [area, nota] of Object.entries(notaDeArea).sort((a, b) => a[1] - b[1])) {
  console.log(`\n  ${area.toUpperCase().padEnd(11)} ${String(nota).padStart(4)}`);
  for (const fila of filas.filter((f) => f.area === area)) {
    console.log(`    ${fila.indicador.padEnd(26)} ${formato(fila.valor).padStart(7)}  franja [${fila.franja10.join(', ')}]  → ${fila.nota === null ? '—' : fila.nota}${fila.estado === 'provisional' ? '  (provisional: tope 9)' : ''}`);
  }
}
console.log(`\n  GLOBAL ${global}   (${filas.filter((f) => f.nota === null).length} indicadores sin dato)`);
// --exigir-censo (el de noche): una fila musical vacía es un censo que no midió lo que el boletín puntúa → falla.
const filasMusicalesVacias = filas.filter((fila) => FRANJAS[fila.indicador].fuente.startsWith('censo:') && fila.valor === null);
if (filasMusicalesVacias.length) {
  console.log(`\n  ⚠ ${filasMusicalesVacias.length} filas del censo SIN DATO: ${filasMusicalesVacias.map((fila) => fila.indicador).join(', ')}`);
  if (process.argv.includes('--exigir-censo')) process.exitCode = 2;
}

fs.mkdirSync(CARPETA, { recursive: true });
const anteriores = fs.readdirSync(CARPETA).filter((a) => a.endsWith('.json')).sort();
const anterior = anteriores.length ? leerJson(path.join(CARPETA, anteriores[anteriores.length - 1]), null) : null;
const salida = { fecha: new Date().toISOString(), censo: censo ? path.relative(RAIZ, RUTA_CENSO) : null, commit: (() => { try { return execSync('git rev-parse --short HEAD', { cwd: RAIZ, encoding: 'utf8' }).trim(); } catch (error) { return null; } })(), areas: notaDeArea, global, filas };
fs.writeFileSync(path.join(CARPETA, `${salida.fecha.slice(0, 16).replace(/[:T]/g, '-')}.json`), JSON.stringify(salida, null, 1));
if (anterior) {
  const bajan = Object.entries(notaDeArea).filter(([area, nota]) => anterior.areas && anterior.areas[area] !== undefined && nota < anterior.areas[area] - 0.05);
  if (bajan.length) {
    console.log(`\n  ↓ bajan respecto a ${anterior.fecha.slice(0, 10)}: ${bajan.map(([a, n]) => `${a} ${anterior.areas[a]} → ${n}`).join(' · ')}`);
    if (process.argv.includes('--trinquete')) process.exitCode = 1;
  } else console.log(`\n  = ninguna área baja respecto a ${anterior.fecha.slice(0, 10)}`);
}
