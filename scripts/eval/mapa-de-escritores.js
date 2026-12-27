#!/usr/bin/env node
/**
 * MAPA DE ESCRITORES — quién escribe cada pista en cada género, medido (2026-10-07, fase E4)
 * ================================================================================================
 * El enrutador de refresh-managed-clip-midi decide quién escribe cada clip con ~300 `if` en orden:
 * el orden de las ramas ES la política y no está declarado en ninguna tabla. Antes de mover esas
 * ramas a filas de una tabla (E4 del plan de compositores) hace falta saber qué tabla describen
 * HOY. Esto la saca de lo que de verdad pasa: graba N canciones por género con el arnés (caché por
 * huella) y cuenta, por pista, qué generador firmó cada clip (`__compositionTrace.generator`).
 *
 * Marca como HUECO DE IDIOMA la pista principal que acaba sobre todo en una ruta genérica
 * (ClipNotes, PatternFallback, PlaceholderAlAcorde): ahí ningún idioma la reclamó.
 * Los silencios firmados (SectionLayerPlan, SectionGate, IntentionalRest…) no son huecos.
 *
 *   node scripts/eval/mapa-de-escritores.js                       # todos los géneros, 2 canciones
 *   node scripts/eval/mapa-de-escritores.js --genres=rock,jazz --canciones=3
 *   node scripts/eval/mapa-de-escritores.js --out=docs/MAPA-DE-ESCRITORES.md
 */
'use strict';

const fs = require('fs');
const path = require('path');
const arnes = require('../lib/arnes-cancion');

const argOf = (nombre, porDefecto) => {
  const hallado = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hallado ? hallado.slice(nombre.length + 3) : porDefecto;
};
const GENERICOS = /^(ClipNotes|PatternFallback|PlaceholderAlAcorde)\b/;
const SILENCIOS = /^(SectionLayerPlan|SectionGate|ElectronicSceneGate|IntentionalRest|BassIntentionalRest|PreservedMidi)\b/;
const PRINCIPALES = /^(lead|melody|guitar_lead|bass|keys|guitar_rhythm|chords|pad)$/;
const UMBRAL_HUECO = 0.5;

const sinRol = (generador) => generador.replace(/:[^:()]*$/, '');

async function principal() {
  const canciones = Math.max(1, Number(argOf('canciones', 2)));
  const sesion = await arnes.abrir({ cache: !process.argv.includes('--sin-cache') });
  const filas = [];
  try {
    let generos = String(argOf('genres', '')).split(',').map((g) => g.trim()).filter(Boolean);
    if (!generos.length) generos = await sesion.listaGeneros();
    for (const genero of generos) {
      const porPista = {};
      const sonido = {};
      for (let numeroCancion = 1; numeroCancion <= canciones; numeroCancion += 1) {
        // Un género que falla (un timeout de navegación con la máquina en pausa térmica, 2026-10-07) se
        // reintenta una vez y, si vuelve a fallar, se salta: el mapa de 66 géneros no se cae entero.
        let grabacion = null;
        for (let intento = 1; intento <= 2 && !grabacion; intento += 1) {
          try { grabacion = await sesion.grabar({ genero, numeroCancion, compases: 96 }); } catch (error) {
            console.log(`${genero.padEnd(14)} canción ${numeroCancion}: ${error.message}${intento < 2 ? ' — reintento' : ' — se salta'}`);
          }
        }
        if (!grabacion) continue;
        // ¿SUENA? (2026-10-07): un hueco en una pista que el colchón o el gobernador callan es notas que
        // nadie oye. Por pista: compases con notas y, de ellos, cuántos suenan (mismo criterio que roce).
        for (const fila of grabacion.porCompas || []) {
          for (const [pista, datos] of Object.entries(fila.pistas || {})) {
            if (!datos || !(datos.notas > 0)) continue;
            const escucha = sonido[pista] || (sonido[pista] = { conNotas: 0, suenan: 0 });
            escucha.conNotas += 1;
            if (datos.volumen > 0.01 && !datos.muted && datos.permiso !== false) escucha.suenan += 1;
          }
        }
        for (const [pista, cuentas] of Object.entries(grabacion.generadoresPorPista || {})) {
          const acumulado = porPista[pista] || (porPista[pista] = {});
          for (const [generador, veces] of Object.entries(cuentas)) {
            const nombre = sinRol(generador);
            acumulado[nombre] = (acumulado[nombre] || 0) + veces;
          }
        }
      }
      for (const [pista, cuentas] of Object.entries(porPista)) {
        const total = Object.values(cuentas).reduce((suma, veces) => suma + veces, 0);
        const conNotas = Object.entries(cuentas).filter(([nombre]) => !SILENCIOS.test(nombre));
        const totalConNotas = conNotas.reduce((suma, [, veces]) => suma + veces, 0);
        const genericos = conNotas.filter(([nombre]) => GENERICOS.test(nombre)).reduce((suma, [, veces]) => suma + veces, 0);
        const escucha = sonido[pista] || { conNotas: 0, suenan: 0 };
        const suena = escucha.conNotas ? escucha.suenan / escucha.conNotas : 0;
        // Hueco que se OYE: con notas genéricas y sonando en al menos un cuarto de sus compases con notas.
        const hueco = PRINCIPALES.test(pista) && totalConNotas >= 4 && genericos / totalConNotas >= UMBRAL_HUECO && suena >= 0.25;
        const huecoMudo = PRINCIPALES.test(pista) && totalConNotas >= 4 && genericos / totalConNotas >= UMBRAL_HUECO && suena < 0.25;
        const reparto = Object.entries(cuentas).sort((a, b) => b[1] - a[1])
          .map(([nombre, veces]) => `${nombre} ${Math.round(100 * veces / total)} %`).slice(0, 4).join(' · ');
        filas.push({ genero, pista, total, hueco, huecoMudo, suena, reparto });
      }
      console.log(`${genero.padEnd(14)} ${Object.keys(porPista).length} pistas${filas.filter((f) => f.genero === genero && (f.hueco || f.huecoMudo)).map((f) => ` · ${f.hueco ? 'HUECO' : 'mudo'} ${f.pista} (suena ${Math.round(100 * f.suena)} %)`).join('')}`);
    }
  } finally { await sesion.cerrar(); }

  const huecos = filas.filter((fila) => fila.hueco);
  const salida = argOf('out', '');
  if (salida) {
    const lineas = [
      '# Mapa de escritores — quién escribe cada pista, medido',
      '',
      `GENERADO por \`node scripts/eval/mapa-de-escritores.js\` (${canciones} canciones × 96 compases por género). No se`,
      'edita a mano. Es la tabla que hoy describen las ramas del enrutador de refresh-managed-clip-midi',
      '(fase E4 del plan de compositores): % de clips de cada pista firmados por cada generador.',
      '',
      `**Huecos de idioma que se OYEN** (pista principal con ≥ ${UMBRAL_HUECO * 100} % de clips con notas en una ruta genérica, y que suena en ≥ 25 % de sus compases con notas): ${huecos.length}`,
      '',
      ...huecos.map((fila) => `- **${fila.genero} · ${fila.pista}** (suena ${Math.round(100 * fila.suena)} %) — ${fila.reparto}`),
      '',
      `Huecos MUDOS (la ruta genérica escribe, pero la pista casi no suena: notas que nadie oye): ${filas.filter((fila) => fila.huecoMudo).map((fila) => `${fila.genero}·${fila.pista}`).join(', ') || 'ninguno'}`,
      '',
      '| Género | Pista | Clips | Suena | Quién la escribe |',
      '|---|---|---|---|---|',
      ...filas.map((fila) => `| ${fila.genero} | ${fila.pista}${fila.hueco ? ' ⚠' : ''} | ${fila.total} | ${Math.round(100 * fila.suena)} % | ${fila.reparto} |`),
      '',
    ];
    fs.writeFileSync(path.resolve(salida), lineas.join('\n'));
    console.log(`\n→ ${salida}`);
  }
  console.log(`\n${filas.length} pistas en ${new Set(filas.map((fila) => fila.genero)).size} géneros · ${huecos.length} huecos de idioma`);
}

principal().catch((error) => { console.error('ERROR', error.message); process.exit(1); });
