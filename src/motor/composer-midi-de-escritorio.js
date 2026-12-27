/**
 * SALIDA MIDI DE RAVERO COMPOSER DE ESCRITORIO (escritorio/composer, Tauri) — el lado de la página.
 *
 * Salió de composer-ui.js el 2026-10-01 (llegó a su tope de tamaño). La interfaz del Composer le
 * pasa lo que comparte con ella: su estado, cómo pinta un aviso, el pánico y el buscador de
 * elementos. El lado de Rust está en escritorio/composer/src/midi.rs.
 */
(function () {
  'use strict';

  function crear({ estado, pintarEstado, panico, $ }) {
    /**
     * SALIDA DE LA APP DE ESCRITORIO (escritorio/composer, Tauri). El WebView de Linux y macOS no
     * tiene Web MIDI: la app abre el puerto (uno virtual, «Ravero Composer», o uno existente) y un hilo
     * de Rust dispara cada evento en su instante. Aquí se juntan los `send` de un mismo lote en una sola
     * llamada, con su retardo en ms. El pánico (CC 123/120) vacía la cola de Rust una sola vez.
     */
    function puertoDeTauri() {
      const nucleo = window.__TAURI__ && window.__TAURI__.core;
      if (!nucleo || typeof nucleo.invoke !== 'function') return null;
      let pendientes = [];
      let vaciadoProgramado = false;
      let loteArmadoEn = 0; // reloj de pared: Rust descuenta lo que tarde el lote en llegarle
      return {
        id: 'tauri', name: 'Ravero Composer (app)', invocar: nucleo.invoke,
        send(datos, marcaMs) {
          if ((datos[0] & 0xF0) === 0xB0 && (datos[1] === 123 || datos[1] === 120)) {
            pendientes = [];
            if ((datos[0] & 0x0F) === 0 && datos[1] === 123) nucleo.invoke('midi_panico').catch(() => {});
            return;
          }
          const retardoMs = Number.isFinite(marcaMs) ? Math.max(0, marcaMs - performance.now()) : 0;
          pendientes.push([Array.from(datos), retardoMs]);
          if (vaciadoProgramado) return;
          vaciadoProgramado = true;
          loteArmadoEn = performance.timeOrigin + performance.now();
          queueMicrotask(() => {
            const lote = pendientes;
            pendientes = [];
            vaciadoProgramado = false;
            nucleo.invoke('midi_enviar', { eventos: lote, enviadoEn: loteArmadoEn }).catch((error) => {
              // El puerto ha desaparecido (se cerró el DAW, se desenchufó la interfaz): se deja de
              // enviar y se dice, en vez de seguir contando «Enviando… 100 %».
              estado.temporizadores.forEach(clearTimeout);
              estado.temporizadores = [];
              estado.reproduciendo = false;
              pintarEstado(`Error enviando MIDI: ${error}`);
            });
          });
        },
      };
    }

    async function conectarMidiDeTauri(tauri, selector, puertoPreferido) {
      let destinos = [];
      try {
        destinos = await tauri.invocar('midi_destinos');
      } catch (error) {
        selector.innerHTML = `<option value="">Sin MIDI: ${error}</option>`;
        return;
      }
      const nombreVisible = (destino) => (destino === 'virtual' ? 'Puerto virtual «Ravero Composer»' : destino);
      const pintarDestinos = () => {
        selector.innerHTML = destinos.length
          ? destinos.map((destino) => `<option value="${destino}">${nombreVisible(destino)}</option>`).join('')
          : '<option value="">No hay puertos MIDI (en Windows, instala loopMIDI)</option>';
      };
      pintarDestinos();
      // En ALSA el nombre lleva «cliente:puerto» al final y cambia cuando el destino se reinicia: el
      // puerto guardado se busca también sin ese número, para no caer en silencio al primero de la lista.
      const sinNumeroDeAlsa = (nombre) => String(nombre || '').replace(/\s+\d+:\d+$/, '');
      const elMismoPuerto = (preferido) => destinos.find((destino) => destino === preferido)
        || destinos.find((destino) => preferido && sinNumeroDeAlsa(destino) === sinNumeroDeAlsa(preferido));
      const abrir = async (destino) => {
        if (!destino) return;
        panico();
        try {
          const abierto = await tauri.invocar('midi_abrir', { destino });
          estado.salida = { ...tauri, id: destino };
          pintarEstado(`Salida MIDI: ${abierto}. En tu DAW, elige ese puerto como entrada.`);
        } catch (error) {
          estado.salida = null;
          pintarEstado(`No se pudo abrir ${nombreVisible(destino)}: ${error}`);
        }
        $('rcEnviar').disabled = !(estado.salida && estado.cancion);
      };
      selector.addEventListener('change', () => abrir(selector.value));
      // La lista se pedía una sola vez: un puerto enchufado después no aparecía y uno que se iba seguía
      // en la lista. Se vuelve a pedir al volver a la ventana (de ahí se viene del DAW).
      window.addEventListener('focus', async () => {
        let actuales;
        try { actuales = await tauri.invocar('midi_destinos'); } catch (error) { return; }
        if (actuales.join('\n') === destinos.join('\n')) return;
        const elegido = selector.value;
        destinos = actuales;
        pintarDestinos();
        const sigue = elMismoPuerto(elegido);
        if (sigue) selector.value = sigue;
        if (sigue !== elegido) {
          estado.salida = null;
          $('rcEnviar').disabled = true;
          if (sigue) await abrir(sigue);
          else pintarEstado(`El puerto ${nombreVisible(elegido)} ya no está: elige otro.`);
        }
      });
      const inicial = elMismoPuerto(puertoPreferido) || destinos[0];
      if (inicial) {
        selector.value = inicial;
        await abrir(inicial);
      }
    }

    return { puertoDeTauri, conectarMidiDeTauri };
  }

  window.ComposerMidiDeEscritorio = { crear };
})();
