/**
 * DESCARGA DE BANCOS para el paquete `ravero-motor` (2026-09-18).
 *
 * Los samples (≈1 GB) no viajan con la librería. `bancos-lista.json` (generado por
 * build-paquete.js desde el árbol publicado) dice qué archivos existen en la web; aquí se bajan a
 * una carpeta `assets/` que después se pasa al motor con RAVERO_ASSETS (o `cargarMotor({ assets })`).
 * La web sirve FLAC (sin pérdida); el entorno de Node prueba `.flac` cuando el manifest pide `.wav`.
 *
 *   ravero-motor bancos --destino=./assets [--url=https://…/assets/] [--solo=drumkit-club,piano-iowa] [--paralelo=8]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const URL_POR_DEFECTO = 'https://raverostudio.app/assets/';

async function descargarBancos({ destino, urlBase = URL_POR_DEFECTO, solo = [], paralelo = 8, lista, avisar = () => {} }) {
  const rutaLista = lista || path.join(__dirname, '..', '..', '..', 'bancos-lista.json');
  const archivos = JSON.parse(fs.readFileSync(rutaLista, 'utf8')).archivos;
  const filtro = solo.filter(Boolean);
  const elegidos = archivos.filter((ruta) => !filtro.length || filtro.some((parte) => ruta.includes(parte)));
  const base = urlBase.endsWith('/') ? urlBase : `${urlBase}/`;
  let hechos = 0; let saltados = 0; const fallos = [];
  const cola = elegidos.slice();
  const trabajador = async () => {
    while (cola.length) {
      const relativa = cola.shift();
      const local = path.join(destino, relativa);
      if (fs.existsSync(local) && fs.statSync(local).size > 0) { saltados += 1; continue; }
      try {
        const respuesta = await fetch(base + relativa.split('/').map(encodeURIComponent).join('/'));
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        fs.mkdirSync(path.dirname(local), { recursive: true });
        fs.writeFileSync(local, Buffer.from(await respuesta.arrayBuffer()));
        hechos += 1;
        if (hechos % 100 === 0) avisar(`${hechos}/${elegidos.length}…`);
      } catch (error) { fallos.push(`${relativa}: ${error.message}`); }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, paralelo) }, trabajador));
  return { total: elegidos.length, hechos, saltados, fallos };
}

module.exports = { descargarBancos, URL_POR_DEFECTO };
