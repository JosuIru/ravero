/**
 * DIGITABILIDAD — ¿este acorde se puede tocar en una guitarra?
 * ============================================================================
 * Auditoría 2026-08-22 (manos de guitarrista): nadie comprobaba que un voicing fuera
 * DIGITABLE. Un acorde que un pianista toca sin pensar puede ser imposible en guitarra: más
 * de seis notas, dos notas en la misma cuerda, un abanico de ocho trastes. El oído de un
 * guitarrista lo nota como "eso no es una guitarra" aunque no sepa decir por qué. El
 * cantautor acertaba por accidente (primera posición, cuerdas al aire); no había regla.
 *
 * Modelo real, no heurística: afinación estándar (Mi2 La2 Re3 Sol3 Si3 Mi4 = MIDI 40 45 50
 * 55 59 64). Un acorde es digitable si se puede asignar cada nota a una cuerda DISTINTA con
 * traste ≥ 0, traste ≤ 15, y todas las notas PISADAS dentro de un abanico de ≤ 4 trastes
 * (las cuerdas al aire no cuentan para el abanico, que es justo lo que hace tocables los
 * acordes de primera posición). Búsqueda exhaustiva: como mucho 6 notas × 6 cuerdas.
 *
 * Reparación, en este orden y parando en cuanto es digitable:
 *   0) si el acorde ENTERO se sale del mástil, baja/sube de octava completo (conserva el
 *      voicing: es lo que hace un guitarrista — el caso real: el skank de reggae escrito
 *      con un Do6 en el traste 20);
 *   1) quitar duplicados de clase de altura (la misma nota en dos octavas: la menos grave);
 *   2) si hay más de 6 voces, quitar las del medio (graves y agudas son las que se oyen);
 *   3) mover UNA voz una octava (primero arriba las graves, luego abajo las agudas);
 *   4) quitar la voz intermedia más cercana a otra (los racimos de 2ª no se digitan).
 * Si nada funciona, se deja como estaba: mejor un acorde raro que ninguno.
 * Solo alturas/conjunto de voces: ni ritmo ni velocity. Knob: window.GUITAR_FRETBOARD = false.
 */
(function () {
  'use strict';

  const CUERDAS = [40, 45, 50, 55, 59, 64];   // grave → aguda
  const TRASTE_MAX = 15;
  const ABANICO = 4;

  function esDigitable(pitches) {
    const notas = (pitches || []).map(Number).filter(Number.isFinite);
    if (!notas.length) return true;
    if (notas.length > CUERDAS.length) return false;
    const usada = new Array(CUERDAS.length).fill(false);
    const orden = notas.slice().sort((a, b) => a - b);
    function asignar(i, trasteMin, trasteMax) {
      if (i >= orden.length) return true;
      for (let c = 0; c < CUERDAS.length; c += 1) {
        if (usada[c]) continue;
        const traste = orden[i] - CUERDAS[c];
        if (traste < 0 || traste > TRASTE_MAX) continue;
        let nuevoMin = trasteMin; let nuevoMax = trasteMax;
        if (traste > 0) {
          nuevoMin = Math.min(trasteMin, traste); nuevoMax = Math.max(trasteMax, traste);
          if (nuevoMax - nuevoMin > ABANICO) continue;
        }
        usada[c] = true;
        if (asignar(i + 1, nuevoMin, nuevoMax)) { usada[c] = false; return true; }
        usada[c] = false;
      }
      return false;
    }
    return asignar(0, Infinity, -Infinity);
  }

  // Devuelve el subconjunto/transposición digitable de `notas` (objetos con pitch) o null si
  // ya lo era / no se pudo. Muta las notas que mueve de octava; devuelve la lista final.
  function hacerDigitable(notas) {
    const vivas = (notas || []).filter((n) => n && Number.isFinite(Number(n.pitch)));
    const pitches = () => vivas.map((n) => Math.round(Number(n.pitch)));
    if (esDigitable(pitches())) return { notas: vivas, cambiado: false };
    const pc = (p) => (((p % 12) + 12) % 12);
    // 0) El acorde ENTERO fuera del mástil (por arriba del traste 15 de la prima, o por
    //    debajo del Mi grave): se baja/sube de octava completo, que es lo que haría un
    //    guitarrista — el voicing se conserva, solo cambia la posición. Medido en reggae:
    //    12 golpes de skank en B4-F#5-C6 (el Do6 cae en el traste 20).
    const techo = CUERDAS[CUERDAS.length - 1] + TRASTE_MAX;
    for (let intento = 0; intento < 3; intento += 1) {
      const ps = pitches();
      const max = Math.max(...ps); const min = Math.min(...ps);
      if (max > techo && min - 12 >= CUERDAS[0]) { for (const n of vivas) n.pitch = Number(n.pitch) - 12; }
      else if (min < CUERDAS[0] && max + 12 <= techo) { for (const n of vivas) n.pitch = Number(n.pitch) + 12; }
      else break;
      if (esDigitable(pitches())) return { notas: vivas, cambiado: true };
    }
    // 1) duplicados de clase: quitar la menos grave de cada par.
    for (let intento = 0; intento < 6; intento += 1) {
      const ps = pitches();
      const vistos = new Map();
      let quitada = false;
      for (let i = ps.length - 1; i >= 0; i -= 1) {
        const clase = pc(ps[i]);
        if (vistos.has(clase)) { vivas.splice(i, 1); quitada = true; break; }
        vistos.set(clase, i);
      }
      if (!quitada) break;
      if (esDigitable(pitches())) return { notas: vivas, cambiado: true };
    }
    // 2) más de seis: fuera las del medio.
    while (vivas.length > CUERDAS.length) {
      vivas.sort((a, b) => Number(a.pitch) - Number(b.pitch));
      vivas.splice(Math.floor(vivas.length / 2), 1);
      if (esDigitable(pitches())) return { notas: vivas, cambiado: true };
    }
    // 3) una voz una octava: graves arriba, agudas abajo.
    vivas.sort((a, b) => Number(a.pitch) - Number(b.pitch));
    for (let i = 0; i < vivas.length; i += 1) {
      const original = Number(vivas[i].pitch);
      const delta = (i < vivas.length / 2) ? 12 : -12;
      vivas[i].pitch = original + delta;
      if (esDigitable(pitches())) return { notas: vivas, cambiado: true };
      vivas[i].pitch = original;
    }
    // 4) racimos: quitar la voz intermedia más pegada a su vecina.
    while (vivas.length > 2) {
      vivas.sort((a, b) => Number(a.pitch) - Number(b.pitch));
      let peor = -1; let dist = Infinity;
      for (let i = 1; i < vivas.length - 1; i += 1) {
        const d = Math.min(Number(vivas[i].pitch) - Number(vivas[i - 1].pitch), Number(vivas[i + 1].pitch) - Number(vivas[i].pitch));
        if (d < dist) { dist = d; peor = i; }
      }
      if (peor < 0) break;
      vivas.splice(peor, 1);
      if (esDigitable(pitches())) return { notas: vivas, cambiado: true };
    }
    return null;
  }

  // Aplica a un clip entero: agrupa por ataque simultáneo y repara cada golpe. Devuelve las
  // notas resultantes y cuántos golpes se tocaron.
  function hacerClipDigitable(notasDelClip) {
    if (window.GUITAR_FRETBOARD === false) return { notas: notasDelClip, reparados: 0, imposibles: 0 };
    const porAtaque = new Map();
    for (const n of (notasDelClip || [])) {
      if (!n || !Number.isFinite(Number(n.startStep))) continue;
      const k = Math.round(Number(n.startStep));
      if (!porAtaque.has(k)) porAtaque.set(k, []);
      porAtaque.get(k).push(n);
    }
    const salida = [];
    let reparados = 0; let imposibles = 0;
    for (const grupo of porAtaque.values()) {
      if (grupo.length < 2) { salida.push(...grupo); continue; }
      const r = hacerDigitable(grupo);
      if (r === null) { imposibles += 1; salida.push(...grupo); continue; }
      if (r.cambiado) reparados += 1;
      salida.push(...r.notas);
    }
    return { notas: salida, reparados, imposibles };
  }

  window.hacerClipDigitableEnGuitarra = hacerClipDigitable;
})();
