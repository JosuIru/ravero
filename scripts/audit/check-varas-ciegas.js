#!/usr/bin/env node
/**
 * GUARDIÁN DE VARAS CIEGAS — ¿alguna herramienta espía algo que el motor ya no tiene? (2026-09-21)
 * ================================================================================================
 * NACE DE UNA PREGUNTA QUE PARECÍA DE LIMPIEZA: "¿qué hacemos con las 68 varas huérfanas?". La
 * respuesta fue que NO son chatarra — 62 de 68 siguen apuntando a símbolos vivos — pero al
 * comprobarlo salió algo peor que una vara vieja: **una vara que ya no puede medir y no lo dice**.
 *
 *   · `fases-por-genero.js`     lee `state.autoComposerBarCount ?? state.autoComposerBar ?? -1`
 *                               → ninguno de los dos existe: informa compás −1 para siempre.
 *   · `celta-quien-parte-…js`   `typeof window.celtaMeterActual === 'function' ? … : null` → null.
 *   · `inventario-bancos-…js`   `Object.entries(window.AUTO_COMPOSER_GENRE_IDENTITY || {})`
 *                               → recorre nada y firma un inventario vacío.
 *
 * Las tres tienen una guarda defensiva, y por eso NO fallan: MIENTEN. Es la misma trampa que
 * CLAUDE.md documenta para el porte de ayudantes ("las guardas `typeof` se escapan del reemplazo y
 * caen a la rama alternativa EN SILENCIO"), pero al otro lado del espejo: aquí el que calla no es
 * el motor sino el instrumento de medida. Una sonda que devuelve 0 porque no encuentra dónde mirar
 * es indistinguible de un 0 que significa "no hay problema" — y esta sesión ya tiene registrados
 * cinco casos de hipótesis caídas por creerle a una medición.
 *
 * Un refactor del motor que renombra un campo deja ciegas a las varas que lo espiaban, y nadie se
 * entera hasta que alguien construye una conclusión encima. Esto lo caza en el acto.
 *
 *   npm run check:varasciegas
 *   npm run check:varasciegas -- --todas     # también las que fallarían a gritos
 *
 * ── LO QUE ESTE GUARDIÁN NO CUBRE, y hay que mirar a mano ──────────────────────────────
 * Hay una SEGUNDA clase de ceguera que el 2026-09-21 se llevó por delante a cuatro varas al
 * mover cuatro tablas de archivo: una vara que lee OTRO archivo por RUTA FIJA y busca dentro un
 * símbolo con regex. Si la tabla se muda, el `match` no encuentra nada:
 *
 *   · `check:atril` y `check:atrilcompleto` → "géneros: 71, atriles: 0", y ABORTAN. Bien.
 *   · `check:faders` → lanza una excepción con el nombre del símbolo. Bien.
 *   · `eval:firing` → hacía `if (!block) return out;`: devolvía un objeto VACÍO y seguía como si
 *     no hubiera paletas de lead. Mal: ciega y callada.
 *
 * Se intentó automatizar y NO salió: emparejar "símbolo buscado" con "archivo leído" por
 * proximidad en el texto da falsos positivos (una vara que lee dos archivos) y falsos negativos.
 * Un guardián que miente es peor que no tenerlo, así que queda esto escrito en vez de un check
 * que nadie se creería. REGLA PRÁCTICA: al mover una tabla de archivo,
 * `grep -rn "NOMBRE_DE_LA_TABLA" scripts/` y mirar quién la lee por ruta.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const RAIZ_DEL_PROYECTO = path.resolve(__dirname, '..', '..');
const RUTA_DEL_BASELINE = path.join(__dirname, 'varas-ciegas-baseline.json');

// APIs del navegador y globales de Node: existen, pero no en NUESTRO código. Buscarlas allí y no
// encontrarlas daba tres falsos positivos de cada seis hallazgos — más ruido que señal.
const NO_SON_DEL_MOTOR = new Set([
  'AudioScheduledSourceNode', 'AudioContext', 'OfflineAudioContext', 'AudioBuffer', 'AudioParam',
  'AudioWorkletNode', 'GainNode', 'OscillatorNode', 'BiquadFilterNode', 'AnalyserNode',
  'performance', 'document', 'location', 'navigator', 'console', 'Math', 'JSON', 'Date',
  'setTimeout', 'setInterval', 'clearInterval', 'clearTimeout', 'requestAnimationFrame',
  'Float32Array', 'Uint8Array', 'Object', 'Array', 'Promise', 'Error', 'String', 'Number',
  'localStorage', 'sessionStorage', 'fetch', 'indexedDB', 'crypto', 'URL', 'Blob',
  'state', 'audioCtx', 'innerWidth', 'innerHeight', 'devicePixelRatio',
]);

/** Las guardas que convierten "no existe" en un valor plausible, que es lo que hace peligroso el fallo. */
const GUARDAS = [
  { patron: (simbolo) => new RegExp(`typeof\\s+window\\.${simbolo}\\s*===?\\s*['"]function['"]`), nombre: "typeof === 'function'" },
  { patron: (simbolo) => new RegExp(`window\\.${simbolo}\\s*\\|\\|`), nombre: '|| valor por defecto' },
  { patron: (simbolo) => new RegExp(`window\\.${simbolo}\\s*\\?\\?`), nombre: '?? valor por defecto' },
  { patron: (simbolo) => new RegExp(`state\\.${simbolo}\\s*\\?\\?`), nombre: '?? valor por defecto' },
  { patron: (simbolo) => new RegExp(`window\\.${simbolo}\\s*\\?\\.`), nombre: '?. encadenado' },
  { patron: (simbolo) => new RegExp(`window\\.${simbolo}\\s*&&`), nombre: '&& comprobación' },
  // Estas tres aparecieron DESPUÉS, al revisar las que el guardián había clasificado como
  // "fallarían a gritos": no fallaban, eran guardas disfrazadas. `X !== false` con X inexistente
  // da `undefined !== false` = true, o sea, la vara da por bueno lo que nunca comprobó.
  { patron: (simbolo) => new RegExp(`window\\.${simbolo}\\s*\\?[^.?]`), nombre: '? ternario' },
  { patron: (simbolo) => new RegExp(`window\\.${simbolo}\\s*!==?\\s*(false|true|undefined|null)`), nombre: '!== comparación' },
  { patron: (simbolo) => new RegExp(`['"]${simbolo}['"]\\s+in\\s+window`), nombre: 'in window' },
];

function codigoDelMotor() {
  return execSync('cat app.js $(git ls-files "src/**/*.js")',
    { cwd: RAIZ_DEL_PROYECTO, maxBuffer: 1 << 28, shell: '/bin/bash' }).toString();
}

function varas() {
  const carpetas = ['scripts/eval', 'scripts/eval/lectores', 'scripts/audit', 'scripts/validate', 'scripts/debug', 'scripts/oido'];
  const encontradas = [];
  for (const carpeta of carpetas) {
    const directorio = path.join(RAIZ_DEL_PROYECTO, carpeta);
    if (!fs.existsSync(directorio)) continue;
    for (const nombre of fs.readdirSync(directorio)) {
      if (nombre.endsWith('.js')) encontradas.push(path.posix.join(carpeta, nombre));
    }
  }
  return encontradas;
}

/** Quita cadenas, plantillas, regex y comentarios: ahí dentro un `window.X` no es un uso real. */
function soloCodigo(texto) {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|\n)\s*\/\/[^\n]*/g, ' ')
    .replace(/`[^`]*`/g, '``')
    .replace(/'(?:[^'\\]|\\.)*'/g, "''")
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/\/(?:[^/\\\n[]|\\.|\[[^\]]*\])+\/[gimsuy]*/g, '/RE/');
}

/**
 * ¿La expresión que contiene a este símbolo ofrece una alternativa que SÍ existe? Se mira la línea
 * entera, que es donde este repo encadena los `||` y los `??`.
 */
function tieneAlternativaViva(texto, simbolo, existeEnElMotor) {
  for (const linea of texto.split('\n')) {
    if (!new RegExp(`\\b${simbolo}\\b`).test(linea)) continue;
    if (!/\|\||\?\?/.test(linea)) continue;
    const otrosSimbolos = [
      ...[...linea.matchAll(/window\.([A-Za-z_$][\w$]*)/g)].map((c) => c[1]),
      ...[...linea.matchAll(/\bstate\.([A-Za-z_$][\w$]*)/g)].map((c) => c[1]),
    ].filter((nombre) => nombre !== simbolo && !nombre.startsWith('_') && !NO_SON_DEL_MOTOR.has(nombre));
    if (otrosSimbolos.some((nombre) => existeEnElMotor(nombre))) return true;
  }
  return false;
}

function analizar({ incluirRuidosas }) {
  const codigo = codigoDelMotor();
  const existeEnElMotor = (nombre) =>
    new RegExp(`\\b${nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(codigo);

  const hallazgos = [];
  for (const ruta of varas()) {
    const original = fs.readFileSync(path.join(RAIZ_DEL_PROYECTO, ruta), 'utf8');
    const texto = soloCodigo(original);
    // Las GUARDAS se buscan en el texto con sus cadenas intactas: `soloCodigo` vacía los literales
    // y `typeof x === 'function'` dejaba de reconocerse — el primer fallo del guardián fue suyo.
    const textoConCadenas = original.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|\n)\s*\/\/[^\n]*/g, ' ');
    const simbolos = new Set();
    for (const coincidencia of texto.matchAll(/window\.([A-Za-z_$][\w$]*)/g)) simbolos.add(coincidencia[1]);
    for (const coincidencia of texto.matchAll(/\bstate\.([A-Za-z_$][\w$]*)/g)) simbolos.add(coincidencia[1]);

    for (const simbolo of simbolos) {
      // Lo que la propia vara se inventa para hablar consigo misma (`window.__espia`) no es del motor.
      if (simbolo.startsWith('__') || simbolo.startsWith('_')) continue;
      if (NO_SON_DEL_MOTOR.has(simbolo)) continue;
      if (existeEnElMotor(simbolo)) continue;

      // TRES CLASES, y confundirlas fue el segundo error del guardián:
      //  · la vara ASIGNA `window.X = …` para cambiar el motor, y el motor no lee ese nombre
      //    → el experimento no hace lo que cree (apagar la atmósfera, forzar una púa…).
      //  · la vara solo LO LEE comparándolo con false/true y nunca lo asigna → es un knob SUYO,
      //    que quien la invoca define desde fuera. Legítimo: no se acusa.
      //  · la vara LEE un dato o llama a una función del motor que ya no existe → no mide.
      const loAsigna = new RegExp(`window\\.${simbolo}\\s*=[^=]`).test(textoConCadenas);
      const soloLoCompara = !loAsigna &&
        new RegExp(`window\\.${simbolo}\\s*!==?\\s*(false|true)`).test(textoConCadenas) &&
        !new RegExp(`window\\.${simbolo}\\s*\\(`).test(textoConCadenas);
      if (soloLoCompara) continue;

      const guarda = GUARDAS.find((candidata) => candidata.patron(simbolo).test(textoConCadenas));

      // Una guarda `A || B` con B VIVO no es ceguera: es código defensivo que funciona. Solo es
      // ciega si TODA la cadena de alternativas está muerta. Sin esto, la primera pasada acusó a
      // `eval:mudos`, que cae a `AUTO_COMPOSER_GENRE_PATTERNS` y mide perfectamente.
      if (guarda && tieneAlternativaViva(textoConCadenas, simbolo, existeEnElMotor)) continue;
      // Sin guarda la vara revienta en cuanto la corres, y eso ya se ve. Lo grave es la que calla.
      if (!guarda && !incluirRuidosas) continue;
      hallazgos.push({ ruta, simbolo, guarda: guarda ? guarda.nombre : null, clase: loAsigna ? 'knob' : 'dato' });
    }
  }
  return hallazgos;
}

/** Lo ya conocido y pendiente de DECISIÓN no debe dejar el check en rojo para siempre. */
function leerBaseline() {
  if (!fs.existsSync(RUTA_DEL_BASELINE)) return { conocidos: [] };
  return JSON.parse(fs.readFileSync(RUTA_DEL_BASELINE, 'utf8'));
}

function clave(hallazgo) {
  return `${hallazgo.ruta}::${hallazgo.simbolo}`;
}

function principal() {
  const incluirRuidosas = process.argv.includes('--todas');
  const actualizar = process.argv.includes('--update');
  const todosLosHallazgos = analizar({ incluirRuidosas });

  if (actualizar) {
    fs.writeFileSync(RUTA_DEL_BASELINE, `${JSON.stringify({
      nota: 'Hallazgos conocidos y pendientes de decisión. Uno nuevo hace fallar el check.',
      actualizado: new Date().toISOString().slice(0, 10),
      conocidos: todosLosHallazgos.map((hallazgo) => ({ ...hallazgo, clave: clave(hallazgo) })),
    }, null, 1)}\n`);
    console.log(`✓ baseline actualizado: ${todosLosHallazgos.length} conocidos`);
    return;
  }

  const conocidos = new Set(leerBaseline().conocidos.map((hallazgo) => hallazgo.clave));
  const hallazgos = todosLosHallazgos.filter((hallazgo) => !conocidos.has(clave(hallazgo)));
  if (!hallazgos.length && conocidos.size) {
    // OJO: este return llegó a tapar la comprobación de tablas mudadas, que se añadió después y
    // quedó detrás de él. El control negativo lo cazó; sin sembrar el defecto habría pasado por
    // guardián sano durante meses.
    console.log(`✓ Ninguna vara ciega NUEVA (${conocidos.size} conocidas en baseline, pendientes de decisión).`);
    return;
  }
  const ciegas = hallazgos.filter((hallazgo) => hallazgo.guarda && hallazgo.clase === 'dato');
  const knobsSinEfecto = hallazgos.filter((hallazgo) => hallazgo.clase === 'knob');
  const ruidosas = hallazgos.filter((hallazgo) => !hallazgo.guarda && hallazgo.clase === 'dato');

  if (!hallazgos.length) {
    if (!leenFuera.length) console.log('✓ Ninguna vara espía símbolos que el motor ya no tiene.');
    return;
  }

  if (ciegas.length) {
    console.log(`\n✗ ${ciegas.length} VARAS CIEGAS — espían algo que no existe, y su guarda lo disimula:\n`);
    for (const hallazgo of ciegas) {
      console.log(`  ${hallazgo.ruta}`);
      console.log(`      ${hallazgo.simbolo} no existe en el motor · guarda: ${hallazgo.guarda}`);
      console.log('      → no falla: MIENTE. Arréglala o archívala, pero no la creas.');
    }
  }
  if (knobsSinEfecto.length) {
    console.log(`\n✗ ${knobsSinEfecto.length} KNOBS SIN EFECTO — la vara los enciende o apaga y el motor no los lee:\n`);
    for (const hallazgo of knobsSinEfecto) {
      console.log(`  ${hallazgo.ruta}`);
      console.log(`      window.${hallazgo.simbolo} = …  ·  nadie lo lee en app.js ni en src/`);
      console.log('      → el experimento NO hace lo que cree: un A/B con esto no separa nada.');
    }
  }
  if (ruidosas.length) {
    console.log(`\n~ ${ruidosas.length} que fallarían a gritos (menos peligrosas: se ven al correrlas):\n`);
    for (const hallazgo of ruidosas) console.log(`  ${hallazgo.ruta} — ${hallazgo.simbolo}`);
  }
  console.log('');
  process.exitCode = (ciegas.length + knobsSinEfecto.length) ? 1 : 0;
}

principal();
