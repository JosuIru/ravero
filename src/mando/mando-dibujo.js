/**
 * MANDO MÓVIL — DIBUJAR LA MÚSICA (2026-10-31)
 * ============================================
 * La idea del UPIC de Xenakis (1977): la música se dibuja. En el móvil se pinta sobre dos compases y aquí suena en
 * bucle, cogido a la rejilla del motor. La altura es un peldaño de la escala que suena, leído al tocar: si la canción
 * cambia de tono, el dibujo sigue en el tono.
 *
 *   {tipo:"dibujo", filas:[32 × peldaño|null], nivel}   lista vacía o sin peldaños: se calla
 *
 * El móvil solo dice QUÉ hay dibujado; el cuándo se decide aquí, porque cada nota llegaría tarde lo que tarde la red.
 * Repite la lista cada 3 s y, si deja de hacerlo, su dibujo cae solo. Suena con la voz del omnichord.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const PASOS = 32;
  const PELDANOS = 14;
  const NOTA_MAS_GRAVE = 60;
  const ANTICIPO_S = 0.12;
  const MS_ENTRE_VUELTAS = 25;
  const CADUCA_SIN_NOTICIAS_MS = 8000;

  const dibujos = new Map();   // id → { filas, nivel, hora }
  let reloj = null;
  let ultimoPaso = -1;

  function puente() { return window.MandoMovil; }
  function contexto() { return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null; }

  function notaDelPeldano(peldano) {
    const escala = puente().voz && puente().voz.escala();
    const grados = escala ? escala.grados : [0, 2, 4, 5, 7, 9, 11];
    const tonica = escala ? ((escala.tonica % 12) + 12) % 12 : 0;
    const octavas = Math.floor(peldano / grados.length);
    return NOTA_MAS_GRAVE + tonica + grados[peldano % grados.length] + 12 * octavas;
  }

  function vuelta() {
    const ahora = Date.now();
    for (const [id, dibujo] of dibujos) if (ahora - dibujo.hora > CADUCA_SIN_NOTICIAS_MS) dibujos.delete(id);
    if (!dibujos.size) { pararReloj(); return; }
    const ctx = contexto();
    const estado = window.state || (typeof state !== 'undefined' ? state : null);
    const proximo = Number(estado && estado.nextNoteTime);
    const pasoDelMotor = Number(estado && estado.playbackStepCounter);
    const duracion = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!ctx || !estado || estado.playing !== true || !Number.isFinite(proximo) || !Number.isFinite(pasoDelMotor) || !(duracion > 0)) return;
    // Los pasos del motor son semicorcheas, y el dibujo también: dos compases de 4/4.
    const hasta = pasoDelMotor + Math.floor((ctx.currentTime + ANTICIPO_S - proximo) / duracion);
    if (ultimoPaso < 0 || hasta - ultimoPaso > PASOS) ultimoPaso = hasta - 1;   // recién empezado, o volvió de un parón
    for (let paso = ultimoPaso + 1; paso <= hasta; paso += 1) {
      const cuando = proximo + (paso - pasoDelMotor) * duracion;
      if (cuando < ctx.currentTime) continue;
      for (const { filas, nivel } of dibujos.values()) {
        const peldano = filas[((paso % PASOS) + PASOS) % PASOS];
        if (peldano !== null) puente().omnichord.tocar(ctx, notaDelPeldano(peldano), nivel, 0.7, cuando);
      }
    }
    ultimoPaso = Math.max(ultimoPaso, hasta);
  }

  function pararReloj() {
    if (reloj) reloj.terminate();
    reloj = null;
    ultimoPaso = -1;
  }

  function recibir(dato) {
    const id = (dato.origen && dato.origen.id) || dato.de || 'mando';
    const filas = Array.isArray(dato.filas) && dato.filas.length === PASOS
      ? dato.filas.map((peldano) => (Number.isInteger(peldano) && peldano >= 0 && peldano < PELDANOS ? peldano : null)) : [];
    if (!filas.some((peldano) => peldano !== null)) { dibujos.delete(id); return; }
    const nivel = Number(dato.nivel);
    dibujos.set(id, { filas, nivel: Number.isFinite(nivel) ? Math.max(0, Math.min(1, nivel)) : 0.7, hora: Date.now() });
    if (reloj) return;
    const fuente = `setInterval(() => postMessage(0), ${MS_ENTRE_VUELTAS});`;   // en un hilo: con la pestaña detrás no se frena
    reloj = new Worker(URL.createObjectURL(new Blob([fuente], { type: 'text/javascript' })));
    reloj.onmessage = () => {
      try { vuelta(); } catch (e) { window.RedDeFallos?.avisar(e, 'el dibujo del mando'); pararReloj(); }
    };
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.dibujo = { recibir, soltar: () => {} };
    p.dibujo = { callar: () => { dibujos.clear(); pararReloj(); }, cuantos: () => dibujos.size, notaDelPeldano };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
