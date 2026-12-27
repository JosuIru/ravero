#!/usr/bin/env node
/**
 * BANCO DE TIMBRE · VEREDICTOS — ¿qué jurado acierta con el oído del usuario? (2026-11-12)
 * ============================================================================
 * «¿De qué jurado me fío para este instrumento?». El 11-10 el jurado de solos en sala pedía quitar la pantalla de la
 * guitarra y el de producción no veía nada; el oído decidió. Esto lleva la cuenta: cada vez que el usuario elige entre
 * dos variantes de un informe del banco de timbre, se apunta su elección junto a lo que prefería cada jurado, y se
 * imprime cuántas veces acertó cada uno, en total y por familia de instrumento. Sin tarjetas ni knobs (regla del
 * 10-25): lo apunta Claude de lo que el usuario dice.
 *
 *   npm run timbre:veredicto -- --informe=reportes/timbre/<etiqueta>/informe.json --caso=violin:celtic:lead --gana=sin-valle --pierde=base [--nota="menos chillón"]
 *   npm run timbre:veredicto                 # solo la tabla de aciertos
 * Almacén: scripts/timbre/veredictos.jsonl (versionado: es poco y es lo que calibra a los jurados).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const ALMACEN = path.join(__dirname, 'veredictos.jsonl');
const valorDeArgumento = (nombre) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : '';
};

/** Lo que prefiere un jurado entre dos variantes: 'gana', 'pierde' o 'empate' (diferencias por debajo de su ruido). */
function preferenciaDelJurado(datosGana, datosPierde) {
  if ('error' in datosGana && 'error' in datosPierde) {
    const diferencia = datosPierde.error - datosGana.error;   // menos error = más cerca de lo real
    return Math.abs(diferencia) < 0.1 ? 'empate' : (diferencia > 0 ? 'gana' : 'pierde');
  }
  if ('logito' in datosGana && 'logito' in datosPierde) {
    const diferencia = datosGana.logito - datosPierde.logito;   // más logito = menos máquina
    return Math.abs(diferencia) < 0.5 ? 'empate' : (diferencia > 0 ? 'gana' : 'pierde');
  }
  return null;
}

function apuntar() {
  const rutaDelInforme = path.resolve(RAIZ, valorDeArgumento('informe'));
  const informe = JSON.parse(fs.readFileSync(rutaDelInforme, 'utf8'));
  const caso = informe.casos.find((c) => c.caso === valorDeArgumento('caso')) || (informe.casos.length === 1 ? informe.casos[0] : null);
  if (!caso) throw new Error(`el informe no tiene el caso ${valorDeArgumento('caso')}: ${informe.casos.map((c) => c.caso).join(', ')}`);
  const buscar = (nombre) => {
    const variante = caso.variantes.find((v) => v.nombre === nombre);
    if (!variante) throw new Error(`no hay variante «${nombre}» en ${caso.caso}: ${caso.variantes.map((v) => v.nombre).join(', ')}`);
    return variante;
  };
  const gana = buscar(valorDeArgumento('gana'));
  const pierde = buscar(valorDeArgumento('pierde'));
  const jurados = {};
  for (const [nombre, datos] of Object.entries(gana.jurados || {})) {
    if (pierde.jurados && pierde.jurados[nombre]) jurados[nombre] = preferenciaDelJurado(datos, pierde.jurados[nombre]);
  }
  const registro = { fecha: new Date().toISOString(), caso: caso.caso, referencia: caso.referencia, gana: gana.nombre, pierde: pierde.nombre,
    knobsGana: gana.knobs, knobsPierde: pierde.knobs, nota: valorDeArgumento('nota') || undefined, jurados, informe: path.relative(RAIZ, rutaDelInforme) };
  fs.appendFileSync(ALMACEN, JSON.stringify(registro) + '\n');
  console.log(`apuntado: ${caso.caso} — el oído prefiere «${gana.nombre}» a «${pierde.nombre}» · ` +
    Object.entries(jurados).map(([nombre, preferencia]) => `${nombre} ${preferencia === 'gana' ? '✓' : preferencia === 'pierde' ? '✗' : '='}`).join(' · '));
}

function tabla() {
  const veredictos = fs.existsSync(ALMACEN) ? fs.readFileSync(ALMACEN, 'utf8').split('\n').filter(Boolean).map((linea) => JSON.parse(linea)) : [];
  if (!veredictos.length) { console.log('sin veredictos todavía'); return; }
  const cuentas = {};
  for (const veredicto of veredictos) {
    for (const [jurado, preferencia] of Object.entries(veredicto.jurados || {})) {
      for (const clave of [jurado, `${jurado} · ${veredicto.referencia || 'sin familia'}`]) {
        const cuenta = cuentas[clave] || (cuentas[clave] = { aciertos: 0, fallos: 0, empates: 0 });
        if (preferencia === 'gana') cuenta.aciertos += 1; else if (preferencia === 'pierde') cuenta.fallos += 1; else cuenta.empates += 1;
      }
    }
  }
  console.log(`\n${veredictos.length} veredicto(s) del oído. Acierto de cada jurado (los empates no cuentan):`);
  for (const [clave, cuenta] of Object.entries(cuentas).sort()) {
    const decididos = cuenta.aciertos + cuenta.fallos;
    console.log(`  ${clave.padEnd(44)} ${decididos ? Math.round((100 * cuenta.aciertos) / decididos) + ' %' : '—'}  (${cuenta.aciertos} de ${decididos}${cuenta.empates ? `, ${cuenta.empates} empate(s)` : ''})`);
  }
}

if (valorDeArgumento('informe')) apuntar();
tabla();
