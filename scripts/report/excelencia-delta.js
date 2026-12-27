#!/usr/bin/env node
/**
 * Deltas del informe de excelencia: compara las DOS últimas instantáneas del histórico
 * y enseña qué géneros movieron su nota global (|Δ| ≥ 2). Lo usa el hook pre-commit
 * como aviso INFORMATIVO — las regresiones de nota se veían "cuando alguien se
 * acordaba" de abrir el HTML.
 */
const fs = require('fs');
const path = require('path');

const DIR = path.resolve(__dirname, '..', '..', 'reportes', 'excelencia-historico');
const UMBRAL = 2;

if (!fs.existsSync(DIR)) process.exit(0);
const instantaneas = fs.readdirSync(DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
if (instantaneas.length < 2) process.exit(0);

const [previa, actual] = instantaneas.slice(-2);
const cargar = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f))).generos || {};
const generosPrevios = cargar(previa);
const generosActuales = cargar(actual);

const movimientos = [];
for (const [genero, datos] of Object.entries(generosActuales)) {
  const notaActual = Number(datos && datos.global);
  const notaPrevia = Number(generosPrevios[genero] && generosPrevios[genero].global);
  if (!Number.isFinite(notaActual) || !Number.isFinite(notaPrevia)) continue;
  const delta = notaActual - notaPrevia;
  if (Math.abs(delta) >= UMBRAL) movimientos.push({ genero, delta, notaActual });
}
if (!movimientos.length) process.exit(0);

movimientos.sort((a, b) => a.delta - b.delta);
const bajan = movimientos.filter((m) => m.delta < 0);
const suben = movimientos.filter((m) => m.delta > 0);
const pintar = (m) => `${m.genero} ${m.delta > 0 ? '+' : ''}${m.delta}→${m.notaActual}`;
if (bajan.length) console.log(`[excelencia] ▼ bajan (${previa.slice(0, 10)}→${actual.slice(0, 10)}): ${bajan.map(pintar).join(' · ')}`);
if (suben.length) console.log(`[excelencia] ▲ suben: ${suben.map(pintar).join(' · ')}`);
