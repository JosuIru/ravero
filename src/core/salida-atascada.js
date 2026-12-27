/**
 * SALIDA ATASCADA — la canción avanza y por el altavoz no sale nada. (2026-12-26)
 * ================================================================================================
 * El usuario, en su PC de 4 núcleos: «cuando lleva un rato deja de sonar; sigue el play, sigue avanzando la canción».
 * Medido allí con Ravero mudo: del navegador salían CEROS exactos, mientras la caja negra marcaba −18 dB dentro. Tras una
 * sobrecarga, Chrome calcula cada bloque a tiempo, pero UN PASO TARDE: el altavoz siempre encuentra la cola vacía y pone
 * silencio. Si el equipo va al 95 % no le sobra para rellenarla, y no sale solo. Reproducido: reabrir la salida
 * (setSinkId) no lo cura; pausar y reanudar el contexto, sí, al instante.
 *
 * Se distingue de una sobrecarga a secas por el reloj: aquí falta el sonido entero y el reloj va a su paso; en la
 * sobrecarga el reloj se queda atrás, y eso es de la escalera del vigía (vigia-de-fluidez.js), que es quien mide y llama.
 * Si recae enseguida la espera se dobla: cada cura son unos milisegundos de pausa y no hay que ametrallar.
 *
 * LA QUE RECAE NECESITA UN RESPIRO (2026-12-27). Caja negra del mismo PC, techno: muda segundo a segundo de 18:22 a 18:28,
 * con el vigía ya en su último peldaño y una cura cada 40 s que recaía al momento. Pausar y reanudar en el acto pone la
 * cola a cero, pero lo que la atascó sigue ahí. Como ya no sale sonido, parar un poco no quita nada: en cada recaída la
 * pausa crece (hasta PAUSA_MAXIMA_MS), y en ella el equipo despacha lo atrasado. Y no se esperan 40 s de silencio: 12.
 * Prueba: npm run test:salidaatascada
 */
(function () {
  'use strict';

  const HUECO_DE_ATASCO_MS = 700;        // de cada segundo, lo que llega vacío al altavoz
  const PASO_MINIMO_DEL_RELOJ = 0.85;
  const SEGUNDOS_PARA_CREERLO = 3;       // un tropezón al cargar un banco se rellena solo en uno o dos
  const ESPERA_MINIMA_S = 5;
  const ESPERA_MAXIMA_S = 12;
  const SEGUNDOS_SANOS_PARA_OLVIDAR = 60;
  const PRIMERA_PAUSA_DE_RECAIDA_MS = 400;
  const PAUSA_MAXIMA_MS = 1600;

  let seguidos = 0;
  let sanos = 0;
  let desdeLaCura = Infinity;
  let espera = ESPERA_MINIMA_S;
  let pausaMs = 0;
  let curando = false;
  const contadores = { atascos: 0, curas: 0 };

  async function curar(contexto) {
    curando = true;
    try {
      await contexto.suspend();
      if (pausaMs > 0) await new Promise((resolver) => setTimeout(resolver, pausaMs));
      // Si mientras tanto la han parado (el usuario dio al pause), no es esta cura quien la reanuda.
      if ((window.state || {}).playing !== true) return;
      await contexto.resume();
      contadores.curas += 1;
    } catch (fallo) { window.RedDeFallos?.avisar(fallo, 'salida atascada: pausar y reanudar'); }
    finally { curando = false; }
  }

  /** Un segundo medido por el vigía: ms vacíos a la salida y cuánto avanzó el reloj del audio (1 = a su paso). */
  function anotarSegundo(contexto, huecoMs, pasoDelReloj) {
    if (curando) return false;
    desdeLaCura += 1;
    const atascada = huecoMs >= HUECO_DE_ATASCO_MS && pasoDelReloj >= PASO_MINIMO_DEL_RELOJ;
    seguidos = atascada ? seguidos + 1 : 0;
    sanos = atascada ? 0 : sanos + 1;
    if (sanos >= SEGUNDOS_SANOS_PARA_OLVIDAR) { espera = ESPERA_MINIMA_S; pausaMs = 0; }
    if (seguidos < SEGUNDOS_PARA_CREERLO || desdeLaCura < espera) return false;
    if (desdeLaCura < SEGUNDOS_SANOS_PARA_OLVIDAR) {
      espera = Math.min(ESPERA_MAXIMA_S, espera * 2);
      pausaMs = Math.min(PAUSA_MAXIMA_MS, pausaMs ? pausaMs * 2 : PRIMERA_PAUSA_DE_RECAIDA_MS);
    }
    contadores.atascos += 1;
    seguidos = 0;
    desdeLaCura = 0;
    window.CajaNegraDelMotor?.anotar?.('salida-atascada', { huecoMs: Math.round(huecoMs), pasoDelReloj: Math.round(pasoDelReloj * 100) / 100, proximaEsperaS: espera, pausaMs, van: contadores.atascos });
    curar(contexto);
    return true;
  }

  // Sin global nuevo: cuelga de la salida, que ya existe (salidas-de-audio.js carga antes).
  window.SalidasDeAudio = window.SalidasDeAudio || {};
  window.SalidasDeAudio.atasco = { anotarSegundo, estado: () => Object.assign({ espera, pausaMs }, contadores) };
})();
