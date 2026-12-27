/**
 * LECTOR "ausencias" — en los compases que suenan desnudos, ¿QUIÉN falta y por qué? (2026-09-18)
 *
 * Complementa a `cuerpo`, que dice CUÁNTO cuerpo hay y dónde falla pero no quién lo deja
 * caer. La pregunta que contesta esta es la siguiente de la cadena: en el verso de country
 * la tabla declara cinco voces melódicas y suenan 2,7 — ¿las otras no se escriben, las calla
 * un fader o les niega el turno el gobernador? Las tres piden arreglos distintos y en sitios
 * distintos, así que distinguirlas es el trabajo.
 *
 * Mira SOLO los compases desnudos (≤2 melódicas vivas, el mismo umbral que `cuerpo`) y, para
 * cada pista que el motor conoce en la canción, reparte su ausencia en tres cubos:
 *   · SIN-NOTAS  — no hay nada escrito ese compás: el escritor o la siembra.
 *   · FADER      — hay notas y el fader está a ~0: alguna de las autoridades de volumen.
 *   · SIN-TURNO  — hay notas y fader, y el gobernador de densidad le niega el permiso.
 *
 * Una pista que en TODA la canción no escribe NI UNA NOTA no sale aquí, y el filtro es
 * necesario, no cosmético: el estado tiene canales para pistas que la sección ni siquiera
 * declara —el verso de country no nombra guitar_lead, guitar_rhythm ni pad— y contarlas como
 * "sin notas" acusaba de un agujero a quien simplemente no estaba invitado a tocar. Lo que
 * importa es la voz que SÍ toca en otras partes de la canción y falta justo aquí; de las que
 * no tocan nunca ya se ocupan los lectores de pista muda / compone-y-no-suena.
 */
'use strict';

const { suenaEnElCompas } = require('../../lib/nota-sonando');
const VOCES_DESNUDO = 2;

module.exports = {
  nombre: 'ausencias',
  pregunta: 'en los compases desnudos, ¿quién falta y por qué?',
  leer(grabacion) {
    const cubos = {};
    let compasesDesnudos = 0;
    // Quién participa de verdad en esta canción: con una sola nota en cualquier compás basta.
    const participan = new Set();
    for (const fila of grabacion.porCompas) {
      for (const [pista, datos] of Object.entries(fila.pistas || {})) {
        if (datos.notas > 0) participan.add(pista);
      }
    }

    // Suena = ataca en el compás O trae una nota que viene sonando de antes (el colchón ligado).
    grabacion.porCompas.forEach((fila, compas) => {
      const pistas = Object.entries(fila.pistas || {});
      const tiene = (pista) => suenaEnElCompas(grabacion.porCompas, compas, pista);
      const vivas = pistas.filter(([pista, d]) => tiene(pista) && d.volumen > 0.01 && !d.muted && d.permiso !== false);
      if (vivas.length > VOCES_DESNUDO) return;
      compasesDesnudos += 1;
      for (const [pista, datos] of pistas) {
        if (!participan.has(pista)) continue;
        if (tiene(pista) && datos.volumen > 0.01 && !datos.muted && datos.permiso !== false) continue;
        const ficha = cubos[pista] || (cubos[pista] = { sinNotas: 0, fader: 0, sinTurno: 0 });
        if (!tiene(pista)) ficha.sinNotas += 1;
        else if (!(datos.volumen > 0.01) || datos.muted) ficha.fader += 1;
        else ficha.sinTurno += 1;
      }
    });

    if (!compasesDesnudos) return [];
    // Solo las que pesan: una ausencia en un par de compases no explica nada.
    const ordenadas = Object.entries(cubos)
      .map(([pista, f]) => ({ pista, total: f.sinNotas + f.fader + f.sinTurno, ...f }))
      .filter((f) => f.total >= Math.max(3, compasesDesnudos * 0.5))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
    if (!ordenadas.length) return [];

    return [{
      clase: 'AUSENCIAS',
      pista: '(canción)',
      detalle: `${compasesDesnudos} compases desnudos · `
        + ordenadas.map((f) => {
          const motivos = [];
          if (f.sinNotas) motivos.push(`${f.sinNotas} sin notas`);
          if (f.fader) motivos.push(`${f.fader} fader`);
          if (f.sinTurno) motivos.push(`${f.sinTurno} sin turno`);
          return `${f.pista}(${motivos.join('/')})`;
        }).join(' · '),
    }];
  },
};

// Control de la propia vara: siembra el defecto y un caso limpio; tiene que separarlos.
const { grabacionSintetica } = require('./resumen-por-pista');
module.exports.autoprueba = function autoprueba() {
  const conHueco = module.exports.leer(grabacionSintetica({ pistasDelCompas: (compas) => ({ bass: {}, keys: { volumen: compas % 2 ? 0 : 0.8 } }) }));
  const llena = module.exports.leer(grabacionSintetica({ pistasDelCompas: () => ({ bass: {}, pad: {}, lead: {}, keys: {} }) }));
  const detalle = (conHueco[0] || {}).detalle || '';
  const ok = /keys\(\d+ fader\)/.test(detalle) && !llena.length;
  return { ok, detalle: `keys a fader 0 → ${detalle || 'nada'} · llena → ${llena.length ? 'acusa' : 'limpia'}` };
};
