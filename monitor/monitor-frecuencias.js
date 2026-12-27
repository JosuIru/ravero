/**
 * Monitor del motor — el mapa de frecuencias: quién ocupa cada octava en cada momento.
 *
 * Diez filas, una por octava (31 Hz abajo, 16 kHz arriba), sobre la misma línea de tiempo que el
 * río. Cada casilla toma el color de la pista que DOMINA esa octava en ese pulso, con más luz cuanto
 * más fuerte suena. Si otra pista se queda a menos de 6 dB, la casilla se parte en dos colores:
 * dos pistas peleando por el mismo sitio. Es lo que el oído llama «se pisan» o «está embarrado», y
 * aquí se ve dónde y cuándo. En la raya del ahora, la leyenda dice quién manda en cada octava y con
 * quién choca.
 */
(function () {
  'use strict';

  const { familiaDe, nombreLegible } = window.MonitorVocabulario;
  const OCTAVAS = [
    { hercios: '31', papel: 'sub' }, { hercios: '63', papel: 'bombo' }, { hercios: '125', papel: 'bajo' },
    { hercios: '250', papel: 'cuerpo' }, { hercios: '500', papel: 'calidez' }, { hercios: '1k', papel: 'voz' },
    { hercios: '2k', papel: 'presencia' }, { hercios: '4k', papel: 'mordida' }, { hercios: '8k', papel: 'brillo' },
    { hercios: '16k', papel: 'aire' },
  ];
  // Por debajo de esto la octava se da por vacía; un choque exige que las dos suenen de verdad.
  const SUELO_DB = -72;
  const SUELO_DEL_CHOQUE_DB = -58;
  const DISTANCIA_DEL_CHOQUE_DB = 6;

  let activa = false;

  // Quién manda y quién le disputa la octava en un pulso.
  function repartoDeLaOctava(pistasDelPulso, octava) {
    let primera = null; let segunda = null;
    for (const [nombre, medida] of Object.entries(pistasDelPulso)) {
      const valor = medida && Array.isArray(medida.octavas) ? medida.octavas[octava] : null;
      if (!Number.isFinite(valor) || valor < SUELO_DB) continue;
      if (!primera || valor > primera.valor) { segunda = primera; primera = { nombre, valor }; }
      else if (!segunda || valor > segunda.valor) segunda = { nombre, valor };
    }
    // Dos piezas de batería no «chocan»: se turnan en el tiempo y la media de 250 ms las junta.
    // El bombo contra el bajo sí (eso es grave y es el choque clásico).
    const lasDosSonRitmo = !!(primera && segunda && familiaDe(primera.nombre).clave === 'ritmo' && familiaDe(segunda.nombre).clave === 'ritmo');
    const choque = !!(primera && segunda && !lasDosSonRitmo && segunda.valor > SUELO_DEL_CHOQUE_DB && primera.valor - segunda.valor < DISTANCIA_DEL_CHOQUE_DB);
    return { primera, segunda, choque };
  }

  function luzDe(valor) {
    return Math.max(0.06, Math.min(0.85, Math.pow((valor - SUELO_DB) / 60, 1.4)));
  }

  function dibujar(pincel, lienzo) {
    const { datos } = window.MonitorDatos;
    const { escala, ancho, alto, margen, cielo } = lienzo;
    const altoUtil = alto - cielo - 8;
    const altoDeFila = altoUtil / OCTAVAS.length;
    const filaY = (octava) => cielo + (OCTAVAS.length - 1 - octava) * altoDeFila;
    let anterior = null;
    for (const pulso of datos.pulsos) {
      if (pulso.local < escala.desde - 1) continue;
      const x = escala.x(pulso.local);
      if (anterior !== null && x > margen) {
        const xInicio = Math.max(margen, anterior);
        const anchoDeColumna = Math.max(1, x - xInicio + 0.5);
        for (let octava = 0; octava < OCTAVAS.length; octava += 1) {
          const { primera, segunda, choque } = repartoDeLaOctava(pulso.pistas, octava);
          if (!primera) continue;
          const y = filaY(octava);
          pincel.globalAlpha = luzDe(primera.valor);
          pincel.fillStyle = familiaDe(primera.nombre).color;
          if (choque) {
            pincel.fillRect(xInicio, y + 1, anchoDeColumna, altoDeFila / 2 - 1);
            pincel.globalAlpha = luzDe(segunda.valor);
            pincel.fillStyle = familiaDe(segunda.nombre).color;
            pincel.fillRect(xInicio, y + altoDeFila / 2, anchoDeColumna, altoDeFila / 2 - 1);
          } else {
            pincel.fillRect(xInicio, y + 1, anchoDeColumna, altoDeFila - 2);
          }
        }
      }
      anterior = x;
    }
    pincel.globalAlpha = 1;
    dibujarRejillaDeOctavas(pincel, { ancho, margen, altoDeFila, filaY });
    dibujarLeyendaDelAhora(pincel, { escala, altoDeFila, filaY });
  }

  function dibujarRejillaDeOctavas(pincel, { ancho, margen, altoDeFila, filaY }) {
    pincel.fillStyle = 'rgba(10,12,38,.94)'; pincel.fillRect(0, filaY(OCTAVAS.length - 1) - 1, margen, altoDeFila * OCTAVAS.length + 2);
    pincel.textAlign = 'left';
    for (let octava = 0; octava < OCTAVAS.length; octava += 1) {
      const y = filaY(octava);
      pincel.strokeStyle = 'rgba(42,48,104,.55)';
      pincel.beginPath(); pincel.moveTo(0, y + altoDeFila); pincel.lineTo(ancho, y + altoDeFila); pincel.stroke();
      const tamano = Math.max(11, Math.min(16, altoDeFila * 0.32));
      pincel.font = `bold ${tamano}px Atkinson, sans-serif`; pincel.fillStyle = '#e8e9f4';
      pincel.fillText(`${OCTAVAS[octava].hercios} Hz`, 14, y + altoDeFila / 2 + tamano * 0.1);
      pincel.font = `${Math.max(11, tamano - 3)}px Atkinson, sans-serif`; pincel.fillStyle = '#9ba1cb';
      pincel.fillText(OCTAVAS[octava].papel, 14, y + altoDeFila / 2 + tamano * 1.1);
    }
  }

  // Quién manda en cada octava AHORA, y contra quién choca: se lee sin saber de colores.
  function dibujarLeyendaDelAhora(pincel, { escala, altoDeFila, filaY }) {
    const { datos } = window.MonitorDatos;
    const ultimo = datos.pulsos[datos.pulsos.length - 1];
    if (!ultimo) return;
    pincel.font = '12px Atkinson, sans-serif'; pincel.textAlign = 'right';
    for (let octava = 0; octava < OCTAVAS.length; octava += 1) {
      const { primera, segunda, choque } = repartoDeLaOctava(ultimo.pistas, octava);
      if (!primera) continue;
      const texto = choque ? `${nombreLegible(primera.nombre)} ✕ ${nombreLegible(segunda.nombre)}` : nombreLegible(primera.nombre);
      const y = filaY(octava) + altoDeFila / 2 + 4;
      const anchoDelTexto = pincel.measureText(texto).width;
      pincel.fillStyle = 'rgba(13,15,46,.82)';
      pincel.fillRect(escala.xAhora - anchoDelTexto - 14, y - 13, anchoDelTexto + 10, 18);
      pincel.fillStyle = choque ? '#ffffff' : familiaDe(primera.nombre).color;
      pincel.fillText(texto, escala.xAhora - 8, y);
      if (choque) {
        pincel.strokeStyle = '#ffffff'; pincel.lineWidth = 1.5;
        pincel.strokeRect(escala.xAhora - 3, filaY(octava) + 2, 6, altoDeFila - 4); pincel.lineWidth = 1;
      }
    }
    pincel.textAlign = 'left';
  }

  window.MonitorFrecuencias = {
    dibujar,
    activa: () => activa,
    fijar: (valor) => { activa = !!valor; },
    repartoDeLaOctava,
  };
})();
