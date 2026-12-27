/**
 * EL GUITARRISTA DEL CROSSOVER — los ruidos y el punteo de la guitarra de las caras de crossover de fusión (2026-11-16).
 * ============================================================================
 * Sale de guitarra-del-riff.js (que toca el riff) para no engordarlo: aquí vive lo que la guitarra hace ENCIMA del riff —
 * whammy, scratch, killswitch, dive, sirena, acople, el solo del build y el break psicodélico— y el guitarrista de cada
 * canción que lo decide. Lo llama guitarra-del-riff.js compás a compás (RiffDeBajoDeCancion.ruidosDeGuitarra) con la
 * misma `nota` con la que escribe el riff. Cuelga de RiffDeBajoDeCancion (sin global nuevo).
 */
(function () {
  'use strict';

  let nota = null;
  // Los gestos están escritos sobre el compás de semicorcheas de 4/4 que toca el riff del crossover.
  const PASOS_DEL_COMPAS = 16;

  // LOS RUIDOS DE LA GUITARRA DEL CROSSOVER (2026-10-29 noche, el usuario pidió sus ruidos). La guitarra del rap metal no solo
  // toca el riff: hace de tocadiscos y de sirena. Tres gestos con lo que el sampler ya ejecuta (trigger-one-shot):
  //  · WHAMMY: en el stop de cada ocho compases (el riff calla a mitad) entra una nota aguda que sube una octava en
  //    seco (`bendUpCents` 1200, rampa de ~0,15 s) — el chillido del pedal pisado a fondo.
  //  · SCRATCH: en el verso, el cuarto compás de la frase remata con cuerdas apagadas en semicorcheas (`deadNote`, 50 ms)
  //    arriba del mástil — el «chika-chika» del interruptor de pastillas contra las cuerdas muteadas.
  //  · FEEDBACK: en el break, encima de la raíz tenida, la quinta dos octavas arriba aguantando el compás: el acople.
  // Solo crossover (`conRuidosDeGuitarra` en `generar`); la cara raiz-tribal no los lleva.
  //
  // LA GUITARRA SE EXPLAYA EN EL ESTRIBILLO (2026-10-30, el usuario: «observa cómo [la guitarra] se explaya en los estribillos…
  // los efectos están pero se explayan poco»). En las referencias del género el estribillo no es el riff con un chillido
  // cada ocho compases: encima del riff, la guitarra no para de hacer ruido. Cada compás de la frase de ocho trae su gesto,
  // en la segunda mitad (la primera es del riff, que tiene que seguir mandando): chillido de entrada, killswitch (una nota
  // aguda cortada en semicorcheas), dive (la nota cae en picado), tocadiscos (el scratch de lado a lado), sirena (chillidos
  // de octava), acople (el armónico aguantando) y el stop con el whammy a fondo. El lado del estéreo se alterna por frase.
  //
  // EL GUITARRISTA ES DE LA CANCIÓN (2026-11-16, el usuario: «hace un punteo guapo pero muy repetitivo y con pocas variaciones
  // entre canciones: podría ser mucho más variable y sorpresivo»). Medido con el arnés, tres canciones por cara: los gestos de
  // arriba eran los MISMOS en todas —la misma altura (raíz + 24), el mismo orden de ocho compases en cada estribillo de cada
  // canción, el mismo scratch, el mismo acople del break y un solo con ocho gestos en orden fijo que solo cambiaba de compás
  // de arranque (cuatro solos posibles)—. Ahora cada canción trae su guitarrista (`guitarrista()`, determinista por nº de
  // canción): a qué altura grita, su orden de gestos en el estribillo (que muta en cada vuelta), su motivo de PUNTEO —un
  // dibujo de pentatónica con su nota de color, su ritmo y su contorno, que en el solo se presenta y se desarrolla
  // (secuencia, espejo, fragmento, desplazado, cumbre)—, su manera de rascar el scratch y de acoplar en el break, y sorpresas
  // que no están en su guion (un punteo que contesta en el verso, un armónico donde tocaba la sirena). El idioma —whammy,
  // killswitch, dive, tocadiscos, sirena, acople— es el mismo en todas; el guitarrista, no. Vocabulario propio, no transcripción.
  const conVuelo = (golpe, lado) => ({ ...golpe, panEspacial: lado });
  const TECHO_DEL_MASTIL = 86;   // Re6, traste 22 de la prima: lo más agudo que da la guitarra
  const enElMastil = (altura) => { let plegada = altura; while (plegada > TECHO_DEL_MASTIL) plegada -= 12; return plegada; };
  const elegir = (lista, aleatorio) => lista[Math.floor(aleatorio() * lista.length)];
  function elegirConPeso(aleatorio, opciones) {
    const total = opciones.reduce((suma, [, peso]) => suma + peso, 0);
    let tirada = aleatorio() * total;
    for (const [valor, peso] of opciones) { tirada -= peso; if (tirada <= 0) return valor; }
    return opciones[opciones.length - 1][0];
  }
  function azarDe(sal, numero = 0) {
    const utiles = window.StrudelPatterns;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    return utiles && typeof utiles.mulberry32 === 'function'
      ? utiles.mulberry32(utiles.hashSeed('guitarrista-' + sal, cancion * 1000 + numero, 'fusion')) : () => 0.5;
  }

  // El PUNTEO: pentatónica menor y UNA nota de color por canción (la blue note, la sexta dórica, la b2 frigia o la novena), en
  // grados alrededor de la octava de la raíz. [paso, duración] de un compás: la canción elige el suyo.
  const ESCALA_DEL_PUNTEO = [-5, -2, 0, 3, 5, 7, 10, 12, 15, 17];
  const COLORES_DEL_PUNTEO = [6, 9, 1, 2, 18];
  const RITMOS_DEL_PUNTEO = [
    [[0, 2], [2, 1], [3, 1], [4, 4], [8, 2], [10, 2], [12, 4]],
    [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 6], [14, 2]],
    [[2, 2], [4, 1], [5, 1], [6, 2], [8, 4], [12, 2], [14, 2]],
    [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]],
    [[0, 4], [4, 2], [6, 1], [7, 1], [8, 8]],
    [[0, 1], [2, 1], [4, 1], [6, 1], [8, 1], [10, 1], [12, 4]],
    [[4, 2], [6, 2], [8, 2], [10, 1], [11, 1], [12, 4]],
    [[0, 2], [3, 2], [6, 2], [8, 1], [9, 1], [10, 1], [11, 1], [12, 4]],
    [[0, 6], [6, 1], [7, 1], [8, 2], [10, 6]],
  ];
  const CONTORNOS_DEL_PUNTEO = ['sube', 'baja', 'arco', 'zigzag', 'pedal', 'valle'];
  function escribirPunteo(aleatorio) {
    const color = elegir(COLORES_DEL_PUNTEO, aleatorio);
    const grados = [...new Set([...ESCALA_DEL_PUNTEO, color])].sort((uno, otro) => uno - otro);
    const ritmo = elegir(RITMOS_DEL_PUNTEO, aleatorio);
    const contorno = elegir(CONTORNOS_DEL_PUNTEO, aleatorio);
    const arranque = 2 + Math.floor(aleatorio() * 4);
    let lugar = arranque;
    let movil = arranque;
    const indices = ritmo.map((sinUso, golpe) => {
      if (golpe === 0) return lugar;
      const salto = aleatorio() < 0.3 ? 2 : 1;
      // Pedal: la nota de arranque vuelve entre las de un dibujo que sube.
      if (contorno === 'pedal') {
        if (golpe % 2 === 0) return arranque;
        movil = Math.min(grados.length - 1, movil + salto);
        return movil;
      }
      const mitad = golpe < ritmo.length / 2;
      const sentido = { sube: 1, baja: -1, arco: mitad ? 1 : -1, valle: mitad ? -1 : 1, zigzag: golpe % 2 ? 2 : -1 }[contorno];
      lugar = Math.max(0, Math.min(grados.length - 1, lugar + sentido * salto));
      return lugar;
    });
    return { grados, ritmo, indices, contorno, paso: aleatorio() < 0.5 ? 1 : 2, bendFinal: aleatorio() < 0.6 };
  }
  // El motivo transformado, como lo desarrolla un guitarrista al volver a él.
  function punteo(motivo, variante, base, raiz, lado, desde = 0) {
    let indices = motivo.indices;
    let ritmo = motivo.ritmo;
    if (variante === 'secuencia') indices = indices.map((indice) => indice + motivo.paso);
    if (variante === 'espejo') indices = indices.map((indice) => 2 * indices[0] - indice);
    if (variante === 'cumbre') indices = indices.map((indice, golpe) => indice + Math.min(3, golpe));
    if (variante === 'fragmento') {
      const cabeza = ritmo.map((golpe, indice) => [golpe, indices[indice]]).filter(([[paso]]) => paso < 8);
      ritmo = [...cabeza.map(([golpe]) => golpe), ...cabeza.map(([[paso, dur]]) => [paso + 8, dur])];
      indices = [...cabeza.map(([, indice]) => indice), ...cabeza.map(([, indice]) => indice + motivo.paso)];
    }
    if (variante === 'desplazado') ritmo = ritmo.map(([paso, dur]) => [paso + 2, dur]);
    const ultimo = motivo.grados.length - 1;
    const golpes = [];
    const pasosDelCompas = PASOS_DEL_COMPAS;
    ritmo.forEach(([paso, dur], golpe) => {
      if (paso < desde || paso >= pasosDelCompas) return;
      const grado = motivo.grados[Math.max(0, Math.min(ultimo, indices[golpe]))];
      const fuerza = 98 + Math.round(18 * Math.sin(Math.PI * (golpe + 0.5) / ritmo.length));
      const final = golpe === ritmo.length - 1;
      const conBend = final && dur >= 3 && (motivo.bendFinal || variante === 'cumbre');
      golpes.push(conVuelo({ ...nota(enElMastil(raiz + 12 + grado), base + paso, Math.min(dur, pasosDelCompas - paso), fuerza), ...(conBend ? { bendUpCents: 200 } : {}) }, lado));
    });
    return golpes;
  }

  // Los gestos del estribillo, en la segunda mitad del compás salvo el tocadiscos, que es entero. `g` trae la altura del
  // guitarrista, la raíz, el comienzo del compás, el lado y su repertorio.
  const GESTOS_DEL_ESTRIBILLO = {
    entrada: (g) => [g.conLado({ ...nota(g.aguda, g.base + 12, 4, 118), bendUpCents: 1200 })],
    killswitch: (g, otroLado) => [8, 9, 10, 11, 12, 13, 14, 15].filter((paso) => paso % g.repertorio.cortaCada === 0)
      .map((paso, indice) => g.conLado(nota(enElMastil(g.aguda + 7), g.base + paso, 1, indice % 2 ? 70 : 116), otroLado ? -g.lado : g.lado)),
    dive: (g) => [g.conLado({ ...nota(g.raiz + 12, g.base + 8, 8, 120), slideFromMidi: enElMastil(g.raiz + 12 + g.repertorio.caida) })],
    tocadiscos: (g) => Array.from({ length: 16 }, (sinUso, paso) => paso).filter((paso) => paso % 4 !== 0)
      .map((paso, indice) => g.conLado({ ...nota(g.aguda, g.base + paso, 1, indice % 2 ? 82 : 104), deadNote: true }, paso < 8 ? -0.7 : 0.7)),
    sirena: (g) => [8, 10, 12, 14].map((paso) => g.conLado({ ...nota(g.aguda, g.base + paso, 2, 112), bendUpCents: g.repertorio.subidaDeSirena }, paso % 4 === 0 ? -g.lado : g.lado)),
    acople: (g) => [g.conLado(nota(enElMastil(g.raiz + g.repertorio.armonico), g.base + 4, 12, 96))],
    stop: (g) => [g.conLado({ ...nota(enElMastil(g.raiz + g.repertorio.alturaDelStop), g.base + 8, 6, 120), bendUpCents: 1200 })],
    punteo: (g) => punteo(g.repertorio.motivo, 'fragmento', g.base, g.raiz, g.lado, 8),
    // Trémolo: la púa a toda velocidad sobre una nota que baja un grado de su escala cada corchea.
    tremolo: (g) => {
      const grados = g.repertorio.motivo.grados;
      const techo = grados.reduce((mejor, grado, indice) => (g.raiz + 12 + grado <= g.aguda ? indice : mejor), grados.length - 1);
      return [8, 9, 10, 11, 12, 13, 14, 15].map((paso) => g.conLado(nota(enElMastil(g.raiz + 12 + grados[Math.max(0, techo - Math.floor((paso - 8) / 2))]), g.base + paso, 1, paso % 2 ? 92 : 112)));
    },
    // Armónico pellizcado: el chillido corto y agudo que se dobla un tono.
    armonico: (g) => [g.conLado({ ...nota(enElMastil(g.aguda + 12), g.base + 10, 6, 116), bendUpCents: 200 })],
  };
  const GESTOS_DE_RELLENO = ['killswitch', 'dive', 'tocadiscos', 'sirena', 'acople', 'punteo', 'tremolo', 'armonico', 'killswitch'];
  const SORPRESAS = ['armonico', 'tremolo', 'punteo', 'dive'];
  const PROBABILIDAD_DE_SORPRESA = 0.1;

  // Lo que hace el solo, de menos a más: `fuerza` ordena el solo para que siga creciendo hasta el final.
  const GESTOS_DEL_SOLO = {
    acople: { fuerza: 0, tocar: (g) => [conVuelo({ ...nota(enElMastil(g.raiz + g.repertorio.armonico), g.base, 16, 104), ...(g.repertorio.deslizaElAcople ? { slideFromMidi: enElMastil(g.raiz + g.repertorio.armonico + g.repertorio.deslizaElAcople) } : {}) }, g.lado)] },
    punteo: { fuerza: 1, tocar: (g) => punteo(g.repertorio.motivo, 'tal-cual', g.base, g.raiz, g.lado) },
    interruptor: { fuerza: 2, tocar: (g) => Array.from({ length: 16 }, (sinUso, paso) => paso).filter((paso) => paso % (2 * g.repertorio.cortaCada) === 0)
      .map((paso) => conVuelo(nota(enElMastil(g.aguda + 7), g.base + paso, g.repertorio.cortaCada, paso % 4 ? 96 : 122), g.lado)) },
    // El tocadiscos del solo: el dibujo del scratch del guitarrista en las dos mitades, de lado a lado.
    tocadiscos: { fuerza: 2, tocar: (g) => [...g.repertorio.scratch.map((paso) => paso - 8), ...g.repertorio.scratch]
      .map((paso, indice) => conVuelo({ ...nota(g.aguda, g.base + paso, 1, indice % 2 ? 90 : 118), deadNote: true }, paso < 8 ? -0.8 : 0.8)) },
    'punteo-secuencia': { fuerza: 3, tocar: (g) => punteo(g.repertorio.motivo, 'secuencia', g.base, g.raiz, g.lado) },
    'punteo-espejo': { fuerza: 3, tocar: (g) => punteo(g.repertorio.motivo, 'espejo', g.base, g.raiz, -g.lado) },
    'punteo-desplazado': { fuerza: 3, tocar: (g) => punteo(g.repertorio.motivo, 'desplazado', g.base, g.raiz, g.lado) },
    sirena: { fuerza: 4, tocar: (g) => [0, 4, 8, 12].map((paso, indice) => conVuelo({ ...nota(g.aguda, g.base + paso, 4, 118), bendUpCents: g.repertorio.subidaDeSirena }, indice % 2 ? -g.lado : g.lado)) },
    tartamudeo: { fuerza: 4, tocar: (g) => Array.from({ length: 16 }, (sinUso, paso) => conVuelo(nota(enElMastil(g.aguda + (paso >= 8 ? 12 : 0)), g.base + paso, 1, paso % 4 ? 88 : 120), g.lado)) },
    tapping: { fuerza: 5, tocar: (g) => Array.from({ length: 16 }, (sinUso, paso) => conVuelo(nota(enElMastil(g.aguda + g.repertorio.tapping[paso % 4] + (paso >= 8 ? g.repertorio.subidaDelTapping : 0)), g.base + paso, 1, 110), g.lado)) },
    'punteo-cumbre': { fuerza: 6, tocar: (g) => punteo(g.repertorio.motivo, 'cumbre', g.base, g.raiz, g.lado) },
    picado: { fuerza: 7, tocar: (g) => [conVuelo({ ...nota(g.aguda - 12, g.base, 8, 122), slideFromMidi: enElMastil(g.aguda + 12) }, g.lado), conVuelo({ ...nota(g.aguda - 12, g.base + 8, 8, 122), slideFromMidi: enElMastil(g.aguda + 12) }, -g.lado)] },
    chillido: { fuerza: 7, tocar: (g) => [conVuelo({ ...nota(enElMastil(g.aguda + 7), g.base, 16, 124), bendUpCents: 1200 }, g.lado)] },
  };
  const RUIDOS_DEL_SOLO = ['acople', 'interruptor', 'tocadiscos', 'sirena', 'tartamudeo', 'tapping'];
  const PUNTEOS_DEL_SOLO = ['punteo-secuencia', 'punteo-espejo', 'punteo-desplazado'];
  const COMPASES_DEL_SOLO = 8;
  const ARPEGIOS_DEL_TAPPING = [[0, 7, 12, 7], [0, 3, 7, 12], [0, 5, 7, 12], [12, 7, 3, 0], [0, 7, 10, 7]];
  const ACOPLES_DEL_BREAK = [[0, 5, 7, 12], [0, 3, 7, 10], [7, 5, 3, 0], [0, 7, 12, 10], [0, 2, 3, 7], [5, 7, 0, -2]];

  let guitarristaGuardado = { clave: null, repertorio: null };
  function guitarrista() {
    const clave = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    if (guitarristaGuardado.clave === clave) return guitarristaGuardado.repertorio;
    const aleatorio = azarDe('repertorio');
    const sinRepetirVecinos = (lista) => lista.filter((gesto, indice) => indice === 0 || gesto !== lista[indice - 1]);
    let relleno = [];
    while (relleno.length < 6) relleno = sinRepetirVecinos([...relleno, elegir(GESTOS_DE_RELLENO, aleatorio)]);
    // El solo, ocho compases: su motivo se presenta pronto y se desarrolla entre los ruidos; acaba siempre en lo más alto.
    const barajar = (lista) => lista.map((gesto) => [gesto, aleatorio()]).sort((uno, otro) => uno[1] - otro[1]).map(([gesto]) => gesto);
    const cuantosDesarrollos = aleatorio() < 0.5 ? 2 : 3;
    const desarrollo = barajar(PUNTEOS_DEL_SOLO).slice(0, cuantosDesarrollos);
    const ruidos = barajar(RUIDOS_DEL_SOLO).slice(0, COMPASES_DEL_SOLO - 3 - cuantosDesarrollos);
    const solo = ['punteo', ...ruidos, ...desarrollo, 'punteo-cumbre']
      .map((gesto) => [gesto, GESTOS_DEL_SOLO[gesto].fuerza + aleatorio() * 1.5]).sort((uno, otro) => uno[1] - otro[1]).map(([gesto]) => gesto);
    solo.push(aleatorio() < 0.5 ? 'chillido' : 'picado');
    const repertorio = {
      aguda: elegirConPeso(aleatorio, [[24, 4], [19, 2], [22, 1.5], [27, 1]]),
      entrada: elegirConPeso(aleatorio, [['entrada', 3], ['dive', 1], ['armonico', 1]]),
      relleno,
      cierre: elegirConPeso(aleatorio, [['stop', 3], ['dive', 1], ['sirena', 1]]),
      cortaCada: aleatorio() < 0.65 ? 1 : 2,
      caida: elegir([24, 19, 12], aleatorio),
      subidaDeSirena: elegirConPeso(aleatorio, [[1200, 3], [700, 1], [500, 1]]),
      armonico: elegir([31, 28, 34, 36], aleatorio),
      alturaDelStop: elegir([19, 24, 22, 15], aleatorio),
      motivo: escribirPunteo(aleatorio),
      solo,
      tapping: elegir(ARPEGIOS_DEL_TAPPING, aleatorio),
      subidaDelTapping: elegir([3, 5, 2, 7], aleatorio),
      scratch: elegir([[8, 10, 11, 12, 14, 15], [12, 13, 14, 15], [9, 10, 11, 13, 14, 15], [8, 9, 10, 11, 12, 13, 14, 15], [10, 11, 14, 15]], aleatorio),
      acoplesDelBreak: elegir(ACOPLES_DEL_BREAK, aleatorio),
      alturaDelAcople: elegir([19, 12, 24], aleatorio),
      deslizaElAcople: elegir([0, -2, -5, 12, 0], aleatorio),
      ladoInicial: aleatorio() < 0.5 ? -1 : 1,
    };
    guitarristaGuardado = { clave, repertorio };
    return repertorio;
  }

  // El orden de una vuelta de ocho compases del estribillo: entrada, seis gestos y cierre. Cada vuelta cambia dos cosas
  // (dos gestos que se cruzan y uno nuevo), así el segundo estribillo no es una copia del primero.
  function ordenDeLaVuelta(repertorio, numeroDeFrase) {
    const relleno = repertorio.relleno.slice();
    if (numeroDeFrase > 0) {
      const aleatorio = azarDe('vuelta', numeroDeFrase);
      const uno = Math.floor(aleatorio() * relleno.length);
      const otro = (uno + 1 + Math.floor(aleatorio() * (relleno.length - 1))) % relleno.length;
      [relleno[uno], relleno[otro]] = [relleno[otro], relleno[uno]];
      relleno[Math.floor(aleatorio() * relleno.length)] = elegir(GESTOS_DE_RELLENO, aleatorio);
    }
    return [repertorio.entrada, ...relleno, repertorio.cierre];
  }
  // Lo que no está en el guion: en uno de cada diez compases el guitarrista cambia el gesto previsto por otro.
  function sorpresa(compasEnLaCancion) {
    const aleatorio = azarDe('sorpresa', compasEnLaCancion);
    return aleatorio() < PROBABILIDAD_DE_SORPRESA ? elegir(SORPRESAS, aleatorio) : null;
  }
  function gestoDelGuitarrista(raiz, base, lado) {
    const repertorio = guitarrista();
    return { repertorio, raiz, base, lado, aguda: enElMastil(raiz + repertorio.aguda), conLado: (golpe, ladoDelGolpe = lado) => conVuelo(golpe, ladoDelGolpe) };
  }

  function guitarraEnElEstribillo(enLaFrase, numeroDeFrase, base, raiz, enLaCancion) {
    const repertorio = guitarrista();
    const g = gestoDelGuitarrista(raiz, base, (numeroDeFrase % 2 === 0 ? -0.6 : 0.6) * repertorio.ladoInicial);
    const previsto = ordenDeLaVuelta(repertorio, numeroDeFrase)[enLaFrase];
    // La sorpresa no pisa la entrada ni el stop: son las costuras de la frase.
    const gesto = (enLaFrase > 0 && enLaFrase < 7 && sorpresa(enLaCancion)) || previsto;
    return GESTOS_DEL_ESTRIBILLO[gesto] ? GESTOS_DEL_ESTRIBILLO[gesto](g, enLaFrase === 5) : [];
  }
  // EL SOLO DE CONCIERTO (2026-10-31, el usuario: «los solos explayándose no llegan a sonar»). Medido: en 150 s, sus gestos
  // sonaban 21 s, en medio compás y debajo del riff. En directo se queda SOLO encima de bajo y batería, y cada compás es un
  // gesto entero. Crece hasta el final; el orden y el punteo son del guitarrista de la canción.
  function soloDelGuitarrista(compasDelSolo, base, raiz) {
    const repertorio = guitarrista();
    const gesto = repertorio.solo[((compasDelSolo % repertorio.solo.length) + repertorio.solo.length) % repertorio.solo.length];
    const g = gestoDelGuitarrista(raiz, base, (compasDelSolo % 2 ? 0.6 : -0.6) * repertorio.ladoInicial);
    return GESTOS_DEL_SOLO[gesto].tocar(g);
  }
  // EL BREAK PSICODÉLICO: la guitarra sola, con acoples largos que se doblan despacio. Sin riff debajo no hay prisa.
  function trancePsicodelico(compasDelBreak, base, raiz) {
    const repertorio = guitarrista();
    const lado = (compasDelBreak % 2 ? 0.7 : -0.7) * repertorio.ladoInicial;
    const altura = enElMastil(raiz + repertorio.alturaDelAcople + repertorio.acoplesDelBreak[compasDelBreak % 4]);
    // Cada guitarrista llega al acople a su manera: de golpe, o deslizándose desde abajo o desde arriba en los compases pares.
    const desliza = repertorio.deslizaElAcople && compasDelBreak % 2 === 1 ? { slideFromMidi: enElMastil(altura + repertorio.deslizaElAcople) } : {};
    const acople = conVuelo({ ...nota(altura, base, 16, 92), ...desliza }, lado);
    return compasDelBreak % 4 === 3 ? [conVuelo({ ...acople, velocity: 112 }, lado), conVuelo({ ...nota(enElMastil(raiz + repertorio.aguda), base + 8, 8, 100), bendUpCents: 1200 }, -lado)] : [acople];
  }
  function ruidosDeGuitarraCrossover(papel, compasAbsoluto, base, raiz, compasEnLaSeccion) {
    const enLaCancion = window.RiffDeBajoDeCancion.compasEnLaCancion(compasAbsoluto);
    const enLaFrase = ((enLaCancion % 8) + 8) % 8;
    const repertorio = guitarrista();
    if (papel === 'estribillo') return guitarraEnElEstribillo(enLaFrase, Math.floor(enLaCancion / 8), base, raiz, enLaCancion);
    if (papel === 'riff' && enLaFrase === 7) {
      return [{ ...nota(enElMastil(raiz + repertorio.alturaDelStop), base + 8, 6, 112), bendUpCents: 1200 }];
    }
    if (papel === 'golpe' && enLaFrase % 4 === 3) {
      // A veces, en vez del scratch, el guitarrista contesta con la cabeza de su punteo: el verso también puede sorprender.
      if (sorpresa(enLaCancion)) return punteo(repertorio.motivo, 'fragmento', base, raiz, 0, 8);
      return repertorio.scratch.map((paso, indice) => ({ ...nota(enElMastil(raiz + repertorio.aguda), base + paso, 1, indice % 2 ? 84 : 100), deadNote: true }));
    }
    if (papel === 'tenida') return trancePsicodelico(enLaCancion, base, raiz);
    if (papel === 'solo') return soloDelGuitarrista(compasEnLaSeccion ?? enLaCancion, base, raiz);
    return [];
  }

  /**
   * Los ruidos de este compás según el papel de la guitarra en la sección (estribillo, riff, golpe, tenida, solo).
   * `compasEnLaSeccion` es el compás dentro de su sección (el solo lo cuenta desde su arranque); `escribirNota`, la de la guitarra.
   */
  function ruidosDeGuitarra(papel, compasAbsoluto, base, raiz, compasEnLaSeccion, escribirNota) {
    nota = escribirNota;
    return ruidosDeGuitarraCrossover(papel, compasAbsoluto, base, raiz, compasEnLaSeccion);
  }

  if (window.RiffDeBajoDeCancion) window.RiffDeBajoDeCancion.ruidosDeGuitarra = ruidosDeGuitarra;
})();
