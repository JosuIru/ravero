/**
 * LAS MESAS DEL PINBALL DE LA TORRE (partido de pinball.js el 2026-11-10): las medidas de la mesa y de
 * la física, las cuatro mesas con sus elementos (parachoques, dianas, postes, pasillos, carril, vías,
 * palas altas), sus otras dos caras y la geometría que sale de ellas (paredes, embudo de la rampa,
 * curvas de las vías). Solo datos: no sabe nada de la partida. Cómo se juega está en pinball.js.
 */
(function () {
  'use strict';
  const lienzo = document.getElementById('lienzo');
  const ANCHO = lienzo.width, ALTO = lienzo.height;

  // LA MESA. El techo queda por debajo del marcador y de la línea de objetivo.
  const IZQUIERDA = 16, DERECHA = ANCHO - 16, TECHO = 90, CHAFLAN = 50;
  const FIN_DE_PARED = 650;                    // donde las paredes se vuelven guías hacia las palas
  const MEDIA_BOCA = 38, FONDO_DE_BOCA = 44;   // la boca de la rampa: un canal que sale por el techo
  const RADIO_DE_BOLA = 10, RADIO_DE_HOYO = 17, RADIO_DE_DIANA = 13;

  // LA BOLA. Con un buen palazo llega al techo (v²/2g ≈ 650 px); la mesa mide unos 700.
  const GRAVEDAD = 1100, VELOCIDAD_MAXIMA = 1500, SUBPASOS = 8;
  const REBOTE_DE_PARED = 0.5, REBOTE_DE_PALA = 0.35, REBOTE_DE_POSTE = 0.6;
  const EMPUJE_DE_PARACHOQUES = 480, EMPUJE_DE_HONDA = 430, GOLPE_MINIMO_PARA_SONAR = 90;
  const VELOCIDAD_DE_LLEGADA_POR_ABAJO = 1080;

  // LAS PALAS: una cápsula que gira sobre su eje. Sube deprisa (el palazo) y baja más despacio.
  const LARGO_DE_PALA = 76, GROSOR_DE_PALA = 7, ANGULO_DE_REPOSO = 0.5, ANGULO_ARRIBA = -0.5;
  const GIRO_AL_SUBIR = 24, GIRO_AL_BAJAR = 14;
  const EJES_DE_PALA = [{ x: 150, y: 740, signo: 1 }, { x: ANCHO - 150, y: 740, signo: -1 }];

  const MS_DE_SAQUE = 900, MS_DE_HOYO = 420, MS_DE_DESLIZAMIENTO = 340, MS_DE_HOYO_DORMIDO = 1400;
  const MS_ENTRE_GOLPES_DEL_MISMO_ELEMENTO = 90, MS_ENTRE_EMPUJONES = 1500;
  const SEGUNDOS_QUIETA_ANTES_DE_SOLTARLA = 3;

  const PUNTOS = { parachoques: 10, honda: 5, pasillo: 15, molinete: 15, carril: 20, palazo: 25, via: 75, diana: 50, jugada: 200, mesa: 250, rampa: 100, hoyo: 50, azotea: 1000 };
  // LAS JUGADAS PROPIAS de cada mesa (ver la cabecera).
  const FRACCION_DE_PULSO_A_TIEMPO_BASE = 0.18, GOLPES_AL_PULSO_PARA_UNA_DIANA = 3;
  const MS_PARA_RECORRER_EL_CARRIL = 2500, NOTAS_DE_LA_FRASE = 3;
  const SONIDOS_POR_SEMICORCHEA = 2;
  // LAS VÍAS: velocidad mínima (a favor de la vía) para entrar, a qué distancia de su arco, y a cuánto se recorren.
  const VELOCIDAD_PARA_ENTRAR_EN_LA_VIA = 300, RADIO_DE_ENTRADA_A_LA_VIA = 26, VELOCIDAD_MINIMA_EN_LA_VIA = 520, VELOCIDAD_MAXIMA_EN_LA_VIA = 820;
  const MS_SIN_VIA_TRAS_SALIR = 400, LARGO_DE_PALA_ALTA = 58;
  const MS_DE_TRANSFORMACION = 1100;
  // El palazo cuenta si la pala va subiendo de verdad (rad/s); la bola encendida dura esto.
  const GIRO_DE_PALAZO = 8, MS_ENTRE_PALAZOS = 250, MS_DE_BOLA_ENCENDIDA = 2000;
  // EL SALVABOLAS: cierra el desagüe un rato tras el saque y al llegar desde arriba.
  const MS_DE_SALVABOLAS = 2800, EMPUJE_DEL_SALVABOLAS = 760, Y_DEL_SALVABOLAS = 806, MEDIO_ANCHO_DEL_SALVABOLAS = 44;
  // Los raíles que hacen de embudo hacia la boca de la rampa.
  const LARGO_DE_RAIL = 80, VUELO_DE_RAIL = 14;
  const DIANAS_POR_MESA = 3;
  const BOLAS_PERDIDAS_PARA_BAJAR_DE_CANCION = 3;
  const DESTINO_DEL_HOYO = [2, 3, 0, 1];

  // LAS CUATRO MESAS. `boca`: la x de la rampa en el techo. Los parachoques llevan `voz`: qué toca cada uno.
  const MESAS = [
    {
      capa: 'bateria', nombre: 'batería', icono: '🥁', tono: '#ff6b5e', boca: 110,
      parachoques: [{ x: 250, y: 330, radio: 32, voz: 'bombo' }, { x: 190, y: 230, radio: 24, voz: 'caja' }, { x: 345, y: 215, radio: 24, voz: 'charles' }],
      dianas: [{ x: 30, y: 380 }, { x: 450, y: 380 }, { x: 270, y: 98 }],
      postes: [], pasillos: [], molinete: null, hoyo: { x: 410, y: 160 }, drop: { x: 340, y: 125 },
      vias: [
        // El redoble: sube por la derecha, cruza sobre el bombo, da un lazo y entra por la boca de la rampa.
        { nombre: 'redoble', entrada: true, fin: 'sube', control: [[416, 505], [440, 430], [405, 315], [300, 285], [205, 298], [150, 293], [108, 335], [150, 377], [192, 335], [165, 296], [120, 245], [108, 170], [110, 105], [110, 62]] },
        // Los platillos: sube por la izquierda, cruza toda la mesa por arriba y suelta la bola en el agujero.
        // El ascensor: el rincón entre la pared izquierda y el raíl de la rampa. Sube de un tirón hasta la melodía.
        { nombre: 'ascensor', entrada: true, fin: 'ascensor', control: [[36, 215], [36, 185], [38, 160]] },
        { nombre: 'platillos', entrada: true, fin: 'suelta', salida: { vx: 0, vy: 40 }, control: [[64, 505], [40, 430], [70, 300], [160, 180], [260, 150], [350, 130], [400, 148], [410, 160]] },
      ],
    },
    {
      capa: 'bajo', nombre: 'bajo', icono: '🎸', tono: '#ffb84d', boca: 370,
      parachoques: [{ x: 200, y: 300, radio: 26, voz: 0 }, { x: 320, y: 260, radio: 26, voz: 2 }, { x: 260, y: 400, radio: 30, voz: 3 }],
      dianas: [{ x: 30, y: 230 }, { x: 30, y: 470 }, { x: 200, y: 98 }],
      // La pala alta de la izquierda alcanza el mástil; en su cruce, a la izquierda se vuelve a ella y a la derecha se sube.
      palasAltas: [{ x: 20, y: 330, signo: 1 }],
      vias: [
        { nombre: 'mástil', entrada: true, fin: 'cruce', ramas: [1, 2], control: [[108, 262], [135, 205], [190, 160], [260, 140], [310, 150]] },
        { nombre: 'vuelta', fin: 'suelta', salida: { vx: 0, vy: 140 }, control: [[310, 150], [290, 190], [220, 205], [130, 215], [62, 250], [44, 290]] },
        { nombre: 'subida', fin: 'sube', control: [[310, 150], [345, 135], [368, 105], [370, 62]] },
      ],
      postes: [{ x: 110, y: 400, radio: 8 }], pasillos: [], molinete: null, hoyo: { x: 70, y: 160 }, drop: { x: 130, y: 122 },
      // El carril de la línea de bajo, pegado a la pared derecha: sale por arriba y da la vuelta por el techo.
      railes: ['izquierdo'], carril: { x: 441, pared: 418, arriba: 250, abajo: 500, luces: [{ y: 470 }, { y: 405 }, { y: 340 }, { y: 275 }] },
    },
    {
      capa: 'armonia', nombre: 'armonía', icono: '🎹', tono: '#4dd8ff', boca: 110,
      parachoques: [{ x: 130, y: 320, radio: 24, voz: 0 }, { x: 240, y: 230, radio: 24, voz: 1 }, { x: 350, y: 320, radio: 24, voz: 2 }],
      // Las teclas: un banco de tres dianas que caen, cada una una nota del acorde.
      dianas: [{ x: 196, y: 150, voz: 0 }, { x: 241, y: 150, voz: 1 }, { x: 286, y: 150, voz: 2 }], caen: true,
      postes: [], pasillos: [], molinete: { x: 240, y: 450, medioAncho: 34 }, hoyo: { x: 428, y: 515 }, drop: { x: 241, y: 115 },
      // La escala lleva la bola a la pala alta de la derecha, y desde ella se alcanza el acorde, que sube de mesa.
      palasAltas: [{ x: 460, y: 330, signo: -1 }],
      vias: [
        { nombre: 'escala', entrada: true, fin: 'suelta', salida: { vx: -10, vy: 130 }, control: [[64, 505], [40, 430], [62, 340], [120, 275], [200, 275], [290, 290], [380, 262], [432, 270], [440, 300]] },
        { nombre: 'acorde', entrada: true, fin: 'sube', control: [[372, 265], [330, 200], [270, 185], [200, 200], [140, 165], [112, 115], [110, 62]] },
      ],
    },
    {
      capa: 'melodia', nombre: 'melodía', icono: '🎺', tono: '#c98bff', boca: 240,
      parachoques: [{ x: 150, y: 310, radio: 24, voz: 'melodia' }, { x: 330, y: 310, radio: 24, voz: 'melodia' }, { x: 240, y: 420, radio: 22, voz: 'melodia' }],
      dianas: [{ x: 30, y: 260 }, { x: 450, y: 260 }, { x: 240, y: 545 }],
      // El pentagrama acaba en un cruce: a la izquierda, a la pala alta; a la derecha, a la boca de la azotea.
      // Desde la pala alta se alcanza el trino, que deja caer la bola por el primer pasillo.
      palasAltas: [{ x: 460, y: 440, signo: -1 }],
      vias: [
        { nombre: 'pentagrama', entrada: true, fin: 'cruce', ramas: [1, 2], control: [[64, 505], [40, 440], [60, 385], [110, 335], [190, 275], [240, 255]] },
        { nombre: 'a la pala', fin: 'suelta', salida: { vx: -10, vy: 130 }, control: [[240, 255], [300, 262], [380, 320], [432, 385], [440, 412]] },
        { nombre: 'a la azotea', fin: 'sube', control: [[240, 255], [275, 235], [270, 200], [240, 185], [240, 130], [240, 62]] },
        { nombre: 'trino', entrada: true, fin: 'suelta', salida: { vx: 0, vy: 170 }, control: [[368, 400], [335, 330], [330, 250], [290, 215], [210, 222], [165, 200], [160, 150]] },
      ],
      postes: [{ x: 120, y: 180, radio: 7 }, { x: 200, y: 180, radio: 7 }, { x: 280, y: 180, radio: 7 }, { x: 360, y: 180, radio: 7 }],
      pasillos: [{ x: 160, y: 180, voz: 0 }, { x: 240, y: 180, voz: 1 }, { x: 320, y: 180, voz: 2 }], molinete: null, hoyo: { x: 70, y: 400 }, drop: { x: 400, y: 140 },
    },
  ];
  const ULTIMA_MESA = MESAS.length - 1;

  // Las paredes de cada mesa como segmentos. Las hondas son los dos triángulos sobre las guías: su
  // lado largo patea; los otros dos son pared.
  const segmento = (ax, ay, bx, by) => ({ ax, ay, bx, by });
  const HONDAS = [
    { a: { x: 80, y: 575 }, b: { x: 80, y: 655 }, c: { x: 126, y: 676 } },
    { a: { x: ANCHO - 80, y: 575 }, b: { x: ANCHO - 80, y: 655 }, c: { x: ANCHO - 126, y: 676 } },
  ];
  for (const mesa of MESAS) {
    const bocaIzquierda = mesa.boca - MEDIA_BOCA, bocaDerecha = mesa.boca + MEDIA_BOCA;
    const railes = mesa.railes || ['izquierdo', 'derecho'];
    mesa.embudo = { izquierda: bocaIzquierda - (railes.includes('izquierdo') ? VUELO_DE_RAIL : 0), derecha: bocaDerecha + (railes.includes('derecho') ? VUELO_DE_RAIL : 0) };
    mesa.paredes = [
      ...(railes.includes('izquierdo') ? [segmento(bocaIzquierda, TECHO, bocaIzquierda - VUELO_DE_RAIL, TECHO + LARGO_DE_RAIL)] : []),
      ...(railes.includes('derecho') ? [segmento(bocaDerecha, TECHO, bocaDerecha + VUELO_DE_RAIL, TECHO + LARGO_DE_RAIL)] : []),
      ...(mesa.carril ? [segmento(mesa.carril.pared, mesa.carril.arriba, mesa.carril.pared, mesa.carril.abajo)] : []),
      segmento(IZQUIERDA, TECHO + CHAFLAN, IZQUIERDA + CHAFLAN, TECHO), segmento(DERECHA - CHAFLAN, TECHO, DERECHA, TECHO + CHAFLAN),
      segmento(IZQUIERDA + CHAFLAN, TECHO, bocaIzquierda, TECHO), segmento(bocaDerecha, TECHO, DERECHA - CHAFLAN, TECHO),
      segmento(bocaIzquierda, TECHO, bocaIzquierda, TECHO - FONDO_DE_BOCA), segmento(bocaDerecha, TECHO, bocaDerecha, TECHO - FONDO_DE_BOCA),
      segmento(IZQUIERDA, TECHO + CHAFLAN, IZQUIERDA, FIN_DE_PARED), segmento(DERECHA, TECHO + CHAFLAN, DERECHA, FIN_DE_PARED),
      segmento(IZQUIERDA, FIN_DE_PARED, EJES_DE_PALA[0].x - 8, EJES_DE_PALA[0].y - 7), segmento(DERECHA, FIN_DE_PARED, EJES_DE_PALA[1].x + 8, EJES_DE_PALA[1].y - 7),
      ...HONDAS.flatMap((honda) => [segmento(honda.a.x, honda.a.y, honda.b.x, honda.b.y), segmento(honda.b.x, honda.b.y, honda.c.x, honda.c.y)]),
    ];
    mesa.puerta = segmento(bocaIzquierda, TECHO, bocaDerecha, TECHO);
    mesa.hondas = HONDAS.map((honda) => ({ ...segmento(honda.a.x, honda.a.y, honda.c.x, honda.c.y), brillo: 0, ultimoGolpeMs: -1e9 }));
    mesa.luces = mesa.carril ? mesa.carril.luces.map((luz) => ({ x: mesa.carril.x, y: luz.y, pasadaMs: -1e9 })) : [];
    for (const lista of [mesa.parachoques, mesa.dianas, mesa.pasillos, mesa.luces]) for (const elemento of lista) { elemento.brillo = 0; elemento.ultimoGolpeMs = -1e9; }
    if (mesa.molinete) Object.assign(mesa.molinete, { brillo: 0, ultimoGolpeMs: -1e9, giro: 0, velocidadDeGiro: 0 });
    // Las vías: de los puntos de control a una curva suave (Catmull-Rom) con su largo acumulado.
    mesa.vias = (mesa.vias || []).map((via) => {
      const control = via.control.map(([x, y]) => ({ x, y })), puntos = [];
      for (let tramo = 0; tramo < control.length - 1; tramo += 1) {
        const antes = control[Math.max(0, tramo - 1)], desde = control[tramo], hasta = control[tramo + 1], despues = control[Math.min(control.length - 1, tramo + 2)];
        for (let paso = tramo === 0 ? 0 : 1; paso <= 10; paso += 1) {
          const t = paso / 10, t2 = t * t, t3 = t2 * t;
          const curva = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
          puntos.push({ x: curva(antes.x, desde.x, hasta.x, despues.x), y: curva(antes.y, desde.y, hasta.y, despues.y) });
        }
      }
      const largos = [0];
      for (let indice = 1; indice < puntos.length; indice += 1) largos.push(largos[indice - 1] + Math.hypot(puntos[indice].x - puntos[indice - 1].x, puntos[indice].y - puntos[indice - 1].y));
      const arranque = Math.hypot(puntos[1].x - puntos[0].x, puntos[1].y - puntos[0].y);
      return { ...via, puntos, largos, largo: largos[largos.length - 1], direccion: { x: (puntos[1].x - puntos[0].x) / arranque, y: (puntos[1].y - puntos[0].y) / arranque }, brillo: 0, alterna: 0, camino: null };
    });
    mesa.palasAltas = (mesa.palasAltas || []).map((eje) => ({ ...eje, lado: eje.signo > 0 ? 0 : 1, largo: LARGO_DE_PALA_ALTA, angulo: ANGULO_DE_REPOSO, giro: 0, brillo: 0, ultimoPalazoMs: -1e9 }));
    mesa.encendidas = new Set();     // índices de las dianas encendidas
    mesa.completa = false;
  }

  // LAS OTRAS DOS CARAS DE CADA MESA (la primera es la de arriba): [la que despierta, la encendida].
  // Las dianas, el agujero, las vías y las palas no se mueven: lo que cambia es contra qué rebota la bola.
  const CARAS = [
    [
      { nombre: 'doble bombo', parachoques: [{ x: 180, y: 350, radio: 30, voz: 'bombo' }, { x: 320, y: 350, radio: 30, voz: 'bombo' }, { x: 250, y: 240, radio: 26, voz: 'caja' }, { x: 120, y: 230, radio: 20, voz: 'charles' }, { x: 370, y: 250, radio: 20, voz: 'charles' }], postes: [{ x: 250, y: 440, radio: 8 }] },
      { nombre: 'la batería entera', parachoques: [{ x: 250, y: 340, radio: 34, voz: 'bombo' }, { x: 160, y: 260, radio: 20, voz: 'caja' }, { x: 340, y: 260, radio: 20, voz: 'caja' }, { x: 250, y: 200, radio: 20, voz: 'caja' }, { x: 130, y: 400, radio: 18, voz: 'charles' }, { x: 370, y: 400, radio: 18, voz: 'charles' }], postes: [{ x: 200, y: 470, radio: 7 }, { x: 300, y: 470, radio: 7 }] },
    ],
    [
      { nombre: 'cuatro cuerdas', parachoques: [{ x: 150, y: 400, radio: 26, voz: 0 }, { x: 280, y: 300, radio: 28, voz: 2 }, { x: 350, y: 400, radio: 26, voz: 3 }, { x: 230, y: 200, radio: 20, voz: 1 }], postes: [{ x: 200, y: 480, radio: 8 }] },
      { nombre: 'el muro de altavoces', parachoques: [{ x: 240, y: 230, radio: 24, voz: 0 }, { x: 240, y: 330, radio: 26, voz: 2 }, { x: 240, y: 440, radio: 28, voz: 3 }, { x: 140, y: 440, radio: 20, voz: 1 }, { x: 350, y: 330, radio: 22, voz: 3 }], postes: [{ x: 150, y: 300, radio: 7 }] },
    ],
    [
      { nombre: 'acorde abierto', parachoques: [{ x: 180, y: 260, radio: 24, voz: 0 }, { x: 300, y: 260, radio: 24, voz: 1 }, { x: 240, y: 350, radio: 26, voz: 2 }, { x: 120, y: 400, radio: 20, voz: 0 }], postes: [{ x: 330, y: 420, radio: 7 }] },
      { nombre: 'el órgano', parachoques: [{ x: 240, y: 250, radio: 28, voz: 0 }, { x: 150, y: 360, radio: 26, voz: 1 }, { x: 330, y: 380, radio: 26, voz: 2 }], postes: [{ x: 180, y: 470, radio: 7 }, { x: 300, y: 470, radio: 7 }, { x: 110, y: 250, radio: 7 }] },
    ],
    [
      { nombre: 'la segunda voz', parachoques: [{ x: 240, y: 300, radio: 26, voz: 'melodia' }, { x: 140, y: 400, radio: 22, voz: 'melodia' }, { x: 330, y: 330, radio: 22, voz: 'melodia' }], postes: [{ x: 190, y: 470, radio: 7 }, { x: 290, y: 470, radio: 7 }] },
      { nombre: 'la noche estrellada', parachoques: [{ x: 160, y: 270, radio: 20, voz: 'melodia' }, { x: 240, y: 330, radio: 24, voz: 'melodia' }, { x: 320, y: 270, radio: 20, voz: 'melodia' }, { x: 200, y: 430, radio: 20, voz: 'melodia' }, { x: 290, y: 440, radio: 20, voz: 'melodia' }], postes: [] },
    ],
  ];
  MESAS.forEach((mesa, indice) => {
    mesa.caras = [{ nombre: '', parachoques: mesa.parachoques, postes: mesa.postes }, ...CARAS[indice]];
    for (const cara of mesa.caras) for (const parachoques of cara.parachoques) { parachoques.brillo = 0; parachoques.ultimoGolpeMs = -1e9; }
    mesa.cara = 0;
    mesa.presa = false;              // el agujero se ha quedado una bola
    mesa.drop.brillo = 0;
  });
  // Las estrellas de la noche de la melodía: siempre las mismas (sorteadas con semilla fija).
  let semillaDeEstrellas = 20261110;
  const sorteo = () => { semillaDeEstrellas = (semillaDeEstrellas * 1664525 + 1013904223) % 4294967296; return semillaDeEstrellas / 4294967296; };
  const ESTRELLAS = Array.from({ length: 46 }, () => ({ x: IZQUIERDA + 14 + sorteo() * (ANCHO - 60), y: TECHO + 20 + sorteo() * 540, radio: 1 + sorteo() * 2.2, fase: sorteo() * 6.28 }));

  window.PinballMesas = Object.freeze({
    ANCHO, ALTO, IZQUIERDA, DERECHA, TECHO, CHAFLAN,
    FIN_DE_PARED, MEDIA_BOCA, FONDO_DE_BOCA, RADIO_DE_BOLA, RADIO_DE_HOYO, RADIO_DE_DIANA,
    GRAVEDAD, VELOCIDAD_MAXIMA, SUBPASOS, REBOTE_DE_PARED, REBOTE_DE_PALA, REBOTE_DE_POSTE,
    EMPUJE_DE_PARACHOQUES, EMPUJE_DE_HONDA, GOLPE_MINIMO_PARA_SONAR, VELOCIDAD_DE_LLEGADA_POR_ABAJO, LARGO_DE_PALA, GROSOR_DE_PALA,
    ANGULO_DE_REPOSO, ANGULO_ARRIBA, GIRO_AL_SUBIR, GIRO_AL_BAJAR, EJES_DE_PALA, MS_DE_SAQUE,
    MS_DE_HOYO, MS_DE_DESLIZAMIENTO, MS_DE_HOYO_DORMIDO, MS_ENTRE_GOLPES_DEL_MISMO_ELEMENTO, MS_ENTRE_EMPUJONES, SEGUNDOS_QUIETA_ANTES_DE_SOLTARLA,
    PUNTOS, FRACCION_DE_PULSO_A_TIEMPO_BASE, GOLPES_AL_PULSO_PARA_UNA_DIANA, MS_PARA_RECORRER_EL_CARRIL, NOTAS_DE_LA_FRASE, SONIDOS_POR_SEMICORCHEA,
    VELOCIDAD_PARA_ENTRAR_EN_LA_VIA, RADIO_DE_ENTRADA_A_LA_VIA, VELOCIDAD_MINIMA_EN_LA_VIA, VELOCIDAD_MAXIMA_EN_LA_VIA, MS_SIN_VIA_TRAS_SALIR, LARGO_DE_PALA_ALTA,
    MS_DE_TRANSFORMACION, GIRO_DE_PALAZO, MS_ENTRE_PALAZOS, MS_DE_BOLA_ENCENDIDA, MS_DE_SALVABOLAS, EMPUJE_DEL_SALVABOLAS,
    Y_DEL_SALVABOLAS, MEDIO_ANCHO_DEL_SALVABOLAS, LARGO_DE_RAIL, VUELO_DE_RAIL, DIANAS_POR_MESA, BOLAS_PERDIDAS_PARA_BAJAR_DE_CANCION,
    DESTINO_DEL_HOYO, MESAS, ULTIMA_MESA, HONDAS, CARAS, ESTRELLAS,
    segmento,
  });
})();
