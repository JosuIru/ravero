/**
 * ¿SUENA ESTA PISTA EN ESTE COMPÁS? — ataques Y notas que vienen de antes (2026-09-23).
 * ================================================================================================
 * Los lectores `cuerpo` y `ausencias` contaban una pista como viva si ATACABA en el compás
 * (`fila.pistas[p].notas > 0`). Un colchón ligado —el acorde que se pone y se deja dos o cuatro
 * compases— ataca en el primero y en los demás "no tiene notas": la vara lo daba por desnudo justo
 * cuando más cuerpo tiene. Medido en acid tras ligar el pad: el lector decía 32 compases de pad
 * "sin notas" y el pad sonaba el 72 % del tiempo. Aquí también cuenta la nota que empezó hasta
 * ocho compases antes y sigue sonando (`fila.notas[pista]` = [paso, altura, duración, velocity]).
 */
'use strict';

const PASOS_POR_COMPAS = 16;
const COMPASES_HACIA_ATRAS = 8;

function vieneSonandoDeAntes(porCompas, compas, pista) {
  for (let atras = 1; atras <= COMPASES_HACIA_ATRAS && compas - atras >= 0; atras += 1) {
    const notas = porCompas[compas - atras]?.notas?.[pista];
    if (!Array.isArray(notas)) continue;
    if (notas.some(([paso, , duracion]) => Number(paso) + Number(duracion) > atras * PASOS_POR_COMPAS)) return true;
  }
  return false;
}

function suenaEnElCompas(porCompas, compas, pista) {
  const datos = porCompas[compas]?.pistas?.[pista];
  if (!datos) return false;
  return datos.notas > 0 || vieneSonandoDeAntes(porCompas, compas, pista);
}

module.exports = { suenaEnElCompas, vieneSonandoDeAntes };
