/**
 * DERIVA DE GÉNERO — el género como ESPECTRO, no como caja (horizonte 2 del informe
 * "Sala de escucha", docs/informe-caras-2026-09-09.html).
 * ============================================================================
 * Hoy un tema ES house o ES techno, y el cambio de uno a otro ocurre en la frontera entre
 * canciones. Un set de verdad no funciona así: un tema empieza en un sitio y acaba en otro sin
 * que nadie sepa decir en qué compás cambió. Eso es lo que hace este módulo.
 *
 * LA PIEZA YA ESTABA Y NADIE LA MOVÍA. El motor tiene `autoComposerGenreBlend` (0..1) y una
 * fusión bien montada detrás (genre-fusion): el slider decide la base (<0,5 manda el primario,
 * ≥0,5 el secundario) y la FUERZA de fusión es máxima en el 0,5, donde los dos mundos están
 * presentes. Pero ese valor era FIJO durante toda la canción: la rotación en modo mixto sorteaba
 * un número entre 0,25 y 0,75 y ahí se quedaba. Un espectro con el dial clavado es otra caja.
 *
 * EL VIAJE, ATADO A LA DRAMATURGIA. La deriva no es una rampa ciega: sigue la forma de la
 * canción, y cruza justo donde la fusión suena mejor.
 *   intro/groove  ·  0,18  ·  se reconoce el primario, el otro asoma
 *   build         ·  0,38  ·  empieza a entrar el segundo mundo
 *   peak/drop     ·  0,50  ·  EL CRUCE: los dos a la vez, fusión máxima
 *   break/final   ·  0,50  ·  el alma, entera; la base sigue siendo la misma
 *   outro         ·  0,78  ·  ha decantado: sales por el otro género
 * Y EL RELEVO: si el tema acabó decantado en el secundario (blend ≥ 0,6), ese secundario pasa a
 * ser el PRIMARIO de la canción siguiente — el viaje continúa en vez de rebobinar, que es
 * exactamente lo que hace un DJ cuando el tema al que ha llegado se convierte en el que manda.
 * `relevoPropuesto()` solo SUGIERE: la rotación sigue siendo la única que decide el género, así
 * que no hay dos autoridades sobre el trío de género.
 *
 * NO PISA AL USUARIO. Esta casa ya pagó una vez el bug de la siembra escribiendo encima del
 * fader del usuario. Aquí el módulo solo mueve el blend si el valor vivo es EL QUE ÉL DEJÓ la
 * última vez: si alguien tocó el slider (o lo cambió un modo de firma, o la playlist), la
 * comparación falla, el módulo se retira y no vuelve a tocarlo en toda la canción. Tampoco entra
 * si no hay género secundario.
 *
 * Knobs: window.DERIVA_DE_GENERO = false · DERIVA_SUAVIDAD (0..1, cuánto se acerca por paso,
 * def 0,5 — a 1 salta al objetivo, a 0,2 se arrastra).
 * Diagnóstico: window.DerivaDeGenero.estado().
 */
(function () {
  'use strict';

  // Destino del blend por fase de la canción. El pico es el cruce a propósito.
  const DESTINO_POR_FASE = [
    { patron: /intro/, destino: 0.18 },
    { patron: /build|rise/, destino: 0.38 },
    { patron: /peak|drop|chorus/, destino: 0.50 },
    // LA BASE NO CAMBIA HASTA EL OUTRO (2026-12-27). El break iba a 0,60 y el «final» (el último clímax) a 0,78: por encima
    // de 0,5 el reparto cambia de base, y con ella tempo, patrón y bajo, pero pistas, kit y escritores siguen siendo del
    // primario (relevo-de-mezcla.js). Simulado con house → trance: base trance en el break, house otra vez en la subida y
    // trance en el último pico. En el centro el alma ya está al máximo, que es lo que pedía el break.
    { patron: /break|final/, destino: 0.50 },
    { patron: /outro/, destino: 0.78 },
    { patron: /groove|verse/, destino: 0.26 },
  ];

  let ultimoEscrito = null;    // el valor que dejó este módulo (para detectar mano ajena)
  let retiradoEnCancion = -1;  // canción en la que alguien tocó el slider
  const contadores = { pasos: 0, retiradas: 0 };

  function cancionActual() {
    return Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  }

  function destinoDe(fase) {
    const f = String(fase || '').toLowerCase();
    const encontrado = DESTINO_POR_FASE.find((d) => d.patron.test(f));
    return encontrado ? encontrado.destino : null;
  }

  /**
   * Mueve el blend hacia donde pide la fase. Se llama en cada cambio de fase macro.
   * Devuelve el nuevo valor, o null si no ha tocado nada (y por qué, en `estado()`).
   */
  function alCambiarDeFase(fase) {
    if (window.DERIVA_DE_GENERO === false) return null;
    // Fusión fija su propio reparto (director-de-fusion.js): la base no se le decanta al alma.
    if (window.DirectorDeFusion && window.DirectorDeFusion.dirige()) return null;
    if (window.JamSession && window.JamSession.dirige()) return null;   // la jam lleva su propio viaje
    const st = window.state;
    if (!st) return null;
    const secundario = String(st.autoComposerSecondaryGenre || 'none');
    if (!secundario || secundario === 'none') return null;
    // El alma que invita el timón con un estilo fijado es color, no un viaje: decantarla al 78 % le cambiaría
    // la base al oyente que fijó el estilo (timon.js, alEmpezarCancionSinRotacion).
    if (window.Timon && typeof window.Timon.almaPuesta === 'function' && window.Timon.almaPuesta() === secundario) return null;
    // NO SE CRUZAN MUNDOS QUE SE DESTRUYEN (2026-09-09, el usuario: "techno, hardtechno e
    // industrial parece que se han atiborrado de pasteles"). El filtro de compatibilidad del motor
    // puntúa por TEMPO, así que deja pasar techno × disco — y esta deriva lo agravaba cruzando al
    // 50 % en cada pico y decantando al 78 % en cada salida. Lo duro solo viaja hacia lo duro.
    if (window.CaracterDeGenero && !window.CaracterDeGenero.seLlevanBien(st.autoComposerGenre, secundario)) {
      return null;
    }
    const cancion = cancionActual();
    if (retiradoEnCancion === cancion) return null;
    const vivo = Number(st.autoComposerGenreBlend);
    if (!Number.isFinite(vivo)) return null;
    // ¿Sigue estando el valor que dejamos? Si no, mandó otro y este módulo se aparta.
    // …Y SI NUNCA LO PUSO LA ROTACIÓN, TAMPOCO ES SUYO (2026-11-12, el usuario: «con taller, aunque lo ponga un 3 % o
    // un 5 %, se come casi todo»). Con `ultimoEscrito` a null la comparación se saltaba: el 5 % del deslizador se
    // tomaba por propio y viajaba a 18 → 38 → 50 → 78 % — al 78 % el alma pasaba a BASE y se proponía de primario
    // para la canción siguiente. Medido: techno + taller al 5 %, a los 40 s ya iba por el 15,5 %. Solo viaja el blend
    // que adoptó de la rotación (adoptarBlendDeRotacion); el que puso una mano, una lista o un modo, se respeta.
    if (ultimoEscrito === null || Math.abs(vivo - ultimoEscrito) > 0.001) {
      retiradoEnCancion = cancion;
      contadores.retiradas += 1;
      ultimoEscrito = null;
      return null;
    }
    const destino = destinoDe(fase);
    if (destino === null) return null;
    const suavidad = Number.isFinite(Number(window.DERIVA_SUAVIDAD))
      ? Math.max(0.05, Math.min(1, Number(window.DERIVA_SUAVIDAD))) : 0.5;
    const nuevo = Math.round((vivo + (destino - vivo) * suavidad) * 1000) / 1000;
    if (Math.abs(nuevo - vivo) < 0.005) return null;
    st.autoComposerGenreBlend = nuevo;
    ultimoEscrito = nuevo;
    contadores.pasos += 1;
    // La UI enseña el valor de verdad: un dial que miente es peor que no tenerlo.
    try {
      const slider = document.getElementById('autoComposerGenreBlend');
      const etiqueta = document.getElementById('autoComposerGenreBlendValue');
      if (slider) slider.value = String(nuevo);
      if (etiqueta) etiqueta.textContent = Math.round(nuevo * 100) + '%';
    } catch (e) { window.RedDeFallos?.avisar(e, 'DerivaDeGenero.ui'); }
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('deriva:' + Math.round(nuevo * 100), 'deriva-de-genero', 'genero'); }
    catch (e) { window.RedDeFallos?.avisar(e, 'DerivaDeGenero.traza'); }
    return nuevo;
  }

  /** La rotación acaba de fijar un blend nuevo: es el punto de partida legítimo del viaje. */
  function adoptarBlendDeRotacion(valor) {
    if (!Number.isFinite(Number(valor))) return;
    ultimoEscrito = Number(valor);
    retiradoEnCancion = -1;
  }

  /** El blend lo acaba de poner una mano (el relevo de mezcla al soltar el deslizador): no es de la deriva y no viaja. */
  function respetarLaMano() {
    ultimoEscrito = null;
  }

  /**
   * A quién le toca mandar en la canción siguiente. Devuelve el secundario actual si el viaje
   * llegó a decantar, o null. Solo es una SUGERENCIA para la rotación: ni escribe el género ni
   * lo reserva — el trío de género tiene un único dueño y no es este módulo.
   */
  function relevoPropuesto() {
    if (window.DERIVA_DE_GENERO === false) return null;
    if (window.DirectorDeFusion && window.DirectorDeFusion.dirige()) return null;
    if (window.JamSession && window.JamSession.dirige()) return null;   // la jam lleva su propio viaje
    const st = window.state || {};
    const secundario = String(st.autoComposerSecondaryGenre || 'none');
    if (!secundario || secundario === 'none') return null;
    if (window.Timon && typeof window.Timon.almaPuesta === 'function' && window.Timon.almaPuesta() === secundario) return null;
    if (window.CaracterDeGenero && !window.CaracterDeGenero.seLlevanBien(st.autoComposerGenre, secundario)) {
      return null;   // ni deriva ni relevo: un techno no le pasa el mando a un soul
    }
    const umbral = Number.isFinite(Number(window.DERIVA_RELEVO_MIN))
      ? Math.max(0.5, Math.min(1, Number(window.DERIVA_RELEVO_MIN))) : 0.6;
    return (Number(st.autoComposerGenreBlend) || 0) >= umbral ? secundario : null;
  }

  function estado() {
    const st = window.state || {};
    return Object.assign({
      activo: window.DERIVA_DE_GENERO !== false,
      primario: String(st.autoComposerGenre || ''),
      secundario: String(st.autoComposerSecondaryGenre || 'none'),
      blendVivo: Number(st.autoComposerGenreBlend) || 0,
      destinoDeLaFase: destinoDe(st.autoComposerMacroPhase),
      relevoPropuesto: relevoPropuesto(),
      retirado: retiradoEnCancion === cancionActual(),
    }, contadores);
  }

  function resumen() {
    const e = estado();
    if (e.secundario === 'none' || !e.activo) return null;
    return 'deriva · ' + e.primario + ' → ' + e.secundario + ' · ' + Math.round(e.blendVivo * 100) + '%'
      + (e.retirado ? ' (retirada: manda el usuario)' : '');
  }

  window.DerivaDeGenero = { alCambiarDeFase, adoptarBlendDeRotacion, respetarLaMano, relevoPropuesto, estado, resumen, DESTINO_POR_FASE };
})();
