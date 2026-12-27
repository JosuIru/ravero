/**
 * MANDO MÓVIL — MANTÉN PARA SUBIR, SUELTA PARA EL DROP (2026-09-29)
 * ===================================================================
 * El gesto más de DJ que hay. Con el dedo en el botón del móvil la pista se tensa; al soltarlo,
 * en el siguiente «1», todo cae de golpe.
 *
 *   MANTENIDO (crece durante COMPASES_HASTA_EL_TOPE):
 *     · el bajo se va (el grave es lo primero que quita un DJ para que el drop pegue);
 *     · el filtro se cierra poco a poco y la resonancia sube;
 *     · la reverb y el eco crecen (la pista se moja);
 *     · un SOPLIDO de ruido que sube con la tensión (la ruleta Ruido, mando-gestos.js; 13-10);
 *     · un REDOBLE de caja que se acelera en la rejilla del motor: negras, corcheas,
 *       semicorcheas y, si el tempo lo permite, fusas; cada vez más fuerte.
 *   AL SOLTAR: en el siguiente 1 del compás (si se soltó justo después de uno, en ESE: el dedo
 *   que suelta en el 1 llega tarde por la red), los aportes vuelven a cero de golpe —bajo,
 *   filtro abierto, seco— y cae el IMPACTO del drop. Lo que hace el drop es el contraste.
 *   CANCELAR (el dedo sale del botón): la tensión se deshace suave, sin impacto.
 *
 * El drop del PLAN de la canción solo puede caer en una frontera de frase (los clips se escriben
 * por adelantado): este gesto no lo mueve. Es la capa de DJ encima de la música, que es lo que
 * permite que caiga cuando el dedo decide.
 *
 * Todo lo que toca son APORTES que mando-desvio.js suma a las ruletas del usuario
 * (`MandoMovil.aportes.subida`), la caja del motor (triggerSnare) y su impacto
 * (triggerDropImpact). Nada se recablea. A los COMPASES_MAXIMOS se suelta solo.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; encendido, sin gesto no hay bucle ni aporte.
 */
(function () {
  'use strict';

  const COMPASES_HASTA_EL_TOPE = 4;   // en cuatro compases la tensión llega a su máximo
  const COMPASES_MAXIMOS = 16;        // mantenido más, se suelta solo
  const ANTICIPACION_S = 0.12;        // cuánto por delante se agenda la caja
  const INTERVALO_MINIMO_S = 0.06;    // la caja del motor ignora golpes a <48 ms: nunca más rápido
  const TOLERANCIA_TRAS_EL_UNO = 0.125; // fracción de compás: soltar hasta aquí tras un 1 cae en ESE 1
  const ENERGIA_DEL_IMPACTO = 1;
  // Cuánto aporta la subida a tope en cada canal de mando-desvio.js (−1..1).
  // 30-09 (prueba de campo, «no aprecio el efecto»): el filtro llegaba solo a −0,55 (2,2 octavas) y en
  // el primer compás apenas se movía media octava. Ahora baja más y crece deprisa al principio.
  // El ruido (13-10) sube LINEAL, no en raíz: el soplido tiene que seguir creciendo hasta el drop,
  // que es donde se corta de golpe con todo lo demás.
  const TENSION_A_TOPE = { bajo: -0.95, filtro: -0.85, resonancia: 0.6, envios: 0.55, ruido: 0.9 };
  const COMPASES_PARA_QUITAR_EL_BAJO = 0.25; // el bajo se va casi al tocar: es lo primero que se nota

  let subida = null; // { desde, proximoGolpe, dueño } mientras el dedo está
  let caida = null;  // { t } desde que se suelta hasta que cae
  let bucle = 0;

  function mando() {
    return window.MandoMovil;
  }

  function ahoraEnAudio() {
    return (typeof audioCtx !== 'undefined' && audioCtx) ? Number(audioCtx.currentTime) || 0 : 0;
  }

  function duracionDelPaso() {
    const paso = (typeof window.stepDuration === 'function') ? Number(window.stepDuration()) : 0;
    if (Number.isFinite(paso) && paso > 0) return paso;
    const bpm = (typeof state !== 'undefined' && state && Number(state.bpm)) || 120;
    return 60 / (bpm > 0 ? bpm : 120) / 4;
  }

  /** El primer punto de la rejilla (cada `pasos` 16avos) en o después de `desde`, o null. */
  function puntoDeRejilla(desde, pasos) {
    const st = (typeof state !== 'undefined') ? state : null;
    if (!st || st.playing === false || !Number.isFinite(Number(st.nextNoteTime))) return null;
    const paso = duracionDelPaso();
    const ancla = Number(st.nextNoteTime);
    const pasoDelAncla = Math.round(Number(st.step) || 0);
    const indice = Math.ceil(pasoDelAncla + (desde - ancla) / paso - 1e-9);
    const indiceRedondo = Math.ceil(indice / pasos) * pasos;
    return ancla + (indiceRedondo - pasoDelAncla) * paso;
  }

  /** Cuánta tensión lleva la subida (0..1). */
  function progreso() {
    if (!subida) return 0;
    const segundos = ahoraEnAudio() - subida.desde;
    return Math.max(0, Math.min(1, segundos / (COMPASES_HASTA_EL_TOPE * 16 * duracionDelPaso())));
  }

  function ponerAportes(tension) {
    const puente = mando();
    if (!puente) return;
    puente.aportes = puente.aportes || {};
    if (tension <= 0) {
      delete puente.aportes.subida;
      return;
    }
    // El bajo se va en el primer cuarto de compás. Lo demás sigue una curva de raíz: la mitad del
    // recorrido en el primer compás (antes, un cuarto), y el resto hasta el tope.
    const curva = Math.sqrt(tension);
    puente.aportes.subida = {
      bajo: TENSION_A_TOPE.bajo * Math.min(1, tension * COMPASES_HASTA_EL_TOPE / COMPASES_PARA_QUITAR_EL_BAJO),
      filtro: TENSION_A_TOPE.filtro * curva,
      resonancia: TENSION_A_TOPE.resonancia * curva,
      envios: TENSION_A_TOPE.envios * curva,
      ruido: TENSION_A_TOPE.ruido * tension,
    };
  }

  /** Cada cuántos 16avos va el redoble con esta tensión. */
  function pasosDelRedoble(tension) {
    const paso = duracionDelPaso();
    if (tension < 0.25) return 4;
    if (tension < 0.5) return 2;
    if (tension < 0.8 || paso / 2 < INTERVALO_MINIMO_S) return 1;
    return 0.5;
  }

  function canalDeLaCaja() {
    const canales = window.channels || {};
    return (canales.snare && canales.snare.gain) || window.drumsBus || null;
  }

  /** Agenda los golpes del redoble que caen dentro de la anticipación (y antes de la caída). */
  function redoblar() {
    if (!subida || typeof window.triggerSnare !== 'function') return;
    const ctx = audioCtx;
    const limite = ahoraEnAudio() + ANTICIPACION_S;
    const canal = canalDeLaCaja();
    if (!canal) return;
    while (subida.proximoGolpe !== null && subida.proximoGolpe <= limite) {
      if (caida && subida.proximoGolpe >= caida.t) return;
      const tension = progreso();
      try {
        window.triggerSnare(ctx, canal, subida.proximoGolpe, 0.35 + 0.6 * tension);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'redoble de la subida del mando');
      }
      subida.proximoGolpe += pasosDelRedoble(tension) * duracionDelPaso();
    }
  }

  function animar() {
    bucle = 0;
    const puente = mando();
    if (!puente) return;
    if (caida && ahoraEnAudio() >= caida.t - 0.005) {
      // ¡Drop! Los aportes vuelven a cero de golpe: el contraste es el drop.
      caida = null;
      subida = null;
      ponerAportes(0);
      return;
    }
    if (subida && !caida) {
      ponerAportes(progreso());
      if (ahoraEnAudio() - subida.desde > COMPASES_MAXIMOS * 16 * duracionDelPaso()) soltarElDrop(null);
    }
    redoblar();
    if (subida || caida) bucle = puente.alSiguientePaso(animar);
  }

  function arrancarBucle() {
    const puente = mando();
    if (!bucle && puente && typeof puente.alSiguientePaso === 'function') bucle = puente.alSiguientePaso(animar);
  }

  function contestar(aceptada, motivo) {
    const puente = mando();
    if (puente && typeof puente.enviar === 'function') {
      puente.enviar({ v: 1, tipo: 'acuse', accion: 'subida', aceptada: aceptada, motivo: aceptada ? null : motivo });
    }
  }

  // SOLO SUELTA QUIEN SUBE (2026-11-03). `empieza` pide permiso (mando-permisos.js) pero `suelta` y `cancela` no —el
  // dedo que empezó tiene que poder soltar aunque le quiten el permiso a medias—, y la subida es una sola para toda la
  // sala: cualquier móvil, también uno sin permiso, tiraba el drop o deshacía la tensión de otro. Ahora se apunta quién
  // empezó y solo él suelta; si ya no está en la sala (o el relé es de antes y no dice quién hay), suelta cualquiera,
  // para que la tensión no se quede colgada sin dueño.
  function puedeSoltar(dato) {
    if (!subida || !subida.dueño) return true;
    const quien = dato.origen && dato.origen.id;
    if (quien === subida.dueño) return true;
    const estado = mando().permisos && typeof mando().permisos.estado === 'function' ? mando().permisos.estado() : null;
    const enLaSala = estado && Array.isArray(estado.moviles) ? estado.moviles : [];
    return !enLaSala.some((movil) => movil.id === subida.dueño);
  }

  function empezar(dueño) {
    if (subida && !caida) return;
    const ctx = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
    const st = (typeof state !== 'undefined') ? state : null;
    if (!ctx || !st || st.playing === false) {
      contestar(false, 'sin-boton'); // sin música no hay nada que subir
      return;
    }
    caida = null;
    const ahora = ahoraEnAudio();
    subida = { desde: ahora, proximoGolpe: puntoDeRejilla(ahora + 0.02, 4), dueño: dueño || null };
    if (window.MandoDesvio && typeof window.MandoDesvio.asegurarDesvioEnvios === 'function') {
      window.MandoDesvio.asegurarDesvioEnvios(ctx); // los aportes necesitan los nodos del desvío montados
    }
    contestar(true, null);
    contarALaImagen('subida-empieza');
    arrancarBucle();
  }

  /** Las pantallas de Imagen se tensan y caen con el dedo (08-10, mando-imagen.js). */
  function contarALaImagen(nombre, horaAudio) {
    const puente = mando();
    const imagen = puente && puente.extensiones && puente.extensiones.imagen;
    if (imagen && typeof imagen.gesto === 'function') imagen.gesto(nombre, horaAudio);
  }

  /**
   * El dedo suelta: el drop cae en el siguiente 1 del compás, o en el que acaba de pasar si el
   * dedo soltó justo después (la red lo trae tarde). `retrasoMs`: la ida medida por el móvil.
   */
  function soltarElDrop(retrasoMs) {
    if (!subida || caida) return;
    const ahora = ahoraEnAudio();
    const retraso = Number.isFinite(retrasoMs) ? Math.max(0, Math.min(0.25, retrasoMs / 1000)) : 0;
    const soltadoEn = ahora - retraso;
    const compas = 16 * duracionDelPaso();
    const siguienteUno = puntoDeRejilla(ahora + 0.01, 16);
    let t = siguienteUno;
    const unoAnterior = t === null ? null : t - compas;
    if (unoAnterior !== null && soltadoEn >= unoAnterior && soltadoEn - unoAnterior <= compas * TOLERANCIA_TRAS_EL_UNO) {
      t = ahora + 0.01; // soltó en (o nada más pasar) el 1 que acaba de sonar: cae ya
    }
    if (t === null) t = ahora + 0.01;
    caida = { t: t };
    contarALaImagen('subida-suelta', t);
    if (typeof window.triggerDropImpact === 'function') {
      try {
        window.triggerDropImpact(t, ENERGIA_DEL_IMPACTO);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'impacto del drop del mando');
      }
    }
    arrancarBucle();
  }

  /** Cancelar: la tensión se deshace (mando-desvio rampea hacia cero), sin impacto. */
  function cancelar() {
    if (subida) contarALaImagen('subida-cancela');
    subida = null;
    caida = null;
    ponerAportes(0);
  }

  function recibir(dato) {
    if (dato.accion === 'empieza') { if (!mando().soloEnDirecto('subida')) empezar(dato.origen && dato.origen.id); } // en radio programaría sobre un trozo ya renderizado
    else if (!puedeSoltar(dato)) return;
    else if (dato.accion === 'suelta') soltarElDrop(Number(dato.retraso));
    else if (dato.accion === 'cancela') cancelar();
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    const puente = mando();
    if (!puente || !puente.extensiones) return;
    puente.extensiones.subida = { recibir: recibir, soltar: cancelar };
    puente.subida = { estado: () => ({ subiendo: Boolean(subida), tension: progreso(), caida: caida ? caida.t : null }) }; // sondas
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
