#!/usr/bin/env node
/**
 * BASES DE TONOS — las canciones de las que tonos.html corta cada tono AL INSTANTE.
 * ============================================================================
 * Antes cada tono se componía y se grababa en el móvil de quien lo pedía: 160 s en el aparato del
 * usuario (2026-09-25, "se ha pegado más de 160 segundos para un solo tono") y con poco que elegir.
 * Ahora se graban aquí, con el MOTOR EN NODE, canciones base de 56 s: 10 estilos × 4 CARAS elegidas
 * por contraste de carácter. De cada una se apunta la EMOCIÓN que el motor le dio (no se fuerza:
 * forzar "amor" en un techno lo deja de ser; el motor ya elige dentro de la paleta del género).
 * La página baja solo la base elegida (~1 MB) y corta ahí mismo la llamada, el mensaje o la
 * alarma con la duración, la entrada y la parte de la canción que quiera el usuario
 * (tonos-forma.js): un segundo, no dos minutos.
 *
 * Salida: assets/tonos/bases/<estilo>-<cara>.mp3 + assets/tonos/bases/index.json.
 * Coste: ~2-3 min por base. Necesita Node ≥ 22.12 y ffmpeg. ⚠️ No correr mientras se escucha.
 *
 * Uso:
 *   node scripts/build/render-bases-tonos.js                  # todas
 *   node scripts/build/render-bases-tonos.js house jazz       # solo esos estilos
 *   node scripts/build/render-bases-tonos.js --solo-indice    # recalcula el ánimo y el índice, sin audio
 *
 * El ÁNIMO de cada base (lo que ofrece «¿Cómo quieres que suene?») sale de la CARA, no del sorteo:
 * TonosForma.animoDeCara (tonos-forma.js), la misma regla que usa el tono compuesto en el aparato.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const vm = require('vm');
const { buscarNodeConAudio } = require('../lib/node-con-audio.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const DESTINO = path.join(RAIZ, 'assets', 'tonos', 'bases');
// 56 s dan para una alarma de 45 s con margen para elegir dónde cortar. BASES_SEGUNDOS lo cambia
// (pruebas rápidas) y el JSON apunta lo que se RENDERIZÓ: quien corte se fía de ese número.
const SEGUNDOS = Number(process.env.BASES_SEGUNDOS) || 56;
const CANCION_DE_LA_BASE = 2;
// UNA SEMILLA POR CARA: con la misma para todas, el sorteo de la emoción caía siempre en la misma
// posición de la paleta y las cinco primeras bases salieron TODAS "nostalgia" (2026-09-25).
function semillaDeLaBase(clave) {
  let acumulado = 0x811c9dc5;
  for (let indice = 0; indice < clave.length; indice += 1) acumulado = Math.imul(acumulado ^ clave.charCodeAt(indice), 0x01000193) >>> 0;
  return acumulado % 1000000000;
}

// Cuatro caras por estilo, elegidas para que el carácter cambie de verdad (claves del motor:
// `node scripts/motor/node/componer-node.js --generos`).
const ESTILOS = [
  { clave: 'house', nombre: 'House', caras: ['deep', 'peak', 'disco-house', 'dark'] },
  { clave: 'techno', nombre: 'Techno', caras: ['hipnotico', 'peaktime', 'melodica', 'bunker'] },
  { clave: 'reggaeton', nombre: 'Reguetón', caras: ['perreo', 'romantico', 'dembow-crudo', 'reggaeton-pop'] },
  { clave: 'trap', nombre: 'Trap', caras: ['club', 'melodico', 'oscuro', 'laidback'] },
  { clave: 'synthwave', nombre: 'Synthwave', caras: ['outrun', 'vhs-ballad', 'darksynth', 'italo-disco'] },
  { clave: 'funk', nombre: 'Funk', caras: ['classic-funk', 'disco-funk', 'jazz-funk', 'soul'] },
  { clave: 'jazz', nombre: 'Jazz', caras: ['swing', 'balada', 'bossa', 'bebop'] },
  { clave: 'lofi', nombre: 'Lo-fi', caras: ['intimo', 'luminoso', 'nocturno', 'cassette'] },
  { clave: 'flamenco', nombre: 'Flamenco', caras: ['buleria', 'rumba', 'alegrias', 'solea'] },
  { clave: 'celtic', nombre: 'Atlántica', caras: ['reel', 'jig', 'aire', 'hornpipe'] },
  // SONIDOS DEL MUNDO (2026-09-25, el usuario: «sonidos distintos más exóticos como arabic, asian o
  // fusion»). Cuatro caras que se separan de verdad: la improvisación libre frente a la danza.
  { clave: 'arabic', nombre: 'Árabe', caras: ['taqsim', 'baladi', 'andalusi', 'shaabi'] },
  { clave: 'asiandub', nombre: 'Asian dub', caras: ['templo', 'steppers', 'bazar', 'raga-dub'] },
  { clave: 'fusion', nombre: 'Fusión', caras: ['breaks-psicodelicos', 'riffsaturado', 'balada-que-crece', 'dark-synthpop'] },
  { clave: 'indian', nombre: 'India', caras: ['meditativo', 'danza', 'clasico', 'lirico'] },
  { clave: 'balkan', nombre: 'Balcánica', caras: ['cocek', 'kopanica', 'brass-band', 'pravo-horo'] },
];

// La cara (receta) y la regla del ánimo, cargadas como las carga el navegador.
function cargarAnimoDeCara() {
  const ventana = {};
  ventana.window = ventana;
  vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'src/autocomposer/recetas-y-paletas-data.js'), 'utf8'), ventana);
  vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'tonos-forma.js'), 'utf8'), ventana);
  const { RECIPE_FAMILIES, GENRE_RECIPE_FAMILY } = ventana.RecetasYPaletas;
  return (base) => {
    const receta = (RECIPE_FAMILIES[GENRE_RECIPE_FAMILY[base.estilo]] || []).find((cara) => cara.name === (base.caraReal || base.cara));
    if (!receta) throw new Error(`sin receta para ${base.estilo}/${base.caraReal || base.cara}: no se puede saber su ánimo`);
    return ventana.TonosForma.animoDeCara(receta, base.escala);
  };
}

function escribirIndice(animoDe) {
  // El índice lista lo que HAY en disco, en el orden de ESTILOS.
  const bases = ESTILOS.flatMap((estilo) => estilo.caras.map((cara) => path.join(DESTINO, `${estilo.clave}-${cara}.json`)))
    .filter((ruta) => fs.existsSync(ruta)).map((ruta) => {
      const base = JSON.parse(fs.readFileSync(ruta, 'utf8'));
      const animo = animoDe(base);
      if (base.animo !== animo) fs.writeFileSync(ruta, JSON.stringify({ ...base, animo }) + '\n');
      return { ...base, animo };
    });
  fs.writeFileSync(path.join(DESTINO, 'index.json'), JSON.stringify({ generado: new Date().toISOString(), motor: 'node --como-la-app', bases }, null, 1) + '\n');
  console.log(`índice: ${bases.length} bases en assets/tonos/bases/index.json`);
}

function main() {
  const animoDe = cargarAnimoDeCara();
  if (process.argv.includes('--solo-indice')) { escribirIndice(animoDe); return; }
  const pedidos = process.argv.slice(2);
  const estilos = pedidos.length ? ESTILOS.filter((estilo) => pedidos.includes(estilo.clave)) : ESTILOS;
  if (!estilos.length) { console.error('Ningún estilo conocido: ' + ESTILOS.map((estilo) => estilo.clave).join(', ')); process.exit(1); }
  const nodeConAudio = buscarNodeConAudio();
  fs.mkdirSync(DESTINO, { recursive: true });
  const carpetaTemporal = fs.mkdtempSync(path.join(os.tmpdir(), 'bases-tonos-'));
  for (const estilo of estilos) {
    for (const cara of estilo.caras) {
      const clave = `${estilo.clave}-${cara}`;
      const inicio = Date.now();
      try {
        const wav = path.join(carpetaTemporal, clave + '.wav');
        const rutaLinea = path.join(carpetaTemporal, clave + '.json');
        execFileSync('nice', ['-n', '19', nodeConAudio, '--no-warnings', path.join(RAIZ, 'scripts/motor/node/componer-node.js'),
          '--genero=' + estilo.clave, '--cara=' + cara, '--como-la-app', '--segundos=' + SEGUNDOS, '--cancion=' + CANCION_DE_LA_BASE,
          '--semilla=' + semillaDeLaBase(clave),
          '--wav=' + wav, '--linea-de-tiempo=' + rutaLinea], { cwd: RAIZ, stdio: ['ignore', 'ignore', 'ignore'] });
        const linea = JSON.parse(fs.readFileSync(rutaLinea, 'utf8'));
        // MP3: lo descodifica cualquier navegador con Web Audio, también el Safari del iPhone.
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-q:a', '3', path.join(DESTINO, clave + '.mp3')]);
        fs.writeFileSync(path.join(DESTINO, clave + '.json'), JSON.stringify({
          estilo: estilo.clave, nombre: estilo.nombre, cara, caraReal: linea.cara, caracter: linea.caracter, emocion: linea.emocion,
          bpm: Math.round(Number(linea.bpm) || 0), escala: linea.escala, segundos: SEGUNDOS, archivo: clave + '.mp3',
        }) + '\n');
        fs.unlinkSync(wav);
        console.log(`✓ ${clave} (${linea.cara}, ${linea.caracter || 'sin carácter'} / ${linea.emocion || 'sin emoción'}, ${Math.round(Number(linea.bpm) || 0)} BPM, ${linea.escala}) ${Math.round((Date.now() - inicio) / 1000)} s`);
      } catch (error) {
        console.error(`✗ ${clave}: ${error.message}`);
      }
    }
  }
  fs.rmSync(carpetaTemporal, { recursive: true, force: true });
  escribirIndice(animoDe);
}

main();
