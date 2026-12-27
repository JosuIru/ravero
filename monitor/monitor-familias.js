/**
 * Monitor del motor — vocabulario: familias de pista, colores y las explicaciones en palabras
 * llanas que salen en modo Aprender. Todo lo que el monitor «dice» está aquí, para que el tono
 * sea uno y se pueda corregir en un solo sitio.
 */
(function () {
  'use strict';

  // Orden de arriba abajo en el río: lo agudo arriba y el suelo (la batería) abajo, como se oye.
  const FAMILIAS = [
    { clave: 'melodia', nombre: 'melodía', color: '#f5df6e', patron: /(lead|melod|solo|vocal|voz|violin|fiddle|flute|flauta|sax|trumpet|trompeta|hook|segunda_voz|ney|oud|sitar|whistle|theremin|clarinet|horn|brass|counter)/ },
    { clave: 'color', nombre: 'color', color: '#a58bff', patron: /(arp|fx|riser|sweep|texture|textura|bell|pluck|stab|sparkle|noise|vox|atmos|drone|bordon|choir|coro)/ },
    { clave: 'armonia', nombre: 'armonía', color: '#46c2d8', patron: /(pad|chord|acorde|key|piano|organ|organo|string|cuerda|guitar|guitarra|rhodes|comp|harp|arpa|accordion|acordeon|banjo|mandolin|ukulele|instrument)/ },
    { clave: 'grave', nombre: 'grave', color: '#ef4f86', patron: /(bass|bajo|sub|808|reese|tuba|contrabajo|low)/ },
    { clave: 'ritmo', nombre: 'ritmo', color: '#ffb04a', patron: /(kick|snare|hat|hihat|clap|tom|perc|ride|crash|rim|cowbell|shaker|conga|bongo|darbuka|tabla|cajon|palmas|drum|bateria|txalaparta|tambor|timbal|cymbal)/ },
  ];
  const FAMILIA_POR_DEFECTO = FAMILIAS[1];

  const memoriaDeFamilias = new Map();
  function familiaDe(pista) {
    const nombre = String(pista || '').toLowerCase();
    if (memoriaDeFamilias.has(nombre)) return memoriaDeFamilias.get(nombre);
    // Primero el ritmo y el grave: «bass_synth» es grave aunque diga synth, «kick» es ritmo.
    const orden = [FAMILIAS[4], FAMILIAS[3], FAMILIAS[0], FAMILIAS[2], FAMILIAS[1]];
    const familia = orden.find((candidata) => candidata.patron.test(nombre)) || FAMILIA_POR_DEFECTO;
    memoriaDeFamilias.set(nombre, familia);
    return familia;
  }

  // Nombres de pista para leer de lejos (el motor usa claves internas en inglés).
  const NOMBRES_LEGIBLES = {
    kick: 'bombo', snare: 'caja', hihat: 'charles', clap: 'palmada', openhat: 'charles abierto',
    perc: 'percusión', ride: 'ride', crash: 'platillo', tom: 'tom', rim: 'aro', shaker: 'shaker',
    bass: 'bajo', bass_synth: 'bajo sinte', bass_mid: 'bajo medio', sub: 'sub',
    pad: 'colchón', chords: 'acordes', chord: 'acordes', keys: 'teclado', piano: 'piano', organ: 'órgano',
    strings: 'cuerdas', guitar: 'guitarra', lead: 'solista', melody: 'melodía', arp: 'arpegio',
    stab: 'stab', fx: 'efectos', vocal: 'voz', segunda_voz: 'segunda voz', instrument: 'instrumento',
    brass: 'metales', counter: 'contracanto',
  };
  function nombreLegible(pista) {
    const clave = String(pista || '').toLowerCase();
    return NOMBRES_LEGIBLES[clave] || clave.replace(/_/g, ' ');
  }

  const ROLES = {
    director: { nombre: 'Director', color: '#f5df6e', explica: 'Decide la forma: qué sección toca, cuánta energía, quién es protagonista y quién descansa.' },
    autoridad: { nombre: 'Autoridad', color: '#46c2d8', explica: 'Fija una verdad que todos comparten: la tonalidad, el acorde, el tempo.' },
    compositor: { nombre: 'Compositor', color: '#a58bff', explica: 'Escribe las notas de una pista para los próximos compases.' },
    guardian: { nombre: 'Guardián', color: '#ff9b3d', explica: 'Vigila y corrige: recorta lo que satura, abre hueco al solista, quita notas que sobran.' },
    gobernador: { nombre: 'Gobernador', color: '#ef4f86', explica: 'Mueve los volúmenes de la mezcla: sube a quien lleva la voz, baja a quien acompaña.' },
  };

  const PAPELES = {
    protagonista: 'lleva la voz',
    responde: 'contesta al protagonista',
    acompana: 'acompaña',
    colchon: 'hace de colchón',
    descansa: 'descansa',
  };

  const ESTADOS = {
    suena: { nombre: 'suena', color: '#e8e9f4' },
    calla: { nombre: 'calla', color: '#5d6394' },
    nollega: { nombre: 'no llega', color: '#ff5b5b' },
    tapada: { nombre: 'tapada', color: '#7f86b8' },
    sobra: { nombre: 'sobra', color: '#ff9b3d' },
    pisada: { nombre: 'pisada', color: '#e86bff' },
  };

  // Motivos de caída (trigger-one-shot y track-step-trigger) en palabras.
  const MOTIVOS = {
    'fader-a-cero': 'su fader está a cero',
    'fader-cero': 'su fader está a cero',
    'pool-de-voces': 'no quedaban voces libres',
    'densidad-turno': 'el gobernador de densidad le quitó el turno',
    'poda-termica': 'se podó para aliviar la CPU',
    'clip-muted': 'su clip está silenciado',
    'clip-muted-final': 'su clip está silenciado',
    'sin-clip-activo': 'no tiene clip en este compás',
    'managed-vacio': 'su clip está vacío',
    'sin-midi-clip-y-no-legacy': 'no tiene clip ni patrón',
    'grave-delegado-a-bass_synth': 'el grave lo toca el bajo sinte',
    'canal-a-cero': 'su canal está a cero',
  };
  function motivoLegible(motivo) {
    return MOTIVOS[motivo] || String(motivo || '').replace(/-/g, ' ');
  }

  const BANDAS = ['sub', 'graves', 'medios', 'presencia', 'aire'];

  // Lo que se explica en modo Aprender para cada clase de suceso.
  const LECCIONES = {
    escrita: (evento) => `El compositor ${evento.quien} acaba de escribir ${evento.notas} notas para ${nombreLegible(evento.pista)}, compases ${evento.compas + 1}–${evento.compas + evento.compases}. Cada pista tiene su escritor; quién le toca lo decide el enrutador según el género y la sección.`,
    escritaMuda: (evento) => `${evento.quien} ha decidido que ${nombreLegible(evento.pista)} calle aquí. Callar también es una decisión: el silencio deja sitio a lo que importa.`,
    pisada: (evento) => `${evento.quien} ha reescrito ${nombreLegible(evento.pista)} encima de lo que había escrito ${evento.pisados[evento.pisados.length - 1]}. Dos dueños para una pista: si suena raro, aquí está el porqué.`,
    fader: (evento) => `${evento.quien} ${evento.despues > evento.antes ? 'sube' : 'baja'} ${nombreLegible(evento.pista)}. Los gobernadores mueven los volúmenes según el papel de cada pista en la escena.`,
    caida: (evento) => `Una nota de ${nombreLegible(evento.pista)} no llegó a sonar: ${motivoLegible(evento.motivo)}.`,
    decision: (evento) => `${evento.quien}: ${evento.que}. ${(ROLES[evento.rol] || ROLES.director).explica}`,
    capa: (evento) => `${evento.quien} añade ${evento.eventos} notas de adorno encima de lo escrito.`,
  };

  window.MonitorVocabulario = {
    FAMILIAS, familiaDe, nombreLegible, ROLES, PAPELES, ESTADOS, motivoLegible, BANDAS, LECCIONES,
  };
})();
