/**
 * BUSCADORES Y DIRECCIÓN ÚNICA — lo que Google y el servidor necesitan saber del sitio (2026-12-24).
 * ============================================================================
 * raverostudio.app y www.raverostudio.app servían la misma web por separado: para el navegador son dos
 * sitios (los ajustes guardados en uno no están en el otro) y para un buscador, contenido repetido. De aquí
 * salen la redirección de www, la etiqueta canonical de cada página, robots.txt y sitemap.xml. El dominio
 * no se escribe: viene de url-publica.js. Prueba: `npm run test:buscadores`.
 */
'use strict';
const { URL_PUBLICA } = require('./url-publica.js');

// Se publica porque la app la abre (segunda pantalla del motor), no para que la encuentre nadie. Las demás páginas
// de trabajo ya no se publican: scripts/build/solo-para-casa.js.
const PAGINAS_INTERNAS = ['monitor.html'];
// No pasan por build-web-bundle: las dejan build-motor.js y build-juego.js en web-deploy/.
const PAGINAS_DE_OTROS_BUILDS = ['composer.html', 'tonos.html', 'juego/index.html'];

const urlDePagina = (pagina) => URL_PUBLICA + pagina.replace(/(^|\/)index\.html$/, '$1');

/** Añade la dirección oficial: index.html?g=techno y compañía cuentan como una sola página. */
function conCanonical(html, pagina) {
  if (PAGINAS_INTERNAS.includes(pagina) || /<link[^>]+rel="canonical"/i.test(html)) return html;
  return html.replace(/<\/title>/i, (cierre) => `${cierre}\n    <link rel="canonical" href="${urlDePagina(pagina)}" />`);
}

function mapaDelSitio(paginasDeLaCarcasa) {
  const publicas = ['index.html', ...paginasDeLaCarcasa, ...PAGINAS_DE_OTROS_BUILDS]
    .filter((pagina) => pagina.endsWith('.html') && !PAGINAS_INTERNAS.includes(pagina));
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...new Set(publicas)].map((pagina) => `  <url><loc>${urlDePagina(pagina)}</loc></url>`),
    '</urlset>', ''].join('\n');
}

// Las internas NO van en Disallow: un buscador que no puede leerlas tampoco ve su «noindex».
const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${URL_PUBLICA}sitemap.xml\n`;

/** Líneas para el .htaccess. Todo dentro de <IfModule>: una directiva desconocida fuera tumba el sitio con un 500. */
function lineasDeHtaccess() {
  const dominio = new URL(URL_PUBLICA).hostname.replace(/\./g, '\\.');
  const internas = PAGINAS_INTERNAS.map((pagina) => pagina.replace(/\.html$/, '')).join('|');
  return [
    // Solo las PÁGINAS (carpetas y .html): una pestaña ya abierta en www sigue pidiendo allí sus sonidos y
    // scripts, y redirigidos a otro dominio los bloquearía CORS. sw.js tampoco: redirigido no se actualiza.
    '<IfModule mod_rewrite.c>',
    '  RewriteEngine On',
    `  RewriteCond %{HTTP_HOST} ^www\\.${dominio}$ [NC]`,
    `  RewriteRule ^((?:.+/)?(?:[^/]+\\.html)?)$ ${URL_PUBLICA}$1 [R=301,L]`,
    '</IfModule>',
    '<IfModule mod_headers.c>',
    `  <FilesMatch "^(${internas})\\.html$">`,
    '    Header set X-Robots-Tag "noindex"',
    '  </FilesMatch>',
    '</IfModule>',
    '',
  ];
}

module.exports = { PAGINAS_INTERNAS, conCanonical, mapaDelSitio, robots, lineasDeHtaccess, urlDePagina };
