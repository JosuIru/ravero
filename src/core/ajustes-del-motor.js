/**
 * AJUSTES DEL MOTOR — el AutoDJ escribe el ESTADO, la UI solo lo refleja (B0, 2026-09-17).
 *
 * Hasta hoy el AutoDJ movía nivel de buses, sidechain, swing, humanize, compresión, fuzz, drive,
 * EQ y retornos EMPUJANDO EL SLIDER (`nudgeRangeValueWithInput`) y era el listener de la UI
 * (src/ui/master-controls.js) quien copiaba el slider al estado. En el perfil del motor (bundle,
 * Node) la UI no existe: los dos ayudantes eran stubs y NADA de eso se movía. Medido con la traza
 * de voces: en la app el bus de batería bajaba a 0,70 en la intro y en Node se quedaba en 1,00 →
 * la batería del WAV de Node +10 dB de graves. Misma clase que chordMode y el género previo.
 *
 * Aquí viven los dos ayudantes (salen de src/ui/ui-control-helpers.js) y una tabla id → efecto
 * en el estado. `aplicar(id, valor)` hace el efecto y avisa a quien se haya suscrito con
 * `alAplicar(fn)`: la UI (ui-control-helpers) refleja el slider y encola su evento `input`, con
 * lo que su listener vuelve a escribir el mismo valor (idempotente) y capta la automatización como
 * siempre. Este archivo NO toca el DOM: el motor decide, la interfaz mira (check:motorpuro).
 * Los ids que no están en la tabla (instrument*, autoComposerMelody…) solo llegan a la UI.
 */
(function () {
  'use strict';

  const acotar = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));
  const estado = () => window.state || {};
  const llamar = (nombre, ...args) => { const fn = window[nombre]; if (typeof fn === 'function') fn(...args); };

  // id del slider → { leer(): valor actual en el estado, aplicar(valor): efecto }
  const TABLA = {
    busDrumsVol: { leer: () => estado().busLevels && estado().busLevels.drums, aplicar: (v) => llamar('setBusLevel', 'drums', v) },
    busMusicVol: { leer: () => estado().busLevels && estado().busLevels.music, aplicar: (v) => llamar('setBusLevel', 'music', v) },
    sidechain: { leer: () => estado().sidechain, aplicar: (v) => { estado().sidechain = v; estado().sidechainAmount = v; } },
    swing: { leer: () => estado().swing, aplicar: (v) => { estado().swing = v; } },
    humanize: { leer: () => estado().humanize, aplicar: (v) => { estado().humanize = v; } },
    masterComp: { leer: () => estado().masterComp, aplicar: (v) => { estado().masterComp = v; llamar('setMasterCompression', v); } },
    masterFuzz: { leer: () => estado().masterFuzz, aplicar: (v) => { estado().masterFuzz = v; llamar('setMasterFuzz', v); } },
    drive: { leer: () => estado().drive, aplicar: (v) => llamar('setDrive', v) },
    masterEqLow: { leer: () => estado().masterEqLow, aplicar: (v) => llamar('setMasterEqBands', v, estado().masterEqMid, estado().masterEqHigh) },
    masterEqMid: { leer: () => estado().masterEqMid, aplicar: (v) => llamar('setMasterEqBands', estado().masterEqLow, v, estado().masterEqHigh) },
    masterEqHigh: { leer: () => estado().masterEqHigh, aplicar: (v) => llamar('setMasterEqBands', estado().masterEqLow, estado().masterEqMid, v) },
    returnDelayLevel: { leer: () => estado().returnDelayLevel, aplicar: (v) => llamar('setReturnLevels', v, estado().returnReverbLevel) },
    returnReverbLevel: { leer: () => estado().returnReverbLevel, aplicar: (v) => llamar('setReturnLevels', estado().returnDelayLevel, v) },
  };

  const suscriptores = [];
  /** La UI se suscribe para reflejar el slider; recibe (id, valor). */
  function alAplicar(fn) { if (typeof fn === 'function') suscriptores.push(fn); }

  function valorActual(id) {
    const entrada = TABLA[id];
    const delEstado = entrada ? Number(entrada.leer()) : NaN;
    if (Number.isFinite(delEstado)) return delEstado;
    // Sin entrada en la tabla: el valor lo conoce la UI (si la hay).
    for (const fn of suscriptores) { const v = fn.leer ? Number(fn.leer(id)) : NaN; if (Number.isFinite(v)) return v; }
    return NaN;
  }

  /** Efecto en el estado y aviso a los suscriptores. Devuelve false si el valor no es válido. */
  function aplicar(id, valor) {
    const siguiente = Number(valor);
    if (!Number.isFinite(siguiente)) return false;
    const entrada = TABLA[id];
    // Un ajuste del AutoDJ es un gesto de la canción: mientras se compone, cae en el 1 del compás que se compone
    // (RejillaDelCompas.comoGesto); fuera de la composición, la rejilla devuelve currentTime y es lo de siempre.
    const efecto = () => entrada.aplicar(siguiente);
    if (entrada) { try { window.RejillaDelCompas ? window.RejillaDelCompas.comoGesto(efecto) : efecto(); } catch (error) { window.RedDeFallos?.avisar(error, 'AjustesDelMotor.aplicar'); } }
    for (const fn of suscriptores) { try { fn(id, siguiente); } catch (error) { window.RedDeFallos?.avisar(error, 'AjustesDelMotor: reflejar en la UI'); } }
    return true;
  }

  function setRangeValueWithInput(id, value) {
    const siguiente = Number(value);
    if (!Number.isFinite(siguiente)) return false;
    const actual = valorActual(id);
    // Ni en la tabla ni conocido por la UI: no existe ese ajuste.
    if (!TABLA[id] && !Number.isFinite(actual)) return false;
    if (Number.isFinite(actual) && Math.abs(actual - siguiente) < 0.0001) return false;
    return aplicar(id, siguiente);
  }

  function nudgeRangeValueWithInput(id, target, maxStep = 0.03) {
    const actual = valorActual(id);
    const objetivo = Number(target);
    if (!Number.isFinite(actual) || !Number.isFinite(objetivo)) return false;
    const paso = acotar(objetivo - actual, -Math.abs(maxStep), Math.abs(maxStep));
    const siguiente = actual + paso;
    if (Math.abs(siguiente - actual) < 0.0001) return false;
    return setRangeValueWithInput(id, siguiente);
  }

  /** Foto de los ajustes que el AutoDJ mueve por sección: lo que hay que reponer al reproducir una canción compuesta. */
  function foto() {
    const salida = {};
    for (const id of Object.keys(TABLA)) { const v = Number(TABLA[id].leer()); if (Number.isFinite(v)) salida[id] = Math.round(v * 1000) / 1000; }
    return salida;
  }

  function reponer(fotoAjustes) {
    for (const [id, valor] of Object.entries(fotoAjustes || {})) if (TABLA[id]) setRangeValueWithInput(id, valor);
  }

  window.AjustesDelMotor = Object.freeze({ aplicar, alAplicar, valorActual, foto, reponer, ids: () => Object.keys(TABLA) });
  window.setRangeValueWithInput = setRangeValueWithInput;
  window.nudgeRangeValueWithInput = nudgeRangeValueWithInput;
})();
