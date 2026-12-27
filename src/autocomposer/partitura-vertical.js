/**
 * PARTITURA VERTICAL — el reparto de la banda, decidido ANTES de escribir (2026-11-03, PLAN-DIEZ F6.1 + F6.2).
 * ================================================================================================
 * Un arreglista reparte antes de que nadie toque: quién lleva la melodía, quién contesta, quién rellena, quién hace de
 * colchón, y en qué octava vive cada uno para que no se pisen. El motor lo hacía al revés: cada generador escribía a
 * ciegas, el pliegue al atril colocaba la octava de su pista sin mirar a las demás y, al final de la cadena,
 * `RegistroNegociado` comparaba el clip ya escrito con la tesitura que el solista hubiera publicado ESE rato
 * (aprendida del clip, o null si la voz descansaba) y movía octavas a posteriori. Dos dueños de la misma octava, y la
 * respuesta dependía del orden en que se regeneraban los clips.
 *
 * Aquí el reparto sale de lo que ya se sabe de antemano y no depende de ningún clip:
 *   · el PAPEL de cada pista en cada sección — la partitura del director (`DirectorMusical.papelDe`): protagonista,
 *     responde, acompaña, colchón, descansa;
 *   · la OCTAVA — el atril del género (`REGISTRO_POR_GENERO_Y_ATRIL`), con los choques separados AQUÍ: si el atril de un
 *     acompañante cae más de la mitad dentro del atril del solista de esa sección, se le da la octava de abajo (o la de
 *     arriba si abajo entra en el terreno del bajo). Es la misma regla de orquestación que aplicaba RegistroNegociado,
 *     con la diferencia de que se decide sobre las franjas de los dos, no sobre lo que uno de ellos acabó tocando.
 *
 * Lo lee el pliegue al atril del embudo (refresh-managed-clip-midi, `aplicarPliegueRegistroLead`), por el que pasa todo
 * generador al escribir su clip: así cada pista nace en su octava, sin tocar los generadores uno a uno. Y
 * `RegistroNegociado` pasa a COMPROBAR donde hay reparto: cuenta y anota en RedDeFallos lo que habría movido, sin mover.
 *
 * Primera tanda: las bandas de rock, pop, funk y soul (las que pidió el encargo). El resto de géneros sigue como estaba
 * —atril tal cual y negociación a posteriori— hasta que se mida su tanda.
 *
 *   PartituraVertical.activaPara(genero)                → ¿este género escribe con reparto?
 *   PartituraVertical.repartoDe(genero, pista, fase)     → { papel, octava: [min, max], solista, desplazamiento } | null
 *   PartituraVertical.repartoDeSeccion(genero, fase)     → { [pista]: reparto } de todas las pistas con atril
 *   PartituraVertical.informe(genero)                    → tabla por sección, para la consola
 */
(function () {
  'use strict';

  // Orchestral, cinematic, gospel y rnb entraron el 2026-11-06 (RegistroNegociado 400 → 60, 68 → 0, 397 → 0, 107 → 0 por
  // canción; censo de registro y armonía igual). Disco NO: su roce pad+strings (previo) pasaba de una novena menor a un
  // semitono en la misma octava al bajar las cuerdas al registro del pad. Antes, arreglar ese roce.
  const GENEROS_CON_REPARTO = new Set(['rock', 'pop', 'funk', 'soul', 'metal', 'punk', 'country', 'celtic', 'classical', 'newage', 'orchestral', 'cinematic', 'gospel', 'rnb']);
  // Las voces que pueden cantar. Si el protagonista de una sección no es una de ellas (los metales del clímax de soul,
  // el teclado del valle), el solista contra el que se reparte sigue siendo la voz de la canción: el clímax de soul es
  // la sección entera tomando el frente, y no por eso el teclado se va una octava arriba.
  const VOCES_QUE_CANTAN = ['lead', 'guitar_lead', 'melody', 'vocal'];
  // Quién se aparta: el acompañamiento armónico, y la lista es la de RegistroNegociado (un dueño; se lee, no se copia).
  // El pad ocupa ancho por diseño, los metales rematan por encima y el bajo es su registro: esos se quedan en su atril.
  const seAparta = (pista) => Boolean(window.RegistroNegociado && window.RegistroNegociado.ACOMPANANTES
    && window.RegistroNegociado.ACOMPANANTES.test(pista));
  const SUELO_DEL_ACOMPANAMIENTO = 48;   // por debajo de Do2 entra en el terreno del bajo
  const TECHO_DEL_ACOMPANAMIENTO = 88;
  const SOLAPE_MAXIMO = 0.5;

  function activaPara(genero) {
    return GENEROS_CON_REPARTO.has(String(genero || '').toLowerCase());
  }

  function atrilesDe(genero) {
    const tabla = (window.RegistroYAtrilData && window.RegistroYAtrilData.REGISTRO_POR_GENERO_Y_ATRIL)
      || (window.UtilesDeClipMidi && window.UtilesDeClipMidi.REGISTRO_POR_GENERO_Y_ATRIL) || {};
    return tabla[String(genero || '').toLowerCase()] || null;
  }

  function papelDe(genero, fase, pista) {
    const director = window.DirectorMusical;
    if (!director || typeof director.papelDe !== 'function') return null;
    try { return director.papelDe(genero, fase, pista) || null; }
    catch (e) { window.RedDeFallos?.avisar(e, 'PartituraVertical.papelDe'); return null; }
  }

  // La voz de la sección: la que canta de protagonista; si en esta sección no canta ninguna, la que canta en el groove;
  // y si el director no dirige el género, la voz de motivo que declara el mapa.
  function solistaDe(genero, fase) {
    const atriles = atrilesDe(genero) || {};
    for (const escena of [fase, 'groove']) {
      const voz = VOCES_QUE_CANTAN.find((pista) => atriles[pista] && papelDe(genero, escena, pista) === 'protagonista');
      if (voz) return voz;
    }
    const deMotivo = String((window.VOZ_DE_MOTIVO_POR_GENERO || {})[String(genero || '').toLowerCase()] || '').toLowerCase();
    return atriles[deMotivo] ? deMotivo : null;
  }

  function solape(propia, ajena) {
    const desde = Math.max(propia[0], ajena[0]);
    const hasta = Math.min(propia[1], ajena[1]);
    if (hasta <= desde) return 0;
    return (hasta - desde) / Math.max(1, propia[1] - propia[0]);
  }

  // Octava del acompañante frente al solista, con el criterio de RegistroNegociado: la suya si no se pisan; si no, la de
  // ABAJO en cuanto quepa sobre el bajo y mejore (el acompañamiento sostiene por debajo de la voz); la de arriba solo si
  // abajo no cabe. Probado «la primera que separe del todo»: en rock subía el teclado a 74-86, tintineando por encima de
  // la guitarra solista, que es lo que el techo del atril quitó el 10-27. Si nada mejora, la suya.
  function desplazamientoFrenteA(atril, delSolista) {
    const propio = solape(atril, delSolista);
    if (propio <= SOLAPE_MAXIMO) return 0;
    for (const salto of [-12, 12]) {
      if (atril[0] + salto < SUELO_DEL_ACOMPANAMIENTO || atril[1] + salto > TECHO_DEL_ACOMPANAMIENTO) continue;
      if (solape([atril[0] + salto, atril[1] + salto], delSolista) < propio) return salto;
    }
    return 0;
  }

  function repartoDe(genero, pista, fase) {
    if (!activaPara(genero)) return null;
    const atriles = atrilesDe(genero);
    const clavePista = String(pista || '').toLowerCase();
    const atril = atriles && atriles[clavePista];
    if (!Array.isArray(atril)) return null;
    const solista = solistaDe(genero, fase);
    const delSolista = solista && atriles[solista];
    const papel = papelDe(genero, fase, clavePista);
    // La protagonista de la sección (el teclado del valle) es la voz de ese tramo: no se aparta de nadie.
    const debeApartarse = solista && solista !== clavePista && papel !== 'protagonista' && seAparta(clavePista) && Array.isArray(delSolista);
    const desplazamiento = debeApartarse ? desplazamientoFrenteA(atril, delSolista) : 0;
    return {
      papel,
      octava: [atril[0] + desplazamiento, atril[1] + desplazamiento],
      solista,
      desplazamiento,
    };
  }

  function repartoDeSeccion(genero, fase) {
    const atriles = atrilesDe(genero);
    if (!activaPara(genero) || !atriles) return null;
    const reparto = {};
    for (const pista of Object.keys(atriles)) reparto[pista] = repartoDe(genero, pista, fase);
    return reparto;
  }

  function informe(genero) {
    const filas = [];
    for (const fase of ['intro', 'groove', 'build', 'peak', 'break', 'final', 'outro']) {
      const reparto = repartoDeSeccion(genero, fase) || {};
      for (const [pista, decision] of Object.entries(reparto)) {
        if (!decision) continue;
        filas.push({ fase, pista, papel: decision.papel, octava: decision.octava.join('-'), solista: decision.solista, salto: decision.desplazamiento });
      }
    }
    try { console.table(filas); } catch (e) { console.log(filas); }
    return filas;
  }

  // LA PERSONALIDAD DEL LEAD, POR CANCIÓN (2026-11-05, el usuario: «las frases del lead de trance se parecen mucho
  // entre canciones»). Medido en 6 canciones: las notas no se repiten (0 % de células de dos compases compartidas), pero
  // todas cantan en la misma franja (mediana 65-71, techo 71-76) y con la misma densidad (≈3 notas por compás, la mitad
  // negras). Eso es lo que las hace sonar a la misma canción. Cada canción elige aquí su sitio y su paso, sembrado por el
  // número de canción (determinista): un desplazamiento del atril del lead —lo leen el pliegue al atril y la octava del
  // tema del club, los dos dueños del registro— y un perfil de densidad que aplica la frase del banco al escribirse.
  const GENEROS_CON_LEAD_PERSONAL = new Set(['trance']);
  const DESPLAZAMIENTOS_DEL_LEAD = [-7, -3, 0, 4];
  const DENSIDADES_DEL_LEAD = ['normal', 'larga', 'corre'];
  function cancionActual() { return Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0)); }
  // EL SITIO DEL SOLISTA DE LA CARA (2026-11-26, juez de caras: cinematic asombro). El atril del lead de un género
  // está pensado para su solista habitual —en cinematic el chelo, 42-62— y una cara con otro solista lo hereda: la
  // celesta del asombro cantaba en 57-68 (media 64) cuando su brillo vive una octava más arriba. La cara lo dice con
  // `registroDelLead` (semitonos sobre el atril del género), y se suma al de la canción donde lo hay.
  // Las demás pistas, con `registroDeLasPistas` ({ keys: 12 }, 2026-12-26: el vibráfono y la campana de ambient luminoso, «la
  // más aguda», heredaban el atril de keys y arp del género, 55-72).
  function registroDelLeadDeLaCara(pista) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const nombreDePista = String(pista || '').toLowerCase();
    if (nombreDePista !== 'lead') return Number(((receta && receta.registroDeLasPistas) || {})[nombreDePista]) || 0;
    return Number(receta && receta.registroDelLead) || 0;
  }
  function registroDelLeadDeLaCancion(genero, pista) {
    const deLaCara = registroDelLeadDeLaCara(pista);
    if (!GENEROS_CON_LEAD_PERSONAL.has(String(genero || '').toLowerCase()) || String(pista || '').toLowerCase() !== 'lead') return deLaCara;
    return deLaCara + DESPLAZAMIENTOS_DEL_LEAD[(cancionActual() * 7 + 3) % DESPLAZAMIENTOS_DEL_LEAD.length];
  }
  function densidadDelLeadDeLaCancion(genero, pista) {
    if (!GENEROS_CON_LEAD_PERSONAL.has(String(genero || '').toLowerCase()) || String(pista || '').toLowerCase() !== 'lead') return 'normal';
    return DENSIDADES_DEL_LEAD[(cancionActual() * 5 + 1) % DENSIDADES_DEL_LEAD.length];
  }

  window.PartituraVertical = { activaPara, repartoDe, repartoDeSeccion, informe, registroDelLeadDeLaCancion, densidadDelLeadDeLaCancion };
})();
