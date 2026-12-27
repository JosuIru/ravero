/**
 * EL ARPA DESPLIEGA EL ACORDE (2026-11-04, el usuario en celta: «la toca como si fuera un piano más que un
 * arpa»). `quienSono` lo enseñaba: la pista de colchón daba el acorde en BLOQUE (Do5 + Fa#4 + Do4 en el mismo
 * instante, y otro bloque a los 4 s). Una arpista casi nunca pulsa las cuerdas a la vez: el acorde se
 * despliega de grave a agudo, cada cuerda un pelo después de la anterior, y al subir rápido las de abajo
 * siguen sonando. Aquí solo se decide CUÁNDO suena cada nota de un acorde del arpa; qué notas toca no cambia.
 *
 * El despliegue va de 28 a 55 ms por cuerda según el paso (determinista: misma canción, mismo despliegue),
 * con el tope de que el acorde entero quepa en media corchea; una vez de cada seis, si el acorde es de tres
 * o más notas, se arpegia más abierto (hasta 110 ms por cuerda), que es el otro gesto típico del arpa.
 * Knobs: ARPA_DESPLEGADA=false lo apaga; ARPA_DESPLIEGUE_MS fija el espaciado.
 */
(function () {
  'use strict';

  function esArpa(banco) {
    const nombre = String(banco || '').toLowerCase();
    return nombre === 'harp' || nombre === 'folk-harp';   // no jaw-harp ni harpsichord
  }

  /** Mezcla entera simple: el mismo paso de la misma canción da siempre el mismo gesto. */
  function hashDelPaso(paso, compas) {
    let valor = ((Number(paso) || 0) * 73856093) ^ ((Number(compas) || 0) * 19349663);
    valor = Math.imul(valor ^ (valor >>> 13), 0x5bd1e995);
    return ((valor ^ (valor >>> 15)) >>> 0) / 4294967296;
  }

  /**
   * Segundos que se retrasa esta nota dentro de su acorde (0 si no es arpa, si va sola o si es la más grave).
   * @param {{ banco: string, altura: number, alturasDelPaso: number[], paso: number, compas: number, duracionDelPaso: number }} entrada
   */
  function retrasoEnElAcorde({ banco, altura, alturasDelPaso, paso, compas, duracionDelPaso }) {
    if (window.ARPA_DESPLEGADA === false || !esArpa(banco)) return 0;
    const alturas = (alturasDelPaso || []).filter((valor, indice, lista) => lista.indexOf(valor) === indice).sort((a, b) => a - b);
    if (alturas.length < 2) return 0;
    const posicion = alturas.indexOf(Math.round(Number(altura)));
    if (posicion <= 0) return 0;
    const azar = hashDelPaso(paso, compas);
    const arpegiado = alturas.length >= 3 && azar < 1 / 6;
    const espaciadoFijo = Number(window.ARPA_DESPLIEGUE_MS);
    let espaciadoMs = Number.isFinite(espaciadoFijo) && espaciadoFijo > 0
      ? espaciadoFijo
      : (arpegiado ? 85 + azar * 150 : 28 + azar * 27);
    // El acorde entero no debe comerse el pulso siguiente: cabe en media corchea (o en el arpegio, en una corchea).
    const paso16 = Number(duracionDelPaso) > 0 ? Number(duracionDelPaso) : 0.12;
    const techoTotal = (arpegiado ? 2 : 1) * paso16;
    espaciadoMs = Math.min(espaciadoMs, (techoTotal * 1000) / (alturas.length - 1));
    return (posicion * espaciadoMs) / 1000;
  }

  window.ArpaDesplegada = Object.freeze({ esArpa, retrasoEnElAcorde });
})();
