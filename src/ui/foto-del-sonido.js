/**
 * FOTO DEL SONIDO — ¿qué se ha quedado cambiado desde que empezó a sonar? (2026-10-04)
 * ============================================================================
 * El usuario: "en una sesión, por ejemplo fusión tiene momentos, pero cuando llevo media hora
 * enredando en general parece deteriorado todo el sonido". Una sonda de 8 minutos sin tocar nada
 * (saturacion-progresiva-probe, dubstep) no ve deriva: ni el lazo de loudness, ni las fuentes vivas,
 * ni el clipping. Lo que cambia en media hora ENREDANDO es lo que dejan los gestos: un aparte del
 * mando que sigue pidiendo, una ruleta que no volvió a 0, el filtro de barrido de la música a medio
 * cerrar, el eco del máster, una pista en bucle olvidada… Cada uno, solo, es poca cosa; juntos, «todo
 * suena peor», y desde el oído no se puede saber cuál.
 *
 * Esto toma una foto de esas palancas al MINUTO de empezar a sonar (cuando el máster ya se asentó) y
 * el informe del panel la compara con la de ahora: lo que se ha movido de verdad, y lo que el mando
 * sigue pidiendo. Un cambio de género mueve el drive y el fuzz a propósito: la foto lo dice.
 *
 * Solo lee. Namespace único: window.FotoDelSonido = { tomar, inicial, informe, retomar }.
 */
(function () {
  'use strict';

  const ESPERA_PARA_LA_INICIAL_MS = 60000;
  const MIRAR_CADA_MS = 5000;

  // Cada palanca: cómo leerla y cuánto tiene que moverse para contar (absoluto, en sus unidades). Las
  // tolerancias dejan fuera el vaivén normal de la mezcla por sección (medido en fusión: preganancia de
  // batería ±0,25, drive ±1 por fase), para que la línea diga lo que se ha QUEDADO cambiado.
  const PALANCAS = [
    ['música · duck', () => window.musicDuckGainNode.gain.value, 0.05],
    ['batería · preganancia', () => drumsBusPreGainNode.gain.value, 0.3],   // eslint-disable-line no-undef
    ['música · bus', () => window.musicBus.gain.value, 0.15],
    ['batería · bus', () => window.drumsBus.gain.value, 0.15],
    ['máster · entrada', () => window.masterBus.gain.value, 0.05],
    ['máster · makeup', () => masterCompMakeup.gain.value, 0.1],   // eslint-disable-line no-undef
    ['máster · fuzz', () => Number(window.state.masterFuzz), 0.05],
    ['máster · drive', () => Number(document.getElementById('drive').value), 1.5],
    ['máster · subsónico (Hz)', () => window.masterHighpassNode.frequency.value, 3],
    ['música · filtro de barrido (Hz)', () => window.musicSweepFilterNode.frequency.value, 500],
    ['máster · eco (wet)', () => delayWet.gain.value, 0.05],   // eslint-disable-line no-undef
    ['máster · volumen del usuario', () => window.masterUserVolGain.gain.value, 0.05],
    // 2026-10-05: lo que crecía sin que la foto lo viera («cada vez más denso»).
    ['música · preganancia', () => musicBusPreGainNode.gain.value, 0.1],   // eslint-disable-line no-undef
    ['lazo de volumen · trim', () => Number(window.state.autoDjMeterTrim), 0.05],
    ['semilla de notas · pasos ocupados', () => (window.state.clipNotes || []).filter((paso) => paso && paso.midi).length, 2],
  ];

  let fotoInicial = null;
  let primerSonidoEn = null;

  function tomar() {
    const valores = {};
    for (const [nombre, leer] of PALANCAS) {
      try {
        const valor = Number(leer());
        if (Number.isFinite(valor)) valores[nombre] = valor;
      } catch (e) {
        // Esa palanca no existe en este grafo (radio, móvil): no se fotografía. Rastro sin franja: qué faltó.
        (window.__fotoPalancasAusentes = window.__fotoPalancasAusentes || new Set()).add(nombre);
      }
    }
    const estado = window.state || {};
    return { cuando: Date.now(), genero: String(estado.autoComposerGenre || ''), valores };
  }

  function mirar() {
    const estado = window.state || {};
    if (!estado.playing) return;
    if (primerSonidoEn === null) primerSonidoEn = Date.now();
    if (!fotoInicial && Date.now() - primerSonidoEn >= ESPERA_PARA_LA_INICIAL_MS) fotoInicial = tomar();
  }

  const redondo = (valor) => (Math.abs(valor) >= 100 ? Math.round(valor) : Math.round(valor * 100) / 100);

  /** Las líneas del informe: lo que se ha movido desde la foto inicial y lo que el mando sigue pidiendo. */
  function informe() {
    const lineas = [];
    const ahora = tomar();
    if (!fotoInicial) {
      lineas.push('FOTO DEL SONIDO · aún sin foto inicial (se toma al minuto de empezar a sonar)');
    } else {
      const minutos = Math.round((ahora.cuando - fotoInicial.cuando) / 60000);
      const cambios = [];
      for (const [nombre, , tolerancia] of PALANCAS) {
        const antes = fotoInicial.valores[nombre];
        const despues = ahora.valores[nombre];
        if (!Number.isFinite(antes) || !Number.isFinite(despues)) continue;
        if (Math.abs(despues - antes) > tolerancia) cambios.push(`${nombre} ${redondo(antes)} → ${redondo(despues)}`);
      }
      const otroGenero = fotoInicial.genero !== ahora.genero ? ` (el género cambió: ${fotoInicial.genero} → ${ahora.genero}; drive y fuzz se mueven con él a propósito)` : '';
      lineas.push(`LO QUE HA CAMBIADO en ${minutos} min${otroGenero}: ${cambios.length ? cambios.join(' · ') : 'nada fuera de tolerancia'}`);
    }
    const mando = window.MandoMovil;
    if (mando) {
      const apartes = (mando.aparte && typeof mando.aparte.vivos === 'function') ? mando.aparte.vivos() : [];
      const desvios = Object.entries(mando.desvios || {}).filter(([, valor]) => Math.abs(Number(valor) || 0) > 0.02);
      const pistas = (mando.pistas && typeof mando.pistas.sonando === 'function') ? mando.pistas.sonando() : [];
      lineas.push(`MANDO · apartes vivos: ${apartes.length ? apartes.map((pedido) => `${pedido.quien} sobre ${pedido.donde} ${Math.round(pedido.profundidad * 100)} %`).join(', ') : 'ninguno'}`
        + ` · ruletas fuera de 0: ${desvios.length ? desvios.map(([destino, valor]) => `${destino} ${redondo(Number(valor))}`).join(', ') : 'ninguna'}`
        + ` · pistas sonando: ${pistas.length ? pistas.join(', ') : 'ninguna'}`);
    }
    return lineas;
  }

  /** Vuelve a tomar la inicial ahora (p. ej. tras recargar la mezcla a mano). */
  function retomar() {
    fotoInicial = tomar();
    return fotoInicial;
  }

  setInterval(mirar, MIRAR_CADA_MS);
  window.FotoDelSonido = { tomar, inicial: () => fotoInicial, informe, retomar };
})();
