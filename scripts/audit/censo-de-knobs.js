#!/usr/bin/env node
/**
 * CENSO DE KNOBS — qué interruptores siguen vivos y cuáles ya tienen veredicto
 * ============================================================================
 * Cada A/B de oído deja un `window.ALGO === true` en el código. El A/B se gana,
 * el veredicto se aplica… y el knob se queda. Hay ~975 nombres distintos: cada
 * uno duplica el espacio de configuraciones posibles, ninguno se prueba en
 * combinación, y todos son a la vez interruptor de debug y decisión artística.
 *
 * El daño concreto (2026-09-04, bass-line-generator.js): el comentario decía
 * "el usuario oyó la música APLANADA → la versión diatónica pasa a opt-in" y la
 * línea de debajo la dejaba ACTIVA por defecto. Con mil knobs eso no es un
 * descuido, es estadística. Este censo saca a la luz esa clase de fallo.
 *
 * Qué mira, por knob:
 *   - Default implícito, deducido de la forma de cada comparación:
 *       `X !== false` → ENCENDIDO por defecto      (apagarlo es la excepción)
 *       `X === true`  → APAGADO por defecto        (encenderlo es la excepción)
 *     Si un mismo knob usa las dos formas en sitios distintos → INCOHERENTE:
 *     el sistema se comporta de dos maneras según por qué rama entre.
 *   - Fechas reales de git (un solo pase por el historial, ~4 s): cuándo nació,
 *     cuándo se tocó por última vez, cuántos commits lo han movido.
 *   - Contradicción comentario↔código: el comentario de al lado dice "opt-in"
 *     pero el código lo deja encendido (o dice "por defecto" y está apagado).
 *
 * Cómo se lee la salida:
 *   INCOHERENTE  arréglalo hoy: es un bug esperando a que alguien entre por la
 *                otra rama.
 *   CONTRADICE   el comentario y el código dicen cosas distintas. Uno miente.
 *   MADURO       nadie lo ha tocado en >=UMBRAL_MADURO días y tiene un solo
 *                default: su A/B ya se ganó. Inlínealo y bórralo — no cambia el
 *                sonido y quita una dimensión del espacio de estados.
 *   VIVO         en uso reciente: déjalo en paz.
 *
 * Uso:
 *   node scripts/audit/censo-de-knobs.js              # informe legible
 *   node scripts/audit/censo-de-knobs.js --maduros    # solo los que se pueden matar
 *   node scripts/audit/censo-de-knobs.js --json       # para tratarlo con otro script
 *   node scripts/audit/censo-de-knobs.js --estricto   # exit 1 si hay INCOHERENTE
 *
 * NO es un guardián de pre-commit: por defecto siempre sale con exit 0. El censo
 * informa; matar un knob es una decisión, no algo que se automatice.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const UMBRAL_MADURO_DIAS = 21;   // tres semanas sin tocarlo = el A/B ya se ganó
const LINEAS_DE_CONTEXTO = 6;    // cuántas líneas mirar hacia arriba buscando el comentario

// `window.NOMBRE_EN_MAYUSCULAS` comparado con true/false. Las minúsculas y los
// `__camelCase` quedan fuera a propósito: son estado interno del motor, no knobs.
const PATRON_KNOB = /window\.([A-Z][A-Z0-9_]{2,})\s*(===|!==)\s*(true|false)/g;
const PATRON_NOMBRE = /^[A-Z][A-Z0-9_]{2,}$/;

function listarArchivosFuente() {
  const encontrados = ['app.js'];
  const recorrer = (directorioRelativo) => {
    const entradas = fs.readdirSync(path.join(RAIZ, directorioRelativo), { withFileTypes: true });
    for (const entrada of entradas) {
      const relativo = path.posix.join(directorioRelativo, entrada.name);
      if (entrada.isDirectory()) recorrer(relativo);
      else if (entrada.name.endsWith('.js')) encontrados.push(relativo);
    }
  };
  recorrer('src');
  return encontrados.sort();
}

/**
 * Traduce una comparación al default que implica.
 *   X !== false  → encendido salvo que alguien lo apague
 *   X === true   → apagado salvo que alguien lo encienda
 *   X === false  → apagado explícito (misma familia que `=== true`: el caso
 *                  normal es el otro), X !== true → encendido explícito.
 */
/**
 * Recorta la línea en el primer `//` que no esté dentro de una cadena. Un knob citado en
 * un comentario ("Con window.VERSE_THIN === true: …") documenta, no ejecuta: contarlo daba
 * al knob dos defaults imaginarios y lo denunciaba como incoherente.
 */
function codigoDeLaLinea(linea) {
  const texto = String(linea);
  const sangrado = texto.trimStart();
  if (sangrado.startsWith('*') || sangrado.startsWith('/*')) return '';
  let comilla = null;
  for (let i = 0; i < texto.length; i++) {
    const caracter = texto[i];
    if (comilla) {
      if (caracter === '\\') i++;
      else if (caracter === comilla) comilla = null;
    } else if (caracter === '"' || caracter === "'" || caracter === '`') comilla = caracter;
    else if (caracter === '/' && texto[i + 1] === '/') return texto.slice(0, i);
  }
  return texto;
}

function defaultQueImplica(operador, literal) {
  if (operador === '!==' && literal === 'false') return 'encendido';
  if (operador === '!==' && literal === 'true') return 'apagado';
  if (operador === '===' && literal === 'true') return 'apagado';
  return 'encendido';   // === false
}

function escanearFuentes() {
  const knobs = new Map();
  for (const archivoRelativo of listarArchivosFuente()) {
    const lineas = fs.readFileSync(path.join(RAIZ, archivoRelativo), 'utf8').split('\n');
    lineas.forEach((lineaCompleta, indice) => {
      const linea = codigoDeLaLinea(lineaCompleta);
      PATRON_KNOB.lastIndex = 0;
      let coincidencia;
      while ((coincidencia = PATRON_KNOB.exec(linea)) !== null) {
        const [, nombre, operador, literal] = coincidencia;
        if (!knobs.has(nombre)) {
          knobs.set(nombre, { nombre, usos: [], defaults: new Set(), archivos: new Set() });
        }
        const knob = knobs.get(nombre);
        const porDefecto = defaultQueImplica(operador, literal);
        knob.defaults.add(porDefecto);
        knob.archivos.add(archivoRelativo);
        knob.usos.push({
          archivo: archivoRelativo,
          linea: indice + 1,
          porDefecto,
          comentario: comentarioDeArriba(lineas, indice),
          literal: literal,
          operador: operador,
        });
      }
    });
  }
  return knobs;
}

/** Junta las líneas de comentario inmediatamente anteriores al uso. */
function comentarioDeArriba(lineas, indiceDelUso) {
  const trozos = [];
  for (let i = indiceDelUso - 1; i >= 0 && i >= indiceDelUso - LINEAS_DE_CONTEXTO; i--) {
    const texto = lineas[i].trim();
    if (!texto.startsWith('//') && !texto.startsWith('*') && !texto.startsWith('/*')) break;
    trozos.unshift(texto.replace(/^(\/\/+|\/\*+|\*+)\s?/, ''));
  }
  return trozos.join(' ');
}

/**
 * El comentario y el código discrepan. Solo dos formas, las que de verdad
 * aparecen escritas aquí y las que costaron una regresión:
 *   dice "opt-in" / "pasa a opt-in" pero el código lo deja ENCENDIDO
 *   dice "vuelve a ser el defecto" / "por defecto" pero está APAGADO
 */
function contradiceAlComentario(uso) {
  const texto = uso.comentario.toLowerCase();
  if (!texto) return null;
  const diceOptIn = /opt-in|opt in|desactivad[oa] por defecto|apagad[oa] por defecto/.test(texto);
  const diceDefecto = /(vuelve a ser|pasa a ser|es) el defecto|activ[oa]s? por defecto|por defecto activ/.test(texto);
  // Un comentario que dice las dos cosas está contando la HISTORIA del knob ("el cromatismo
  // vuelve a ser el defecto; opt-in de la versión diatónica"): habla de dos sujetos, no se
  // contradice. Denunciarlo era ruido justo en los knobs mejor documentados.
  if (diceOptIn && diceDefecto) return null;
  if (diceOptIn && uso.porDefecto === 'encendido') {
    return 'el comentario dice opt-in y el código lo deja ENCENDIDO';
  }
  if (diceDefecto && uso.porDefecto === 'apagado') {
    return 'el comentario dice que es el defecto y el código lo deja APAGADO';
  }
  return null;
}

/**
 * Un solo `git log -p` para fechar los ~1000 knobs. Hacer `git log -S` por knob
 * serían 1000 pases sobre el historial (>15 min); esto es un pase de ~4 s.
 */
function fecharConGit(nombresBuscados) {
  const salida = execFileSync('git', [
    'log', '--format=%x00%H|%ad', '--date=short', '-p', '--no-renames', '--', 'src', 'app.js',
  ], { cwd: RAIZ, maxBuffer: 512 * 1024 * 1024, encoding: 'utf8' });

  const historial = new Map();   // nombre -> { fechas:Set, commits:Set }
  let fechaActual = null;
  let commitActual = null;

  for (const linea of salida.split('\n')) {
    if (linea.charCodeAt(0) === 0) {
      const [hash, fecha] = linea.slice(1).split('|');
      commitActual = hash;
      fechaActual = fecha;
      continue;
    }
    // Solo líneas AÑADIDAS: es donde el knob se escribe. Las borradas darían
    // "se tocó" también, pero un knob que solo desaparece ya no nos interesa.
    if (linea[0] !== '+' || linea[1] === '+') continue;
    const codigo = codigoDeLaLinea(linea.slice(1));
    PATRON_KNOB.lastIndex = 0;
    let coincidencia;
    while ((coincidencia = PATRON_KNOB.exec(codigo)) !== null) {
      const nombre = coincidencia[1];
      if (!nombresBuscados.has(nombre)) continue;
      if (!historial.has(nombre)) historial.set(nombre, { fechas: new Set(), commits: new Set() });
      const registro = historial.get(nombre);
      registro.fechas.add(fechaActual);
      registro.commits.add(commitActual);
    }
  }
  return historial;
}

// Días de calendario entre esa fecha y hoy. Ambas a mediodía UTC para que el
// huso horario no produzca un "hace -1 días" en los commits de hoy mismo.
function diasDesde(fechaISO) {
  const hoy = new Date();
  const hoyUTC = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12);
  const milisegundos = hoyUTC - Date.parse(fechaISO + 'T12:00:00Z');
  return Math.max(0, Math.round(milisegundos / 86400000));
}

const LINEAS_TRIESTADO = 3;

/**
 * Tri-estado deliberado: sí explícito / no explícito / si no, política automática. Se
 * escribe de varias formas —
 *     if (X === false) return false;  if (X === true) return true;   …y debajo la política
 *     const usar = X === true || (bancoLimpio && X !== false);
 * — y en todas las dos comparaciones van PEGADAS y se complementan. No es contradicción:
 * son las tres posiciones del mando. Solo cuenta como incoherencia que las dos familias
 * aparezcan en ramas SEPARADAS del código, donde nadie ve las dos a la vez.
 */
function esTriEstado(knob) {
  for (const uno of knob.detalleUsos) {
    for (const otro of knob.detalleUsos) {
      if (uno.porDefecto === otro.porDefecto || uno.archivo !== otro.archivo) continue;
      if (Math.abs(uno.linea - otro.linea) <= LINEAS_TRIESTADO) return true;
    }
  }
  return false;
}

function clasificar(knob) {
  if (knob.defaults.length > 1 && !esTriEstado(knob)) return 'INCOHERENTE';
  if (knob.contradicciones.length) return 'CONTRADICE';
  if (knob.diasSinTocar !== null && knob.diasSinTocar >= UMBRAL_MADURO_DIAS) return 'MADURO';
  return 'VIVO';
}

function main() {
  const argumentos = process.argv.slice(2);
  const soloJson = argumentos.includes('--json');
  const soloMaduros = argumentos.includes('--maduros');
  const estricto = argumentos.includes('--estricto');

  const knobs = escanearFuentes();
  const historial = fecharConGit(new Set(knobs.keys()));

  const censo = [];
  for (const knob of knobs.values()) {
    if (!PATRON_NOMBRE.test(knob.nombre)) continue;
    const registro = historial.get(knob.nombre);
    const fechas = registro ? [...registro.fechas].sort() : [];
    const contradicciones = knob.usos
      .map((uso) => ({ uso, motivo: contradiceAlComentario(uso) }))
      .filter((candidato) => candidato.motivo);

    const ficha = {
      nombre: knob.nombre,
      defaults: [...knob.defaults],
      usos: knob.usos.length,
      detalleUsos: knob.usos.map((u) => ({ archivo: u.archivo, linea: u.linea, porDefecto: u.porDefecto, operador: u.operador, literal: u.literal })),
      archivos: [...knob.archivos],
      nacio: fechas[0] || null,
      ultimoCambio: fechas[fechas.length - 1] || null,
      commitsQueLoTocaron: registro ? registro.commits.size : 0,
      diasSinTocar: fechas.length ? diasDesde(fechas[fechas.length - 1]) : null,
      contradicciones: contradicciones.map((candidato) => ({
        lugar: candidato.uso.archivo + ':' + candidato.uso.linea,
        motivo: candidato.motivo,
        comentario: candidato.uso.comentario.slice(0, 160),
      })),
    };
    ficha.veredicto = clasificar(ficha);
    censo.push(ficha);
  }

  const orden = { INCOHERENTE: 0, CONTRADICE: 1, MADURO: 2, VIVO: 3 };
  censo.sort((a, b) => (orden[a.veredicto] - orden[b.veredicto])
    || ((b.diasSinTocar || 0) - (a.diasSinTocar || 0))
    || a.nombre.localeCompare(b.nombre));

  const seleccion = soloMaduros ? censo.filter((f) => f.veredicto === 'MADURO') : censo;

  if (soloJson) {
    // `process.exit` aquí truncaría la salida a los ~64 KB que caben en el buffer de
    // stdout sin drenar; el censo entero pasa de 400 KB. Se sale devolviendo, no matando.
    console.log(JSON.stringify(seleccion, null, 2));
    return;
  }

  imprimirInforme(censo, seleccion, soloMaduros);

  const incoherentes = censo.filter((f) => f.veredicto === 'INCOHERENTE').length;
  if (estricto && incoherentes) process.exitCode = 1;
}

function imprimirInforme(censo, seleccion, soloMaduros) {
  const cuenta = (veredicto) => censo.filter((f) => f.veredicto === veredicto).length;

  console.log('\n  CENSO DE KNOBS — ' + censo.length + ' interruptores en src/ + app.js\n');
  console.log('  INCOHERENTE  ' + String(cuenta('INCOHERENTE')).padStart(4) + '   dos defaults distintos según la rama — bug latente');
  console.log('  CONTRADICE   ' + String(cuenta('CONTRADICE')).padStart(4) + '   el comentario y el código no dicen lo mismo');
  console.log('  MADURO       ' + String(cuenta('MADURO')).padStart(4) + '   sin tocar en ' + UMBRAL_MADURO_DIAS + '+ días — el A/B ya se ganó, inlínealo');
  console.log('  VIVO         ' + String(cuenta('VIVO')).padStart(4) + '   en uso reciente\n');

  const gruposAImprimir = soloMaduros
    ? ['MADURO']
    : ['INCOHERENTE', 'CONTRADICE'];

  for (const veredicto of gruposAImprimir) {
    const fichas = seleccion.filter((f) => f.veredicto === veredicto);
    if (!fichas.length) continue;
    console.log('  ── ' + veredicto + ' (' + fichas.length + ') ' + '─'.repeat(Math.max(0, 56 - veredicto.length)));
    for (const ficha of fichas) {
      const edad = ficha.diasSinTocar === null ? 'sin fecha' : ficha.diasSinTocar + ' d';
      console.log('\n  ' + ficha.nombre + '   [' + ficha.defaults.join(' + ') + ']   '
        + ficha.usos + ' usos · ' + ficha.archivos.length + ' archivos · último cambio hace ' + edad);
      if (veredicto === 'INCOHERENTE') {
        for (const linea of agruparPorDefault({ usos: ficha.detalleUsos })) console.log('      ' + linea);
      }
      for (const contradiccion of ficha.contradicciones) {
        console.log('      ' + contradiccion.lugar + ' — ' + contradiccion.motivo);
        console.log('        «' + contradiccion.comentario + '»');
      }
    }
    console.log('');
  }

  if (!soloMaduros && cuenta('MADURO')) {
    console.log('  ' + cuenta('MADURO') + ' knobs MADUROS listos para inlinear: --maduros para verlos.\n');
  }
}

/** Para un INCOHERENTE, enseñar qué sitios van por cada default: ahí está el bug. */
function agruparPorDefault(ficha) {
  const porDefault = new Map();
  for (const uso of ficha.usos) {
    if (!porDefault.has(uso.porDefecto)) porDefault.set(uso.porDefecto, []);
    porDefault.get(uso.porDefecto).push(uso.archivo + ':' + uso.linea);
  }
  return [...porDefault.entries()].map(([nombreDefault, lugares]) =>
    nombreDefault.padEnd(10) + ' → ' + lugares.join(', '));
}

main();
