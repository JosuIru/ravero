/**
 * LOS TAMBORES DE LA TRIBU — la voz principal de la cara `raiz-tribal` de fusión (2026-12-27).
 * ============================================================================================
 * El usuario: «desentona bastante, aparte de que es muy sosa… lo otro es electrónico y esto es como muy de guitarreo».
 * La cara era una banda de metal con un bongó y un djembé de fondo, los del ciclo de jungle, y los tambores solo
 * mandaban en el break. Ahora es tribal electrónico: los tambores graves LLEVAN la canción y la máquina
 * (maquina-de-la-tribu.js) les contesta en el hueco que dejan.
 *
 * Cada canción COMPONE su tribu: dos figuras de verso que se alternan, una de estribillo y las del solo. La figura A deja un
 * `hueco` (tramo del compás sin golpes) en el verso, que es donde habla la máquina: pregunta y respuesta, no dos cosas a
 * la vez. En el estribillo no hay hueco: la máquina canta por encima.
 *   intro      los tambores solos, a media fuerza: la canción se presenta con lo que es.
 *   groove     figura A, y la B cada cuarto compás.
 *   build      A y B seguidas, creciendo compás a compás.
 *   estribillo su figura, en los contratiempos del bombo de club.
 *   break      el solo de tambores.
 *   outro      la figura A, cada vez más floja.
 * El último compás de cada sección redobla de grave a agudo.
 *
 * Suena el tom sintético del motor (grave, medio, agudo) y, debajo de los graves y encima de los agudos, el parche de
 * djembé: máquina y piel en el mismo golpe. Lo llama jungle-hand-percussion.js, que lleva el reloj de la mano.
 * Knobs: window.JUNGLE_PERC_ENABLED = false los apaga; window.TAMBORES_DE_LA_TRIBU_GAIN (def. 1).
 */
(function () {
  'use strict';

  const PASOS = 16;
  const CARA = 'raiztribal';
  // G grave, M medio, A agudo; en minúscula, el mismo tambor flojo. El punto es silencio.
  const REDOBLE = 'gGgGmMmMmMaAaAAA';
  const TAMBOR = { g: 'low', m: 'mid', a: 'high' };
  const FUERZA_DEL_GOLPE = 1;
  const FUERZA_DEL_FLOJO = 0.5;
  // El parche que acompaña a cada tom: nota del banco, afinación y nivel. El grave se baja una sexta para que suene a
  // tambor de suelo; el agudo queda en su sitio, que es el chasquido de la mano.
  const PARCHE = {
    low: { midi: 55, cents: -900, nivel: 0.75 },
    mid: { midi: 57, cents: -400, nivel: 0.5 },
    high: { midi: 64, cents: 0, nivel: 0.45 },
  };

  function caraActiva() {
    const estado = window.state || {};
    if (String(estado.autoComposerGenre || '').toLowerCase() !== 'fusion') return false;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return String((receta && receta.subgenre) || '').toLowerCase() === CARA;
  }

  // CADA CANCIÓN COMPONE SU TRIBU (el usuario: «que se genere música infinita de verdad»; y el 11-10: «no quiero que dentro
  // de dos meses me conozca todas las melodías»). Nada de una lista de figuras: reglas de percusión y el dado de la canción.
  //   · el compás se parte en grupos de 2, 3 y 4 semicorcheas: el acento cae al empezar cada grupo, y de ahí sale el meneo;
  //   · cada grupo lo abre un tambor; el primero, siempre el grave, y nunca tres seguidos el mismo;
  //   · dentro del grupo, golpes flojos del mismo tambor o del vecino, según lo tupida que salga la canción;
  //   · el verso calla un tramo, que es de la máquina; la vuelta es el mismo verso con el tramo tocado.
  const HUECOS = [[0, 5], [8, 15], [9, 15], [10, 15], [5, 10]];
  const VECINO = { G: 'M', M: 'G', A: 'M' };
  function gruposDelCompas(tirar) {
    const grupos = [];
    let quedan = PASOS;
    while (quedan > 0) {
      const posibles = [3, 3, 2, 4].filter((largo) => quedan - largo === 0 || quedan - largo >= 2);
      const largo = posibles[Math.floor(tirar() * posibles.length)];
      grupos.push(largo);
      quedan -= largo;
    }
    return grupos;
  }
  function figuraEntera(tirar, tupida, primero = 'G') {
    const pasos = [];
    let anterior = '';
    let repetidos = 0;
    gruposDelCompas(tirar).forEach((largo, orden) => {
      let tambor = orden === 0 ? primero : 'GGMMA'[Math.floor(tirar() * 5)];
      if (tambor === anterior && repetidos >= 1) tambor = VECINO[tambor];
      repetidos = tambor === anterior ? repetidos + 1 : 0;
      anterior = tambor;
      pasos.push(tambor);
      for (let dentro = 1; dentro < largo; dentro += 1) {
        pasos.push(tirar() < tupida ? (tirar() < 0.7 ? tambor : VECINO[tambor]).toLowerCase() : '.');
      }
    });
    return pasos;
  }
  const golpesDe = (pasos) => pasos.filter((signo) => signo !== '.').length;
  function componerTribu(tirar) {
    const tupida = 0.3 + tirar() * 0.35;
    // Una figura con menos de nueve golpes deja el verso cojo al callar su tramo: se tira otra vez.
    let vuelta = figuraEntera(tirar, tupida);
    for (let intento = 0; intento < 8 && golpesDe(vuelta) < 9; intento += 1) vuelta = figuraEntera(tirar, tupida + 0.05 * intento);
    // El tramo que se calla es el que menos deja cojo al verso: tienen que quedar al menos cinco golpes.
    const candidatos = HUECOS.map((hueco) => ({ hueco, pasos: vuelta.map((signo, paso) => (paso >= hueco[0] && paso <= hueco[1] ? '.' : signo)) }));
    const validos = candidatos.filter(({ pasos }) => golpesDe(pasos) >= 5);
    const verso = validos.length ? validos[Math.floor(tirar() * validos.length)] : candidatos.sort((uno, otro) => golpesDe(otro.pasos) - golpesDe(uno.pasos))[0];
    // El estribillo carga entre los bombos, que van a negras: en su sitio, dos graves a la vez se tapan.
    const estribillo = figuraEntera(tirar, 0.85).map((signo, paso) => (paso % 4 === 0 ? '.' : (paso % 4 === 2 ? signo.toUpperCase() : signo)));
    if (!estribillo.includes('G')) estribillo[10] = 'G';
    return {
      verso: { figura: verso.pasos.join(''), hueco: verso.hueco },
      vuelta: { figura: vuelta.join('') },
      estribillo: { figura: estribillo.join('') },
      // El solo parte de la figura que ya se conoce y le contesta una nueva, más tupida, que abre con otro tambor.
      solo: [vuelta.join(''), figuraEntera(tirar, tupida + 0.25, 'M').join('')],
    };
  }

  let laDeAhora = { clave: '', tribu: null };
  function tribuDeLaCancion() {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const clave = `${cancion}${window.Semillas ? window.Semillas.salDeLaSesion() : ''}`;
    if (laDeAhora.clave !== clave || !laDeAhora.tribu) {
      const tirar = window.Semillas ? window.Semillas.azar('fusion', 'tribu', 'tambores', clave) : Math.random;
      laDeAhora = { clave, tribu: componerTribu(tirar) };
    }
    return laDeAhora.tribu;
  }

  /** La sección en la que cae un compás: { papel, dentro, quedan }. La máquina pregunta lo mismo. */
  function momento(compasAbsoluto) {
    let contexto = null;
    try { contexto = window.getArrangementContextForStep?.(compasAbsoluto * PASOS) || null; } catch (e) { window.RedDeFallos?.avisar(e, 'tambores de la tribu: sección'); }
    const nombre = String(contexto?.section?.name || '').toLowerCase();
    let papel = 'groove';
    if (/^intro/.test(nombre)) papel = 'intro';
    else if (/^(build|pre|bridge|puente)/.test(nombre)) papel = 'build';
    else if (/^(drop|peak|final|chorus|estribillo)/.test(nombre)) papel = 'estribillo';
    else if (/^break/.test(nombre)) papel = 'break';
    else if (/^outro/.test(nombre)) papel = 'outro';
    return { papel, dentro: Math.max(0, Number(contexto?.barInSection) || 0), quedan: Math.max(1, Number(contexto?.barsLeftInSection) || 1), conSeccion: Boolean(contexto?.section) };
  }

  /** Lo que tocan los tambores en un compás: { figura, hueco, nivel, papel }. Determinista por canción y compás. */
  function compas(compasAbsoluto) {
    const tribu = tribuDeLaCancion();
    const { papel, dentro, quedan, conSeccion } = momento(compasAbsoluto);
    const enLaFrase = dentro % 4;
    if (conSeccion && quedan <= 1 && papel !== 'outro' && papel !== 'intro' && dentro > 0) return { figura: REDOBLE, hueco: null, nivel: 0.95, papel };
    if (papel === 'break') return { figura: tribu.solo[Math.floor(dentro / 2) % tribu.solo.length], hueco: null, nivel: 1, papel };
    if (papel === 'estribillo') {
      const deVuelta = enLaFrase === 3 && dentro % 8 === 7;
      return { figura: deVuelta ? tribu.vuelta.figura : tribu.estribillo.figura, hueco: null, nivel: 0.95, papel };
    }
    if (papel === 'build') {
      const deVuelta = dentro % 2 === 1;
      const avance = dentro / Math.max(1, dentro + quedan - 1);
      return { figura: deVuelta ? tribu.vuelta.figura : tribu.verso.figura, hueco: deVuelta ? null : tribu.verso.hueco, nivel: 0.7 + 0.3 * avance, papel };
    }
    const deVuelta = enLaFrase === 3;
    const nivel = papel === 'intro' ? 0.6 : (papel === 'outro' ? Math.max(0.35, 0.85 - 0.06 * dentro) : 0.85);
    return { figura: deVuelta ? tribu.vuelta.figura : tribu.verso.figura, hueco: deVuelta ? null : tribu.verso.hueco, nivel, papel };
  }

  function tocarPaso(pasoAbsoluto, time) {
    const ctx = window.audioCtx;
    if (!ctx || typeof window.triggerTom !== 'function') return;
    const pasoEnElCompas = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    const delCompas = compas(Math.floor(pasoAbsoluto / PASOS));
    const signo = delCompas.figura[pasoEnElCompas];
    if (!signo || signo === '.') return;
    const tambor = TAMBOR[signo.toLowerCase()];
    const mando = Number.isFinite(Number(window.TAMBORES_DE_LA_TRIBU_GAIN)) ? Math.max(0, Number(window.TAMBORES_DE_LA_TRIBU_GAIN)) : 1;
    // La mano nunca pega dos veces igual: ±8 %, el mismo en cada escucha.
    const pulso = window.Semillas ? 0.92 + window.Semillas.indiceEstable(`tribu|${pasoAbsoluto}`, 17) / 100 : 1;
    const fuerza = (signo === signo.toLowerCase() ? FUERZA_DEL_FLOJO : FUERZA_DEL_GOLPE) * delCompas.nivel * pulso * mando;
    if (!(fuerza > 0)) return;
    const destino = (window.channels && window.channels.snare && window.channels.snare.input) || window.masterBus || ctx.destination;
    window.triggerTom(ctx, destino, time, fuerza, tambor);
    const parche = PARCHE[tambor];
    window.PercusionDeMuestras?.tocarBuffer('djembe', parche.midi, time, parche.nivel * fuerza, parche.cents, ctx);
  }

  window.TamboresDeLaTribu = { caraActiva, momento, compas, tocarPaso };
})();
