#!/usr/bin/env node
/**
 * QUÉ — ¿qué vara responde a este síntoma? (2026-09-21)
 * ================================================================================================
 * El primer paso de toda sesión de bug es siempre el mismo: averiguar si la herramienta ya existe.
 * Con 316 varas y ningún catálogo, ese paso costaba media hora de `ls` y `grep`, casi siempre
 * terminaba en "no la encuentro" y de ahí salía una vara más. Esto lo convierte en un comando:
 *
 *   npm run que "el bajo de funk suena vacío"
 *   npm run que "cara pegada en el export"
 *   npm run que timbre --todas
 *
 * Busca en el índice generado (`npm run docs:herramientas`) por nombre, título, pregunta y
 * cabecera entera, y devuelve COMANDOS LISTOS, no rutas. La pregunta se escribe como se le
 * contaría a una persona: el buscador ya sabe que "vacío" y "mudo" se parecen.
 *
 * Si no sale nada, ESA es la respuesta útil: la vara no existe y toca escribirla — mejor como
 * lector de `scripts/eval/lectores/` sobre el arnés que como sonda nueva con su propio Chrome.
 */

const fs = require('fs');
const path = require('path');

const RUTA_DEL_INDICE_JSON = path.resolve(__dirname, 'herramientas-indice.json');
// Las varas podadas (2026-12-11: 110 sin uso en un mes, sin llamadores ni mención en docs) siguen siendo buscables:
// si la pregunta ya tuvo vara, se recupera con git en vez de escribirla otra vez desde cero.
const RUTA_DE_LAS_PODADAS = path.resolve(__dirname, 'varas-podadas.json');

// El síntoma se cuenta con las palabras del oído y el índice está escrito con las del motor.
// Este puente es lo que hace que "suena vacío" encuentre al lector `cuerpo`.
const SINONIMOS = {
  vacio: ['vacía', 'vacio', 'hueco', 'flaco', 'pocas voces', 'densidad', 'cuerpo'],
  mudo: ['muda', 'mudo', 'no suena', 'silencio', 'callad', 'fader'],
  timbre: ['timbre', 'instrumento', 'banco', 'sampler', 'preset'],
  brillo: ['brillo', 'agudos', 'oscuro', 'apagado', 'eq'],
  grave: ['grave', 'bajo', 'sub', 'retumb'],
  saturado: ['saturad', 'sucio', 'aplastad', 'limitador', 'crest', 'loudness'],
  repetido: ['repetid', 'monóton', 'variedad', 'novedad', 'igual'],
  ritmo: ['ritmo', 'groove', 'swing', 'compás', 'tempo', 'bpm'],
  escala: ['escala', 'tonalidad', 'armonía', 'progresión', 'acorde', 'desafin'],
  lento: ['lento', 'cpu', 'coste', 'rendimiento', 'freeze', 'memoria'],
  duplicado: ['duplicad', 'colisión', 'gemel', 'monolito', 'tamaño'],
};

function normalizar(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function terminosDeLaConsulta(consulta) {
  const PALABRAS_VACIAS = new Set(['el', 'la', 'los', 'las', 'de', 'del', 'en', 'un', 'una', 'que',
    'y', 'a', 'se', 'por', 'con', 'al', 'lo', 'es', 'no', 'muy', 'esta', 'este', 'suena', 'sonar']);
  const palabras = normalizar(consulta).split(/[^a-z0-9]+/).filter(p => p.length > 2 && !PALABRAS_VACIAS.has(p));

  const terminos = new Map(); // término → peso (los sinónimos pesan menos que lo que se escribió)
  for (const palabra of palabras) {
    terminos.set(palabra, 1);
    for (const [clave, familia] of Object.entries(SINONIMOS)) {
      const perteneceALaFamilia = normalizar(clave) === palabra ||
        familia.some(sinonimo => palabra.startsWith(normalizar(sinonimo).slice(0, 5)));
      if (!perteneceALaFamilia) continue;
      for (const sinonimo of familia) {
        const normalizado = normalizar(sinonimo);
        if (!terminos.has(normalizado)) terminos.set(normalizado, 0.45);
      }
    }
  }
  return terminos;
}

function puntuar(vara, terminos) {
  const textoBuscable = normalizar(vara.textoBuscable);
  const titularNormalizado = normalizar(`${vara.ruta} ${vara.nombre} ${vara.pregunta}`);
  let puntos = 0;
  let terminosAcertados = 0;
  for (const [termino, peso] of terminos) {
    const apariciones = textoBuscable.split(termino).length - 1;
    if (!apariciones) continue;
    terminosAcertados++;
    // El grueso de la puntuación lo da aparecer en el TITULAR (ruta, nombre, pregunta): una vara
    // que menciona "bajo" de pasada en su cabecera no responde a una pregunta sobre el bajo.
    puntos += peso * (titularNormalizado.includes(termino) ? 6 : 1) * Math.min(apariciones, 4);
  }
  // Acertar varios términos distintos vale más que repetir uno mucho.
  puntos *= 1 + 0.5 * Math.max(0, terminosAcertados - 1);
  if (vara.estado === 'superada') puntos *= 0.25;   // existe, pero ya tiene sucesora
  if (vara.estado === 'huerfana') puntos *= 0.8;    // sirve, pero nadie la mantiene
  if (vara.estado === 'podada') puntos *= 0.3;      // ya no está en el árbol: solo si nada vivo responde
  if (vara.familia === 'eval/lectores') puntos *= 1.3; // el camino barato: una pasada del arnés
  return puntos;
}

function principal() {
  const argumentos = process.argv.slice(2);
  const mostrarTodas = argumentos.includes('--todas');
  const consulta = argumentos.filter(argumento => !argumento.startsWith('--')).join(' ').trim();

  if (!fs.existsSync(RUTA_DEL_INDICE_JSON)) {
    console.error('No hay índice. Genéralo con: npm run docs:herramientas');
    process.exit(1);
  }
  if (!consulta) {
    console.log('Uso: npm run que "el bajo de funk suena vacío"   (añade --todas para ver más)');
    process.exit(1);
  }

  const indice = JSON.parse(fs.readFileSync(RUTA_DEL_INDICE_JSON, 'utf8'))
    .concat(fs.existsSync(RUTA_DE_LAS_PODADAS) ? JSON.parse(fs.readFileSync(RUTA_DE_LAS_PODADAS, 'utf8')) : []);
  const terminos = terminosDeLaConsulta(consulta);
  const encontradas = indice
    .map(vara => ({ vara, puntos: puntuar(vara, terminos) }))
    .filter(candidata => candidata.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, mostrarTodas ? 20 : 6);

  if (!encontradas.length) {
    console.log(`\nNinguna vara responde a "${consulta}".`);
    console.log('Eso probablemente signifique que hay que escribirla: un LECTOR de 20-40 líneas en');
    console.log('scripts/eval/lectores/ sobre el arnés (npm run censo), no una sonda nueva.\n');
    return;
  }

  console.log(`\n¿Qué responde a "${consulta}"?\n`);
  for (const { vara, puntos } of encontradas) {
    const aviso = vara.estado === 'superada' ? '  ⚠ superada, mira su cabecera'
      : vara.estado === 'huerfana' ? '  ⚠ huérfana (sin alias ni docs)'
      : vara.estado === 'podada' ? `  ⚠ podada el ${vara.podadaEl}: git show ${vara.vivaEn}:${vara.ruta} > ${vara.ruta}` : '';
    const esLector = vara.familia === 'eval/lectores';
    const comando = esLector
      ? `npm run censo -- --lectores=${path.basename(vara.ruta, '.js')}`
      : vara.estado === 'podada' ? `(podada) ${vara.ruta}` : vara.comando;
    console.log(`  ${comando}${aviso}`);
    if (vara.pregunta) console.log(`      ${vara.pregunta.slice(0, 150)}`);
    console.log(`      ${vara.ruta}${vara.ultimoCambio ? `  ·  ${vara.ultimoCambio}` : ''}  ·  ${puntos.toFixed(1)} pts`);
    console.log('');
  }
  console.log('Catálogo completo: docs/HERRAMIENTAS.md\n');
}

// Como módulo, `palanca` reutiliza sus piezas sin ejecutar la búsqueda.
if (require.main === module) principal();
module.exports = { normalizar, terminosDeLaConsulta, SINONIMOS };
