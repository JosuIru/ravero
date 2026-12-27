/**
 * PÁGINAS EN OTRO IDIOMA PARA BUSCADORES Y ENLACES (2026-12-27): en/landing.html, eu/apps.html…
 * ===========================================================================================
 * idioma-ravero.js traduce en el navegador, pero un buscador o la vista previa de WhatsApp leen el HTML tal como
 * sale del servidor. Aquí se escriben copias ya traducidas de las páginas públicas, con las MISMAS tablas
 * (idiomas/textos-*.js), y las etiquetas que las relacionan entre sí (hreflang). No hay textos propios: si una
 * frase no está en la tabla sale en castellano, igual que en la web. Prueba: `npm run check:idiomas`.
 */
'use strict';
const path = require('path');
const raiz = path.resolve(__dirname, '..', '..');
const Idioma = require(path.join(raiz, 'idioma-ravero.js'));
for (const tabla of ['web', 'aprender', 'legal']) Idioma.registrar(require(path.join(raiz, 'idiomas', `textos-${tabla}.js`)));
const { urlDePagina } = require('./buscadores.js');

const PAGINAS_TRADUCIDAS = ['landing.html', 'apps.html', 'radio.html', 'apoyar.html', 'clase.html', 'tu-cancion.html', 'hilo-musical.html',
  'anatomia.html', 'oido.html', 'explorador-generos.html', 'explorador-instrumentos.html', 'legal.html'];
// Esta llega ya escrita en cada idioma (build-user-docs.js, desde docs/usuario/en/ y eu/).
const PAGINAS_ESCRITAS_APARTE = ['ayuda.html'];
const PAGINAS_EN_TRES_IDIOMAS = [...PAGINAS_TRADUCIDAS, ...PAGINAS_ESCRITAS_APARTE];
const OTROS_IDIOMAS = Object.keys(Idioma.COLUMNA);

const descifrar = (texto) => texto.replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&copy;/g, '©').replace(/&trade;/g, '™').replace(/&rarr;/g, '→').replace(/&amp;/g, '&');
const cifrar = (texto) => texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function traducirTexto(cifrado, columna) {
  const traducido = Idioma.traducirA(descifrar(cifrado), columna);
  return traducido == null ? cifrado : cifrar(traducido);
}

/** Las etiquetas que le dicen al buscador que son la misma página en tres idiomas. */
function enlacesEntreIdiomas(pagina) {
  const enlace = (codigo, ruta) => `<link rel="alternate" hreflang="${codigo}" href="${urlDePagina(ruta)}" />`;
  return [enlace('es', pagina), ...OTROS_IDIOMAS.map((idioma) => enlace(idioma, `${idioma}/${pagina}`)), enlace('x-default', pagina)].join('\n    ');
}
const conEnlacesEntreIdiomas = (html, pagina) => (PAGINAS_EN_TRES_IDIOMAS.includes(pagina)
  ? html.replace(/<\/title>/i, (cierre) => `${cierre}\n    ${enlacesEntreIdiomas(pagina)}`) : html);

/** Recibe la página castellana ya lista para publicar y devuelve su copia en `idioma`. */
function paginaEn(idioma, html, pagina) {
  const columna = Idioma.COLUMNA[idioma];
  const direccion = urlDePagina(`${idioma}/${pagina}`);
  // Trocea en: bloques que no se tocan, etiquetas y textos.
  const trozos = html.split(/(<!--[\s\S]*?-->|<(?:script|style)\b[\s\S]*?<\/(?:script|style)>|<[^>]+>)/i);
  const traducida = trozos.map((trozo) => {
    if (!trozo.startsWith('<')) return traducirTexto(trozo, columna);
    if (/^<(!--|script|style|\/)/i.test(trozo)) return trozo;
    // Las anclas (#mando) apuntarían a la página castellana por culpa del <base> de abajo.
    let etiqueta = trozo.replace(/\shref="#([^"]*)"/g, (_todo, ancla) => ` href="${idioma}/${pagina}#${ancla}"`);
    if (/^<meta\s/i.test(etiqueta) && /(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"/.test(etiqueta)) {
      etiqueta = etiqueta.replace(/content="([^"]*)"/, (_todo, texto) => `content="${traducirTexto(texto, columna)}"`);
    }
    if (/property="og:url"/.test(etiqueta)) etiqueta = etiqueta.replace(/content="[^"]*"/, `content="${direccion}"`);
    if (/rel="canonical"/.test(etiqueta)) etiqueta = etiqueta.replace(/href="[^"]*"/, `href="${direccion}"`);
    return etiqueta.replace(new RegExp(`\\s(${Idioma.ATRIBUTOS.join('|')})="([^"]*)"`, 'g'),
      (_todo, atributo, texto) => ` ${atributo}="${traducirTexto(texto, columna)}"`);
  }).join('');
  return traducida
    .replace(/<html[^>]*>/i, `<html lang="${idioma}" data-idioma-fijo="${idioma}">`)
    // Una carpeta más abajo con las mismas rutas relativas: estilos, audios y enlaces siguen valiendo.
    .replace(/<head>/i, '<head>\n    <base href="../">');
}

module.exports = { PAGINAS_TRADUCIDAS, PAGINAS_EN_TRES_IDIOMAS, OTROS_IDIOMAS, conEnlacesEntreIdiomas, paginaEn, faltan: Idioma.faltan };
