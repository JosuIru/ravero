/**
 * VOCES EN COLA — cuántas voces de instrumento están programadas y aún no suenan (2026-11-03).
 * ================================================================================================
 * activeInstrumentVoiceCount sube al PROGRAMAR la nota y baja al acabar: con el colchón del empalme de género
 * (0,9 s durante 4 compases) o cualquier cola larga, las notas aún por sonar cuentan como si ya gastaran. El
 * pool se creía lleno y bloqueaba notas, y el gobernador de carga (vozConCarga) quitaba el abanico y las capas
 * justo al cambiar de género. Es el mismo defecto que robaba bombos en el worklet de batería (11-03).
 * Aquí se apunta la hora de inicio de cada voz admitida; `pendientes(ctx)` dice cuántas no han empezado.
 */
(function () {
  'use strict';
  const horasDeInicio = [];
  const TOPE = 256;
  function anotar(hora) {
    if (!Number.isFinite(Number(hora))) return;
    horasDeInicio.push(Number(hora));
    if (horasDeInicio.length > TOPE) horasDeInicio.splice(0, horasDeInicio.length - TOPE);
  }
  function pendientes(ctx) {
    const contexto = ctx || window.audioCtx;
    if (!contexto) return 0;
    const ahora = Number(contexto.currentTime) || 0;
    let cuantas = 0;
    for (let indice = horasDeInicio.length - 1; indice >= 0; indice -= 1) {
      if (horasDeInicio[indice] > ahora) cuantas += 1;
      else horasDeInicio.splice(indice, 1);   // ya suena (o ya acabó): no vuelve a hacer falta
    }
    return cuantas;
  }
  window.VocesEnCola = { anotar, pendientes };
})();
