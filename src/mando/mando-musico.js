/**
 * CADA ORDENADOR CON SU MÚSICO: el teclado MIDI, en el tono de la canción (2026-10-06)
 * ===================================================================================
 * Un músico con un teclado MIDI enchufado a un Ravero en conjunto (mando-companero.js: mismo tempo,
 * compás y acordes que el máster) toca encima de la música de la sala. A tempo ya va (oye la base
 * alineada); EN TONO es esto: cada nota que pulsa se lleva a la más cercana de la escala que suena
 * ahora (la tónica y la escala del motor, que en conjunto son las del máster). Una nota que ya está
 * en la escala no se toca; empate, hacia abajo (suena más a «apoyatura resuelta» que a subir).
 *
 * Al soltar, se suelta la nota que SONÓ, no la pulsada: si entre medias cambió la tonalidad, no se
 * queda colgada.
 *
 * En el panel del Ravero en conjunto, «🎹 Conectar teclado MIDI» engancha el teclado (initMIDISystem: hasta
 * hoy solo lo hacía el botón «Learn» de un panel avanzado, y sin él el teclado no sonaba) y dice cuál.
 *
 * Por defecto: encendido en un Ravero en conjunto (&m=compone), con su casilla en el panel; en
 * cualquier otro, apagado (NotasCompartidas.enTono.encender(true) lo enciende). Gancho de una línea en
 * onNoteOn / onNoteOff (src/subsystems/legacy-systems-subsystem.js). Sin global nuevo.
 */
(function () {
  'use strict';

  if (!window.NotasCompartidas) return;
  const conjunto = window.RaveroConjunto;
  let encendido = !!conjunto && conjunto.modo === 'compone';
  const sonando = new Map(); // nota pulsada → nota que suena
  const cuentas = { pulsadas: 0, movidas: 0 };

  const clase = (nota) => ((Math.round(nota) % 12) + 12) % 12;

  /** La tónica (0-11) y las clases de la escala que suena, o null si el motor aún no lo sabe. */
  function escalaDeAhora() {
    const st = window.state;
    if (!st || !Number.isFinite(Number(st.autoComposerPhraseRoot)) || typeof window.getAutoComposerScaleIntervals !== 'function') return null;
    const intervalos = window.getAutoComposerScaleIntervals(null);
    if (!Array.isArray(intervalos) || intervalos.length === 0) return null;
    const tonica = clase(Number(st.autoComposerPhraseRoot) + (Number(st.autoComposerKeyShift) || 0));
    return new Set(intervalos.map((intervalo) => clase(tonica + Number(intervalo))));
  }

  /** La nota de la escala más cercana (empate: la de abajo). */
  function enLaEscala(nota, clases) {
    if (!clases || clases.has(clase(nota))) return nota;
    for (let distancia = 1; distancia <= 6; distancia += 1) {
      if (clases.has(clase(nota - distancia))) return nota - distancia;
      if (clases.has(clase(nota + distancia))) return nota + distancia;
    }
    return nota;
  }

  function alPulsar(nota) {
    if (!encendido || !Number.isFinite(nota)) return nota;
    const suena = Math.max(0, Math.min(127, enLaEscala(nota, escalaDeAhora())));
    sonando.set(nota, suena);
    cuentas.pulsadas += 1;
    if (suena !== nota) cuentas.movidas += 1;
    return suena;
  }

  function alSoltar(nota) {
    const suena = sonando.has(nota) ? sonando.get(nota) : nota;
    sonando.delete(nota);
    // Dos teclas pueden caer en la misma nota (Do y Do# → Do): si la otra sigue pisada, la nota no se suelta.
    // -1 no es ninguna voz: stopInstrumentVoice no hace nada con ella (y `?? nota` no la reemplaza, como haría con null).
    for (const otraQueSuena of sonando.values()) if (otraQueSuena === suena) return -1;
    return suena;
  }

  window.NotasCompartidas.enTono = {
    alPulsar: alPulsar,
    alSoltar: alSoltar,
    encender: (valor) => {
      encendido = valor !== false;
    },
    encendido: () => encendido,
    enLaEscala: enLaEscala, // para probarlo desde la consola o una prueba
    escalaDeAhora: escalaDeAhora,
    cuentas: () => Object.assign({}, cuentas),
  };

  // La casilla, en el panel del Ravero en conjunto (debajo de lo suyo).
  if (encendido && typeof conjunto.cuerpoDelPanel === 'function') {
    const ponerCasilla = () => {
      const cuerpo = conjunto.cuerpoDelPanel();
      if (!cuerpo) {
        setTimeout(ponerCasilla, 500);
        return;
      }
      const etiqueta = document.createElement('label');
      etiqueta.style.cssText = 'display:flex;gap:8px;align-items:center';
      etiqueta.title = 'Lo que toques con un teclado MIDI se lleva a la nota más cercana de la escala de la canción';
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      casilla.checked = encendido;
      casilla.addEventListener('change', () => {
        encendido = casilla.checked;
      });
      etiqueta.append(casilla, '🎹 Teclado MIDI en el tono de la canción');
      const fila = document.createElement('div');
      fila.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap';
      const conectar = document.createElement('button');
      conectar.type = 'button';
      conectar.textContent = '🎹 Conectar teclado MIDI';
      conectar.style.cssText = 'background:#18232c;color:#e8eef2;border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:6px 10px;font:inherit;cursor:pointer';
      const estado = document.createElement('span');
      estado.style.cssText = 'color:#9fb0bc;font-size:12px';
      conectar.addEventListener('click', async () => {
        if (typeof window.initMIDISystem !== 'function') {
          estado.textContent = 'este Ravero no trae MIDI';
          return;
        }
        estado.textContent = 'buscando…';
        try {
          const listo = await window.initMIDISystem();
          const entradas = (window.state && window.state.midiInputDevices) || [];
          estado.textContent = listo === false ? 'el navegador no deja usar MIDI (Chrome o Edge, y dale permiso)'
            : entradas.length ? '✓ ' + entradas.map((entrada) => entrada.name || entrada.id).join(', ') : 'no hay ningún teclado enchufado';
        } catch (e) {
          window.RedDeFallos?.avisar(e, 'conectar el teclado MIDI del músico');
          estado.textContent = 'no se pudo conectar';
        }
      });
      fila.append(conectar, estado);
      cuerpo.append(etiqueta, fila);
    };
    ponerCasilla();
  }
})();
