/**
 * RUBATO NARRATIVO — el error con intención (horizonte 2 del informe "Sala de escucha").
 * ============================================================================
 * Hoy la humanización de tiempo del motor es ESTADÍSTICA: un jitter aleatorio de ±20 ms por voz
 * más un empujón constante por género (melody-humanizer). Eso quita la sensación de cuadrícula,
 * pero no dice nada: un músico no se desvía al azar. Se retrasa cuando la frase sube hacia su nota
 * importante —porque la está haciendo esperar— y recupera el tiempo prestado justo después. Eso es
 * el rubato: literalmente, tiempo robado, y lo que se roba se devuelve.
 *
 * Aquí el desvío sigue la FRASE, no un dado:
 *   · las notas que suben hacia el ápice del compás se retrasan un poco, más cuanto más cerca;
 *   · el ápice llega tarde del todo (la llegada que se hace esperar);
 *   · las notas de después se adelantan para devolver lo robado, así el compás no se descuadra;
 *   · la última nota de la frase se retrasa otro poco (el respiro antes de la siguiente).
 *
 * Se escribe en `note.microShift`, el canal de agógica que el motor YA respeta y acota
 * (track-step-trigger). No pisa el microShift de los idiomas: un adorno manouche o un picado
 * flamenco ya traen el suyo y esas notas se dejan intactas.
 *
 * DÓNDE SÍ Y DÓNDE NO, Y POR QUÉ NO PISA A NADIE. El motor YA tiene agógica melódica
 * (melodic-agogics.js) y es buena, pero cubre solo los géneros TOCADOS — jazz, blues, soul,
 * étnicos, clásica, acústicos, celta — y decide por la nota suelta: la larga se demora, la corta
 * de contratiempo empuja. Este módulo no entra en ninguno de esos géneros: se ocupa justamente de
 * los que se quedaron fuera, pop, rock, groove eléctrico, club y urbano, y decide por la FRASE en
 * vez de por la nota. Dos autoridades sobre el mismo canal en el mismo género es el bug que este
 * proyecto ya ha pagado varias veces; aquí el reparto es explícito y comprobable en `estado()`.
 * En club y urbano la rejilla ES el género, así que el desvío se queda en un tercio y solo en el
 * solista. Percusión y bajo, nunca: el pocket no se toca. La cantidad la modula la intención de
 * la cara (la íntima respira, la visceral empuja).
 *
 * Knobs: window.RUBATO_NARRATIVO = false · RUBATO_MS (tope en ms, def 22).
 * Diagnóstico: window.RubatoNarrativo.estado().
 */
(function () {
  'use strict';

  // Los géneros que ya tienen dueño de la agógica (melodic-agogics). Aquí no se entra.
  function tieneAgogicaPropia(genero) {
    const lista = (window.AGOGIC_GENRES instanceof Set) ? window.AGOGIC_GENRES : null;
    if (lista) return lista.has(genero);
    return /^(jazz|blues|soul|bossanova|latin|salsa|arabic|balkan|flamenco|tango|klezmer|indian|nativeamerican|classical|orchestral|country|bluegrass|acustico|celtic|gypsyswing|medieval|balkanbeats|cinematic|newage|world)$/.test(genero);
  }

  const VOCES_EXPRESIVAS = /^(lead|melody|guitar_lead|instrument|brass|winds|strings|keys|flute|ney)$/;
  // Cuánto rubato admite cada familia (multiplicador del tope). El club y el urbano viven de la
  // rejilla: ahí es un aroma, no un gesto.
  // (jazz/étnicos no aparecen a propósito: son de melodic-agogics, ver arriba.)
  const DOSIS_POR_FAMILIA = { club: 0.3, trance: 0.3, urbano: 0.35, pop: 0.8, rock: 0.85, groove: 1 };
  const contadores = { clips: 0, notas: 0 };

  function dosisDe(genero) {
    const familia = (window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.familiaDe === 'function')
      ? window.ColchonPorExcepcion.familiaDe(genero) : null;
    if (familia && Number.isFinite(DOSIS_POR_FAMILIA[familia])) return DOSIS_POR_FAMILIA[familia];
    return 0.9;   // exentos del colchón (ambient, clásica, cinematic): ahí el tiempo es elástico
  }

  // La intención de la cara modula: la íntima se toma su tiempo, la visceral empuja hacia delante.
  function factorDeIntencion() {
    const intencion = (window.IdiomaDeLaCara && typeof window.IdiomaDeLaCara.intencion === 'function')
      ? window.IdiomaDeLaCara.intencion() : '';
    if (intencion === 'intima') return 1.3;
    if (intencion === 'epica') return 1.15;
    if (intencion === 'visceral') return 0.5;
    if (intencion === 'festiva') return 0.7;
    return 1;
  }

  function aplicar(clip) {
    if (window.RUBATO_NARRATIVO === false || !clip) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!VOCES_EXPRESIVAS.test(pista)) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 3) return;
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    if (tieneAgogicaPropia(genero)) return;
    // NI DONDE EL TIEMPO ES LA IDENTIDAD (2026-09-09, el usuario oyó el metal como "un tumulto de
    // gente ensayando lo que les da la gana"): metal, punk y machaque atacan JUNTOS, y ahí un
    // desvío narrativo de 19 ms no se oye como expresión, se oye como una banda que no ensayó.
    if (window.CaracterDeGenero && window.CaracterDeGenero.tiempoRigido(genero)) return;
    const topeSeg = (Number.isFinite(Number(window.RUBATO_MS)) ? Math.max(0, Number(window.RUBATO_MS)) : 22) / 1000;
    const dosis = topeSeg * dosisDe(genero) * factorDeIntencion();
    if (!(dosis > 0.001)) return;
    const spb = window.STEPS || 16;

    const porCompas = new Map();
    for (const n of midiClip.notes) {
      if (!n || !Number.isFinite(Number(n.pitch))) continue;
      if (Number.isFinite(Number(n.microShift)) && Number(n.microShift) !== 0) continue;   // adorno de idioma: intacto
      const bar = Math.floor((Number(n.startStep) || 0) / spb);
      if (!porCompas.has(bar)) porCompas.set(bar, []);
      porCompas.get(bar).push(n);
    }
    let tocadas = 0;
    for (const notas of porCompas.values()) {
      if (notas.length < 3) continue;
      notas.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      // El ápice del compás: la nota más aguda (y, a igualdad, la más larga).
      let idxApice = 0;
      for (let i = 1; i < notas.length; i += 1) {
        const mejor = notas[idxApice];
        const p = Math.round(Number(notas[i].pitch));
        const pm = Math.round(Number(mejor.pitch));
        if (p > pm || (p === pm && (Number(notas[i].durationSteps) || 1) > (Number(mejor.durationSteps) || 1))) idxApice = i;
      }
      // Lo robado antes del ápice se devuelve después: la suma del compás queda en cero, así que
      // la frase respira sin descuadrarse del conjunto.
      const antes = idxApice;
      const despues = notas.length - idxApice - 1;
      for (let i = 0; i < notas.length; i += 1) {
        let desvio = 0;
        if (i < idxApice && antes > 0) {
          desvio = dosis * ((i + 1) / (antes + 1));            // retraso creciente hacia la llegada
        } else if (i === idxApice) {
          desvio = dosis;                                      // el ápice llega tarde del todo
        } else if (despues > 0) {
          const prestado = dosis * (antes + 1) / 2;
          desvio = -(prestado / despues) * 0.8;                // se devuelve, un poco menos de lo robado
        }
        if (i === notas.length - 1) desvio += dosis * 0.25;    // el respiro del final de frase
        if (Math.abs(desvio) < 0.0015) continue;
        notas[i].microShift = Number(((Number(notas[i].microShift) || 0) + desvio).toFixed(4));
        tocadas += 1;
      }
    }
    if (!tocadas) return;
    contadores.clips += 1;
    contadores.notas += tocadas;
    midiClip.modifiedAt = Date.now();
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('rubato', 'rubato-narrativo', pista); }
    catch (e) { window.RedDeFallos?.avisar(e, 'RubatoNarrativo.traza'); }
  }

  function estado() {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    return Object.assign({
      activo: window.RUBATO_NARRATIVO !== false,
      genero,
      cedidoAAgogicaPropia: tieneAgogicaPropia(genero),
      dosisFamilia: dosisDe(genero),
      factorIntencion: factorDeIntencion(),
    }, contadores);
  }

  window.RubatoNarrativo = { aplicar, estado };
})();
