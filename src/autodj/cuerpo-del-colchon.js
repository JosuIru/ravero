/**
 * EL COLCHÓN SOSTIENE UN ACORDE, NO UNA LÍNEA — el cuerpo que faltaba (2026-09-22).
 * ============================================================================
 * Oído del usuario, tras oír el retorno de sección ya funcionando: "suena a ya lo conozco, pero
 * sigue faltando carisma… suena un poco forzado, como que no es una canción completa, falta algo,
 * cuerpo o algo así".
 *
 * MEDIDO antes de escribir nada, sobre las grabaciones del arnés (63 géneros): en la mediana del
 * catálogo las pistas de acompañamiento armónico tocan **1,59 notas a la vez**, y en total suenan
 * **2,34 alturas distintas** en toda la canción. Una producción de verdad sostiene cuatro o seis.
 * Por pista:
 *     pop.strings 1,01 · soul.strings 1,00 · country.strings 1,00 · pop.chords 1,38 · country.pad 1,41
 * O sea: las cuerdas y los colchones NO tocan acordes, tocan una línea de una nota. La causa está en
 * el reparto: los escribe un generador de MELODÍA con papel de colchón secundario
 * (`PentatonicMelodyGenerator:secondary-pad`, `PopMelodyGenerator:secondary-pad`), y una melodía es
 * monofónica por definición. Falta el gesto del arreglista: poner la 3ª y la 5ª debajo.
 *
 * Aquí, en el punto único de salida, a las pistas de SOSTÉN que suenan monofónicas se les añade la
 * tercera (y la quinta en las notas largas) del acorde real del compás, más flojas que la voz de
 * arriba —que sigue siendo la que canta— y con su misma duración.
 *
 * NO ENTRAN, y por razones de estilo, no de código:
 *   · árabe, indio y sus primos: su música es HETEROFÓNICA — todas las voces tocan la misma
 *     melodía. Armonizar por terceras un maqam es exactamente lo que no se hace.
 *   · los géneros donde esa pista es el SOLISTA (country y asiandub llevan el fiddle/sitar en
 *     `strings`): a un solista no se le ponen acordes debajo, se le acompaña.
 *   · flamenco y celta: su acompañamiento ya está escrito por su idioma.
 *   · lo que ya suena a dos o más voces: esto rellena lo que está vacío, no engorda lo lleno.
 *
 * Knob: window.CUERPO_DEL_COLCHON = false. Diagnóstico: window.CuerpoDelColchon.stats().
 */
(function () {
  'use strict';

  const PISTAS_DE_SOSTEN = /^(strings|pad|synth_pad|chords|keys)$/;
  // TECHNO Y LOS DUROS, FUERA (2026-09-23, "¿el techno sonará a techno?"): el referente es el techno de Birmingham,
  // percusivo y SIN NOTA, y los pads de acordes en todo techno ya se oyeron "a acordeón"
  // (techno-sin-acordeon-09-16). Este módulo le ponía 3ª y 5ª al pad de techno (212 notas por
  // canción) y de acid (98): justo lo que el género no quiere. Techhouse y house se quedan: groove.
  const GENEROS_FUERA = /^(arabic|indian|asiandub|world|flamenco|celtic|celta|medieval|nativeamerican|balkan|balkanbeats|gypsyswing|ingravidez|sueno|orbita|techno|hardtechno|minimal|acid|industrial|gabber|hardcore|dark|psytrance|goa)$/;
  const SOLISTA_EN_ESA_PISTA = { country: /^strings$/, asiandub: /^strings$/, classical: /^strings$/ };
  const PASOS_DE_NOTA_LARGA = 6;
  const SUELO_DEL_CUERPO = 40;     // Mi2: por debajo es el terreno del bajo   // a partir de aquí también entra la quinta
  const contadores = { clips: 0, terceras: 0, quintas: 0, saltados: 0, lineasDeBajo: 0 };

  // UNA LÍNEA DE BAJO NO SE ARMONIZA POR DEBAJO (2026-10-24, F3 de la partitura vertical; lector `conduccion`: el piano
  // de bossa trasladaba el bloque en el 73 % de los cambios). En la intro, la dinámica de sección deja del comping solo
  // el pulgar —la raíz grave—, y aquí se veía «una línea monofónica» y se le ponían la 3ª y la 5ª DEBAJO: tríadas en
  // 36-55 que seguían a la raíz por cuartas y quintas, todas en la misma inversión. Si la voz que queda es la raíz del
  // acorde en la mayoría de los golpes, es un bajo, no la melodía de un colchón: el cuerpo va ARRIBA, no debajo.
  // Knob: window.CUERPO_NO_ARMONIZA_EL_BAJO = false.
  function esUnaLineaDeBajo(porGolpe, raices, pasos) {
    if (window.CUERPO_NO_ARMONIZA_EL_BAJO === false) return false;
    let golpes = 0; let enLaRaiz = 0;
    for (const [paso, golpe] of porGolpe) {
      const altura = Math.round(Number(golpe[0] && golpe[0].pitch));
      const raiz = Number(raices[Math.min(Math.floor(paso / pasos), raices.length - 1)]);
      if (!Number.isFinite(altura) || !Number.isFinite(raiz)) continue;
      golpes += 1;
      // Raíz O QUINTA (2026-10-27, espiado en soul): la mano izquierda del piano alterna raíz y quinta (pop/soul/rock) y
      // solo con la raíz salía al 50 %: se le ponía la 3.ª y la 5.ª debajo, a 32, bajo el bajo. Un pulgar que va de la
      // raíz a la quinta es un bajo igual.
      const grado = (((altura - raiz) % 12) + 12) % 12;
      if (grado === 0 || grado === 7) enLaRaiz += 1;
    }
    return golpes >= 4 && enLaRaiz / golpes >= 0.7;
  }

  // EL CUERPO NO BAJA DEL INSTRUMENTO QUE LO TOCA (2026-12-28, censo de 6 canciones, lector registro-del-banco: en
  // jungle raggajungle 158/1199 notas de `strings` bajo el violín en trémolo, hasta 9 st, y en salsa chachachá 98/692 bajo
  // el violín de la charanga, hasta 12 st; frase partida en 65 y 55 compases). La línea ya llega aquí plegada al banco
  // (55-70 en los dos), pero la tercera y la quinta se le ponían DEBAJO con el único suelo de Mi2: con un colchón de sinte
  // o la cuerda de conjunto (muestras desde Do2) caben, y con un violín —que empieza en Sol3— quedaban hasta una octava
  // por debajo de su primera muestra; el sampler las subía una a una y acababan ENCIMA de la voz que canta. El suelo es
  // el del banco que suena en la pista (su rango muestreado, FichasDeInstrumento), nunca por debajo del Mi2 de siempre.
  // La nota más grave MUESTREADA del banco que suena en la pista, o NaN si el banco no tiene ficha (un sinte no tiene
  // bordes). La pregunta también SeccionQueVuelve al devolver una sección recordada (sobreElSueloDelBanco).
  function graveDelBancoEn(pista) {
    const utiles = window.UtilesDeClipMidi;
    let banco = utiles && typeof utiles.bancoEfectivoDePista === 'function' ? String(utiles.bancoEfectivoDePista(pista) || '').toLowerCase() : '';
    if (banco && typeof window.normalizeRealSamplerBankKey === 'function') banco = String(window.normalizeRealSamplerBankKey(banco) || banco);
    const ficha = banco && window.FichasDeInstrumento ? window.FichasDeInstrumento.fichaDe(banco) : null;
    const graveMuestreado = Number(ficha && ficha.material && ficha.material.grave);
    return Number.isFinite(graveMuestreado) ? graveMuestreado : NaN;
  }
  function sueloDelCuerpoEn(pista) {
    const graveMuestreado = graveDelBancoEn(pista);
    return Number.isFinite(graveMuestreado) ? Math.max(SUELO_DEL_CUERPO, graveMuestreado) : SUELO_DEL_CUERPO;
  }

  // CON UN BANCO QUE EMPIEZA MÁS ARRIBA, EL ACORDE SE INVIERTE EN VEZ DE SALIRSE (2026-12-28, ver sueloDelCuerpoEn): la
  // voz que no cabe entre el suelo del banco y la de arriba se cambia por otra nota del mismo acorde que sí quepa
  // (tercera, quinta o raíz, por ese orden), como una sección de violines que cierra la posición cuando la melodía
  // baja; si no cabe ninguna, ese golpe suena a una voz. Las notas largas llevan dos, las cortas una, como siempre.
  // Las voces del acorde (por orden de preferencia) que caben por encima del suelo sin doblar la nota de arriba.
  function vocesDelAcordeQueCaben(intervalosPorPreferencia, raiz, claseArriba, bajarA, suelo) {
    const vocesQueCaben = [];
    for (const intervalo of intervalosPorPreferencia) {
      if ((((Math.round(raiz + intervalo) % 12) + 12) % 12) === claseArriba) continue;
      const alturaDeLaVoz = bajarA(intervalo);
      if (alturaDeLaVoz >= suelo && !vocesQueCaben.includes(alturaDeLaVoz)) vocesQueCaben.push(alturaDeLaVoz);
    }
    return vocesQueCaben;
  }

  function acordeDelCompas(raiz) {
    const utiles = window.UtilesDeClipMidi;
    if (utiles && typeof utiles.acordeDiatonicoDesde === 'function') {
      const grados = utiles.acordeDiatonicoDesde(raiz, 3, 10);
      const tercera = Number(grados && grados.tercera);
      const quinta = Number(grados && grados.quinta);
      return { tercera: Number.isFinite(tercera) ? tercera : 3, quinta: Number.isFinite(quinta) ? quinta : 7 };
    }
    return { tercera: 3, quinta: 7 };
  }

  function aplicar(clip) {
    if (window.CUERPO_DEL_COLCHON === false || !clip) return false;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS_DE_SOSTEN.test(pista)) return false;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (GENEROS_FUERA.test(genero)) { contadores.saltados += 1; return false; }
    const solista = SOLISTA_EN_ESA_PISTA[genero];
    if (solista && solista.test(pista)) { contadores.saltados += 1; return false; }
    // LA PISTA DE LA BASE DE FUSIÓN (2026-10-20, censo: BARRO-GRAVE sol2+si2 en french-electro) es la cama de synthwave
    // o la campana de dark tal como suenan en su género, y allí no pasan por aquí (synthwave la lleva en `texture`, dark
    // está fuera): con la 3ª y la 5ª debajo la cama de una nota se volvía un acorde cerrado bajo do3.
    if (genero === 'fusion' && window.MaterialDeLaBase?.escribeLaBase(pista)) { contadores.saltados += 1; return false; }
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    if (midiClip.__songThemeProtegido) return false;
    // EL ACORDE QUE SE RECORTÓ A PROPÓSITO NO SE RELLENA (2026-11-20, hardrock medio-tiempo-pesado: el Hammond callaba
    // las voces que rozan el riff de banda, quedaba una sola y aquí —«suena monofónico»— volvían la tercera y la quinta:
    // 29 % de las coincidencias del órgano con el bajo a semitono). La marca la pone el escritor en cada pasada y solo
    // vale mientras el clip siga siendo suyo (otro generador que reescriba el clip no la limpia).
    if (midiClip.__acordeRecortadoPorRoce === true && /^(HammondSostiene|AcompAcoplado|FusionAcoplado|AcordesSostenidos)/.test(String((clip.__compositionTrace || {}).generator || ''))) { contadores.saltados += 1; return false; }
    // EL RIFF DEL CLAVINET ES UNA SOLA NOTA A PROPÓSITO (2026-12-26, guitarras-de-clip: generarRiffDeClavinet): con la
    // tercera y la quinta debajo volvía a ser el tercer instrumento de acordes que el riff vino a quitar.
    if (/^ClavinetRiff/.test(String((clip.__compositionTrace || midiClip.__compositionTrace || {}).generator || ''))) { contadores.saltados += 1; return false; }
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices || !raices.length) return false;
    const pasos = window.STEPS || 16;

    // ¿Suena monofónico? Si en algún golpe ya hay dos alturas, aquí no hace falta nadie.
    const porGolpe = new Map();
    for (const nota of midiClip.notes) {
      const paso = Math.round(Number(nota.startStep) || 0);
      (porGolpe.get(paso) || porGolpe.set(paso, []).get(paso)).push(nota);
    }
    const yaTieneAcordes = [...porGolpe.values()].some((golpe) => golpe.length >= 2);
    if (yaTieneAcordes) return false;
    const lineaDeBajo = esUnaLineaDeBajo(porGolpe, raices, pasos);
    if (lineaDeBajo) contadores.lineasDeBajo += 1;

    const sueloDelCuerpo = sueloDelCuerpoEn(pista);
    const elBancoSubeElSuelo = sueloDelCuerpo > SUELO_DEL_CUERPO;
    const nuevas = [];
    for (const [paso, golpe] of porGolpe) {
      const nota = golpe[0];
      const altura = Math.round(Number(nota.pitch));
      if (!Number.isFinite(altura)) continue;
      const compas = Math.floor(paso / pasos);
      const raiz = Number(raices[Math.min(compas, raices.length - 1)]);
      if (!Number.isFinite(raiz)) continue;
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps ?? nota.duration) || 1));
      const { tercera, quinta } = acordeDelCompas(raiz);
      const velocidad = Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.78));
      // La voz de arriba manda: las añadidas van DEBAJO, dentro de la octava, y nunca por debajo del bajo.
      // Se busca la CLASE de altura del acorde (raíz + intervalo), no un intervalo contado desde la
      // nota de arriba (2026-09-23, revisión): así solo acertaba cuando arriba sonaba la raíz; con un
      // Mi arriba sobre Do mayor salían Sol# y Si, chocando en cada nota tenida.
      const claseDeAltura = (x) => ((Math.round(x) % 12) + 12) % 12;
      const bajarA = (intervaloDesdeLaRaiz) => {
        const clase = claseDeAltura(raiz + intervaloDesdeLaRaiz);
        let candidata = altura - ((altura - clase + 1200) % 12);
        while (candidata > altura - 3) candidata -= 12;
        return candidata;
      };
      // Si arriba ya suena esa nota del acorde, doblarla a la octava no da cuerpo: entra la raíz.
      const claseArriba = claseDeAltura(altura);
      const sinDoblar = (intervalo) => (claseDeAltura(raiz + intervalo) === claseArriba ? 0 : intervalo);
      const crear = (alturaNueva) => (typeof window.createMidiNote === 'function'
        ? window.createMidiNote(alturaNueva, paso, duracion, velocidad)
        : { pitch: alturaNueva, startStep: paso, durationSteps: duracion, velocity: velocidad, selected: false });
      // Sobre un BAJO el cuerpo va ARRIBA, como la derecha de un pianista sobre su izquierda: 3ª y 5ª cerca del centro del
      // registro (Do4), conducidas por cercanía al mismo centro en cada golpe (ArranqueDeLaMano, voice-leading.js).
      if (lineaDeBajo) {
        const arriba = window.ArranqueDeLaMano ? window.ArranqueDeLaMano.inversionCercaDelCentro([raiz + tercera, raiz + quinta], 60, 52, 72) : null;
        for (const alturaNueva of arriba || []) { if (alturaNueva > altura + 2) { nuevas.push(crear(alturaNueva)); contadores.terceras += 1; } }
        continue;
      }
      const intervaloDeTercera = sinDoblar(tercera);
      const intervaloDeQuinta = sinDoblar(quinta);
      // Con un banco que empieza más arriba el acorde se INVIERTE en vez de salirse (12-28, ver vocesDelAcordeQueCaben).
      if (elBancoSubeElSuelo) {
        const vocesQueCaben = vocesDelAcordeQueCaben([intervaloDeTercera, intervaloDeQuinta, 0], raiz, claseArriba, bajarA, sueloDelCuerpo);
        const cuantasVoces = duracion >= PASOS_DE_NOTA_LARGA ? 2 : 1;
        vocesQueCaben.slice(0, cuantasVoces).forEach((alturaDeLaVoz, indiceDeLaVoz) => {
          nuevas.push(crear(alturaDeLaVoz));
          contadores[indiceDeLaVoz === 0 ? 'terceras' : 'quintas'] += 1;
        });
        continue;
      }
      const terceraAbajo = bajarA(intervaloDeTercera);
      // El cuerpo no baja de Mi2 (40): por debajo es el terreno del bajo, no de un colchón (2026-10-27).
      if (terceraAbajo >= SUELO_DEL_CUERPO) { nuevas.push(crear(terceraAbajo)); contadores.terceras += 1; }
      if (duracion >= PASOS_DE_NOTA_LARGA && intervaloDeQuinta !== intervaloDeTercera) {
        const quintaAbajo = bajarA(intervaloDeQuinta);
        if (quintaAbajo >= SUELO_DEL_CUERPO) { nuevas.push(crear(quintaAbajo)); contadores.quintas += 1; }
      }
    }
    if (!nuevas.length) return false;
    midiClip.notes = midiClip.notes.concat(nuevas);
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    contadores.clips += 1;
    const traza = clip.__compositionTrace || {};
    clip.__compositionTrace = Object.assign({}, traza, { cuerpoDelColchon: nuevas.length });
    return true;
  }

  function stats() { return Object.assign({ activo: window.CUERPO_DEL_COLCHON !== false }, contadores); }

  window.CuerpoDelColchon = { aplicar, stats, graveDelBancoEn };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] CuerpoDelColchon cargado');
})();
