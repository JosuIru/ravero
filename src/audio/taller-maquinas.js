/**
 * LAS MÁQUINAS DEL TALLER DE INDUSTRIAL — patrones de cada máquina, sucesos y naves.
 *
 * Salieron de taller-de-industrial.js el 2026-11-05 (el archivo pasó de las 800 líneas con las naves). Aquí solo hay
 * DATOS con forma de función: qué golpea cada máquina en cada paso. Quién las elige, las afina, las corta, las pasa
 * por la cadena y las ata a la forma de la canción sigue en taller-de-industrial.js (window.TallerDeIndustrial).
 */
(function () {
  'use strict';

  // Un golpe: muestra + cuánto de su nivel (1 = a la par) + el generador de síntesis de respaldo (banco sin cargar, modo honesto).
  const golpe = (muestra, cuanto, sintesis, grado = null, pedal = false) => ({ muestra, cuanto, sintesis, grado, pedal });
  const deLaRonda = (lista, vuelta) => lista[((vuelta % lista.length) + lista.length) % lista.length];

  // Cada máquina: (paso 0-15, compás de la canción, dado) → golpes. Las de ritmo marcan el compás; las de textura llenan por
  // debajo y no son tempo (una hormigonera no va a negras): ráfagas de 1,5-3,5 s que entran en la cabeza de una frase.
  const MAQUINAS_DE_RITMO = {
    prensa: (paso, compas) => {
      if (paso === 0 && compas % 2 === 0) return [golpe(deLaRonda(['prensa-1', 'prensa-3'], compas / 2), 1, ['hydraulic', 0.9, { decay: 0.55, pressure: 0.95, punchFreq: 55, hissDecay: 0.4 }])];
      if (paso === 8 && compas % 2 === 1) return [golpe('prensa-2', 0.85, ['hydraulic', 0.7, { decay: 0.4, pressure: 0.8, punchFreq: 62, hissDecay: 0.3 }])];
      if (paso === 6 || paso === 14) return [golpe('prensa-rapida', 0.5, null)];
      return [];
    },
    locomotora: (paso, compas) => {
      // El traqueteo a corcheas sigue siendo de síntesis (una grabación de tren no va a tempo); encima, el tren de verdad.
      const golpes = [];
      if (paso % 2 === 0) golpes.push(golpe(null, 0, ['noiseburst', [1, 0.5, 0.75, 0.5][(paso / 2) % 4], { decay: 0.07, filterFreq: 700, resonance: 2 }]));
      if (paso === 0 && compas % 2 === 0) golpes.push(golpe(deLaRonda(['locomotora-1', 'locomotora-2'], compas / 2), 0.7, null));
      if (paso === 12 && compas % 8 === 7) golpes.push(golpe('silbato-de-vapor', 0.8, ['steampipe', 0.55, { decay: 0.9, pipeFreq: 1700, pressure: 0.9, resonance: 6 }]));
      return golpes;
    },
    astillero: (paso, compas, dado) => {
      if (paso === 6 || paso === 14) return [golpe(deLaRonda(['astillero-1', 'astillero-2', 'astillero-3'], compas * 2 + (paso === 14 ? 1 : 0)), 1, ['sheetmetal', 0.55, { decay: 0.7, size: 0.8, thickness: 0.2 }])];
      if (paso === 10 && compas % 2 === 1) return [golpe('plancha', 0.9, ['anvil', 0.5, { decay: 0.35 }])];
      if (paso === 3 && dado() < 0.3) return [golpe(dado() < 0.5 ? 'clavadora' : 'llave-carraca', 0.7, ['chains', 0.35, { decay: 0.5 }])];
      return [];
    },
    forja: (paso, compas, dado) => {
      // El herrero: yunque a contratiempo de la caja, y de vez en cuando el martillo que rebota.
      if (paso === 2 || paso === 10) return [golpe(paso === 2 ? 'yunque-1' : 'yunque-2', 0.9, ['anvil', 0.5, { decay: 0.4 }])];
      if (paso === 7 && dado() < 0.4) return [golpe('forja', 0.8, ['anvil', 0.35, { decay: 0.3 }])];
      return [];
    },
    // La mina: la cuadrilla picando (picos que no caen a la vez: son personas) y el mazo que parte la piedra.
    mina: (paso, compas, dado) => {
      if (paso === 0 || paso === 8 || (paso === 11 && dado() < 0.5) || (paso === 3 && dado() < 0.35)) return [golpe(deLaRonda(['mina-pico-1', 'mina-pico-2', 'mina-pico-3'], compas * 4 + paso), 0.9, null)];
      if (paso === 6) return [golpe(compas % 2 ? 'mina-mazo-2' : 'mina-mazo-1', 0.9, null)];
      if (paso === 14 && dado() < 0.4) return [golpe('mina-piedra', 0.8, null)];
      return [];
    },
    // El martinete: el martillo de vapor cae cada dos compases (40 Hz: pisa el suelo, no el bombo) y el de pilotes contesta.
    martinete: (paso, compas) => {
      if (paso === 0 && compas % 2 === 0) return [golpe(deLaRonda(['martinete-vapor-1', 'martinete-vapor-2'], compas / 2), 1, ['hydraulic', 0.9, { decay: 0.8, pressure: 1, punchFreq: 45, hissDecay: 0.6 }])];
      if (paso === 10) return [golpe(compas % 2 ? 'martinete-pilotes-2' : 'martinete-pilotes-1', 0.85, null)];
      return [];
    },
    // El remachado del astillero: remaches a corcheas a contratiempo y la pistola cada dos compases.
    remachado: (paso, compas) => {
      if (paso % 4 === 2) return [golpe(paso === 14 ? 'remache-2' : 'remache-1', paso === 14 ? 0.7 : 0.5, null)];
      if (paso === 12 && compas % 2 === 1) return [golpe('remachadora', 0.8, null)];
      return [];
    },
    // La cuadrilla de la vía: dos hombres clavando a mazazos, uno y otro, y un tercero que falla de vez en cuando.
    cuadrilla: (paso, compas, dado) => {
      if (paso === 2) return [golpe('cuadrilla-clavo-1', 0.95, null)];
      if (paso === 10) return [golpe('cuadrilla-clavo-2', 0.95, null)];
      if (paso === 7 && dado() < 0.45) return [golpe('cuadrilla-mazo', 0.8, null)];
      return [];
    },
    martilloElectrico: (paso, compas) => {
      if (paso === 12 && compas % 4 === 3) return [golpe(deLaRonda(['martillo-neumatico-1', 'martillo-neumatico-2'], (compas - 3) / 4), 1, ['machinegun', 0.8, { rate: 24, freq: 65, decay: 0.45 }])];
      if (paso === 4 && compas % 4 === 1) return [golpe('llave-de-impacto', 0.9, null)];
      return [];
    },
  };
  const MAQUINAS_DE_TEXTURA = {
    taller: (paso, compas) => {
      if (paso === 0 && compas % 4 === 1) return [golpe(deLaRonda(['amoladora-1', 'amoladora-2'], (compas - 1) / 4), 0.8, ['grinder', 0.45, { decay: 1.4, speed: 11, grit: 0.8 }])];
      return [];
    },
    taladro: (paso, compas) => (paso === 8 && compas % 4 === 3)
      ? [golpe(deLaRonda(['taladro-1', 'taladro-2'], (compas - 3) / 4), 0.85, ['drill', 0.6, { decay: 1.1 }])] : [],
    // La fundición: el dron de la acería lo pone el acompañamiento (afinado); aquí la fresadora y la chatarra que cae.
    fundicion: (paso, compas, dado) => {
      if (paso === 0 && compas % 4 === 1) return [golpe('fundicion-fresadora', 0.7, null)];
      if (paso === 4 && compas % 4 === 2 && dado() < 0.6) return [golpe(compas % 8 < 4 ? 'chatarra-1' : 'chatarra-2', 0.75, null)];
      return [];
    },
    // La galería de la mina: la perforadora en la roca y la vagoneta (afinada, en el acompañamiento).
    galeria: (paso, compas) => (paso === 8 && compas % 4 === 3) ? [golpe('mina-perforadora', 0.75, null)] : [],
    // La obra: la nave y la obra con la gente trabajando, de fondo; la grúa en el acompañamiento; la cadena gorda a veces.
    obra: (paso, compas, dado) => {
      if (paso === 0 && compas % 4 === 0) return [golpe(compas % 8 ? 'cuadrilla-nave' : 'cuadrilla-obra', 0.75, null)];
      if (paso === 12 && compas % 8 === 5 && dado() < 0.6) return [golpe('cadena-gorda', 0.7, null)];
      return [];
    },
    hormigonera: (paso, compas) => {
      if (paso === 0 && compas % 4 === 0) return [golpe(deLaRonda(['hormigonera-1', 'hormigonera-2'], compas / 4), 0.8, ['motorloop', 0.18, { freq: 5, decay: 3.8, cylinders: 2, rumble: 0.8, clickAmount: 0.5 }])];
      if (paso === 8 && compas % 8 === 6) return [golpe('manivela', 0.7, ['chains', 0.25, { decay: 0.3, links: 6 }])];
      return [];
    },
  };
  // Sucesos: rotan por canción y vez, para que la tercera fuga no sea la primera calcada.
  const SUCESOS = {
    fugaDeGas: (vez) => golpe(deLaRonda(['gas-1', 'gas-2', 'gas-3'], vez), 0.8, ['steampipe', 0.14, { decay: 2.4, pipeFreq: 3200, pressure: 1, resonance: 1.5 }]),
    // cristales-1 se queda en el banco pero fuera de la ronda: es un vaso pequeño, seco y 8 dB por debajo de los otros dos.
    cristales: (vez) => golpe(deLaRonda(['cristales-2', 'cristales-3'], vez), 1, ['glassbreak', 0.5, { decay: 0.9 }]),
    freno: () => golpe('chirrido-de-freno', 0.8, null),
    derrumbe: (vez) => golpe(deLaRonda(['derrumbe-rocas', 'chatarra-2', 'derrumbe-roca'], vez), 0.9, null),
    explosion: () => golpe('explosion', 0.9, ['glassbreak', 0.5, { decay: 0.9 }]),
  };

  // ══ NAVES CON SENTIDO (11-05, «dales» a: naves, intro de la nave y caras) ════════════════════════════════════
  // La máquina de ritmo y la de textura se sorteaban por separado: locomotora con fundición, mina con hormigonera. Un
  // sitio que no existe. Ahora cada canción es UNA nave y suenan las máquinas que viven allí (las caras del género
  // Taller pueden fijar la suya con `nave:` en su receta).
  const NAVES = {
    'taller-mecanico': { ritmos: ['prensa', 'martilloElectrico'], texturas: ['taller', 'taladro'] },
    ferrocarril: { ritmos: ['locomotora', 'cuadrilla'], texturas: ['obra'] },
    astillero: { ritmos: ['astillero', 'remachado'], texturas: ['taladro', 'obra'] },
    fundicion: { ritmos: ['forja', 'martinete'], texturas: ['fundicion'] },
    mina: { ritmos: ['mina'], texturas: ['galeria'] },
    obra: { ritmos: ['martinete', 'cuadrilla'], texturas: ['hormigonera', 'obra'] },
  };
  window.TallerDeIndustrialMaquinas = Object.freeze({ golpe, deLaRonda, MAQUINAS_DE_RITMO, MAQUINAS_DE_TEXTURA, SUCESOS, NAVES });
})();
