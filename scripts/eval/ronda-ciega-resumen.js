#!/usr/bin/env node
/**
 * RONDA CIEGA, RESUMEN — lo que oyeron los invitados, todos juntos (2026-12-16)
 * ================================================================================================
 * La ronda del autor dice si ÉL distingue el motor; lleva meses afinándolo a su oído, así que no dice qué oye
 * quien no lo ha construido. Las rondas con `participante` (ronda-ciega.html, pantalla de inicio) son de otras
 * personas: esto las junta y contesta tres cosas:
 *   1. ¿distinguen el programa de una grabación real? — aciertos sobre el total de parejas, con la probabilidad
 *      de sacar eso o más contestando al azar (binomial exacta, p = 0,5). Con pocas parejas no hay conclusión,
 *      y se dice.
 *   2. ¿cuál prefieren? — sobre las parejas en las que eligieron (las de «me da igual» se cuentan aparte).
 *   3. ¿en qué estilos y por qué se nota? — por género, y lo que marcaron en «en qué se le notó».
 * Separa a quienes tocan, pinchan o producen del resto: un músico oye cosas que el público de una fiesta no.
 *
 *   npm run ronda:resumen                 # los invitados (la ronda del autor, en una línea aparte)
 *   npm run ronda:resumen -- --md         # además lo deja en reportes/eval/ronda-ciega-resumen.md
 *   npm run ronda:resumen -- --snapshot=snapshot-2026-12-16   # solo las rondas de ese snapshot
 * Lee docs/escucha/ronda-ciega.json. No mide nada del motor: solo cuenta respuestas.
 * Síntomas: «¿qué dijo la gente?», «¿se distingue de un disco?», «cifra de la prueba a ciegas», «resumen de participantes».
 */
'use strict';
const fs = require('fs'); const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');
const argOf = (nombre, porDefecto) => { const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`)); return hit ? hit.slice(nombre.length + 3) : porDefecto; };
const SOLO_SNAPSHOT = argOf('snapshot', null);
const ESCRIBIR_MD = process.argv.includes('--md');
const PAREJAS_MINIMAS_PARA_CONCLUIR = 50;   // por debajo, la franja de azar es tan ancha que casi todo cabe

let datos;
try { datos = JSON.parse(fs.readFileSync(path.join(RAIZ, 'docs/escucha/ronda-ciega.json'), 'utf8')); }
catch (error) { console.error('no se pudo leer docs/escucha/ronda-ciega.json: ' + error.message); process.exit(1); }
const rondas = (datos.rondas || []).filter((ronda) => !SOLO_SNAPSHOT || ronda.snapshot === SOLO_SNAPSHOT);
const deInvitados = rondas.filter((ronda) => ronda.participante);
const delAutor = rondas.filter((ronda) => !ronda.participante);

// P(X ≥ aciertos) con X ~ Binomial(total, 0,5): lo que saldría contestando a cara o cruz.
function probabilidadDeTantoOMasAlAzar(aciertos, total) {
  let coeficiente = 1; let acumulado = 0;   // C(total, k) / 2^total, de k = 0 hacia arriba
  for (let k = 0; k <= total; k++) {
    if (k > 0) coeficiente = coeficiente * (total - k + 1) / k;
    if (k >= aciertos) acumulado += coeficiente;
  }
  return acumulado / Math.pow(2, total);
}
const porciento = (parte, total) => (total ? Math.round(100 * parte / total) + ' %' : '—');

function contar(respuestas) {
  const conPreferencia = respuestas.filter((respuesta) => respuesta.prefiereMotor !== null && respuesta.prefiereMotor !== undefined);
  return {
    parejas: respuestas.length,
    aciertos: respuestas.filter((respuesta) => respuesta.acerto).length,
    eligieron: conPreferencia.length,
    prefierenPrograma: conPreferencia.filter((respuesta) => respuesta.prefiereMotor).length,
  };
}
function lineaDeCuenta(cuenta) {
  return `${cuenta.aciertos}/${cuenta.parejas} aciertos (${porciento(cuenta.aciertos, cuenta.parejas)}) · prefieren el programa ${cuenta.prefierenPrograma}/${cuenta.eligieron} (${porciento(cuenta.prefierenPrograma, cuenta.eligieron)}) · «me da igual» ${cuenta.parejas - cuenta.eligieron}`;
}

const lineas = [];
const decir = (texto) => lineas.push(texto);
decir(`# Ronda ciega — resumen de invitados${SOLO_SNAPSHOT ? ' (' + SOLO_SNAPSHOT + ')' : ''}`);
decir('');
if (!deInvitados.length) {
  decir('Todavía no hay rondas de invitados. En `ronda-ciega.html`, quien escucha pone su nombre en la pantalla de inicio.');
} else {
  const todas = deInvitados.flatMap((ronda) => ronda.respuestas || []);
  const total = contar(todas);
  const personas = new Set(deInvitados.map((ronda) => ronda.participante.toLowerCase()));
  const alAzar = probabilidadDeTantoOMasAlAzar(total.aciertos, total.parejas);
  decir(`**Personas: ${personas.size} · rondas: ${deInvitados.length} · parejas: ${total.parejas}.**`);
  decir('');
  decir(`- Distinguir el programa: ${total.aciertos} de ${total.parejas} (${porciento(total.aciertos, total.parejas)}). Contestando al azar, sacar eso o más pasa ${(100 * alAzar).toFixed(alAzar < 0.01 ? 2 : 0)} de cada 100 veces.`);
  if (total.parejas < PAREJAS_MINIMAS_PARA_CONCLUIR) decir(`  - Con ${total.parejas} parejas todavía no hay conclusión: hacen falta unas ${PAREJAS_MINIMAS_PARA_CONCLUIR} (cinco personas).`);
  else if (alAzar < 0.05) decir('  - Se distingue: esto no sale por casualidad.');
  else decir('  - No se distingue por encima del azar.');
  decir(`- Preferencia, cuando eligen: el programa ${total.prefierenPrograma} de ${total.eligieron} (${porciento(total.prefierenPrograma, total.eligieron)}); «me da igual» en ${total.parejas - total.eligieron}.`);
  decir('');

  decir('## Quién toca y quién no');
  decir('');
  for (const [etiqueta, filtro] of [['tocan, pinchan o producen', (ronda) => ronda.tocaMusica === true], ['no tocan', (ronda) => ronda.tocaMusica === false], ['no lo dijeron', (ronda) => ronda.tocaMusica !== true && ronda.tocaMusica !== false]]) {
    const delGrupo = deInvitados.filter(filtro);
    if (delGrupo.length) decir(`- ${etiqueta} (${delGrupo.length} ${delGrupo.length === 1 ? 'ronda' : 'rondas'}): ${lineaDeCuenta(contar(delGrupo.flatMap((ronda) => ronda.respuestas || [])))}`);
  }
  decir('');

  decir('## Por estilo (de más a menos delatado)');
  decir('');
  decir('| estilo | parejas | aciertan | prefieren el programa | en qué se notó |');
  decir('|---|---|---|---|---|');
  const porGenero = {};
  for (const respuesta of todas) (porGenero[respuesta.genero] = porGenero[respuesta.genero] || []).push(respuesta);
  const filasDeGenero = Object.entries(porGenero).map(([genero, respuestas]) => ({ genero, respuestas, cuenta: contar(respuestas) }))
    .sort((una, otra) => (otra.cuenta.aciertos / otra.cuenta.parejas) - (una.cuenta.aciertos / una.cuenta.parejas) || otra.cuenta.parejas - una.cuenta.parejas);
  for (const { genero, respuestas, cuenta } of filasDeGenero) {
    const motivos = {};
    for (const respuesta of respuestas) for (const motivo of respuesta.delato || []) motivos[motivo] = (motivos[motivo] || 0) + 1;
    const motivosOrdenados = Object.entries(motivos).sort((uno, otro) => otro[1] - uno[1]).map(([motivo, veces]) => `${motivo} ×${veces}`).join(', ');
    decir(`| ${genero} | ${cuenta.parejas} | ${porciento(cuenta.aciertos, cuenta.parejas)} | ${porciento(cuenta.prefierenPrograma, cuenta.eligieron)} | ${motivosOrdenados || '—'} |`);
  }
  decir('');
  decir('Con una o dos parejas por estilo, la fila es una pista de dónde mirar, no una medida.');
  decir('');

  decir('## Por persona');
  decir('');
  for (const ronda of deInvitados) {
    const toca = ronda.tocaMusica === true ? 'toca' : ronda.tocaMusica === false ? 'no toca' : 'sin dato';
    decir(`- ${ronda.participante} (${toca}, ${ronda.fecha}, ${ronda.snapshot}): ${lineaDeCuenta(contar(ronda.respuestas || []))}`);
  }
  const notas = deInvitados.flatMap((ronda) => (ronda.respuestas || []).filter((respuesta) => respuesta.nota).map((respuesta) => `- ${ronda.participante}, ${respuesta.genero}: «${respuesta.nota}»`));
  if (notas.length) { decir(''); decir('## Lo que escribieron'); decir(''); for (const nota of notas) decir(nota); }
}
decir('');
if (delAutor.length) {
  const ultimaDelAutor = delAutor[delAutor.length - 1];
  decir(`Ronda del autor (la que lee el boletín), ${ultimaDelAutor.fecha}, ${ultimaDelAutor.snapshot}: ${lineaDeCuenta(contar(ultimaDelAutor.respuestas || []))}`);
}

console.log(lineas.join('\n'));
if (ESCRIBIR_MD) {
  const carpeta = path.join(RAIZ, 'reportes', 'eval'); fs.mkdirSync(carpeta, { recursive: true });
  const rutaInforme = path.join(carpeta, 'ronda-ciega-resumen.md');
  fs.writeFileSync(rutaInforme, lineas.join('\n') + '\n');
  console.log('\n→ ' + path.relative(RAIZ, rutaInforme));
}
