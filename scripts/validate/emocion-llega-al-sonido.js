#!/usr/bin/env node
/**
 * GUARDIÁN: la emoción de la canción LLEGA al sonido.
 *
 * Origen (oído del usuario, 07-30): "a veces parece que el líder transmite una emoción y
 * otros instrumentos otra". Y era literal: `src/audio/emotion-sound.js` —la capa que mueve
 * brillo, distancia y anchura de cada canal según la emoción— leía
 * `state.autoComposerEmotion` (clave que NADIE escribe) y `EmotionDirector.current()`
 * (método que no existe). Siempre devolvía cadena vacía → `SONIDO[emocion]` undefined →
 * desmontar(). La composición sí seguía la emoción (EmotionEngine sesga escala, tempo,
 * dinámica), pero el TIMBRE y el ESPACIO no: dos capas contando emociones distintas.
 *
 * Esta clase de bug —una cadena que se rompe por el nombre de una clave— no la caza ESLint
 * ni el guardián de funciones inexistentes, porque leer una propiedad que no existe es
 * JavaScript válido. Así que se comprueba el CONTRATO:
 *
 *   1) las dos tablas de emociones (EmotionEngine y emotion-sound) hablan el MISMO
 *      vocabulario — si una crece y la otra no, las canciones de la emoción nueva se
 *      quedan sin sonido y nadie se enteraría;
 *   2) emotion-sound lee la clave de estado que EmotionEngine escribe de verdad;
 *   3) cada una de las nueve emociones encuentra su perfil de sonido.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const engine = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/emotion-engine.js'), 'utf8');
const sonido = fs.readFileSync(path.join(RAIZ, 'src/audio/emotion-sound.js'), 'utf8');

let fallos = 0;
function esperar(nombre, condicion, detalle) {
  if (condicion) console.log('  ✓ ' + nombre);
  else { console.error('  ✗ ' + nombre + (detalle ? ' — ' + detalle : '')); fallos += 1; }
}

function clavesDeTabla(fuente, marca) {
  const inicio = fuente.indexOf(marca);
  if (inicio === -1) return [];
  const fin = fuente.indexOf('\n  };', inicio);
  const cuerpo = fuente.slice(inicio, fin === -1 ? undefined : fin);
  return [...new Set([...cuerpo.matchAll(/^\s{2,6}([a-z_]+):\s*\{/gm)].map((m) => m[1]))];
}

const delMotor = clavesDeTabla(engine, 'EMOTIONS = {');
const delSonido = clavesDeTabla(sonido, 'SONIDO = {');

console.log('EMOCIÓN → SONIDO\n');
console.log(`  motor: ${delMotor.length} emociones · sonido: ${delSonido.length} perfiles`);

esperar('el motor de emoción declara emociones', delMotor.length >= 5, `encontradas ${delMotor.length}`);

const sinSonido = delMotor.filter((e) => !delSonido.includes(e));
esperar('TODA emoción del motor tiene perfil de sonido (brillo/distancia/anchura)',
  sinSonido.length === 0,
  `sin perfil: ${sinSonido.join(', ')} — esas canciones sonarían sin dirección de timbre`);

const sinEmocion = delSonido.filter((e) => !delMotor.includes(e));
esperar('ningún perfil de sonido apunta a una emoción que no existe',
  sinEmocion.length === 0, `huérfanos: ${sinEmocion.join(', ')}`);

// La clave de estado: emotion-sound DEBE leer la que EmotionEngine escribe.
const claveQueEscribe = /state\.autoComposerSongEmotion\s*=/.test(engine);
esperar('EmotionEngine escribe state.autoComposerSongEmotion', claveQueEscribe,
  'ha cambiado la clave de estado de la emoción por canción');
const claveQueLee = /autoComposerSongEmotion/.test(sonido);
esperar('emotion-sound LEE state.autoComposerSongEmotion (la cadena no está rota)', claveQueLee,
  'la capa de sonido volvería a mirar una clave que nadie escribe');

// Y que no haya vuelto la llamada al método inexistente. Se comprueba sobre el código SIN
// comentarios: la nota que explica el bug lo menciona a propósito, y sin quitar comentarios
// el guardián se engancharía a su propia documentación (pasó al escribirlo).
const sinComentarios = sonido
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:])\/\/.*$/gm, '$1');
const llamadaFantasma = /EmotionDirector\s*\.\s*current\b/.test(sinComentarios);
esperar('no se llama a EmotionDirector.current() (no existe: expone atBar/perfilActivo)',
  !llamadaFantasma, 'esa rama es siempre falsa y deja la emoción sin fuente');

// El consumidor tiene que correr por compás, o el cableado da igual.
const mantenimiento = fs.readFileSync(path.join(RAIZ, 'src/autodj/run-bar-maintenance.js'), 'utf8');
esperar('ensureEmotionSound se invoca desde el mantenimiento por compás',
  /ensureEmotionSound/.test(mantenimiento), 'sin llamador la capa no se monta nunca');

// 4) EL DIRECTOR EMOCIONAL TAMBIÉN LA OYE (2026-10-07, fase E3 del plan de compositores). Hay tres
// vocabularios —nueve emociones del motor, ocho perfiles del director, cinco intenciones de cara— y
// dos puentes entre ellos (emotion-director.js). Una clave que no llega a un perfil no avisa: la
// búsqueda devuelve null y la canción se queda SIN dirección emocional entera (le pasó a todo el modo
// sueño hasta el 07-29: 'asombro', 'serenidad' y 'nostalgia' no estaban en la tabla). Se comprueba
// que toda emoción del motor, toda `emocion` que declare una cara y toda `intencion` lleguen a un
// perfil, directo o por su puente.
const director = fs.readFileSync(path.join(RAIZ, 'src/autocomposer/emotion-director.js'), 'utf8');
const parejasDeTabla = (fuente, marca) => {
  const inicio = fuente.indexOf(marca);
  if (inicio < 0) return {};
  const cuerpo = fuente.slice(inicio, fuente.indexOf('};', inicio));
  return Object.fromEntries([...cuerpo.matchAll(/^\s+([a-z_]+):\s*'([a-z_]+)'/gm)].map((m) => [m[1], m[2]]));
};
const perfiles = clavesDeTabla(director, 'PERFILES_EMOCION = {');
const puenteDelMotor = parejasDeTabla(director, 'EMOCION_DEL_MOTOR_A_PERFIL = {');
const puenteDeIntencion = parejasDeTabla(director, 'INTENCION_A_PERFIL = {');
const llegaAPerfil = (clave) => perfiles.includes(clave) || perfiles.includes(puenteDelMotor[clave]);
esperar('el director declara perfiles y sus dos puentes', perfiles.length >= 5 && Object.keys(puenteDelMotor).length >= 5 && Object.keys(puenteDeIntencion).length >= 3,
  `perfiles ${perfiles.length} · puente del motor ${Object.keys(puenteDelMotor).length} · puente de intención ${Object.keys(puenteDeIntencion).length}`);
const motorSinPerfil = delMotor.filter((emocion) => !llegaAPerfil(emocion));
esperar('TODA emoción del motor llega a un perfil del director', motorSinPerfil.length === 0,
  `sin perfil: ${motorSinPerfil.join(', ')} — esas canciones se quedarían sin dirección emocional`);
const puentesRotos = Object.entries({ ...puenteDelMotor, ...puenteDeIntencion }).filter(([, perfil]) => !perfiles.includes(perfil));
esperar('los dos puentes apuntan a perfiles que existen', puentesRotos.length === 0,
  `rotos: ${puentesRotos.map(([clave, perfil]) => `${clave}→${perfil}`).join(', ')}`);
const declaradasPorCaras = (patron) => {
  const halladas = new Map();
  const recorrer = (carpeta) => {
    for (const entrada of fs.readdirSync(carpeta, { withFileTypes: true })) {
      const ruta = path.join(carpeta, entrada.name);
      if (entrada.isDirectory()) recorrer(ruta);
      else if (entrada.name.endsWith('.js')) {
        const codigo = fs.readFileSync(ruta, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
        for (const m of codigo.matchAll(patron)) if (!halladas.has(m[1])) halladas.set(m[1], path.relative(RAIZ, ruta));
      }
    }
  };
  recorrer(path.join(RAIZ, 'src'));
  return halladas;
};
const emocionesDeCaras = declaradasPorCaras(/\bemocion:\s*'([a-z_]+)'/g);
const listaDeColor = director.match(/EMOCIONES_QUE_DECIDE_LA_INTENCION = \[([^\]]*)\]/);
const deColor = (listaDeColor ? listaDeColor[1].match(/[a-z_]+/g) : null) || [];
const emocionesPerdidas = [...emocionesDeCaras].filter(([clave]) => !llegaAPerfil(clave) && !deColor.includes(clave));
esperar(`toda \`emocion\` declarada por una cara llega a un perfil o está declarada de color (${emocionesDeCaras.size} distintas; de color: ${deColor.join(', ')})`, emocionesPerdidas.length === 0,
  `perdidas: ${emocionesPerdidas.map(([clave, archivo]) => `${clave} (${archivo})`).join(', ')}`);
const intencionesDeCaras = declaradasPorCaras(/\bintencion:\s*'([a-z_]+)'/g);
const intencionesPerdidas = [...intencionesDeCaras].filter(([clave]) => clave !== 'neutra' && !puenteDeIntencion[clave]);
esperar(`toda \`intencion\` declarada por una cara llega a un perfil (${intencionesDeCaras.size} distintas; 'neutra' cae al sorteo a propósito)`, intencionesPerdidas.length === 0,
  `perdidas: ${intencionesPerdidas.map(([clave, archivo]) => `${clave} (${archivo})`).join(', ')}`);

if (fallos) {
  console.error(`\n✗ Emoción → sonido: ${fallos} fallo(s).`);
  process.exit(1);
}
console.log(`\n✓ La emoción llega al sonido (${delMotor.length} emociones, todas con perfil y con la cadena de estado intacta).`);
