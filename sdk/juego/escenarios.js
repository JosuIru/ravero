/**
 * EL COMPOSITOR DE ESCENARIOS DE LOS JUEGOS (2026-09-30).
 *
 * Cada canción trae su mundo: el GÉNERO elige el tema (paleta, siluetas, el astro del cielo) y la
 * HUELLA de la canción siembra el azar, así que la misma canción da siempre el mismo paisaje y dos
 * canciones del mismo género no comparten horizonte. El fondo se mueve con el RELOJ de la música
 * (no con el del navegador) y reacciona a lo que suena: el bombo enciende los focos y engorda el
 * sol, el charles hace titilar las estrellas, el acorde tiñe el cielo y la intensidad (calma →
 * combate) sube el color.
 *
 *   const escenario = EscenariosRavero.crear({ genero, semilla, ancho, alto, horizonte, velocidad });   // horizonte: la y donde el juego pone su suelo
 *   escenario.dibujar(pincel, segundosDeMusica, { latido, bombo, charles, intensidad, matiz });
 *   escenario.tema;   // { acento, secundario, suelo, linea, peligro, moneda, … } para pintar el juego a juego
 *
 * Las siluetas se pintan UNA vez en lienzos aparte (dos capas con paralaje que se repiten sin
 * costura); por fotograma solo se copian. Sin sombras ni desenfoques: en un móvil cuestan demasiado.
 */
(function () {
  'use strict';

  const TEMAS = {
    synthwave: {
      cielo: ['#12062b', '#3d1259', '#c2417a', '#ff8a4c'], matizBase: 320,
      acento: '#ff4fa3', secundario: '#35e0ff', suelo: ['#1b0a33', '#0a0416'], linea: '#ff6ec7',
      peligro: '#ff3d6e', barra: '#35e0ff', moneda: '#ffe27a', jugador: '#f4f1ff',
      astro: 'sol', capas: [{ perfil: 'montes', color: '#2a0f4a', alto: 120, paralaje: 0.1 }, { perfil: 'montes', color: '#170830', alto: 70, paralaje: 0.24 }],
    },
    techno: {
      cielo: ['#05070a', '#0b1119', '#162230', '#22303f'], matizBase: 205,
      acento: '#ff4438', secundario: '#a9c2d8', suelo: ['#0d1218', '#050709'], linea: '#d6e4f0',
      peligro: '#ff4438', barra: '#ffc23d', moneda: '#e9f3ff', jugador: '#ffffff',
      astro: 'focos', capas: [{ perfil: 'nave', color: '#0e151d', alto: 190, paralaje: 0.12 }, { perfil: 'nave', color: '#080c11', alto: 120, paralaje: 0.3 }],
    },
    drumandbass: {
      cielo: ['#03100e', '#072523', '#0f4a42', '#1f6e5a'], matizBase: 165,
      acento: '#b6ff3c', secundario: '#35e0c8', suelo: ['#08201c', '#030b0a'], linea: '#b6ff3c',
      peligro: '#ff5a6e', barra: '#ffd23d', moneda: '#f4ffd0', jugador: '#f2fff8',
      astro: 'luna', capas: [{ perfil: 'ciudad', color: '#0a2c29', alto: 170, paralaje: 0.1 }, { perfil: 'ciudad', color: '#051715', alto: 105, paralaje: 0.26 }],
    },
    psytrance: {
      cielo: ['#0a0320', '#2b0a55', '#0c4a52', '#1f8a6a'], matizBase: 275,
      acento: '#c77dff', secundario: '#5dffb0', suelo: ['#160a30', '#07030f'], linea: '#5dffb0',
      peligro: '#ff5ac8', barra: '#ffe45c', moneda: '#eaffd8', jugador: '#ffffff',
      astro: 'mandala', capas: [{ perfil: 'montes', color: '#1d0b40', alto: 140, paralaje: 0.1 }, { perfil: 'montes', color: '#0e0524', alto: 80, paralaje: 0.26 }],
    },
  };
  // Los cuatro que llegaron después (2026-09-30) combinan las mismas siluetas y astros con su paleta.
  Object.assign(TEMAS, {
    disco: {
      cielo: ['#1a0824', '#4a1050', '#a8327a', '#ffb347'], matizBase: 300,
      acento: '#ffd23d', secundario: '#ff5fa2', suelo: ['#2a0b33', '#0d0312'], linea: '#ffd23d',
      peligro: '#ff4d6d', barra: '#5de0ff', moneda: '#fff2a8', jugador: '#ffffff',
      astro: 'mandala', capas: [{ perfil: 'ciudad', color: '#3a1046', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#1c0824', alto: 95, paralaje: 0.26 }],
    },
    house: {
      cielo: ['#08121f', '#123253', '#e0664a', '#ffc36b'], matizBase: 25,
      acento: '#ff8a4c', secundario: '#6fd6ff', suelo: ['#10233a', '#050b14'], linea: '#ffb36b',
      peligro: '#ff4d6d', barra: '#6fd6ff', moneda: '#fff0c2', jugador: '#ffffff',
      astro: 'sol', capas: [{ perfil: 'ciudad', color: '#142a44', alto: 160, paralaje: 0.1 }, { perfil: 'ciudad', color: '#0a1626', alto: 100, paralaje: 0.26 }],
    },
    trance: {
      cielo: ['#030b24', '#0b2a6b', '#1b6fb8', '#7fe0ff'], matizBase: 215,
      acento: '#7fe0ff', secundario: '#ff7fd6', suelo: ['#0a1e4a', '#030817'], linea: '#7fe0ff',
      peligro: '#ff5a8a', barra: '#ffe45c', moneda: '#e6fbff', jugador: '#ffffff',
      astro: 'luna', capas: [{ perfil: 'montes', color: '#0c2560', alto: 150, paralaje: 0.1 }, { perfil: 'montes', color: '#061236', alto: 85, paralaje: 0.26 }],
    },
    hardtechno: {
      cielo: ['#060304', '#1a0608', '#3a0b0e', '#5c1414'], matizBase: 0,
      acento: '#ff2a2a', secundario: '#ffb000', suelo: ['#1a0709', '#050102'], linea: '#ff4a3a',
      peligro: '#ffffff', barra: '#ffb000', moneda: '#ffe0d6', jugador: '#ffffff',
      astro: 'focos', capas: [{ perfil: 'nave', color: '#1c080a', alto: 200, paralaje: 0.12 }, { perfil: 'nave', color: '#0c0304', alto: 125, paralaje: 0.3 }],
    },
    acid: {
      cielo: ['#050805', '#0e1d0a', '#27400f', '#5a7d10'], matizBase: 85,
      acento: '#c8ff3c', secundario: '#ff5fd2', suelo: ['#142409', '#040803'], linea: '#c8ff3c',
      peligro: '#ff5fd2', barra: '#ffe45c', moneda: '#f3ffc8', jugador: '#ffffff',
      astro: 'mandala', capas: [{ perfil: 'nave', color: '#10200a', alto: 180, paralaje: 0.12 }, { perfil: 'montes', color: '#081004', alto: 90, paralaje: 0.26 }],
    },
    dubstep: {
      cielo: ['#07030f', '#1a0833', '#351063', '#1b4a5c'], matizBase: 270,
      acento: '#9d5cff', secundario: '#3dffc8', suelo: ['#1a0a30', '#06020d'], linea: '#9d5cff',
      peligro: '#ff3d8a', barra: '#3dffc8', moneda: '#efe2ff', jugador: '#ffffff',
      astro: 'luna', capas: [{ perfil: 'ciudad', color: '#1c0b38', alto: 175, paralaje: 0.1 }, { perfil: 'nave', color: '#0c0519', alto: 110, paralaje: 0.28 }],
    },
  });
  // Los dieciocho del repertorio ampliado (2026-10-01): cada juego tiene su cancionero y cada canción su paisaje.
  Object.assign(TEMAS, {
    reggae: {
      cielo: ['#0c2a1a', '#1f6b3a', '#e0b23a', '#f26b3a'], matizBase: 120,
      acento: '#ffd23d', secundario: '#3ddc84', suelo: ['#123a22', '#06140b'], linea: '#ffd23d',
      peligro: '#ff4d3d', barra: '#3ddc84', moneda: '#fff3b0', jugador: '#ffffff',
      astro: 'sol', capas: [{ perfil: 'montes', color: '#0f4a2a', alto: 150, paralaje: 0.1 }, { perfil: 'montes', color: '#082a17', alto: 90, paralaje: 0.26 }],
    },
    chillout: {
      cielo: ['#0b1020', '#1d2a4a', '#4a4a7a', '#b08aa8'], matizBase: 240,
      acento: '#b9a6ff', secundario: '#7fd6d0', suelo: ['#151c33', '#070a14'], linea: '#b9a6ff',
      peligro: '#ff7a9a', barra: '#7fd6d0', moneda: '#f0e8ff', jugador: '#ffffff',
      astro: 'luna', capas: [{ perfil: 'ciudad', color: '#1a2340', alto: 150, paralaje: 0.1 }, { perfil: 'montes', color: '#0c1122', alto: 90, paralaje: 0.26 }],
    },
    hiphop: {
      cielo: ['#14110d', '#3a2a1a', '#8a5a2a', '#e0a04a'], matizBase: 35,
      acento: '#ffb347', secundario: '#e8e0d0', suelo: ['#2a1f14', '#0d0906'], linea: '#ffb347',
      peligro: '#ff4d4d', barra: '#6fd6ff', moneda: '#fff0d0', jugador: '#ffffff',
      astro: 'luna', capas: [{ perfil: 'ciudad', color: '#2e2218', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#17110b', alto: 90, paralaje: 0.26 }],
    },
    latin: {
      cielo: ['#2a0a1a', '#8a1a3a', '#f0642a', '#ffd04a'], matizBase: 15,
      acento: '#ff5a3d', secundario: '#ffe04a', suelo: ['#4a1420', '#16060a'], linea: '#ffe04a',
      peligro: '#ffffff', barra: '#3de0c8', moneda: '#fff5b0', jugador: '#ffffff',
      astro: 'sol', capas: [{ perfil: 'montes', color: '#5a1626', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#2c0b13', alto: 90, paralaje: 0.26 }],
    },
    pop: {
      cielo: ['#1a1040', '#5a2a9a', '#ff6ab0', '#ffd0e0'], matizBase: 310,
      acento: '#ff6ab0', secundario: '#6ae0ff', suelo: ['#2a1860', '#0c0720'], linea: '#6ae0ff',
      peligro: '#ff3d6e', barra: '#ffe45c', moneda: '#ffffff', jugador: '#ffffff',
      astro: 'mandala', capas: [{ perfil: 'ciudad', color: '#34207a', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#190f3c', alto: 90, paralaje: 0.26 }],
    },
    afrobeats: {
      cielo: ['#2a1005', '#8a3a0a', '#e88a1a', '#ffd86a'], matizBase: 30,
      acento: '#ffa52a', secundario: '#3de0a0', suelo: ['#4a2208', '#160a02'], linea: '#ffd86a',
      peligro: '#ff3d3d', barra: '#3de0a0', moneda: '#fff0c0', jugador: '#ffffff',
      astro: 'sol', capas: [{ perfil: 'montes', color: '#5a2a0c', alto: 150, paralaje: 0.1 }, { perfil: 'montes', color: '#2c1405', alto: 90, paralaje: 0.26 }],
    },
    funk: {
      cielo: ['#200a30', '#6a1a6a', '#e04a2a', '#ffb02a'], matizBase: 290,
      acento: '#ffb02a', secundario: '#ff4ad0', suelo: ['#341048', '#10051a'], linea: '#ffb02a',
      peligro: '#ff3d6e', barra: '#4ae0ff', moneda: '#fff0b0', jugador: '#ffffff',
      astro: 'mandala', capas: [{ perfil: 'ciudad', color: '#42145a', alto: 150, paralaje: 0.1 }, { perfil: 'nave', color: '#200a2c', alto: 90, paralaje: 0.26 }],
    },
    rock: {
      cielo: ['#0a0a0c', '#2a1a1a', '#6a2a1a', '#c8501a'], matizBase: 15,
      acento: '#ff6a2a', secundario: '#e0e0e0', suelo: ['#1c1414', '#080606'], linea: '#ff6a2a',
      peligro: '#ffffff', barra: '#ffd23d', moneda: '#ffe8d0', jugador: '#ffffff',
      astro: 'focos', capas: [{ perfil: 'nave', color: '#201616', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#100b0b', alto: 90, paralaje: 0.26 }],
    },
    minimal: {
      cielo: ['#0a0c0e', '#161a1e', '#262c32', '#3c444c'], matizBase: 200,
      acento: '#e8f0f4', secundario: '#6ac8e0', suelo: ['#14181c', '#06080a'], linea: '#e8f0f4',
      peligro: '#ff5a4a', barra: '#6ac8e0', moneda: '#ffffff', jugador: '#ffffff',
      astro: 'luna', capas: [{ perfil: 'nave', color: '#12161a', alto: 150, paralaje: 0.1 }, { perfil: 'nave', color: '#0a0c0f', alto: 90, paralaje: 0.26 }],
    },
    techhouse: {
      cielo: ['#06101a', '#0c2a3a', '#1a5a5a', '#e0a04a'], matizBase: 185,
      acento: '#3de0d0', secundario: '#ffb04a', suelo: ['#0c2230', '#040a10'], linea: '#3de0d0',
      peligro: '#ff4d6d', barra: '#ffb04a', moneda: '#e0fff8', jugador: '#ffffff',
      astro: 'focos', capas: [{ perfil: 'ciudad', color: '#0e2a3a', alto: 150, paralaje: 0.1 }, { perfil: 'nave', color: '#07151e', alto: 90, paralaje: 0.26 }],
    },
    fusion: {
      cielo: ['#0a0520', '#2a0a6a', '#0a6ae0', '#3affd0'], matizBase: 250,
      acento: '#3affd0', secundario: '#ff3ad0', suelo: ['#150a3a', '#060312'], linea: '#3affd0',
      peligro: '#ff3a6a', barra: '#ffe43a', moneda: '#e0fff8', jugador: '#ffffff',
      astro: 'mandala', capas: [{ perfil: 'nave', color: '#1a0c4a', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#0d0626', alto: 90, paralaje: 0.26 }],
    },
    edm: {
      cielo: ['#05061a', '#10206a', '#6a2ae0', '#ff5ae0'], matizBase: 265,
      acento: '#ff5ae0', secundario: '#5ae0ff', suelo: ['#0e1244', '#040516'], linea: '#5ae0ff',
      peligro: '#ff3d6e', barra: '#ffe45c', moneda: '#ffffff', jugador: '#ffffff',
      astro: 'focos', capas: [{ perfil: 'ciudad', color: '#121a5a', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#090d2e', alto: 90, paralaje: 0.26 }],
    },
    breakbeat: {
      cielo: ['#0c0a04', '#3a2a06', '#a86a0a', '#ffd02a'], matizBase: 45,
      acento: '#ffd02a', secundario: '#ff4a2a', suelo: ['#2a2006', '#0c0902'], linea: '#ffd02a',
      peligro: '#ff4a2a', barra: '#4ae0ff', moneda: '#fff6c0', jugador: '#ffffff',
      astro: 'focos', capas: [{ perfil: 'ciudad', color: '#30240a', alto: 150, paralaje: 0.1 }, { perfil: 'nave', color: '#181205', alto: 90, paralaje: 0.26 }],
    },
    celtic: {
      cielo: ['#06140f', '#0f3a2a', '#3a8a5a', '#c8e0a0'], matizBase: 140,
      acento: '#8ae06a', secundario: '#e0d06a', suelo: ['#0e2c1e', '#040e09'], linea: '#c8e0a0',
      peligro: '#ff6a4a', barra: '#e0d06a', moneda: '#f4ffe0', jugador: '#ffffff',
      astro: 'luna', capas: [{ perfil: 'montes', color: '#123a26', alto: 150, paralaje: 0.1 }, { perfil: 'montes', color: '#091d13', alto: 90, paralaje: 0.26 }],
    },
    goa: {
      cielo: ['#10041a', '#4a0a5a', '#e03a6a', '#ffb03a'], matizBase: 330,
      acento: '#ff5a8a', secundario: '#5affd0', suelo: ['#2a0a36', '#0c0310'], linea: '#5affd0',
      peligro: '#ffffff', barra: '#ffe45c', moneda: '#fff0e0', jugador: '#ffffff',
      astro: 'mandala', capas: [{ perfil: 'montes', color: '#360c46', alto: 150, paralaje: 0.1 }, { perfil: 'montes', color: '#1a0622', alto: 90, paralaje: 0.26 }],
    },
    balkanbeats: {
      cielo: ['#1a0606', '#5a1010', '#c83a1a', '#f0c03a'], matizBase: 5,
      acento: '#f0c03a', secundario: '#ff5a3a', suelo: ['#3a0e0e', '#120404'], linea: '#f0c03a',
      peligro: '#ffffff', barra: '#5ae0c8', moneda: '#fff2c0', jugador: '#ffffff',
      astro: 'sol', capas: [{ perfil: 'montes', color: '#46120f', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#220908', alto: 90, paralaje: 0.26 }],
    },
    jungle: {
      cielo: ['#020c06', '#06281a', '#0f5a2a', '#8ac83a'], matizBase: 130,
      acento: '#8aff3a', secundario: '#ffb03a', suelo: ['#082014', '#020a06'], linea: '#8aff3a',
      peligro: '#ff4a6a', barra: '#ffb03a', moneda: '#f0ffd0', jugador: '#ffffff',
      astro: 'luna', capas: [{ perfil: 'montes', color: '#0a2c1a', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#05160d', alto: 90, paralaje: 0.26 }],
    },
    ska: {
      cielo: ['#0a0a0a', '#1c1c1c', '#3a3a3a', '#6a6a6a'], matizBase: 0,
      acento: '#ffffff', secundario: '#ffd23d', suelo: ['#1a1a1a', '#060606'], linea: '#ffffff',
      peligro: '#ff3d3d', barra: '#ffd23d', moneda: '#ffffff', jugador: '#ffffff',
      astro: 'sol', capas: [{ perfil: 'ciudad', color: '#202020', alto: 150, paralaje: 0.1 }, { perfil: 'ciudad', color: '#0e0e0e', alto: 90, paralaje: 0.26 }],
    },
  });
  // EL COLOR DEL JUGADOR (2026-10-22): el muñeco de cada juego (tema.jugador) se viste del color de quien
  // juega (jugadores.js). Es un getter: cambia en cuanto se elige otro perfil, sin rehacer el escenario.
  for (const tema of Object.values(TEMAS)) {
    const delGenero = tema.jugador;
    Object.defineProperty(tema, 'jugador', { enumerable: true, get: () => { const perfil = window.JugadoresRavero && window.JugadoresRavero.activo(); return perfil ? perfil.color : delGenero; } });
  }
  const TEMA_POR_DEFECTO = 'synthwave';
  const temaDe = (genero) => TEMAS[genero] || TEMAS[TEMA_POR_DEFECTO];
  // VIDA EN EL FONDO (2026-10-22): un ambiente por familia de género, barato (formas que se mueven con el
  // reloj de la música, sin desenfoques): niebla que avanza, humo que sube, lluvia que cae y estrellas fugaces.
  const AMBIENTE_POR_GENERO = {
    celtic: 'niebla', chillout: 'niebla', reggae: 'niebla', fusion: 'niebla', ambient: 'niebla',
    techno: 'humo', hardtechno: 'humo', minimal: 'humo', acid: 'humo', techhouse: 'humo', house: 'humo', industrial: 'humo',
    drumandbass: 'lluvia', jungle: 'lluvia', dubstep: 'lluvia', breakbeat: 'lluvia',
    goa: 'fugaces', psytrance: 'fugaces', trance: 'fugaces', edm: 'fugaces', synthwave: 'fugaces',
  };

  // Azar con semilla (la huella de la canción): mismo paisaje para la misma canción.
  function azarSembrado(semillaTexto) {
    let estado = 2166136261;
    for (const letra of String(semillaTexto)) { estado ^= letra.charCodeAt(0); estado = Math.imul(estado, 16777619); }
    return () => {
      estado = (estado + 0x6D2B79F5) | 0;
      let mezcla = Math.imul(estado ^ (estado >>> 15), estado | 1);
      mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
      return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Una capa de siluetas pintada una vez. Se repite sin costura: lo que sale por la derecha entra
  // por la izquierda (los montes son sumas de senos de periodo entero; ciudad y nave acaban justas).
  // `luces`: { cantidad 0-1, color } — las ventanas que el jugador ha ido encendiendo jugando en esta canción.
  // Van con su propio sorteo (por la posición), así el paisaje de siempre no se mueve: solo se encienden más.
  const sorteoDeVentana = (x, y) => { const valor = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return valor - Math.floor(valor); };
  function pintarCapa({ perfil, color, alto }, anchoDeTesela, tema, azar, luces = null) {
    const lienzoDeCapa = document.createElement('canvas');
    lienzoDeCapa.width = anchoDeTesela; lienzoDeCapa.height = alto;
    const pincel = lienzoDeCapa.getContext('2d');
    pincel.fillStyle = color;
    if (perfil === 'montes') {
      const ondas = [1, 2, 3, 5, 8].map((frecuencia) => ({ frecuencia, amplitud: (0.3 + azar() * 0.7) / frecuencia, fase: azar() * Math.PI * 2 }));
      const amplitudTotal = ondas.reduce((suma, onda) => suma + onda.amplitud, 0);
      pincel.beginPath(); pincel.moveTo(0, alto);
      for (let x = 0; x <= anchoDeTesela; x += 4) {
        const relieve = ondas.reduce((suma, onda) => suma + onda.amplitud * Math.sin((x / anchoDeTesela) * Math.PI * 2 * onda.frecuencia + onda.fase), 0) / amplitudTotal;
        // Picos angulosos: el valor absoluto del relieve da crestas en vez de lomas.
        pincel.lineTo(x, alto * (0.78 - 0.7 * Math.abs(relieve)));
      }
      pincel.lineTo(anchoDeTesela, alto); pincel.fill();
    } else if (perfil === 'ciudad') {
      let x = 0;
      while (x < anchoDeTesela) {
        const anchoDeEdificio = Math.min(anchoDeTesela - x, 26 + Math.floor(azar() * 44));
        const altoDeEdificio = alto * (0.3 + azar() * 0.68);
        pincel.fillStyle = color;
        pincel.fillRect(x, alto - altoDeEdificio, anchoDeEdificio - 2, altoDeEdificio);
        if (azar() < 0.35) pincel.fillRect(x + anchoDeEdificio / 2 - 1, alto - altoDeEdificio - 14, 2, 14);   // antena
        pincel.fillStyle = tema.secundario;
        for (let ventanaY = alto - altoDeEdificio + 8; ventanaY < alto - 8; ventanaY += 11) {
          for (let ventanaX = x + 5; ventanaX < x + anchoDeEdificio - 8; ventanaX += 9) {
            if (azar() < 0.22) { pincel.globalAlpha = 0.18 + azar() * 0.4; pincel.fillRect(ventanaX, ventanaY, 4, 5); }
            else if (luces && luces.cantidad > 0 && sorteoDeVentana(ventanaX, ventanaY) < luces.cantidad * 0.3) {
              pincel.fillStyle = luces.color; pincel.globalAlpha = 0.55; pincel.fillRect(ventanaX, ventanaY, 4, 5); pincel.fillStyle = tema.secundario;
            }
          }
        }
        pincel.globalAlpha = 1;
        x += anchoDeEdificio;
      }
    } else {   // nave: pilares, vigas y tirantes de una nave industrial
      const tramos = Math.round(anchoDeTesela / 170);
      const anchoDeTramo = anchoDeTesela / tramos;
      pincel.fillRect(0, alto * 0.16, anchoDeTesela, 9);
      pincel.fillRect(0, alto * 0.16 + 26, anchoDeTesela, 4);
      pincel.strokeStyle = color; pincel.lineWidth = 3;
      for (let tramo = 0; tramo < tramos; tramo += 1) {
        const x = tramo * anchoDeTramo;
        pincel.fillRect(x + 8, alto * 0.16, 14 + Math.floor(azar() * 8), alto);
        pincel.beginPath();
        for (let paso = 0; paso < 4; paso += 1) {
          const desde = x + (anchoDeTramo / 4) * paso, hasta = desde + anchoDeTramo / 4;
          pincel.moveTo(desde, alto * 0.16 + (paso % 2 ? 28 : 6)); pincel.lineTo(hasta, alto * 0.16 + (paso % 2 ? 6 : 28));
        }
        pincel.stroke();
        if (azar() < 0.6) pincel.fillRect(x + anchoDeTramo * (0.3 + azar() * 0.4), alto * 0.16 + 30, 3, 18 + azar() * 30);   // lámpara colgada
      }
    }
    return lienzoDeCapa;
  }

  function crear({ genero, semilla, ancho, alto, horizonte, velocidad }) {
    const tema = temaDe(genero);
    const azar = azarSembrado(`${genero}:${semilla}`);
    const anchoDeTesela = ancho * 2;
    // EL RECUERDO DEL JUGADOR (jugadores.js): sus estrellas en este cielo y las ventanas que ha encendido.
    const jugadores = window.JugadoresRavero || null;
    const perfilDelRecuerdo = jugadores ? jugadores.activo() : null;
    const colorDelRecuerdo = perfilDelRecuerdo ? perfilDelRecuerdo.color : '#ffe9a8';
    const recuerdoAlCrear = jugadores ? jugadores.recuerdoDe(genero) : { estrellas: 0 };
    const luces = { cantidad: Math.min(1, recuerdoAlCrear.estrellas / 40), color: colorDelRecuerdo };
    const capas = tema.capas.map((capa) => ({ ...capa, lienzo: pintarCapa(capa, anchoDeTesela, tema, azar, luces) }));
    // Su constelación: siempre en el mismo sitio para el mismo jugador y el mismo género.
    const azarDelRecuerdo = azarSembrado(`${perfilDelRecuerdo ? perfilDelRecuerdo.id : 'tu'}:${genero}:recuerdo`);
    const estrellasTuyas = Array.from({ length: 90 }, () => ({ x: 20 + azarDelRecuerdo() * (ancho - 40), y: 70 + azarDelRecuerdo() * Math.max(40, horizonte * 0.55 - 70), fase: azarDelRecuerdo() * Math.PI * 2 }));   // por debajo de la barra y del objetivo
    let estrellasEncendidas = recuerdoAlCrear.estrellas, recuerdoLeidoMs = 0;
    const nacimientos = new Map();           // índice → ms en que nació: las nuevas crecen con un anillo
    function dibujarRecuerdo(pincel, tiempo) {
      if (!jugadores) return;
      const ahoraMs = performance.now();
      if (ahoraMs - recuerdoLeidoMs > 400) {
        recuerdoLeidoMs = ahoraMs;
        const ahora = jugadores.recuerdoDe(genero).estrellas;
        for (let indice = estrellasEncendidas; indice < ahora; indice += 1) nacimientos.set(indice, ahoraMs);
        estrellasEncendidas = ahora;
      }
      pincel.fillStyle = colorDelRecuerdo; pincel.strokeStyle = colorDelRecuerdo;
      for (let indice = 0; indice < estrellasEncendidas; indice += 1) {
        const estrella = estrellasTuyas[indice];
        const nacio = nacimientos.get(indice), edad = nacio ? (ahoraMs - nacio) / 1500 : 1;
        const crece = Math.min(1, edad), brillo = 0.55 + 0.35 * Math.sin(tiempo * 2.1 + estrella.fase) ** 2;
        const radio = (2.4 + (edad < 1 ? 2.5 * (1 - edad) : 0)) * crece;
        // Una estrella de cuatro puntas: se distingue de las del cielo de siempre.
        pincel.globalAlpha = brillo;
        pincel.beginPath();
        pincel.moveTo(estrella.x, estrella.y - radio * 2.2); pincel.lineTo(estrella.x + radio * 0.55, estrella.y - radio * 0.55);
        pincel.lineTo(estrella.x + radio * 2.2, estrella.y); pincel.lineTo(estrella.x + radio * 0.55, estrella.y + radio * 0.55);
        pincel.lineTo(estrella.x, estrella.y + radio * 2.2); pincel.lineTo(estrella.x - radio * 0.55, estrella.y + radio * 0.55);
        pincel.lineTo(estrella.x - radio * 2.2, estrella.y); pincel.lineTo(estrella.x - radio * 0.55, estrella.y - radio * 0.55);
        pincel.closePath(); pincel.fill();
        if (edad < 1) { pincel.globalAlpha = 1 - edad; pincel.lineWidth = 2; pincel.beginPath(); pincel.arc(estrella.x, estrella.y, 4 + 26 * edad, 0, Math.PI * 2); pincel.stroke(); }
        else if (nacio) nacimientos.delete(indice);
      }
      pincel.globalAlpha = 1;
    }
    const estrellas = Array.from({ length: 70 }, () => ({ x: azar() * ancho, y: azar() * horizonte * 0.8, radio: 0.5 + azar() * 1.3, fase: azar() * Math.PI * 2 }));
    const astroX = ancho * (0.62 + azar() * 0.16), astroY = horizonte * (tema.astro === 'sol' ? 0.62 : 0.3);
    let degradadoDelCielo = null;
    const ambiente = AMBIENTE_POR_GENERO[genero] || null;
    const gotas = ambiente === 'lluvia' ? Array.from({ length: 70 }, () => ({ x: azar() * ancho, y: azar() * alto, largo: 8 + azar() * 10, velocidad: 380 + azar() * 220 })) : [];
    const humos = ambiente === 'humo' ? Array.from({ length: 7 }, () => ({ x: azar() * ancho, fase: azar() * 40, radio: 40 + azar() * 50, deriva: (azar() - 0.5) * 30 })) : [];
    const nieblas = ambiente === 'niebla' ? Array.from({ length: 5 }, () => ({ fase: azar() * 100, y: horizonte - 10 - azar() * 50, ancho: 220 + azar() * 260, alto: 14 + azar() * 16, velocidad: 6 + azar() * 10 })) : [];

    function dibujarAmbiente(pincel, tiempo, { latido = 0, intensidad = 0.5 }) {
      if (ambiente === 'lluvia') {
        // Inclinada con el viento (el paralaje) y más densa en combate.
        pincel.strokeStyle = tema.secundario; pincel.lineWidth = 1; pincel.globalAlpha = 0.18 + 0.2 * intensidad;
        pincel.beginPath();
        const visibles = Math.round(gotas.length * (0.5 + 0.5 * intensidad));
        for (let indice = 0; indice < visibles; indice += 1) {
          const gota = gotas[indice];
          const y = (gota.y + tiempo * gota.velocidad) % (alto + 20) - 10, x = (gota.x - tiempo * 40 + 10000) % ancho;
          pincel.moveTo(x, y); pincel.lineTo(x - 3, y + gota.largo);
        }
        pincel.stroke(); pincel.globalAlpha = 1;
      } else if (ambiente === 'humo') {
        // Volutas que suben desde el suelo y se abren; el bombo las empuja.
        for (const humo of humos) {
          const ciclo = ((tiempo * 0.07 + humo.fase) % 1 + 1) % 1;
          const y = horizonte + 10 - ciclo * (horizonte * 0.8), radio = humo.radio * (0.4 + ciclo) * (1 + 0.08 * latido);
          pincel.globalAlpha = 0.13 * (1 - ciclo) * (0.6 + intensidad); pincel.fillStyle = tema.secundario;
          pincel.beginPath(); pincel.ellipse((humo.x + Math.sin(tiempo * 0.3 + humo.fase) * humo.deriva + 10000) % ancho, y, radio * 1.4, radio, 0, 0, Math.PI * 2); pincel.fill();
        }
        pincel.globalAlpha = 1;
      } else if (ambiente === 'niebla') {
        // Jirones bajos que cruzan despacio por delante de las siluetas.
        pincel.fillStyle = '#ffffff';
        for (const jiron of nieblas) {
          const x = ((jiron.fase * 10 + tiempo * jiron.velocidad) % (ancho + jiron.ancho)) - jiron.ancho / 2;
          pincel.globalAlpha = 0.1 + 0.05 * Math.sin(tiempo * 0.4 + jiron.fase);
          pincel.beginPath(); pincel.ellipse(x, jiron.y, jiron.ancho / 2, jiron.alto, 0, 0, Math.PI * 2); pincel.fill();
        }
        pincel.globalAlpha = 1;
      } else if (ambiente === 'fugaces') {
        // Una estrella fugaz cada pocos segundos (con el reloj de la música: la misma canción, las mismas).
        const PERIODO = 5.5, DURA = 0.7;
        const numero = Math.floor(tiempo / PERIODO), enElPeriodo = tiempo - numero * PERIODO;
        if (enElPeriodo < DURA) {
          const semilla = (Math.sin(numero * 12.9898) * 43758.5453) % 1, semilla2 = (Math.sin(numero * 78.233) * 12345.678) % 1;
          const x0 = ancho * (0.1 + Math.abs(semilla) * 0.8), y0 = horizonte * (0.05 + Math.abs(semilla2) * 0.3), avance = enElPeriodo / DURA;
          const x = x0 + avance * 260, y = y0 + avance * 90;
          pincel.globalAlpha = 0.9 * (1 - avance); pincel.strokeStyle = '#ffffff'; pincel.lineWidth = 1.5; pincel.lineCap = 'round';
          pincel.beginPath(); pincel.moveTo(x - 60 * (1 - avance * 0.5), y - 21 * (1 - avance * 0.5)); pincel.lineTo(x, y); pincel.stroke();
          pincel.globalAlpha = 1;
        }
      }
    }

    function dibujarAstro(pincel, tiempo, { latido = 0, bombo = 0, intensidad = 0.5 }) {
      if (tema.astro === 'sol') {
        // El sol de carretera: franjas que bajan y un radio que late con el bombo.
        const radio = 84 + 5 * bombo;
        const degradado = pincel.createLinearGradient(0, astroY - radio, 0, astroY + radio);
        degradado.addColorStop(0, '#ffe27a'); degradado.addColorStop(0.55, '#ff6a8a'); degradado.addColorStop(1, '#b0309a');
        pincel.save();
        pincel.beginPath(); pincel.arc(astroX, astroY, radio, 0, Math.PI * 2); pincel.clip();
        pincel.fillStyle = degradado; pincel.fillRect(astroX - radio, astroY - radio, radio * 2, radio * 2);
        pincel.fillStyle = tema.cielo[1];
        for (let franja = 0; franja < 7; franja += 1) {
          const avance = ((tiempo * 0.18 + franja / 7) % 1);
          const y = astroY - radio * 0.1 + avance * radio * 1.15;
          pincel.fillRect(astroX - radio, y, radio * 2, 2 + avance * 9);
        }
        pincel.restore();
      } else if (tema.astro === 'luna') {
        pincel.globalAlpha = 0.1 + 0.08 * latido; pincel.fillStyle = tema.secundario;
        pincel.beginPath(); pincel.arc(astroX, astroY, 58 + 6 * bombo, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 0.9; pincel.fillStyle = '#e8fff6';
        pincel.beginPath(); pincel.arc(astroX, astroY, 30, 0, Math.PI * 2); pincel.fill();
        pincel.fillStyle = tema.cielo[1]; pincel.globalAlpha = 0.9;
        pincel.beginPath(); pincel.arc(astroX + 11, astroY - 6, 27, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1;
      } else if (tema.astro === 'mandala') {
        // Polígonos que giran con el reloj de la canción y respiran con el pulso.
        pincel.lineWidth = 1.5;
        [[6, 1, tema.acento], [8, -0.7, tema.secundario], [12, 0.45, tema.acento], [3, -1.3, tema.secundario]].forEach(([lados, giro, tono], indice) => {
          const radio = (34 + indice * 22) * (1 + 0.05 * latido) + 6 * bombo;
          pincel.globalAlpha = 0.18 + 0.3 * intensidad * (indice % 2 ? bombo : latido) + 0.08;
          pincel.strokeStyle = tono;
          pincel.beginPath();
          for (let vertice = 0; vertice <= lados; vertice += 1) {
            const angulo = tiempo * 0.25 * giro + (vertice / lados) * Math.PI * 2;
            pincel.lineTo(astroX + Math.cos(angulo) * radio, astroY + Math.sin(angulo) * radio);
          }
          pincel.stroke();
        });
        pincel.globalAlpha = 1;
      } else {   // focos: haces que caen del techo y se encienden con el bombo
        const separacion = 164, desplazamiento = (tiempo * velocidad * 0.3) % separacion;
        for (let foco = -1; foco * separacion < ancho + separacion; foco += 1) {
          const x = foco * separacion - desplazamiento + 80;
          const numeroDeFoco = Math.floor((tiempo * velocidad * 0.3) / separacion) + foco;
          pincel.globalAlpha = 0.04 + (numeroDeFoco % 2 ? bombo : latido) * (0.1 + 0.22 * intensidad);
          pincel.fillStyle = numeroDeFoco % 3 === 0 ? tema.acento : tema.secundario;
          pincel.beginPath(); pincel.moveTo(x - 5, 34); pincel.lineTo(x + 5, 34); pincel.lineTo(x + 60, horizonte); pincel.lineTo(x - 60, horizonte); pincel.fill();
        }
        pincel.globalAlpha = 1;
      }
    }

    return {
      tema,
      // `tiempo`: segundos de música, que no vuelven a cero al dar la vuelta al bucle.
      dibujar(pincel, tiempo, senales = {}) {
        const { charles = 0, intensidad = 0.5, matiz = 0 } = senales;
        if (!degradadoDelCielo) {
          degradadoDelCielo = pincel.createLinearGradient(0, 0, 0, horizonte);
          tema.cielo.forEach((tono, indice) => degradadoDelCielo.addColorStop(indice / (tema.cielo.length - 1), tono));
        }
        pincel.fillStyle = degradadoDelCielo; pincel.fillRect(0, 0, ancho, alto);
        // El acorde tiñe el cielo; la intensidad decide cuánto.
        pincel.globalAlpha = 0.05 + 0.13 * intensidad;
        pincel.fillStyle = `hsl(${(tema.matizBase + matiz * 30) % 360}, 80%, 55%)`;
        pincel.fillRect(0, 0, ancho, horizonte);
        pincel.fillStyle = '#ffffff';
        for (const estrella of estrellas) {
          const x = (estrella.x - tiempo * velocidad * 0.02) % ancho;
          pincel.globalAlpha = 0.25 + 0.3 * Math.sin(tiempo * 1.7 + estrella.fase) ** 2 + 0.45 * charles * (estrella.fase > 3.1 ? 1 : 0.3);
          pincel.beginPath(); pincel.arc(x < 0 ? x + ancho : x, estrella.y, estrella.radio, 0, Math.PI * 2); pincel.fill();
        }
        pincel.globalAlpha = 1;
        dibujarRecuerdo(pincel, tiempo);
        dibujarAstro(pincel, tiempo, senales);
        if (ambiente === 'fugaces' || ambiente === 'humo') dibujarAmbiente(pincel, tiempo, senales);   // detrás de las siluetas
        for (const capa of capas) {
          const desplazamiento = (tiempo * velocidad * capa.paralaje) % anchoDeTesela;
          const y = horizonte + 4 - capa.alto;
          pincel.drawImage(capa.lienzo, -desplazamiento, y);
          pincel.drawImage(capa.lienzo, anchoDeTesela - desplazamiento, y);
        }
        if (ambiente === 'lluvia' || ambiente === 'niebla') dibujarAmbiente(pincel, tiempo, senales);   // por delante
      },
      ambiente,
    };
  }

  window.EscenariosRavero = Object.freeze({ crear, temaDe, azarSembrado });
})();
