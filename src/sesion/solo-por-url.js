/**
 * SOLO POR URL — oír SOLO lo nuevo (2026-10-15).
 *
 * El usuario, en escucha.html: «hay muchas veces que no identifico lo nuevo». En la mezcla entera
 * un cambio en los acordes o en la charles se pierde detrás del bombo y del lead. Con
 *
 *   ?solo=chords,synth_stab
 *
 * esas pistas suenan solas (el resto calla con el solo de canal de siempre), y escucha.html abre A y B
 * con el mismo ?solo=: se compara el sonido aislado con y sin el cambio.
 *
 * Por qué un vigilante y no un solo al arrancar: aplicar un género y cambiar de preset VACÍAN los solos
 * a propósito (apply-genre-immediate, apply-style-preset: «en AutoDJ queremos la mezcla completa»), y
 * cada canción nueva lo hace. Medio segundo de comprobación lo devuelve; los canales que nacen tarde
 * (el lead aparece al componer) también entran así.
 *
 * Nombres que no son canal también valen («maquinas», las de industrial): el solo de un nombre
 * sin canal calla todos los canales igual, y el módulo dueño de ese sonido mira state.soloed.
 *
 * LAS CAPAS SUELTAS: veintiocho capas (textura y metal de industrial, drones, atmósfera, percusiones de
 * mano, risers…) no tienen canal: van directas al bus por window.busDelContexto, y el solo de canal no
 * las calla. Medido en industrial con ?solo=maquinas: el fondo quedaba solo 4 dB por debajo de las
 * máquinas, no se aislaba nada. Con ?solo= activo, busDelContexto devuelve una mordaza a cero.
 * Se libra el retorno de la reverb (pide el máster primero): lo alimentan los canales, y los que están
 * en solo deben seguir sonando con su espacio. Quien SÍ está en solo y va por ahí (las máquinas) se
 * quita la mordaza con SoloPorUrl.sinMordaza(bus).
 */
(function () {
  'use strict';

  const pistasEnSolo = (new URLSearchParams(window.location.search).get('solo') || '')
    .split(/[\s,]+/).map((pista) => pista.trim()).filter((pista) => /^[a-z][a-z0-9_]*$/.test(pista));
  window.SoloPorUrl = { pistas: pistasEnSolo };
  if (!pistasEnSolo.length) return;

  const mordazas = new WeakMap();      // destino → ganancia a cero delante de él
  const destinoDeMordaza = new WeakMap();   // y al revés, para quien sí está en solo
  // La llama busDelContexto (audio-context-utils.js) con lo que iba a devolver.
  function mordazaPara(destino, candidatos) {
    if (!destino || typeof destino.connect !== 'function' || !destino.context) return destino;
    if (candidatos && candidatos[0] && candidatos[0] === window.masterBus) return destino;   // retorno de reverb
    let mordaza = mordazas.get(destino);
    if (!mordaza) {
      mordaza = destino.context.createGain();
      mordaza.gain.value = 0;
      mordaza.connect(destino);
      mordazas.set(destino, mordaza);
      destinoDeMordaza.set(mordaza, destino);
    }
    return mordaza;
  }
  /** Para una capa sin canal que SÍ está en solo (las máquinas): el bus de verdad tras la mordaza. */
  function sinMordaza(nodo) { return (nodo && destinoDeMordaza.get(nodo)) || nodo; }
  window.SoloPorUrl.mordazaPara = mordazaPara;
  window.SoloPorUrl.sinMordaza = sinMordaza;

  function asegurarSolo() {
    const estado = window.state;
    if (!estado || typeof window.setChannelSolo !== 'function') return;
    if (!(estado.soloed instanceof Set)) estado.soloed = new Set();
    for (const pista of pistasEnSolo) {
      if (!estado.soloed.has(pista) || !(estado.channels && estado.channels[pista] && estado.channels[pista].solo)) {
        try { window.setChannelSolo(pista, true); } catch (error) { window.RedDeFallos?.avisar(error, 'solo por url'); }
      }
    }
  }

  function pintarAviso() {
    if (!document.body || document.getElementById('aviso-solo-por-url')) return;
    const aviso = document.createElement('div');
    aviso.id = 'aviso-solo-por-url';
    aviso.className = 'sm-flota-encima';   // el modo sencillo esconde los hijos sueltos del body que no la llevan
    aviso.textContent = '🎯 solo: ' + pistasEnSolo.join(' · ');
    aviso.title = 'Abierto desde escucha.html con ?solo=: el resto de pistas calla';
    aviso.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:99999;'
      + 'background:#f5c542;color:#1a1a1a;font:600 13px system-ui,sans-serif;padding:4px 12px;border-radius:999px;'
      + 'box-shadow:0 2px 8px rgba(0,0,0,.35);pointer-events:none';
    document.body.appendChild(aviso);
  }

  setInterval(asegurarSolo, 500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintarAviso);
  else pintarAviso();
})();
