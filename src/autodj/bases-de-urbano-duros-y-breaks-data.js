// BASES POR CANCIÓN DE URBANO, DUROS Y BREAKS — tablas de datos (el mecanismo es bases-por-cancion.js; las de club,
// en bases-de-club-data.js, que al llegar a 800 líneas dejó de admitir más). Cada cara rota entre dos o tres juegos de
// batería de una canción a otra; la primera entrada, `{}`, es lo que la cara ya tenía. Solo cambia QUÉ suena: el ritmo
// de cada cara es su carta y aquí no se toca. Kits elegidos por idioma, PENDIENTES DE OÍR.
(function () {
  'use strict';
  // HIP HOP Y TRAP (2026-12-25, el usuario: «cualquier tipo de error, lo que flojee o se repita demasiado»; auditoría de
  // caras de hoy: las diez caras RÍGIDAS, variedad 0,10-0,18, con la batería como lo que menos cambia —0,07-0,19— y el
  // mismo kit en las tres canciones de cada cara). El ritmo de cada cara es su carta y no se toca; cambia de canción a
  // canción con QUÉ suena, como cambiaba el break de un tema a otro en un disco: el break de vinilo, el seco de sala,
  // las escobillas; y en lo de máquina, la 808 entera, la CR-78 en las íntimas, la 707 o la 909 en las de fiesta. En trap
  // el bombo es siempre la 808 (es el género); rotan la caja, el charles y la palmada.
  window.BasesPorCancion?.registrar('hiphop', {
    'boom-bap': [
      {},
      { nombre: 'break-seco-de-sala', kitReal: 'rock', kitSintetico: { kick: 'acoustic', snare: 'acoustic', hihat: 'acoustic', clap: 'layered' } },
      { nombre: 'break-con-bombo-808', kitReal: 'acustico', kitSintetico: { kick: '808', snare: 'acoustic', hihat: 'acoustic', clap: 'snap' } },
    ],
    jazzy: [
      {},
      { nombre: 'break-de-vinilo', kitReal: 'acustico', kitSintetico: { kick: 'acoustic', snare: 'acoustic', hihat: 'acoustic', clap: 'snap' } },
      { nombre: 'aro-de-club-de-jazz', kitReal: 'escobillas', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
    ],
    soul: [
      {},
      { nombre: 'cr78-de-salon', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'break-seco-de-sala', kitReal: 'rock', kitSintetico: { kick: 'acoustic', snare: 'acoustic', hihat: 'acoustic', clap: 'layered' } },
    ],
    cloud: [
      {},
      { nombre: '808-entera', kitReal: '808', kitSintetico: { kick: '808', snare: '808', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'cr78-de-niebla', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808open', clap: 'reverb' } },
    ],
    bounce: [
      {},
      { nombre: '808-de-la-costa', kitReal: '808', kitSintetico: { kick: '808', snare: '808', hihat: '808closed', clap: '808' } },
      { nombre: '707-de-fiesta', kitReal: '707', kitSintetico: { kick: '808', snare: '909', hihat: '909closed', clap: 'snap' } },
    ],
  });
  window.BasesPorCancion?.registrar('trap', {
    club: [
      {},
      { nombre: '808-entera', kitReal: '808', kitSintetico: { kick: '808', snare: '808', hihat: '808closed', clap: '808' } },
      { nombre: 'charles-de-909', kitReal: '909', kitSintetico: { kick: '808', snare: 'clap909', hihat: '909closed', clap: 'layered' } },
    ],
    melodico: [
      {},
      { nombre: '808-de-aro', kitReal: '808', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'palmada-lejana', kitSintetico: { kick: '808', snare: 'clap909', hihat: '808open', clap: 'reverb' } },
    ],
    oscuro: [
      {},
      { nombre: '808-negra', kitReal: '808', kitSintetico: { kick: '808', snare: '808', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'chapa', kitReal: 'industrial', kitSintetico: { kick: '808', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' } },
    ],
    laidback: [
      {},
      { nombre: 'cr78-de-sofa', kitReal: 'cr78', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: '808-floja', kitReal: '808', kitSintetico: { kick: '808', snare: '808', hihat: '808closed', clap: 'reverb' } },
    ],
    bounce: [
      {},
      { nombre: '808-entera', kitReal: '808', kitSintetico: { kick: '808', snare: '808', hihat: '808closed', clap: '808' } },
      { nombre: '909-de-club', kitReal: '909', kitSintetico: { kick: '808', snare: '909', hihat: '909closed', clap: '909' } },
    ],
  });

  // LOS DUROS, EDM Y LOS BREAKS (2026-12-25, mismo encargo y misma medida que hip hop y trap: 42 de sus 43 caras RÍGIDAS,
  // y la sonda del kit: industrial y hardtechno sonaban con las mismas cuatro piezas en todas las canciones de una cara).
  // Solo cambia QUÉ suena; el ritmo de cada cara es su carta. En hardtechno el bombo de la cara no se toca (el bombo
  // distorsionado es el género): rotan la chapa, el charles y la palmada, como cambia el rack de un directo a otro. En
  // edm el bombo es de sinte y lo que rota es la caja, el charles y la palmada: el kit de club, la 909 o los presets.
  // En los breaks rota el kit que toca el break: el seco de sala, el de vinilo, la máquina.
  window.BasesPorCancion?.registrar('hardtechno', {
    schranz: [
      {},
      { nombre: 'chapa-y-cadenas', kitSintetico: { kick: 'industrialkick', snare: 'noise', hihat: 'chains', clap: 'clang' } },
      { nombre: 'ruido-en-el-charles', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'noise', clap: 'layered' } },
    ],
    hipnotico: [
      {},
      { nombre: 'aro-seco', kitSintetico: { kick: 'industrialkick', snare: 'rim', hihat: 'metallic', clap: 'snap' } },
      { nombre: 'soplido', kitSintetico: { kick: 'industrialkick', snare: 'noise', hihat: '909closed', clap: 'clang' } },
    ],
    'acid-hard': [
      {},
      { nombre: 'palmada-909', kitSintetico: { kick: '909', snare: 'clap909', hihat: '909closed', clap: '909' } },
      { nombre: 'nave', kitSintetico: { kick: '909', snare: 'noise', hihat: 'metallic', clap: 'layered' } },
    ],
    'industrial-hard': [
      {},
      { nombre: 'yunque', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' } },
      { nombre: 'cadenas-y-ruido', kitSintetico: { kick: 'industrialkick', snare: 'noise', hihat: 'chains', clap: 'layered' } },
    ],
    'hard-groove': [
      {},
      { nombre: 'aro-y-chasquido', kitSintetico: { kick: '909', snare: 'rim', hihat: '909closed', clap: 'snap' } },
      { nombre: 'palmada-gorda', kitSintetico: { kick: '909', snare: 'clap909', hihat: '808open', clap: 'layered' } },
    ],
    mainstage: [
      {},
      { nombre: 'palmada-de-estadio', kitSintetico: { kick: 'industrial', snare: 'clap909', hihat: '909closed', clap: 'reverb' } },
      { nombre: 'chapa', kitSintetico: { kick: 'industrial', snare: 'industrialsnare', hihat: 'metallic', clap: 'layered' } },
    ],
    'neo-rave': [
      {},
      { nombre: 'caja-909', kitSintetico: { kick: 'industrialkick', snare: '909', hihat: '909closed', clap: 'layered' } },
      { nombre: 'break-abierto', kitSintetico: { kick: 'industrialkick', snare: 'acoustic', hihat: '808open', clap: '909' } },
    ],
    descontrol: [
      {},
      { nombre: 'ruido', kitSintetico: { kick: 'industrialkick', snare: 'noise', hihat: 'chains', clap: 'clang' } },
      { nombre: 'chapa-con-capas', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'noise', clap: 'layered' } },
    ],
  });
  window.BasesPorCancion?.registrar('industrial', {
    'rhythmic-noise': [
      {},
      { nombre: 'todo-ruido', kitSintetico: { kick: 'industrial', snare: 'noise', hihat: 'noise', clap: 'clang' } },
      { nombre: 'cadenas', kitSintetico: { kick: 'industrial', snare: 'industrialsnare', hihat: 'chains', clap: 'layered' } },
    ],
    'power-electronics': [
      {},
      { nombre: 'ruido-blanco', kitSintetico: { kick: 'gabber', snare: 'noise', hihat: 'noise', clap: 'clang' } },
      { nombre: 'chapa-con-capas', kitSintetico: { kick: 'gabber', snare: 'industrialsnare', hihat: 'chains', clap: 'layered' } },
    ],
    'machine-techno': [
      {},
      { nombre: 'soplido-909', kitSintetico: { kick: '909', snare: 'noise', hihat: '909closed', clap: 'clang' } },
      { nombre: 'aro-y-chasquido', kitSintetico: { kick: '909', snare: 'rim', hihat: 'metallic', clap: 'snap' } },
    ],
    ebm: [
      {},
      { nombre: 'caja-de-ritmos', kitSintetico: { kick: 'industrialkick', snare: '909', hihat: '808closed', clap: 'snap' } },
      { nombre: 'yunque', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: '909closed', clap: 'clang' } },
    ],
    'warehouse-dark': [
      {},
      { nombre: 'chapa', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' } },
      { nombre: 'nave-con-eco', kitSintetico: { kick: 'industrialkick', snare: 'noise', hihat: 'chains', clap: 'reverb' } },
    ],
  });
  window.BasesPorCancion?.registrar('edm', {
    'big-room': [
      {},
      { nombre: '909-de-estadio', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: 'reverb' } },
      { nombre: 'palmada-con-capas', kitReal: 'sintetico', kitSintetico: { kick: '909', snare: 'clap909', hihat: '909closed', clap: 'layered' } },
    ],
    festival: [
      {},
      { nombre: '909-de-estadio', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: 'reverb' } },
      { nombre: 'charles-abierto', kitReal: 'sintetico', kitSintetico: { kick: '909', snare: '909', hihat: '808open', clap: 'reverb' } },
    ],
    electro: [
      {},
      { nombre: '909-seca', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: 'palmada-y-chasquido', kitReal: 'sintetico', kitSintetico: { kick: '909', snare: 'clap909', hihat: '909closed', clap: 'snap' } },
    ],
    melodico: [
      {},
      { nombre: '808-redonda', kitReal: '808', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'aro-con-eco', kitReal: 'sintetico', kitSintetico: { kick: '909', snare: 'rim', hihat: '808closed', clap: 'reverb' } },
    ],
    bounce: [
      {},
      { nombre: '909-seca', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: 'palmada-y-abierto', kitReal: 'sintetico', kitSintetico: { kick: '909', snare: 'clap909', hihat: '808open', clap: 'snap' } },
    ],
    rave: [
      {},
      { nombre: '909-entera', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: '707-de-almacen', kitReal: '707', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: '909' } },
    ],
    hardstyle: [
      {},
      { nombre: 'chapa-de-sinte', kitReal: 'sintetico', kitSintetico: { kick: '909', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' } },
      { nombre: '909-seca', kitReal: '909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: '909' } },
    ],
    future: [
      {},
      { nombre: 'kit-de-club', kitReal: 'club', kitSintetico: { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'reverb' } },
      { nombre: '909-seca', kitReal: '909', kitSintetico: { kick: '808', snare: '909', hihat: '909closed', clap: 'reverb' } },
    ],
    'future-bass': [
      {},
      { nombre: 'kit-de-club', kitReal: 'club', kitSintetico: { kick: '808', snare: 'clap909', hihat: '808open', clap: 'reverb' } },
      { nombre: 'aro-y-chasquido', kitReal: 'sintetico', kitSintetico: { kick: '808', snare: 'rim', hihat: '808open', clap: 'snap' } },
    ],
  });
  window.BasesPorCancion?.registrar('drumandbass', {
    roller: [
      {},
      { nombre: 'break-seco-de-sala', kitReal: 'rock', kitSintetico: { kick: '909', snare: 'acoustic', hihat: '909closed', clap: '909' } },
      { nombre: 'palmada-y-metal', kitSintetico: { kick: '909', snare: 'clap909', hihat: 'metallic', clap: 'layered' } },
    ],
    liquid: [
      {},
      { nombre: 'break-de-vinilo', kitReal: 'acustico', kitSintetico: { kick: '808', snare: 'acoustic', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'maquina-redonda', kitReal: 'sintetico', kitSintetico: { kick: '808', snare: 'acoustic', hihat: '808closed', clap: 'reverb' } },
    ],
    neuro: [
      {},
      { nombre: 'todo-ruido', kitSintetico: { kick: 'industrialkick', snare: 'noise', hihat: 'noise', clap: 'clang' } },
      { nombre: 'cadenas', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'chains', clap: 'layered' } },
    ],
    jungle: [
      {},
      { nombre: 'break-de-vinilo', kitReal: 'acustico', kitSintetico: { kick: 'acoustic', snare: 'acoustic', hihat: 'metallic', clap: '909' } },
      { nombre: 'break-de-maquina', kitReal: 'sintetico', kitSintetico: { kick: 'acoustic', snare: 'acoustic', hihat: 'metallic', clap: '909' } },
    ],
    halftime: [
      {},
      { nombre: 'aro-seco', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'soplido-con-eco', kitSintetico: { kick: '808', snare: 'noise', hihat: 'metallic', clap: 'reverb' } },
    ],
    'jump-up': [
      {},
      { nombre: 'caja-909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: '909' } },
      { nombre: 'break-seco-de-sala', kitReal: 'rock', kitSintetico: { kick: '909', snare: 'acoustic', hihat: '909closed', clap: 'layered' } },
    ],
  });
  window.BasesPorCancion?.registrar('jungle', {
    atmospheric: [
      {},
      { nombre: 'break-seco-de-sala', kitReal: 'rock' },
      { nombre: 'escobillas', kitReal: 'escobillas' },
    ],
    rollers: [
      {},
      { nombre: 'break-de-vinilo', kitReal: 'acustico' },
      { nombre: '909-sobre-el-break', kitReal: '909' },
    ],
    jumpup: [
      {},
      { nombre: 'break-de-vinilo', kitReal: 'acustico' },
      { nombre: '909-sobre-el-break', kitReal: '909' },
    ],
    darkside: [
      {},
      { nombre: 'break-seco-de-sala', kitReal: 'rock' },
      { nombre: '909-de-almacen', kitReal: '909' },
    ],
    raggajungle: [
      {},
      { nombre: 'break-de-vinilo', kitReal: 'acustico' },
      { nombre: '707-de-sound-system', kitReal: '707' },
    ],
    techstep: [
      {},
      { nombre: 'todo-ruido', kitSintetico: { kick: 'industrialkick', snare: 'noise', hihat: 'chains', clap: 'clang' } },
      { nombre: 'chapa-de-verdad', kitReal: 'industrial', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'metallic', clap: 'clang' } },
    ],
  });
  window.BasesPorCancion?.registrar('breakbeat', {
    nuskool: [
      {},
      { nombre: 'break-seco-de-sala', kitReal: 'rock' },
      { nombre: '909-sobre-el-break', kitReal: '909' },
    ],
    electro: [
      {},
      { nombre: '808-de-sinte', kitReal: 'sintetico', kitSintetico: { kick: '808', snare: 'clap909', hihat: '808closed', clap: 'snap' } },
      // Su carta es la 808 en toda la canción: la tercera cambia los platos y la palmada, no la máquina (era una 909).
      { nombre: '808-abierta', kitReal: 'sintetico', kitSintetico: { kick: '808', snare: 'clap909', hihat: '808open', clap: 'reverb' } },
    ],
    bigbeat: [
      {},
      { nombre: 'break-de-vinilo', kitReal: 'acustico' },
      { nombre: '909-sobre-el-break', kitReal: '909' },
    ],
    funky: [
      {},
      { nombre: 'break-seco-de-sala', kitReal: 'rock' },
      { nombre: '909-sobre-el-break', kitReal: '909' },
    ],
    oldskool: [
      {},
      { nombre: '909-sobre-el-break', kitReal: '909' },
      { nombre: 'break-de-vinilo', kitReal: 'acustico' },
    ],
  });
  // Dubstep: el bombo de cada cara se queda (el peso del medio tiempo); rotan la caja, el charles y la palmada.
  window.BasesPorCancion?.registrar('dubstep', {
    deep: [
      {},
      { nombre: 'soplido-con-eco', kitSintetico: { kick: '808', snare: 'noise', hihat: '808closed', clap: 'reverb' } },
      { nombre: 'aro-y-chasquido', kitSintetico: { kick: '808', snare: 'rim', hihat: '808open', clap: 'snap' } },
    ],
    tearout: [
      {},
      { nombre: 'todo-ruido', kitSintetico: { kick: 'industrialkick', snare: 'noise', hihat: 'chains', clap: 'clang' } },
      { nombre: 'chapa-con-capas', kitSintetico: { kick: 'industrialkick', snare: 'industrialsnare', hihat: 'noise', clap: 'layered' } },
    ],
    melodic: [
      {},
      { nombre: 'caja-909', kitSintetico: { kick: '909', snare: '909', hihat: '909closed', clap: 'reverb' } },
      { nombre: 'palmada-con-capas', kitSintetico: { kick: '909', snare: 'clap909', hihat: '808open', clap: 'layered' } },
    ],
    riddim: [
      {},
      { nombre: 'cadenas', kitSintetico: { kick: 'industrial', snare: 'industrialsnare', hihat: 'chains', clap: 'layered' } },
      { nombre: 'soplido', kitSintetico: { kick: 'industrial', snare: 'noise', hihat: 'metallic', clap: 'clang' } },
    ],
    halftime: [
      {},
      { nombre: 'aro-seco', kitSintetico: { kick: '808', snare: 'rim', hihat: '808closed', clap: 'snap' } },
      { nombre: 'chapa-lenta', kitSintetico: { kick: '808', snare: 'industrialsnare', hihat: 'metallic', clap: 'reverb' } },
    ],
  });
})();
