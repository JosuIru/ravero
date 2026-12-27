/**
 * RÓTULO DE MEZCLA (2026-10-06): debajo del porcentaje del deslizador «Mezcla», qué hace la mezcla
 * ahora mismo («techno lleva el pulso · arabic canta»). Lo dice el reparto de papeles; aquí solo se
 * pinta, en los dos paneles (unificado y Pro) y como `title` del porcentaje. Se llama desde quien
 * cambia el blend o el segundo género; sin mezcla, el rótulo se vacía.
 */
(function () {
  'use strict';

  const IDS_DE_PORCENTAJE = ['autoDjBlendUnifiedValue', 'autoComposerGenreBlendValue'];

  function rotuloJunto(span) {
    let rotulo = span.nextElementSibling;
    if (!rotulo || !rotulo.classList || !rotulo.classList.contains('blend-rotulo')) {
      rotulo = document.createElement('small');
      rotulo.className = 'blend-rotulo';
      span.insertAdjacentElement('afterend', rotulo);
    }
    return rotulo;
  }

  function pintarRotuloDeMezcla() {
    const texto = (window.RepartoDePapeles && typeof window.RepartoDePapeles.rotulo === 'function')
      ? window.RepartoDePapeles.rotulo() : '';
    for (const id of IDS_DE_PORCENTAJE) {
      const span = document.getElementById(id);
      if (!span) continue;
      span.title = texto;
      rotuloJunto(span).textContent = texto;
    }
  }

  window.pintarRotuloDeMezcla = pintarRotuloDeMezcla;
  // Al cargar, por si la sesión arranca ya con mezcla; y al cambiar el segundo género.
  document.addEventListener('DOMContentLoaded', () => {
    pintarRotuloDeMezcla();
    for (const id of ['autoDjSecondaryGenreUnified', 'autoComposerSecondaryGenre']) {
      const selector = document.getElementById(id);
      if (selector) selector.addEventListener('change', () => setTimeout(pintarRotuloDeMezcla, 0));
    }
  });
})();
