/**
 * GRAMÁTICA POR IDIOMA — las reglas de trance, hiphop, salsa, gospel y rnb (2026-10-08).
 * ============================================================================
 * La tanda de gramática que faltaba tras rock, jazz, pop, soul, reggae, ska, country y el techno oscuro.
 * Vive aparte porque gramatica-armonica.js está en su tope de tamaño; ella la consulta: si una regla o
 * un género no están en sus tablas, los busca aquí. Mismo contrato que allí (ver su cabecera): reglas
 * escritas por idioma, el azar solo elige cuáles se aplican, determinista por (género, canción, sección).
 *
 *   TRANCE (plan de frases) — el pool traía pop y aprendidas raras (V-bIII-II-I, iii-I-V-II). Lo que es
 *     el trance: el HIMNO menor épico que avanza cada dos compases (i-bVI-bIII-bVII, Lam-Fa-Do-Sol).
 *   HIPHOP (plan de frases) — el BUCLE de sample de soul o de jazz rap: i-bVII-bVI-bVII, i-iv, i-bVI,
 *     ii-V-i, a menudo un acorde cada dos compases.
 *   SALSA (banda) — el MONTUNO: el vaivén de dos acordes (EL gesto de la salsa) cambia de pareja (I-V,
 *     I-IV) o se abre al montuno de cuatro I-IV-V-IV; turnaround ii-V y remate.
 *   GOSPEL (banda) — el amén plagal, las dominantes secundarias que empujan y el turnaround.
 *   RNB (banda) — sustituto de tónica, dominante secundaria, la sustitución de tritono del neo-soul y el
 *     turnaround.
 *
 *   CLÁSICA, AFROBEATS, DRILL (2026-12-22, plan de frases) — las cuatro canciones de cada uno pasaban por la misma rueda
 *     (I-IV-V-I, I-V-IV-I, i-V-bVI): el pool traía dos o seis y nadie las transformaba. Períodos de manual para la
 *     clásica (romanesca, círculo de quintas, bajo de lamento), bucles de pop africano y de highlife, y bucles de drill.
 * Knob: window.GRAMATICA_POR_IDIOMA = false (los cinco vuelven a su tabla sin transformar).
 * Namespace único: window.GramaticaPorIdioma = { reglasDeGrados, reglasDeSemitonos, transformacionDeGrados,
 *   transformacionDeSemitonos }.
 */
(function () {
  'use strict';

  function activa() { return window.GRAMATICA_POR_IDIOMA !== false; }

  // Los siete intervalos de la escala viva, o null: los generadores eligen sus acordes por SEMITONOS y los
  // traducen a grados, así el mismo himno vale en eólico y en frigio sin plegarse a la tónica.
  function intervalosDeLaEscalaViva() {
    try {
      const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
      if (!Array.isArray(intervalos)) return null;
      // LA ESCALA VIENE CON LA OCTAVA REPETIDA (2026-12-22, espiado en trance: [0,2,3,5,7,8,10,12] y hasta dos octavas). Se
      // pedían siete justos, así que esto daba null siempre y ni un himno de trance ni un bucle de hiphop había sonado nunca.
      const clases = [...new Set(intervalos.map((semitono) => ((Number(semitono) % 12) + 12) % 12))].sort((una, otra) => una - otra);
      return clases.length === 7 ? clases : null;
    } catch (_e) { return null; }
  }
  const CALIDAD_POR_SEMITONO = { 0: 'min', 2: 'min', 3: 'maj', 5: 'min', 7: 'maj', 8: 'maj', 10: 'maj' };
  // Un patrón en semitonos → grados de la escala viva; null si la escala no tiene alguno de sus acordes.
  function aGrados(patron, calidades) {
    const intervalos = intervalosDeLaEscalaViva();
    if (!intervalos) return null;
    const grados = [];
    for (const semitonos of patron) {
      const grado = intervalos.indexOf(semitonos);
      if (grado < 0) return null;
      grados.push({ degree: grado, quality: (calidades && calidades[semitonos]) || CALIDAD_POR_SEMITONO[semitonos] || 'min' });
    }
    return grados;
  }
  function elegirPatron(patrones, azar) {
    const orden = patrones.map((patron, indice) => indice);
    const primero = Math.floor(azar() * orden.length);
    // Si la escala no tiene un acorde de un patrón, se prueba el siguiente: algún himno cabe siempre.
    for (let intento = 0; intento < orden.length; intento += 1) {
      const grados = aGrados(patrones[(primero + intento) % orden.length]);
      if (grados) return grados;
    }
    return null;
  }

  // Patrones en GRADOS (0 = tónica … 6 = séptimo): valen en mayor y en menor, y la calidad la pone la escala viva.
  function elegirPatronDeGrados(patrones, azar) {
    const intervalos = intervalosDeLaEscalaViva();
    const terceraMayor = (grado) => {
      if (!intervalos) return [0, 3, 4].includes(grado);
      return ((intervalos[(grado + 2) % 7] - intervalos[grado] + 12) % 12) === 4;
    };
    return patrones[Math.floor(azar() * patrones.length)].map((grado) => ({ degree: grado, quality: terceraMayor(grado) ? 'maj' : 'min' }));
  }

  // LA RUEDA QUE SOSTIENE EL GANCHO (2026-12-22, el usuario dijo «claro»; lector gancho-rearmonizado: en anthem, 17 vueltas con el
  // gancho colgado fuera del acorde). El gancho de club se sortea por grados, sin mirar acordes, y el himno se sorteaba
  // sin mirar el gancho. Ahora cada himno se puntúa contra el gancho de ESTA canción —las notas que caen en negra o duran
  // una negra, por lo que duran; el semitono con una nota del acorde, por encima o por debajo, cuenta doble— y se sortea entre los tres mejores:
  // con el mejor siempre, dos ganchos parecidos traerían la misma rueda.
  // 3 → 5 y el doble de ruedas (2026-12-27): con siete y tres finalistas, seis canciones seguidas compartían rueda en el 60 % de las parejas.
  const HIMNOS_FINALISTAS = 5;
  // Cuatro acordes distintos todos (2026-12-22): los de tres incumplían la carta de uplifting y vocal.
  const HIMNOS = [[0, 8, 3, 10], [0, 10, 8, 7], [0, 8, 10, 3], [0, 3, 10, 8], [8, 10, 0, 3], [0, 5, 8, 10], [8, 3, 10, 0],
    [0, 10, 3, 8], [5, 8, 10, 0], [3, 10, 0, 8], [0, 5, 3, 10], [8, 0, 3, 10], [0, 8, 5, 10], [5, 0, 8, 10], [3, 8, 0, 10]];
  // EN MENOR ARMÓNICA NO HAY bVII (2026-12-22, `npm run variedad`: trance, las cuatro canciones con esa escala). Los
  // himnos de arriba lo llevan todos y no entraría ninguno. Estos piden la dominante mayor, que es lo que esa escala tiene.
  const HIMNOS_CON_DOMINANTE = [[0, 8, 3, 7], [0, 5, 8, 7], [8, 5, 0, 7], [0, 3, 8, 7], [0, 8, 5, 7], [0, 3, 5, 7], [8, 7, 0, 3],
    [0, 5, 3, 7], [5, 8, 0, 7], [3, 8, 0, 7], [0, 7, 8, 5], [8, 0, 5, 7], [3, 0, 8, 7], [5, 7, 0, 8]];
  const himnosDeLaEscala = (intervalos) => (intervalos && !intervalos.includes(10) ? HIMNOS_CON_DOMINANTE : HIMNOS);
  function ganchoDeClubPorCompases(genero) {
    const club = window.ElectronicaQuePulsa && window.ElectronicaQuePulsa.ganchoDeClub;
    if (!club || typeof club.temaParaLaPartitura !== 'function') return null;
    try {
      const tema = club.temaParaLaPartitura(Number((window.state || {}).autoComposerSongCounter) || 0, genero);
      return tema && Array.isArray(tema.compases) && tema.compases.length ? tema.compases : null;
    } catch (error) { window.RedDeFallos?.avisar(error, 'gramática: leer el gancho'); return null; }
  }
  function loQueCuelga(grados, compasesPorAcorde, compasesDelGancho, intervalos) {
    let cuelga = 0;
    compasesDelGancho.forEach((notas, compas) => {
      const { degree } = grados[Math.floor(compas / compasesPorAcorde) % grados.length];
      const triada = [0, 2, 4].map((salto) => intervalos[(degree + salto) % 7]);
      for (const nota of notas) {
        if (nota.paso % 4 !== 0 && nota.dur < 4) continue;
        const clase = intervalos[((nota.grado % 7) + 7) % 7];
        if (triada.includes(clase)) continue;
        cuelga += nota.dur * (triada.includes((clase + 11) % 12) || triada.includes((clase + 1) % 12) ? 2 : 1);
      }
    });
    return cuelga;
  }
  // Cuánto cuelga un gancho en el MEJOR de los casos: la media de sus tres mejores himnos (los que se van a sortear) y la
  // tónica tenida de la primera mitad del último pico (gancho-rearmonizado.js: compases 1, 2, 5 y 6 del período). Lo pide
  // gancho-de-la-cancion.js al componer la célula.
  const COMPASES_DEL_PEDAL = [0, 1, 4, 5];
  function cuantoCuelgaElGancho(compases, intervalos) {
    const enLaNotacionDelTema = compases.map((notas) => notas.map((nota) => ({ paso: nota.paso, grado: nota.grado, dur: nota.dura })));
    const himnos = himnosDeLaEscala(intervalos).map((patron) => patron.map((semitonos) => ({ degree: intervalos.indexOf(semitonos) })))
      .filter((grados) => grados.every(({ degree }) => degree >= 0));
    const mejores = [1, 2].flatMap((compasesPorAcorde) => himnos.map((grados) => loQueCuelga(grados, compasesPorAcorde, enLaNotacionDelTema, intervalos))
      .sort((uno, otro) => uno - otro).slice(0, HIMNOS_FINALISTAS));
    const conLaRueda = mejores.length ? mejores.reduce((suma, valor) => suma + valor, 0) / mejores.length : 0;
    const sobreElPedal = enLaNotacionDelTema.map((notas, compas) => (COMPASES_DEL_PEDAL.includes(compas) ? notas : []));
    return conLaRueda + loQueCuelga([{ degree: 0 }], 1, sobreElPedal, intervalos);
  }
  function elegirHimnoParaElGancho(patrones, compasesPorAcorde, azar) {
    const intervalos = intervalosDeLaEscalaViva();
    const compasesDelGancho = ganchoDeClubPorCompases('trance');
    if (!intervalos || !compasesDelGancho) return elegirPatron(patrones, azar);
    const finalistas = patrones.map((patron) => aGrados(patron)).filter(Boolean)
      .map((grados) => ({ grados, cuelga: loQueCuelga(grados, compasesPorAcorde, compasesDelGancho, intervalos) }))
      .sort((uno, otro) => uno.cuelga - otro.cuelga).slice(0, HIMNOS_FINALISTAS);
    return finalistas.length ? finalistas[Math.floor(azar() * finalistas.length)].grados : null;
  }

  const TRANSFORMACIONES_DE_GRADOS = {
    // Romanesca, círculo de quintas, bajo que baja, período con ii-V, período con vi y pregunta en la subdominante.
    periodoClasico(grados, azar) {
      return elegirPatronDeGrados([[0, 4, 5, 2, 3, 0, 3, 4], [0, 3, 6, 2, 5, 1, 4, 0], [0, 6, 5, 4], [0, 1, 4, 0], [0, 5, 1, 4], [0, 5, 3, 4],
        [0, 0, 4, 4, 5, 3, 4, 0], [0, 3, 0, 4, 5, 1, 4, 0]], azar);
    },
    // La rueda luminosa: I-V-vi-IV y sus vueltas, IV-V-iii-vi, ii-V-I-vi y el vaivén de highlife.
    ruedaAfro(grados, azar) {
      return elegirPatronDeGrados([[0, 4, 5, 3], [5, 3, 0, 4], [3, 4, 2, 5], [1, 4, 0, 5], [3, 0, 4, 5], [0, 3, 1, 4], [3, 2, 1, 0], [0, 2, 3, 4]], azar);
    },
    // El bucle de drill: tónica que pesa y uno o dos acordes que la oscurecen.
    bucleDrill(grados, azar) {
      return elegirPatronDeGrados([[0, 0, 5, 4], [0, 5, 3, 4], [0, 1, 0, 6], [5, 6, 0, 0], [0, 3, 5, 4], [0, 2, 1, 0], [0, 0, 1, 1], [0, 5, 2, 6]], azar);
    },
    // EL HIMNO DEL TRANCE: el período de cuatro acordes del uplifting, en el modo menor de la canción.
    himnoTrance(grados, azar) {
      // El paso (un compás o dos por acorde) se decide aquí y no en `lento`: cambia qué nota del gancho cae en qué acorde.
      const compasesPorAcorde = azar() < 0.45 ? 2 : 1;
      const himno = elegirHimnoParaElGancho(himnosDeLaEscala(intervalosDeLaEscalaViva()), compasesPorAcorde, azar);
      if (!himno) return grados;
      return compasesPorAcorde === 2 ? himno.flatMap((acorde) => [acorde, { ...acorde }]) : himno;
    },
    // EL BUCLE DEL HIPHOP: dos o cuatro acordes de sample que dan la vuelta sin llegar a ningún sitio.
    bucleHiphop(grados, azar) {
      const BUCLES = [[0, 10, 8, 10], [0, 5, 0, 5], [0, 8, 0, 8], [2, 7, 0, 0], [0, 0, 8, 10], [0, 3, 5, 3], [0, 5, 8, 7]];
      return elegirPatron(BUCLES, azar) || grados;
    },
  };

  const TRANSFORMACIONES_DE_SEMITONOS = {
    // EL MONTUNO: en un vaivén estricto (tónica en los pares, un mismo acorde en los impares) cambia la pareja
    // —I-V, I-IV— o se abre al montuno de cuatro, I-IV-V-IV. Un ii-V-i o una progresión larga se respeta.
    montuno(semitonos, azar) {
      const impares = semitonos.filter((desplazamiento, indice) => indice % 2 === 1);
      const esVaiven = semitonos.length === 4 && impares.length && impares.every((desplazamiento) => desplazamiento === impares[0] && desplazamiento !== 0)
        && semitonos.every((desplazamiento, indice) => indice % 2 === 1 || desplazamiento === 0);
      if (!esVaiven) return semitonos;
      const OPCIONES = [[0, 7, 0, 7], [0, 5, 0, 5], [0, 5, 7, 5], [0, 5, 7, 7]].filter((opcion) => opcion.join() !== semitonos.join());
      return OPCIONES[Math.floor(azar() * OPCIONES.length)].slice();
    },
  };

  // Probabilidad por canción; el orden es el de aplicación. Los nombres que no están aquí son los de
  // gramatica-armonica.js (lento, segundaMitad, relativo, turnaround, dominanteSecundaria, tritono…).
  const REGLAS_DE_GRADOS = {
    // El himno siempre (2026-12-22): sin él quedaba la rueda aprendida III-iv-III-VII, la misma en casi todas las canciones y de
    // tres acordes. Y sin segundaMitad, que le colaba un quinto.
    trance: [['himnoTrance', 1]],
    hiphop: [['bucleHiphop', 0.7], ['lento', 0.35]],
    classical: [['periodoClasico', 0.75], ['segundaMitad', 0.3]],
    afrobeats: [['ruedaAfro', 0.75], ['segundaMitad', 0.3], ['lento', 0.25]],
    drill: [['bucleDrill', 0.75], ['lento', 0.35]],
  };
  const REGLAS_DE_SEMITONOS = {
    salsa: [['montuno', 0.6], ['turnaround', 0.35], ['remate', 0.3]],
    gospel: [['dominanteSecundaria', 0.4], ['rematePlagal', 0.45], ['turnaround', 0.3], ['pasoAlCierre', 0.7], ['pasoAMedias', 0.45]],   // los pasos (gramatica-armonica.js): siempre los últimos
    rnb: [['sustitutoDeTonica', 0.25], ['dominanteSecundaria', 0.35], ['tritono', 0.25], ['turnaround', 0.3], ['pasoAlCierre', 0.55]],
  };

  window.GramaticaPorIdioma = {
    cuantoCuelgaElGancho,
    reglasDeGrados: (genero) => (activa() ? REGLAS_DE_GRADOS[String(genero || '').toLowerCase()] || null : null),
    reglasDeSemitonos: (genero) => (activa() ? REGLAS_DE_SEMITONOS[String(genero || '').toLowerCase()] || null : null),
    transformacionDeGrados: (nombre) => TRANSFORMACIONES_DE_GRADOS[nombre] || null,
    transformacionDeSemitonos: (nombre) => TRANSFORMACIONES_DE_SEMITONOS[nombre] || null,
  };
})();
