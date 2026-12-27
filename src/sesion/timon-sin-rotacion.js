/**
 * EL TIMÓN SIN ROTACIÓN — orgánico y sorpresa cuando el género no cambia (2026-10-20, «hazlo»).
 * ============================================================================
 * Con un estilo fijado (o en un género que no rota: banda, celta, balcánico) orgánico y sorpresa no tenían
 * dónde actuar. Ahora, en cada frontera de canción, piden un segundo género como ALMA del mezclador por
 * papeles (RepartoDePapeles) a nivel «color» o «escala»: entra la capa de pad/arpegio de ese género y su
 * escala (y su progresión, con el eje a tope), pero la BASE —batería, bajo, tempo, máster— sigue siendo
 * el estilo que eligió el oyente, y nunca llega a «voz». El house con el orgánico arriba se viste de
 * soul o de funk; el rock con la máquina arriba lleva un arpegio de synthwave. La sorpresa invita, a
 * veces, a un género que no es vecino del estilo. La deriva no lo mueve ni lo releva (deriva-de-genero).
 * Una mezcla que puso otro (el oyente con «Mezclar con», Combinar, fusión) no se toca.
 * Knob: window.TIMON_SIN_ROTACION = false.
 *
 * Extiende window.Timon (sin global propio): almaPedida, alEmpezarCancionSinRotacion, retirarAlma, almaPuesta,
 * ordenarParaCombinar, compatibilidadParaCombinar. Carga después de timon.js.
 */
(function () {
  'use strict';
  const Timon = window.Timon;
  if (!Timon) return;
  const NEUTRO = 0.5;
  const { leer, activo, elegirConPeso, pesoDeGenero, familiaDeGenero, ejeNeutro } = Timon;

  const INCLINACION_QUE_INVITA = 0.15;     // el orgánico por encima de 0,65 o por debajo de 0,35
  const COMPATIBILIDAD_DEL_ALMA = 0.4;     // la de applyMixedModeRemix (tempo y mundo cercanos)
  const COMPATIBILIDAD_DE_LA_SORPRESA = 0.25;
  const MEMORIA_DE_ALMAS = 3;
  // Cantidad de alma del reparto (RepartoDePapeles.NIVELES): color desde 0,15, escala desde 0,30, voz desde 0,50.
  // El timón nunca llega a voz: la melodía principal sigue siendo del estilo que se fijó.
  const CANTIDAD_DE_COLOR = 0.18;
  const CANTIDAD_TOPE = 0.42;
  const GENEROS_QUE_NO_SON_ALMA = ['mixed', 'auto', 'fusion', 'sueno', 'orbita', 'ingravidez', 'palimpsesto', 'palimpsesto-hard', 'taller', 'asia', 'dub'];
  let almaPuesta = null;
  let vetadaPorElOyente = false;   // el oyente quitó el alma del timón: no se invita otra hasta mover el timón
  const almasRecientes = [];
  const EJES_QUE_INVITAN = ['organico', 'sorpresa'];
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    // Solo levanta el veto quien mueve lo que invita, y solo si es el oyente: el empuje de la sala y la energía
    // disparan el mismo evento y le devolvían la mezcla a quien acababa de quitarla.
    document.addEventListener('ravero:timon', (evento) => {
      const detalle = (evento && evento.detail) || {};
      if (!detalle.publico && EJES_QUE_INVITAN.includes(detalle.eje)) vetadaPorElOyente = false;
    });
  }

  function generosQuePuedenSerAlma(base) {
    const catalogo = (window.AUTO_COMPOSER_ALL_GENRES || []).filter((genero) => genero !== base && !GENEROS_QUE_NO_SON_ALMA.includes(genero));
    const disponibles = typeof window.filterGenresForHonestMode === 'function' ? window.filterGenresForHonestMode(catalogo) : catalogo;
    // Lo duro solo admite lo duro (caracter-de-genero): un techno no se viste de soul.
    return disponibles.filter((genero) => !window.CaracterDeGenero || typeof window.CaracterDeGenero.seLlevanBien !== 'function'
      || window.CaracterDeGenero.seLlevanBien(base, genero));
  }
  function compatibilidadCon(base, genero) {
    return typeof window.getGenreBlendCompatibility === 'function' ? window.getGenreBlendCompatibility(base, genero) : 0.5;
  }

  /** Qué alma pide el timón para una canción de `genero` que no rota: { alma, cantidad, porque } o null.
   *  `cantidad` es la del reparto (color o escala, nunca voz); el blend es su mitad. Con los ejes en el centro
   *  no tira ningún dado. */
  function almaPedida(genero, azar = Math.random) {
    if (!activo() || window.TIMON_SIN_ROTACION === false) return null;
    const base = String(genero || '').toLowerCase();
    if (!base || GENEROS_QUE_NO_SON_ALMA.includes(base)) return null;
    const elegirFresca = (lista, pesoDe) => {
      const frescas = lista.filter((candidata) => !almasRecientes.includes(candidata));
      return elegirConPeso(frescas.length ? frescas : lista, pesoDe, azar);
    };
    const inclinacion = leer('organico') - NEUTRO;
    const familiaPedida = Math.sign(inclinacion);
    if (Math.abs(inclinacion) >= INCLINACION_QUE_INVITA && familiaDeGenero(base) !== familiaPedida) {
      const delOtroLado = generosQuePuedenSerAlma(base)
        .filter((candidata) => familiaDeGenero(candidata) === familiaPedida && compatibilidadCon(base, candidata) >= COMPATIBILIDAD_DEL_ALMA);
      if (delOtroLado.length) {
        // De color (0,18) en cuanto se inclina a escala con progresión (0,42) desde ~0,82 o ~0,18.
        const cantidad = CANTIDAD_DE_COLOR + ((Math.abs(inclinacion) - INCLINACION_QUE_INVITA) / (NEUTRO - INCLINACION_QUE_INVITA)) * (CANTIDAD_TOPE - CANTIDAD_DE_COLOR);
        return { alma: elegirFresca(delOtroLado, (candidata) => compatibilidadCon(base, candidata)), cantidad, porque: 'organico' };
      }
    }
    const sorpresa = leer('sorpresa');
    if (sorpresa > NEUTRO + 0.1 && azar() < (sorpresa - NEUTRO) * 1.2) {
      const vecinos = (window.AUTO_COMPOSER_GENRE_TRANSITIONS || {})[base] || [];
      const lejanas = generosQuePuedenSerAlma(base)
        .filter((candidata) => !vecinos.includes(candidata) && compatibilidadCon(base, candidata) >= COMPATIBILIDAD_DE_LA_SORPRESA);
      if (lejanas.length) return { alma: elegirFresca(lejanas, () => 1), cantidad: CANTIDAD_DE_COLOR + ((sorpresa - 0.6) / 0.4) * 0.18, porque: 'sorpresa' };
    }
    return null;
  }

  function aplicarMezcla(estado) {
    try { if (typeof window.applyBlendedGenreSettings === 'function') window.applyBlendedGenreSettings(); } catch (error) { window.RedDeFallos?.avisar(error, 'Timon: mezcla'); }
    try { if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla(); } catch (error) { window.RedDeFallos?.avisar(error, 'Timon: rótulo'); }
    const selector = document.getElementById('autoComposerSecondaryGenre');
    if (selector) selector.value = window.SegundoGenero.aLaVista(estado);
  }

  /** Quita el alma que puso el timón (solo si sigue siendo la suya). */
  function retirarAlma() {
    const estado = window.state;
    const puesta = almaPuesta;
    almaPuesta = null;
    if (!estado || !puesta || window.SegundoGenero.aLaVista(estado) !== puesta) return;
    window.SegundoGenero.fijar(estado, 'none');
    estado.autoComposerGenreBlend = 0;
    aplicarMezcla(estado);
  }

  /** El oyente acaba de cambiar la mezcla a mano: quitarla (fuera de quién la pusiera) veta la invitación. Se avisa
   *  desde el gesto porque en la frontera ya no se distingue una mezcla suya quitada de que nunca hubiera habido. */
  function oyenteCambiaLaMezcla(almaAnterior, almaNueva) {
    if (almaNueva !== 'none' || !almaAnterior || almaAnterior === 'none') return;
    almaPuesta = null;
    vetadaPorElOyente = true;
  }

  /** Frontera de una canción que NO rota (run-bar, antes del reroll: la escala del alma entra en él). */
  function alEmpezarCancionSinRotacion() {
    const estado = window.state;
    if (!estado) return null;
    const secundario = window.SegundoGenero.aLaVista(estado);   // con su nombre virtual: así se compara con la puesta
    if (secundario !== 'none' && secundario !== almaPuesta) { almaPuesta = null; return null; }   // es de otro
    // EL OYENTE LA QUITÓ (2026-10-31, «a veces parece que se mezclan solos cuando ando con el mando»): si el
    // alma que puso el timón ya no está (el «✕ Sin mezcla» del mando o el selector a «none»), en la frontera
    // siguiente se volvía a invitar a otra, canción tras canción, mientras el orgánico o la sorpresa
    // siguieran inclinados: una mezcla que no se podía apagar. Quitada por el oyente = vetada hasta que el
    // timón se vuelva a mover (evento ravero:timon).
    if (secundario === 'none' && almaPuesta) { almaPuesta = null; vetadaPorElOyente = true; }
    if (vetadaPorElOyente) return null;
    if (window.DirectorDeFusion && typeof window.DirectorDeFusion.dirige === 'function' && window.DirectorDeFusion.dirige()) return null;
    if (window.JamSession && typeof window.JamSession.dirige === 'function' && window.JamSession.dirige()) return null;   // en la jam el invitado lo trae su turno
    const pedida = almaPedida(estado.autoComposerGenre);
    if (!pedida) { retirarAlma(); return null; }
    almaPuesta = pedida.alma;
    almasRecientes.unshift(pedida.alma);
    almasRecientes.length = Math.min(almasRecientes.length, MEMORIA_DE_ALMAS);
    window.SegundoGenero.fijar(estado, pedida.alma);
    estado.autoComposerGenreBlend = Math.round(Math.min(CANTIDAD_TOPE, pedida.cantidad) / 2 * 1000) / 1000;
    try { window.precargarBancosDelGeneroPendiente?.(pedida.alma); } catch (error) { window.RedDeFallos?.avisar(error, 'Timon: precarga del alma'); }
    aplicarMezcla(estado);
    if (typeof window.autoDjLog === 'function') window.autoDjLog(` Carácter (${pedida.porque}): ${estado.autoComposerGenre} con alma de ${pedida.alma} al ${Math.round(estado.autoComposerGenreBlend * 100)} %`);
    return { ...pedida, blend: estado.autoComposerGenreBlend };
  }

  // ── COMBINAR (2026-10-20): el sorteo del par también lo inclina el timón ──
  // applyMixedModeRemix barajaba el catálogo entero sin mirar el timón. Con el orgánico inclinado, la baraja
  // pone delante los géneros de su familia (sorteo ponderado sin reemplazo: clave azar^(1/peso)); con la
  // sorpresa, el umbral de compatibilidad del par baja (pares más atrevidos) o sube (pares de siempre).
  // En el centro devuelven la baraja y el umbral tal cual, sin tirar dados.
  function ordenarParaCombinar(barajados, azar = Math.random) {
    if (!activo() || !Array.isArray(barajados) || ejeNeutro('organico')) return barajados;
    return barajados
      .map((genero) => ({ genero, clave: Math.pow(azar(), 1 / Math.max(0.01, pesoDeGenero(genero))) }))
      .sort((primero, segundo) => segundo.clave - primero.clave)
      .map((entrada) => entrada.genero);
  }
  function compatibilidadParaCombinar(minima) {
    if (!activo() || ejeNeutro('sorpresa')) return minima;
    const sorpresa = leer('sorpresa') - NEUTRO;   // a tope 0,4 → 0,2; al mínimo 0,4 → 0,55
    return Math.max(0.15, Math.min(0.7, minima - sorpresa * (sorpresa > 0 ? 0.4 : 0.3)));
  }

  Object.assign(Timon, { almaPedida, alEmpezarCancionSinRotacion, retirarAlma, almaPuesta: () => almaPuesta, oyenteCambiaLaMezcla, ordenarParaCombinar, compatibilidadParaCombinar });
})();
