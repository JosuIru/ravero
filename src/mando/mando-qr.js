/**
 * MANDO MÓVIL — LOS QR (2026-12-24)
 * =================================
 * Sacado de mando-nube.js (pasaba de su tope de tamaño) al añadir «🎉 Invitar a tocar»: además de PINTAR un QR en el
 * panel del ordenador, ahora hay que mandarle uno al mando del móvil, que no lleva con qué dibujarlo. Va resuelto en
 * cuadros («1» oscuro, «0» claro) y no como SVG: lo que llega por la red no se inyecta como marcado.
 *
 * Quien calcula los QR (vendor/qrcode-generator.js) se carga al hacer falta y no antes: con el mando apagado no baja.
 * Global: window.MandoQr = { conElQr, cuadros, pintar }.
 */
(function () {
  'use strict';

  /** Carga quien calcula los QR si falta y avisa al terminar, haya ido bien o no. */
  function conElQr(alTerminar) {
    if (typeof window.qrcode === 'function') { alTerminar(); return; }
    const guion = document.createElement('script');
    guion.src = 'vendor/qrcode-generator.js';
    guion.onload = alTerminar;
    guion.onerror = alTerminar;
    document.head.append(guion);
  }

  function codigoDe(texto) {
    if (typeof window.qrcode !== 'function') return null;
    const codigo = window.qrcode(0, 'M');
    codigo.addData(texto);
    codigo.make();
    return codigo;
  }

  /** Los cuadros de un QR, fila a fila, o null si quien los calcula no ha cargado (llamar dentro de conElQr). */
  function cuadros(texto) {
    const codigo = codigoDe(texto);
    if (!codigo) return null;
    const lado = codigo.getModuleCount();
    const filas = [];
    for (let fila = 0; fila < lado; fila += 1) {
      let cuadrosDeLaFila = '';
      for (let columna = 0; columna < lado; columna += 1) cuadrosDeLaFila += codigo.isDark(fila, columna) ? '1' : '0';
      filas.push(cuadrosDeLaFila);
    }
    return filas;
  }

  /** Pinta el QR de `texto` en `contenedor`; si no se puede, lo dice para que se use el enlace. */
  function pintar(contenedor, texto) {
    conElQr(() => {
      const codigo = codigoDe(texto);
      if (!codigo) {
        contenedor.textContent = 'No se pudo dibujar el QR: usa el enlace';
        return;
      }
      contenedor.innerHTML = codigo.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    });
  }

  window.MandoQr = { conElQr, cuadros, pintar };
})();
