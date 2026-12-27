/**
 * NOMBRES DE ANTES — traductor de claves viejas a las de ahora (2026-11-10).
 *
 * Las caras, los presets de canción y los presets de riff se llaman por lo que hacen. Antes varios
 * llevaban el nombre de su referente, y esos nombres siguen escritos fuera del código: en enlaces de
 * canción (`?cara=`), en listas de sesión guardadas, en proyectos con un riff cargado y en acciones
 * que el asistente ya aprendió a pedir. Aquí se traducen AL LEER, en las puertas por las que entra un
 * nombre de fuera; el motor solo escribe los de ahora.
 *
 * La clave de cada tabla es el nombre viejo tal cual llegaba. No es una lista de referentes que
 * mantener: no se le añade nada salvo que se renombre otra clave que ya esté guardada por ahí.
 */
(function () {
  'use strict';

  // Caras: se pedían por `name` o por `subgenre` (forceSongRecipe busca por los dos).
  const CARAS = Object.freeze({
    'play-dead': 'orquesta-y-beat-lento',
    'minor-swing': 'pompe-menor',
    'homogenic': 'cuerda-volcanica',
    'hyperballad': 'balada-que-crece',
    'chemical': 'breaks-psicodelicos',
    'chembro': 'breaks-psicodelicos',
    'army': 'riff-saturado',
    'roots': 'raiz-tribal',        // solo la de fusión: en reggae `roots` sigue existiendo y se encuentra antes de traducir
    'justice': 'electrofrances',
    'atr': 'digitalduro',
    'nin': 'indusrock',
    'rage': 'rabia',
  });

  const PRESETS_DE_CANCION = Object.freeze({
    'ratm-killing': 'funk-metal-agresivo',
    'ratm-bulls': 'funk-metal-wah',
    'acdc-back-in-black': 'rock-clasico-pegada',
    'nirvana-smells': 'grunge-dinamicas',
    'metallica-sandman': 'thrash-medio-tiempo',
    'soad-chop': 'nu-metal-cambios',
    'slipknot-psychosocial': 'metal-doble-bombo',
    'pantera-walk': 'groove-metal-pesado',
    'daftpunk-aroundtheworld': 'french-house',
    'prodigy-firestarter': 'big-beat-agresivo',
    'chemical-block': 'big-beat-funky',
    'dre-stillDre': 'g-funk',
    'eminem-loseYourself': 'hip-hop-epico',
    'cypress-insane': 'hip-hop-funky',
    'jb-sexMachine': 'funk-clasico',
    'rhcp-giveitaway': 'funk-rock-energico',
    'santana-smooth': 'rock-latino',
    'calle13-atrevi': 'reggaeton-alternativo',
  });

  // El mismo nombre vale para el riff del secuenciador y para el patrón del killswitch.
  const PRESETS_DE_RIFF = Object.freeze({
    'ratm-groove': 'crossover-groove',
  });

  // Devuelve el nombre de ahora, o el mismo que llegó si no era uno de los viejos.
  const traducirCon = (tabla) => (nombre) => {
    const pedido = String(nombre == null ? '' : nombre);
    if (Object.prototype.hasOwnProperty.call(tabla, pedido)) return tabla[pedido];
    const enMinusculas = pedido.toLowerCase();
    return Object.prototype.hasOwnProperty.call(tabla, enMinusculas) ? tabla[enMinusculas] : pedido;
  };

  window.NombresDeAntes = {
    CARAS,
    PRESETS_DE_CANCION,
    PRESETS_DE_RIFF,
    deCara: traducirCon(CARAS),
    dePresetDeCancion: traducirCon(PRESETS_DE_CANCION),
    dePresetDeRiff: traducirCon(PRESETS_DE_RIFF),
  };
})();
