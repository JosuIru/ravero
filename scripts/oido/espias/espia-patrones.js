/* Espía de escrituras sobre state.patterns.<pista>. Se instala en el preludio de la sonda,
   con el transporte aún parado, y apunta QUIÉN cambia cada paso (y quién reasigna el array). */
(function () {
  var patrones = window.state.patterns;
  window.__espiaPatrones = [];
  var pistasVigiladas = ['clap', 'kick'];

  function origen() {
    return String(new Error().stack || '').split('\n').slice(3, 7)
      .map(function (linea) {
        return linea.replace(/^.*?\/((?:src|app)[^)]*?):(\d+):\d+\)?$/, '$1:$2').trim()
          .replace(/^at\s+/, '');
      })
      .filter(function (linea) { return /(src|app)\//.test(linea); })
      .slice(0, 3).join(' < ');
  }

  function apuntar(texto) {
    if (window.__espiaPatrones.length < 400) window.__espiaPatrones.push(texto);
  }

  function envolver(nombre, arreglo) {
    if (!Array.isArray(arreglo)) return arreglo;
    return new Proxy(arreglo, {
      set: function (destino, clave, valor) {
        var esIndice = String(Number(clave)) === String(clave);
        if (esIndice && Boolean(destino[clave]) !== Boolean(valor)) {
          apuntar(nombre + '[' + clave + ']=' + (valor ? '1' : '0') + '  ' + origen());
        }
        destino[clave] = valor;
        return true;
      },
    });
  }

  pistasVigiladas.forEach(function (nombre) {
    var vivo = envolver(nombre, patrones[nombre]);
    Object.defineProperty(patrones, nombre, {
      configurable: true,
      enumerable: true,
      get: function () { return vivo; },
      set: function (nuevo) {
        apuntar(nombre + ' REASIGNADO ENTERO  ' + origen());
        vivo = envolver(nombre, nuevo);
      },
    });
  });
})();
