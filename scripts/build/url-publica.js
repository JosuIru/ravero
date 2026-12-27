/**
 * URL PÚBLICA DEL SITIO — el único sitio donde vive el dominio (2026-09-25).
 * ============================================================================
 * Casi todo el sitio enlaza con rutas RELATIVAS y funciona en cualquier dominio. La excepción son
 * las etiquetas para compartir (og:url, og:image): WhatsApp, Telegram y las redes exigen
 * direcciones absolutas. En los fuentes se escribe la dirección de pruebas (gailu.net) y el build la
 * sustituye por la pública al generar web-deploy/ (build-web-bundle.js y build-motor.js).
 *
 * Desde el 2026-12-22 la pública es raverostudio.app. Para generar con otra:
 * RAVERO_URL_PUBLICA=https://mi-dominio.org/ npm run deploy:preparar
 */
'use strict';
const URL_DE_PRUEBAS = 'https://gailu.net/desarrollo/ngmixer/';
const URL_POR_DEFECTO = 'https://raverostudio.app/';
const URL_PUBLICA = (process.env.RAVERO_URL_PUBLICA || URL_POR_DEFECTO).replace(/\/?$/, '/');

/** Sustituye la dirección de pruebas por la pública en un texto (HTML de la carcasa). */
function conUrlPublica(texto) {
  return URL_PUBLICA === URL_DE_PRUEBAS ? texto : String(texto).split(URL_DE_PRUEBAS).join(URL_PUBLICA);
}

module.exports = { URL_DE_PRUEBAS, URL_PUBLICA, conUrlPublica };
