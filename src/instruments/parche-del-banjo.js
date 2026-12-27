/*
 * EL PARCHE DEL BANJO (2026-10-15, el usuario en celta: «el banjo suena un poco sucio? le falta brillo?» y «si le
 * subo el filtro me suena más limpio»).
 *
 * El banco `banjo` es ganjo (CC0): un SX de SEIS cuerdas («guitjo»), no un banjo tenor ni uno de cinco. Medido en
 * las muestras crudas (los 150 ms del ataque, notas 50-68, las que tocan celta y country): centroide 350-550 Hz y la
 * zona 2,5-5 kHz a −30/−40 dB del total. Un banjo de verdad brilla justo ahí —es el PARCHE, una membrana tensa que
 * radia los armónicos altos de la púa—; la muestra del FluidR3 en la misma altura deja esa zona a −17. Encima, las
 * otras cuerdas al aire del guitjo resuenan por simpatía (en la muestra de Re4 suenan también La, Sol y Fa#) y
 * embarran los medios-graves: lo «sucio».
 *
 * Grabado en celta (banjo-reel) el banjo salía con el mismo reparto que la muestra cruda: el motor no lo oscurecía,
 * le faltaba de origen. Grabado con esta cadena (misma semilla), 1-2,5 kHz pasa de −18 a −14 y 2,5-5 kHz de −32 a
 * −24,5 del total, la mitad del camino hacia la referencia sin sacar a la luz el siseo de la toma:
 *   · paso alto 170 Hz — el retumbe de la caja y las cuerdas graves que resuenan solas (la nota más grave que toca
 *     el banjo aquí es Re3, 147 Hz: su fundamental pierde poco y el oído la reconstruye con los armónicos);
 *   · valle −4 dB en 420 Hz — la «caja de cartón» donde se amontona la resonancia simpática;
 *   · colina +7 dB en 2,4 kHz — el parche;
 *   · estante +8 dB desde 4,5 kHz — el chasquido metálico de la púa en la cuerda de acero.
 *
 * Knobs: BANJO_PARCHE = false lo apaga (A/B) · BANJO_PARCHE_MUL escala las tres ganancias (def 1, 0-1,6) ·
 * BANJO_PARCHE_NIVEL_DB, la compensación de nivel (def 6 en celta, 0 fuera).
 */
(function () {
  'use strict';

  function limitar(valor, minimo, maximo) {
    return Math.max(minimo, Math.min(maximo, valor));
  }

  function parcheActivo({ banco, esApoyo }) {
    return window.BANJO_PARCHE !== false && !esApoyo && String(banco || '') === 'banjo';
  }

  function conectarParche(contexto, filtro, salida, nodosDeLaVoz) {
    const escala = Number.isFinite(Number(window.BANJO_PARCHE_MUL)) ? limitar(Number(window.BANJO_PARCHE_MUL), 0, 1.6) : 1;
    const sinRetumbe = contexto.createBiquadFilter();
    sinRetumbe.type = 'highpass';
    sinRetumbe.frequency.value = 170;
    sinRetumbe.Q.value = 0.7;
    const sinCaja = contexto.createBiquadFilter();
    sinCaja.type = 'peaking';
    sinCaja.frequency.value = 420;
    sinCaja.Q.value = 1.0;
    sinCaja.gain.value = -4 * escala;
    const parche = contexto.createBiquadFilter();
    parche.type = 'peaking';
    parche.frequency.value = 2400;
    parche.Q.value = 0.9;
    parche.gain.value = 7 * escala;
    const pua = contexto.createBiquadFilter();
    pua.type = 'highshelf';
    pua.frequency.value = 4500;
    pua.gain.value = 8 * escala;
    // EL NIVEL QUE PONÍA LA CADENA DE LA ELÉCTRICA. Por la salida directa el banjo salía 3,3 dB más bajo en total y
    // 6,4 dB en 300 Hz-6 kHz (medido en banjo-reel, misma semilla): el bus de guitarra le sumaba ganancia y
    // armónicos de saturación justo en los medios. Sin compensar, «limpio» se oiría como «lejos». Con +4,5 dB seguía
    // 1,5 dB (banjo-reel) y 3,6 dB (rasgueo del reel) por debajo en sonoridad ponderada K: +6. SOLO EN CELTA: en
    // country (bluegrass) la cadena vieja no le daba ganancia y con +6 el banjo salía 5,6 dB más fuerte que antes —
    // allí el cambio es de timbre, no de balance.
    const nivel = contexto.createGain();
    const enCelta = String((window.state || {}).autoComposerGenre || '').toLowerCase() === 'celtic';
    const nivelDb = Number.isFinite(Number(window.BANJO_PARCHE_NIVEL_DB)) ? limitar(Number(window.BANJO_PARCHE_NIVEL_DB), -6, 9) : (enCelta ? 6 : 0);
    nivel.gain.value = Math.pow(10, nivelDb / 20);
    filtro.connect(sinRetumbe);
    sinRetumbe.connect(sinCaja);
    sinCaja.connect(parche);
    parche.connect(pua);
    pua.connect(nivel);
    nivel.connect(salida);
    nodosDeLaVoz.push(sinRetumbe, sinCaja, parche, pua, nivel);
  }

  window.ParcheDelBanjo = Object.freeze({ parcheActivo, conectarParche });
})();
