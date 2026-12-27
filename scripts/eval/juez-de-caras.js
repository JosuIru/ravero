/**
 * JUEZ DE CARAS — cada cara contra su carta y contra sí misma la última vez que se juzgó (2026-11-12)
 * ================================================================================================
 * El usuario: «¿tenemos un director maestro guardián de calidad y excelencia musical?». Había piezas sueltas (informe de
 * excelencia, que mide COBERTURA de código y no sonido; el censo con ~50 lectores; el barrido nocturno) y ningún juez que
 * dijera cada mañana «estas caras han empeorado: escúchalas». Este lo hace, sin decidir nada solo:
 *
 *   1. FIJA LA CARA (window.__forceSongRecipe antes de cargar): el sorteo con pesos dejaba fuera la mitad (metal: 5 de 9
 *      caras en 9 canciones). Una canción ENTERA por cara.
 *   2. La lee con los lectores que mejor han funcionado (cartas-de-idioma sobre todo: cazó la batería de metal y las notas
 *      cortas del doom) y aparta lo que YA sabemos que es idioma (scripts/eval/juez-idioma.json, con su razón: el break
 *      «desnudo», el bajo rodante de psy, el tema que vuelve en trance…).
 *   3. NOTA por cara: rasgos de la carta que cumple / medibles, y defectos que quedan. Lo compara con la última vez que esa
 *      cara se juzgó (reportes/juez/historial.json) y escribe la LISTA CORTA de qué escuchar: lo que empeoró primero.
 *
 * Por TURNOS: ~508 caras a ~1 min son 8 h. `--turno=auto` juzga una séptima parte cada noche (por día del año): toda la
 * carta en una semana. El veredicto es del oído: esto solo ordena qué oír.
 *
 *   npm run juez -- --genres=metal                                    # todas las caras de metal
 *   node scripts/eval/juez-de-caras.js --caras=metal:doom,fusion:cuerda-volcanica
 *   node scripts/eval/juez-de-caras.js --turno=auto                   # el de esta noche (1/7 de todas las caras)
 *   node scripts/eval/juez-de-caras.js --turno=auto/4                 # 1/4 por noche (lo que lanza el temporizador)
 *   node scripts/eval/juez-de-caras.js --turno=3/7 --horas=2.5           # tope: escribe lo juzgado hasta ahí
 * Cada noche a las 00:45 (systemd de usuario mesa-juez-de-caras.timer → scripts/eval/juez-de-caras.sh).
 * Salida: reportes/juez/AAAA-MM-DD.json y .md (la lista corta), reportes/juez/historial.json (última nota por cara).
 * UNA PASADA A MANO NO ES LA DE LA NOCHE (2026-11-19): con --caras o --genres escribe en reportes/juez/a-mano.{md,json} y
 * NO toca el historial (compara contra él, nada más). Antes pisaba el informe del día y movía la referencia: tras una
 * tarde de comprobaciones, el informe «de la noche» eran tres caras sueltas y el siguiente daba por viejo lo recién
 * arreglado. `--guardar` lo escribe todo como una pasada de turno. La fecha es la LOCAL (toISOString daba la UTC: el
 * informe de las 00:45 salía con la fecha de ayer).
 * NO SIEMPRE LA CANCIÓN 1 (2026-12-17). Grababa siempre la primera de cada cara y synthpop salía al 100 % con la batería de la
 * 8 sin bombo en el uno: lo que se sortea por canción no lo veía nadie. Por turnos, cada cara pasa ahora por sus canciones
 * 1 a 4 (VISITAS_DE_LA_CARA), una por visita (mismo tiempo de noche), empezando cada cara en un sitio. Cada canción se compara
 * CONSIGO MISMA (historial: `genero:cara` es la 1, `genero:cara#3` la 3); la que se juzga por primera vez no «empeora»: sale
 * aparte con los fallos que ninguna otra canción de su cara tenía. A mano se juzga la 1, o la que diga `--cancion=8`.
 * OJO: no correr con el directo abierto (roba CPU al audio); de noche y con nice.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const arnes = require('../lib/arnes-cancion');

const argOf = (nombre, porDefecto) => {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hit ? hit.slice(nombre.length + 3) : porDefecto;
};
const CARPETA = path.join(arnes.RAIZ, 'reportes', 'juez');
const RUTA_HISTORIAL = path.join(CARPETA, 'historial.json');
// A mano = se pidieron caras o géneros concretos sin turno. Solo la pasada de turno (o --guardar) es «la de la noche».
const PASADA_A_MANO = Boolean(argOf('caras', '') || argOf('genres', '')) && !argOf('turno', '') && !process.argv.includes('--guardar');
const fechaLocal = () => { const ahora = new Date(); return new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const LECTORES_DEL_JUEZ = String(argOf('lectores', 'cartas-de-idioma,afinacion,melodia,dramaturgia,desarrollo,compone-y-no-suena,tempo-de-la-cara,motor-de-sintesis'))
  .split(',').map((nombre) => nombre.trim()).filter(Boolean);
const LECTORES = LECTORES_DEL_JUEZ.map((nombre) => require(path.join(__dirname, 'lectores', `${nombre}.js`)));
const IDIOMA = JSON.parse(fs.readFileSync(path.join(__dirname, 'juez-idioma.json'), 'utf8')).idioma.filter((fila) => fila.clase && fila.razon);

// ── qué caras ─────────────────────────────────────────────────────────────────────────────────────
function carasDelCatalogo() {
  global.window = global.window || global;
  global.state = global.state || {};
  require(path.join(arnes.RAIZ, 'src/autocomposer/recetas-y-paletas-data.js'));
  const { RECIPE_FAMILIES, GENRE_RECIPE_FAMILY } = global.window.RecetasYPaletas;
  const familiasVistas = new Set();
  const lista = [];
  for (const genero of Object.keys(GENRE_RECIPE_FAMILY).sort()) {
    const familia = GENRE_RECIPE_FAMILY[genero];
    if (familiasVistas.has(familia)) continue;   // alias (dnb = drumandbass): la familia se juzga una vez
    familiasVistas.add(familia);
    for (const receta of RECIPE_FAMILIES[familia] || []) {
      const nombre = receta && (receta.name || receta.subgenre);
      // Las caras del taller solo suenan en su modo (reroll-song-variation: `delTaller`): fijadas en industrial a secas
      // sonaba otra cara y salían cuatro juicios vacíos cada vuelta (11-17).
      if (nombre && receta.delTaller !== true) lista.push({ genero, cara: String(nombre) });
    }
  }
  // ÓRBITA (2026-12-18). Es un modo, no una familia de recetas (sus diez caras viven en orbita-mode.js), así que el
  // catálogo no la veía y el juez no la había juzgado nunca: el usuario preguntó «¿el género órbita?» y no había ni una
  // medida de noche. Sus caras se sacan de sus cartas; probado a mano que el arnés fija la cara y la graba entera.
  for (const carta of require('../lib/rasgos-de-las-cartas').leerTodas()) {
    if (carta.genero === 'orbita' && !lista.some((par) => par.genero === 'orbita' && par.cara === carta.cara)) lista.push({ genero: 'orbita', cara: String(carta.cara) });
  }
  return lista;
}
function carasPedidas() {
  const explicitas = String(argOf('caras', '')).split(',').map((par) => par.trim()).filter(Boolean)
    .map((par) => { const [genero, cara] = par.split(':'); return { genero, cara }; });
  if (explicitas.length) return explicitas;
  let lista = carasDelCatalogo();
  const generos = String(argOf('genres', '')).split(',').map((g) => g.trim()).filter(Boolean);
  if (generos.length) lista = lista.filter((fila) => generos.includes(fila.genero));
  const turno = argOf('turno', '');
  if (turno) {
    const inicioDelAno = new Date(new Date().getFullYear(), 0, 0);
    // `auto` = una séptima parte por noche; `auto/4` = una cuarta (el turno de la noche desde el 11-19: una pasada de 69
    // caras tarda 12-50 min y el tope son 2,5 h, así que cabe casi el doble y la carta entera se repasa en 4 noches).
    const turnoAutomatico = /^auto(\/\d+)?$/.test(turno);
    const partes = turnoAutomatico ? Math.max(1, Number(turno.split('/')[1]) || 7) : 0;
    const [indicePedido, total] = turnoAutomatico
      ? [Math.floor((Date.now() - inicioDelAno) / 86400000) % partes, partes]
      : turno.split('/').map((valor, posicion) => Number(valor) - (posicion === 0 ? 1 : 0));
    lista = lista.filter((fila, indice) => indice % total === indicePedido);
  }
  return lista;
}

// ── qué canción de la cara ───────────────────────────────────────────────────────────────────────
// La 1 en una visita de cada dos, y las otras tres repartidas en las demás. Rotando las cuatro por igual, la 1 —la única con
// historial— volvía a los 16 días, y en la primera vuelta tres de cada cuatro caras no tenían con qué compararse: un «empeora»
// de esta semana no se distinguía de un fallo de siempre. Con un cuarto de las caras por noche, así la 1 se compara cada 8
// días y la 2, la 3 y la 4 cada 24, sin alargar la noche (juzgar dos canciones por visita le quitaría sitio al barrido).
const VISITAS_DE_LA_CARA = [1, 2, 1, 3, 1, 4];
function cancionQueToca(genero, cara) {
  const pedida = Number(argOf('cancion', ''));
  if (Number.isInteger(pedida) && pedida > 0) return pedida;
  const turno = argOf('turno', '');
  if (!turno) return 1;
  const partes = Math.max(1, Number(turno.split('/')[1]) || 7);
  // Días absolutos y no del año: cada visita a la cara avanza una canción también al pasar la Nochevieja.
  const vuelta = Math.floor(Date.now() / 86400000 / partes);
  let arranqueDeLaCara = 0;
  for (const letra of `${genero}:${cara}`) arranqueDeLaCara = (Math.imul(arranqueDeLaCara, 31) + letra.charCodeAt(0)) >>> 0;
  return VISITAS_DE_LA_CARA[(vuelta + arranqueDeLaCara) % VISITAS_DE_LA_CARA.length];
}
const claveDeLaCancion = (genero, cara, cancion) => `${genero}:${cara}${cancion > 1 ? `#${cancion}` : ''}`;
// Lo último que se sabe de las DEMÁS canciones de la misma cara.
const otrasCancionesDeLaCara = (historial, genero, cara, cancion) => Object.keys(historial)
  .filter((clave) => clave.split('#')[0] === `${genero}:${cara}` && clave !== claveDeLaCancion(genero, cara, cancion))
  .map((clave) => historial[clave]);

// ── el juicio de una grabación ───────────────────────────────────────────────────────────────────
const esIdioma = (hallazgo, genero, cara) => IDIOMA.find((fila) => fila.clase === hallazgo.clase
  && (!fila.genero || fila.genero === genero) && (!fila.cara || fila.cara === cara)
  && (!fila.pista || fila.pista === hallazgo.pista) && (!fila.fase || String(hallazgo.detalle || '').includes(fila.fase)));
function juzgar(grabacion, genero, cara) {
  const hallazgos = LECTORES.flatMap((lector) => {
    try { return lector.leer(grabacion).map((hallazgo) => ({ lector: lector.nombre, ...hallazgo })); } catch (error) { return [{ lector: lector.nombre, clase: 'LECTOR-ROTO', pista: '-', detalle: error.message }]; }
  });
  const carta = { cumple: [], noCumple: [] };
  const defectos = [];
  const apartados = [];
  const informes = [];
  for (const hallazgo of hallazgos) {
    if (hallazgo.clase === 'CARTA-CUMPLE') { carta.cumple.push(hallazgo.pista); continue; }
    if (hallazgo.clase === 'CARTA-NO-CUMPLE') { carta.noCumple.push({ rasgo: hallazgo.pista, detalle: hallazgo.detalle }); continue; }
    // Lo informativo no puntúa, pero los lectores que lo piden dejan su dato en el juicio (motor-de-sintesis, 11-17:
    // el juez recorre todas las caras en una semana y así el censo de motores sale sin grabar nada más).
    if (hallazgo.informativo && hallazgo.datos) informes.push({ lector: hallazgo.lector, clase: hallazgo.clase, detalle: String(hallazgo.detalle || '').slice(0, 300), datos: hallazgo.datos });
    if (hallazgo.informativo || /^CARTA-/.test(hallazgo.clase)) continue;
    const razon = esIdioma(hallazgo, genero, cara);
    if (razon) { apartados.push({ clase: hallazgo.clase, pista: hallazgo.pista, razon: razon.razon }); continue; }
    defectos.push({ clase: hallazgo.clase, pista: hallazgo.pista, detalle: String(hallazgo.detalle || '').slice(0, 220) });
  }
  const medibles = carta.cumple.length + carta.noCumple.length;
  return {
    genero, cara, caraQueSono: grabacion.cara, bpm: grabacion.bpm,
    cartaCumple: medibles ? Math.round(100 * carta.cumple.length / medibles) : null,
    carta, defectos, apartados, informes,
    claves: defectos.map((defecto) => `${defecto.clase}:${defecto.pista}`).concat(carta.noCumple.map((fallo) => `CARTA:${fallo.rasgo}`)),
  };
}

// ── comparación con la última vez ────────────────────────────────────────────────────────────────
// COMPROBACIONES ESTRENADAS (2026-12-18): cuando la vara empieza a medir algo que no veía, la primera noche salen ✗ que
// no son regresiones del motor. scripts/eval/juez-estrenos.json dice qué claves y desde cuándo; un ✗ nuevo de esas claves,
// comparado con un historial anterior al estreno, sale como «estrena», no «empeora». La noche siguiente ya cuenta.
const ESTRENOS = (() => { try { return require('./juez-estrenos.json').estrenos || []; } catch (error) { return []; } })();
function esEstreno(clave, juicio, fechaAnterior) {
  return ESTRENOS.some((estreno) => (!fechaAnterior || String(fechaAnterior) < estreno.desde)
    && (!estreno.caras.length || estreno.caras.includes(`${juicio.genero}/${juicio.cara}`))
    && (estreno.claves.includes('*') ? /^CARTA:/.test(clave) : estreno.claves.includes(clave)));
}
function comparar(juicio, anterior, otrasCanciones = []) {
  if (!anterior && otrasCanciones.length) {
    const yaVistos = new Set(otrasCanciones.flatMap((otra) => otra.claves || []));
    return { estado: 'cancion-nueva', nuevos: juicio.claves.filter((clave) => !yaVistos.has(clave)), arreglados: [] };
  }
  if (!anterior) return { estado: 'nueva', nuevos: juicio.claves, arreglados: [] };
  const antes = new Set(anterior.claves || []);
  const ahora = new Set(juicio.claves);
  const todosLosNuevos = [...ahora].filter((clave) => !antes.has(clave));
  const estrenados = todosLosNuevos.filter((clave) => esEstreno(clave, juicio, anterior.fecha));
  const nuevos = todosLosNuevos.filter((clave) => !estrenados.includes(clave));
  const arreglados = [...antes].filter((clave) => !ahora.has(clave));
  // Con un estreno el porcentaje de carta cambia de base (más rasgos medidos): su caída no es noticia esa noche.
  const cayoLaCarta = !estrenados.length && Number.isFinite(anterior.cartaCumple) && Number.isFinite(juicio.cartaCumple) && juicio.cartaCumple < anterior.cartaCumple;
  const estado = nuevos.length || cayoLaCarta ? 'empeora' : (estrenados.length ? 'estrena' : (arreglados.length ? 'mejora' : 'igual'));
  return { estado, nuevos, estrenados, arreglados, cartaAntes: anterior.cartaCumple, fecha: anterior.fecha };
}

// LA LISTA CORTA, CORTA DE VERDAD (2026-11-19). Listaba las ~70 caras de la noche una a una y detallaba también las
// «nuevas»: 13 KB para saber qué tres habían empeorado. Ahora: una línea de recuento; el detalle ENTERO solo de lo que
// empeora, y dentro solo lo NUEVO (lo que ya estaba no es noticia); las nuevas, solo si incumplen su carta; lo que mejora,
// una línea; lo igual, el número. Todo lo demás sigue en el .json de al lado.
function escribirLaListaCorta(fecha, juicios) {
  const de = (estado) => juicios.filter((juicio) => juicio.comparacion.estado === estado);
  const nombre = (juicio) => claveDeLaCancion(juicio.genero, juicio.cara, juicio.cancion || 1);
  const cancionesNuevas = de('cancion-nueva');
  const empeoran = de('empeora'); const nuevas = de('nueva'); const mejoran = de('mejora'); const sinFijar = de('sin-fijar');
  const estrenan = de('estrena');
  const lineas = [`# Juez de caras — ${fecha}`, '',
    `${juicios.length} caras · empeoran ${empeoran.length} · nuevas ${nuevas.length} · mejoran ${mejoran.length}${estrenan.length ? ` · estrenan comprobación ${estrenan.length}` : ''} · iguales ${de('igual').length}${cancionesNuevas.length ? ` · canción oída por primera vez ${cancionesNuevas.length}` : ''}${sinFijar.length ? ` · sin fijar ${sinFijar.length}` : ''}. Detalle completo: ${fecha}.json`, ''];
  if (empeoran.length) lineas.push('## Empeoran (lo que hay que oír)');
  const detallarLoNuevo = (juicio) => {
    const { nuevos, cartaAntes } = juicio.comparacion;
    const carta = juicio.cartaCumple === null ? '' : ` · carta ${juicio.cartaCumple} %${Number.isFinite(cartaAntes) && cartaAntes !== juicio.cartaCumple ? ` (antes ${cartaAntes} %)` : ''}`;
    lineas.push(`- **${nombre(juicio)}**${carta}`);
    for (const clave of nuevos) {
      const [clase, pista] = clave.split(':');
      const fallo = clase === 'CARTA' ? juicio.carta.noCumple.find((incumplido) => incumplido.rasgo === pista) : null;
      const defecto = clase === 'CARTA' ? null : juicio.defectos.find((hallado) => hallado.clase === clase && hallado.pista === pista);
      lineas.push(`  - ${clave}: ${String((fallo && fallo.detalle) || (defecto && defecto.detalle) || '').slice(0, 150)}`);
    }
  };
  empeoran.forEach(detallarLoNuevo);
  const cancionesConFallo = cancionesNuevas.filter((juicio) => juicio.comparacion.nuevos.length);
  if (cancionesConFallo.length) lineas.push('', '## Fallos que las otras canciones de la cara no tenían');
  cancionesConFallo.forEach(detallarLoNuevo);
  const nuevasConFallo = nuevas.filter((juicio) => juicio.carta.noCumple.length);
  if (nuevasConFallo.length) lineas.push('', '## Nuevas que incumplen su carta');
  for (const juicio of nuevasConFallo) {
    lineas.push(`- **${nombre(juicio)}** · carta ${juicio.cartaCumple} % · ` + juicio.carta.noCumple.map((fallo) => `${fallo.rasgo}: ${String(fallo.detalle).replace(/^.*→\s*/, '').slice(0, 70)}`).join(' | '));
  }
  // Lo que la vara ve por primera vez (juez-estrenos.json): se lista para leerlo con calma, no como regresión.
  if (estrenan.length) lineas.push('', `Estrenan comprobación (la vara lo ve desde ahora; no es regresión, ver juez-estrenos.json): ${estrenan.map((juicio) => `${nombre(juicio)} (${juicio.comparacion.estrenados.join(', ')})`).join(' · ')}`);
  if (mejoran.length) lineas.push('', `Mejoran: ${mejoran.map((juicio) => `${nombre(juicio)} (${juicio.comparacion.arreglados.join(', ')})`).join(' · ')}`);
  if (sinFijar.length) lineas.push('', `No se pudo fijar la cara: ${sinFijar.map(nombre).join(', ')}`);
  return lineas.join('\n') + '\n';
}

(async () => {
  const lista = carasPedidas();
  if (!lista.length) { console.error('juez: ninguna cara que juzgar'); process.exit(1); }
  fs.mkdirSync(CARPETA, { recursive: true });
  const historial = fs.existsSync(RUTA_HISTORIAL) ? JSON.parse(fs.readFileSync(RUTA_HISTORIAL, 'utf8')) : {};
  const fecha = fechaLocal();
  console.log(`[juez] ${lista.length} caras · lectores ${LECTORES_DEL_JUEZ.join(', ')}${PASADA_A_MANO ? ' · pasada a mano: no toca el informe de la noche ni el historial' : ''}`);
  // Tope de la noche (--horas, por defecto 2,5): lo juzgado hasta ahí se escribe igual. El barrido nocturno empieza a las 03:30.
  const HORAS = Number(argOf('horas', 2.5)) || 2.5;
  const limite = Date.now() + HORAS * 3600 * 1000;
  const sesion = await arnes.abrir({ cache: false });
  const juicios = [];
  try {
    for (const { genero, cara } of lista) {
      const cancion = cancionQueToca(genero, cara);
      const clave = claveDeLaCancion(genero, cara, cancion);
      if (Date.now() > limite) { console.log(`[juez] tope de ${HORAS} h: ${juicios.length} de ${lista.length} caras juzgadas`); break; }
      try {
        const grabacion = await sesion.grabar({ genero, numeroCancion: cancion, compases: 'entera', antesDeCargar: `window.__forceSongRecipe = ${JSON.stringify(cara)};` });
        if (String(grabacion.cara || '').toLowerCase() !== cara.toLowerCase()) {
          juicios.push({ genero, cara, cancion, caraQueSono: grabacion.cara, defectos: [], carta: { cumple: [], noCumple: [] }, cartaCumple: null, claves: [], comparacion: { estado: 'sin-fijar', nuevos: [], arreglados: [] } });
          console.log(`  ${clave.padEnd(40)} ⚠ sonó «${grabacion.cara}»: no se pudo fijar la cara`);
          continue;
        }
        const juicio = { cancion, ...juzgar(grabacion, genero, cara) };
        juicio.comparacion = comparar(juicio, historial[clave], otrasCancionesDeLaCara(historial, genero, cara, cancion));
        juicios.push(juicio);
        if (!PASADA_A_MANO) historial[clave] = { fecha, cartaCumple: juicio.cartaCumple, claves: juicio.claves };
        console.log(`  ${clave.padEnd(40)} ${juicio.comparacion.estado.padEnd(13)} carta ${juicio.cartaCumple ?? '—'} % · ${juicio.defectos.length} defectos${juicio.comparacion.nuevos.length && /^(empeora|cancion-nueva)$/.test(juicio.comparacion.estado) ? ' · nuevo: ' + juicio.comparacion.nuevos.join(', ') : ''}`);
      } catch (error) {
        console.log(`  ${clave.padEnd(40)} ✗ ${error.message}`);
      }
      if (!PASADA_A_MANO) fs.writeFileSync(RUTA_HISTORIAL, JSON.stringify(historial, null, 1));   // tras cada cara: un corte no pierde la noche
    }
  } finally {
    await sesion.cerrar();
  }
  const salida = path.join(CARPETA, PASADA_A_MANO ? 'a-mano' : fecha);
  fs.writeFileSync(`${salida}.json`, JSON.stringify({ fecha, pasada: PASADA_A_MANO ? 'a-mano' : 'turno', lectores: LECTORES_DEL_JUEZ, juicios }, null, 1));
  fs.writeFileSync(`${salida}.md`, escribirLaListaCorta(fecha, juicios));
  console.log(`→ ${path.relative(arnes.RAIZ, salida)}.md`);
})();
