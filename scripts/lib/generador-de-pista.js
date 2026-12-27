/**
 * GENERADOR DOMINANTE DE UNA PISTA — quién escribió la mayoría de sus compases (2026-10-01).
 * Los lectores juzgan pistas por NOMBRE, y el nombre no dice el oficio: `strings` es un colchón
 * en ambient y una contramelodía en salsa; `guitar_rhythm` es un rasgueo en pop y un chug en
 * metal. El generador sí lo dice. Con esto un lector separa defecto de oficio sin listas de
 * géneros: mirar `fila.generadores` fue lo que deshizo 30 falsas acusaciones del análisis del
 * 10-01 (SIN-RIFF sobre solistas, RIGIDO sobre colchones y chug).
 */
'use strict';

function generadorDominantePorPista(grabacion) {
  const cuentaPorPista = {};
  for (const fila of grabacion.porCompas || []) {
    for (const [pista, generador] of Object.entries(fila.generadores || {})) {
      const nombreBase = String(generador || '').split(':')[0];   // "PhraseBank:rock-answer" → "PhraseBank"
      if (!nombreBase) continue;
      const cuenta = cuentaPorPista[pista] || (cuentaPorPista[pista] = {});
      cuenta[nombreBase] = (cuenta[nombreBase] || 0) + 1;
    }
  }
  const dominante = {};
  for (const [pista, cuenta] of Object.entries(cuentaPorPista)) {
    dominante[pista] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0][0];
  }
  return dominante;
}

// Voces que CANTAN: un solista no tiene por qué volver sobre su figura rítmica; que vuelva su
// TEMA es otra pregunta y la contesta el lector `tema`.
const GENERADOR_QUE_CANTA = /Melody|Falseta|CelticTune|CeltaUnison|PhraseBank|Heterophony|^ClipNotes$|ProcesoTechno/;
// Voces cuyo oficio ES la rejilla: el colchón tenido y el palm-mute a corcheas.
// + AcordesSostenidos y TechnoChordTail (2026-10-18, PLAN-DIEZ F1.6): el acorde tenido por compás de house y el
// acorde con cola del dub-techno (uno o dos golpes en el 2 y el 4, siempre ahí) son el mismo colchón que TrancePad;
// el lector los acusaba de RIGIDO (100 % en tiempo fuerte) en 3/3 canciones de techno y 2/3 de house.
const GENERADOR_DE_REJILLA = /^(TrancePad|ChugPattern|HammondSostiene|AcordesSostenidos|TechnoChordTail)$/;

// Acompañamientos cuyo OFICIO es repetir su figura toda la canción (2026-10-10): el bordón del maqam, el rasgueo
// y el dron celta, el oom-pah balcánico, el skank, el montuno, el rasgueo flamenco, el órgano del bubble, el sub
// a contratiempo del minimal y los colchones. Que no estrenen material tras la exposición es el idioma; `desarrollo`
// los acusaba de BUCLE / COLA-RECICLADA en 236 hallazgos del censo de 63 géneros (balkanbeats, arabic, celtic,
// minimal…), y la memoria ya los tenía por falsas acusaciones. Mismo criterio que `riff`, que les EXIGE periodicidad.
// + ArpUrbano (2026-10-19): la campana de trap/hiphop es «una figura corta que vuelve, con la misma semilla toda la
// canción; el motivo de campanas ES el tema y la variedad la ponen la batería y la voz» (su cabecera). Era el mayor
// contribuyente de COLA-RECICLADA en el boletín de noche: hiphop.arp en 3/3.
// + ColchonHammond (2026-11-22): el Hammond de reggae repica en los cuatro contratiempos, «el organ shuffle de toda la
// vida» (reggae-horns-generator.js, 09-18): el mismo oficio que el skank y el bubble. Era BUCLE en 6 y COLA-RECICLADA en 5
// grabaciones de reggae de la caché, lo que ponía a reggae entre los géneros «flojos».
const GENERADOR_QUE_REPITE_POR_OFICIO = /^(MaqamBordon|CeltaStrum|CeltaDrone|BalkanOomPah|SkankPattern|BubbleOrgan|ColchonHammond|MontunoPattern|RasgueoFlamenco|TechnoSubOffbeat|TrancePad|ChugPattern|HammondSostiene|ArpUrbano)$/;
module.exports = { generadorDominantePorPista, GENERADOR_QUE_CANTA, GENERADOR_DE_REJILLA, GENERADOR_QUE_REPITE_POR_OFICIO };
