/**
 * ECO DE CLUB — el eco sale del máster y entra en el lead y las secuencias (2026-10-15).
 * ============================================================================
 * Usuario sobre techno, trance y edm: «van mejorando, pero ¿aún les falta algo?» (antes: «rústicos,
 * rudimentarios, sosos»). Medido en directo en trance a 139,7 BPM: el delay de create-audio-graph (`delayNode`)
 * cuelga de la salida del máster, después del fuzz, así que repite LA MEZCLA ENTERA —bombo y bajo incluidos—
 * con un tiempo FIJO de 0,24 s (la corchea a ese tempo dura 0,215 s: cada eco cae ~25 ms tarde) y a un wet de
 * 0,30. Cada golpe arrastra una copia borrosa fuera de rejilla. En folk ya se cazó («emborronaba la corriente
 * de corcheas», auto-composer-genre-extensions: delayMix 0,06); en el club seguía a 0,30. En un estudio el eco
 * nunca va en el bus del máster ni sobre el bombo.
 *
 * Y al revés: el eco que sí es idioma —la corchea con puntillo detrás del lead y del arpegio de trance— no
 * existía, porque los canales melódicos (trigger-one-shot) no tienen envío de delay; el THROW de production-fx
 * solo alcanza a pistas de batería. El bus de envío (`fxDelayInput` → `fxDelayNode`) ya está a tempo: space-motion
 * lo ancla en ping-pong a corchea con puntillo.
 *
 * Dos asas:
 *   · `cablearMaster(ctx, delayWet, salida)`: una ganancia (con su paso alto) entre `delayWet` y la salida. Por compás se cierra en los géneros de
 *     la tabla. Una puerta y no tocar `delayMix`: ese valor lo escriben cuatro sitios (reroll, apply-genre-
 *     immediate, apply-mix-enhancements, el reactor) y pelearse con ellos es «toco y no cambia nada».
 *   · `montarEnvio(ctx, pista, fader)`: desde el fader del canal melódico (post-fader: el eco sigue al volumen),
 *     paso alto a 300 Hz (el eco no lleva graves que embarren el bombo) → bus de delay. A cero salvo en la tabla.
 *
 * Knobs: window.ECO_FUERA_DEL_MASTER = false (vuelve el eco del máster en todos) · ECO_FUERA_DEL_MASTER_HOUSE_GOA ·
 *        ECO_FUERA_DEL_MASTER_CATALOGO (el resto del catálogo) · window.ECO_EN_LAS_SECUENCIAS = false.
 */
(function () {
  'use strict';

  // Géneros donde el eco del máster se cierra, cada fila con el knob que la devuelve (además del general).
  // HOUSE Y GOA (2026-10-15, petición del usuario vía la sesión de goa): el mismo eco fijo de 0,24 s sobre su mezcla
  // entera. Knob propio para su A/B: window.ECO_FUERA_DEL_MASTER_HOUSE_GOA = false.
  const SIN_ECO_DE_MASTER = {
    techno: null, trance: null, edm: null,
    house: 'ECO_FUERA_DEL_MASTER_HOUSE_GOA', goa: 'ECO_FUERA_DEL_MASTER_HOUSE_GOA',
  };
  // TODO EL CATÁLOGO (2026-10-15, usuario: «sigue con el eco en todo el catálogo»). 55 géneros llevaban el mismo eco
  // fijo con delayMix 0,08-0,28: rock, pop, jazz, funk, salsa… cada golpe con su copia fuera de tempo. Se cierra
  // en todos MENOS donde la cola ES el idioma:
  //   · la cultura dub (reggae, raggamuffin, asiandub): el eco del sound system es el género —reroll lo sube adrede
  //     en las caras dub—. Ahí lo que tocaría es ponerlo a tempo, no quitarlo: otra tanda.
  //   · lo que no tiene pulso que emborronar (ambient, newage, ingravidez, y los modos sueño y órbita): su lavado
  //     de colas es el efecto buscado.
  // Knob propio para el A/B de este paso: window.ECO_FUERA_DEL_MASTER_CATALOGO = false.
  const CON_ECO_DE_MASTER = new Set(['reggae', 'raggamuffin', 'asiandub', 'ambient', 'newage', 'ingravidez', 'sueno', 'orbita']);
  // LA ÁRABE TAMBIÉN LO CONSERVA (2026-10-16, medido con la vara CLAP «¿suena a su género?», saba, semilla 11). Al
  // cerrarse el eco en el catálogo la árabe cayó de 0,51 a 0,36 —el p10 de la música árabe real es 0,32: casi fuera—,
  // y con el eco devuelto vuelve a 0,44 (bisect de 572 commits: el primer mal es la fusión que trajo este cierre). En
  // el resto apenas cambia (pop, blues, punk, funk, hiphop: +0,01 a +0,04): allí el cierre se queda. La producción
  // árabe vive en la cola del espacio, como el dub. Knob: window.ECO_ARABE_COMO_EL_CATALOGO = true (se cierra también).
  const conservaElEco = (genero) => CON_ECO_DE_MASTER.has(genero)
    || (genero === 'arabic' && window.ECO_ARABE_COMO_EL_CATALOGO !== true);
  function ecoDelMasterCerrado(genero) {
    if (window.ECO_FUERA_DEL_MASTER === false) return false;
    if (genero in SIN_ECO_DE_MASTER) {
      const knobPropio = SIN_ECO_DE_MASTER[genero];
      return !(knobPropio && window[knobPropio] === false);
    }
    const estado = window.state || {};
    if (!genero || conservaElEco(genero) || estado.autoComposerSuenoMode || estado.autoComposerOrbitaMode) return false;
    return window.ECO_FUERA_DEL_MASTER_CATALOGO !== false;
  }
  // Cuánto del lead y las secuencias va al eco a tempo. Trance vive de él; edm algo menos; techno es seco y solo
  // la secuencia de su `instrument` (el golpe FM) deja un rastro.
  // Medido en directo (trance, build): con 0,24/0,20/0,12 el bus de eco pasaba de −69 a −40 dB, ~22 dB bajo el lead:
  // se intuía más que se oía. Un punto más: el eco con puntillo del trance se tiene que poder seguir.
  const ENVIO_POR_GENERO = {
    trance: { lead: 0.32, arp: 0.26, instrument: 0.14 },
    edm: { lead: 0.22, arp: 0.16, chords: 0.08 },
    techno: { instrument: 0.08 },
  };
  const PISTAS_CON_ENVIO = new Set(['lead', 'arp', 'instrument', 'chords', 'synth_stab']);
  // LA CARTA DE LA CANCIÓN (altavoz-y-phaser.js, tratamientoDeLaCancion): la canción que saca «eco» manda su solista y sus
  // secuencias al eco a tempo aunque su género no lo lleve de serie. A la altura del trance, que es donde se llega a oír
  // (con un tercio menos «se intuía más que se oía», medido el 10-15); los acordes, poco: el eco es de lo que se mueve.
  const ENVIO_DE_LA_CARTA = { lead: 0.32, arp: 0.26, instrument: 0.22, synth_stab: 0.2, chords: 0.08 };
  const FUNDIDO_S = 0.4;

  const porContexto = new WeakMap();   // ctx → { puerta, envios: { pista: GainNode } }
  function estadoDe(ctx) {
    let estado = porContexto.get(ctx);
    if (!estado) { estado = { puerta: null, envios: {} }; porContexto.set(ctx, estado); }
    return estado;
  }

  // EL ECO DUB, A TEMPO Y SIN GRAVES (2026-10-15, usuario: «dale» al punto 2). En reggae, raggamuffin y asiandub
  // el eco del máster se queda —es el género—, pero seguía fijo a 0,24 s (fuera de tempo) y repitiendo el bombo y el
  // bajo. Un dub de verdad manda al eco la caja, el skank y la voz, no el grave, y el eco cae en la rejilla. Aquí: el
  // tiempo del delay a la figura más larga que quepa en su máximo de 0,45 s (corchea con puntillo, si no corchea,
  // si no semicorchea) y un paso alto a 250 Hz en la salida del eco (fuera del bucle: las repeticiones conservan su
  // timbre, solo se quedan sin grave). En el resto de géneros con eco abierto el paso alto queda a 20 Hz (transparente).
  // `delayNode` es un global léxico de create-audio-graph y nadie más escribe su tiempo. Knob: ECO_DUB_A_TEMPO = false.
  const ECO_DUB = new Set(['reggae', 'raggamuffin', 'asiandub', 'trance']);   // trance (11-02): sin él, aquí se volvía a 0,24 s cada compás y su eco a puntillo no llegaba a oírse
  const MAXIMO_DEL_DELAY_S = 0.44;          // createDelay(0.45) en create-audio-graph
  const TIEMPO_DE_SIEMPRE_S = 0.24;
  const FIGURAS_EN_PULSOS = [0.75, 0.5, 0.25];

  // Cuelga la puerta (y su paso alto) entre la salida del eco del máster y el bus de salida.
  function cablearMaster(ctx, salidaDelEco, destino) {
    if (!ctx || !salidaDelEco || !destino) return false;
    try {
      const estado = estadoDe(ctx);
      if (!estado.puerta) {
        estado.pasoAlto = ctx.createBiquadFilter();
        estado.pasoAlto.type = 'highpass'; estado.pasoAlto.frequency.value = 20; estado.pasoAlto.Q.value = 0.7;
        estado.puerta = ctx.createGain(); estado.puerta.gain.value = 1;
        estado.pasoAlto.connect(estado.puerta);
      }
      // Fuera del `if`: si el grafo se rehace en el mismo contexto, la puerta se engancha también a la salida nueva.
      estado.puerta.connect(destino);
      salidaDelEco.connect(estado.pasoAlto);
      return true;
    } catch (error) { window.RedDeFallos?.avisar(error, 'eco de club: puerta del máster'); return false; }
  }

  function tiempoDelEcoDub(bpm) {
    const pulso = 60 / Math.max(40, Math.min(220, Number(bpm) || 90));
    for (const figura of FIGURAS_EN_PULSOS) if (pulso * figura <= MAXIMO_DEL_DELAY_S) return pulso * figura;
    return TIEMPO_DE_SIEMPRE_S;
  }

  function ajustarEcoDub(ctx, estado, genero) {
    const dubATempo = window.ECO_DUB_A_TEMPO !== false && ECO_DUB.has(genero);
    if (estado.pasoAlto) estado.pasoAlto.frequency.setTargetAtTime(dubATempo ? 250 : 20, (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), FUNDIDO_S);
    const nodoDelEco = (typeof delayNode !== 'undefined') ? delayNode : null;   // eslint-disable-line no-undef
    if (!nodoDelEco) return;
    const objetivo = dubATempo ? tiempoDelEcoDub(window.state?.bpm) : TIEMPO_DE_SIEMPRE_S;
    // Rampa lenta: el glide del tiempo de un eco suena a cinta, no a clic.
    if (Math.abs(nodoDelEco.delayTime.value - objetivo) > 0.002) nodoDelEco.delayTime.setTargetAtTime(objetivo, (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), 0.15);
  }

  function montarEnvio(ctx, pista, fader) {
    const nombre = String(pista || '').toLowerCase();
    if (!ctx || !fader || !PISTAS_CON_ENVIO.has(nombre)) return null;
    // El bus de delay es un global léxico de create-audio-graph (no cuelga de window).
    const busDelEco = (typeof fxDelayInput !== 'undefined') ? fxDelayInput : null;   // eslint-disable-line no-undef
    if (!busDelEco) return null;
    try {
      const estado = estadoDe(ctx);
      if (estado.envios[nombre]) return estado.envios[nombre];
      const envio = ctx.createGain();
      envio.gain.value = 0;
      const pasoAlto = ctx.createBiquadFilter();
      pasoAlto.type = 'highpass'; pasoAlto.frequency.value = 300; pasoAlto.Q.value = 0.7;
      fader.connect(envio);
      envio.connect(pasoAlto);
      pasoAlto.connect(busDelEco);
      estado.envios[nombre] = envio;
      return envio;
    } catch (error) { window.RedDeFallos?.avisar(error, 'eco de club: envío'); return null; }
  }

  // Por compás desde run-bar.
  function actualizarPorCompas() {
    window.EcoDeCinta?.actualizarPorCompas();   // la cinta en la vuelta del eco, solo en el dub (eco-de-cinta.js)
    const ctx = window.audioCtx;
    const estado = ctx && porContexto.get(ctx);
    if (!estado) return;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (estado.puerta) {
      const cerrada = ecoDelMasterCerrado(genero);
      estado.puerta.gain.setTargetAtTime(cerrada ? 0 : 1, (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), FUNDIDO_S);
      ajustarEcoDub(ctx, estado, genero);
    }
    const tabla = window.ECO_EN_LAS_SECUENCIAS !== false ? (ENVIO_POR_GENERO[genero] || {}) : {};
    const deLaCarta = window.ECO_EN_LAS_SECUENCIAS !== false && window.AltavozYPhaser?.laCancionLleva?.('eco', genero) ? ENVIO_DE_LA_CARTA : {};
    for (const [pista, envio] of Object.entries(estado.envios)) {
      envio.gain.setTargetAtTime(Math.max(Number(tabla[pista]) || 0, Number(deLaCarta[pista]) || 0) * (window.ArcoDeEspacio?.trance?.multiplicadorDeEco() ?? 1), (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime), FUNDIDO_S);
    }
  }

  // Lanza una pista al eco un instante: la nota se va en repeticiones y el resto sigue como estaba.
  function lanzar(pista, cuando, segundos) {
    const envio = window.audioCtx && porContexto.get(window.audioCtx)?.envios[pista];
    if (!envio) return false;
    const antes = envio.gain.value;
    envio.gain.setValueAtTime(Math.max(antes, 0.85), cuando);
    envio.gain.setValueAtTime(antes, cuando + segundos);
    return true;
  }

  function estado() {
    const ctx = window.audioCtx;
    const delContexto = ctx && porContexto.get(ctx);
    if (!delContexto) return null;
    const nodoDelEco = (typeof delayNode !== 'undefined') ? delayNode : null;   // eslint-disable-line no-undef
    return {
      puertaDelMaster: delContexto.puerta ? delContexto.puerta.gain.value : null,
      pasoAltoDelEco: delContexto.pasoAlto ? Math.round(delContexto.pasoAlto.frequency.value) : null,
      tiempoDelEco: nodoDelEco ? +nodoDelEco.delayTime.value.toFixed(3) : null,
      envios: Object.fromEntries(Object.entries(delContexto.envios).map(([pista, envio]) => [pista, envio.gain.value])),
    };
  }

  window.EcoDeClub = { cablearMaster, montarEnvio, actualizarPorCompas, lanzar, estado };
})();
