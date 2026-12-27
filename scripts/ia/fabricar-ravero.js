#!/usr/bin/env node
/**
 * IA · FÁBRICA DE EJEMPLOS DE RAVERO — una pista sola, en todas las caras de unos géneros.
 * ============================================================================
 * Para el detector «suena a máquina» (docs/PLAN-IA-2026-11-09.md, F1): los renders de
 * Ravero son los ejemplos NEGATIVOS frente a grabaciones reales del mismo instrumento.
 * Lo que importa es la VARIEDAD (todas las caras, varias semillas) y no la canción: si el
 * detector solo viera una cara aprendería esa cara, no lo que delata a la máquina.
 *
 * Las semillas NO recorren las caras (docs/OIDO-ARTIFICIAL.md): una página recién cargada
 * sortea siempre la misma. Por eso se pide cada cara con --cara; las caras de cada género se
 * leen del json del primer render (`carasDelGenero`), sin mantener una lista a mano.
 *
 * Cada render se recorta en el acto a clips de 2,97 s, 44 100 Hz, mono (el formato de
 * Medley-solos-DB, el lado real) con scripts/ia/recortar-clips.py, y el WAV se BORRA: el disco
 * va justo y lo que se entrena son los clips.
 *
 * ⚠️ Medida larga: de noche y sin Ravero sonando (renderizar.js roba CPU al directo).
 *
 * Uso:
 *   node scripts/ia/fabricar-ravero.js --generos=rock,hardrock,metal,grunge,punk \
 *        --pistas=guitar_rhythm,guitar_lead --semillas=7 --segundos=120 --paralelo=2
 *   node scripts/ia/fabricar-ravero.js --generos=house,techno,trance --pistas=mezcla --desde=120
 *     (`mezcla` = la canción entera sin --solo: para el detector de club, donde la queja es de
 *      REPARTO —cuánto pega el bombo-bajo frente a cuánto canta lo de arriba—, no de una pista)
 * Salida: ~/.local/share/mesa-ia/datos/ravero/<pista>/<genero>__<cara>__s<semilla>__NNN.wav
 */
'use strict';
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const RAIZ = path.resolve(__dirname, '..', '..');
const PYTHON_IA = path.join(os.homedir(), '.local/share/mesa-ia/.venv/bin/python');
const DESTINO = path.join(os.homedir(), '.local/share/mesa-ia/datos/ravero');

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
const lista = (texto) => String(texto).split(',').map((elemento) => elemento.trim()).filter(Boolean);
const GENEROS = lista(valorDeArgumento('generos', 'rock'));
const PISTAS = lista(valorDeArgumento('pistas', 'guitar_rhythm'));
const SEMILLAS = lista(valorDeArgumento('semillas', '7')).map(Number);
const SEGUNDOS = Number(valorDeArgumento('segundos', '120'));
// --desde: se salta la intro, donde la solista suele callar (medido 11-09: punk guitar_lead mudo en 0-30 s).
const DESDE = Number(valorDeArgumento('desde', '30'));
// 3 a la vez dan 2,1× y 4 es el tope útil (medido en tanda.js); 2 deja aire al portátil.
const PARALELO = Math.max(1, Math.min(4, Number(valorDeArgumento('paralelo', '2'))));
// --caras-max=N: solo las N primeras caras de cada género (para probar el método antes de la tanda).
const CARAS_MAXIMAS = Number(valorDeArgumento('caras-max', '0')) || Infinity;

function ejecutar(programa, argumentos) {
  return new Promise((resolver) => {
    execFile(programa, argumentos, { cwd: RAIZ, maxBuffer: 1 << 24 }, (error, salida, errores) => {
      resolver({ ok: !error, salida: String(salida) + String(errores) });
    });
  });
}

// Un render = una pista, una cara, una semilla. Devuelve las caras del género (para la primera pasada).
async function renderizarYRecortar({ genero, pista, cara, semilla }) {
  // Reanudable: si esa cara ya tiene clips, no se vuelve a renderizar (la tanda se para y se retoma según el calor).
  if (cara && fs.existsSync(path.join(DESTINO, pista)) && fs.readdirSync(path.join(DESTINO, pista)).some((n) => n.startsWith(`${genero}__${cara}__s${semilla}__`))) {
    console.log(`  · ${genero} ${cara} ya tiene clips, se salta`);
    return { caras: [], caraQueSono: cara };
  }
  const etiqueta = `ia-${pista}-${genero}-${cara || 'sorteada'}-s${semilla}`;
  const esMezcla = pista === 'mezcla';
  const argumentos = ['scripts/oido/renderizar.js', `--generos=${genero}`,
    `--segundos=${SEGUNDOS}`, `--desde=${DESDE}`, `--semilla=${semilla}`, `--etiqueta=${etiqueta}`];
  if (!esMezcla) argumentos.push(`--solo=${pista}`);
  if (cara) argumentos.push(`--cara=${cara}`);
  const inicio = Date.now();
  const render = await ejecutar('node', argumentos);
  const carpeta = path.join(RAIZ, 'reportes/oido/wav', etiqueta);
  // El nombre lleva la cara cuando se pide (<genero>-<cara>-<pista>-s<semilla>.wav): se busca el que haya.
  const sufijo = esMezcla ? `-s${semilla}.wav` : `-${pista}-s${semilla}.wav`;
  const wavs = fs.existsSync(carpeta) ? fs.readdirSync(carpeta).filter((nombre) => nombre.endsWith(sufijo)) : [];
  const wav = wavs.length ? path.join(carpeta, wavs[0]) : '';
  const json = wav.replace(/\.wav$/, '.json');
  if (!render.ok || !wav || !fs.existsSync(json)) {
    console.log(`  ✗ ${etiqueta}: el render falló\n${render.salida.split('\n').slice(-5).join('\n')}`);
    return { caras: [] };
  }
  const informe = JSON.parse(fs.readFileSync(json, 'utf8'));
  const caraQueSono = informe.cara || cara || 'sorteada';
  if (cara && caraQueSono !== cara) console.log(`  ⚠ ${etiqueta}: pedida ${cara}, sonó ${caraQueSono}`);
  const prefijo = `${genero}__${caraQueSono}__s${semilla}`;
  const recorte = await ejecutar(PYTHON_IA, ['scripts/ia/recortar-clips.py', wav, path.join(DESTINO, pista), prefijo]);
  console.log(`  ✓ ${etiqueta} (${Math.round((Date.now() - inicio) / 1000)} s): ${recorte.salida.trim()}`);
  // El json se queda (pesa 2 KB y dice qué sonó); el WAV largo no.
  fs.rmSync(wav, { force: true });
  return { caras: informe.carasDelGenero || [], caraQueSono };
}

async function enParalelo(tareas, cuantas) {
  const pendientes = [...tareas];
  const trabajadores = Array.from({ length: cuantas }, async () => {
    while (pendientes.length) await pendientes.shift()();
  });
  await Promise.all(trabajadores);
}

(async () => {
  fs.mkdirSync(DESTINO, { recursive: true });
  const inicio = Date.now();
  for (const genero of GENEROS) {
    console.log(`== ${genero}`);
    // Primera pasada con la cara sorteada: da las caras del género y ya es un ejemplo válido.
    // Si la pista calla en la cara sorteada (render mudo, sin json) se prueba con la siguiente.
    let primera = { caras: [] };
    let pistaDeLaPrimera = '';
    for (const pista of PISTAS) {
      primera = await renderizarYRecortar({ genero, pista, cara: '', semilla: SEMILLAS[0] });
      if (primera.caras.length) { pistaDeLaPrimera = pista; break; }
    }
    if (!primera.caras.length) { console.log(`  ✗ ${genero}: ninguna pista sonó, no sé sus caras`); continue; }
    const tareas = [];
    for (const pista of PISTAS) {
      for (const semilla of SEMILLAS) {
        for (const cara of primera.caras.slice(0, CARAS_MAXIMAS)) {
          if (pista === pistaDeLaPrimera && semilla === SEMILLAS[0] && cara === primera.caraQueSono) continue;
          tareas.push(() => renderizarYRecortar({ genero, pista, cara, semilla }));
        }
      }
    }
    await enParalelo(tareas, PARALELO);
  }
  console.log(`FIN en ${Math.round((Date.now() - inicio) / 60000)} min`);
})();
