/**
 * MEZCLA DE LA RADIO — el 🎨 de la radio: cada canción suma un segundo género (2026-10-29).
 * ============================================================================
 * El usuario: «añadir en la radio la opción de mezclar géneros» (en la mesa es «🎨 Combinar»). Combinar
 * no se puede encender tal cual en la radio: depende del desplegable de la mesa y cambia el género
 * PRINCIPAL por su cuenta, mientras la radio lleva su propio carril de géneros (lista, salto en caliente,
 * precarga ANTES de componer: lo que entra sin muestras sale mudo en un render offline).
 *
 * Aquí el principal lo sigue eligiendo la radio. Lo que se suma es un ALMA del mezclador por papeles
 * (state.autoComposerSecondaryGenre + autoComposerGenreBlend), elegida en cada canción con los criterios
 * de Combinar y del timón: compatibilidad ≥ 0,4 (getGenreBlendCompatibility), «lo duro solo con lo duro»
 * (CaracterDeGenero.seLlevanBien), sin repetir las tres últimas. Blend 0,2-0,4 = cantidad 0,4-0,8 del
 * reparto: de la escala y la progresión del alma hasta su voz cantando encima.
 *
 * Las muestras: solo entra un alma que suene YA (electrónica = sintes, o con todos sus bancos en caché). Cada
 * canción se precarga en segundo plano otra candidata (no en móvil: memoria), y así el surtido crece.
 *
 * El interruptor lo guarda la interfaz (radio-panel-ui.js): el motor no toca el almacenamiento.
 *
 *   window.MezclaDeLaRadio = { activa, activar, alEmpezarCancion, alCambiarDeGenero }
 */
(function () {
  'use strict';

  const COMPATIBILIDAD_MINIMA = 0.4;
  const BLEND_MINIMO = 0.2;
  const BLEND_MAXIMO = 0.4;
  const MEMORIA_DE_ALMAS = 3;
  const GENEROS_QUE_NO_MEZCLAN = ['mixed', 'auto', 'fusion', 'sueno', 'orbita', 'ingravidez', 'palimpsesto', 'palimpsesto-hard', 'taller', 'asia', 'dub'];
  const almasRecientes = [];
  let encendida = false;
  let almaPuesta = null;

  function bancosDe(genero) {
    return typeof window.bancosQueNecesitaElGenero === 'function' ? window.bancosQueNecesitaElGenero(genero) : [];
  }
  function suenaYa(genero) {
    if (typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genero)) return true;
    const bancos = bancosDe(genero);
    return typeof window.isBankCached === 'function' && bancos.every((banco) => window.isBankCached(banco));
  }
  function esMovil() {
    return window.__NGM_REAL_MOBILE === true || !!window.IS_MOBILE_DEVICE;
  }

  function candidatas(base) {
    const catalogo = (window.AUTO_COMPOSER_ALL_GENRES || []).filter((genero) => genero !== base && !GENEROS_QUE_NO_MEZCLAN.includes(genero));
    const honestas = typeof window.filterGenresForHonestMode === 'function' ? window.filterGenresForHonestMode(catalogo) : catalogo;
    return honestas.filter((genero) => (typeof window.getGenreBlendCompatibility !== 'function'
      || window.getGenreBlendCompatibility(base, genero) >= COMPATIBILIDAD_MINIMA)
      && (!window.CaracterDeGenero || typeof window.CaracterDeGenero.seLlevanBien !== 'function'
        || window.CaracterDeGenero.seLlevanBien(base, genero)));
  }

  function aplicarMezcla() {
    try { if (typeof window.applyBlendedGenreSettings === 'function') window.applyBlendedGenreSettings(); } catch (error) { window.RedDeFallos?.avisar(error, 'MezclaDeLaRadio.aplicar'); }
  }

  function quitarAlma() {
    const estado = window.state;
    const puesta = almaPuesta;
    almaPuesta = null;
    if (!estado || !puesta || estado.autoComposerSecondaryGenre !== puesta) return;
    estado.autoComposerSecondaryGenre = 'none';
    estado.autoComposerGenreBlend = 0;
    aplicarMezcla();
  }

  /** Pone un alma para `genero` (o la quita si no hay ninguna que suene ya). Devuelve el alma o null. */
  function ponerAlmaPara(genero) {
    const estado = window.state;
    const base = String(genero || '').toLowerCase();
    if (!estado || !base || GENEROS_QUE_NO_MEZCLAN.includes(base)) { quitarAlma(); return null; }
    const todas = candidatas(base);
    const listas = todas.filter(suenaYa);
    const frescas = listas.filter((genero) => !almasRecientes.includes(genero));
    const surtido = frescas.length ? frescas : listas;
    // El surtido crece: una candidata más, en segundo plano, para alguna canción siguiente.
    const porCargar = todas.filter((genero) => !suenaYa(genero));
    if (!esMovil() && porCargar.length && typeof window.preloadInstrumentBanks === 'function') {
      try { const promesa = window.preloadInstrumentBanks(bancosDe(window.Barajar.mezclar(porCargar)[0])); if (promesa && promesa.catch) promesa.catch(() => {}); } catch (error) { window.RedDeFallos?.avisar(error, 'MezclaDeLaRadio.precarga'); }
    }
    if (!surtido.length) { quitarAlma(); return null; }
    const alma = window.Barajar.mezclar(surtido)[0];
    almaPuesta = alma;
    almasRecientes.unshift(alma);
    almasRecientes.length = Math.min(almasRecientes.length, MEMORIA_DE_ALMAS);
    estado.autoComposerSecondaryGenre = alma;
    estado.autoComposerGenreBlend = Math.round((BLEND_MINIMO + Math.random() * (BLEND_MAXIMO - BLEND_MINIMO)) * 1000) / 1000;
    aplicarMezcla();
    return alma;
  }

  /** Frontera de canción (run-bar, antes del reroll: la escala y la voz del alma entran en él). true = la puso la radio. */
  function alEmpezarCancion() {
    if (!encendida || !window.RadioEstado || !window.RadioEstado.activo) return false;
    const secundario = String((window.state || {}).autoComposerSecondaryGenre || 'none');
    if (secundario !== 'none' && secundario !== almaPuesta) return false;   // la puso otro: no se toca
    ponerAlmaPara((window.state || {}).autoComposerGenre);
    return true;
  }

  /** La radio cambia de género (lista o salto en caliente): el alma vieja era del género viejo. */
  function alCambiarDeGenero(genero) {
    if (!encendida) return;
    ponerAlmaPara(genero);
  }

  function activar(siONo) {
    encendida = !!siONo;
    if (!encendida) quitarAlma();
    else if (window.RadioEstado && window.RadioEstado.activo) ponerAlmaPara((window.state || {}).autoComposerGenre);
    return encendida;
  }

  window.MezclaDeLaRadio = { activa: () => encendida, activar, alEmpezarCancion, alCambiarDeGenero, almaPuesta: () => almaPuesta };
})();
