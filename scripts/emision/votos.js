/**
 * EMISIÓN 24/7 — el recuento del `!genero` del chat (2026-11-04).
 * ================================================================================================
 * Puro (sin red ni navegador) para poder probarlo solo: `node scripts/emision/votos.test.js`.
 *
 * Una RONDA por canción: cada autor tiene un voto y el último manda (se puede cambiar de idea, como en la
 * pestaña «Votar» del mando). Gana el más votado; en empate, el que llegó antes a ese número. El emisor
 * cuela al líder como la canción siguiente cada vez que cambia y abre una ronda nueva cuando la canción
 * pedida empieza a sonar.
 *
 * El nombre se reconoce como lo escribiría la gente en un chat: sin tildes ni mayúsculas, por el id del
 * género (`celtic`) o por el nombre que enseña la app (`Atlántica`), y por un prefijo que no sea ambiguo
 * (`!genero psy` → psytrance si no hay otro que empiece igual).
 */
'use strict';

const ORDENES_DE_VOTO = ['!genero', '!género', '!g', '!estilo'];

// Cómo lo escribe la gente cuando el id y la etiqueta del selector (que se monta en ejecución y en
// inglés: «Celtic», «Balkan») no lo cubren. Solo cuentan si el destino está en la parrilla.
const ALIAS = {
  celta: 'celtic', atlantica: 'celtic', balcanico: 'balkan', balcanica: 'balkan', dnb: 'drumandbass',
  drumnbass: 'drumandbass', jungla: 'jungle', clasica: 'classical', orquesta: 'orchestral', orquestal: 'orchestral',
  arabe: 'arabic', india: 'indian', hindu: 'indian', rocknroll: 'rock', bossa: 'bossanova',
  psy: 'psytrance', tecno: 'techno', hardtecno: 'hardtechno',
};

function normalizar(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** Lo que pide un mensaje del chat, o null si no es un voto. */
function leerOrden(mensaje) {
  const texto = String(mensaje || '').trim();
  const [orden, ...resto] = texto.split(/\s+/);
  if (!ORDENES_DE_VOTO.includes(String(orden).toLowerCase())) return null;
  const pedido = resto.join(' ').trim();
  return pedido ? pedido : null;
}

/**
 * @param {Array<{id:string,nombre:string}>} catalogo  los estilos que se pueden votar (los de la parrilla)
 * @returns {(pedido:string) => string|null}  id del género o null si no se reconoce (o es ambiguo)
 */
function crearReconocedor(catalogo) {
  const porClave = new Map();
  for (const estilo of catalogo) {
    for (const clave of [estilo.id, estilo.nombre]) {
      const normal = normalizar(clave);
      if (normal && !porClave.has(normal)) porClave.set(normal, estilo.id);
    }
  }
  return function reconocer(pedido) {
    const normal = normalizar(pedido);
    if (!normal) return null;
    if (porClave.has(normal)) return porClave.get(normal);
    const destinoDelAlias = ALIAS[normal];
    if (destinoDelAlias && [...porClave.values()].includes(destinoDelAlias)) return destinoDelAlias;
    if (normal.length < 3) return null;
    const candidatos = new Set();
    for (const [clave, id] of porClave) if (clave.startsWith(normal)) candidatos.add(id);
    return candidatos.size === 1 ? [...candidatos][0] : null;
  };
}

function crearRonda() {
  const votoPorAutor = new Map();
  const llegada = new Map(); // género → orden en que llegó a su recuento actual (desempate)
  let secuencia = 0;

  function recuento() {
    const votos = {};
    for (const genero of votoPorAutor.values()) votos[genero] = (votos[genero] || 0) + 1;
    return votos;
  }

  function votar(autor, genero) {
    const antes = recuento();
    votoPorAutor.set(String(autor || 'anónimo'), genero);
    const despues = recuento();
    for (const cual of new Set([...Object.keys(antes), ...Object.keys(despues)])) {
      if ((antes[cual] || 0) !== (despues[cual] || 0)) llegada.set(cual, (secuencia += 1));
    }
  }

  function lider() {
    const lista = Object.entries(recuento());
    lista.sort(([generoA, cuantosA], [generoB, cuantosB]) => cuantosB - cuantosA || llegada.get(generoA) - llegada.get(generoB));
    return lista.length ? lista[0][0] : null;
  }

  return { votar, lider, recuento, cuantos: () => votoPorAutor.size };
}

module.exports = { leerOrden, crearReconocedor, crearRonda, normalizar, ORDENES_DE_VOTO };
