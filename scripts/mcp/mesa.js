#!/usr/bin/env node
/**
 * MCP «mesa» — herramientas para probar sonidos del motor, para Claude y el usuario.
 * ======================================================================================
 * El asistente no oye y el usuario no lee tablas. La mesa de referencias (referencias-sonido.html)
 * cubre el lado del usuario; este servidor cubre el del asistente con UN juego fijo de herramientas,
 * en vez de redescubrir en cada sesión cuál de las 300 varas sirve:
 *
 *   mesa_pistas          qué pistas tiene un género, qué suena en cada una y por qué vías puede sonar
 *   mesa_renderizar      un fragmento real del motor a WAV (género, cara, canción, compás) con
 *                        CAMBIOS de instrumento por pista, + medidas del oído artificial
 *   mesa_comparar        A/B: el mismo fragmento con y sin cambios, MÁS un control (A repetido) que
 *                        da el ruido del render. Una diferencia por debajo del ruido no es diferencia.
 *                        Devuelve las rutas de los WAV para mandárselos al usuario.
 *   mesa_pendientes      las marcas del usuario contra las tablas (referencias-pendientes.js)
 *   mesa_encargos        lo que el usuario encargó desde la mesa (📨), y mesa_cerrar_encargo
 *   mesa_catalogo        qué sonidos se pueden usar (licencia) y cuáles quedan fuera
 *
 * Sin dependencias: MCP por stdio es JSON-RPC 2.0, un mensaje por línea. Los renders van de uno en
 * uno (dos navegadores headless a la vez ya dieron medidas falsas por CPU). Nada de lo que hace
 * cambia el motor: renderiza, mide y lee.
 *
 * Uso: lo arranca Claude Code desde .mcp.json. A mano: node scripts/mcp/mesa.js --probar
 */
'use strict';
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawn } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const PYTHON_DEL_OIDO = path.join(process.env.HOME || '', '.local/share/mesa-oido/.venv/bin/python');
const FICHERO_ENCARGOS = path.join(RAIZ, 'docs/referencias-sonido/encargos.json');
const VERSION = '1.0.0';

// Medidas del oído artificial que se enseñan en un A/B (analizar.py describir_senal). Las demás
// siguen en el json completo; estas son las que responden "¿cambió el timbre / el cuerpo / el nivel?".
const MEDIDAS_CLAVE = [
  ['nivel_rms_db', 'nivel', 'dB'], ['graves_20_150_db', 'graves', 'dB'], ['medios_150_2k_db', 'medios', 'dB'],
  ['presencia_2k_6k_db', 'presencia', 'dB'], ['aire_6k_16k_db', 'aire', 'dB'], ['centroide_hz', 'brillo (centroide)', 'Hz'],
  ['crest_db', 'pegada (crest)', 'dB'], ['lateral_sobre_medio_db', 'anchura', 'dB'], ['ataques_por_segundo', 'ataques', '/s'],
];

const registrar = (...partes) => process.stderr.write('[mesa] ' + partes.join(' ') + '\n');

// ── Ejecutar procesos (los renders tardan ~75 s: nada de bloquear el bucle) ─────
function ejecutar(comando, argumentos, { tope = 15 * 60 * 1000 } = {}) {
  return new Promise((resolver) => {
    const proceso = spawn(comando, argumentos, { cwd: RAIZ });
    let salida = '';
    let errores = '';
    const reloj = setTimeout(() => proceso.kill('SIGKILL'), tope);
    proceso.stdout.on('data', (trozo) => { salida += trozo; });
    proceso.stderr.on('data', (trozo) => { errores += trozo; });
    proceso.on('close', (codigo) => { clearTimeout(reloj); resolver({ codigo, salida, errores }); });
  });
}

// Una cola: dos renders a la vez se roban CPU y falsean el A/B.
let colaDeRenders = Promise.resolve();
function enCola(tarea) {
  const turno = colaDeRenders.then(tarea, tarea);
  colaDeRenders = turno.catch(() => {});
  return turno;
}

// ── Renderizar ────────────────────────────────────────────────────────────────
async function renderizar({ genero, cara, cancion, compas, segundos = 30, cambios, solo, semilla = 7, etiqueta }) {
  if (!genero) throw new Error('falta "genero"');
  const nombre = (etiqueta || `mcp-${genero}-${Date.now()}`).replace(/[^\w.-]/g, '_');
  const argumentos = ['scripts/oido/renderizar.js', `--generos=${genero}`, `--segundos=${Math.max(8, Math.min(90, Number(segundos) || 30))}`,
    `--semilla=${Number(semilla) >>> 0 || 7}`, `--etiqueta=${nombre}`];
  if (cara) argumentos.push(`--cara=${cara}`);
  if (cancion) argumentos.push(`--cancion=${Number(cancion)}`);
  // Saltar al compás pedido sin componer lo anterior (renderizar.js --antes-de-componer).
  if (Number(compas) > 0) argumentos.push(`--antes-de-componer=window.state.autoComposerDesplazamientoDeCancion = ${Math.max(0, Number(compas) | 0)}`);
  if (cambios && Object.keys(cambios).length) argumentos.push(`--cambios=${JSON.stringify(cambios)}`);
  if (solo) argumentos.push(`--solo=${solo}`);
  const resultado = await enCola(() => ejecutar('node', argumentos));
  const carpeta = path.join(RAIZ, 'reportes/oido/wav', nombre);
  const wavs = fs.existsSync(carpeta)
    ? fs.readdirSync(carpeta).filter((archivo) => /\.wav$/.test(archivo) && !/-(drums|music)\.wav$/.test(archivo))
      .map((archivo) => path.join(carpeta, archivo)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)
    : [];
  const lineaDeResultado = (resultado.salida.split('\n').find((linea) => /[✓✗]/.test(linea)) || '').trim();
  if (!wavs.length) throw new Error(`el render no dejó WAV (código ${resultado.codigo}): ${lineaDeResultado || resultado.errores.slice(-400)}`);
  const wav = wavs[0];
  const informe = JSON.parse(fs.readFileSync(wav.replace(/\.wav$/, '.json'), 'utf8'));
  return { wav, informe, avisos: (lineaDeResultado.match(/⚠[^⚠]*/g) || []).map((aviso) => aviso.trim()), linea: lineaDeResultado };
}

async function describir(wav) {
  if (!fs.existsSync(PYTHON_DEL_OIDO)) return { error: `no está el entorno del oído (${PYTHON_DEL_OIDO})` };
  const resultado = await ejecutar(PYTHON_DEL_OIDO, ['scripts/oido/analizar.py', 'describir', wav, '--sin-clap'], { tope: 5 * 60 * 1000 });
  try {
    const informe = JSON.parse(resultado.salida.slice(resultado.salida.indexOf('{')));
    return (Object.values(informe)[0] || {}).senal || { error: 'sin medidas' };
  } catch (_error) {
    return { error: 'analizar.py no devolvió json: ' + (resultado.errores || resultado.salida).slice(-300) };
  }
}

function resumenDeCambios(informe) {
  const porPista = (informe.cambios && informe.cambios.porPista) || {};
  return Object.entries((informe.cambios && informe.cambios.pedidos) || {}).map(([pista, sonido]) => {
    const registro = porPista[pista];
    if (!registro) return `${pista}→${sonido}: la pista NO tocó en este fragmento (el cambio no se oye)`;
    const rutas = Object.entries(registro.rutas || {}).map(([ruta, notas]) => `${ruta} ${notas}`).join(', ');
    return `${pista}→${sonido}: ${registro.notas} notas (en lugar de ${Object.keys(registro.pedidos).join('/')}) · sonaron por: ${rutas || '¿?'}`;
  });
}

// ── Tablas del motor ─────────────────────────────────────────────────────────
let motorEnCache = null;
function motor() {
  if (!motorEnCache) motorEnCache = require('../audit/referencias-pendientes').cargarMotor();
  return motorEnCache;
}

function pistasDelGenero(genero) {
  const { viasDe } = require('../audit/referencias-pendientes');
  const tablas = motor();
  let plantilla = [];
  try { plantilla = tablas.getAutoDjComposerTrackBlueprints(genero) || []; } catch (_error) { /* género sin plantilla */ }
  const fichas = tablas.FichasDeInstrumento;
  const caras = ((tablas.RecetasYPaletas || {}).RECIPE_FAMILIES || {})[((tablas.RecetasYPaletas || {}).GENRE_RECIPE_FAMILY || {})[genero]] || [];
  const pistas = plantilla.map((pista) => pista.id).filter((pista) => pista && !/kick|snare|hihat|hat|clap|tom|cymbal|ride|crash|drum/.test(pista));
  return {
    genero,
    caras: caras.map((cara) => cara && cara.name).filter(Boolean),
    pistas: pistas.map((pista) => {
      const { principal, vias } = viasDe(tablas, genero, pista);
      return {
        pista, principal,
        puedeSonar: [...vias].map(([sonido, porDonde]) => {
          const ficha = fichas && typeof fichas.tesituraDe === 'function' ? fichas.tesituraDe(sonido) : null;
          return { sonido, vias: porDonde, papeles: ficha ? ficha.papeles : null };
        }),
      };
    }),
  };
}

// ── Encargos ─────────────────────────────────────────────────────────────────
function leerEncargos() {
  if (!fs.existsSync(FICHERO_ENCARGOS)) return { version: 1, encargos: [] };
  return JSON.parse(fs.readFileSync(FICHERO_ENCARGOS, 'utf8'));
}

// ── Herramientas ─────────────────────────────────────────────────────────────
const ESQUEMA_FRAGMENTO = {
  genero: { type: 'string', description: 'id del género (techno, celtic, jazz…)' },
  cara: { type: 'string', description: 'cara (receta de canción) a fijar; sin ella el export sortea' },
  cancion: { type: 'integer', description: 'número de canción (el contador del motor); fija la cara si no se da' },
  compas: { type: 'integer', description: 'compás de la canción donde empieza el fragmento (salta sin componer lo anterior)' },
  segundos: { type: 'integer', description: 'duración del fragmento (8-90, por defecto 30)' },
  solo: { type: 'string', description: 'renderiza SOLO esta pista (bounce), para juzgar el instrumento aislado' },
  semilla: { type: 'integer', description: 'semilla (por defecto 7); A y B siempre la comparten' },
};
const ESQUEMA_CAMBIOS = { type: 'object', additionalProperties: { type: 'string' }, description: 'pista → instrumento, p. ej. {"pad":"erhu"}' };

const HERRAMIENTAS = {
  mesa_pistas: {
    description: 'Pistas melódicas de un género: qué suena hoy en cada una (principal) y todo lo que puede sonar (mapa, sorteo, paleta, caras) con los papeles que la ficha de instrumento le reconoce. Úsala antes de proponer un cambio de instrumento.',
    inputSchema: { type: 'object', properties: { genero: ESQUEMA_FRAGMENTO.genero }, required: ['genero'] },
    ejecutar: async ({ genero }) => pistasDelGenero(genero),
  },
  mesa_renderizar: {
    description: 'Renderiza un fragmento REAL del motor a WAV (~75 s por render) con cambios de instrumento opcionales, y lo mide con el oído artificial. Devuelve la ruta del WAV (para enviárselo al usuario), por qué ruta sonaron las notas cambiadas (muestras, sinte o reserva) y las medidas.',
    inputSchema: { type: 'object', properties: { ...ESQUEMA_FRAGMENTO, cambios: ESQUEMA_CAMBIOS, etiqueta: { type: 'string' } }, required: ['genero'] },
    ejecutar: async (argumentos) => {
      const render = await renderizar(argumentos);
      const medidas = await describir(render.wav);
      return {
        wav: path.relative(RAIZ, render.wav), cara: render.informe.cara, bpm: render.informe.bpm,
        cambios: resumenDeCambios(render.informe), avisos: render.avisos, medidas,
      };
    },
  },
  mesa_comparar: {
    description: 'A/B de un fragmento: A = como está (o cambios_a), B = con `cambios`, y un CONTROL (A renderizado otra vez) que mide el ruido del render. Devuelve las tres rutas de WAV y, por medida, A, B, Δ y el ruido; solo se da por diferencia lo que supera 2× el ruido. Tarda ~4 min (3 renders en cola). Manda A y B al usuario para que decida de oído: las medidas no sustituyen su veredicto.',
    inputSchema: {
      type: 'object',
      properties: { ...ESQUEMA_FRAGMENTO, cambios: ESQUEMA_CAMBIOS, cambios_a: ESQUEMA_CAMBIOS, sin_control: { type: 'boolean', description: 'omitir el control (más rápido, pero los Δ no se pueden interpretar)' } },
      required: ['genero', 'cambios'],
    },
    ejecutar: async (argumentos) => {
      const base = `mcp-ab-${argumentos.genero}-${Date.now()}`;
      const comun = { ...argumentos, cambios: undefined, cambios_a: undefined };
      const renderA = await renderizar({ ...comun, cambios: argumentos.cambios_a, etiqueta: base + '-A' });
      const renderB = await renderizar({ ...comun, cambios: argumentos.cambios, etiqueta: base + '-B' });
      const renderControl = argumentos.sin_control ? null : await renderizar({ ...comun, cambios: argumentos.cambios_a, etiqueta: base + '-A2' });
      const [medidasA, medidasB, medidasControl] = await Promise.all([describir(renderA.wav), describir(renderB.wav), renderControl ? describir(renderControl.wav) : null]);
      const filas = MEDIDAS_CLAVE.map(([clave, nombre, unidad]) => {
        const valorA = Number(medidasA[clave]);
        const valorB = Number(medidasB[clave]);
        const delta = valorB - valorA;
        const ruido = medidasControl ? Math.abs(Number(medidasControl[clave]) - valorA) : null;
        const significa = ruido === null ? 'sin control' : (Math.abs(delta) > 2 * ruido + (unidad === 'Hz' ? 20 : 0.05) ? 'DIFERENCIA' : 'dentro del ruido');
        const redondeo = (valor) => (Number.isFinite(valor) ? Math.round(valor * 100) / 100 : null);
        return { medida: nombre, unidad, A: redondeo(valorA), B: redondeo(valorB), delta: redondeo(delta), ruido: redondeo(ruido), veredicto: significa };
      });
      return {
        wavA: path.relative(RAIZ, renderA.wav), wavB: path.relative(RAIZ, renderB.wav),
        wavControl: renderControl ? path.relative(RAIZ, renderControl.wav) : null,
        cara: { A: renderA.informe.cara, B: renderB.informe.cara },
        cambiosB: resumenDeCambios(renderB.informe), avisos: [...renderA.avisos, ...renderB.avisos, ...(renderControl ? renderControl.avisos : [])],
        medidas: filas,
        nota: 'Las medidas describen, no juzgan: el veredicto es del usuario. Si alguna cara difiere entre A y B, el A/B no es válido.',
      };
    },
  },
  mesa_pendientes: {
    description: 'Las marcas ★/✓/✗ del usuario (referencias-sonido.html) contra las tablas reales del motor: qué ✗ siguen pudiendo sonar, qué ★ no pueden, con archivo:línea donde tocar y dónde se oyó cada marca.',
    inputSchema: { type: 'object', properties: { genero: { type: 'string', description: 'filtrar a un género' } } },
    ejecutar: async ({ genero } = {}) => {
      const { construirInforme } = require('../audit/referencias-pendientes');
      const informe = construirInforme();
      if (genero) informe.tareas = informe.tareas.filter((tarea) => tarea.genero === genero);
      return informe;
    },
  },
  mesa_encargos: {
    description: 'Lo que el usuario encargó a Claude desde la mesa (botón 📨): texto ya redactado, archivo:línea, contexto de escucha y comando para reproducirlo. Míralo al empezar sesión.',
    inputSchema: { type: 'object', properties: { estado: { type: 'string', enum: ['pendiente', 'hecho', 'todos'], description: 'por defecto: pendiente' } } },
    ejecutar: async ({ estado = 'pendiente' } = {}) => {
      const { encargos } = leerEncargos();
      return encargos.filter((encargo) => estado === 'todos' || (encargo.estado || 'pendiente') === estado);
    },
  },
  mesa_cerrar_encargo: {
    description: 'Marca un encargo como hecho, con una nota de qué se hizo (commit, cómo se validó). Solo después de que el usuario lo haya validado de oído.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, nota: { type: 'string' } }, required: ['id', 'nota'] },
    ejecutar: async ({ id, nota }) => {
      const datos = leerEncargos();
      const encargo = datos.encargos.find((candidato) => candidato.id === id);
      if (!encargo) throw new Error('no existe un encargo con ese id');
      Object.assign(encargo, { estado: 'hecho', cerrado: new Date().toISOString(), notaDeCierre: nota });
      fs.writeFileSync(FICHERO_ENCARGOS + '.tmp', JSON.stringify(datos, null, 2) + '\n');
      fs.renameSync(FICHERO_ENCARGOS + '.tmp', FICHERO_ENCARGOS);
      return { ok: true, id };
    },
  },
  mesa_catalogo: {
    description: 'Sonidos del motor que se pueden usar como referencia (bancos, kits, samples sueltos) con su licencia, y los que quedan fuera con el motivo.',
    inputSchema: { type: 'object', properties: {} },
    ejecutar: async () => {
      const catalogo = require('../audit/catalogo-audicion').construirCatalogo();
      return {
        bancos: catalogo.bancos.map((banco) => `${banco.id} · ${banco.nombre} · ${banco.familiaLicencia}`),
        kits: catalogo.kits.map((kit) => `${kit.id} · géneros: ${kit.generos.join(', ')}`),
        sueltos: catalogo.sueltos.map((suelto) => `${suelto.id} (${suelto.clase}) · ${suelto.generos.join(', ') || 'ningún género'}`),
        excluidos: catalogo.excluidos,
      };
    },
  },
};

// ── Protocolo (JSON-RPC 2.0 por líneas) ───────────────────────────────────────
function responder(id, resultado) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: resultado }) + '\n'); }
function fallar(id, codigo, mensaje) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code: codigo, message: mensaje } }) + '\n'); }

async function atender(mensaje) {
  const { id, method: metodo, params: parametros = {} } = mensaje;
  if (id === undefined || id === null) return;   // notificación (initialized, cancelled…): no se contesta
  if (metodo === 'initialize') {
    return responder(id, {
      protocolVersion: parametros.protocolVersion || '2025-06-18',
      capabilities: { tools: {} },
      serverInfo: { name: 'mesa', version: VERSION },
      instructions: 'Herramientas para probar sonidos del motor de mesa-mezclas: renderizar y comparar fragmentos con cambios de instrumento, y leer las marcas y encargos del usuario. Las medidas describen; el veredicto es del oído del usuario.',
    });
  }
  if (metodo === 'ping') return responder(id, {});
  if (metodo === 'tools/list') {
    return responder(id, { tools: Object.entries(HERRAMIENTAS).map(([nombre, herramienta]) => ({ name: nombre, description: herramienta.description, inputSchema: herramienta.inputSchema })) });
  }
  if (metodo === 'tools/call') {
    const herramienta = HERRAMIENTAS[parametros.name];
    if (!herramienta) return fallar(id, -32602, 'herramienta desconocida: ' + parametros.name);
    registrar('→', parametros.name, JSON.stringify(parametros.arguments || {}));
    try {
      const resultado = await herramienta.ejecutar(parametros.arguments || {});
      return responder(id, { content: [{ type: 'text', text: JSON.stringify(resultado, null, 2) }] });
    } catch (error) {
      return responder(id, { content: [{ type: 'text', text: 'Error: ' + (error && error.message || error) }], isError: true });
    }
  }
  return fallar(id, -32601, 'método no soportado: ' + metodo);
}

if (process.argv.includes('--probar')) {
  // Comprobación rápida sin cliente MCP: lista herramientas y ejecuta mesa_pistas.
  (async () => {
    console.log(Object.keys(HERRAMIENTAS).join('\n'));
    console.log(JSON.stringify(await HERRAMIENTAS.mesa_pistas.ejecutar({ genero: process.argv[3] || 'techno' }), null, 2).slice(0, 1500));
  })();
} else {
  const lector = readline.createInterface({ input: process.stdin });
  lector.on('line', (linea) => {
    if (!linea.trim()) return;
    let mensaje;
    try { mensaje = JSON.parse(linea); } catch (_error) { return fallar(null, -32700, 'json inválido'); }
    atender(mensaje).catch((error) => fallar(mensaje.id, -32603, String(error && error.message || error)));
  });
  registrar('listo · raíz', RAIZ);
}
