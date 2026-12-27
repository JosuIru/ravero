/**
 * CARÁCTER DE GÉNERO — la dureza, que el filtro de compatibilidad no mira.
 * ============================================================================
 * EL FALLO QUE LO MOTIVA (oído del usuario, 2026-09-09): «techno, hardtechno e industrial parece
 * que se han atiborrado de pasteles». Diagnóstico: el filtro que decide si dos géneros pueden
 * mezclarse (`getGenreBlendCompatibility`) puntúa por TEMPO y poco más — techno y disco tienen
 * tempos parecidos, así que sacan 0,5 y pasan el corte. Musicalmente es un disparate: lo que hace
 * incompatibles a un techno y a un disco no es el tempo, es el carácter.
 *
 * Eso llevaba ahí, pero la deriva de género lo amplificó: antes el blend era un número fijo por
 * canción, y ahora CRUZA al 50 % en cada pico y DECANTA al 78 % en cada salida, con el relevo
 * dándole después el mando al secundario. Un techno con un soul de secundario acababa siendo
 * un soul. De ahí los pasteles.
 *
 * Aquí vive la noción de dureza, UNA sola vez, para que la usen todos los que la necesiten (la
 * deriva y el motivo de la sesión, de momento). No es una lista más: es la que faltaba, y por eso
 * se define en un módulo propio en vez de copiarse en cada sitio — que es como nacen las listas
 * gemelas que este proyecto lleva meses desmontando.
 *
 * Los mundos son de CARÁCTER, no de familia ni de tempo:
 *   duro      · la música de máquina agresiva: nada dulce entra aquí sin romperla
 *   club      · el cuatro por cuatro melódico y festivo
 *   roto      · el ritmo quebrado (breaks, jungle, dnb, dubstep)
 *   urbano    · el groove lento con 808
 *   calido    · lo tocado por personas, y lo atmosférico
 *
 * Diagnóstico: window.CaracterDeGenero.mundoDe('techno') → 'duro'.
 */
(function () {
  'use strict';

  const MUNDOS = {
    duro: /^(techno|hardtechno|industrial|taller|gabber|hardcore|dark|minimal|acid|breakcore|ebm|darkpsy)$/,
    club: /^(house|deephouse|techhouse|trance|edm|psytrance|goa|progressive|bigroom|synthwave|disco|eurodance|hardstyle)$/,
    roto: /^(breakbeat|drumandbass|dnb|jungle|dubstep|bigbeat|garage|raggamuffin)$/,
    urbano: /^(trap|drill|hiphop|reggaeton|lofi|afrobeats|rnb)$/,
    // El metal es su propio mundo, y clasificarlo como "cálido" (que era lo que pasaba por
    // descarte) tenía dos consecuencias malas: podía derivar hacia un soul, y recibía el rubato
    // pensado para las bandas que respiran. El metal no respira: ataca junto.
    metal: /^(metal|deathmetal|heavymetal|metalcore|thrash|hardrock|punk|grunge|postpunk|hardcorepunk)$/,
  };

  function mundoDe(genero) {
    const g = String(genero || '').toLowerCase();
    if (!g) return null;
    for (const [nombre, patron] of Object.entries(MUNDOS)) {
      if (patron.test(g)) return nombre;
    }
    return 'calido';   // todo lo demás: bandas, raíces, orquestal, ambient
  }

  function esDuro(genero) { return mundoDe(genero) === 'duro'; }

  /**
   * ¿Su identidad ESTÁ en la precisión del tiempo? En el metal, el punk y la electrónica de
   * machaque, tocar junto y clavado no es una limitación técnica: es el género. Cualquier
   * humanización de tiempo que se les aplique suena a ensayo mal salido, no a expresión.
   * (Oído del usuario, 09-09: "el metal suena como un tumulto de gente ensayando lo que les da
   * la gana"; el rubato le estaba metiendo 19 ms de desvío al solista.)
   */
  function tiempoRigido(genero) {
    const m = mundoDe(genero);
    return m === 'metal' || m === 'duro';
  }

  /**
   * ¿Pueden mezclarse sin que uno destruya al otro? La regla que faltaba: lo DURO solo admite
   * lo duro y, como mucho, lo roto (un techno con breaks sigue siendo techno; un techno con
   * soul ya no lo es). El resto de mundos son mucho más tolerantes entre sí.
   */
  function seLlevanBien(a, b) {
    const ma = mundoDe(a);
    const mb = mundoDe(b);
    if (!ma || !mb) return true;
    if (ma === mb) return true;
    if (ma === 'duro' || mb === 'duro') return (ma === 'roto' || mb === 'roto' || ma === 'metal' || mb === 'metal');
    if (ma === 'metal' || mb === 'metal') return false;   // el metal solo con lo duro (industrial metal)
    return true;
  }

  window.CaracterDeGenero = { mundoDe, esDuro, tiempoRigido, seLlevanBien, MUNDOS };
})();
