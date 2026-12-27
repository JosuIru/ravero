/**
 * LA ESTELA DEL PROCESO — un instrumento que no existía: la canción granulándose a sí misma.
 * ============================================================================
 * (2026-09-16, piloto de techno "sonidos frescos, no de los 90"). Los sintes clásicos son un
 * oscilador y un filtro; lo que suena a hoy es material que se REUTILIZA: un golpe congelado,
 * estirado en una nube, reordenado. La capa granular del motor ya sabe hacer nubes, pero solo
 * con samples de bancos reales — y techno no carga ninguno: es todo síntesis.
 *
 * Aquí la materia prima es el ADN del propio proceso: el mismo golpe FM (`fm-golpe-oscuro`,
 * razones 1 · 1,41 · 3,5) calculado muestra a muestra en un AudioBuffer, en la tónica de la
 * canción, con el índice de modulación cayendo DESPACIO a lo largo de 1,6 s. Así la POSICIÓN
 * de lectura es el timbre: al principio del buffer está el metal, al final el seno. La nube
 * lee avanzando (la deriva de la capa granular), así que su timbre se va puliendo solo, y
 * vuelve a empezar: el golpe se convierte en una estela que respira.
 *
 * Qué hace la estela en cada fase (el nivel y la densidad los gobierna granular.js con esta
 * tabla, para que no sea la "manta fija" que perdió el A/B de la atmósfera congelada):
 *   intro/groove → casi nada: el proceso seco tiene que oírse girar.
 *   build        → sube: la tensión es una nube que se espesa.
 *   peak         → presente, detrás del proceso.
 *   break        → PROTAGONISTA: sin bombo, la estela sostiene la revelación armónica (las
 *                  alturas salen del acorde vivo, así que canta el bVI cuando el proceso lo hace).
 *
 * Coste: el buffer se calcula UNA vez por (contexto, tónica) — ~70 ms de audio a 48 kHz son
 * unos milisegundos de CPU — y la nube usa los mismos granos que la capa granular de siempre.
 * Knob: window.ESTELA_DEL_PROCESO = false (techno sin nube, como antes).
 */
(function () {
  'use strict';

  const DURACION_SEGUNDOS = 1.6;
  const buffersPorContexto = new WeakMap();   // ctx → Map(midi → zona)

  function calcularGolpeCongelado(ctx, midi) {
    const frecuenciaDeMuestreo = ctx.sampleRate;
    const muestras = Math.round(DURACION_SEGUNDOS * frecuenciaDeMuestreo);
    const buffer = ctx.createBuffer(1, muestras, frecuenciaDeMuestreo);
    const datos = buffer.getChannelData(0);
    const frecuencia = 440 * Math.pow(2, (midi - 69) / 12);
    const dosPi = Math.PI * 2;
    for (let indice = 0; indice < muestras; indice += 1) {
      const tiempo = indice / frecuenciaDeMuestreo;
      // Índices que caen en segundos (no en milisegundos como el golpe): la lectura recorre el timbre.
      const indiceMetal = 3.2 * Math.exp(-tiempo * 1.4);
      const indiceBrillo = 1.6 * Math.exp(-tiempo * 2.6);
      const moduladorMetal = Math.sin(dosPi * frecuencia * 1.41 * tiempo);
      const moduladorBrillo = Math.sin(dosPi * frecuencia * 3.5 * tiempo);
      // Amplitud casi plana: la ventana la pone cada grano; aquí solo un fundido de 20 ms en los bordes.
      const bordes = Math.min(1, tiempo / 0.02, (DURACION_SEGUNDOS - tiempo) / 0.02);
      datos[indice] = 0.5 * bordes * Math.sin(dosPi * frecuencia * tiempo
        + indiceMetal * moduladorMetal + indiceBrillo * moduladorBrillo);
    }
    return { buffer, midi, playStartSec: 0, playEndSec: DURACION_SEGUNDOS, name: `estela-${midi}` };
  }

  /** Zona fuente para granular.js: el golpe congelado en la tónica viva (octava media). */
  function zonaParaLaNube(ctx) {
    if (window.ESTELA_DEL_PROCESO === false || !ctx) return null;
    const estado = window.state || {};
    const tonica = (Number(estado.autoComposerPhraseRoot) || 57) + (Number(estado.autoComposerKeyShift) || 0);
    const midi = 57 + ((((Math.round(tonica) - 57) % 12) + 12) % 12);
    let porMidi = buffersPorContexto.get(ctx);
    if (!porMidi) { porMidi = new Map(); buffersPorContexto.set(ctx, porMidi); }
    if (!porMidi.has(midi)) {
      try { porMidi.set(midi, calcularGolpeCongelado(ctx, midi)); } catch (error) {
        window.RedDeFallos?.avisar(error, 'EstelaDelProceso.calcular');
        return null;
      }
    }
    return porMidi.get(midi);
  }

  // Nivel y densidad por fase: la estela es un personaje con entrada, no una manta.
  const POR_FASE = {
    intro: { nivel: 0, densidad: 0.3 },
    groove: { nivel: 0.25, densidad: 0.5 },
    build: { nivel: 0.8, densidad: 1.4 },
    peak: { nivel: 0.7, densidad: 1 },
    drop: { nivel: 0.7, densidad: 1 },
    break: { nivel: 1.5, densidad: 0.8 },
    outro: { nivel: 0.35, densidad: 0.5 },
  };
  function perfilDeFase(fase) {
    return POR_FASE[String(fase || 'groove').toLowerCase()] || POR_FASE.groove;
  }

  window.EstelaDelProceso = { zonaParaLaNube, perfilDeFase, calcularGolpeCongelado };
})();
