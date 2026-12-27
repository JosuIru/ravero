#!/usr/bin/env node
/**
 * ¿un timbre que la cara declara no suena NUNCA?
 * ============================================================================
 * Origen (2026-11-20, el usuario: «techno, todas parecen búnker… igual son los bombos»): el bombo que cada cara declaraba
 * en KIT_POR_RECETA no lo leía quien suena (triggerKick), en 143 caras de 30 géneros. Ningún guardián lo veía: el campo
 * SÍ tenía lector (setDrumPreset), pero otro mecanismo lo pisaba después. El mismo agujero en timbres: un banco declarado
 * en `bancos` o `bassBank` que el mapa, el anti-unísono o la variación por canción apartan SIEMPRE.
 *
 * Cómo mide: una página por género; dentro, cada cara se arranca como canción nueva (rerollAutoComposerSongVariation, lo
 * mismo que pasar de canción en Ravero) DIEZ veces con el contador corriendo (y hasta 40 si algo declarado no ha salido aún), y se pregunta al mapa
 * (getGenreTrackInstrument) qué timbre lleva cada pista. Un banco declarado que no sale en NINGUNA pista en 10 canciones es
 * «declarado que no suena» (si el anti-unísono lo pasa a otra pista, sí suena: eso no es un aviso).
 * La variación por canción conserva lo declarado el 40 % (TimbresHermanos): 0/10 por azar es un 0,6 %, por eso la cara dudosa sigue
 * hasta 40 canciones antes de avisar; solo avisa de lo NUEVO (lo aceptado con razón va en la lista de idioma).
 * No mide el solista de los géneros de banda (va por otra pista; para eso, grabar la canción) ni el bombo (eso lo tapó
 * kick-character.js: MATIZ_DEL_BOMBO_DE_LA_CARA).
 *
 * SI EL NAVEGADOR SE MUERE (2026-12-24): el 12-23 el portátil se apagó por calor a mitad; 42 de 65 géneros dieron «Connection
 * closed» y el informe seguía diciendo «0 nuevos». Ahora se abre otro navegador y se repite el género; si vuelve a morirse, la
 * pasada para y el informe dice PARCIAL y qué géneros faltan: un cero sin medir no es un cero.
 *
 * Uso: node scripts/eval/declarado-que-no-suena.js [--genres=a,b] [--canciones=10] [--salida=reportes/declarado]
 * Aceptados (con razón): scripts/eval/declarado-que-no-suena.json. Sale con código 1 si hay casos nuevos.
 * Coste: ~20 min el catálogo entero (una página por género, sin tocar música).
 */
'use strict';
const path = require('path');
const fs = require('fs');

const RAIZ = path.resolve(__dirname, '..', '..');
const argumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((valor) => valor.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const CANCIONES = Math.max(2, Number(argumento('canciones', '10')) || 10);
const SALIDA = path.resolve(RAIZ, argumento('salida', 'reportes/declarado'));
const ACEPTADOS = JSON.parse(fs.readFileSync(path.join(__dirname, 'declarado-que-no-suena.json'), 'utf8')).aceptados || [];
const arnes = require(path.join(RAIZ, 'scripts/lib/arnes-cancion.js'));

// Lo que se ejecuta en la página: cada cara del género, CANCIONES veces, y el timbre de cada pista que declara.
const recoger = (canciones) => `(() => {
  const genero = window.state.autoComposerGenre;
  const caras = (typeof window.recetasDelGenero === 'function' ? window.recetasDelGenero(genero) : []) || [];
  const salida = [];
  for (const cara of caras) {
    const nombre = typeof cara === 'string' ? cara : (cara && cara.name);
    const vistas = [];
    let declarado = null;
    // ADAPTATIVA (2026-11-21): la variación por canción conserva lo declarado el 40 %, así que con 10 canciones fijas un
    // banco sano sale 0/10 un 0,6 % de las veces — con ~1.500 declaraciones, unos 9 avisos falsos por noche (la primera
    // pasada dio 27; 22 eran de una versión que no miraba todas las pistas y los otros 5, este azar). Pasadas las
    // ${canciones} canciones, la cara sigue hasta ${canciones * 4} mientras quede un declarado sin oír: 0,6^40 ≈ 1e-9.
    const declaradoOido = () => Object.values(declarado || {}).filter((banco) => typeof banco === 'string' && banco && banco !== 'none')
      .every((banco) => vistas.some((vista) => Object.values(vista).includes(banco)));
    for (let vuelta = 0; vuelta < ${canciones * 4}; vuelta += 1) {
      if (vuelta >= ${canciones} && declaradoOido()) break;
      try {
        window.__forceSongRecipe = nombre;
        window.state.autoComposerSongCounter = (Number(window.state.autoComposerSongCounter) || 0) + 1;
        window.rerollAutoComposerSongVariation(genero);
        const receta = window.state.autoComposerSongRecipe || {};
        if (receta.name !== nombre) continue;
        declarado = declarado || Object.assign({}, receta.bancos || {}, receta.bassBank ? { bass: receta.bassBank } : {});
        const sonando = {};
        // Todas las pistas, no solo las declaradas: si el anti-unísono aparta el banco de una pista porque ya suena en otra
        // (el solista, el colchón), la cara SÍ suena con él (deep house «sótano»: dark-chord en el lead y no en los acordes).
        for (const pista of new Set([...Object.keys(declarado), ...Object.keys(window.state.channels || {}), 'lead'])) {
          try { sonando[pista] = window.getGenreTrackInstrument(genero, pista); } catch (error) { sonando[pista] = 'ERROR'; }
        }
        vistas.push(sonando);
      } catch (error) { vistas.push({ __error: String(error && error.message || error).slice(0, 120) }); }
    }
    salida.push({ cara: nombre, declarado: declarado || {}, vistas });
  }
  delete window.__forceSongRecipe;
  return JSON.stringify(salida);
})()`;

const aceptado = (genero, cara, pista) => ACEPTADOS.some((fila) => fila.genero === genero
  && (!fila.cara || fila.cara === cara) && (!fila.pista || fila.pista === pista));

const navegadorMuerto = (error) => /connection closed|target closed|session closed|browser has disconnected|detached/i.test(String(error && error.message || error));

(async () => {
  let sesion = await arnes.abrir();
  const casos = [];
  const errores = [];
  const sinMedir = [];
  let generos = argumento('genres', '');
  try {
    generos = generos ? generos.split(',') : await sesion.listaGeneros();
    const medirGenero = async (genero) => {
      const grabacion = await sesion.grabar({ genero, numeroCancion: 1, compases: 2, recoger: recoger(CANCIONES) });
      return JSON.parse(grabacion.recogido || '[]');
    };
    for (const [indice, genero] of generos.entries()) {
      let caras = [];
      try {
        try { caras = await medirGenero(genero); } catch (error) {
          if (!navegadorMuerto(error)) throw error;
          await sesion.cerrar();
          sesion = await arnes.abrir();
          caras = await medirGenero(genero);
        }
      } catch (error) {
        const mensaje = String(error && error.message || error).slice(0, 160);
        errores.push(`${genero}: ${mensaje}`);
        sinMedir.push(genero);
        // Dos navegadores seguidos muertos (o el nuevo no abre): es el equipo, no el género. El resto se queda sin medir.
        if (navegadorMuerto(error) || /launch|ECONNREFUSED|servidor/i.test(mensaje)) { sinMedir.push(...generos.slice(indice + 1)); break; }
        continue;
      }
      for (const { cara, declarado, vistas } of caras) {
        const fallo = vistas.find((vista) => vista.__error);
        if (fallo) { errores.push(`${genero}:${cara}: ${fallo.__error}`); continue; }
        if (!vistas.length) continue;
        for (const [pista, banco] of Object.entries(declarado)) {
          if (typeof banco !== 'string' || !banco || banco === 'none') continue;
          const veces = vistas.filter((vista) => Object.values(vista).includes(banco)).length;
          if (veces > 0) continue;
          const sonaron = [...new Set(vistas.map((vista) => vista[pista]))];
          casos.push({ genero, cara, pista, declarado: banco, sonaron, aceptado: aceptado(genero, cara, pista) });
        }
      }
      process.stdout.write(`${genero} `);
    }
  } finally { await sesion.cerrar(); }
  const nuevos = casos.filter((caso) => !caso.aceptado);
  fs.mkdirSync(SALIDA, { recursive: true });
  fs.writeFileSync(path.join(SALIDA, 'ultimo.json'), JSON.stringify({ generadoEn: new Date().toISOString(), canciones: CANCIONES, generos: generos.length, casos, nuevos: nuevos.length, errores, sinMedir }, null, 1));
  const lineas = [`# Declarado que no suena — ${new Date().toLocaleString('es-ES')}`, '',
    `${generos.length} géneros · ${CANCIONES}–${CANCIONES * 4} canciones por cara · ${casos.length} timbres declarados que no sonaron nunca · ${nuevos.length} NUEVOS (fuera de la lista de aceptados)`, ''];
  if (sinMedir.length) lineas.push(`**PARCIAL** — ${sinMedir.length} de ${generos.length} géneros sin medir, así que las cifras de arriba no cubren el catálogo: ${sinMedir.join(', ')}`, '');
  for (const caso of nuevos) lineas.push(`- **${caso.genero}:${caso.cara}** ${caso.pista}: declara \`${caso.declarado}\`, suena ${caso.sonaron.join(' / ')}`);
  if (errores.length) lineas.push('', '## Errores', ...errores.map((error) => `- ${error}`));
  fs.writeFileSync(path.join(SALIDA, 'ultimo.md'), lineas.join('\n') + '\n');
  console.log(`\n${casos.length} declarados que no suenan · ${nuevos.length} nuevos · ${errores.length} errores${sinMedir.length ? ` · PARCIAL: ${sinMedir.length} de ${generos.length} géneros sin medir` : ''} → ${path.relative(RAIZ, path.join(SALIDA, 'ultimo.md'))}`);
  for (const caso of nuevos.slice(0, 40)) console.log(`  ${caso.genero}:${caso.cara} ${caso.pista}: ${caso.declarado} → ${caso.sonaron.join('/')}`);
  process.exit(nuevos.length || errores.length ? 1 : 0);
})();
