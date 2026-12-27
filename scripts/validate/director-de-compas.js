#!/usr/bin/env node
/**
 * GUARDIÁN DEL DIRECTOR DE COMPÁS.
 *
 * Dos cosas:
 *
 * 1) EQUIVALENCIA CON EL FLAMENCO ORIGINAL. El director nació dentro de flamenco-idiom.js y
 *    el usuario lo validó A OÍDO; al extraerlo a director-de-compas.js para compartirlo con
 *    celta/árabe/balcánica, cualquier desviación numérica sería una regresión de algo ya
 *    aprobado. Aquí se ejecuta la implementación ORIGINAL (copiada literal del commit
 *    69c15f9) contra la compartida sobre las mismas notas y se exige salida IDÉNTICA:
 *    mismos ataques supervivientes, mismas velocities, mismas duraciones.
 *
 * 2) CONTRATO DEL DIRECTOR. Que se cumpla lo que promete su cabecera: no inventa notas, no
 *    mueve alturas, respeta el tope por compás, salva el cierre de la cadencia y se
 *    desactiva sin acentos (el taqsim árabe no tiene ciclo al que agarrarse).
 *
 * Sale != 0 si algo falla. Corre en milisegundos: está en `npm run check`.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

let fallos = 0;
function esperar(nombre, condicion, detalle) {
  if (condicion) console.log('  ✓ ' + nombre);
  else { console.error('  ✗ ' + nombre + (detalle ? ' — ' + detalle : '')); fallos += 1; }
}

// ── El director COMPARTIDO, cargado tal cual ────────────────────────────────────────────
function cargarDirectorCompartido(estado) {
  const sandbox = { console: { log: () => {} }, DEBUG_LOGGING: false };
  sandbox.window = sandbox;
  sandbox.STEPS = 16;
  sandbox.state = estado;
  sandbox.getAutoComposerSectionKey = (nombre = '') => {
    const n = String(nombre).toLowerCase();
    if (/chorus|drop|peak|final/.test(n)) return 'drop';
    if (/intro|outro|break/.test(n)) return 'break';
    if (/build|bridge/.test(n)) return 'build';
    if (/verse|groove/.test(n)) return 'verse';
    return 'loop';
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src/autocomposer/director-de-compas.js'), 'utf8'),
    sandbox, { filename: 'director-de-compas.js' });
  return sandbox;
}

// ── La implementación ORIGINAL del flamenco (69c15f9), literal ──────────────────────────
function directorOriginal(notas, opts, estado, acentos, esHondo) {
  const hash100 = (seed, indice) => {
    let x = (seed * 2654435761 + indice * 40503) >>> 0;
    x ^= x >>> 13;
    return (x >>> 0) % 100;
  };
  const claveSeccion = (nombre = '') => {
    const n = String(nombre).toLowerCase();
    if (/chorus|drop|peak|final/.test(n)) return 'drop';
    if (/intro|outro|break/.test(n)) return 'break';
    if (/build|bridge/.test(n)) return 'build';
    if (/verse|groove/.test(n)) return 'verse';
    return 'loop';
  };
  if (!Array.isArray(notas) || notas.length < 4) return notas;
  const SPB = 16;
  const startBar = Math.max(0, Math.round(Number(opts.startBar) || 0));
  const seed = Math.abs(Math.round(Number(opts.seed) || 0)) % 997;
  const raw = String(estado.autoComposerMacroPhase || estado.autoComposerBandSection || '').toLowerCase();
  const section = claveSeccion(raw);
  const faseMacro = {
    valle: /intro|outro|break|breakdown|bridge/.test(raw) || /intro|outro|break|breakdown|bridge/.test(section),
    subida: /build|prechorus|rise|tension/.test(raw) || /build|prechorus|rise|tension/.test(section),
    cima: /chorus|drop|peak|final|climax/.test(raw) || /chorus|drop|peak|final|climax/.test(section),
  };
  const maxAtaquesPorCompas = Math.max(3,
    (esHondo ? 5 : 7) + (faseMacro.cima ? 1 : 0) - (faseMacro.valle ? 2 : 0));
  const respiracionFinal = (esHondo ? 4 : 3) + (faseMacro.valle ? 1 : 0);
  const cercaDeAcento = (step) => acentos.some((a) => {
    const d = ((step - a) % SPB + SPB) % SPB;
    return d <= 1 || d >= SPB - 1;
  });
  const copia = notas
    .filter((n) => n && Number.isFinite(Number(n.pitch)))
    .map((n, idx) => ({ ...n, __idx: idx }))
    .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
  const porCompas = new Map();
  for (const nota of copia) {
    const step = Math.max(0, Math.round(Number(nota.startStep) || 0));
    const barLocal = Math.floor(step / SPB);
    if (!porCompas.has(barLocal)) porCompas.set(barLocal, []);
    porCompas.get(barLocal).push(nota);
  }
  const salida = [];
  for (const [barLocal, grupo] of porCompas.entries()) {
    const absBar = startBar + barLocal;
    const fase4 = absBar % 4;
    const esCadencia = fase4 === 3;
    const limite = Math.max(3, maxAtaquesPorCompas + (fase4 === 2 ? 1 : 0) - (esCadencia ? 1 : 0));
    const puntuadas = grupo.map((nota) => {
      const step = Math.max(0, Math.round(Number(nota.startStep) || 0));
      const local = ((step % SPB) + SPB) % SPB;
      const dur = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      const vel = Math.round(Number(nota.velocity) || 70);
      const esGracia = dur <= 1 && Number.isFinite(Number(nota.microShift)) && vel <= 72;
      const remate = esCadencia && local >= SPB - respiracionFinal;
      let score = vel;
      if (cercaDeAcento(local)) score += 32;
      if (dur >= 3) score += 18;
      if (remate) score += 22;
      if (faseMacro.cima && remate) score += 12;
      if (faseMacro.subida && fase4 === 2 && cercaDeAcento(local)) score += 8;
      if (faseMacro.valle && esGracia) score -= 10;
      if (esGracia) score -= esHondo ? 18 : 8;
      if (local > 1 && local < SPB - respiracionFinal && !cercaDeAcento(local)) score -= esHondo ? 12 : 4;
      score += (hash100(seed + absBar, nota.__idx || 0) % 7) - 3;
      return { nota, score, local, remate, esGracia };
    });
    const mantener = new Set();
    puntuadas.sort((a, b) => b.score - a.score).slice(0, limite).forEach((e) => mantener.add(e.nota));
    if (esCadencia) {
      const estructurales = puntuadas.filter((e) => !e.esGracia).sort((a, b) => b.local - a.local);
      if (estructurales[0]) mantener.add(estructurales[0].nota);
    }
    for (const entry of puntuadas) {
      if (!mantener.has(entry.nota)) continue;
      const nota = entry.nota;
      delete nota.__idx;
      const dur = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      const vel = Math.round(Number(nota.velocity) || 70);
      const local = entry.local;
      let factor = entry.remate ? 1.12 : (cercaDeAcento(local) ? 1.08 : (entry.esGracia ? 0.82 : 0.94));
      if (faseMacro.valle) factor *= entry.remate ? 0.98 : 0.88;
      if (faseMacro.cima && entry.remate) factor *= 1.07;
      if (faseMacro.subida && cercaDeAcento(local) && !entry.esGracia) factor *= 1.03;
      nota.velocity = Math.max(16, Math.min(124, Math.round(vel * factor)));
      if (esCadencia && local >= SPB - respiracionFinal && dur > 1) {
        nota.durationSteps = Math.max(1, Math.min(dur, SPB - local));
      }
      salida.push(nota);
    }
  }
  salida.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
  return salida.length ? salida : notas;
}

// ── Generador determinista de falsetas de prueba ─────────────────────────────────────────
function falsetaDePrueba(semilla, compases) {
  let x = semilla >>> 0;
  const rnd = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
  const notas = [];
  for (let bar = 0; bar < compases; bar += 1) {
    const cuantas = 6 + Math.floor(rnd() * 8);   // 6-13 ataques por compás: densidad de falseta
    const usados = new Set();
    for (let i = 0; i < cuantas; i += 1) {
      let step = Math.floor(rnd() * 16);
      while (usados.has(step)) step = (step + 1) % 16;
      usados.add(step);
      const esGracia = rnd() < 0.35;
      const nota = {
        pitch: 45 + Math.floor(rnd() * 24),
        startStep: bar * 16 + step,
        durationSteps: esGracia ? 1 : 1 + Math.floor(rnd() * 4),
        velocity: esGracia ? 30 + Math.floor(rnd() * 30) : 60 + Math.floor(rnd() * 50),
      };
      if (esGracia) nota.microShift = -0.04;
      notas.push(nota);
    }
  }
  return notas.sort((a, b) => a.startStep - b.startStep);
}

const huella = (notas) => notas
  .map((n) => `${n.startStep}:${n.pitch}:${n.durationSteps}:${n.velocity}`)
  .join('|');

// ── 1) EQUIVALENCIA ─────────────────────────────────────────────────────────────────────
const ACENTOS_DOCE = [0, 3, 6, 8, 10];   // el compás flamenco de 12 mapeado a 16 pasos
console.log('EQUIVALENCIA con el director original del flamenco (69c15f9):');
let combinaciones = 0;
let identicas = 0;
for (const fase of ['groove', 'intro', 'build', 'peak', '']) {
  for (const esHondo of [true, false]) {
    for (const semilla of [1, 7, 42, 1234]) {
      for (const startBar of [0, 2, 3, 17]) {
        combinaciones += 1;
        const estado = { autoComposerMacroPhase: fase };
        const notas = falsetaDePrueba(semilla, 4);
        const opts = { seed: semilla * 7, startBar };
        const esperado = directorOriginal(notas.map((n) => ({ ...n })), opts, estado, ACENTOS_DOCE, esHondo);
        const sandbox = cargarDirectorCompartido(estado);
        const obtenido = sandbox.aplicarDirectorDeCompas(notas.map((n) => ({ ...n })), {
          acentos: ACENTOS_DOCE,
          stepsPerBar: 16,
          startBar: opts.startBar,
          seed: opts.seed,
          maxAtaques: esHondo ? 5 : 7,
          respiracionFinal: esHondo ? 4 : 3,
          penalizaGracia: esHondo ? 18 : 8,
          penalizaFueraDeAcento: esHondo ? 12 : 4,
        });
        if (huella(esperado) === huella(obtenido)) identicas += 1;
        else if (identicas + 1 === combinaciones) {
          console.error(`    primera divergencia: fase=${fase || '(vacía)'} hondo=${esHondo} semilla=${semilla} startBar=${startBar}`);
          console.error(`      original: ${huella(esperado).slice(0, 160)}`);
          console.error(`      nuevo:    ${huella(obtenido).slice(0, 160)}`);
        }
      }
    }
  }
}
esperar(`${combinaciones} combinaciones (fase × palo × semilla × compás) dan salida IDÉNTICA`,
  identicas === combinaciones, `${combinaciones - identicas} divergen`);

// ── 2) CONTRATO ─────────────────────────────────────────────────────────────────────────
console.log('\nCONTRATO del director:');
{
  const sandbox = cargarDirectorCompartido({ autoComposerMacroPhase: 'groove' });
  const notas = falsetaDePrueba(99, 4);
  const antes = notas.map((n) => ({ ...n }));
  const salida = sandbox.aplicarDirectorDeCompas(notas.map((n) => ({ ...n })), {
    acentos: ACENTOS_DOCE, startBar: 0, seed: 5, maxAtaques: 5, respiracionFinal: 4,
  });

  esperar('no inventa ataques (la salida es un subconjunto de la entrada)',
    salida.length <= antes.length && salida.every((s) => antes.some((a) => a.startStep === s.startStep && a.pitch === s.pitch)),
    `entraron ${antes.length}, salieron ${salida.length}`);

  const alturasQueCambian = salida.filter((s) => {
    const orig = antes.find((a) => a.startStep === s.startStep);
    return orig && orig.pitch !== s.pitch;
  });
  esperar('no mueve ninguna altura (eso es cosa del idioma)', alturasQueCambian.length === 0,
    `${alturasQueCambian.length} alturas cambiadas`);

  const porCompas = new Map();
  for (const n of salida) {
    const bar = Math.floor(n.startStep / 16);
    porCompas.set(bar, (porCompas.get(bar) || 0) + 1);
  }
  // El tope real con maxAtaques 5 en fase neutra es 6 (el +1 del 3er compás de frase); se
  // comprueba contra ESE número, no contra uno holgado que no pueda fallar nunca.
  const TOPE_REAL = 6;
  const excesos = [...porCompas.entries()].filter(([, c]) => c > TOPE_REAL);
  esperar(`respeta el tope de ataques por compás (≤${TOPE_REAL} con maxAtaques 5)`, excesos.length === 0,
    excesos.map(([b, c]) => `compás ${b}: ${c}`).join(', '));

  esperar('publica los ataques fuertes para el acompañamiento',
    Array.isArray(sandbox.state.autoComposerLeadOnsets) && sandbox.state.autoComposerLeadOnsets.length > 0,
    JSON.stringify(sandbox.state.autoComposerLeadOnsets));

  // El compás de cadencia (absBar % 4 === 3) conserva su última nota estructural.
  const cadencia = salida.filter((n) => Math.floor(n.startStep / 16) === 3 && n.velocity >= 60);
  esperar('el compás de cadencia conserva cierre', cadencia.length > 0, 'la cadencia quedó sin nota estructural');
}
{
  // Sin acentos NO hay director: el taqsim árabe es melodía libre, no hay ciclo.
  const sandbox = cargarDirectorCompartido({ autoComposerMacroPhase: 'groove' });
  const notas = falsetaDePrueba(3, 4);
  const salida = sandbox.aplicarDirectorDeCompas(notas.map((n) => ({ ...n })), { acentos: [], startBar: 0, seed: 1 });
  esperar('sin acentos devuelve la línea intacta (taqsim / melodía libre)',
    salida.length === notas.length, `entraron ${notas.length}, salieron ${salida.length}`);
}
{
  // El knob global manda.
  const sandbox = cargarDirectorCompartido({ autoComposerMacroPhase: 'groove' });
  sandbox.DIRECTOR_DE_COMPAS = false;
  const notas = falsetaDePrueba(4, 4);
  const salida = sandbox.aplicarDirectorDeCompas(notas.map((n) => ({ ...n })), { acentos: ACENTOS_DOCE, maxAtaques: 3 });
  esperar('DIRECTOR_DE_COMPAS=false lo apaga entero', salida.length === notas.length,
    `recortó a ${salida.length} de ${notas.length}`);
}
{
  // El valle respira MENOS ataques que la cima: es la dramaturgia, y si no se cumple el
  // director está leyendo mal la fase (el bug que tuvo el gobernador de densidad).
  const cuenta = (fase) => {
    const sandbox = cargarDirectorCompartido({ autoComposerMacroPhase: fase });
    const notas = falsetaDePrueba(77, 4);
    return sandbox.aplicarDirectorDeCompas(notas.map((n) => ({ ...n })),
      { acentos: ACENTOS_DOCE, startBar: 0, seed: 11, maxAtaques: 6, respiracionFinal: 3 }).length;
  };
  const enValle = cuenta('intro');
  const enCima = cuenta('peak');
  esperar(`el valle toca menos que la cima (${enValle} < ${enCima})`, enValle < enCima,
    `valle ${enValle}, cima ${enCima} — ¿llega la fase macro?`);
}

if (fallos) {
  console.error(`\n✗ Director de compás: ${fallos} fallo(s).`);
  process.exit(1);
}
console.log('\n✓ Director de compás sano (equivalente al original del flamenco y fiel a su contrato).');
