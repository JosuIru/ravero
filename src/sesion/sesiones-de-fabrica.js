/**
 * SESIONES DE FÁBRICA — sesiones con nombre listas para pinchar (plan de sesiones, S4, 2026-10-13).
 * ============================================================================
 * Cada una es un guion (tramos de minutos, géneros, energía, emociones, timón) y una semilla fija: la
 * misma sesión suena igual en cualquier aparato hasta que el oyente la desvía, y entonces es suya (el
 * cuaderno la guarda como versión nueva).
 *
 * Los nombres y el carácter son un primer borrador para que el usuario los cambie a su gusto (decisión
 * suya, plan §7.3). Los géneros salen del catálogo (AUTO_COMPOSER_ALL_GENRES): si alguno desaparece, el
 * tramo sigue con los que queden.
 *
 * Namespace único: window.SesionesDeFabrica = { lista, buscar }.
 */
(function () {
  'use strict';

  const SESIONES = [
    {
      id: 'domingo-lento', nombre: 'Domingo lento', semilla: 7031,
      descripcion: 'Café, sofá y nada que hacer. Lofi y bossa, un rato de soul y se apaga sola.',
      guion: [
        { nombre: 'café', minutos: 20, generos: ['lofi', 'bossanova', 'jazz'], energia: 0.3, emociones: ['serenidad', 'nostalgia', 'amor'], timon: { organico: 0.7 } },
        { nombre: 'sobremesa', minutos: 20, generos: ['soul', 'rnb', 'bossanova', 'acustico'], energia: 0.4, emociones: ['amor', 'serenidad', 'esperanza'] },
        { nombre: 'siesta', minutos: 15, generos: ['ambient', 'newage', 'chillout'], energia: 0.2, emociones: ['serenidad'], fin: true },
      ],
    },
    {
      id: 'nave-industrial', nombre: 'Nave industrial', semilla: 1903,
      descripcion: 'Hormigón y luces rojas. Minimal tenso, techno duro con industrial encima, y salida a oscuras.',
      guion: [
        { nombre: 'entrada', minutos: 15, generos: ['minimal', 'techno', 'dark'], energia: 0.5, timon: { oscuridad: 0.8, densidad: 0.35, organico: 0.1 } },
        { nombre: 'la nave', minutos: 40, generos: ['techno', 'hardtechno', 'industrial'], energia: 0.85, emociones: ['furia', 'agresividad'], timon: { oscuridad: 0.85, densidad: 0.6 }, mezcla: { con: 'industrial', alma: 0.25 } },
        { nombre: 'salida', minutos: 10, generos: ['ambient', 'dark'], energia: 0.25, timon: { densidad: 0.3 }, fin: true },
      ],
    },
    {
      id: 'atardecer-en-la-playa', nombre: 'Atardecer en la playa', semilla: 2107,
      descripcion: 'Arena caliente que se enfría. Chill y deep, el sol cae con house, y synthwave de noche.',
      guion: [
        { nombre: 'sol', minutos: 20, generos: ['chillout', 'deephouse', 'bossanova'], energia: 0.4, emociones: ['serenidad', 'esperanza'], timon: { oscuridad: 0.3 } },
        { nombre: 'ocaso', minutos: 25, generos: ['deephouse', 'house', 'reggae'], energia: 0.6, emociones: ['alegria', 'nostalgia', 'esperanza'] },
        { nombre: 'noche', minutos: 15, generos: ['synthwave', 'chillout'], energia: 0.35, emociones: ['nostalgia', 'asombro'], fin: true },
      ],
    },
    {
      id: 'cena-con-amigos', nombre: 'Cena con amigos', semilla: 1312,
      descripcion: 'Música de mesa larga: jazz y bossa para hablar, funk y salsa cuando se anima, acústico al final.',
      guion: [
        { nombre: 'aperitivo', minutos: 25, generos: ['jazz', 'bossanova', 'soul', 'gypsyswing'], energia: 0.35, timon: { organico: 0.9, densidad: 0.4 } },
        { nombre: 'sobremesa', minutos: 30, generos: ['funk', 'soul', 'latin', 'salsa'], energia: 0.55, emociones: ['alegria', 'amor'], timon: { organico: 0.9 } },
        { nombre: 'última copa', minutos: 15, generos: ['acustico', 'bossanova', 'blues'], energia: 0.3, emociones: ['nostalgia', 'amor'], fin: true },
      ],
    },
    {
      id: 'viaje-por-el-mundo', nombre: 'Viaje por el mundo', semilla: 4040,
      descripcion: 'Una vuelta sin mapa: celta, flamenco, árabe, balcánica, India y Asia, saltando lejos.',
      guion: [
        { nombre: 'oeste', minutos: 20, generos: ['celtic', 'flamenco', 'medieval'], energia: 0.5, timon: { sorpresa: 0.8, organico: 0.85 } },
        { nombre: 'mediterráneo', minutos: 20, generos: ['arabic', 'balkan', 'gypsyswing'], energia: 0.6, timon: { sorpresa: 0.8 } },
        { nombre: 'oriente', minutos: 20, generos: ['indian', 'asiandub', 'world'], energia: 0.5, timon: { sorpresa: 0.8 } },
      ],
    },
    {
      id: 'noche-de-club', nombre: 'Noche de club', semilla: 2300,
      descripcion: 'Dos horas con forma: calentar con deep, el pico con techno y trance, y aterrizar con house.',
      guion: [
        { nombre: 'calentar', minutos: 30, generos: ['deephouse', 'house', 'techhouse'], energia: 0.5, timon: { organico: 0.15 } },
        { nombre: 'pico', minutos: 60, generos: ['techno', 'trance', 'edm', 'drumandbass', 'psytrance'], energia: 0.85, timon: { densidad: 0.65 } },
        { nombre: 'aterrizar', minutos: 30, generos: ['house', 'synthwave', 'deephouse'], energia: 0.45, emociones: ['nostalgia', 'esperanza'], fin: true },
      ],
    },
    {
      // Cincuenta minutos que suben y bajan (2026-11-04, pedida por el usuario): la regla de una cabina,
      // que el bombo no se pare y que el tempo suba por escalones de 4-6 bpm en vez de saltar. Tres
      // mezclas, una por tramo de carácter: la 303 sobre el tech house (el cruce más viejo del club),
      // la chapa de industrial sobre el techno duro en el pico, y el ambient bajo el synthwave para salir.
      // Sin drum and bass: 174 bpm en mitad de un viaje a 125-145 es un corte, no una subida.
      id: 'cincuenta-minutos', nombre: 'Cincuenta minutos', semilla: 5050,
      descripcion: 'Una subida y una vuelta: deep para entrar, tech house con 303, túnel de techno, pico duro con chapa, viaje de trance y psy, y synthwave para aterrizar.',
      guion: [
        { nombre: 'entrar', minutos: 7, generos: ['deephouse', 'house'], energia: 0.45, emociones: ['serenidad', 'esperanza'], timon: { organico: 0.25, densidad: 0.4 } },
        { nombre: 'calentar', minutos: 8, generos: ['techhouse', 'house'], energia: 0.6, emociones: ['alegria'], timon: { densidad: 0.5 }, mezcla: { con: 'acid', alma: 0.3 } },
        { nombre: 'túnel', minutos: 10, generos: ['techno', 'minimal'], energia: 0.75, timon: { oscuridad: 0.7, densidad: 0.55, organico: 0.1 } },
        { nombre: 'pico', minutos: 10, generos: ['hardtechno', 'techno'], energia: 0.9, emociones: ['furia'], timon: { oscuridad: 0.8, densidad: 0.65 }, mezcla: { con: 'industrial', alma: 0.25 } },
        { nombre: 'viaje', minutos: 9, generos: ['trance', 'psytrance', 'goa'], energia: 0.8, emociones: ['asombro', 'esperanza'], timon: { densidad: 0.6 } },
        { nombre: 'aterrizar', minutos: 6, generos: ['synthwave'], energia: 0.4, emociones: ['nostalgia'], timon: { densidad: 0.35 }, mezcla: { con: 'ambient', alma: 0.3 }, fin: true },
      ],
    },
    {
      // Lo duro de verdad (2026-11-04, pedida por el usuario tras «Cincuenta minutos»): la escalera de
      // tempo de una noche hard — 125 de industrial, 150 de schranz, 170-190 de gabber y hardcore, y la
      // jungla a 170 cogida al vuelo para no frenar. Tres mezclas: chapa sobre el schranz, guitarras de
      // metal sobre el martillo del gabber, e industrial dentro de la jungla. Sale por el dubstep a medio
      // tiempo: baja el pulso sin soltar el peso.
      id: 'hormigon-armado', nombre: 'Hormigón armado', semilla: 6666,
      descripcion: 'Sin concesiones: industrial oscuro, schranz con chapa, gabber con guitarras de metal, jungla industrial y salida por dubstep pesado.',
      guion: [
        { nombre: 'despertar', minutos: 6, generos: ['dark', 'industrial'], energia: 0.6, emociones: ['agresividad'], timon: { oscuridad: 0.9, densidad: 0.45, organico: 0.05 } },
        { nombre: 'la nave', minutos: 10, generos: ['industrial', 'hardtechno'], energia: 0.8, emociones: ['agresividad'], timon: { oscuridad: 0.85, densidad: 0.6 } },
        { nombre: 'schranz', minutos: 10, generos: ['hardtechno'], energia: 0.92, emociones: ['furia'], timon: { oscuridad: 0.85, densidad: 0.7 }, mezcla: { con: 'industrial', alma: 0.25 } },
        { nombre: 'martillo', minutos: 10, generos: ['gabber', 'hardcore'], energia: 0.97, emociones: ['furia', 'agresividad'], timon: { densidad: 0.75 }, mezcla: { con: 'metal', alma: 0.25 } },
        { nombre: 'jungla negra', minutos: 8, generos: ['jungle'], energia: 0.85, emociones: ['agresividad'], timon: { oscuridad: 0.85 }, mezcla: { con: 'industrial', alma: 0.3 } },
        { nombre: 'escombros', minutos: 6, generos: ['dubstep', 'dark'], energia: 0.55, timon: { oscuridad: 0.8, densidad: 0.4 }, fin: true },
      ],
    },
    {
      id: 'para-dormir', nombre: 'Para dormir', semilla: 909,
      descripcion: 'Tres cuartos de hora bajando: sueño con nanas, ambient y newage, y silencio.',
      guion: [
        { nombre: 'arropar', minutos: 15, generos: ['sueno', 'newage'], energia: 0.15, emociones: ['serenidad', 'amor'], timon: { densidad: 0.25 } },
        { nombre: 'dormir', minutos: 30, generos: ['sueno', 'ambient'], energia: 0.08, emociones: ['serenidad'], timon: { densidad: 0.15 }, fin: true },
      ],
    },
  ];

  // En forma de sesión del cuaderno: primera canción = primer género del primer tramo; sin gestos.
  function comoSesion(plantilla) {
    return {
      formato: 1, id: plantilla.id, nombre: plantilla.nombre, descripcion: plantilla.descripcion,
      deFabrica: true, semilla: plantilla.semilla,
      inicio: { genero: plantilla.guion[0].generos[0], contadorInicial: 1 + (plantilla.semilla % 997) },
      palancasIniciales: null, guion: plantilla.guion, gestos: [],
    };
  }

  function lista() { return SESIONES.map(comoSesion); }
  function buscar(id) { const plantilla = SESIONES.find((sesion) => sesion.id === id); return plantilla ? comoSesion(plantilla) : null; }

  window.SesionesDeFabrica = { lista, buscar };
})();
