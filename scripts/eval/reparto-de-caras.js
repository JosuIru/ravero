#!/usr/bin/env node
/**
 * ¿QUÉ CARAS SALEN, Y CADA CUÁNTO? (2026-09-21)
 * ============================================================================
 * Cada género tiene varias CARAS (recetas de canción) y suenan muy distintas. El sorteo las
 * reparte, pero hasta ahora nadie MEDÍA el reparto: un sesgo que pretende que lo duro abunde
 * podía ser un no-op y no se notaba (en fusión ya pasó — el sorteo ponderado no hacía nada
 * porque SUBGENRE_BALANCE corría después y volvía a repartir a partes iguales).
 *
 * Recorre N canciones con el arnés (2 compases bastan: la cara se decide al empezar) y cuenta
 * qué cara salió en cada una, con su energía declarada. Sirve para el A/B de un sesgo: se corre
 * con el knob puesto y con `--knobs='{"SESGO_DURO":false}'`, y se comparan los porcentajes.
 *
 *   npm run reparto -- --generos=techno --canciones=24
 *   npm run reparto -- --generos=techno,house --canciones=24 --knobs='{"SESGO_DURO":false}'
 *
 * OJO: la cara se siembra con el número de canción, así que los dos lados del A/B tienen que
 * recorrer EL MISMO rango de canciones o se comparan dos sorteos distintos.
 */
'use strict';
const arnes = require('../lib/arnes-cancion');

const valorDe = (nombre, porDefecto) => {
  const encontrado = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENEROS = String(valorDe('generos', 'techno')).split(',').map((s) => s.trim()).filter(Boolean);
const CANCIONES = Math.max(4, Number(valorDe('canciones', 24)) || 24);
const KNOBS = JSON.parse(valorDe('knobs', '{}'));

(async () => {
  const sesion = await arnes.abrir();
  const porGenero = {};
  try {
    for (const genero of GENEROS) {
      const cuenta = {};
      for (let numeroCancion = 1; numeroCancion <= CANCIONES; numeroCancion += 1) {
        try {
          const grabacion = await sesion.grabar({ genero, numeroCancion, compases: 2, knobs: KNOBS });
          const cara = String(grabacion.cara || '?');
          cuenta[cara] = (cuenta[cara] || 0) + 1;
        } catch (error) { console.log(`${genero} #${numeroCancion} ERROR ${error.message}`); }
      }
      porGenero[genero] = cuenta;
    }
  } finally { await sesion.cerrar(); }

  for (const genero of Object.keys(porGenero)) {
    const cuenta = porGenero[genero];
    const total = Object.values(cuenta).reduce((a, b) => a + b, 0) || 1;
    console.log(`\n=== ${genero} · ${total} canciones ===`);
    for (const [cara, veces] of Object.entries(cuenta).sort((a, b) => b[1] - a[1])) {
      const porcentaje = (100 * veces / total).toFixed(0).padStart(3);
      console.log(`  ${cara.padEnd(20)} ${String(veces).padStart(3)}  ${porcentaje}%  ${'█'.repeat(Math.round(20 * veces / total))}`);
    }
  }
})();
