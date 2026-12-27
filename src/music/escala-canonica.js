/**
 * RESOLVEDOR CANÓNICO DE ESCALA — fuente única para "¿en qué escala estamos?"
 *
 * POR QUÉ EXISTE (auditoría 2026-08-26, docs/historico/auditorias-cerradas/AUDITORIA-PROFUNDA-2026-08-26.md §5):
 * había OCHO sitios resolviendo la escala por su cuenta, y todos fallaban igual —
 * un `||` con un literal occidental al otro lado y ni una línea de log:
 *
 *   · `nombre.toLowerCase()` contra un mapa camelCase: "harmonicMinor" →
 *     "harmonicminor" → miss. La capa ghost caía a LIDIO y la red anti-silencio
 *     del lead a un run de escala en menor natural (en árabe, sustituyendo al maqam).
 *   · `AUTO_COMPOSER_SCALE_MAP[x] || .chromatic` → 12 semitonos = NINGUNA
 *     cuantización, el peor fallback posible para un motor modal.
 *   · el motivo del lead componía SIEMPRE en jónico porque su `plan.scale` nunca
 *     se poblaba (phrase-renderer.js).
 *
 * Consecuencia audible: flamenco (frigio), maqam, balcánica (húngara), celta y
 * gypsyswing perdían su modo — el b2 frigio y la 2ª aumentada desaparecían — sin
 * que ningún banco ni ninguna afinación tuvieran nada malo.
 *
 * REGLA: resolver SIEMPRE por clave canónica (nunca por toLowerCase ciego), y si
 * el nombre no existe, caer a algo CONSERVADOR y avisar UNA vez.
 */
(function () {
  'use strict';

  // Alias musicalmente exactos: mismo conjunto de grados, otro nombre. No se
  // inventan equivalencias aproximadas — un maqam que no sea uno de estos debe
  // añadirse al mapa de escalas, no aliasarse a lo que más se le parezca.
  const ALIAS_DE_ESCALA = {
    ionian: 'major',
    naturalminor: 'minor',
    phrygiandominant: 'arabic',   // el renombrado que ya documenta maqam-tuning.js
    pentatonicminor: 'minorPentatonic',
    pentatonicmajor: 'pentatonic',
  };

  // Fallback conservador: menor natural. NUNCA cromática (sin cuantizar suena a
  // error, no a otro modo) y NUNCA mayor (impone tercera mayor a géneros modales).
  const ESCALA_DE_RESPALDO = 'minor';

  const nombresYaAvisados = new Set();

  function mapaDeEscalas() {
    return window.AUTO_COMPOSER_SCALE_MAP
      || (typeof AUTO_COMPOSER_SCALE_MAP !== 'undefined' ? AUTO_COMPOSER_SCALE_MAP : null);
  }

  function avisarUnaVez(nombreDesconocido, contexto) {
    const clave = `${contexto}:${nombreDesconocido}`;
    if (nombresYaAvisados.has(clave)) return;
    nombresYaAvisados.add(clave);
    console.warn(
      `[escala] "${nombreDesconocido}" no está en AUTO_COMPOSER_SCALE_MAP (pedida desde ${contexto})`
      + ` → se usa "${ESCALA_DE_RESPALDO}". Si es un modo real, añádelo al mapa.`
    );
  }

  /**
   * Nombre de escala → clave EXACTA del mapa, o null si no existe.
   * Tolera camelCase, minúsculas, espacios y guiones; no adivina más allá de eso.
   */
  function resolverClaveDeEscala(nombrePedido) {
    const mapa = mapaDeEscalas();
    if (!mapa || !nombrePedido || typeof nombrePedido !== 'string') return null;

    const nombreLimpio = nombrePedido.trim();
    if (mapa[nombreLimpio]) return nombreLimpio;                 // ya es canónico

    const nombreNormalizado = nombreLimpio.toLowerCase().replace(/[\s_-]/g, '');
    const claveCanonica = Object.keys(mapa).find(
      (clave) => clave.toLowerCase() === nombreNormalizado
    );
    if (claveCanonica) return claveCanonica;

    const alias = ALIAS_DE_ESCALA[nombreNormalizado];
    return (alias && mapa[alias]) ? alias : null;
  }

  /**
   * Grados de una escala por nombre. Si el nombre no existe, avisa una vez y
   * devuelve el respaldo conservador (menor natural), nunca cromática ni mayor.
   */
  // "profile" NO ES UN NOMBRE DESCONOCIDO (2026-09-11, consola del usuario: resonancia-simpatica y
  // paso-del-solista avisaban de "profile" y tocaban en menor natural). Es el valor por defecto de
  // state.autoComposerScale y significa "la escala del perfil del género" — la que ya resuelve
  // getAutoComposerScaleIntervals. Aquí se resuelve igual: los grados del perfil, reducidos a una octava.
  // Solo si no hay perfil se cae al respaldo, y entonces sin avisar (no es un nombre mal escrito).
  function gradosDelPerfilDelGenero(contexto) {
    let perfil = null;
    try {
      perfil = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
    } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, `escala "profile" desde ${contexto}`);
    }
    const intervalos = Array.isArray(perfil && perfil.intervals) ? perfil.intervals : [];
    const grados = [...new Set(intervalos.map((intervalo) => ((Math.round(Number(intervalo)) % 12) + 12) % 12)
      .filter(Number.isFinite))].sort((a, b) => a - b);
    return grados.length >= 5 ? grados : null;
  }

  function gradosDeEscala(nombrePedido, contexto = 'desconocido') {
    const mapa = mapaDeEscalas();
    if (!mapa) return [0, 2, 3, 5, 7, 8, 10];
    if (nombrePedido === 'profile') {
      return gradosDelPerfilDelGenero(contexto) || mapa[ESCALA_DE_RESPALDO] || [0, 2, 3, 5, 7, 8, 10];
    }
    const clave = resolverClaveDeEscala(nombrePedido);
    if (clave) return mapa[clave];
    if (nombrePedido) avisarUnaVez(String(nombrePedido), contexto);
    return mapa[ESCALA_DE_RESPALDO] || [0, 2, 3, 5, 7, 8, 10];
  }

  /**
   * Grados de la escala VIVA de la canción (la que fijó setAutoComposerScale).
   * Es lo que deben usar melodía, motivo, riffs y capas en vez de su propio `||`.
   */
  function gradosDeEscalaViva(contexto = 'desconocido') {
    const estado = window.state || {};
    return gradosDeEscala(estado.autoComposerScale, contexto);
  }

  /** Nombre canónico de la escala viva ('minor' si aún no se ha fijado ninguna). */
  function claveDeEscalaViva() {
    const estado = window.state || {};
    return resolverClaveDeEscala(estado.autoComposerScale) || ESCALA_DE_RESPALDO;
  }

  /**
   * ESCALA ARMÓNICA VIVA (2026-09-04). La melodía puede vivir en una pentatónica o en el
   * blues, pero la ARMONÍA no se apila ahí: con cinco grados no hay tríadas (la "quinta"
   * sale una 6ª) y una progresión con grados 0..6 se indexa fuera de sitio — medido en
   * deephouse: raíces de compás fuera de la propia escala y el stab tocando una 3ª menor
   * sobre un acorde mayor. Devuelve los grados de la escala MADRE cuando la viva es de
   * cinco notas, y la viva tal cual en el resto. Knob: window.ARMONIA_ESCALA_MADRE=false.
   */
  const MADRE_DE_PENTATONICA = {
    minorPentatonic: 'minor', pentatonicMinor: 'minor', blues: 'minor',
    pentatonic: 'major', majorPentatonic: 'major', pentatonicMajor: 'major',
  };
  function gradosArmonicosVivos(contexto = 'desconocido') {
    const estado = window.state || {};
    const clave = resolverClaveDeEscala(estado.autoComposerScale) || ESCALA_DE_RESPALDO;
    // OÍDO 2026-09-04: apilar en la madre daba tríadas correctas pero al usuario le sonó
    // "aplanado" — sobre una pentatónica los acordes salen con 2ª/6ª/9ª, el color abierto
    // del club, y en ese momento le gustó más así. NO es una decisión cerrada: fue una
    // impresión sobre la marcha, en una escucha, y él mismo lo ha aclarado (2026-09-06).
    // Vale como defecto mientras nadie diga lo contrario, y se revisa cuando haga falta.
    // Opt-in: ARMONIA_ESCALA_MADRE=true.
    const madre = (window.ARMONIA_ESCALA_MADRE === true) ? MADRE_DE_PENTATONICA[clave] : null;
    return gradosDeEscala(madre || clave, contexto);
  }

  /**
   * Los grados con los que se JUZGA si una nota está fuera de sitio — que no son los mismos
   * con los que se COMPONE.
   *
   * Sobre una pentatónica, la armonía se apila hoy en las cinco notas (color abierto de club,
   * con 2ª/6ª/9ª) y no en la madre de siete, porque en una escucha del 04 la madre le sonó
   * "aplanada" al usuario. Eso vale para componer mientras siga pareciéndolo. Pero para MEDIR es una vara imposible: con
   * cinco notas permitidas, cualquier nota de paso, bordadura o cromatismo cuenta como error,
   * y en un informe real de pop salían SEIS pistas a la vez entre el 46 % y el 64 % "fuera".
   * Cuando falla todo a la vez, lo que falla es la vara.
   *
   * Aquí se devuelve la escala madre de siete: la referencia contra la que tiene sentido
   * preguntar "¿esta nota desafina?". Sirve para diagnóstico, nunca para escribir notas.
   */
  function gradosParaJuzgarAfinacion(contexto = 'diagnostico') {
    const estado = window.state || {};
    const clave = resolverClaveDeEscala(estado.autoComposerScale) || ESCALA_DE_RESPALDO;
    const madre = gradosDeEscala(MADRE_DE_PENTATONICA[clave] || clave, contexto);
    // BLUES (2026-09-06): su madre es la menor, pero la blue note (b5, grado 6) es LA nota
    // del idioma, no un desliz. Juzgarla como "fuera" acusaba al bajo de breakbeat/oldskool
    // de un 33% fuera cuando parte de eso era la blue note escrita a propósito.
    // …PERO SOLO PARA JUZGAR (2026-09-11, barrido nocturno: breakbeat nuskool en Do blues al 30,5 %
    // fuera). Siete consumidores COMPONEN con esta función —la tríada del arreglo, la calidad del
    // acorde, la raíz por compás, el acorde-momento, el fuerte-es-acorde, la moña y la pompe— y con
    // la blue note añadida la "madre" tenía OCHO grados: apilar grado, +2, +4 daba Fa#–Sol#–Do con raíz
    // en la b5, y bajo, lead y pad la seguían fuera de la escala. La blue note se suma solo cuando se
    // MIDE; quien escribe notas recibe la madre de siete.
    const esParaMedir = /^(panel|diagnostico|audita)$/.test(String(contexto));
    if (esParaMedir && clave === 'blues' && Array.isArray(madre) && !madre.includes(6)) return madre.concat(6).sort((a, b) => a - b);
    return madre;
  }

  /**
   * EL GRADO QUE CAE EN SU ACORDE DISMINUIDO SE CAMBIA POR EL QUE HACE SU PAPEL (2026-12-24, 199 canciones enteras: 36 pasaban
   * al menos uno de cada doce compases sobre un disminuido que nadie escribió). Las progresiones viajan como grados 0-6 y
   * pierden el bemol: «i-bII» en menor armónica sonaba i-ii° (psytrance, 65 compases) y el V-I de las cadencias, en frigio,
   * v°-i (reggaetón, uno de cada cuatro compases). Sin tríada estable el acorde no da color: suena a nota equivocada.
   *
   * El sustituto sale del propio modo, así que bajo, colchón y melodía lo siguen sin nota ajena. Primero, el que hace la
   * misma función; si la progresión ya lo usa, el siguiente de la lista, para que la vuelta no pierda un acorde (disco:
   * I-vii°-iii-V quedaba I-V-iii-V).
   * Clave: semitonos de la raíz disminuida sobre la tónica. Valor: grados candidatos, en orden.
   */
  const SUSTITUTOS_DEL_DISMINUIDO = {
    2: [3, 5, 6],    // ii° del menor → iv (comparten dos notas)
    4: [4, 5, 3],    // iii° del mixolidio → v
    6: [1, 5, 4],    // #iv° del lidio → II, el acorde que retrata al lidio
    7: [1, 6, 3],    // v° del frigio → bII: la cadencia frigia
    9: [3, 6, 4],    // vi° del dórico → IV mayor, su color
    11: [4, 1, 3, 5],   // vii° del mayor y de la menor armónica → V
  };
  // Aquí el disminuido SÍ es idioma, si resuelve donde debe: ii°-V y vii°-i.
  const GENEROS_CON_DISMINUIDO_FUNCIONAL = /^(classical|orchestral|cinematic|jazz|gypsyswing|bossanova|lofi)$/;

  function gradosSinDisminuidos(grados, genero) {
    if (window.GRADOS_SIN_DISMINUIDOS === false || !Array.isArray(grados) || !grados.length) return grados;
    const escala = gradosParaJuzgarAfinacion('grados-sin-disminuidos');
    // Solo los modos de siete notas con quinta justa en la tónica: en las escalas con racimos (árabe, húngara) apilar
    // terceras no da tríadas, y ahí la quinta rara es del modo.
    if (!Array.isArray(escala) || escala.length !== 7 || escala.includes(1) && escala.includes(4)) return grados;
    const alturaDe = (grado) => escala[grado % 7] + 12 * Math.floor(grado / 7);
    const esDisminuido = (grado) => alturaDe(grado + 4) - alturaDe(grado) === 6 && alturaDe(grado + 2) - alturaDe(grado) === 3;
    const normalizado = grados.map((grado) => (((Math.round(Number(grado)) || 0) % 7) + 7) % 7);
    if (!normalizado.some(esDisminuido)) return grados;
    const total = normalizado.length;
    // El acorde DISTINTO más cercano en cada sentido: con dos compases por acorde, el de al lado es él mismo.
    const vecinoDe = (indice, sentido) => {
      for (let paso = 1; paso < total; paso += 1) {
        const otro = normalizado[(((indice + sentido * paso) % total) + total) % total];
        if (otro !== normalizado[indice]) return otro;
      }
      return null;
    };
    const conDisminuidoFuncional = GENEROS_CON_DISMINUIDO_FUNCIONAL.test(String(genero || '').toLowerCase());
    return normalizado.map((grado, indice) => {
      if (!esDisminuido(grado)) return grado;
      const siguiente = vecinoDe(indice, 1);
      if (conDisminuidoFuncional && ((escala[grado] === 2 && siguiente === 4) || (escala[grado] === 11 && siguiente === 0))) return grado;
      const candidatos = (SUSTITUTOS_DEL_DISMINUIDO[escala[grado]] || []).filter((candidato) => !esDisminuido(candidato));
      const anterior = vecinoDe(indice, -1);
      return candidatos.find((candidato) => !normalizado.includes(candidato))
        ?? candidatos.find((candidato) => candidato !== siguiente && candidato !== anterior) ?? candidatos[0] ?? grado;
    });
  }

  window.EscalaCanonica = { gradosSinDisminuidos };
  window.gradosParaJuzgarAfinacion = gradosParaJuzgarAfinacion;
  window.gradosArmonicosVivos = gradosArmonicosVivos;
  window.resolverClaveDeEscala = resolverClaveDeEscala;
  window.gradosDeEscala = gradosDeEscala;
  window.gradosDeEscalaViva = gradosDeEscalaViva;
  window.claveDeEscalaViva = claveDeEscalaViva;
})();
