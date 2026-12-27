/* Espía de CONTEXTO DE CANCIÓN (2026-09-25, pregunta del usuario: «¿puede ser que los instrumentos
   y samples acompañantes a veces no sepan en qué género, cara y emoción están?»).
   Se instala en el preludio de la sonda y apunta, por ARCHIVO que pregunta, cuántas veces lee el
   género, la cara y la emoción de la canción mientras suena en directo. Un archivo que lee el
   género y nunca la cara está tomando decisiones de género a ciegas de la cara: es la lista que
   interesa. Estático no vale (grep ve lecturas muertas y no ve las que pasan por ayudantes).
   Uso:
     npm run oido:sonda -- --genero=rock --preludio-archivo=scripts/oido/espias/espia-contexto-de-cancion.js \
       --mirar='window.__contextoLeido.informe()'
*/
(function () {
  var estado = window.state;
  if (!estado || window.__contextoLeido) return;
  var lecturas = {};   // archivo -> { genero, cara, emocion }
  // Los que DAN el contexto no cuentan como lectores: se atribuye al primero que pregunta desde fuera.
  var PROVEEDORES = /(reroll-song-variation|emotion-director|emotion-engine|idioma-de-la-cara|espia-contexto)\.js/;

  // COSTE: la primera versión sacaba la pila en CADA lectura (~200.000 en 10 s de techno) y el
  // directo se ahogaba: cero disparos melódicos, control negativo cazado. Pila corta y una de cada
  // CADA_CUANTAS lecturas; un lector raro (una vez por compás) sigue saliendo con 20 s de sonda.
  // Una de cada CADA_CUANTAS AL AZAR, no la cuarta fija: con un contador, el código que lee en un
  // ciclo fijo (género, receta, emoción, género… cada paso) caía siempre en la misma posición y un
  // lector que sí mira la cara salía entre los ciegos. Generador PROPIO (xorshift): tirar de
  // Math.random gastaría el azar del motor y cambiaría la canción que se está espiando.
  var CADA_CUANTAS = 4;
  var semillaDelMuestreo = 0x9e3779b9;
  function tocaMuestrear() {
    semillaDelMuestreo ^= semillaDelMuestreo << 13; semillaDelMuestreo >>>= 0;
    semillaDelMuestreo ^= semillaDelMuestreo >>> 17;
    semillaDelMuestreo ^= semillaDelMuestreo << 5; semillaDelMuestreo >>>= 0;
    return semillaDelMuestreo % CADA_CUANTAS === 0;
  }
  function lectorDesdeLaPila() {
    var limiteOriginal = Error.stackTraceLimit;
    Error.stackTraceLimit = 7;
    var pila = new Error().stack;
    Error.stackTraceLimit = limiteOriginal;
    var lineas = String(pila || '').split('\n').slice(2);
    for (var indice = 0; indice < lineas.length; indice += 1) {
      var encontrado = lineas[indice].match(/\/((?:src\/[^):]+|app)\.js):\d+:\d+/);
      if (!encontrado) continue;
      if (PROVEEDORES.test(encontrado[1])) continue;
      return encontrado[1];
    }
    return null;
  }

  function apuntar(tipo) {
    if (!tocaMuestrear()) return;
    var archivo = lectorDesdeLaPila();
    if (!archivo) return;
    var fila = lecturas[archivo] || (lecturas[archivo] = { genero: 0, cara: 0, emocion: 0 });
    fila[tipo] += 1;
  }

  // Claves de estado: getter que apunta y guarda el valor tal cual (no cambia nada del motor).
  var CLAVES = {
    autoComposerGenre: 'genero',
    autoComposerSongRecipe: 'cara', autoComposerSongVariant: 'cara', autoComposerSongDrumVariant: 'cara',
    autoComposerSongEmotion: 'emocion', autoComposerEmotion: 'emocion', emotion: 'emocion',
  };
  Object.keys(CLAVES).forEach(function (clave) {
    var valor = estado[clave];
    Object.defineProperty(estado, clave, {
      configurable: true, enumerable: true,
      get: function () { apuntar(CLAVES[clave]); return valor; },
      set: function (nuevo) { valor = nuevo; },
    });
  });

  // Accesores con función: la cara y la emoción también se preguntan por API.
  function envolverFuncion(objeto, nombre, tipo) {
    if (!objeto || typeof objeto[nombre] !== 'function' || objeto[nombre].__espiado) return;
    var original = objeto[nombre];
    var envuelta = function () { apuntar(tipo); return original.apply(this, arguments); };
    envuelta.__espiado = true;
    objeto[nombre] = envuelta;
  }
  envolverFuncion(window, 'getActiveSongRecipe', 'cara');
  ['actual', 'intencion', 'aplicarACaracter'].forEach(function (nombre) { envolverFuncion(window.IdiomaDeLaCara, nombre, 'cara'); });
  ['atBar', 'perfilActivo'].forEach(function (nombre) { envolverFuncion(window.EmotionDirector, nombre, 'emocion'); });
  if (window.EmotionEngine) Object.keys(window.EmotionEngine).forEach(function (nombre) { envolverFuncion(window.EmotionEngine, nombre, 'emocion'); });

  window.__contextoLeido = {
    lecturas: lecturas,
    // Solo la capa que SUENA (audio/instrumentos); la composición es otra pregunta.
    informe: function () {
      var ciegos = { aCara: [], aEmocion: [] };
      var sabenTodo = [];
      Object.keys(lecturas).sort().forEach(function (archivo) {
        if (!/^src\/(audio|instruments)\//.test(archivo)) return;
        var fila = lecturas[archivo];
        var corto = archivo.replace(/^src\//, '').replace(/\.js$/, '');
        if (fila.genero && !fila.cara) ciegos.aCara.push(corto);
        if (fila.genero && !fila.emocion) ciegos.aEmocion.push(corto);
        if (fila.genero && fila.cara && fila.emocion) sabenTodo.push(corto);
      });
      return { ciegosACara: ciegos.aCara, ciegosAEmocion: ciegos.aEmocion, sabenLasTres: sabenTodo, todas: lecturas };
    },
  };
})();
