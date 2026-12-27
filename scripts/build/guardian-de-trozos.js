'use strict';
/**
 * GUARDIÁN DE TROZOS — que Ravero no arranque a medias en la web publicada. (2026-12-23)
 * ================================================================================================
 * El usuario: «cuando se escucha por primera vez a veces suena mal». Las cajas negras de diciembre lo cuentan cinco días
 * distintos: `bundle-008.js` que no carga, `bundle-004.js` con «Unexpected end of input»… Quien entra mientras se sube una
 * versión por FTP recibe trozos ausentes, cortados o de la versión anterior, y la app arranca sin esas funciones y sin
 * avisar. Y se queda así: el .htaccess sirve los .js con caché de UN AÑO, así que el trozo roto se guarda y recargar lo
 * vuelve a usar (el 12-08, el mismo error durante 45 minutos).
 *
 * Cada trozo termina apuntando su firma; al acabar de cargar, la página comprueba que están todas. Si falta alguna vuelve
 * a pedir ese trozo saltándose la caché (`cache: 'reload'` además la reescribe) y recarga.
 * La firma es del CONTENIDO, no del sello de la versión: un trozo que no ha cambiado y que el FTP se salta sigue valiendo.
 * Prueba con Chrome de verdad: node --test scripts/build/guardian-de-trozos.test.js
 */
const { createHash } = require('crypto');

const firmaDe = (codigo) => createHash('sha256').update(codigo).digest('hex').slice(0, 12);
const marcaDe = (nombre, firma) => `(window.__trozosDeRavero=window.__trozosDeRavero||{})["${nombre}"]="${firma}";`;

/** Devuelve el trozo con su firma como ÚLTIMA instrucción: si llega cortado, no se ejecuta. */
function firmarTrozo(nombre, codigo) {
  const firma = firmaDe(codigo);
  return { firma, codigo: `${codigo}\n;${marcaDe(nombre, firma)}\n` };
}

// ── Lo de abajo corre en el NAVEGADOR (se incrusta con toString): sin dependencias y sin tocar nada de la app. ──
function vigilarLosTrozos(esperados, sello, esperasMs) {
  const CLAVE = 'raveroReparaciones';
  const RECARGAS_MAXIMAS = 3;
  const esperar = (milisegundos) => new Promise((seguir) => setTimeout(seguir, milisegundos));
  const nombresQueFaltan = () => Object.keys(esperados).filter((nombre) => (window.__trozosDeRavero || {})[nombre] !== esperados[nombre]);
  function avisar(texto, conBotones) {
    let aviso = document.getElementById('avisoDeCarga');
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.id = 'avisoDeCarga';
      aviso.setAttribute('role', 'status');
      aviso.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;gap:20px;align-items:center;justify-content:center;padding:24px;text-align:center;background:#07131a;color:#eaf6f8;font:500 18px/1.5 system-ui,sans-serif';
      document.body.appendChild(aviso);
    }
    aviso.textContent = texto;
    if (!conBotones) return;
    const boton = (rotulo, alPulsar) => {
      const elemento = document.createElement('button');
      elemento.textContent = rotulo;
      elemento.style.cssText = 'padding:12px 24px;border:1px solid #eaf6f8;border-radius:8px;background:transparent;color:inherit;font:inherit;cursor:pointer';
      elemento.addEventListener('click', alPulsar);
      aviso.appendChild(elemento);
    };
    boton('Volver a intentarlo', () => { try { sessionStorage.removeItem(CLAVE); } catch (_sinAlmacen) { /* da igual */ } location.reload(); });
    boton('Entrar de todos modos', () => aviso.remove());
  }
  function recargarSiQuedan() {
    try {
      const recargas = Number(sessionStorage.getItem(CLAVE)) || 0;
      if (recargas >= RECARGAS_MAXIMAS) return false;
      sessionStorage.setItem(CLAVE, String(recargas + 1));
    } catch (_sinAlmacen) { return false; }   // sin memoria entre recargas no se recarga sola: sería un bucle
    location.reload();
    return true;
  }
  const pedir = async (url) => {
    try {
      const respuesta = await fetch(url, { cache: 'reload' });
      return respuesta.status === 200 ? await respuesta.text() : '';
    } catch (_sinRed) { return ''; }
  };
  /** ¿El servidor ya tiene entero ese trozo? La firma va al final: si está, no llegó cortado. */
  const llegaEntero = async (nombre) => (await pedir(`${nombre}?v=${sello}`)).trimEnd().endsWith(`["${nombre}"]="${esperados[nombre]}";`);

  async function reparar() {
    let faltan = nombresQueFaltan();
    if (!faltan.length) {
      try { sessionStorage.removeItem(CLAVE); } catch (_sinAlmacen) { /* nada que limpiar */ }
      return;
    }
    console.warn('[Ravero] código sin llegar entero:', faltan.join(', '));
    let yaReparado = false;
    try { yaReparado = Number(sessionStorage.getItem(CLAVE)) > 0; } catch (_sinAlmacen) { /* primera vez */ }
    avisar('Terminando de cargar Ravero…');
    for (const espera of esperasMs) {
      await esperar(espera);
      // ¿Hay ya una página más nueva? Entonces lo que falta es de una versión que ya no existe: a por la nueva.
      const pagina = await pedir(location.pathname);
      if (pagina.includes('__SELLO_DE_TROZOS=') && !pagina.includes(`__SELLO_DE_TROZOS="${sello}"`) && recargarSiQuedan()) return;
      const siguenFaltando = [];
      for (const nombre of faltan) if (!(await llegaEntero(nombre))) siguenFaltando.push(nombre);
      faltan = siguenFaltando;
      if (faltan.length) continue;
      // Todo está entero en el servidor. Si ya se recargó por esto, el trozo llega bien pero falla al ejecutarse: es un
      // error de la app, no de la carga, y tapar la pantalla no lo arregla.
      if (yaReparado) { document.getElementById('avisoDeCarga')?.remove(); return; }
      if (recargarSiQuedan()) return;
      break;
    }
    avisar('Ravero no ha terminado de cargar. Puede que se esté publicando una versión nueva: prueba en un minuto.', true);
  }
  document.addEventListener('DOMContentLoaded', reparar, { once: true });
}

const ESPERAS_MS = [0, 1500, 3000, 5000, 8000, 12000, 15000];
/** El <script> que va ANTES de los trozos (su aviso de DOMContentLoaded se apunta el primero). */
function scriptDelGuardian(firmasPorNombre, sello, esperasMs = ESPERAS_MS) {
  return `<script>window.__SELLO_DE_TROZOS="${sello}";(${vigilarLosTrozos})(${JSON.stringify(firmasPorNombre)},"${sello}",${JSON.stringify(esperasMs)});</script>`;
}

module.exports = { firmarTrozo, scriptDelGuardian };
