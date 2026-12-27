/**
 * CENSO — lanzador único de lectores sobre el arnés de canción (2026-09-17)
 * ================================================================================================
 * Una pasada por género×canción graba lo que el motor decide (scripts/lib/arnes-cancion.js) y
 * TODOS los lectores pedidos la leen. Añadir una pregunta = añadir un lector de 20-40 líneas en
 * scripts/eval/lectores/, no otra sonda con su Chrome. Las grabaciones se cachean por huella del
 * código: repetir un censo sin tocar el motor no abre el navegador.
 *
 *   node scripts/eval/censo.js                                   # todos los lectores y géneros
 *   node scripts/eval/censo.js --lectores=compone-y-no-suena --genres=jazz,country --canciones=3
 *   node scripts/eval/censo.js --control     # siembra 4 defectos EN EL MOTOR; falla si algún lector no los caza
 *   node scripts/eval/censo.js --autoprueba  # cada lector contra su grabación sintética (sin navegador, <1 s)
 *   node scripts/eval/censo.js --lectores=sorpresa-del-arreglo --genres=techno,house --mezcla=metal:35,soul:35   # base × invitado
 *   node scripts/eval/censo.js --sin-cache
 *
 * Lo RECURRENTE es lo que sale en varias canciones: el informe ordena por nº de canciones.
 * OJO: no correr con el directo abierto (roba CPU al audio).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const arnes = require('../lib/arnes-cancion');

function argOf(nombre, porDefecto) {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hit ? hit.slice(nombre.length + 3) : porDefecto;
}
const CARPETA_LECTORES = path.join(__dirname, 'lectores');
const TODOS_LOS_LECTORES = fs.readdirSync(CARPETA_LECTORES)
  .filter((archivo) => archivo.endsWith('.js') && archivo !== 'resumen-por-pista.js')
  .map((archivo) => require(path.join(CARPETA_LECTORES, archivo)));
const NOMBRES_PEDIDOS = String(argOf('lectores', '')).split(',').map((s) => s.trim()).filter(Boolean);
const LECTORES = NOMBRES_PEDIDOS.length ? TODOS_LOS_LECTORES.filter((l) => NOMBRES_PEDIDOS.includes(l.nombre)) : TODOS_LOS_LECTORES;
// Por defecto, la canción ENTERA de cada género (2026-11-11): 96 fijos cortaba hardcore, gabber o psy a mitad de su
// forma y fabricaba «plana», «bucle» y «cola reciclada». --bars=N sigue fijando un largo (p. ej. 96, para comparar con
// censos viejos).
const COMPASES = /^\d+$/.test(String(argOf('bars', ''))) ? Number(argOf('bars', '')) : 'entera';
const CANCIONES = Math.max(1, Number(argOf('canciones', 2)));
const CONTROL = process.argv.includes('--control');
// --knobs='{"COLCHON_POR_EXCEPCION":false}' → atribución: apagar una autoridad y comparar.
const KNOBS = JSON.parse(argOf('knobs', '{}'));
// --mezcla=metal:35 → cada género de --genres es la BASE y lleva ese invitado (alma) a ese porcentaje, fijado como lo fija
// juez-de-mezclas.js (2026-12-09: «¿sorprende más club con banda que cada uno solo?»). Sin caché: el arnés no la guarda
// con código antes de cargar. Varios invitados: --mezcla=metal:35,soul:35 (cada base × cada invitado).
const MEZCLAS = String(argOf('mezcla', '')).split(',').map((s) => s.trim()).filter(Boolean).map((texto) => {
  const [alma, porcentaje] = texto.split(':');
  return { alma, mezcla: Math.min(1, Math.max(0, (Number(porcentaje) || 35) / 100)) };
});
const fijarLaMezcla = ({ alma, mezcla }) => `(() => { const t = setInterval(() => { if (window.SegundoGenero && window.state) {
  window.SegundoGenero.fijar(window.state, ${JSON.stringify(alma)}); window.state.autoComposerGenreBlend = ${mezcla}; } }, 5);
  setTimeout(() => clearInterval(t), 180000); })();`;
const SALIDA = path.resolve(arnes.RAIZ, argOf('out', `reportes/eval/censo${CONTROL ? '-control' : ''}${MEZCLAS.length ? '-mezcla' : ''}.json`));

// AUTOPRUEBA (2026-09-22). El --control siembra en el motor y necesita navegador; esto comprueba la
// VARA de cada lector sin él: su defecto sembrado en una grabación sintética y un caso limpio. Un
// lector sin autoprueba es una vara que nadie ha visto fallar — falla también, para que no se cuele.
if (process.argv.includes('--autoprueba')) {
  let rotos = 0;
  for (const lector of LECTORES) {
    const resultado = typeof lector.autoprueba === 'function' ? lector.autoprueba() : { ok: false, detalle: 'SIN AUTOPRUEBA: nadie ha visto fallar esta vara' };
    if (!resultado.ok) rotos += 1;
    console.log(`${resultado.ok ? '✓' : '✗'} ${lector.nombre.padEnd(20)} ${resultado.detalle}`);
  }
  console.log(`\nautoprueba: ${LECTORES.length - rotos}/${LECTORES.length} lectores separan su defecto de un caso limpio`);
  process.exit(rotos ? 1 : 0);
}

(async () => {
  if (!LECTORES.length) { console.error(`sin lectores; hay: ${TODOS_LOS_LECTORES.map((l) => l.nombre).join(', ')}`); process.exit(2); }
  // --puerto=N: dos censos a la vez no comparten servidor (el puerto por defecto es al azar entre 60).
  const puerto = Number(argOf('puerto', 0)) || undefined;
  const sesion = await arnes.abrir({ cache: !process.argv.includes('--sin-cache'), ...(puerto ? { puerto } : {}) });
  const informe = [];
  try {
    let generos = String(argOf('genres', '')).split(',').map((s) => s.trim()).filter(Boolean);
    if (!generos.length) generos = await sesion.listaGeneros();
    if (CONTROL && !argOf('genres', '')) generos = ['house'];
    console.log(`[censo] ${LECTORES.map((l) => l.nombre).join(' + ')} · ${generos.length} géneros × ${CANCIONES} canciones × ${COMPASES} compases · huella ${sesion.huella || 'sin caché'}${CONTROL ? ' · CONTROL' : ''}`);
    const casos = generos.flatMap((base) => (MEZCLAS.length ? MEZCLAS.map((mezcla) => ({ base, mezcla, etiqueta: `${base}+${mezcla.alma}` })) : [{ base, mezcla: null, etiqueta: base }]));
    for (const { base, mezcla, etiqueta: genero } of casos) {
      for (let numeroCancion = 1; numeroCancion <= CANCIONES; numeroCancion += 1) {
        try {
          const grabacion = await sesion.grabar({ genero: base, numeroCancion, compases: COMPASES, control: CONTROL, knobs: KNOBS, ...(mezcla ? { antesDeCargar: fijarLaMezcla(mezcla) } : {}) });
          const hallazgos = LECTORES.flatMap((lector) => lector.leer(grabacion).map((h) => ({ lector: lector.nombre, ...h })));
          informe.push({ genero, generoMotor: grabacion.generoMotor, numeroCancion, cara: grabacion.cara, hallazgos });
          console.log(`${genero.padEnd(14)} #${numeroCancion} ${String(grabacion.cara || '?').padEnd(22)}${grabacion.deCache ? '(caché) ' : ''}${hallazgos.filter((h) => !h.informativo).map((h) => `${h.clase}:${h.pista}`).join(' ') || '—'}`);
        } catch (error) {
          console.log(`${genero.padEnd(14)} #${numeroCancion} ERROR ${error.message}`);
          informe.push({ genero, numeroCancion, error: error.message, hallazgos: [] });
        }
      }
    }
  } finally { await sesion.cerrar(); }

  const agregado = {};
  for (const entrada of informe) {
    // Un hallazgo `informativo` (el lector da el dato pero no acusa) se queda en el JSON y fuera del recuento.
    for (const hallazgo of entrada.hallazgos.filter((h) => !h.informativo)) {
      const clave = `${hallazgo.clase} · ${entrada.genero}.${hallazgo.pista}`;
      const acumulado = agregado[clave] || (agregado[clave] = { clase: hallazgo.clase, genero: entrada.genero, pista: hallazgo.pista, canciones: [], detalle: hallazgo.detalle });
      if (!acumulado.canciones.includes(entrada.numeroCancion)) acumulado.canciones.push(entrada.numeroCancion);
    }
  }
  const recuento = {};
  for (const acumulado of Object.values(agregado)) recuento[acumulado.clase] = (recuento[acumulado.clase] || 0) + 1;
  console.log(`\nRECUENTO (pista×género): ${Object.entries(recuento).map(([clase, n]) => `${clase} ${n}`).join(' · ') || 'ninguno'}`);
  for (const acumulado of Object.values(agregado).sort((a, b) => b.canciones.length - a.canciones.length)) {
    console.log(`  [${acumulado.canciones.length}/${CANCIONES}] ${acumulado.clase} · ${acumulado.genero}.${acumulado.pista} — ${acumulado.detalle}`);
  }
  // ENTRE CANCIONES (2026-11-03): un lector que juzga lo que se repite de una canción a otra (bajo-entre-canciones)
  // exporta `agregar(informe)` y recibe todas las canciones al final; su resumen va a la consola y al JSON.
  const agregados = {};
  for (const lector of LECTORES.filter((uno) => typeof uno.agregar === 'function')) {
    agregados[lector.nombre] = lector.agregar(informe);
    console.log(`\n${lector.nombre.toUpperCase()} (entre canciones):`);
    for (const fila of agregados[lector.nombre]) console.log(`  ${JSON.stringify(fila)}`);
  }
  fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
  fs.writeFileSync(SALIDA, JSON.stringify({ generadoEn: new Date().toISOString(), lectores: LECTORES.map((lector) => lector.nombre), compases: COMPASES, canciones: CANCIONES, informe, agregado: Object.values(agregado), agregados }, null, 2));
  if (CONTROL) {
    const esperado = ['CAE-DEFECTO', 'ROL-AJENO', 'MUDA|NUNCA-SUENA', 'DESAFINADO|ROZA'];
    const cazados = esperado.filter((patron) => Object.values(agregado).some((a) => new RegExp(`^(${patron})$`).test(a.clase)));
    console.log(`\ncontrol negativo: ${cazados.length}/${esperado.length} defectos sembrados cazados`);
    if (cazados.length < esperado.length) process.exitCode = 1;
  }
  console.log(`→ ${path.relative(arnes.RAIZ, SALIDA)}`);
})().catch((error) => { console.error('ERROR', error.message); process.exit(1); });
