'use strict';
// Prueba de buscadores.js: canonical, sitemap, robots y las reglas de www del .htaccess.
const test = require('node:test');
const assert = require('node:assert');
const { conCanonical, mapaDelSitio, robots, lineasDeHtaccess, urlDePagina } = require('./buscadores.js');
const { URL_PUBLICA } = require('./url-publica.js');

test('la portada es la raíz y el resto conserva su ruta', () => {
  assert.equal(urlDePagina('index.html'), URL_PUBLICA);
  assert.equal(urlDePagina('juego/index.html'), `${URL_PUBLICA}juego/`);
  assert.equal(urlDePagina('radio.html'), `${URL_PUBLICA}radio.html`);
});

test('canonical: una por página pública, ninguna en las internas', () => {
  const pagina = '<head><title>Radio</title></head>';
  const una = conCanonical(pagina, 'radio.html');
  assert.match(una, /rel="canonical" href="https:\/\/[^"]+\/radio\.html"/);
  assert.equal(conCanonical(una, 'radio.html'), una);
  assert.equal(conCanonical(pagina, 'monitor.html'), pagina);
});

test('el mapa lleva las públicas y no las internas ni lo que no es página', () => {
  const mapa = mapaDelSitio(['radio.html', 'monitor.html', 'styles.css']);
  assert.ok(mapa.includes(`<loc>${URL_PUBLICA}</loc>`) && mapa.includes('radio.html') && mapa.includes('composer.html'));
  assert.ok(!mapa.includes('monitor.html') && !mapa.includes('styles.css'));
  assert.ok(robots().includes(`${URL_PUBLICA}sitemap.xml`));
});

test('www redirige páginas, no sonidos ni scripts', () => {
  const regla = lineasDeHtaccess().find((linea) => linea.includes('RewriteRule'));
  const patron = new RegExp(regla.trim().split(/\s+/)[1]);
  for (const pagina of ['', 'index.html', 'mando/', 'juego/index.html']) assert.ok(patron.test(pagina), pagina);
  for (const recurso of ['bundle-000.js', 'sw.js', 'assets/a.flac', 'mando/presenta.php']) assert.ok(!patron.test(recurso), recurso);
});
