/**
 * JUEZ DE MEZCLAS — ¿se oye el segundo género en proporción a su porcentaje? (2026-11-13)
 * ================================================================================================
 * El usuario: «¿puede ser que haya géneros que no tengan trabajado esto de la mezcla?». La pregunta tiene dos caras: el alma
 * que se come la canción con un 3 % (el taller, la chapa: arreglado el 11-12/13) y el alma que al 35 % no aporta nada
 * reconocible. Esta vara mira la segunda, sin audio, con el arnés (segundos por pareja):
 *
 *   1. Graba la BASE sola (una vez por base) y anota sus timbres por pista y su escala.
 *   2. Graba base + alma al --mezcla (0,35 por defecto: el reparto da al alma la voz, la escala y el color).
 *   3. Mide: qué parte de las notas melódicas suena con un timbre o un ESCRITOR que la base sola NO traía (el color del
 *      alma se escribe a menudo con el timbre de la base); si la
 *      escala cambió; qué nivel dice el reparto y quién lleva voz, capa y escala.
 *   NO-SE-OYE   el reparto da al alma al menos «color» y menos del --umbral (5 %) de las notas llevan un timbre nuevo.
 *
 *   npm run juez:mezclas -- --bases=techno,rock --almas=flamenco,celtic
 *   node scripts/eval/juez-de-mezclas.js --bases=techno            # todas las almas del catálogo
 * Salida: reportes/juez/mezclas-AAAA-MM-DD.json y .md (las parejas ordenadas de menos a más alma).
 * Límite: un timbre nuevo no prueba que sea DEL alma (puede ser una variación de la base), y el alma también entra por
 * escala, ritmo de mano o voz sin timbre propio: es un primer filtro de qué oír, no un veredicto.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const arnes = require('../lib/arnes-cancion');

const argOf = (nombre, porDefecto) => {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hit ? hit.slice(nombre.length + 3) : porDefecto;
};
const lista = (texto) => String(texto || '').split(',').map((g) => g.trim()).filter(Boolean);
const MEZCLA = Number(argOf('mezcla', 0.35)) || 0.35;
// La canción ENTERA por defecto (2026-11-13): con 64 compases el juez cortaba antes del pico y en house —su lead entra ahí—
// daba el alma por muda. --bars=N para una ventana fija.
const COMPASES = /^\d+$/.test(String(argOf('bars', ''))) ? Number(argOf('bars', '')) : 'entera';
const UMBRAL = Number(argOf('umbral', 0.05));
const PERCUSION = /^(kick|snare|hihat|clap|ride|crash|tom|perc|drums?)$/;

function generosDelCatalogo() {
  global.window = global.window || global;
  global.state = global.state || {};
  require(path.join(arnes.RAIZ, 'src/autocomposer/recetas-y-paletas-data.js'));
  return Object.keys(global.window.RecetasYPaletas.GENRE_RECIPE_FAMILY).sort();
}

// Lo que el alma tiene que fijar ANTES de la canción: el arnés aplica el género y rerollea; la mezcla se escribe en cuanto
// existe el estado y se sostiene (el sorteo de la canción no debe borrarla).
const fijarLaMezcla = (alma, mezcla) => `(() => { const t = setInterval(() => { if (window.SegundoGenero && window.state) {
  window.SegundoGenero.fijar(window.state, ${JSON.stringify(alma)}); window.state.autoComposerGenreBlend = ${mezcla}; } }, 5);
  setTimeout(() => clearInterval(t), 180000); })();`;
const RECOGER = `JSON.stringify({ reparto: window.RepartoDePapeles && window.RepartoDePapeles.actual(),
  voz: window.RepartoDePapeles && window.RepartoDePapeles.generoDe && window.RepartoDePapeles.generoDe('lead'),   // el papel se llama 'lead': con 'voz' devolvía siempre la base
  capa: window.RepartoDePapeles && window.RepartoDePapeles.generoDe && window.RepartoDePapeles.generoDe('capa'),
  escala: window.RepartoDePapeles && window.RepartoDePapeles.generoDe && window.RepartoDePapeles.generoDe('escala') })`;

// El color del alma se escribe muchas veces con el TIMBRE DE LA BASE (capas-del-alma: el rasgueo flamenco en los acordes del
// techno), así que se cuenta también el ESCRITOR de cada pista en cada compás: nota nueva = timbre nuevo o escritor nuevo.
function resumir(grabacion) {
  const timbres = {}; const escritores = {}; const porCompas = []; let notas = 0; const escalas = {};
  for (const fila of grabacion.porCompas || []) {
    const delCompas = [];
    for (const [pista, datos] of Object.entries(fila.pistas || {})) {
      if (PERCUSION.test(pista) || !datos || !(datos.notas > 0) || datos.muted || !(datos.volumen > 0.01)) continue;
      const clave = `${pista}:${datos.instrumento}`;
      const escritor = `${pista}:${(fila.generadores || {})[pista] || '?'}`;
      timbres[clave] = (timbres[clave] || 0) + datos.notas;
      escritores[escritor] = (escritores[escritor] || 0) + datos.notas;
      delCompas.push({ clave, escritor, notas: datos.notas });
      notas += datos.notas;
    }
    porCompas.push(delCompas);
    const escala = fila.armonia && fila.armonia.escala;
    if (escala) escalas[escala] = (escalas[escala] || 0) + 1;
  }
  const escala = Object.entries(escalas).sort((a, b) => b[1] - a[1])[0];
  return { timbres, escritores, porCompas, notas, escala: escala ? escala[0] : null };
}

(async () => {
  const bases = lista(argOf('bases', 'techno'));
  const almasPedidas = lista(argOf('almas', ''));
  const sesion = await arnes.abrir({ cache: false });
  const filas = [];
  try {
    for (const base of bases) {
      const sola = resumir(await sesion.grabar({ genero: base, numeroCancion: 1, compases: COMPASES }));
      const almas = (almasPedidas.length ? almasPedidas : generosDelCatalogo()).filter((alma) => alma !== base);
      console.log(`[mezclas] ${base} sola: ${Object.keys(sola.timbres).length} timbres, escala ${sola.escala} · ${almas.length} almas al ${Math.round(MEZCLA * 100)} %`);
      for (const alma of almas) {
        try {
          const grabacion = await sesion.grabar({ genero: base, numeroCancion: 1, compases: COMPASES, antesDeCargar: fijarLaMezcla(alma, MEZCLA), recoger: RECOGER });
          const recogido = JSON.parse(grabacion.recogido || '{}');
          const mezcla = resumir(grabacion);
          const nuevos = Object.entries(mezcla.timbres).filter(([clave]) => !sola.timbres[clave])
            .concat(Object.entries(mezcla.escritores).filter(([clave]) => !sola.escritores[clave]).map(([clave, cuantas]) => [`✎${clave}`, cuantas]));
          let notasNuevas = 0;
          for (const delCompas of mezcla.porCompas) for (const golpe of delCompas) if (!sola.timbres[golpe.clave] || !sola.escritores[golpe.escritor]) notasNuevas += golpe.notas;
          const parte = mezcla.notas ? notasNuevas / mezcla.notas : 0;
          const nivel = recogido.reparto && recogido.reparto.nivel;
          const fila = {
            base, alma, nivel, parte: Math.round(parte * 1000) / 1000, timbresNuevos: nuevos.map(([clave, cuantas]) => `${clave}×${cuantas}`),
            escalaSola: sola.escala, escalaMezcla: mezcla.escala, voz: recogido.voz, capa: recogido.capa, escala: recogido.escala,
            noSeOye: /^(color|escala|voz)$/.test(String(nivel)) && parte < UMBRAL,
          };
          filas.push(fila);
          console.log(`  ${(base + ' + ' + alma).padEnd(30)} ${String(nivel).padEnd(7)} timbre nuevo ${String(Math.round(parte * 100)).padStart(3)} %  escala ${sola.escala}→${mezcla.escala}${fila.noSeOye ? '  ✗ NO-SE-OYE' : ''}  ${fila.timbresNuevos.slice(0, 3).join(' ')}`);
        } catch (error) {
          console.log(`  ${base} + ${alma}: ✗ ${error.message}`);
        }
      }
    }
  } finally {
    await sesion.cerrar();
  }
  const fecha = new Date().toISOString().slice(0, 10);
  const salida = path.join(arnes.RAIZ, 'reportes', 'juez', `mezclas-${fecha}`);
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  fs.writeFileSync(`${salida}.json`, JSON.stringify({ fecha, mezcla: MEZCLA, compases: COMPASES, filas }, null, 1));
  const ordenadas = [...filas].sort((a, b) => a.parte - b.parte);
  const md = [`# Juez de mezclas — ${fecha}`, '', `Base + alma al ${Math.round(MEZCLA * 100)} %, ${COMPASES} compases. Parte = notas melódicas con un timbre o un escritor (✎) que la base sola no traía.`, '',
    '| Pareja | Nivel | Timbre nuevo | Escala | Voz · capa · escala | Timbres nuevos |', '|---|---|---:|---|---|---|',
    ...ordenadas.map((f) => `| ${f.noSeOye ? '✗ ' : ''}${f.base} + ${f.alma} | ${f.nivel} | ${Math.round(f.parte * 100)} % | ${f.escalaSola}→${f.escalaMezcla} | ${f.voz} · ${f.capa} · ${f.escala} | ${f.timbresNuevos.slice(0, 4).join(', ')} |`)];
  fs.writeFileSync(`${salida}.md`, md.join('\n') + '\n');
  console.log(`→ ${path.relative(arnes.RAIZ, salida)}.md · ${filas.filter((f) => f.noSeOye).length} de ${filas.length} parejas sin alma que se oiga`);
})();
