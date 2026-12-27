#!/usr/bin/env node
/**
 * ¿Siguen vivas las traducciones de Ravero al inglés y al euskera? Avisa si una frase traducida ya no existe en el
 * código (alguien la reescribió en castellano y su traducción murió en silencio), si una tabla tiene huecos o
 * versiones vacías, y si una página pública se quedaría a medio traducir.
 * Uso: npm run check:idiomas
 */
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.resolve(__dirname, '..', '..');
const Paginas = require('../build/paginas-por-idioma.js');

const TABLAS = ['web', 'app', 'estudio', 'aprender', 'legal', 'juegos'].map((nombre) => `idiomas/textos-${nombre}.js`);
const fallos = [];
const compactar = (texto) => texto.replace(/\\n/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&copy;/g, '©').replace(/&trade;/g, '™').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;|\\"/g, '"').replace(/\\u[0-9a-f]{4}|\s+/gi, ' ').toLowerCase();

// Un texto que solo queda en un comentario ya no sale en pantalla.
const sinComentarios = (codigo) => codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');

// Todo lo que puede contener texto a la vista, junto y sin saltos de línea.
function archivosDe(carpeta) {
  return fs.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(carpeta, entrada.name);
    return entrada.isDirectory() ? archivosDe(ruta) : /\.(js|html)$/.test(entrada.name) ? [ruta] : [];
  });
}
const paginasSueltas = fs.readdirSync(raiz).filter((nombre) => /\.html$|^(app|menu-ravero|educacion-comun|tonos-forma)\.js$/.test(nombre));
const fuente = compactar([...['src', 'sdk/juego', 'scripts/motor'].flatMap((carpeta) => archivosDe(path.join(raiz, carpeta))), ...paginasSueltas.map((nombre) => path.join(raiz, nombre))]
  .map((ruta) => sinComentarios(fs.readFileSync(ruta, 'utf8'))).join('\n'));

// Índice palabra → dónde sale: buscar cada frase a pelo por todo el código tardaba 24 s.
const PALABRA = /[\p{L}\p{N}]+/gu;
const apariciones = new Map();
for (const { 0: palabra, index } of fuente.matchAll(PALABRA)) {
  const sitios = apariciones.get(palabra);
  if (sitios) sitios.push(index); else apariciones.set(palabra, [index]);
}
function estaEscrito(texto) {
  let mejor = null;
  for (const { 0: palabra, index } of texto.matchAll(PALABRA)) {
    const sitios = apariciones.get(palabra);
    if (!sitios) return false;
    if (!mejor || sitios.length < mejor.sitios.length) mejor = { sitios, index };
  }
  return !mejor || mejor.sitios.some((sitio) => fuente.startsWith(texto, sitio - mejor.index));
}
/** Está tal cual o en trozos: el código monta «Riff » + «Suave», o `${prefijo}: ${estado}`. */
function sigueEscrito(texto, trozosPermitidos = 3) {
  if (estaEscrito(texto)) return true;
  if (trozosPermitidos <= 1) return false;
  // Si un comienzo no está, los más largos tampoco. La costura cae donde empieza una palabra.
  let corte = 0;
  for (const { index } of texto.matchAll(PALABRA)) {
    if (index === 0) continue;
    if (!estaEscrito(texto.slice(0, index).trim())) break;
    corte = index;
  }
  const resto = texto.slice(corte);
  return corte > 3 && resto.length > 1 && sigueEscrito(resto, trozosPermitidos - 1);
}

// Frases que el código arma con más piezas de las que sabe seguir la búsqueda de arriba. Miradas una a una.
const ARMADAS_POR_PIEZAS = new Set([
  'UI Esencial', 'Máster adelantado {} ms para que cuadre con los stems (medido por {}).',
  '{} en el compás {} (tras ~{} s de colchón).', '{} (tras ~{} s de colchón).', '{} — capturado', '{} — bloqueado',
  'AUTOR (tema escrito)', '1 género', 'armonía + bajo', 'armonía + bajo + bateria', 'armonía + bajo + bateria + melodia',
  'a frases robadas', 'el motor te devuelve tu frase · {}',
]);

const vistas = new Map();
for (const tabla of TABLAS) {
  for (const [castellano, versiones] of Object.entries(require(path.join(raiz, tabla)))) {
    if (vistas.has(castellano)) fallos.push(`«${castellano}» está en ${vistas.get(castellano)} y en ${tabla}: déjala en una`);
    vistas.set(castellano, tabla);
    const huecos = (castellano.match(/\{\}/g) || []).length;
    ['inglés', 'euskera'].forEach((idioma, columna) => {
      if (!versiones[columna]) fallos.push(`${tabla}: falta el ${idioma} de «${castellano}»`);
      else if ((versiones[columna].match(/\{\d*\}/g) || []).length !== huecos) fallos.push(`${tabla}: el ${idioma} de «${castellano}» no tiene ${huecos} hueco(s) {}`);
    });
    // El trozo fijo más largo tiene que seguir escrito en algún sitio.
    const trozoFijo = castellano.split('{}').sort((uno, otro) => otro.length - uno.length)[0].trim();
    if (trozoFijo.length > 3 && !ARMADAS_POR_PIEZAS.has(castellano) && !castellano.startsWith('Ningún género lo pone') && !sigueEscrito(compactar(trozoFijo))) fallos.push(`${tabla}: «${castellano}» ya no aparece en el código`);
  }
}

// Las páginas públicas, traducidas como en el deploy: lo que quede en castellano se dice.
for (const pagina of Paginas.PAGINAS_TRADUCIDAS) {
  const html = fs.readFileSync(path.join(raiz, pagina), 'utf8');
  for (const idioma of Paginas.OTROS_IDIOMAS) {
    const traducida = Paginas.paginaEn(idioma, html, pagina);
    if (!traducida.includes(`data-idioma-fijo="${idioma}"`) || !traducida.includes('<base href="../">')) fallos.push(`${idioma}/${pagina}: no sale con su idioma y su <base>`);
  }
}
const PARECE_CASTELLANO = /[áéíóúñ¿¡]|(?:^|\s)(?:de|la|el|los|las|con|para|que|una?|por|tu|más|y)\s/i;
const NOMBRES_PROPIOS = new Set(['Colección Nuevo Ser', 'Código Despierto · Ravero', 'Ravero™ © 2024-2026 Josu Gailu (Código Despierto)']);
for (const frase of Paginas.faltan()) if (PARECE_CASTELLANO.test(frase) && !NOMBRES_PROPIOS.has(frase)) fallos.push(`página pública sin traducir: «${frase}»`);

if (fallos.length) {
  console.error(`✗ idiomas: ${fallos.length} fallo(s)\n  ` + fallos.slice(0, 60).join('\n  '));
  console.error('  Las tablas viven en idiomas/; cómo funcionan, en la cabecera de idioma-ravero.js.');
  process.exit(1);
}
console.log(`✓ idiomas: ${vistas.size} textos en inglés y euskera, y ${Paginas.PAGINAS_TRADUCIDAS.length} páginas completas`);
