/**
 * GÉNEROS PARA LA INTERFAZ — agrupación y nombres legibles.
 * ============================================================================
 * "Hay 63 géneros y cuesta encontrar el buscado". El selector era una lista plana de 63
 * entradas con los identificadores internos en crudo ("drumandbass", "nativeamerican",
 * "bossanova"), ordenados por antigüedad de implementación — o sea, por nada.
 *
 * Esto es una taxonomía de PRESENTACIÓN, deliberadamente distinta de genre-taxonomy.js.
 * Aquella clasifica por cómo suena para el MOTOR (qué FX recibe, qué generador de melodía
 * usa) y su familia 'world' es un cajón donde caen flamenco, ambient, lofi, celta y órbita
 * juntos: perfecto para el código, inútil para buscar con el dedo. Aquí se agrupa por dónde
 * los buscaría una persona.
 *
 * REGLA: ningún género puede perderse. Lo que no esté en un grupo cae en "Otros" (ver
 * agruparGenerosParaInterfaz), así que añadir un género nuevo al motor nunca lo hace
 * invisible en la interfaz — a lo sumo aparece al final hasta que se le asigne grupo.
 */
(function () {
  'use strict';

  // El orden de los grupos ES el orden en que se muestran: primero lo más pedido.
  const GRUPOS_DE_GENERO = [
    // disco, country, gospel y rnb (16-11) también caían en «• Otros»: los cuatro, géneros de siempre (lo vio el
    // usuario en el mando: «Otros 4» al final de la lista). La disco va con el club; country y gospel con las raíces;
    // el R&B con lo urbano.
    { titulo: '🎛 Electrónica de club', generos: ['house', 'deephouse', 'techhouse', 'techno', 'hardtechno', 'minimal', 'acid', 'trance', 'goa', 'psytrance', 'edm', 'synthwave', 'disco', 'fusion'] },
    { titulo: '💥 Bass y contundente', generos: ['drumandbass', 'jungle', 'breakbeat', 'dubstep', 'gabber', 'hardcore', 'industrial', 'taller', 'dark'] },
    { titulo: '🎤 Urbano', generos: ['hiphop', 'rnb', 'trap', 'drill', 'reggaeton', 'afrobeats', 'raggamuffin'] },
    { titulo: '🎸 Rock y bandas', generos: ['rock', 'hardrock', 'punk', 'metal', 'grunge', 'funkrock', 'pop'] },
    { titulo: '🎷 Raíces y groove', generos: ['jazz', 'blues', 'soul', 'gospel', 'funk', 'country', 'bossanova', 'salsa', 'latin', 'reggae', 'dub', 'ska', 'acustico'] },
    // medieval y acustico estaban SIN grupo (caían en "• Otros", al final del desplegable,
    // que es la red de seguridad para géneros nuevos — no un sitio donde deban vivir dos
    // géneros de siempre). Medieval es música del mundo por parentesco (modal, con bordón,
    // hermana de la andalusí); acústico es la canción de autor y va con las raíces.
    { titulo: '🌍 Del mundo', generos: ['flamenco', 'celtic', 'balkan', 'balkanbeats', 'gypsyswing', 'arabic', 'indian', 'asia', 'nativeamerican', 'asiandub', 'medieval', 'world'] },
    { titulo: '🎻 Orquesta y cine', generos: ['classical', 'orchestral', 'cinematic'] },
    { titulo: '🌌 Atmósferas', generos: ['ambient', 'newage', 'chillout', 'lofi', 'ingravidez', 'sueno', 'orbita', 'palimpsesto', 'palimpsesto-hard'] },
    { titulo: '🎲 Mezclas', generos: ['mixed'] },
  ];

  // Nombre visible. Solo se listan los que NO se leen bien tal cual: el resto se capitaliza
  // solo (ver nombreVisibleDeGenero), así que añadir un género no obliga a tocar esto.
  const NOMBRE_VISIBLE = {
    drumandbass: 'Drum & Bass',
    hardtechno: 'Hard Techno',
    techhouse: 'Tech House',
    deephouse: 'Deep House',
    psytrance: 'Psytrance',
    hardrock: 'Hard Rock',
    funkrock: 'Funk Rock',
    bossanova: 'Bossa Nova',
    newage: 'New Age',
    nativeamerican: 'Nativo americano',
    balkanbeats: 'Balkan Beats',
    fusion: 'Fusión ⚡',
    asiandub: 'Asian Dub',
    gypsyswing: 'Gypsy Swing',
    raggamuffin: 'Raggamuffin',
    hiphop: 'Hip Hop',
    rnb: 'R&B',
    edm: 'EDM',
    lofi: 'Lo-Fi',
    ska: 'Ska',
    goa: 'Goa 🇵🇸',   // la bandera de Palestina, como símbolo (la pidió el usuario, 2026-12-26)
    ingravidez: 'Ingravidez 🪐',
    sueno: 'Sueño 😴',
    orbita: 'Órbita 🛰',
    taller: 'Taller 🏭',
    asia: 'Asia 🏯',
    dub: 'Dub 🎚',
    palimpsesto: 'Palimpsesto 📜',
    // Variante VIRTUAL del anterior (setter + flag, como sueño/órbita). Sin esta fila
    // caía en 'Otros' con el identificador crudo capitalizado, 'Palimpsesto-hard'.
    'palimpsesto-hard': 'Palimpsesto Hard 🪓',
    acustico: 'Acústico 🎸',
    mixed: 'Mezcla de todo',
    dark: 'Dark',
    // Traducidos los DESCRIPTIVOS; los nombres propios de género (Techno, House, Jazz,
    // Reggae…) se quedan como son, que es como los busca cualquiera.
    world: 'Músicas del mundo',
    celtic: 'Atlántica',
    arabic: 'Árabe',
    indian: 'Indio',
    classical: 'Clásica',
    orchestral: 'Orquestal',
    cinematic: 'Cine',
    chillout: 'Chill Out',
  };

  function nombreVisibleDeGenero(genero) {
    const clave = String(genero || '').toLowerCase();
    if (NOMBRE_VISIBLE[clave]) return NOMBRE_VISIBLE[clave];
    return clave.charAt(0).toUpperCase() + clave.slice(1);
  }

  /**
   * Reparte una lista de géneros en los grupos de arriba, en su orden, y manda al final
   * cualquiera que no esté clasificado. Devuelve [{ titulo, generos: [{ id, nombre }] }].
   * Solo incluye grupos con contenido: si la lista de entrada está filtrada, no aparecen
   * cabeceras vacías.
   */
  function agruparGenerosParaInterfaz(generos) {
    const disponibles = new Set((Array.isArray(generos) ? generos : []).map((g) => String(g).toLowerCase()));
    const yaColocados = new Set();
    const salida = [];
    for (const grupo of GRUPOS_DE_GENERO) {
      const delGrupo = grupo.generos.filter((g) => disponibles.has(g));
      delGrupo.forEach((g) => yaColocados.add(g));
      if (delGrupo.length) {
        salida.push({
          titulo: grupo.titulo,
          generos: delGrupo.map((g) => ({ id: g, nombre: nombreVisibleDeGenero(g) })),
        });
      }
    }
    // Nadie se queda fuera: un género nuevo en el motor aparece aquí hasta que se le asigne
    // grupo. Preferimos que salga descolocado a que desaparezca sin que nadie se entere.
    const sinGrupo = [...disponibles].filter((g) => !yaColocados.has(g)).sort();
    if (sinGrupo.length) {
      salida.push({
        titulo: '• Otros',
        generos: sinGrupo.map((g) => ({ id: g, nombre: nombreVisibleDeGenero(g) })),
      });
    }
    return salida;
  }

  /**
   * Reorganiza un <select> de géneros YA POBLADO metiendo sus <option> en <optgroup>.
   * Se hace sobre el DOM existente en vez de reescribir el HTML porque el selector
   * principal vive escrito a mano en index.html con opciones especiales propias ("🎲 Auto
   * (Rota géneros)"), y esas tienen que quedarse arriba y sin tocar.
   *
   * Conserva el valor seleccionado y el texto que cada opción ya trae (si alguien le puso
   * un nombre mejor a mano, se respeta). Si algo falla, deja el selector como estaba: un
   * desplegable desordenado es un incordio, uno vacío es una avería.
   */
  function agruparSelectorDeGeneroExistente(select) {
    try {
      if (!select || select.querySelector('optgroup')) return false;   // ya agrupado
      const opciones = [...select.querySelectorAll('option')];
      if (opciones.length < 12) return false;                          // no merece la pena
      const valorPrevio = select.value;
      const porValor = new Map(opciones.map((o) => [String(o.value).toLowerCase(), o]));
      // Solo se agrupa lo que es un GÉNERO del motor. Sin este filtro, la red de seguridad
      // de "Otros" se tragaba las opciones especiales del selector — y "🎲 Auto (Rota
      // géneros)", que es la opción por defecto y la más usada, acababa enterrada al final
      // en vez de quedarse arriba.
      const delMotor = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) && window.AUTO_COMPOSER_ALL_GENRES.length
        ? new Set(window.AUTO_COMPOSER_ALL_GENRES.map((g) => String(g).toLowerCase()))
        : null;
      const candidatos = [...porValor.keys()].filter((v) => (delMotor ? delMotor.has(v) : true));
      const grupos = agruparGenerosParaInterfaz(candidatos);
      // Las que no son género (auto, separadores…) se quedan arriba, en su orden original.
      const clasificadas = new Set(grupos.flatMap((g) => g.generos.map((e) => e.id)));
      const especiales = opciones.filter((o) => !clasificadas.has(String(o.value).toLowerCase()));

      const fragmento = document.createDocumentFragment();
      especiales.forEach((o) => fragmento.appendChild(o));
      grupos.forEach((grupo) => {
        const cabecera = document.createElement('optgroup');
        cabecera.label = grupo.titulo;
        grupo.generos.forEach((entrada) => {
          const opcion = porValor.get(entrada.id);
          if (!opcion) return;
          // Nombre visible solo si la opción traía el identificador en crudo: si ya tenía
          // un texto pensado ("🎨 Mixed (Combina 2)"), no se pisa.
          if (opcion.textContent.trim().toLowerCase() === entrada.id) opcion.textContent = entrada.nombre;
          cabecera.appendChild(opcion);
        });
        if (cabecera.children.length) fragmento.appendChild(cabecera);
      });
      select.appendChild(fragmento);
      if (valorPrevio) select.value = valorPrevio;
      return true;
    } catch (e) {
      return false;
    }
  }

  // El selector principal del AutoDJ vive en index.html con sus 63 opciones a pelo.
  function agruparSelectoresDeGenero() {
    ['autoComposerGenre', 'genreSelect', 'radioGenero'].forEach((id) => {
      const select = document.getElementById(id);
      if (select) agruparSelectorDeGeneroExistente(select);
    });
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', agruparSelectoresDeGenero, { once: true });
    } else {
      agruparSelectoresDeGenero();
    }
  }

  window.agruparSelectorDeGeneroExistente = agruparSelectorDeGeneroExistente;
  window.GRUPOS_DE_GENERO = GRUPOS_DE_GENERO;
  window.agruparGenerosParaInterfaz = agruparGenerosParaInterfaz;
  window.nombreVisibleDeGenero = nombreVisibleDeGenero;
})();
