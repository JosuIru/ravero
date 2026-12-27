/**
 * EL REMATE DE LA FRASE — la figura del bajo dura la canción; cómo cierra la frase de ocho, no (2026-12-25)
 * ================================================================================================
 * Juez de caras, COLA-RECICLADA del bajo: raggamuffin gunman (72 compases sin estrenar nada), disco eurodisco y cosmica
 * (56), pop dance (35), disco salsoul (34), techhouse click (30), funkrock groove-uno (28), reggae steppers (26).
 *
 * El riddim, las octavas de disco y la marcha de steppers los escribe bass-line-generator con UNA figura que dura la
 * canción: es su idioma (la carta de gunman pide el mismo compás en ≥80 %) y no se toca. Pero ahí la frase de ocho acababa
 * siempre igual, y ahí es justo donde un bajista no se repite. Es la misma idea que el relleno de disco-house
 * (variacion-de-la-figura.js, RELLENOS_DE_FRASE) y usa su bolsa barajada por canción y su segunda mitad con octava y
 * quinta cambiadas: uno de cada ocho compases, y hasta doce cierres distintos. Hasta el paso 10 el compás es el de siempre.
 *
 * Lo pide la CARA con `remateDeFrase: '<bolsa>'` en su receta. Con remate, la cadencia de periodo-del-solista (que calla
 * el último tiempo del compás 8 en los géneros de banda) y el retoque de variarPorFrase ceden: el cierre ya está escrito.
 *
 *   window.RiffDeBajoDeCancion.conRemateDeFrase(notasDelCompas, compasAbsoluto, contexto) → notas (firmadas __delRemate)
 * (cuelga de RiffDeBajoDeCancion: sin global nuevo)
 */
(function () {
  'use strict';

  // [paso, papel, duración, desvío de velocity]. r raíz · o octava · q quinta · s séptima menor · a la aproximación al
  // acorde que viene · e1 e2 e3 los tres pasos de escalera hacia él.
  const REMATES_DE_CARA = {
    riddim: [
      [[10, 'e1', 2, -6], [12, 'e2', 2, -3], [14, 'e3', 2, 0]],               // la escalera (el único que había)
      [[15, 'a', 1, -4]],                                                     // el hueco del dub: calla tras el peso
      [[10, 'o', 2, -4], [13, 'q', 1, -8], [14, 'a', 2, -4]],                  // la octava contesta
      [[11, 'r', 1, -6], [14, 'q', 2, -4]],                                   // tres-tres-dos desde el peso
      [[10, 'o', 1, -6], [11, 'q', 1, -8], [12, 'r', 2, -4], [14, 'a', 2, -4]],   // la cascada
      [[12, 'q', 2, -6], [14, 'o', 2, -4]],                                   // sube y se queda arriba
    ],
    // El laúd grave de la orquesta andalusí (2026-12-26, arabic andalusi): la cuerda pulsada cierra bajando o subiendo por la
    // escala del modo hacia el acorde que viene, en corcheas, y a veces calla y deja sola la caída de la darbuka.
    laud: [
      [[10, 'e1', 2, -6], [12, 'e2', 2, -3], [14, 'e3', 2, 0]],
      [[10, 'q', 2, -6], [12, 'r', 2, -6], [14, 'a', 2, -3]],
      [[12, 'e2', 1, -6], [13, 'e1', 1, -8], [14, 'e3', 2, -2]],               // la vecina antes de caer
      [[10, 'o', 2, -4], [12, 'q', 2, -6], [14, 'e3', 2, -2]],
      [[14, 'a', 2, -4]],                                                       // calla y asoma
      [[10, 'e1', 1, -6], [11, 'e2', 1, -8], [12, 'e1', 2, -5], [14, 'e3', 2, -2]],
    ],
    // El sub a contratiempo de tech house: sigue fuera del bombo (nada en el 12) y sin llenar el hueco.
    contratiempo: [
      [[10, 'r', 1, -2], [13, 'o', 1, -10], [14, 'r', 2, -6]],
      [[11, 'r', 1, -4], [14, 'q', 2, -6]],
      [[14, 'o', 2, -4]],                                                      // calla y pica arriba
      [[10, 'o', 1, -6], [11, 'r', 1, -10], [14, 'r', 2, -4]],
      [[10, 'r', 1, -2], [11, 'r', 1, -10], [13, 'q', 1, -8], [15, 'r', 1, -6]],
      [[13, 'r', 1, -4], [15, 'o', 1, -6]],
    ],
    // El bajista de funk remata a semicorcheas con octava, séptima y quinta (la escala del vamp dominante). `s`: la séptima.
    funk: [
      [[10, 'r', 1, -6], [11, 'o', 1, -2], [13, 's', 1, -8], [14, 'q', 1, -6], [15, 'a', 1, -8]],
      [[10, 'o', 1, -2], [12, 's', 1, -6], [13, 'q', 1, -8], [14, 'r', 2, -4]],
      [[11, 'o', 1, -2], [12, 'r', 1, -4], [14, 'o', 1, -2], [15, 's', 1, -8]],
      [[10, 'q', 1, -6], [11, 's', 1, -8], [12, 'o', 2, 0], [15, 'a', 1, -8]],
      [[12, 'r', 1, 0], [13, 'r', 1, -12], [14, 'o', 1, -2], [15, 'q', 1, -8]],
      [[10, 's', 1, -4], [11, 'q', 1, -8], [13, 'o', 1, -2], [14, 'a', 2, -6]],
    ],
    // La marcha no se para (carta de steppers: ≥6 ataques): corcheas hasta la barra, cambia quién contesta.
    steppers: [
      [[10, 'r', 2, -10], [12, 'o', 2, -4], [14, 'a', 2, -6]],
      [[10, 'q', 2, -8], [12, 'r', 2, -4], [14, 'o', 2, -8]],
      [[10, 'r', 1, -8], [11, 'r', 1, -12], [12, 'q', 2, -4], [14, 'a', 2, -6]],
      [[10, 'o', 2, -8], [12, 'q', 2, -4], [14, 'r', 2, -8]],
      [[10, 'e1', 2, -6], [12, 'e2', 2, -3], [14, 'e3', 2, 0]],
      [[10, 'q', 2, -8], [12, 'q', 2, -4], [14, 'a', 2, -6]],
    ],
  };

  // En funk el cuarto compás del riff ya remata (riffs-de-rock.js, `variar`): el remate nuevo solo entra en la segunda mitad.
  const REMATES_DE_LA_SEGUNDA_MITAD = new Set(['funk']);
  let cacheDeRemates = { clave: null, rellenos: null };
  function conRemateDeFrase(delCompas, compasAbsoluto, { raiz, base, vel, cambiaElAcorde, aproximacion, escalera }) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const patrones = window.StrudelPatterns;
    const bajoDeCancion = window.RiffDeBajoDeCancion;
    if (!receta.remateDeFrase || !Array.isArray(delCompas) || delCompas.length < 2 || typeof patrones?.mulberry32 !== 'function') return delCompas;
    const contador = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const clave = `${receta.remateDeFrase}|${receta.name}|${contador}`;
    if (cacheDeRemates.clave !== clave) cacheDeRemates = { clave, rellenos: bajoDeCancion.rellenosDeFrase(receta.remateDeFrase, patrones.mulberry32(patrones.hashSeed(clave, 'remate-de-frase'))) };
    if (REMATES_DE_LA_SEGUNDA_MITAD.has(receta.remateDeFrase) && !bajoDeCancion.enLaCancion(compasAbsoluto).segundaMitad) return delCompas;
    const carrera = bajoDeCancion.rellenoDelCompas(cacheDeRemates, compasAbsoluto);
    if (!carrera) return delCompas;
    // La raíz, en la octava en que la toca la figura (el disco y el reggae la bajan de la del acorde).
    const raicesDeLaFigura = delCompas.map((golpe) => Number(golpe.pitch)).filter((altura) => (altura - raiz) % 12 === 0);
    const raizTocada = raicesDeLaFigura.length ? Math.min(...raicesDeLaFigura) : raiz;
    const cercaDeLaRaiz = (altura) => {
      let cercana = altura;
      while (cercana - raizTocada > 8) cercana -= 12;
      while (raizTocada - cercana > 5 || cercana < 28) cercana += 12;
      return cercana;
    };
    const pasosDeEscalera = carrera.some(([, papel]) => papel[0] === 'e') ? escalera() : [];
    const alturaDe = (papel) => (papel === 'o' ? raizTocada + 12 : papel === 'q' ? raizTocada + 7 : papel === 's' ? raizTocada + 10
      : papel === 'a' ? cercaDeLaRaiz(aproximacion()) : papel[0] === 'e' ? cercaDeLaRaiz(pasosDeEscalera[Number(papel[1]) - 1]) : raizTocada);
    // La última nota, si es la raíz y el acorde cambia, se asoma al siguiente (la misma regla que compasDeClub).
    const papelDe = (papel, orden) => (cambiaElAcorde && papel === 'r' && orden === carrera.length - 1 ? 'a' : papel);
    const figura = delCompas.filter((golpe) => golpe.startStep - base < 10).map((golpe) => ({ ...golpe, durationSteps: Math.min(golpe.durationSteps, base + carrera[0][0] - golpe.startStep) }));
    return [...figura, ...carrera.map(([paso, papel, duracion, desvio], orden) => ({ pitch: alturaDe(papelDe(papel, orden)), startStep: base + paso, durationSteps: duracion, velocity: Math.round(Math.max(40, Math.min(127, vel + desvio))), __delRemate: true }))];
  }

  if (window.RiffDeBajoDeCancion) Object.assign(window.RiffDeBajoDeCancion, { REMATES_DE_CARA, conRemateDeFrase });
})();
