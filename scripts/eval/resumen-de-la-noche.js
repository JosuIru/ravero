#!/usr/bin/env node
/**
 * RESUMEN DE LA NOCHE — lo que dejaron el juez de caras y el barrido nocturno, en una pantalla (2026-11-19)
 * ================================================================================================
 * Para empezar la mañana sin abrir dos informes: qué caras empeoraron (con lo nuevo de cada una), qué hallazgos nuevos
 * trajo el barrido, los tres géneros peores y si alguna de las dos pasadas se quedó a medias. Unas veinte líneas; el
 * detalle sigue en reportes/juez/AAAA-MM-DD.{md,json}, reportes/barrido-nocturno/ultimo.{md,json} y reportes/declarado/ultimo.md
 * (timbres que una cara declara y no suenan nunca, 2026-11-20).
 *
 *   npm run noche                 # la última noche
 *   npm run noche -- --json       # lo mismo como datos
 * Solo lee archivos: no abre Chrome ni mide nada.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const leerJson = (ruta) => { try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (error) { return null; } };
const horasDesde = (ruta) => { try { return Math.round((Date.now() - fs.statSync(ruta).mtimeMs) / 360000) / 10; } catch (error) { return null; } };

// ── el juez: el informe fechado más reciente (las pasadas a mano van a a-mano.json y no cuentan) ──
const carpetaDelJuez = path.join(RAIZ, 'reportes', 'juez');
const informesDelJuez = fs.existsSync(carpetaDelJuez)
  ? fs.readdirSync(carpetaDelJuez).filter((nombre) => /^\d{4}-\d{2}-\d{2}\.json$/.test(nombre)).sort() : [];
// El más reciente que sea una pasada de TURNO. Los informes anteriores al 11-19 no llevan la marca, y entonces una
// pasada a mano pisaba el del día: de esos solo valen los de 30 caras o más (un turno son ~70).
const esDeTurno = (informe) => Boolean(informe) && (informe.pasada === 'turno' || (!informe.pasada && (informe.juicios || []).length >= 30));
const rutaDelJuez = informesDelJuez.map((nombre) => path.join(carpetaDelJuez, nombre)).reverse().find((ruta) => esDeTurno(leerJson(ruta))) || null;
const juez = rutaDelJuez ? leerJson(rutaDelJuez) : null;
const juicios = (juez && juez.juicios) || [];
const de = (estado) => juicios.filter((juicio) => juicio.comparacion && juicio.comparacion.estado === estado);
const empeoran = de('empeora').map((juicio) => ({ cara: `${juicio.genero}:${juicio.cara}${juicio.cancion > 1 ? `#${juicio.cancion}` : ''}`, carta: juicio.cartaCumple, antes: juicio.comparacion.cartaAntes, nuevos: juicio.comparacion.nuevos || [] }));
// Desde el 12-17 el juez rota de canción: la que oye por primera vez no empeora, pero puede traer fallos que las otras no.
const nombreDeLaCancion = (juicio) => `${juicio.genero}:${juicio.cara}${juicio.cancion > 1 ? `#${juicio.cancion}` : ''}`;
const cancionesConFallo = de('cancion-nueva').filter((juicio) => (juicio.comparacion.nuevos || []).length)
  .map((juicio) => ({ cara: nombreDeLaCancion(juicio), nuevos: juicio.comparacion.nuevos }))
  .sort((una, otra) => Number(otra.nuevos.some((clave) => clave.startsWith('CARTA:'))) - Number(una.nuevos.some((clave) => clave.startsWith('CARTA:'))));
const nuevasConFallo = de('nueva').filter((juicio) => juicio.carta && juicio.carta.noCumple && juicio.carta.noCumple.length)
  .map((juicio) => `${juicio.genero}:${juicio.cara} (${juicio.cartaCumple} %)`);

// ── el barrido ──
const rutaDelBarrido = path.join(RAIZ, 'reportes', 'barrido-nocturno', 'ultimo.json');
const barrido = leerJson(rutaDelBarrido);
const peores = ((barrido && barrido.ranking) || []).filter((fila) => fila.gravedad > 0).slice(0, 3)
  .map((fila) => `${fila.genero}${fila.cara ? ` (${fila.cara})` : ''} ${fila.gravedad}`);
const timbresMovidos = ((barrido && barrido.timbre) || []).filter((caso) => caso.movido).map((caso) => caso.caso);

// ── declarado que no suena (2026-11-20, paso final del guion nocturno: scripts/eval/declarado-que-no-suena.js) ──
const rutaDelDeclarado = path.join(RAIZ, 'reportes', 'declarado', 'ultimo.json');
const declarado = leerJson(rutaDelDeclarado);

// ── escritor común (2026-12-12, los domingos tras el barrido: scripts/eval/barrido-nocturno.sh) ──
const rutaDelEscritorComun = path.join(RAIZ, 'reportes', 'escritor-comun', 'ultimo.json');
const escritorComun = leerJson(rutaDelEscritorComun);
const figurasPrestadas = (((escritorComun && escritorComun.agregados) || {})['escritor-comun'] || []).filter((fila) => fila.marca)
  .map((fila) => `${fila.genero} ${fila.pista} ${fila.compartidoPct} % (${fila.escritor}) ← ${fila.conQuien}`);

// ── el audio contra las referencias del usuario (2026-12-16, tras el barrido: scripts/oido/noche-contra-referencias.py) ──
const rutaDeReferencias = path.join(RAIZ, 'reportes', 'oido', 'noche-referencias', 'ultimo.json');
const contraReferencias = leerJson(rutaDeReferencias);
const generosDeAnoche = Object.values((contraReferencias && contraReferencias.deHoy) || {});

const resumen = {
  juez: juez ? { informe: path.basename(rutaDelJuez, '.json'), haceHoras: horasDesde(rutaDelJuez), caras: juicios.length,
    empeoran, cancionesConFallo, nuevasConFallo, mejoran: de('mejora').length, sinFijar: de('sin-fijar').map((juicio) => `${juicio.genero}:${juicio.cara}`) } : null,
  barrido: barrido ? { haceHoras: horasDesde(rutaDelBarrido), commit: String(barrido.commit || '').slice(0, 9), cortado: barrido.cortado || null,
    sinCenso: (barrido.sinCenso || []).length, sinBalance: (barrido.sinBalance || []).length,
    sinBalanceConCambioPropio: barrido.sinBalanceConCambioPropio || null, ruido: barrido.ruido ? barrido.ruido.gravedad : null,
    nuevos: barrido.nuevos || [], resueltos: (barrido.resueltos || []).length, peores, timbresMovidos } : null,
  declarado: declarado ? { haceHoras: horasDesde(rutaDelDeclarado), casos: (declarado.casos || []).length,
    nuevos: (declarado.casos || []).filter((caso) => !caso.aceptado).map((caso) => `${caso.genero}:${caso.cara} ${caso.pista} ${caso.declarado}→${(caso.sonaron || []).join('/')}`),
    errores: (declarado.errores || []).length, generos: declarado.generos, sinMedir: (declarado.sinMedir || []).length } : null,
  escritorComun: escritorComun ? { haceHoras: horasDesde(rutaDelEscritorComun), figurasPrestadas } : null,
  contraReferencias: contraReferencias ? { haceHoras: horasDesde(rutaDeReferencias), cortado: contraReferencias.cortado || null,
    conjunto: contraReferencias.conjunto || null,
    generos: generosDeAnoche.filter((entrada) => entrada.total).sort((una, otra) => una.dentro / una.total - otra.dentro / otra.total)
      .map((entrada) => `${entrada.genero} ${entrada.dentro}/${entrada.total}${entrada.antes ? ` (antes ${entrada.antes.dentro})` : ''}`),
    sinMedir: generosDeAnoche.filter((entrada) => !entrada.total).map((entrada) => entrada.genero) } : null,
};

if (process.argv.includes('--json')) { console.log(JSON.stringify(resumen, null, 1)); process.exit(0); }

const lineas = [];
if (!resumen.juez) lineas.push('JUEZ: sin informe.');
else {
  const j = resumen.juez;
  lineas.push(`JUEZ ${j.informe} (hace ${j.haceHoras} h): ${j.caras} caras · empeoran ${j.empeoran.length} · nuevas con fallo de carta ${j.nuevasConFallo.length} · mejoran ${j.mejoran}`);
  for (const cara of j.empeoran) lineas.push(`  ✗ ${cara.cara}${Number.isFinite(cara.antes) && cara.antes !== cara.carta ? ` carta ${cara.antes} → ${cara.carta} %` : ''} · nuevo: ${cara.nuevos.join(', ')}`);
  if (j.cancionesConFallo.length) {
    const aLaVista = 12;
    lineas.push(`  canción oída por primera vez, con fallos que las otras de su cara no tenían: ${j.cancionesConFallo.length} (los de carta primero)`);
    for (const cancion of j.cancionesConFallo.slice(0, aLaVista)) lineas.push(`    ? ${cancion.cara} · ${cancion.nuevos.join(', ')}`);
    if (j.cancionesConFallo.length > aLaVista) lineas.push(`    … y ${j.cancionesConFallo.length - aLaVista} más en el informe`);
  }
  if (j.nuevasConFallo.length) lineas.push(`  nuevas: ${j.nuevasConFallo.slice(0, 8).join(', ')}${j.nuevasConFallo.length > 8 ? ` … y ${j.nuevasConFallo.length - 8} más` : ''}`);
  if (j.sinFijar.length) lineas.push(`  no se pudo fijar: ${j.sinFijar.join(', ')}`);
  if (j.haceHoras !== null && j.haceHoras > 30) lineas.push('  ⚠ el informe tiene más de un día: ¿corrió el juez anoche? (reportes/juez/registro.log)');
}
if (!resumen.barrido) lineas.push('BARRIDO: sin informe.');
else {
  const b = resumen.barrido;
  lineas.push(`BARRIDO (hace ${b.haceHoras} h, commit ${b.commit}): ${b.nuevos.length} hallazgos nuevos · ${b.resueltos} dejaron de salir${b.cortado ? ` · PARCIAL (${b.cortado}): sin censo ${b.sinCenso}, sin balance ${b.sinBalance}${b.sinBalanceConCambioPropio ? ` (${b.sinBalanceConCambioPropio.length} con cambio propio${b.sinBalanceConCambioPropio.length ? ': ' + b.sinBalanceConCambioPropio.join(', ') : ''})` : ''}` : ''}${b.ruido !== null ? ` · ruido de la medida ±${b.ruido}` : ''}`);
  for (const clave of b.nuevos.slice(0, 8)) lineas.push(`  + ${clave}`);
  if (b.nuevos.length > 8) lineas.push(`  … y ${b.nuevos.length - 8} más`);
  if (b.peores.length) lineas.push(`  peores: ${b.peores.join(' · ')}`);
  if (b.timbresMovidos.length) lineas.push(`  timbres que cambiaron de sonido: ${b.timbresMovidos.join(', ')}`);
  if (b.haceHoras !== null && b.haceHoras > 30) lineas.push('  ⚠ el informe tiene más de un día: ¿corrió el barrido anoche? (reportes/barrido-nocturno/registro.log)');
}
if (resumen.declarado) {
  const d = resumen.declarado;
  lineas.push(`DECLARADO QUE NO SUENA (hace ${d.haceHoras} h): ${d.nuevos.length} nuevos de ${d.casos}${d.errores ? ` · ${d.errores} errores` : ''}${d.sinMedir ? ` · ⚠ PARCIAL: ${d.sinMedir} de ${d.generos} géneros sin medir` : ''}${d.nuevos.length ? ' — detalle en reportes/declarado/ultimo.md' : ''}`);
  for (const caso of d.nuevos.slice(0, 5)) lineas.push(`  + ${caso}`);
}
if (resumen.escritorComun) {
  const e = resumen.escritorComun;
  lineas.push(`ESCRITOR COMÚN (domingos, hace ${e.haceHoras} h): ${e.figurasPrestadas.length} pistas tocan la figura de otro género${e.figurasPrestadas.length ? ' — npm run que "escritor común"' : ''}`);
  for (const caso of e.figurasPrestadas.slice(0, 6)) lineas.push(`  + ${caso}`);
}
if (resumen.contraReferencias) {
  const r = resumen.contraReferencias;
  const conjunto = r.conjunto && r.conjunto.total ? `${Math.round(100 * r.conjunto.dentro / r.conjunto.total)} % de las medidas dentro del rango de tus referencias (géneros medidos: ${r.conjunto.generos})` : 'sin géneros medidos todavía';
  lineas.push(`AUDIO CONTRA REFERENCIAS (hace ${r.haceHoras} h): ${conjunto}${r.cortado ? ` · PARCIAL (${r.cortado})` : ''} — detalle en reportes/oido/noche-referencias/ultimo.md`);
  if (r.generos.length) lineas.push(`  anoche: ${r.generos.join(' · ')}`);
  if (r.sinMedir.length) lineas.push(`  sin medir: ${r.sinMedir.join(', ')}`);
  if (r.haceHoras !== null && r.haceHoras > 30) lineas.push('  ⚠ el informe tiene más de un día: ¿corrió anoche? (reportes/barrido-nocturno/registro.log)');
}
console.log(lineas.join('\n'));
