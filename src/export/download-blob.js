// Descarga un Blob como archivo (crea un <a> temporal y lo clica). Expuesto como
// window.downloadBlob. FIX 2026-06-20: app.js usa downloadBlob bare en 6 funciones de
// exportación (WAV, stems, recovery pack, perfiles de control, toma de micro) pero la
// definición original se borró de app.js al migrar y las copias que quedaban en src/ eran
// todas privadas de sus IIFEs → `downloadBlob is not defined` al exportar. Este módulo la
// restaura como global. Ver memoria downloadblob-no-global-exports-rotos.
(function () {
  "use strict";

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Revocar diferido: dar margen a que el navegador inicie la descarga antes de soltar la URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.downloadBlob = downloadBlob;
})();
