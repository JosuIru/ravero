/**
 * MANDO MÓVIL — LO QUE SUENA EN LA RADIO, COMPÁS A COMPÁS (2026-11-15)
 * ====================================================================
 * El usuario: «¿hay cosas que aún no funcionan bien en el mando para radio móvil?». La radio renderiza por delante
 * (medido: de 26 a 49 s, hasta 32 compases) y el estado del motor es el del trozo que se RENDERIZA: el móvil recibía
 * el compás, la sección y el acorde de muy por delante, y la guitarra, el bajo y el omnichord tocaban «el acorde que
 * suena» de otro momento de la canción.
 *
 *   · fotoMusical(): lo musical del motor AHORA (sección, género, cara, tempo, escala, acorde, octava, compás). Al
 *     renderizar cada compás, la radio la guarda (render-ahead-probe.js) y, al programar el trozo, la pone en su
 *     línea de tiempo con la hora a la que sonará (RadioEstado.lineaDeTiempo).
 *   · loQueSuena(): la foto del compás que SUENA ahora en la radio, con su `fase`; sin radio, null (manda el motor).
 *
 * Lo leen el estado que se manda al móvil (mando-puente.js), el acorde de los instrumentos (MandoMovil.voz.acorde,
 * mando-voz.js) y su escala (MandoInstrumento.escalaViva, mando-instrumento.js). Prueba: npm run validate:mando:radio.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  function fotoMusical() {
    const st = typeof state !== 'undefined' ? state : {};
    const voz = window.MandoMovil && window.MandoMovil.voz;
    let acorde = voz && typeof voz.acordeDelMotor === 'function' ? voz.acordeDelMotor() : null;
    if (!acorde && voz && typeof voz.notasDelRobot === 'function') {
      // Sin banda que publique el acorde, el de reposo de la tonalidad (como acordeQueTocanLosDelMovil del puente).
      try {
        const reposo = voz.notasDelRobot().slice(0, -1).map((nota) => ((nota % 12) + 12) % 12);
        acorde = reposo.length >= 2 ? reposo : null;
      } catch (error) {
        window.RedDeFallos?.anotar?.(error, 'la foto musical: sin tonalidad aún');
        acorde = null;
      }
    }
    const instrumento = window.MandoInstrumento;
    const receta = st.autoComposerSongRecipe;
    return {
      seccion: st.arrangementSectionName || st.autoComposerBandSection || null,
      genero: ((typeof window.generoALaVista === 'function') ? window.generoALaVista(st.autoComposerGenre) : st.autoComposerGenre) || 'mixed', // sueño/órbita/palimpsesto hard, no su tronco (20-11)
      cara: (receta && receta.genre === st.autoComposerGenre) ? String(receta.name || receta.subgenre || '') || null : null,
      bpm: Math.round(Number(st.bpm) || 0) || null,
      escala: instrumento && typeof instrumento.escalaDelMotor === 'function' ? instrumento.escalaDelMotor() : null,
      acorde,
      octava: Number.isFinite(Number(st.instrumentOctave)) ? Number(st.instrumentOctave) : 3,
      sonidos: window.MandoMovil && window.MandoMovil.sonidos ? window.MandoMovil.sonidos.deLaCancion() : null,   // los instrumentos de esta canción (mando-sonidos.js, 26-12)
      compas: window.RadioEstado ? Math.floor((Number(window.RadioEstado.pasoGlobal) || 0) / (Number(window.STEPS) || 16)) : 0,
    };
  }

  function loQueSuena() {
    const p = window.MandoMovil;
    const donde = p && typeof p.dondeSuena === 'function' ? p.dondeSuena() : null;
    const linea = window.RadioEstado && window.RadioEstado.lineaDeTiempo;
    if (!donde || !donde.enRadio || !donde.ctx || !Array.isArray(linea) || !linea.length) return null;
    const ahora = donde.ctx.currentTime;
    let elegida = null;
    for (const compas of linea) {
      if (compas.desde <= ahora + 0.005) elegida = compas;
      else break;
    }
    if (!elegida) return null;
    const largo = (Number(elegida.paso) || 0) * (Number(window.STEPS) || 16);
    return Object.assign({}, elegida, { fase: largo > 0 ? Math.max(0, Math.min(0.999, (ahora - elegida.desde) / largo)) : null });
  }

  function iniciar() {
    const p = window.MandoMovil;
    if (!p) return;
    p.fotoMusical = fotoMusical;
    p.loQueSuena = loQueSuena;
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
