/**
 * LAS VOCES SECUNDARIAS · quien acompaña al que canta
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14. Cuerpo idéntico línea por línea.
 *
 * La ruta de las pistas melódicas que NO son el solista: la segunda voz, el contracanto,
 * el instrumento que contesta. No necesitaba un solo ayudante nuevo para salir — todo lo
 * que usa ya estaba expuesto por las familias anteriores.
 */
(function() {
  'use strict';

  // CADA INSTRUMENTO DICE LA TONADA A SU MANERA (2026-11-08, caras de Asia oriental de asiandub). La cítara pulsada (koto,
  // dan tranh haciendo de guzheng) no sostiene: en la nota larga hace TRÉMOLO (el lunzhi del guzheng, la mano que repite
  // la cuerda) y deja pasar las notas rapidísimas del solista, que en ella no suenan. La flauta (shakuhachi) liga: sin
  // las notas de un paso, que alargan la anterior. Lo demás, la copia tal cual. Velocidad un poco por debajo del solista.
  function adornarHeterofoniaOriental(notas, banco) {
    // El gamelan (Asia 🏯, 11-09): peking del saron y kotekan de los gangsa, en asia-idioma.js.
    const delGamelan = window.AsiaIdioma ? window.AsiaIdioma.adornarSegundaVoz(notas, banco) : null;
    if (delGamelan) return delGamelan;
    const esCitara = /(koto|dantranh|guzheng|zither|psaltery)/.test(banco);
    const esFlauta = /(flute|shakuhachi|ney|bansuri)/.test(banco);
    const ordenadas = notas.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    const salida = [];
    for (let indice = 0; indice < ordenadas.length; indice += 1) {
      const nota = { ...ordenadas[indice], velocity: Math.round((Number(ordenadas[indice].velocity) || 80) * 0.85) };
      // La copia se protege al final de la cadena (nadie la re-registra): la flauta no baja de Do4, donde ya no tiene muestra.
      if (esFlauta) while (Number(nota.pitch) < 60) nota.pitch = Number(nota.pitch) + 12;
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      if ((esCitara || esFlauta) && duracion <= 1 && salida.length) {
        if (esFlauta) { const previa = salida[salida.length - 1]; previa.durationSteps = Math.max(1, Number(nota.startStep) + 1 - Number(previa.startStep)); }
        continue;
      }
      if (esCitara && duracion >= 8) {
        // Trémolo en semicorcheas que se va apagando, y la última deja sonar la cuerda.
        for (let paso = 0; paso < duracion; paso += 1) {
          const ultima = paso === duracion - 1;
          salida.push({ ...nota, startStep: Number(nota.startStep) + paso, durationSteps: ultima ? 2 : 1,
            velocity: Math.max(20, Math.round(nota.velocity * (paso % 2 ? 0.7 : 0.85) * (1 - paso / (duracion * 2.5)))) });
        }
        continue;
      }
      salida.push(nota);
    }
    return salida.length >= 3 ? salida : notas;
  }

  function generarMelodicoSecundario(midiClip, contexto) {
    const { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, sectionForClip, keyShiftForClip, isLeadLikeSecondary, genreForLead, traceComposition } = contexto;
    delete midiClip.__heterofonia;   // el sello vale para ESTA escritura: si hoy no copia al lead, sostiene
    // FRASE MADRE (07-23, "cada uno a su cuento / demasiadas voces con entidad"): en las secciones
    // FUERTES la 2ª voz melódica (ney/winds/2ª guitarra) DOBLA el motivo del lead a una 3ª armónica
    // en vez de inventar OTRA melodía → refuerza el tema (una banda dobla, no compite). En secciones
    // no-fuertes conserva su comportamiento (respuesta/contramelodía).
    // 'instrument' en classical/orchestral: el plan de capas PROMETE que "dobla el tutti en el
    // clímax" (section-layer-plan) pero el regex de lead-like no lo incluía → generaba OTRA
    // melodía n-gram justo en el peak (politextura en el clímax). Aquí toma la ruta de doblaje.
    const dobleClasicoInstrument = /^instrument/.test(String(trackLower || ''))
      && /^(classical|orchestral|cinematic)$/.test(String(genreForLead || ''));
    // ACÚSTICO NO DOBLA (2026-08-07, oído tras subir: "melodías un poco disonantes en
    // acústicos"): su blueprint declara "la flauta CONTESTA (no acompaña de continuo)"
    // — pero en secciones fuertes entraba por aquí y DOBLABA al lead; el doblado rancio
    // (regenerado con retraso) más las notas de paso del generador lírico daban 2ª
    // menor sostenida (medido 6,9%: B4 vs C5). En acústico la flauta responde SIEMPRE
    // (la antifonía de abajo, que para él pierde su exclusión de sección fuerte).
    const generoQueNoDobla = /^(acustico)$/.test(String(genreForLead || ''));
    // HETEROFONÍA (2026-08-09). La música árabe e india no es polifónica: es HETEROFÓNICA —
    // todas las voces tocan LA MISMA melodía, cada una con sus adornos y su registro. Aquí
    // cada voz melódica desarrollaba su propio motivo (el estado del motivo es por voz en
    // MaqamMelodyGenerator, separado a propósito para que no se entrelazaran las frases), y
    // el resultado son tres melodías independientes sobre el mismo modo, que chocan aunque
    // todas sean diatónicas. Medido en árabe: solo el 16-27% de los solapes van al unísono
    // —en heterofonía debería ser la mayoría— y el 25-30% son disonantes, contra el 21% del
    // jazz, donde la independencia sí es lo correcto. En indio, 29-32%.
    //
    // Dos cosas cambian para estos géneros, y las dos son de estilo, no de código:
    //  · el doblaje deja de ser exclusivo de las secciones fuertes — la heterofonía es la
    //    textura de base, no un refuerzo de clímax;
    //  · se dobla en OCTAVA o al unísono, nunca en 3ª o 6ª: armonizar por terceras una
    //    melodía de maqam es exactamente lo que no se hace en esta música.
    // NO IMPLEMENTADO TODAVÍA, y aquí está el porqué: se probó a activar el doblaje en todas
    // las secciones para estos géneros y a doblar en octava/unísono en vez de 3ª y 6ª. No tuvo
    // ningún efecto porque en árabe este bloque NO LLEGA A ESCRIBIR — un contador temporal dio
    // `entra: 0, sinLead: 4`, o sea que `strings` e `instrument` no pasan el gate lead-like o
    // no encuentran clip de lead. Antes de volver a intentarlo hay que resolver ESO; cambiar la
    // tabla de intervalos sin eso es escribir código que no corre.
    // En el maqam el doblaje NO es un refuerzo de clímax sino la textura de base: la
    // heterofonía es constante, así que estos géneros doblan en todas las secciones.
    // Balkan entra aquí por su violín (ver balkanViolinHeterofonia en refresh-managed-clip-midi):
    // en la boda el violín va con el clarinete de principio a fin, no solo en el estribillo.
    // Y LA CARA QUE LA DECLARA (2026-11-08, `heterofonia: true`: koto-dub y pagoda de asiandub). La música de koto
    // (sankyoku: koto, shamisen y shakuhachi) y la de cámara china (erhu y guzheng) también son heterofónicas: la segunda
    // voz toca la tonada del solista con sus propios adornos (adornarHeterofoniaOriental).
    const heterofoniaDeLaCara = (window.state?.autoComposerSongRecipe || {}).heterofonia === true
      && String(trackLower || '').toLowerCase() === 'instrument';
    const heterofoniaBalcanica = heterofoniaDeLaCara || (/^balkan$/.test(String(genreForLead || ''))
      && String(trackLower || '').toLowerCase() === 'instrument' && window.BALKAN_VIOLIN_HETEROFONIA !== false);
    const doblaEnTodaSeccion = heterofoniaBalcanica || /^(arabic|indian)$/.test(String(genreForLead || ''));
    if (!generoQueNoDobla
        && (isLeadLikeSecondary || dobleClasicoInstrument)
        && (doblaEnTodaSeccion
          || /(chorus|solo|drop|peak|final|lift|estribillo|climax)/.test(String(sectionForClip || '').toLowerCase()))
        && typeof window.getClipsForTrack === 'function' && typeof getMidiClip === 'function') {
      // EL CLIP DEL LEAD QUE CONTIENE ESTE COMPÁS, no el que empieza en el mismo (2026-08-09).
      // Buscar por startBar idéntico exige que las dos pistas tengan clips de la MISMA
      // longitud y alineados, y cuando no lo están el doblaje no encuentra nada y la voz
      // secundaria se va a componer por su cuenta — en silencio, sin que se note. Medido con
      // un contador: en árabe fallaba las 4 veces de 4, y hasta en classical, que es donde
      // este doblaje se diseñó, fallaba 14 de 44 (un 32%). Ahora se localiza el clip del lead
      // que cubre el compás y sus notas se realinean al origen del clip secundario.
      const compasDeEsteClip = Math.round(Number(clip.startBar) || 0);
      const buscarPorSolape = true;
      // La `segunda_voz` de la mezcla dobla la pista en la que CANTA la base (instrument en techno,
      // guitar_lead en rock…), que es donde el alma pone su voz (capas-del-alma.js, 2026-10-06).
      const pistaDelLeadADoblar = (String(trackLower || '').toLowerCase() === 'segunda_voz' && window.RepartoDePapeles)
        ? window.RepartoDePapeles.pistaDeVozDe(state.autoComposerGenre) : 'lead';
      const lc = (window.getClipsForTrack(pistaDelLeadADoblar) || []).find((c) => {
        const inicioLead = Math.round(Number(c.startBar) || 0);
        if (!buscarPorSolape) return inicioLead === compasDeEsteClip;
        const compasesLead = Math.max(1, Math.round(Number(c.durationBars) || 1));
        return compasDeEsteClip >= inicioLead && compasDeEsteClip < inicioLead + compasesLead;
      });
      const leadMc = (lc && lc.midiClipId) ? getMidiClip(lc.midiClipId) : null;
      const pasosPorCompasDbl = window.STEPS || 16;
      const desfaseDelLead = (Math.round(Number((lc || {}).startBar) || 0) - compasDeEsteClip) * pasosPorCompasDbl;
      const largoDeEsteClip = Math.max(1, Math.round(Number(clip.durationBars) || 1)) * pasosPorCompasDbl;
      const leadNotes = (leadMc && Array.isArray(leadMc.notes))
        ? leadMc.notes
          .filter((n) => n && Number.isFinite(n.pitch))
          .map((n) => ((desfaseDelLead === 0) ? n : { ...n, startStep: (Number(n.startStep) || 0) + desfaseDelLead }))
          .filter((n) => (Number(n.startStep) || 0) >= 0 && (Number(n.startStep) || 0) < largoDeEsteClip)
        : [];
      if (leadNotes.length >= 3) {
        // Cuantizar a la escala del género con la FIRMA correcta (pitch, tónica, intervalos): sin
        // los 3 args la 3ª +4 quedaba CRUDA (no diatónica) → disonaba sobre la armonía.
        const intervalsDbl = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
        const tonicaDbl = (Number(state.autoComposerPhraseRoot) || 60) + (Number(keyShiftForClip) || 0);
        const snap = (Array.isArray(intervalsDbl) && intervalsDbl.length && typeof window.quantizeToGenreScale === 'function')
          ? (p) => window.quantizeToGenreScale(Math.round(Number(p) || 60), tonicaDbl, intervalsDbl) : null;
        // TECHO DEL DOBLAJE (2026-07-28, oído: "hay una nota que se sale por arriba y es la
        // que hace pitar todo"). La 2ª voz doblaba SIEMPRE una 3ª por ENCIMA del lead, sin
        // límite: cuando el lead ya cantaba arriba, la doblada se salía del registro del
        // instrumento y chirriaba. En la traza del usuario se veía el clarinete en 93 y el
        // violín spiccato en 88, con el lead en 84.
        //
        // La cura es la que aplicaría un arreglista: si la 3ª no cabe arriba, se dobla por
        // DEBAJO (6ª abajo = la misma nota del acorde, otra octava). No se recorta la nota
        // —eso aplanaría la melodía contra el techo, que es peor— se INVIERTE el intervalo.
        // El techo sale de la propia melodía y del tope del compositor (84 = C6), así que
        // no hace falta arrastrar aquí la tabla de registros por instrumento.
        const cimaDelLead = Math.max(...leadNotes.map((n) => Math.round(Number(n.pitch)) || 0));
        const techoDelDoblaje = Math.min(84, cimaDelLead + 3);
        // ANCLA AL ACORDE en las notas SOSTENIDAS (2026-08-02): la 3ª diatónica sobre el
        // lead cae a veces fuera del acorde del compás y se SOSTIENE — lead en B sobre Em
        // → doblado en D# (la sensible) aguantado contra el arpegio de i: medido en
        // orchestral 18,6% de 9ª menor keys×winds. Un arreglista dobla en 3ªs pero
        // asienta las notas LARGAS en nota del acorde; las cortas son paso y se dejan
        // diatónicas (el roce de un paso no lo oye nadie y da vida a la línea).
        const STEPS_DBL = window.STEPS || 16;
        const anclarSostenidaAlAcorde = (pitchSnapped, startStep, dur) => {
          if (dur < 3) return pitchSnapped;
          const rootBar = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length)
            ? Number(chordRootPerBarForClip[Math.floor(startStep / STEPS_DBL) % chordRootPerBarForClip.length])
            : Number(chordRootForClip);
          if (!Number.isFinite(rootBar)) return pitchSnapped;
          const calidad = window.UtilesDeClipMidi.acordeDiatonicoDesde(rootBar, 3, 10);
          const claseRaiz = ((Math.round(rootBar) % 12) + 12) % 12;
          const clasesAcorde = new Set([0, calidad.tercera, calidad.quinta]
            .map((x) => (claseRaiz + (((x % 12) + 12) % 12)) % 12));
          if (clasesAcorde.has(((pitchSnapped % 12) + 12) % 12)) return pitchSnapped;
          for (let delta = 1; delta <= 4; delta += 1) {
            for (const signo of [-1, 1]) {   // preferir bajar: la 3ª+snap suele pasarse por arriba
              const candidata = pitchSnapped + signo * delta;
              if (clasesAcorde.has(((candidata % 12) + 12) % 12)) return candidata;
            }
          }
          return pitchSnapped;
        };
        // CADA VOZ DOBLA A SU INTERVALO (2026-08-05, oído: "los instrumentos compiten
        // entre sí" / "no parece que toquen la misma canción"). Todas las voces
        // secundarias doblaban al lead con la MISMA fórmula (+4 y snap), así que dos
        // pistas distintas producían clips byte a byte IDÉNTICOS: medido en classical,
        // `winds` ≡ `instrument` en clips enteros y 58 % de los pasos polifónicos con
        // unísono exacto entre dos pistas — dos timbres tocando la misma nota en la misma
        // octava, que es la definición de competir. En una orquesta, si dos instrumentos
        // doblan la melodía, lo hacen a DISTINTO intervalo o en distinta octava.
        // El intervalo se deriva del NOMBRE de la pista (estable, sin estado compartido):
        // 3ª arriba · 6ª abajo · octava abajo · 5ª arriba. Todos son notas del acorde, así
        // que el ancla diatónica de abajo sigue funcionando igual.
        // TABLA EXPLÍCITA, NO HASH (2026-08-05, segunda pasada): repartir por hash del
        // nombre parecía elegante y colisionaba — `winds` e `instrument` caían en el MISMO
        // índice y seguían saliendo idénticas, que era justo el bug. Además, esto no es un
        // sorteo: es orquestación, y se decide por escrito. Cada atril, su intervalo:
        //   winds  +4  la madera brilla una 3ª sobre el solista
        //   instrument −8  el segundo atril responde una 6ª por debajo (otro registro)
        //   strings −12 la sección sostiene la octava grave
        //   brass   +7  los metales abren la quinta
        //   keys/arp: octava abajo / arriba, que es como se dobla un teclado
        const DOBLAJE_POR_ATRIL = {
          winds: 4, instrument: -8, strings: -12, brass: 7, keys: -12, arp: 12, harmony: -8,
        };
        // PROBADO Y DESCARTADO para el maqam (2026-08-09): doblar en OCTAVA/UNÍSONO en vez de
        // por atril, que es lo que pide la teoría —armonizar una melodía modal en 3ª y 6ª la
        // convierte en un acorde paralelo, de otra música—. Empeora, y mucho: la disonancia
        // contra el lead pasa de 8 % a 36-41 %. La razón es que el doblaje al unísono SIGUE
        // pasando por el snap a escala y el ancla al acorde de más abajo, y esos dos lo
        // desvían de la nota exacta del lead dejándolo a un semitono; con un intervalo real
        // (−8, +4) el ancla produce una voz coherente. Curiosamente strings×instrument sí
        // salía perfecto (98 % unísono), porque ambos se desviaban igual.
        const claveVoz = String(trackLower || trackId || '').toLowerCase();
        const intervaloDoblaje = (Number.isFinite(DOBLAJE_POR_ATRIL[claveVoz]) ? DOBLAJE_POR_ATRIL[claveVoz] : 4);
        // CONTRAPUNTO EN EL SEGUNDO ATRIL (apply-counterpoint.js, 2026-08-22). En la familia
        // orquestal, `instrument` deja de DOBLAR al lead a la 6ª y pasa a ser una voz propia:
        // ritmo complementario, movimiento contrario, consonante en lo fuerte. winds (+4) y
        // strings (−12) siguen doblando: una madera que brilla la 3ª y una sección que
        // sostiene la octava son orquestación; lo que faltaba era UNA voz independiente.
        // QUÉ PISTA LLEVA LA VOZ PROPIA, POR GÉNERO (2026-08-30). El motor de contrapunto
        // estaba bien hecho pero MAL POBLADO: solo lo veían cuatro géneros y solo por la
        // pista `instrument`. En celta y en gypsy swing hay un segundo atril declarado en
        // el blueprint que estaba DOBLANDO en paralelo con el mismo ritmo — justo lo que
        // este motor existe para evitar. La tabla es explícita (género → pista) y no un
        // regex: cada fila tiene que corresponder a una pista que ese blueprint crea de
        // verdad, o el "enchufe" sería una ampliación muerta.
        //   classical/orchestral/cinematic/medieval → instrument (el de 2026-08-22)
        //   celtic    → flute: en una sesión el whistle CONTESTA al fiddle, no le hace
        //               terceras paralelas (y sin fila caía al doblaje +4 por defecto).
        //   gypsyswing→ strings: el blueprint la llama literalmente "Second Violin".
        // NO se amplía a árabe/indio/balcánica: su segunda voz es HETEROFÓNICA u
        // homorrítmica por idioma, y el contrapunto de especies les pondría encima la
        // gramática de otra música (ya medido con el maqam, ver el comentario de arriba).
        const PISTA_CON_VOZ_PROPIA = {
          classical: 'instrument', orchestral: 'instrument',
          cinematic: 'instrument', medieval: 'instrument',
          celtic: 'flute',
          gypsyswing: 'strings',
        };
        const generoContrapunto = String(state.autoComposerGenre || '').toLowerCase();
        const pistaConVozPropia = PISTA_CON_VOZ_PROPIA[generoContrapunto]
          || PISTA_CON_VOZ_PROPIA[generoContrapunto.split('-')[0]];
        const quiereContrapunto = window.ORCHESTRAL_COUNTERPOINT !== false
          && !!pistaConVozPropia
          && claveVoz === pistaConVozPropia
          && typeof window.derivarContrapuntoDeSegundoAtril === 'function';
        const notasContrapunto = quiereContrapunto
          ? window.derivarContrapuntoDeSegundoAtril(leadNotes, {
            stepsPerBar: pasosPorCompasDbl,
            lengthSteps: largoDeEsteClip,
            seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
            snap: snap || ((p) => Math.round(p)),
            anclar: anclarSostenidaAlAcorde,
            velocidad: (leadNotes.reduce((s, n) => s + (Number(n.velocity) || 80), 0) / leadNotes.length) * 0.8,
            // Atril agudo (flauta, violín, whistle…) → la voz va por ENCIMA del lead.
            arriba: /(flute|piccolo|whistle|recorder|violin|oboe|clarinet|fiddle)/.test(String(window.UtilesDeClipMidi.bancoEfectivoDePista(trackId) || '').toLowerCase()),
          })
          : null;
        // LA MISMA NOTA, NO OTRA (heterofonía balcánica). Sin snap ni ancla: el comentario del
        // maqam de arriba mide que esos dos desvían el unísono a un semitono del lead. La copia
        // es exacta; los adornos propios del violín los pone applyBalkanIdiom (papel 'heterofonia').
        const copiaDeLaTonada = (!notasContrapunto && heterofoniaBalcanica)
          ? leadNotes.map((n) => ({ ...n, pitch: Math.round(Number(n.pitch)), selected: false }))
          : null;
        const notasHeterofonia = copiaDeLaTonada && heterofoniaDeLaCara
          ? adornarHeterofoniaOriental(copiaDeLaTonada, String(window.UtilesDeClipMidi.bancoEfectivoDePista(trackId) || '').toLowerCase())
          : copiaDeLaTonada;
        const notasDoble = notasContrapunto || notasHeterofonia || leadNotes.map((n) => {
          let pitch = Math.round(Number(n.pitch)) + intervaloDoblaje;   // (se cuantiza a diatónica)
          if (snap) { try { pitch = snap(pitch); } catch (e) { window.RedDeFallos?.avisar(e, "usar +4 crudo"); } }
          // Invertir, no recortar: la 3ª arriba pasa a 6ª abajo (misma nota del acorde).
          // Solo aplica a los doblajes que SUBEN; los que ya van abajo no tienen techo que cruzar.
          if (intervaloDoblaje > 0 && pitch > techoDelDoblaje) {
            let invertida = pitch - 12;
            if (snap) { try { invertida = snap(invertida); } catch (e) { window.RedDeFallos?.avisar(e, "ya está"); } }
            // Solo si no se hunde por debajo del lead más de una octava (dejaría de doblar).
            if (invertida >= cimaDelLead - 14) pitch = invertida;
          }
          const dur = Math.max(1, Math.round(Number(n.durationSteps) || 1));
          pitch = anclarSostenidaAlAcorde(pitch, Math.round(Number(n.startStep) || 0), dur);
          const vel = Math.round((Number(n.velocity) || 80) * 0.82);   // por debajo del lead (dobla, no tapa)
          return (typeof createMidiNote === 'function')
            ? createMidiNote(pitch, Math.round(Number(n.startStep) || 0), dur, vel)
            : { pitch, startStep: Math.round(Number(n.startStep) || 0), durationSteps: dur, velocity: vel, selected: false };
        });
        if (notasDoble.length >= 3) {
          if (notasContrapunto) midiClip.__contrapunto = true;   // lo lee el sello del rastro de abajo
          if (notasHeterofonia) midiClip.__heterofonia = true; else delete midiClip.__heterofonia;
          midiClip.notes = notasDoble;
          midiClip.length = Number(leadMc.length) || (Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1))) * (window.STEPS || 16));
          if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
          midiClip.modifiedAt = Date.now();
          // SELLO DE LA FUENTE (2026-07-29). Este clip es una FOTO del lead en este
          // instante: copia sus notas y las dobla. Si el lead se regenera después —por
          // frescura, por el reconciliador de tónica, por cambio de sección— el doblado se
          // queda doblando una melodía QUE YA NO EXISTE, y dos voces que deberían ir en
          // terceras acaban a distancia de 2ª menor. Medido en orchestral: 21,2% de 2ª
          // menor entre `instrument` y `lead`, el peor choque del informe.
          // Guardando de qué versión del lead se copió, el mantenimiento puede detectar el
          // desfase y regenerarlo (ver run-bar-maintenance). Sin esto no hay forma de
          // saber que está caducado: sus notas son perfectamente válidas, sólo que de otra
          // melodía.
          midiClip.__dobladoDeClip = String(leadMc.id || (lc && lc.midiClipId) || '');
          midiClip.__dobladoDeVersion = Number(leadMc.modifiedAt) || 0;
          // PLIEGUE POR BANCO también aquí (oído 2026-08-07 "la travesera estira notas",
          // asiandub): este camino retorna ANTES del pliegue general de la ruta
          // secundaria, así que `instrument = lead − 8` mandaba a la flauta notas 55-58
          // — por debajo de su primera muestra (59) → sample estirado hacia abajo.
          const bancoDobleFold = window.UtilesDeClipMidi.bancoEfectivoDePista(trackId);
          // …menos la segunda voz del gamelan (Asia 🏯, 11-09): adornarSegundaVoz ya la escribe dentro de su teclado y una
          // octava sobre el balungan, y este pliegue devolvía la línea entera a la octava de abajo (medido: 74-84 → 62-72,
          // el peking nota por nota encima del saron).
          const yaColocadaEnSuTeclado = Boolean(notasHeterofonia) && window.AsiaIdioma?.tecladoFijo?.() === true;
            if (bancoDobleFold && !yaColocadaEnSuTeclado) window.UtilesDeClipMidi.aplicarPliegueRegistroLead(midiClip, { trackInstrumentBankForFold: bancoDobleFold, trackIdParaRegistro: trackId });
          traceComposition({ generator: midiClip.__contrapunto ? 'SecondaryCounterpoint' : (notasHeterofonia ? 'BalkanHeterofonia' : 'SecondaryDoublesLead'), role: 'secondary-lead' });
          return true;
        }
      }
    }
    // ── ANTIFONÍA REAL (Fase 4, auditoría 07-23): en secciones NO-fuertes la 2ª voz generaba
    // una melodía INDEPENDIENTE (otro n-gram, otro contorno) que COMPETÍA con el lead — la
    // "politextura" que el propio plan de capas diagnostica. Ahora RESPONDE: calla en los
    // compases donde el lead canta denso, y en los compases ralos contesta con el motivo del
    // lead INVERTIDO (movimiento contrario = derivado del tema, no material ajeno), colocado
    // en la 2ª mitad del compás (pregunta→respuesta) y en registro RELATIVO al lead real
    // (5ª sobre su mediana — no la ventana fija 62-86).
    if (isLeadLikeSecondary
        && (generoQueNoDobla || !/(chorus|solo|drop|peak|final|lift|estribillo|climax)/.test(String(sectionForClip || '').toLowerCase()))
        && typeof window.getClipsForTrack === 'function' && typeof getMidiClip === 'function') {
      const lcAnt = (window.getClipsForTrack('lead') || []).find((c) => Math.round(Number(c.startBar) || 0) === Math.round(Number(clip.startBar) || 0));
      const leadMcAnt = (lcAnt && lcAnt.midiClipId) ? getMidiClip(lcAnt.midiClipId) : null;
      const leadNotesAnt = (leadMcAnt && Array.isArray(leadMcAnt.notes)) ? leadMcAnt.notes.filter((n) => n && Number.isFinite(n.pitch)) : [];
      if (leadNotesAnt.length >= 4) {
        const SPBAnt = window.STEPS || 16;
        const clipBarsAnt = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
        const ordenAnt = leadNotesAnt.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
        const notasPorCompasAnt = {};
        for (const n of ordenAnt) {
          const b = Math.floor((Number(n.startStep) || 0) / SPBAnt);
          notasPorCompasAnt[b] = (notasPorCompasAnt[b] || 0) + 1;
        }
        const cabezaAnt = ordenAnt.slice(0, 4);
        const pitchesLeadAnt = ordenAnt.map((n) => Number(n.pitch)).filter(Number.isFinite).sort((a, b) => a - b);
        const medianaLeadAnt = pitchesLeadAnt[Math.floor(pitchesLeadAnt.length / 2)] || 64;
        const intervalsAnt = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
        const tonicaAnt = (Number(state.autoComposerPhraseRoot) || 60) + (Number(keyShiftForClip) || 0);
        const snapAnt = (Array.isArray(intervalsAnt) && intervalsAnt.length && typeof window.quantizeToGenreScale === 'function')
          ? (p) => window.quantizeToGenreScale(Math.round(Number(p) || 60), tonicaAnt, intervalsAnt) : (p) => Math.round(p);
        const notasResp = [];
        for (let b = 0; b < clipBarsAnt; b += 1) {
          if ((notasPorCompasAnt[b] || 0) > 2) continue;   // el lead canta → la 2ª voz CALLA
          const inicioResp = b * SPBAnt + Math.floor(SPBAnt / 2);   // responde en la 2ª mitad
          let paseoAnt = medianaLeadAnt + 7;                        // una 5ª sobre el lead real
          for (let i = 0; i < cabezaAnt.length; i += 1) {
            if (i > 0) {
              const deltaAnt = (Number(cabezaAnt[i].pitch) || 60) - (Number(cabezaAnt[i - 1].pitch) || 60);
              paseoAnt -= deltaAnt;   // INVERSIÓN: donde el tema sube, la respuesta baja
            }
            let pitchAnt = snapAnt(paseoAnt);
            // ANCLA AL ACORDE DEL COMPÁS (2026-08-12, último motor del choque vertical:
            // arabic 6,6% / asiandub 4,8% de 2ª menor instrument×strings). El snap a
            // escala deja notas "correctas" que rozan a semitono con el acorde sonando.
            // La respuesta es acompañamiento: sus tiempos fuertes (1ª nota de la
            // respuesta) se atraen a la nota de acorde más cercana del compás — el mismo
            // gesto que curó al lead en b97980f. Las notas de paso (i>0) se quedan.
            if (i === 0 && Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length) {
              const raizCompasAnt = Number(chordRootPerBarForClip[Math.min(b, chordRootPerBarForClip.length - 1)]);
              if (Number.isFinite(raizCompasAnt)) {
                const acordeAnt = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizCompasAnt, null, null);
                const tonosAcordeAnt = [0, acordeAnt.tercera, acordeAnt.quinta].map((x) => (((raizCompasAnt + x) % 12) + 12) % 12);
                let mejorAnt = pitchAnt; let distMin = 99;
                for (let d = -2; d <= 2; d += 1) {
                  const cand = pitchAnt + d;
                  if (tonosAcordeAnt.includes(((cand % 12) + 12) % 12) && Math.abs(d) < distMin) {
                    mejorAnt = cand; distMin = Math.abs(d);
                  }
                }
                pitchAnt = mejorAnt;
              }
            }
            while (pitchAnt > 88) pitchAnt -= 12;
            while (pitchAnt < 55) pitchAnt += 12;
            const stepAnt = inicioResp + i * 2;
            if (stepAnt >= (b + 1) * SPBAnt) break;
            notasResp.push(typeof createMidiNote === 'function'
              ? createMidiNote(pitchAnt, stepAnt, 2, 62)
              : { pitch: pitchAnt, startStep: stepAnt, durationSteps: 2, velocity: 62, selected: false });
          }
        }
        if (notasResp.length >= 3) {
          midiClip.notes = notasResp;
          midiClip.length = clipBarsAnt * SPBAnt;
          // Mismo pliegue por banco que el doblaje: el suelo fijo 55 de la respuesta
          // queda BAJO la primera muestra de algunos bancos (transverse-flute: 59).
          const bancoAntFold = window.UtilesDeClipMidi.bancoEfectivoDePista(trackId);
            if (bancoAntFold) window.UtilesDeClipMidi.aplicarPliegueRegistroLead(midiClip, { trackInstrumentBankForFold: bancoAntFold, trackIdParaRegistro: trackId });
          if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
          midiClip.modifiedAt = Date.now();
          traceComposition({ generator: 'SecondaryAntiphony', role: 'secondary-response' });
          return true;
        }
      }
    }
    const secondarySeedBase = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId) ^ 0x9e3779b9;
    let secondaryRandState = secondarySeedBase >>> 0;
    const secondaryRand = () => {
      secondaryRandState = (Math.imul(secondaryRandState ^ (secondaryRandState >>> 15), 2246822507) + 3266489909) >>> 0;
      secondaryRandState = Math.imul(secondaryRandState ^ (secondaryRandState >>> 13), 3266489909) >>> 0;
      return ((secondaryRandState ^ (secondaryRandState >>> 16)) >>> 0) / 4294967296;
    };
    if (typeof window.SymbolicComposer.beginSyncCycle === "function") {
      window.SymbolicComposer.beginSyncCycle(`refresh-sec:${trackId}:${Date.now()}`);
    }
    // FUSIÓN: la capa SECUNDARIA (pad/arp) adopta el género secundario pronto (sesgo por rol) →
    // lleva el "otro mundo" mientras el lead ancla el primario → los dos géneros suenan juntos.
    const secGenre = (typeof window.getBlendedGenreForRole === "function")
      ? window.getBlendedGenreForRole("secondary")
      : ((typeof window.getBlendedGenre === "function") ? window.getBlendedGenre() : state.autoComposerGenre);
    // GYPSYSWING: EL COLCHÓN SOSTIENE EL ACORDE, NO SOLEA (2026-08-04, informe integral).
    // strings e instrument recibían aquí su PROPIA melodía del mismo generador virtuoso que
    // el lead: tres solistas a la vez paseando por la escala HÚNGARA, que está llena de
    // semitonos adyacentes (G-F#, D-D#, A-A#) — medido: el peor choque vertical del catálogo
    // (38 % de 2ª menor chords×strings, 23 pasos lead×strings). En una banda manouche,
    // mientras el solista habla el violín 2º y el acordeón SOSTIENEN el acorde; el doblaje a
    // 3ª en secciones fuertes ya lo pone SecondaryDoublesLead más arriba. Aquí, el resto del
    // tiempo: dos notas TENIDAS del acorde diatónico del compás (raíz+3ª correcta vía
    // acordeDiatonicoDesde, el helper canónico) — el acorde húngaro de G es G-A#-D, sin
    // semitonos internos, así que el choque desaparece POR CONSTRUCCIÓN, no por parche.
    if (String(secGenre || "").toLowerCase() === "gypsyswing"
        && /(strings|instrument)/.test(String(trackLower || ""))
       
        && typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === "function") {
      const SPBg = window.STEPS || 16;
      // TODO EL CLIP, no 8 compases (2026-08-04, segunda pasada): el tope en 8 dejaba a
      // los clips de 16 ciclando la primera mitad — strings e instrument quedaban en
      // acordes de compases DISTINTOS a partir del 8 (medido: A3 vs A#4 en el compás 19,
      // 72 pasos de 9ª menor entre las dos capas del MISMO colchón). El builder del array
      // ya cubre 16; el escritor debe cubrir lo mismo.
      const barsG = Math.max(1, Math.min(16, Math.round(Number(clip.durationBars) || 1)));
      const seedColchon = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
      const notasColchon = [];
      // NOTAS GUÍA, NO UN ACORDE PARADO (2026-09-29, censo de gypsyswing: strings BUCLE/RÍGIDO/COLA-
      // RECICLADA en 3 de 3 — un ritmo, dos figuras, nada nuevo desde el compás 9). La sección que
      // respalda al solista en el swing no sostiene raíz+3ª en redondas: lleva las NOTAS GUÍA (3ª y
      // 7ª; en los menores la 6ª, el m6 manouche, la misma sexta de la pompe) y cada voz va a la nota
      // más CERCANA del acorde siguiente — una línea que se mueve por semitonos y tonos mientras la
      // armonía cambia. El ritmo lo pone la política del colchón (colchon-por-excepcion.js, modo
      // 'tenido'). Probado también un Charleston al cerrar cada frase: los lectores lo leían como
      // bucle (BUCLE 3/3, RÍGIDO 2/3) y sin él no quedaba ningún hallazgo en la pista. Registro: el
      // del atril de la pista, para que el pliegue no deshaga la conducción de voces.
      // Solo strings (instrument sigue con su 3ª arriba). Knob: window.COLCHON_GITANO_GUIAS = false.
      if (window.COLCHON_GITANO_GUIAS !== false && /strings/.test(String(trackLower || ""))) {
        const escalaGuias = (typeof window.gradosParaJuzgarAfinacion === "function") ? window.gradosParaJuzgarAfinacion("colchonGitano") : null;
        const clasesGuias = new Set((Array.isArray(escalaGuias) ? escalaGuias : []).map((g) => (((Number(g) % 12) + 12) % 12)));
        const tonicaGuias = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
        const enEscala = (pitch) => !clasesGuias.size || clasesGuias.has((((pitch - tonicaGuias) % 12) + 12) % 12);
        const atrilGuias = ((window.UtilesDeClipMidi.REGISTRO_POR_GENERO_Y_ATRIL || {}).gypsyswing || {}).strings || [50, 66];
        const [sueloGuias, techoGuias] = atrilGuias;
        const cercana = (clase, previa) => {
          let mejor = null;
          for (let alto = sueloGuias; alto <= techoGuias; alto += 1) {
            if ((((alto - clase) % 12) + 12) % 12 !== 0) continue;
            if (mejor === null || Math.abs(alto - previa) < Math.abs(mejor - previa)) mejor = alto;
          }
          return mejor;
        };
        let voces = [sueloGuias + 6, techoGuias - 4];
        const guias = [];
        for (let b = 0; b < barsG; b += 1) {
          const raizBar = Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[b]))
            ? Number(chordRootPerBarForClip[b]) : (Number(chordRootForClip) || 55);
          const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizBar, 3, 10);
          const tercera = Number(acorde && acorde.tercera) || 3;
          const septima = Number(acorde && acorde.septima) || 10;
          const sexta = raizBar + 9;
          const segunda = (tercera === 3 && enEscala(sexta)) ? 9 : septima;
          const claseTercera = (((raizBar + tercera) % 12) + 12) % 12;
          const claseSegunda = (((raizBar + segunda) % 12) + 12) % 12;
          const altaTercera = cercana(claseTercera, voces[0]);
          const altaSegunda = cercana(claseSegunda, voces[1]);
          // Nunca a semitono ni en unísono entre las dos voces: si chocan, la de arriba cambia de octava.
          let arriba = altaSegunda;
          if (Math.abs(arriba - altaTercera) <= 1) arriba = arriba + 12 <= techoGuias ? arriba + 12 : arriba - 12;
          voces = [altaTercera, arriba];
          guias.push(voces.slice());
        }
        const compasInicial = Number(window.UtilesDeClipMidi.compasMusicalDelClip(clip)) || 0;
        for (let b = 0; b < barsG; b += 1) {
          const enLaFrase = (compasInicial + b) % 4;
          const matiz = ((seedColchon >>> (b % 5)) & 3) - 1;
          // Crece dentro de la frase: la sección empuja hacia el cierre y cede al empezar.
          const velBase = 50 + enLaFrase * 4 + matiz;
          const duracion = SPBg - ((enLaFrase % 2) === 0 ? 1 : 3);   // tenida; la impar cede antes
          for (const [indice, pitch] of guias[b].entries()) {
            notasColchon.push({ pitch, startStep: b * SPBg, durationSteps: duracion,
              velocity: velBase - indice * 5, selected: false });
          }
        }
      }
      const guiasEscritas = notasColchon.length > 0;
      for (let b = 0; b < barsG && !guiasEscritas; b += 1) {
        const raizBar = Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[b]))
          ? Number(chordRootPerBarForClip[b]) : (Number(chordRootForClip) || 55);
        const acorde = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizBar, 3, 10);
        // Registro medio (violín 2º / acordeón), por ENCIMA de la pompe y bajo el solista.
        let raiz = raizBar; while (raiz < 55) raiz += 12; while (raiz > 67) raiz -= 12;
        const tercera = raiz + (Number(acorde && acorde.tercera) || 3);
        // strings sostiene raíz+3ª; instrument solo la 3ª una octava arriba (no se pisan).
        const esStrings = /strings/.test(String(trackLower || ""));
        // RESPIRACIÓN DEL ARCO, no metrónomo (la mecánica cazó 1 velocity + 1 duración):
        // el compás par apoya y el impar cede — dinámica y duración respiran en pares,
        // con un matiz determinista por clip para que dos colchones no calquen.
        const apoyo = (b % 2) === 0;
        const matiz = ((seedColchon >>> (b % 5)) & 3) - 1; // -1..2, estable por clip+compás
        const dur = apoyo ? SPBg - 2 : SPBg - 5;
        const velBase = (apoyo ? 60 : 50) + matiz;
        if (esStrings) {
          notasColchon.push({ pitch: raiz, startStep: b * SPBg, durationSteps: dur, velocity: velBase, selected: false });
          notasColchon.push({ pitch: tercera, startStep: b * SPBg, durationSteps: dur, velocity: velBase - 6, selected: false });
        } else {
          notasColchon.push({ pitch: tercera + 12 > 79 ? tercera : tercera + 12, startStep: b * SPBg + 2, durationSteps: Math.max(4, dur - 2 - (apoyo ? 0 : 1)), velocity: velBase - 4, selected: false });
        }
      }
      if (notasColchon.length) {
        midiClip.notes = (typeof createMidiNote === "function")
          ? notasColchon.map((n) => createMidiNote(n.pitch, n.startStep, n.durationSteps, n.velocity))
          : notasColchon;
        midiClip.length = barsG * SPBg;
        if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "GypsyPadChord", role: "secondary-pad" });
        return true;
      }
    }
    // FUSIÓN CON IDIOMA (2026-07-09, mandato del blend manual): cuando la capa
    // secundaria toca el género secundario, usa TAMBIÉN su escala preferida —
    // misma tónica (keyRootMidi compartido) pero SU modo → mezcla modal musical.
    // Antes se forzaba a la escala del primario y un secundario árabe/frigio
    // perdía su rasgo más identificable ("no suena a fusión, suena al primario
    // con otro contorno").
    // …PERO LA TERCERA MANDA (2026-08-11). La fusión modal es musical cuando los modos
    // COMPARTEN la tercera (dórico sobre menor, mixolidio sobre mayor: color sin choque).
    // Cuando difieren en la tercera, no es fusión: es fa natural sostenido contra fa# —
    // cazado con una trampa de pila en pop (re mayor pentatónica): la voz invitada cantaba
    // en menor y era el grueso del ~10 % de semitono ponderado del género, el doble que
    // cualquier otro (repartido entre pares porque la invitada roza con TODOS). Si la
    // escala preferida del género invitado no coincide en tercera con la de la sesión, la
    // invitada toca el modo de la sesión: conserva su contorno y su fraseo, que es lo que
    // la identifica, sin partir la armonía en dos mundos.
    const escalaInvitadaCruda = (secGenre !== String(state.autoComposerGenre || "").toLowerCase()
        && window.AUTO_COMPOSER_MELODY_PROFILES?.[secGenre]?.preferredScales?.[0]) || null;
    const tercerasCompatibles = escalaInvitadaCruda
      ? (window.UtilesDeClipMidi.escalaTieneTerceraMenor(escalaInvitadaCruda) === window.UtilesDeClipMidi.escalaTieneTerceraMenor(state.autoComposerScale))
      : false;
    const escalaSecundaria = (escalaInvitadaCruda && tercerasCompatibles)
      ? escalaInvitadaCruda
      : state.autoComposerScale;
    const secMelody = window.SymbolicComposer.generateMelodyForClip(clip, {
      keyRootMidi: (Number(state.autoComposerPhraseRoot) || 48) + keyShiftForClip,
      chordRootMidi: chordRootForClip,
      chordRootMidiPerBar: chordRootPerBarForClip,
      genre: secGenre,
      section: sectionForClip,
      scaleName: escalaSecundaria,
    });
    if (secMelody && Array.isArray(secMelody.notes) && secMelody.notes.length > 0) {
      const sorted = secMelody.notes
        .filter(n => n && Number.isFinite(n.pitch))
        .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      let out;
      if (isLeadLikeSecondary) {
        // VOZ PLENA: melodía completa, subida al registro agudo del ney (si la
        // línea queda grave, +1 octava hasta entrar en zona de flauta ~62-84).
        out = sorted.map((n) => {
          let pitch = Number(n.pitch) || 60;
          while (pitch < 62) pitch += 12;     // ney respira agudo
          while (pitch > 86) pitch -= 12;
          const dur = Math.max(1, Number(n.durationSteps) || 1);
          return typeof createMidiNote === "function"
            ? createMidiNote(pitch, Number(n.startStep) || 0, dur, Number(n.velocity) || 88)
            : { pitch, startStep: Number(n.startStep) || 0, durationSteps: dur, velocity: Number(n.velocity) || 88 };
        });
      } else {
        // PAD/armonía: adelgazar a ≈1 nota cada 4 steps, sostenida y octava baja.
        // INGRAVIDEZ: aún más etéreo — 1 nota cada 8 steps, más larga y mucho
        // más flojo (lejano), que el colchón no compita con el lead fantasmal.
        // INGRAVIDEZ receta 'dub': el colchón deja los sostenidos y hace STABS
        // cortos en el OFFBEAT (el "skank" del dub) que viven en su cadena de
        // ecos dotted (+3 steps, ×0.5) — el acorde aparece, rebota y se va.
        const padIsIngravidez = genreForLead === "ingravidez";
        // PAD DE CUERDA = VIOLÍN: si la pista strings/pad resuelve a violín, un pad sostenido en
        // registro medio-agudo suena a violín solista FINO/vidrioso ("no suena a violín, roto").
        // Lo mantenemos en el registro CÁLIDO y DENTRO del banco (56-72) = cuerda cálida grave.
        const padInstStrings = (typeof window.getGenreTrackInstrument === "function")
          ? String(window.getGenreTrackInstrument(String(state.autoComposerGenre || ""), trackLower) || "")
          : "";
        const esPadViolin = /violin|fiddle/i.test(padInstStrings);
        const padRecipe = (padIsIngravidez && typeof window.getActiveSongRecipe === "function")
          ? window.getActiveSongRecipe() : null;
        const padDubMode = Boolean(padRecipe && padRecipe.name === "dub");
        const padSleepMode = padIsIngravidez
          && typeof window.isIngravidezSleepMode === "function"
          && window.isIngravidezSleepMode();
        const padSleepMotion = padSleepMode && typeof window.getIngravidezSleepMotion === "function"
          ? window.getIngravidezSleepMotion(Number(clip && clip.startBar) || 0)
          : null;
        const padSleepStage = padSleepMotion ? String(padSleepMotion.stage || "light") : "light";
        // Disonancia del colchón (por receta): el acorde se "rompe" un poco —
        // una voz fantasma a 2ª menor (+1/+13) o tritono (+6), MUY floja y
        // larga, rozando el acorde por dentro. Ambient IDM en dosis pequeñas.
        const padDissonance = clamp(
          (padRecipe && padRecipe.ghost && Number.isFinite(padRecipe.ghost.dissonance))
            ? padRecipe.ghost.dissonance : (padIsIngravidez ? 0.15 : 0), 0, 1);
        // HUMANIZACIÓN anti-mecánico: gap/velocity/duración con jitter por nota
        // (antes: cada 8 steps EXACTOS, vel 48 FIJA, stabs 58 FIJOS → "se repite
        // el mismo sonido a la misma distancia sistemáticamente"). El paso del
        // eco dub (+3) SÍ se mantiene fijo: es un delay, su regularidad es real.
        const padDissonanceEff = padSleepMode ? 0 : padDissonance;
        const padBaseGap = padSleepMode
          ? (padSleepStage === "deep" ? 16 : (padSleepStage === "rem" ? 10 : 12))
          : (padIsIngravidez ? 8 : 4);
        const mkPadNote = (pitch, startStep, durationSteps, velocity) =>
          (typeof createMidiNote === "function"
            ? createMidiNote(pitch, startStep, durationSteps, velocity)
            : { pitch, startStep, durationSteps, velocity });
        const GHOST_RUB_INTERVALS = [1, 6, 13]; // 2ª menor, tritono, octava+semitono
        out = [];
        let lastStep = -99;
        let nextGap = padBaseGap;
        for (const n of sorted) {
          const step = Number(n.startStep) || 0;
          if (step - lastStep < nextGap) continue;
          lastStep = step;
          // El siguiente hueco varía por nota (ingravidez 7-11, resto 3-5).
          nextGap = padBaseGap - 1 + Math.floor(secondaryRand() * (padSleepMode ? (padSleepStage === "deep" ? 9 : 7) : (padIsIngravidez ? 5 : 3)));
          let pitch = (Number(n.pitch) || 60) - 12;
          if (padSleepMode && padSleepMotion && Number.isFinite(Number(padSleepMotion.droneDegree))) {
            pitch += Math.max(-7, Math.min(7, Number(padSleepMotion.droneDegree) || 0));
          }
          if (esPadViolin) { while (pitch > 72) pitch -= 12; while (pitch < 56) pitch += 12; } // violín: cálido y en banco
          else pitch = clamp(pitch, 36, 79);
          if (padDubMode) {
            // Stab en el offbeat de corchea más cercano (steps 2/6/10/14).
            const stabStep = Math.floor(step / 4) * 4 + 2;
            const stabVel = 50 + Math.round(secondaryRand() * 16);   // 50-66
            const stabDur = secondaryRand() < 0.3 ? 3 : 2;
            out.push(mkPadNote(pitch, stabStep, stabDur, stabVel));
            let echoVel = stabVel;
            let echoStep = stabStep;
            for (let echoIdx = 0; echoIdx < 2; echoIdx += 1) {
              echoStep += 3; // dotted: la repetición nunca cae en el beat
              echoVel = Math.max(14, Math.round(echoVel * (0.45 + secondaryRand() * 0.13)));
              out.push(mkPadNote(pitch, echoStep, stabDur, echoVel));
            }
            // El stab también puede llevar su roce (b9 floja pegada al acorde).
            if (secondaryRand() < padDissonanceEff * 0.6) {
              const rub = GHOST_RUB_INTERVALS[Math.floor(secondaryRand() * GHOST_RUB_INTERVALS.length)];
              out.push(mkPadNote(clamp(pitch + rub, 36, 84), stabStep, stabDur, 24 + Math.round(secondaryRand() * 12)));
            }
          } else {
            const dur = padSleepMode
              ? Math.max(10, Math.min(24,
                (Number(n.durationSteps) || 4) * (padSleepStage === "deep" ? 4 : (padSleepStage === "rem" ? 3 : 3))
                + Math.round(secondaryRand() * (padSleepStage === "rem" ? 5 : 3))))
              : padIsIngravidez
              ? Math.max(7, Math.min(15, (Number(n.durationSteps) || 4) * 2 + Math.round(secondaryRand() * 4) - 2))
              : Math.max(3, Math.min(8, (Number(n.durationSteps) || 4) + Math.round(secondaryRand() * 2) - 1));
            const padVel = padSleepMode
              ? (padSleepStage === "deep"
                ? 24 + Math.round(secondaryRand() * 7)
                : (padSleepStage === "rem"
                  ? 28 + Math.round(secondaryRand() * 12)
                  : 30 + Math.round(secondaryRand() * 10)))   // cama, no protagonista
              : padIsIngravidez
              ? 40 + Math.round(secondaryRand() * 16)   // 40-56 (antes 48 fija)
              : 62 + Math.round(secondaryRand() * 16);  // 62-78 (antes 70 fija)
            out.push(mkPadNote(pitch, step, dur, padVel));
            // Voz fantasma disonante: entra un pelín DESPUÉS del acorde (1 step,
            // como si emergiera de él), larga y al ~55% — roza, no choca.
            if (secondaryRand() < padDissonanceEff) {
              const rub = GHOST_RUB_INTERVALS[Math.floor(secondaryRand() * GHOST_RUB_INTERVALS.length)];
              out.push(mkPadNote(
                clamp(pitch + rub, 36, 84), step + 1, Math.max(6, dur - 2),
                Math.max(22, Math.round(padVel * 0.55))));
            }
          }
        }
      }
      contestarElRiffDuro(out, clip, trackLower, genreForLead);
      // VARIACIÓN DE REGISTRO del stab/arp por CANCIÓN (el synth_stab suele venir por
      // ESTA ruta secundaria): desplaza la octava según la variante de canción para que
      // el stab no toque "siempre la misma línea" entre temas. Mismo criterio que la ruta
      // del lead.
      if (out.length
          && /(stab|arp)/.test(trackLower) && typeof window.isElectronicGenre === "function"
          && window.isElectronicGenre(state.autoComposerGenre)) {
        // LA VARIACIÓN ESTABA SESGADA HACIA ARRIBA (2026-08-10). La tabla era
        // [0, 12, -12, 12]: DOS de cada cuatro canciones subían el stab una octava entera y
        // solo una lo bajaba. Medido con TrazaNota en gabber: MIDI medio 67 cuando las
        // ventanas de registro que define el propio generador de stabs son [41,58]…[48,65].
        // O sea que en la mitad de los temas el stab tocaba por encima de su propio registro
        // de diseño, y ahí arriba un stab CORTA: es la banda donde el oído es más sensible.
        // El usuario lo describió como "muy alto y estridente, tapa todo" — no era ganancia
        // (su fader va por debajo de percusión y bajo, y su pico de fuente 32 dB bajo la
        // percusión), era ALTURA. Tabla equilibrada: sigue habiendo variedad entre temas,
        // pero ya no apunta sistemáticamente al agudo.
        const stabOct = [0, 12, -12, 0][(((Number(state.autoComposerSongVariant) || 0) % 4) + 4) % 4];
        // Y SE PLIEGA, NO SE CLAMPEA — SIEMPRE, haya desplazamiento o no. El clamp anterior
        // (40..88) permitía llegar a MIDI 88 —un chillido— y además APLASTA: todas las notas
        // que se pasaban acababan en el mismo pitch, convirtiendo la línea en un pitido plano.
        // Plegar por octavas conserva la melodía y la mete en registro.
        // OJO (medido): al principio metí el plegado DENTRO del `if (stabOct)` y el techo no
        // servía de nada en las dos variantes que no desplazan — el electro-arp seguía
        // subiendo a MIDI 83. El techo es del registro del stab, no del desplazamiento.
        // Knob: window.STAB_REGISTER_CEILING (def 72).
        const techoStab = Number.isFinite(Number(window.STAB_REGISTER_CEILING))
          ? Number(window.STAB_REGISTER_CEILING) : 72;
        // SE PLIEGA EL GOLPE ENTERO, NO CADA VOZ (2026-09-05). Plegando nota a nota, un
        // acorde [60,63,67,70,74] perdía la novena por el techo y la devolvía en 62: pegada
        // a la raíz y A SEMITONO de la tercera. El voicing salía limpio del generador y era
        // este plegado el que lo mordía —los "racimos" del stab que el usuario venía viendo
        // en el panel (rac 23 en house)—. Un acorde es una unidad: si su voz más aguda no
        // cabe, baja el acorde COMPLETO una octava y las distancias se conservan.
        const golpesStab = new Map();
        for (const n of out) {
          if (!n || !Number.isFinite(n.pitch)) continue;
          const paso = Math.round(Number(n.startStep) || 0);
          if (!golpesStab.has(paso)) golpesStab.set(paso, []);
          golpesStab.get(paso).push(n);
        }
        for (const voces of golpesStab.values()) {
          let desplazamiento = stabOct;
          const masAguda = Math.max(...voces.map((n) => n.pitch));
          const masGrave = Math.min(...voces.map((n) => n.pitch));
          // El techo manda sobre el suelo: si el acorde es tan ancho que no cabe entre 40 y
          // el techo, se prefiere que no chille a que no retumbe.
          while (masAguda + desplazamiento > techoStab) desplazamiento -= 12;
          while (masGrave + desplazamiento < 40 && masAguda + desplazamiento + 12 <= techoStab) desplazamiento += 12;
          for (const n of voces) n.pitch = n.pitch + desplazamiento;
        }
      }
      // SOSTENIDAS AL ACORDE también en la voz SECUNDARIA (2026-08-07, trance ALTA
      // 8,1%: instrument aparcaba la b6 un compás ENTERO contra la 5ª del pad — la
      // armónica menor tiene semitonos internos, y una TENIDA sobre ellos es roce
      // sostenido; las notas de paso cortas no molestan a nadie). Misma regla que el
      // doblaje: nota con dur≥4 se ancla a nota del acorde diatónico de su compás.
      if (typeof window.UtilesDeClipMidi.acordeDiatonicoDesde === 'function' && out.length) {
        const STEPS_ANC = window.STEPS || 16;
        for (const nAnc of out) {
          const durAnc = Math.max(1, Number(nAnc.durationSteps) || 1);
          if (durAnc < 4) continue;
          const barAnc = Math.floor((Number(nAnc.startStep) || 0) / STEPS_ANC);
          const rootAnc = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length
              && Number.isFinite(Number(chordRootPerBarForClip[barAnc % chordRootPerBarForClip.length])))
            ? Number(chordRootPerBarForClip[barAnc % chordRootPerBarForClip.length])
            : Number(chordRootForClip);
          if (!Number.isFinite(rootAnc)) continue;
          const calidadAnc = window.UtilesDeClipMidi.acordeDiatonicoDesde(rootAnc, 3, 10);
          const claseRaizAnc = ((Math.round(rootAnc) % 12) + 12) % 12;
          const clasesAnc = new Set([0, calidadAnc.tercera, calidadAnc.quinta]
            .map((x) => (claseRaizAnc + (((x % 12) + 12) % 12)) % 12));
          const claseNota = ((Math.round(nAnc.pitch) % 12) + 12) % 12;
          if (clasesAnc.has(claseNota)) continue;
          let anclada = false;
          for (let delta = 1; delta <= 4 && !anclada; delta += 1) {
            for (const signo of [-1, 1]) {
              const cand = Math.round(nAnc.pitch) + signo * delta;
              if (clasesAnc.has(((cand % 12) + 12) % 12)) { nAnc.pitch = cand; anclada = true; break; }
            }
          }
        }
      }
      // LO QUE NO VA A SONAR NO SE ESCRIBE, TAMPOCO AQUÍ (2026-12-28, lector `silencio-pegado`, censo de 6 canciones:
      // bossanova.strings 6/6 con 12-24 compases escritos a fader 0 en el primer verso, soul.strings 5/6). La estructura
      // de banda deja la cuerda fuera de esos versos A PROPÓSITO (entra en el estribillo o en el 2.º verso) y pone el
      // fader a cero, pero esta ruta la escribía igual. Misma pregunta que el pad de banda, el Hammond y la cuerda
      // orquestal (SectionOrchestration.quitarNotasCalladas); solo el colchón: al solista lo gobiernan sus turnos.
      const bandaDeLaSecundaria = window.BandComposer || window._autoDjBandComposer;
      if (!isLeadLikeSecondary && out.length > 0 && window.SectionOrchestration?.quitarNotasCalladas
          && bandaDeLaSecundaria?.isBandGenre?.(String(state.autoComposerGenre || "").toLowerCase())) {
        const pasosPorCompasDelColchon = Number(window.STEPS) || 16;
        const compasesDelColchon = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
        if (window.SectionOrchestration.quitarNotasCalladas(out, String(state.autoComposerGenre || "").toLowerCase(), String(trackLower || ""),
          Math.max(0, Math.round(Number(clip.startBar) || 0)), compasesDelColchon, pasosPorCompasDelColchon) === 0) {
          midiClip.notes = [];
          midiClip.length = compasesDelColchon * pasosPorCompasDelColchon;
          midiClip.modifiedAt = Date.now();
          traceComposition({ generator: "MelodicoSecundario", role: "calla-por-seccion" });
          return true;
        }
      }
      if (out.length > 0) {
        midiClip.notes = out;
        // PLIEGUE DE REGISTRO también en la voz SECUNDARIA (07-20 "trompeta de sección
        // muy baja"): la trompeta/viento de acompañamiento sale por aquí, no por el lead,
        // y quedaba en registro grave. Mismo helper/tabla que el lead (incluye trumpet).
        const bancoSecFold = window.UtilesDeClipMidi.bancoEfectivoDePista(trackId);
          if (bancoSecFold) window.UtilesDeClipMidi.aplicarPliegueRegistroLead(midiClip, { trackInstrumentBankForFold: bancoSecFold, trackIdParaRegistro: trackId });
        window.SeccionOrquestalDeClip.aplicarSueloDeCuerdas(midiClip, trackId, state.autoComposerGenre);
        // LA EMOCIÓN NO ES SOLO DEL LÍDER (2026-08-09, oído: "los instrumentos y sus
        // melodías no transmiten la misma emoción, uno dice nostalgia y otro angustia").
        // El contorno emocional —que corrige las frases que CONTRADICEN la emoción
        // declarada— se aplicaba solo en las rutas del LEAD. Las voces melódicas
        // secundarias componían su curva por su cuenta, y se nota: medido en synthwave
        // con la canción declarada en TRISTEZA, el pad subía (+0,39 de contorno) mientras
        // `instrument` bajaba (−0,32). Dos voces contando lo contrario en la misma frase.
        // Se aplica a las secundarias con voz propia (las que hacen melodía, no a los
        // colchones sostenidos, donde un contorno no significa nada).
        // Knob: el del propio módulo, window.EMOTION_CONTOUR_SHAPING = false.
        if (isLeadLikeSecondary
          && typeof window.applyEmotionContourToClipNotes === "function") {
          try {
            midiClip.notes = window.applyEmotionContourToClipNotes(midiClip.notes);
            midiClip.__emotionShaped = true;   // sello para eval:artistica: este clip pasó por el pase emocional
          }
          catch (e) { window.RedDeFallos?.avisar(e, "la emoción es un plus: nunca debe tumbar la voz"); }
        }
        // EL IDIOMA ELECTRÓNICO, QUE NO SE EJECUTABA NUNCA (2026-08-09). `electronic-idiom.js`
        // tiene el glide de 303, el retrigger que acelera, el salto de octava y el acento de
        // máquina, con perfil para 24 géneros — la tabla de adornos mejor poblada del motor.
        // Y su ÚNICA llamada estaba dentro del bloque `if (learnedMelody …)` del generador de
        // lead, o sea solo cuando el compositor simbólico devuelve una melodía APRENDIDA. Los
        // electrónicos no pasan por ahí: su melodía es procedural, y en techno, minimal,
        // jungle, hardtechno, industrial y gabber la voz principal ni siquiera es `lead`, es
        // `instrument`, que se escribe aquí. Medido con un contador dentro del propio idioma:
        // CERO llamadas en techno y en trance. Nunca ha sonado un solo glide de estos.
        //
        // NO LLEGA A HOUSE, y es correcto: su lead sale por PhraseBank (house-vocal-hook,
        // house-stab-riff), que retorna antes por ser material CURADO — un gancho grabado, no
        // una melodía generada. Añadirle adornos encima es justo lo que en su día rompió el
        // riff hipnótico. Si `eval:capas` lo acusa en house, es esto y está decidido.
        if (typeof window.applyElectronicIdiom === "function") {
          try {
            window.applyElectronicIdiom(midiClip, {
              genre: state.autoComposerGenre, trackId, seed: window.UtilesDeClipMidi.semillaMusicalDelClip(clip),
            });
          } catch (e) { window.RedDeFallos?.avisar(e, "el adorno es un plus: nunca debe tumbar la voz"); }
        }
        window.UtilesDeClipMidi.applyDeterministicClipVariation(midiClip, clip, trackId, isLeadLikeSecondary ? "lead" : "pad");
        if (typeof normalizeMidiClipNotePositionsInClip === "function") {
          normalizeMidiClipNotePositionsInClip(midiClip);
        }
        // LA VOZ SECUNDARIA SE POSA EN EL ACORDE AL ESCRIBIRSE (2026-11-06, F6): instrument y guitar_lead cuentan como
        // solistas y FuerteEsAcorde.aplicar les pasaba la regla del solista DESPUÉS (rock 114, country 115 notas por
        // canción). La misma regla, consultada aquí con las notas ya en su sitio final (FuerteEsAcorde.posarAlEscribir).
        const raicesDeLaVoz = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length) ? chordRootPerBarForClip
          : (Number.isFinite(Number(chordRootForClip)) ? [Number(chordRootForClip)] : null);
        window.FuerteEsAcorde?.posarAlEscribir?.(midiClip, trackLower, raicesDeLaVoz, { clip });
        midiClip.modifiedAt = Date.now();
        const secondaryRole = isLeadLikeSecondary ? "secondary-lead" : `secondary-pad:${trackLower || trackId || "track"}`;
        traceComposition({
          generator: secMelody.meta?.generator || "SymbolicComposer",
          role: secondaryRole,
          chordSymbol: secMelody.meta?.chordSymbol || state.autoComposerBandChordSymbol || "",
        });
        return true;
      }
    }
    return false;
  }

  // EL RIFF DE LA SEGUNDA VOZ SE CONTESTA (2026-12-26, juez: BUCLE del `instrument` en hardcore y gabber). El riff hipnótico
  // es una grabación y, adelgazada a tres golpes, la segunda voz tocaba el mismo ritmo en el 70-80 % de 85-108 compases. Un
  // riff de máquina se repite, pero quien lo programa lo contesta: en el segundo compás de cada cuatro el último golpe se
  // adelanta una corchea y se queda sonando hasta el uno. Son los mismos golpes (su papel no admite más: partir la nota se
  // perdía después) y las mismas alturas. No en el cuarto: allí esa voz ya calla para dejar aire.
  function contestarElRiffDuro(notas, clip, pista, genero) {
    if (pista !== 'instrument' || !/^(hardcore|gabber)$/.test(String(genero || '').toLowerCase())) return;
    const pasosDelCompas = Number(window.STEPS) || 16;
    const corchea = pasosDelCompas / 8;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    for (let compas = 0; compas < compases; compas += 1) {
      if (((Number(clip.startBar) || 0) + compas) % 4 !== 1) continue;
      const inicio = compas * pasosDelCompas;
      const delCompas = notas.filter((nota) => nota.startStep >= inicio && nota.startStep < inicio + pasosDelCompas)
        .sort((una, otra) => una.startStep - otra.startStep);
      if (delCompas.length < 2) continue;
      const ultima = delCompas[delCompas.length - 1];
      const adelantada = ultima.startStep - corchea;
      const anterior = delCompas[delCompas.length - 2];
      if (adelantada - anterior.startStep < corchea) continue;
      anterior.durationSteps = Math.min(anterior.durationSteps, adelantada - anterior.startStep);
      ultima.startStep = adelantada;
      ultima.durationSteps = inicio + pasosDelCompas - adelantada;
    }
  }

  // LA SEGUNDA VOZ DE LA ORQUESTA SE CONDUCE POR GRADOS (2026-12-04, juez: scherzo de orquestal, `instrument` SALTARINA al
  // 38 % de paso). La voz de apoyo se saca ADELGAZANDO una melodía (una nota de cada cuatro pasos) y sus tenidas se posan
  // en el acorde: lo que en la melodía era una escala queda en terceras y cuartas (medido por etapas: 50 % de paso en la
  // melodía, 45 % adelgazada, 17 % posada). Después la reescriben el período del solista y la sección que vuelve, que
  // pega el primer compás de la primera vez con el segundo de ahora, y cada clip elige su octava en un atril donde caben
  // dos (La4 en un clip, La5 en el siguiente). Se probó a arreglarlo al escribir (adelgazar caminando: 79 % al salir) y
  // las capas de detrás lo dejaban en 51 %. Una voz interior de orquesta no canta un tema: se conduce. Al final de la
  // cadena, el clip entra en la octava con la que llega la pista y cada nota queda como mucho a un grado de la anterior,
  // yendo hacia donde iba; la tenida que mordería al acorde (a un semitono de una de sus notas) se queda o cede al otro
  // lado. El ritmo no se toca. Solo donde la escritura es por grados (OrchestralMelodyGenerator.cantaPorGrados) y solo
  // la voz de apoyo de una sola línea: la que dobla al solista en el clímax sigue doblándolo.
  function conducirLaSegundaVoz(clip) {
    window.MelodicoSecundario.cederAnteElTema?.(clip);   // cede-ante-el-tema.js
    if (!clip || !/^secondary-pad/.test(String((clip.__compositionTrace || {}).role || ''))) return false;
    const estado = window.state || {};
    if (!window.OrchestralMelodyGenerator?.cantaPorGrados?.(String(estado.autoComposerGenre || '').toLowerCase())) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    const notas = midiClip && Array.isArray(midiClip.notes)
      ? midiClip.notes.filter((nota) => nota && Number.isFinite(Number(nota.pitch))).sort((a, b) => Number(a.startStep) - Number(b.startStep)) : [];
    if (!notas.length || notas.some((nota, indice) => indice > 0 && Math.round(Number(nota.startStep)) === Math.round(Number(notas[indice - 1].startStep)))) return false;
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || intervalos.length < 5) return false;
    const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
    const tonica = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
    const clasesDeLaEscala = new Set(intervalos.map((intervalo) => clase(tonica + Number(intervalo))));
    const ventana = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[String(clip.trackId || '').toLowerCase()];
    const [suelo, techo] = Array.isArray(ventana) && ventana.every((borde) => Number.isFinite(Number(borde))) ? ventana.map(Number) : [36, 96];
    const cabe = (altura) => altura >= suelo && altura <= techo;
    const raices = Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : [];
    const pasosPorCompas = Number(window.STEPS) || (Number(midiClip.length) / Math.max(1, raices.length));
    const muerde = (altura, nota) => {
      const raiz = Number(raices[Math.min(raices.length - 1, Math.floor(Number(nota.startStep) / pasosPorCompas))]);
      if (!Number.isFinite(raiz) || Number(nota.durationSteps) < 4 || typeof window.UtilesDeClipMidi?.acordeDiatonicoDesde !== 'function') return false;
      const calidad = window.UtilesDeClipMidi.acordeDiatonicoDesde(raiz, 3, 10);
      const clasesDelAcorde = new Set([0, calidad.tercera, calidad.quinta].map((intervalo) => clase(raiz + intervalo)));
      return !clasesDelAcorde.has(clase(altura)) && (clasesDelAcorde.has(clase(altura + 1)) || clasesDelAcorde.has(clase(altura - 1)));
    };
    const gradoVecino = (altura, sentido) => { for (let candidata = altura + sentido; Math.abs(candidata - altura) <= 3; candidata += sentido) if (clasesDeLaEscala.has(clase(candidata))) return candidata; return altura + 2 * sentido; };
    let alturaAnterior = window.PeriodoDelSolista?.alturaConQueLlegaLaPista?.(clip.trackId, clip.startBar);
    if (Number.isFinite(alturaAnterior)) {
      const trasladoDeOctava = 12 * Math.round((alturaAnterior - Math.round(Number(notas[0].pitch))) / 12);
      if (trasladoDeOctava && notas.every((nota) => cabe(Number(nota.pitch) + trasladoDeOctava))) for (const nota of notas) nota.pitch = Number(nota.pitch) + trasladoDeOctava;
    }
    let movidas = 0;
    for (const nota of notas) {
      const altura = Math.round(Number(nota.pitch));
      const distancia = Number.isFinite(alturaAnterior) ? altura - alturaAnterior : 0;
      if (Math.abs(distancia) > 2) {
        const sentido = Math.sign(distancia);
        const candidatas = [gradoVecino(alturaAnterior, sentido), alturaAnterior, gradoVecino(alturaAnterior, -sentido)].filter(cabe);
        const elegida = candidatas.find((candidata) => !muerde(candidata, nota));
        if (Number.isFinite(elegida)) { nota.pitch = elegida; movidas += 1; }
      }
      alturaAnterior = Math.round(Number(nota.pitch));
    }
    if (movidas) window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    return movidas > 0;
  }

  window.MelodicoSecundario = {
    generarMelodicoSecundario,
    conducirLaSegundaVoz,
  };
})();
