/**
 * LECTOR "guitarra-por-fase" — ¿en qué fases de la canción suena la guitarra metal de los duros? (2026-11-14)
 * Usuario: «en los builds suena todo el rato el del guitarreo». Cuenta compases audibles de guitarra_metal por fase.
 *   npm run censo -- --lectores=guitarra-por-fase --genres=hardtechno,industrial,techno --canciones=5
 */
'use strict';
module.exports = {
  nombre: 'guitarra-por-fase',
  pregunta: '¿en qué fases suena la guitarra metal?',
  leer(grabacion) {
    const porFase = {};
    for (const fila of grabacion.porCompas) {
      const ficha = porFase[fila.fase] || (porFase[fila.fase] = { total: 0, conGuitarra: 0 });
      ficha.total += 1;
      const datos = (fila.pistas || {}).guitarra_metal;
      if (datos && datos.notas && !datos.muted && datos.volumen > 0.05) ficha.conGuitarra += 1;
    }
    return [{ clase: Object.values(porFase).some((ficha) => ficha.conGuitarra) ? 'CON_GUITARRA' : 'SIN_GUITARRA', pista: 'guitarra_metal',
      detalle: Object.entries(porFase).map(([fase, ficha]) => `${fase} ${ficha.conGuitarra}/${ficha.total}`).join(' · ') }];
  },
};
module.exports.autoprueba = function autoprueba() {
  const con = module.exports.leer({ porCompas: [{ fase: 'build', pistas: { guitarra_metal: { notas: 3, volumen: 1 } } }] })[0];
  const sin = module.exports.leer({ porCompas: [{ fase: 'build', pistas: { guitarra_metal: { notas: 0, volumen: 1 } } }] })[0];
  return { ok: con.clase === 'CON_GUITARRA' && sin.clase === 'SIN_GUITARRA', detalle: `con notas → ${con.clase} · sin notas → ${sin.clase}` };
};
