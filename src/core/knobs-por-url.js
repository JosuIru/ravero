/**
 * KNOBS POR URL — probar cambios a oído desde el móvil, donde no hay consola.
 *
 * Casi todo lo que este motor puede apagar vive en un `window.ALGO = false`, y desde el
 * teléfono no hay forma de escribirlo: el usuario oye una regresión y no puede aislarla.
 * Esto lee la query y aplica los knobs ANTES de que cargue nada más, que es cuando muchos
 * se leen (una vez, al construir tablas o al arrancar el audio).
 *
 *   ?knob=MELODIA_A_COMPAS_PROPIO=false
 *   ?knob=RECIPE_DRUM_KIT=false&knob=AUTODJ_ACCOMP_REROLL=false
 *   ?antes=1        atajo: apaga de golpe los añadidos globales recientes (ver ANTES)
 *
 * Valores: true/false/números se convierten; el resto queda como texto.
 *
 * Se carga PRIMERO a propósito (justo tras logger.js): un knob aplicado después de que su
 * módulo haya leído su valor no sirve de nada.
 */
(function () {
  'use strict';

  // Atajo de bisección: los cambios GLOBALES recientes que pueden explicar un "suena peor
  // en todos los géneros". Apagarlos todos de golpe responde primero la pregunta grande
  // (¿es alguno de estos o no?); luego se van encendiendo uno a uno con ?knob=.
  const ANTES = {
    // VENTANA DEL 2026-09-01 AL 09-04 (actualizada el 09-04: "suena simplón y las canciones
    // han perdido forma, lo llevo achacando un par de días"). Los knobs de la tanda anterior
    // (r349-r371) salieron de aquí: sus A/B se ganaron hace más de un mes y ya no son
    // sospechosos. Estos son los añadidos GLOBALES —los que tocan a todos los géneros, no a
    // uno— que entraron en esa ventana y siguen encendidos por defecto.
    //
    // Para qué sirve: responder de UNA vez la pregunta grande, "¿es alguno de estos o no?".
    // Si con ?antes=1 vuelve a sonar como antes, la causa está en esta lista y se bisecta
    // encendiendo de uno en uno con ?antes=1&knob=EL_QUE_SEA=true. Si NO cambia nada, la
    // causa está en otro sitio y nos hemos ahorrado media docena de escuchas.

    // Forma y dramaturgia — los primeros sospechosos de "ha perdido forma".
    // (GANCHO_DE_SECCION ya no está aquí: desde el 09-04 nace apagado, tras oírse el bucle.)
    GANCHO_SNAP_ESCALA: false,         // 09-04 · la figura del gancho se cuadra con la escala
    RAMPA_DE_BUILD: false,             // 09-04 · la subida sube
    GESTOS_HIPNOTICOS: false,          // 09-03 · bombo fuera / redoble / tartamudeo (PENDIENTE OÍR)
    TRANSGRESION: false,               // 09-04 · transgresión presupuestada (PENDIENTE OÍR)
    DENSIDAD_ELECTRONICA_EXTRA: false, // 09-02 · más voces en la electrónica

    // Armonía — la tanda de la madrugada del 09-04, la que ya sonó "aplanada" una vez
    CONDUCCION_DE_VOCES: false,        // inversión que menos se mueve
    ACORDES_CLUB_SOSTENIDOS: false,    // acordes sostenidos en house y compañía
    ACORDE_CON_TERCERA: false,         // tercera por grado
    ACORDE_CON_SEPTIMA: false,         // séptima por grado
    PATRON_SIGUE_ACORDE: false,        // el patrón de secuenciador sigue el acorde del compás
    ARMONIA_BANDA_CANONICA: false,     // autoridad armónica única en banda
    AUTODJ_TRANSPONER_EN_MODULACION: false, // transponer los clips futuros al modular

    // Acompañamiento y bajo
    ACOMP_ACOPLADO: false,             // 09-04 · stab/keys de 22 géneros a UNA figura fija
    BASS_IDIOMAS_CLUB: false,          // 09-02 · reparto de idiomas de bajo de club
    BASS_PULSO: false,                 // 09-01
    SWING_POR_TEMPO: false,            // 09-02 · el swing cambia con el tempo
    DOBLE_CEDE_AL_SOLISTA: false,      // 09-01
  };

  function convertir(bruto) {
    if (bruto === 'true') return true;
    if (bruto === 'false') return false;
    if (bruto !== '' && Number.isFinite(Number(bruto))) return Number(bruto);
    return bruto;
  }

  try {
    const consulta = new URLSearchParams(window.location.search || '');
    const aplicados = [];

    if (consulta.get('antes') === '1') {
      for (const nombre of Object.keys(ANTES)) {
        window[nombre] = ANTES[nombre];
        aplicados.push(nombre + '=' + ANTES[nombre]);
      }
    }

    // Los explícitos van DESPUÉS del atajo, así se puede pedir "todo lo de antes menos
    // este" con ?antes=1&knob=RECIPE_FX=true y bisecar sin recargar media docena de veces.
    for (const crudo of consulta.getAll('knob')) {
      const separador = String(crudo).indexOf('=');
      if (separador <= 0) continue;
      const nombre = String(crudo).slice(0, separador).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(nombre)) continue;   // sólo identificadores
      // Sólo pisa interruptores, nunca la máquina (2026-10-16, auditoría §4): un enlace
      // compartido con ?knob=state=x o ?knob=setAutoComposerGenre=1 rompía la app entera.
      // Este archivo carga PRIMERO, así que mirar el tipo no basta (aún no existe nada):
      // la regla es el NOMBRE. Los knobs se escriben en MAYÚSCULAS (comprobado: todos los
      // `window.X === true/false` de src/ lo están, salvo banderas internas __enMinúscula
      // que no son para la URL); y aun así, nunca una función ni un objeto.
      const tipoActual = typeof window[nombre];
      if (!/^_*[A-Z][A-Z0-9_]*$/.test(nombre) || tipoActual === 'function' || (tipoActual === 'object' && window[nombre] !== null)) {
        console.warn('[knobs] ?knob=' + nombre + ' ignorado: no es un interruptor');
        continue;
      }
      window[nombre] = convertir(String(crudo).slice(separador + 1));
      aplicados.push(nombre + '=' + window[nombre]);
    }

    if (aplicados.length) {
      window.__knobsDeUrl = aplicados.slice();
      // console directo: esto tiene que verse aunque el logger no esté listo todavía.
      console.warn('[knobs-url] ' + aplicados.join(' · '));
    }
  } catch (_e) { window.RedDeFallos?.anotar(_e, 'knobs-por-url.js · arranque'); /* nunca impedir el arranque por un parámetro mal escrito */ }
})();
