/**
 * CONDUCCIÓN DE VOCES — la mano se queda donde está y cambia lo mínimo.
 * ============================================================================
 * Auditoría 2026-08-22 (manos de pianista): el comping construía cada acorde EN FUNDAMENTAL
 * sobre la raíz del compás — [raíz, 3ª, 7ª] — así que de Dm7 a G7 a Cmaj7 el voicing entero
 * saltaba una cuarta y luego otra. Un pianista no mueve la mano: Dm7 = F·C, G7 = F·B (solo
 * baja una nota), Cmaj7 = E·B. Es el guide-tone voice leading, y es exactamente lo que hace
 * que unos cambios suenen a jazz y no a ejercicio. El pad sí tenía inversiones, pero
 * sorteadas por semilla — azar, no conducción.
 *
 * `conducirVoicing(tonos, anterior, opciones)` recibe las NOTAS DEL ACORDE (alturas en
 * cualquier octava, p. ej. [raíz, raíz+3, raíz+10]) y el voicing ANTERIOR, y devuelve el
 * voicing del nuevo acorde que minimiza el movimiento: cada voz anterior se asigna a la nota
 * del acorde más cercana (en la octava que toque), sin repetir nota de acorde mientras
 * queden sin cubrir, y dentro del registro. Sin anterior, fundamental cerrada: el arranque.
 *
 * `ultimoVoicingDePista(trackId, barAbs)` / `recordarVoicingDePista(trackId, voicing, barAbs)`
 * guardan el voicing POR COMPÁS ABSOLUTO para que la conducción siga entre clips y sea
 * idempotente ante la reconciliación (ver la nota en esas funciones).
 *
 * Solo alturas: ni ritmo ni velocity. Knob: window.VOICE_LEADING = false (fundamental
 * siempre, como antes).
 */
(function () {
  'use strict';

  const memoriaPorPista = new Map();

  function clasePC(p) { return (((Math.round(p) % 12) + 12) % 12); }

  // Nota de la clase `clase` más cercana a `cerca`, dentro de [min, max].
  function masCercanaDeClase(clase, cerca, min, max) {
    let mejor = null;
    for (let oct = -2; oct <= 9; oct += 1) {
      const p = oct * 12 + clase;
      if (p < min || p > max) continue;
      if (mejor === null || Math.abs(p - cerca) < Math.abs(mejor - cerca)) mejor = p;
    }
    return mejor;
  }
  // Las DOS notas de la clase que flanquean `cerca` (la de arriba y la de abajo): para que la
  // conducción pueda elegir bajar aunque subir quede un semitono más cerca.
  function vecinasDeClase(clase, cerca, min, max) {
    const salida = [];
    for (let oct = -2; oct <= 9; oct += 1) {
      const p = oct * 12 + clase;
      if (p >= min && p <= max && Math.abs(p - cerca) <= 12) salida.push(p);
    }
    return salida;
  }

  function conducirVoicing(tonos, anterior, opciones) {
    const opts = opciones || {};
    const min = Number.isFinite(Number(opts.min)) ? Number(opts.min) : 40;
    const max = Number.isFinite(Number(opts.max)) ? Number(opts.max) : 88;
    const notas = (Array.isArray(tonos) ? tonos : []).map(Number).filter(Number.isFinite);
    if (!notas.length) return [];
    const fundamental = notas.slice().sort((a, b) => a - b).map((p) => Math.max(min, Math.min(max, p)));
    // SIN SEMITONOS EN TODO EL REGISTRO (2026-11-03, PLAN-DIEZ 4.3): arriba de Sol4 el semitono es color en un comping
    // que respira, pero en un ACORDE PICADO (el stab de house) son dos voces atacadas a la vez a un semitono, y eso suena
    // a nota equivocada en cualquier registro: es lo que su escritor ya evitaba al añadir la novena. Quien lo pide abre
    // la pareja una octava en todo el registro.
    const techoDelRoce = opts.sinSemitonos === true ? Infinity : TECHO_DEL_MEDIO_GRAVE;
    if (window.VOICE_LEADING === false) return separarSemitonosEnMedioGrave(fundamental, min, max, techoDelRoce);
    const prev = (Array.isArray(anterior) ? anterior : []).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    if (!prev.length) {
      const centroDelEscritor = Number.isFinite(Number(opts.centro)) ? Number(opts.centro) : fundamental.reduce((s, p) => s + p, 0) / fundamental.length;
      return separarSemitonosEnMedioGrave(inversionCercaDelCentro(notas, centroDelEscritor, min, max) || fundamental, min, max, techoDelRoce);
    }

    const clases = [...new Set(notas.map(clasePC))];
    const nVoces = Number.isFinite(Number(opts.voces)) ? Number(opts.voces) : clases.length;
    const pendientes = new Set(clases);
    const resultado = [];
    // Greedy por pares (voz anterior, clase) de menor distancia: primero las asignaciones más
    // baratas, para que una voz lejana no se quede con la nota que otra tenía al lado.
    // ANTIDERIVA: el greedy puro prefiere la vecina de arriba y, acorde tras acorde, el
    // voicing trepa (medido en sandbox: C5 → D5 → G5 → C6 en siete acordes). Cada candidata
    // cuesta su distancia a la voz anterior MÁS una fracción de lo que se aleja del registro
    // que pidió el escritor (el centro de la fundamental): la mano tiende a volver sin
    // saltos de octava.
    const centroObjetivo = Number.isFinite(Number(opts.centro))
      ? Number(opts.centro)
      : fundamental.reduce((s, p) => s + p, 0) / fundamental.length;
    const pares = [];
    for (const v of prev) {
      for (const c of clases) {
        for (const p of vecinasDeClase(c, v, min, max)) {
          pares.push({ v, c, p, d: Math.abs(p - v) + 0.25 * Math.abs(p - centroObjetivo) });
        }
      }
    }
    pares.sort((a, b) => a.d - b.d);
    const vocesUsadas = new Set();
    for (const par of pares) {
      if (vocesUsadas.has(par.v) || !pendientes.has(par.c)) continue;
      if (resultado.includes(par.p)) continue;
      resultado.push(par.p);
      vocesUsadas.add(par.v);
      pendientes.delete(par.c);
      if (resultado.length >= nVoces) break;
    }
    // Notas del acorde que ninguna voz anterior alcanzó (el acorde nuevo tiene más notas):
    // se colocan cerca del centro del voicing, sin duplicar.
    if (pendientes.size && resultado.length < nVoces) {
      const centro = resultado.length ? resultado.reduce((s, p) => s + p, 0) / resultado.length : prev[Math.floor(prev.length / 2)];
      for (const c of pendientes) {
        const p = masCercanaDeClase(c, centro, min, max);
        if (p !== null && !resultado.includes(p)) resultado.push(p);
        if (resultado.length >= nVoces) break;
      }
    }
    if (!resultado.length) return separarSemitonosEnMedioGrave(fundamental, min, max, techoDelRoce);
    return separarSemitonosEnMedioGrave(resultado.sort((a, b) => a - b), min, max, techoDelRoce);
  }

  // SEMITONO EN EL MEDIO-GRAVE (2026-09-11, barrido de fichas + sonda de voicings en bossanova: 26 de 134
  // voicings de JazzComping salían con dos voces a un semitono — Sol#3+La3, Re#4+Mi4 —, la séptima mayor
  // pegada a la fundamental). La conducción mueve cada voz lo mínimo y ese mínimo a veces es el racimo.
  // Arriba es color; hasta Sol4, el registro donde el comping pliega su raíz, los dos parciales baten y suena
  // a nota equivocada. Se abre la pareja una octava —sube la de arriba, o baja la de abajo si no cabe—.
  const TECHO_DEL_MEDIO_GRAVE = 67;
  function separarSemitonosEnMedioGrave(voces, min, max, techo = TECHO_DEL_MEDIO_GRAVE) {
    const ordenadas = voces.slice().sort((a, b) => a - b);
    for (let i = 1; i < ordenadas.length; i += 1) {
      const abajo = ordenadas[i - 1];
      const arriba = ordenadas[i];
      if (arriba - abajo !== 1 || abajo >= techo) continue;
      if (arriba + 12 <= max && !ordenadas.includes(arriba + 12)) ordenadas[i] = arriba + 12;
      else if (abajo - 12 >= min && !ordenadas.includes(abajo - 12)) ordenadas[i - 1] = abajo - 12;
      // SIN SITIO A NINGÚN LADO (2026-09-11, segundo barrido: bossanova seguía con Sol#3+La3 en 20 golpes). Con
      // voces [56, 57, 69] la de arriba no puede subir —su octava, 69, ya está— y la de abajo no puede bajar del
      // mínimo. Pero si la octava ya suena, esa nota es un DOBLAJE: quitarla no cambia el acorde y quita el roce.
      else if (ordenadas.includes(arriba + 12) || ordenadas.includes(arriba - 12)) ordenadas[i] = null;
      else if (ordenadas.includes(abajo + 12) || ordenadas.includes(abajo - 12)) ordenadas[i - 1] = null;
      if (ordenadas[i] === null || ordenadas[i - 1] === null) {
        const sinHueco = ordenadas.filter((voz) => voz !== null);
        ordenadas.length = 0;
        ordenadas.push(...sinHueco);
        i = 0;
      }
    }
    return ordenadas.filter((voz) => voz !== null).sort((a, b) => a - b);
  }

  // MEMORIA POR COMPÁS ABSOLUTO, no "el último que escribí" (bug cazado 2026-08-22): la
  // reconciliación reescribe los clips continuamente, y con memoria de último-escrito el
  // clip de los compases 0-1 regenerado DESPUÉS del 2-3 se conducía desde el final del 2-3 —
  // la armonía de un clip que está sonando cambiaba entre refrescos (la trampa
  // variacion-de-clip-no-idempotente). El voicing del compás N se conduce SIEMPRE desde el
  // del N−1 (o el anterior más cercano hasta 4 compases atrás): determinista por inducción.
  // Sin `barAbs` (llamador antiguo) cae al comportamiento de último-escrito.
  function ultimoVoicingDePista(trackId, barAbs) {
    const porBar = memoriaPorPista.get(String(trackId || ''));
    if (!(porBar instanceof Map)) return null;
    if (!Number.isFinite(Number(barAbs))) {
      const ultimo = porBar.get('__ultimo');
      return Array.isArray(ultimo) ? ultimo.slice() : null;
    }
    const bar = Math.round(Number(barAbs));
    for (let atras = 1; atras <= 4; atras += 1) {
      const v = porBar.get(bar - atras);
      if (Array.isArray(v)) return v.slice();
    }
    return null;
  }
  function recordarVoicingDePista(trackId, voicing, barAbs) {
    if (!Array.isArray(voicing) || !voicing.length) return;
    const clave = String(trackId || '');
    let porBar = memoriaPorPista.get(clave);
    if (!(porBar instanceof Map)) { porBar = new Map(); memoriaPorPista.set(clave, porBar); }
    porBar.set('__ultimo', voicing.slice());
    if (Number.isFinite(Number(barAbs))) {
      const bar = Math.round(Number(barAbs));
      porBar.set(bar, voicing.slice());
      // Tope de memoria: 256 compases por pista (sesiones largas). '__ultimo' es la PRIMERA clave del Map: antes el
      // bucle tropezaba con ella, salía por el `break` y no borraba nunca nada (2026-12-09, revisión de fugas: un
      // voicing por compás y pista durante toda la sesión). Se la salta y borra los compases más antiguos.
      if (porBar.size > 300) {
        for (const k of porBar.keys()) {
          if (porBar.size <= 256) break;
          if (k !== '__ultimo') porBar.delete(k);
        }
      }
    }
  }

  // Movimiento total (semitonos) entre dos voicings del mismo tamaño: la vara de medir.
  function movimientoEntreVoicings(a, b) {
    const x = (a || []).slice().sort((p, q) => p - q);
    const y = (b || []).slice().sort((p, q) => p - q);
    const n = Math.min(x.length, y.length);
    let total = 0;
    for (let i = 0; i < n; i += 1) total += Math.abs(x[i] - y[i]);
    return n ? total / n : 0;
  }

  // LA MANO ARRANCA DONDE SE QUEDARÁ (2026-10-24, lector `conduccion`: orquesta, soul, house y bossa trasladaban el
  // bloque entero en el 37-53 % de los cambios de acorde). Las dos conducciones (esta y conducirVocesDelAcorde del
  // monolito) mueven cada voz lo mínimo DESDE el voicing anterior, pero sin anterior —el primer compás de cada clip, o
  // un compás regenerado antes que su vecino— caían a la posición FUNDAMENTAL: con clips de 2 compases, la mitad de los
  // cambios eran un salto de mano. Ahora, sin anterior, se elige la inversión cuyo centro queda más cerca del centro del
  // registro que pidió el escritor. Como todos los acordes se colocan cerca del MISMO centro, dos acordes seguidos ya
  // salen conducidos aunque nadie recuerde el anterior (I-vi-IV-V: Do-Mi-Sol, Do-Mi-La, Do-Fa-La, Si-Re-Sol), y da igual
  // el orden en que se escriban los clips. Knob: window.MANO_CERCA_DEL_CENTRO = false (fundamental, como antes).
  function inversionCercaDelCentro(tonos, centro, min, max) {
    if (window.MANO_CERCA_DEL_CENTRO === false || !Number.isFinite(centro)) return null;
    const clases = [...new Set((tonos || []).map(clasePC))];
    if (clases.length < 2) return null;
    let mejor = null; let mejorDistancia = Infinity;
    for (let rotacion = 0; rotacion < clases.length; rotacion += 1) {
      for (let bajo = min; bajo < min + 12; bajo += 1) {
        if (clasePC(bajo) !== clases[rotacion]) continue;
        const voces = [bajo];
        for (let k = 1; k < clases.length; k += 1) {
          let nota = voces[voces.length - 1] + 1;
          while (clasePC(nota) !== clases[(rotacion + k) % clases.length]) nota += 1;
          voces.push(nota);
        }
        for (let traslado = 0; voces[voces.length - 1] + traslado <= max; traslado += 12) {
          const trasladadas = voces.map((p) => p + traslado);
          const distancia = Math.abs(trasladadas.reduce((s, p) => s + p, 0) / trasladadas.length - centro);
          if (distancia < mejorDistancia - 1e-9) { mejorDistancia = distancia; mejor = trasladadas; }
        }
      }
    }
    return mejor;
  }
  // Para quien ya tiene sus candidatos (conducirVocesDelAcorde): el más cercano al centro; sin el knob, la fundamental.
  function elegirArranque(candidatos, clases, centro) {
    if (!Array.isArray(candidatos) || !candidatos.length) return [];
    if (window.MANO_CERCA_DEL_CENTRO === false || !Number.isFinite(centro)) {
      const fundamentales = candidatos.filter((v) => clasePC(v[0]) === clases[0]);
      return (fundamentales.length ? fundamentales : candidatos)[0];
    }
    const media = (v) => v.reduce((s, p) => s + p, 0) / v.length;
    return candidatos.reduce((mejor, v) => (Math.abs(media(v) - centro) < Math.abs(media(mejor) - centro) - 1e-9 ? v : mejor), candidatos[0]);
  }
  window.ArranqueDeLaMano = { inversionCercaDelCentro, elegir: elegirArranque };

  window.conducirVoicing = conducirVoicing;
  window.ultimoVoicingDePista = ultimoVoicingDePista;
  window.recordarVoicingDePista = recordarVoicingDePista;
  window.movimientoEntreVoicings = movimientoEntreVoicings;
})();
