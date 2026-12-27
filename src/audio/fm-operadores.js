/**
 * FM DE CUATRO OPERADORES — frente 2 del plan de síntesis (docs/PLAN-SINTESIS-2026-09-09.md).
 * ============================================================================
 * Había dos presets con una FM rudimentaria (un modulador sobre el portador). Lo que da los
 * pianos eléctricos DX7, el bajo "lately" del house, las campanas del trance, los metales de
 * los 80 y el metal del gabber son CUATRO operadores con envolvente propia y un ALGORITMO
 * (quién modula a quién). Y sobre todo: la VELOCIDAD mueve el índice de modulación, o sea el
 * timbre — lo que un sample de una capa no puede hacer.
 *
 * CON NODOS NATIVOS: cada operador es un OscillatorNode seno con una GainNode de envolvente.
 * Un modulador se conecta a la `frequency` del portador con una ganancia = índice × frecuencia
 * del modulador (FM "lineal", como en el DX7). La retroalimentación del operador 4 se
 * aproxima con un segundo seno a la misma frecuencia modulándolo con ganancia pequeña. Ocho
 * algoritmos, los que importan:
 *   1  pila:        4→3→2→1                      (metal, campanas duras)
 *   2  dos pilas:   2→1, 4→3                     (piano eléctrico, el clásico)
 *   3  tres a uno:  2→1, 3→1, 4→1                (metales, órganos gordos)
 *   4  ramas:       2→1, 4→3→1                   (bajos con cuerpo y filo)
 *   5  paralelos:   1, 2, 3, 4 suenan            (aditiva/órgano)
 *   6  uno a tres:  4→1, 4→2, 4→3                (campanas, mallets)
 *   7  pila+libre:  3→2→1, 4 suena               (bajo con sub)
 *   8  pares:       2→1, 4→3 con 4 realimentado  (eléctrico con "tine" y sierra)
 * Contrato: `construir(ctx, cfgFm, frecuencia, velocidad01, tiempo, duracion)` → { salida,
 * nodos }. El llamador (la voz de síntesis) conecta `salida` a su paneo y sigue con su
 * envolvente global, filtro y bus. Coste por voz: 4-5 osciladores y ~8 ganancias.
 *
 * cfgFm = { alg, ops: [{ ratio, nivel, a, d, s, r, fijo? }×4], indiceVel (0..1: cuánto
 * abre la velocidad el índice), feedback (0..1) }. `nivel` de un modulador = índice de
 * modulación (1-8 típico); de un portador = amplitud relativa (0..1).
 *
 * Knob de lectura: FM_OPERADORES (false → el preset cae al motor sustractivo de siempre).
 */
(function () {
  'use strict';

  // [carriers] y conexiones [modulador, destino] por algoritmo
  const ALGORITMOS = {
    1: { portadores: [0], mod: [[3, 2], [2, 1], [1, 0]] },
    2: { portadores: [0, 2], mod: [[1, 0], [3, 2]] },
    3: { portadores: [0], mod: [[1, 0], [2, 0], [3, 0]] },
    4: { portadores: [0], mod: [[1, 0], [3, 2], [2, 0]] },
    5: { portadores: [0, 1, 2, 3], mod: [] },
    6: { portadores: [0, 1, 2], mod: [[3, 0], [3, 1], [3, 2]] },
    7: { portadores: [0, 3], mod: [[2, 1], [1, 0]] },
    8: { portadores: [0, 2], mod: [[1, 0], [3, 2]], feedbackOp: 3 },
  };
  const contadores = { voces: 0 };

  function envolvente(param, pico, op, tiempo, duracion) {
    const a = Math.max(0.001, Number(op.a ?? 0.005));
    const d = Math.max(0.01, Number(op.d ?? 0.3));
    const s = Math.max(0, Math.min(1, Number(op.s ?? 0.5)));
    const r = Math.max(0.02, Number(op.r ?? 0.2));
    const fin = tiempo + Math.max(0.05, duracion);
    param.setValueAtTime(0.0001, tiempo);
    param.linearRampToValueAtTime(Math.max(0.0001, pico), tiempo + a);
    param.setTargetAtTime(Math.max(0.0001, pico * s), tiempo + a, d / 3);
    param.setTargetAtTime(0.0001, Math.max(tiempo + a, fin - r), r / 3);
  }

  function construir(ctx, cfgFm, frecuencia, velocidad01, tiempo, duracion) {
    if (!ctx || !cfgFm) return null;
    const alg = ALGORITMOS[Number(cfgFm.alg) || 2] || ALGORITMOS[2];
    const ops = Array.isArray(cfgFm.ops) ? cfgFm.ops : [];
    if (ops.length < 2) return null;
    const nodos = [];
    try {
      const vel = Math.max(0, Math.min(1, Number(velocidad01) || 0.7));
      const indiceVel = Math.max(0, Math.min(1, Number(cfgFm.indiceVel ?? 0.6)));
      // la velocidad abre el índice: a vel 1 el índice es el del preset; a vel 0 queda (1−indiceVel)
      const escalaIndice = (1 - indiceVel) + indiceVel * vel;
      const salida = ctx.createGain();
      salida.gain.value = 1;
      const osciladores = ops.map((op) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        const hz = op.fijo ? Number(op.fijo) : frecuencia * (Number(op.ratio) || 1);
        o.frequency.setValueAtTime(Math.max(0.1, hz), tiempo);
        if (Number.isFinite(Number(op.detune))) o.detune.value = Number(op.detune);
        return o;
      });
      const esPortador = ops.map((_, i) => alg.portadores.includes(i));
      const ganancias = ops.map((op, i) => {
        const g = ctx.createGain();
        const hzMod = op.fijo ? Number(op.fijo) : frecuencia * (Number(op.ratio) || 1);
        const pico = esPortador[i]
          ? Math.max(0, Number(op.nivel ?? 0.6))
          : Math.max(0, Number(op.nivel ?? 2)) * escalaIndice * hzMod;   // índice × f_mod = desviación en Hz
        envolvente(g.gain, pico, op, tiempo, duracion);
        osciladores[i].connect(g);
        return g;
      });
      const nPortadores = Math.max(1, alg.portadores.length);
      alg.portadores.forEach((i) => {
        if (i < ops.length) {
          const reparto = ctx.createGain();
          reparto.gain.value = 1 / Math.sqrt(nPortadores);
          ganancias[i].connect(reparto); reparto.connect(salida);
          nodos.push(reparto);
        }
      });
      alg.mod.forEach(([m, dest]) => {
        if (m < ops.length && dest < ops.length) ganancias[m].connect(osciladores[dest].frequency);
      });
      // retroalimentación aproximada: un seno gemelo modula al operador de feedback
      const fb = Math.max(0, Math.min(1, Number(cfgFm.feedback ?? 0)));
      const opFb = alg.feedbackOp;
      if (fb > 0 && Number.isInteger(opFb) && opFb < ops.length) {
        const gemelo = ctx.createOscillator();
        gemelo.type = 'sine';
        gemelo.frequency.setValueAtTime(osciladores[opFb].frequency.value, tiempo);
        const gFb = ctx.createGain();
        gFb.gain.value = fb * osciladores[opFb].frequency.value * 0.9;
        gemelo.connect(gFb); gFb.connect(osciladores[opFb].frequency);
        gemelo.start(tiempo); gemelo.stop(tiempo + Math.max(0.06, duracion) + 0.3);
        gemelo.onended = () => { for (const n of [gemelo, gFb]) { try { n.disconnect(); } catch (e) { void e; } } };
        nodos.push(gemelo, gFb);
      }
      const fin = tiempo + Math.max(0.06, duracion) + 0.3;   // margen para las colas de release
      osciladores.forEach((o, i) => {
        o.start(tiempo); o.stop(fin);
        o.onended = () => { try { o.disconnect(); } catch (e) { void e; } try { ganancias[i].disconnect(); } catch (e) { void e; } };
      });
      nodos.push(...osciladores, ...ganancias, salida);
      contadores.voces += 1;
      return { salida, nodos };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'FmOperadores.construir');
      for (const n of nodos) { try { n.disconnect(); } catch (e2) { void e2; } }
      return null;
    }
  }

  function estado() { return Object.assign({ activa: true, algoritmos: Object.keys(ALGORITMOS).length }, contadores); }

  // Presets (antes en get-config.js). El campo `fm4` lleva algoritmo, cuatro operadores (ratio,
  // nivel = índice o amplitud, envolvente) y cuánto abre la velocidad el índice; el filtro global
  // queda abierto porque el timbre lo pone la FM.
  const PRESETS = {
    "fm-epiano": { motor: "fm", fm4: { alg: 2, indiceVel: 0.75, ops: [
        { ratio: 1, nivel: 0.8, a: 0.003, d: 1.6, s: 0.25, r: 0.35 },
        { ratio: 1, nivel: 1.6, a: 0.003, d: 0.9, s: 0.12, r: 0.3 },
        { ratio: 1, nivel: 0.5, a: 0.003, d: 1.2, s: 0.2, r: 0.35 },
        { ratio: 14, nivel: 1.3, a: 0.002, d: 0.12, s: 0.0, r: 0.1 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.004, decay: 1.2, sustain: 0.35, release: 0.4, filter: 9000, q: 0.5, drift: 0 },
    "fm-bass-lately": { motor: "fm", fm4: { alg: 7, indiceVel: 0.85, ops: [
        { ratio: 1, nivel: 0.9, a: 0.002, d: 0.5, s: 0.4, r: 0.15 },
        { ratio: 1, nivel: 2.6, a: 0.002, d: 0.25, s: 0.15, r: 0.12 },
        { ratio: 2, nivel: 1.4, a: 0.002, d: 0.18, s: 0.1, r: 0.1 },
        { ratio: 0.5, nivel: 0.5, a: 0.002, d: 0.6, s: 0.5, r: 0.15 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.003, decay: 0.4, sustain: 0.5, release: 0.18, filter: 5000, q: 0.6, drift: 0 },
    "fm-bell": { motor: "fm", fm4: { alg: 6, indiceVel: 0.5, ops: [
        { ratio: 1, nivel: 0.6, a: 0.002, d: 2.4, s: 0.1, r: 0.8 },
        { ratio: 2.76, nivel: 0.35, a: 0.002, d: 1.6, s: 0.05, r: 0.6 },
        { ratio: 5.4, nivel: 0.2, a: 0.002, d: 1.0, s: 0.0, r: 0.4 },
        { ratio: 3.5, nivel: 1.8, a: 0.002, d: 0.6, s: 0.05, r: 0.3 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.003, decay: 1.8, sustain: 0.2, release: 0.9, filter: 10000, q: 0.5, drift: 3 },
    "fm-brass-80s": { motor: "fm", fm4: { alg: 3, indiceVel: 0.7, ops: [
        { ratio: 1, nivel: 0.9, a: 0.06, d: 0.4, s: 0.7, r: 0.25 },
        { ratio: 1, nivel: 1.8, a: 0.08, d: 0.5, s: 0.55, r: 0.2 },
        { ratio: 2, nivel: 0.9, a: 0.1, d: 0.5, s: 0.4, r: 0.2 },
        { ratio: 1, nivel: 1.0, a: 0.05, d: 0.6, s: 0.5, r: 0.2, detune: 7 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.05, decay: 0.4, sustain: 0.7, release: 0.3, filter: 7000, q: 0.6, drift: 5 },
    "fm-metal": { motor: "fm", fm4: { alg: 1, indiceVel: 0.6, ops: [
        { ratio: 1, nivel: 0.9, a: 0.002, d: 0.3, s: 0.35, r: 0.15 },
        { ratio: 1.41, nivel: 3.2, a: 0.002, d: 0.2, s: 0.3, r: 0.12 },
        { ratio: 2, nivel: 1.6, a: 0.002, d: 0.15, s: 0.2, r: 0.1 },
        { ratio: 3.02, nivel: 1.0, a: 0.002, d: 0.1, s: 0.1, r: 0.1 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.003, decay: 0.3, sustain: 0.4, release: 0.18, filter: 8000, q: 0.8, drive: 0.2, drift: 0 },
    // EL METAL FM CON CUERPO (2026-11-19, balance por pista de hard techno). El fm-metal releva al stab industrial en
    // industrial-hard y schranz, pero es un golpe: medido en el banco de timbre, su nota cae 13 dB en 200 ms (−4 → −17)
    // y el stab se queda en −9/−11; cresta 15,1 dB frente a 11,5. Con el pico igualado al del stab, su media seguía 8 dB
    // por debajo y la vara lo daba por enterrado; subirlo más solo pasaba los picos. Aquí la misma cadena y las mismas
    // razones inarmónicas, con el cuerpo sostenido: la portadora y el primer modulador no se vacían tras el ataque.
    // Solo para hard techno; el fm-metal de techno y dark sigue siendo el golpe.
    "fm-metal-pleno": { motor: "fm", fm4: { alg: 1, indiceVel: 0.6, ops: [
        { ratio: 1, nivel: 0.9, a: 0.002, d: 0.45, s: 0.8, r: 0.08 },
        { ratio: 1.41, nivel: 3.2, a: 0.002, d: 0.3, s: 0.5, r: 0.08 },
        { ratio: 2, nivel: 1.6, a: 0.002, d: 0.2, s: 0.3, r: 0.08 },
        { ratio: 3.02, nivel: 1.0, a: 0.002, d: 0.1, s: 0.1, r: 0.1 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.003, decay: 0.4, sustain: 0.8, release: 0.07, filter: 8000, q: 0.8, drive: 0.2, drift: 0 },
    "fm-marimba": { motor: "fm", fm4: { alg: 2, indiceVel: 0.6, ops: [
        { ratio: 1, nivel: 0.9, a: 0.002, d: 0.6, s: 0.0, r: 0.2 },
        { ratio: 4, nivel: 1.1, a: 0.002, d: 0.08, s: 0.0, r: 0.08 },
        { ratio: 1, nivel: 0.3, a: 0.002, d: 0.4, s: 0.0, r: 0.2 },
        { ratio: 10, nivel: 0.6, a: 0.002, d: 0.05, s: 0.0, r: 0.05 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.002, decay: 0.5, sustain: 0.05, release: 0.2, filter: 9000, q: 0.5, drift: 0 },
    // GOLPE METÁLICO OSCURO (2026-09-16, techno "que suene a 2026"): percusión TONAL para el
    // proceso de techno. No es campana (el veredicto de 08-01 sacó bell y fm de techno por
    // "organillo de fiestas"): sin cola, sin sustain, razones INARMÓNICAS (1,41 · 3,5 · 7,1) y el
    // índice cayendo en 15-40 ms — el metal está en el ATAQUE y el cuerpo que queda es casi seno.
    // La velocidad abre el índice: los acentos del proceso suenan más metálicos que los fantasmas.
    "fm-golpe-oscuro": { motor: "fm", fm4: { alg: 4, indiceVel: 0.9, ops: [
        { ratio: 1, nivel: 0.9, a: 0.001, d: 0.11, s: 0.0, r: 0.05 },   // 0,32→0,11 (09-16): con cola larga sonaba a arpa
        { ratio: 1.41, nivel: 4.2, a: 0.001, d: 0.04, s: 0.0, r: 0.04 },
        { ratio: 3.5, nivel: 2.2, a: 0.001, d: 0.025, s: 0.0, r: 0.03 },
        { ratio: 7.1, nivel: 1.6, a: 0.001, d: 0.015, s: 0.0, r: 0.02 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.001, decay: 0.12, sustain: 0.0, release: 0.06, filter: 4200, q: 0.5, drift: 0 },
    // EL TUBO (2026-11-05, usuario: «me parece que tienen todos el mismo timbre»). Tercera voz FM para techno,
    // distinta de las otras dos por dónde vive la inarmonicidad: en el golpe-oscuro está solo en el ataque y en
    // el fm-metal es una cadena en serie con sustain; aquí tres PORTADORES inarmónicos (1 · 2,76 · 5,4, los
    // parciales de un tubo de metal golpeado) suenan a la vez con un cuerpo de 200-300 ms y sin sustain: un
    // «clang» con tono que se apaga solo. Sin cola larga ni vibrato (la campana del 08-01 sigue fuera).
    "fm-tubo": { motor: "fm", fm4: { alg: 6, indiceVel: 0.7, ops: [
        { ratio: 1, nivel: 0.9, a: 0.001, d: 0.3, s: 0.0, r: 0.08 },
        { ratio: 2.76, nivel: 0.45, a: 0.001, d: 0.22, s: 0.0, r: 0.06 },
        { ratio: 5.4, nivel: 0.22, a: 0.001, d: 0.14, s: 0.0, r: 0.05 },
        { ratio: 1.41, nivel: 2.4, a: 0.001, d: 0.06, s: 0.0, r: 0.04 } ] },
      wave1: "sine", wave2: "sine", detune: 0, attack: 0.001, decay: 0.28, sustain: 0.0, release: 0.1, filter: 4200, q: 0.5, drift: 0 },
  };

  window.FmOperadores = { construir, estado, ALGORITMOS, PRESETS };
})();
