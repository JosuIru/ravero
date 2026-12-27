/**
 * ============================================================================
 * ARRANGEMENT CONTEXT MENU MODULE
 * Menu contextual de clips y funciones relacionadas
 * ============================================================================
 */

(function() {
  'use strict';

  // Dependencias
  const getState = () => window._arrangementState || {};

  // ============================================
  // SHOW CLIP CONTEXT MENU
  // ============================================

  function showClipContextMenu(clipId, positionX, positionY) {
    const existingMenu = document.getElementById("clipContextMenu");
    if (existingMenu) existingMenu.remove();

    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    const { arrangementState } = getState();
    if (!arrangementState) return;

    const menuElement = document.createElement("div");
    menuElement.id = "clipContextMenu";
    menuElement.className = "context-menu glass";
    menuElement.style.left = `${positionX}px`;
    menuElement.style.top = `${positionY}px`;

    const isAudioClip = clip.type === 'audio' || clip.audioId;
    const clipTypeName = isAudioClip ? 'Audio' : 'Patron';

    const hasMultipleSelection = arrangementState.selectedClipIds && arrangementState.selectedClipIds.length > 1;
    const hasAdjacentClip = findAdjacentClip(clipId) !== null;

    // FICHA Y PROPIEDAD DEL CLIP GENERADO (2026-08-28). La traza de composición
    // (generador, rol, género, sección, acorde, escala) se escribía desde hacía meses y
    // solo la leían las auditorías: aquí es donde le sirve a quien está editando. Y las
    // acciones de propiedad son las que hacen que editar sea seguro — sin un "bloquear"
    // visible, el usuario no tiene forma de saber qué clips puede tocar el Auto DJ.
    const propiedad = window.ClipOwnership;
    const esDelMotor = Boolean(propiedad && propiedad.esClipDelMotor(clip));
    const estadoDelClip = propiedad ? propiedad.estadoDeEdicion(clip) : 'live';
    const trazaDelClip = window.AutoDJCompositionTrace?.getTraceForClip
      ? window.AutoDJCompositionTrace.getTraceForClip(clip)
      : null;
    const accionesDePropiedad = !esDelMotor ? [] : [
      { label: `ℹ️ ${describirClipGenerado(trazaDelClip, estadoDelClip)}`, action: () => mostrarFichaDelClip(clip, trazaDelClip, estadoDelClip) },
      { label: "📌 Quedármelo (el Auto DJ deja de reescribirlo)",
        action: () => cambiarPropiedadDelClip(clipId, 'captured'), hidden: estadoDelClip !== 'live' },
      { label: "🔒 Bloquear", action: () => cambiarPropiedadDelClip(clipId, 'locked'), hidden: estadoDelClip === 'locked' },
      { label: "♻️ Devolver al Auto DJ", action: () => cambiarPropiedadDelClip(clipId, 'live'), hidden: estadoDelClip === 'live' },
      { label: "🎲 Regenerar ▸", submenu: [
        { label: "Otra variación", action: () => regenerarYAvisar(clipId, 'otra') },
        { label: "Más simple", action: () => regenerarYAvisar(clipId, 'simple') },
        { label: "Más intenso", action: () => regenerarYAvisar(clipId, 'intenso') },
        { label: "Respetar el ritmo (otras notas)", action: () => regenerarYAvisar(clipId, 'ritmo') },
        { label: "Respetar las notas (otro ritmo)", action: () => regenerarYAvisar(clipId, 'melodia') },
      ], hidden: isAudioClip },
      { label: `↩️ Volver a la versión anterior (${clip.__versionesDeNotas?.length || 0})`,
        action: () => deshacerYAvisar(clipId), hidden: !(clip.__versionesDeNotas?.length) },
      { divider: true },
    ];

    const menuActions = [
      ...accionesDePropiedad,
      // FIX: el item principal llamaba a window.openClipPatternEditor, que NO EXISTE
      // (no-op silencioso). La función real es openPatternEditorForClip(clipId)
      // (clip-queries.js) → abre el clip en el Piano Roll. Mismo bug estaba en el
      // doble-clic (ui-tracks) y el atajo (keyboard-shortcuts); un alias global lo cubre.
      { label: `✏️ Editar ${clipTypeName}`, action: () => safeCall(window.openPatternEditorForClip, clipId), highlight: true },
      { label: "🎹 Abrir en Piano Roll", action: () => openClipInPianoRoll(clip), hidden: isAudioClip },
      { label: "🎸 Cambiar Instrumento", action: () => safeCall(window.showClipInstrumentModal, clipId), hidden: isAudioClip },
      // Automation: el #automationPanel "legacy" no existe, pero el panel REAL vive en el
      // PanelDock (botón data-panel="automation"). Antes la opción llamaba a
      // window.openAutomationLane (inexistente) → no-op. Ahora abre el panel del dock.
      { label: "📊 Editar Automation", action: () => { try { if (window.PanelDock) window.PanelDock.openPanel('automation'); } catch (e) { window.RedDeFallos?.anotar(e, 'context-menu.js · action'); } },
        hidden: !(window.PanelDock && document.querySelector('.panel-dock-btn[data-panel="automation"]')) },
      { divider: true },
      { label: "📋 Duplicar", action: () => safeCall(window.duplicateClip, clipId) },
      { label: "📋 Duplicar a siguiente bar", action: () => duplicateClipToNextBar(clipId) },
      { label: clip.muted ? "🔊 Activar sonido" : "🔇 Silenciar", action: () => safeCall(window.toggleClipMute, clipId) },
      { divider: true },
      { label: "➕ Extender +1 bar", action: () => safeCall(window.resizeClip, clipId, clip.durationBars + 1) },
      { label: "➖ Acortar -1 bar", action: () => safeCall(window.resizeClip, clipId, Math.max(1, clip.durationBars - 1)) },
      { label: "📐 Ajustar a loop", action: () => fitClipToLoop(clipId) },
      { divider: true },
      { label: "✂️ Dividir clip...", action: () => promptSplitClip(clipId, clip.durationBars), hidden: clip.durationBars < 2 },
      { label: "🔗 Fusionar con siguiente", action: () => mergeWithNextClip(clipId), hidden: !hasAdjacentClip },
      { label: "🔗 Fusionar seleccion", action: () => safeCall(window.mergeClips, arrangementState.selectedClipIds), hidden: !hasMultipleSelection },
      { label: "⏪ Fade In...", action: () => promptFadeIn(clipId), hidden: isAudioClip },
      { label: "⏩ Fade Out...", action: () => promptFadeOut(clipId), hidden: isAudioClip },
      { label: "🔊 Ganancia...", action: () => promptClipGain(clipId) },
      { divider: true, hidden: isAudioClip },
      { label: "🎼 Transponer...", action: () => promptTransposeClip(clipId), hidden: isAudioClip },
      { label: "🎯 Cuantizar ▸", submenu: [
        { label: "1/4 (Negra)", action: () => safeCall(window.quantizeClip, clipId, 4) },
        { label: "1/8 (Corchea)", action: () => safeCall(window.quantizeClip, clipId, 8) },
        { label: "1/16 (Semicorchea)", action: () => safeCall(window.quantizeClip, clipId, 16) },
      ], hidden: isAudioClip },
      { label: "🔄 Invertir (Reversa)", action: () => safeCall(window.reverseClip, clipId), hidden: isAudioClip },
      { label: "🔁 Loop contenido ▸", submenu: [
        { label: "2x", action: () => safeCall(window.loopClipContent, clipId, 2) },
        { label: "4x", action: () => safeCall(window.loopClipContent, clipId, 4) },
        { label: "8x", action: () => safeCall(window.loopClipContent, clipId, 8) },
      ], hidden: isAudioClip },
      { divider: true, hidden: isAudioClip },
      { label: "❄️ Freeze/Bounce", action: () => freezeClip(clipId), hidden: !isAudioClip },
      { label: "⏱️ Flex Time", action: () => openFlexTime(clipId), hidden: !isAudioClip || typeof window.openFlexTimeEditor !== 'function' },
      { label: "🎵 Detectar Tempo", action: () => detectClipTempo(clipId), hidden: !isAudioClip },
      { divider: true, hidden: !isAudioClip },
      { label: "🗑️ Eliminar", action: () => safeCall(window.removeClip, clipId), danger: true },
    ].filter(item => !item.hidden);

    menuActions.forEach((item) => {
      if (item.divider) {
        const dividerElement = document.createElement("div");
        dividerElement.className = "context-menu-divider";
        menuElement.appendChild(dividerElement);
      } else if (item.submenu) {
        const submenuContainer = document.createElement("div");
        submenuContainer.className = "context-menu-submenu-container";

        const menuOption = document.createElement("button");
        menuOption.className = "context-menu-item has-submenu";
        menuOption.textContent = item.label;
        submenuContainer.appendChild(menuOption);

        const submenuElement = document.createElement("div");
        submenuElement.className = "context-menu-submenu glass";

        item.submenu.forEach(subItem => {
          const subOption = document.createElement("button");
          subOption.className = "context-menu-item";
          subOption.textContent = subItem.label;
          subOption.addEventListener("click", () => {
            subItem.action();
            menuElement.remove();
          });
          submenuElement.appendChild(subOption);
        });

        submenuContainer.appendChild(submenuElement);
        menuElement.appendChild(submenuContainer);
      } else {
        const menuOption = document.createElement("button");
        const classNames = ['context-menu-item'];
        if (item.danger) classNames.push('danger');
        if (item.highlight) classNames.push('highlight');
        menuOption.className = classNames.join(' ');
        menuOption.textContent = item.label;
        menuOption.addEventListener("click", () => {
          item.action();
          menuElement.remove();
        });
        menuElement.appendChild(menuOption);
      }
    });

    document.body.appendChild(menuElement);

    const closeHandler = (event) => {
      if (!menuElement.contains(event.target)) {
        menuElement.remove();
        document.removeEventListener("click", closeHandler);
      }
    };
    setTimeout(() => document.addEventListener("click", closeHandler), 10);
  }

  // ============================================
  // HELPER FUNCTIONS
  // ============================================

  const ETIQUETA_DE_ESTADO = {
    live: 'en vivo',
    captured: 'capturado',
    locked: 'bloqueado',
    regenerable: 'regenerable',
  };

  /** Una línea con lo que de verdad identifica al clip: quién lo escribió y para qué. */
  function describirClipGenerado(traza, estado) {
    const partes = [];
    if (traza?.role) partes.push(traza.role);
    if (traza?.generator) partes.push(traza.generator);
    if (traza?.genre) partes.push(traza.genre);
    if (traza?.section) partes.push(traza.section);
    if (partes.length === 0) partes.push('Auto DJ');
    return `${partes.join(' · ')} — ${ETIQUETA_DE_ESTADO[estado] || estado}`;
  }

  function mostrarFichaDelClip(clip, traza, estado) {
    const lineas = [
      `Pista: ${clip.trackId}`,
      `Estado: ${ETIQUETA_DE_ESTADO[estado] || estado}`,
      `Compases: ${clip.startBar} → ${clip.startBar + (clip.durationBars || 1)}`,
    ];
    if (clip.instrument) lineas.push(`Instrumento: ${clip.instrument}`);
    if (traza) {
      lineas.push(`Generador: ${traza.generator}`, `Rol: ${traza.role}`, `Género: ${traza.genre}`,
        `Sección: ${traza.section}`);
      if (traza.chordSymbol) lineas.push(`Acorde: ${traza.chordSymbol}`);
      if (traza.scale) lineas.push(`Escala: ${traza.scale}`);
      lineas.push(`Notas: ${traza.noteCount}`);
    } else {
      lineas.push('Sin traza de composición (clip anterior al registro o escrito fuera del Auto DJ).');
    }
    if (clip.__mezclaCapturada) {
      lineas.push(`Mezcla congelada: volumen ${clip.__mezclaCapturada.volumen}`);
    }
    // La consola es el sitio honesto para una ficha de 10 líneas: un toast la truncaría.
    console.log(`[Clip ${clip.id}]\n  ` + lineas.join('\n  '));
    safeCall(window.showToast, describirClipGenerado(traza, estado) + ' — ficha completa en consola', { severity: 'info' });
  }

  function regenerarYAvisar(clipId, modo) {
    const resultado = safeCall(window.regenerarClipDelMotor, clipId, { modo });
    if (!resultado) return;
    // El informe dice qué pasó de verdad, incluido "no escribió nada y restauré": un
    // toast de éxito sobre un clip que no cambió es justo lo que no queremos.
    safeCall(window.showToast,
      resultado.ok
        ? `${resultado.trackId}: ${resultado.notasAntes} → ${resultado.notasDespues} notas (${modo})`
        : resultado.error,
      { severity: resultado.ok ? 'info' : 'warning' });
  }

  function deshacerYAvisar(clipId) {
    const resultado = safeCall(window.deshacerRegeneracionDeClip, clipId);
    if (!resultado) return;
    safeCall(window.showToast,
      resultado.ok ? `Versión anterior restaurada (${resultado.notas} notas)` : resultado.error,
      { severity: resultado.ok ? 'info' : 'warning' });
  }

  function cambiarPropiedadDelClip(clipId, estadoNuevo) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !window.ClipOwnership) return;
    if (estadoNuevo === 'live') {
      // Devolverlo al motor: se le quita también el sello de edición manual del piano
      // roll, o el refresh seguiría respetándolo y el clip quedaría en tierra de nadie.
      clip.editState = 'live';
      const midiClip = safeCall(window.getMidiClip, clip.midiClipId);
      if (midiClip) delete midiClip.__edicionManual;
    } else if (estadoNuevo === 'locked') {
      window.ClipOwnership.marcarComoBloqueado(clip);
    } else {
      window.ClipOwnership.marcarComoCapturado(clip);
    }
    safeCall(window.updateArrangementUI);
    safeCall(window.saveArrangementToStorage);
    safeCall(window.showToast, `Clip ${ETIQUETA_DE_ESTADO[estadoNuevo] || estadoNuevo}`, { severity: 'info' });
  }

  function findAdjacentClip(clipId) {
    const { arrangementState } = getState();
    if (!arrangementState) return null;

    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return null;

    const clipEnd = clip.startBar + clip.durationBars;
    return arrangementState.clips.find(c =>
      c.id !== clipId &&
      c.trackId === clip.trackId &&
      Math.abs(c.startBar - clipEnd) < 0.1
    );
  }

  function mergeWithNextClip(clipId) {
    const adjacent = findAdjacentClip(clipId);
    if (!adjacent) {
      safeCall(window.showToast, "No hay clip adyacente para fusionar", { severity: "warning" });
      return;
    }
    safeCall(window.mergeClips, [clipId, adjacent.id]);
  }

  function openClipInPianoRoll(clip) {
    if (!clip) return;

    if (typeof window.openPianoRoll === 'function') {
      const midiClipId = safeCall(window.ensureMidiClipFromArrangementClip, clip);
      if (!midiClipId) {
        safeCall(window.showToast, 'No se pudo abrir clip MIDI para esta pista', { severity: 'warning' });
        return;
      }
      window.openPianoRoll(midiClipId);
    } else {
      safeCall(window.showToast, 'Piano Roll no disponible', { severity: 'warning' });
    }
  }

  function openClipAutomation(clip) {
    if (!clip) return;
    safeCall(window.openAutomationLane, clip.trackId);
  }

  function duplicateClipToNextBar(clipId) {
    const { arrangementState } = getState();
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !arrangementState) return;

    const nextBar = clip.startBar + clip.durationBars;
    if (nextBar + clip.durationBars <= arrangementState.length) {
      const newClip = safeCall(window.addClip, clip.trackId, clip.patternId, nextBar, clip.durationBars);
      if (newClip) {
        // DUPLICADO COMPLETO (auditoría 2026-07-08): esta versión (la que GANA por
        // orden de carga) creaba el clip pelado — sin color, sin midiNotes legacy y
        // sin clonar el midiClip moderno → "duplico un clip y pierde las notas".
        // La copia pisada de clips-operations sí copiaba color/midiNotes; se trae
        // aquí ese comportamiento y ADEMÁS se clona el midiClip (contenido propio:
        // editar el duplicado no debe tocar el original).
        newClip.color = clip.color;
        newClip.midiNotes = clip.midiNotes ? [...clip.midiNotes] : undefined;
        if (clip.midiClipId && typeof window.getMidiClip === 'function' && window.midiClips) {
          const midiOrigen = window.getMidiClip(clip.midiClipId);
          if (midiOrigen) {
            const midiClon = JSON.parse(JSON.stringify(midiOrigen));
            midiClon.id = (crypto.randomUUID?.() || `midi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
            midiClon.modifiedAt = Date.now();
            // arrangementClipId: la cosecha de midiClips huérfanos gobierna por
            // esta marca — sin ella el clon quedaría fuera del reaping.
            midiClon.arrangementClipId = newClip.id;
            window.midiClips[midiClon.id] = midiClon;
            newClip.midiClipId = midiClon.id;
          }
        }
        safeCall(window.selectClip, newClip.id);
        safeCall(window.showToast, `Clip duplicado en bar ${nextBar + 1}`, { severity: 'success' });
      }
    } else {
      safeCall(window.showToast, 'No hay espacio para duplicar', { severity: 'warning' });
    }
  }

  function fitClipToLoop(clipId) {
    const { arrangementState } = getState();
    const clip = safeCall(window.getClipById, clipId);
    if (!clip || !arrangementState) return;

    const loopLength = arrangementState.loopEnd - arrangementState.loopStart;
    if (loopLength > 0) {
      safeCall(window.moveClip, clipId, arrangementState.loopStart, clip.trackId);
      safeCall(window.resizeClip, clipId, loopLength);
      safeCall(window.showToast, `Clip ajustado al loop (${loopLength} bars)`, { severity: 'success' });
    }
  }

  function freezeClip(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    if (typeof window.freezeTrack === 'function') {
      // freezeTrack congela la PISTA ENTERA (todos sus clips), no solo este clip: los
      // args startBar/durationBars se pasaban pero la función los IGNORA → daba la falsa
      // impresión de un freeze por rango. Se pasan solo el trackId para reflejar lo real.
      // NOTA: el feature está incompleto — renderiza un buffer offline que nunca se
      // reproduce (state.frozenTracks no se lee en el path de audio); hoy el efecto es
      // solo visual (clase CSS 'frozen'). Ver freezeTrack en app.js.
      window.freezeTrack(clip.trackId);
    } else {
      safeCall(window.showToast, `Freeze: renderizando ${clip.trackId}...`, { severity: 'info' });
      clip.frozen = true;
      safeCall(window.updateArrangementTracks);
    }
  }

  function openFlexTime(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;
    safeCall(window.openFlexTimeEditor, clipId);
  }

  async function detectClipTempo(clipId) {
    const clip = safeCall(window.getClipById, clipId);
    if (!clip) return;

    if (typeof window.detectTempo === 'function') {
      try {
        const sourceId = clip.id || clip.audioId || clip.audioClipId || clipId;
        const result = await window.detectTempo(sourceId || clip);
        const detectedBpm = Number(result?.bpm);
        if (Number.isFinite(detectedBpm) && detectedBpm > 0) {
          clip.detectedBpm = detectedBpm;
          safeCall(window.showToast, `Tempo detectado: ${detectedBpm.toFixed(1)} BPM`, { severity: 'success' });
        } else {
          safeCall(window.showToast, 'No se pudo detectar tempo (audio no disponible en memoria)', { severity: 'warning' });
        }
      } catch (error) {
        console.warn('[TempoDetection] Error detectando tempo del clip:', error);
        safeCall(window.showToast, 'Error al detectar tempo del clip', { severity: 'warning' });
      }
    } else {
      safeCall(window.showToast, 'Deteccion de tempo: analizando...', { severity: 'info' });
    }
  }

  // ============================================
  // INPUT DIALOGS — modal propio (antes prompt() NATIVO del navegador, feo y bloqueante;
  // queja del usuario "no abren el modal correspondiente"). Helper ligero con campo
  // numérico, Enter=Aceptar, Esc/clic-fuera=Cancelar, foco automático.
  // ============================================

  function showClipInputModal(opts, onConfirm) {
    const { title, label, value, min, max, step, integer, hint } = opts || {};
    // cerrar uno previo si quedó abierto
    const prev = document.getElementById('clipInputModal');
    if (prev) prev.remove();
    const overlay = document.createElement('div');
    overlay.id = 'clipInputModal';
    overlay.className = 'clip-input-modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10001;display:flex;align-items:center;justify-content:center;';
    const minAttr = (min !== undefined && min !== null) ? `min="${min}"` : '';
    const maxAttr = (max !== undefined && max !== null) ? `max="${max}"` : '';
    overlay.innerHTML = `
      <div class="clip-input-modal glass" style="background:var(--surface,#1a1a2e);border-radius:12px;padding:20px;min-width:300px;box-shadow:0 12px 48px rgba(0,0,0,0.55);">
        <h4 style="margin:0 0 12px;color:#fff;font-size:1.05rem;">${title || ''}</h4>
        <label style="display:block;color:#bbb;font-size:.82rem;margin-bottom:6px;">${label || ''}</label>
        <input type="number" class="cim-input" value="${value}" ${minAttr} ${maxAttr} step="${step || 'any'}"
          style="width:100%;box-sizing:border-box;padding:9px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:rgba(0,0,0,0.3);color:#fff;font-size:1rem;">
        ${hint ? `<p style="color:var(--muted,#9aa);font-size:.72rem;margin:6px 0 0;">${hint}</p>` : ''}
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px;">
          <button class="btn btn-small cim-cancel">Cancelar</button>
          <button class="btn btn-small cim-ok" style="background:var(--accent,#9affe4);color:#000;">Aceptar</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    const input = overlay.querySelector('.cim-input');
    const close = () => overlay.remove();
    const confirm = () => {
      const num = integer ? parseInt(input.value, 10) : parseFloat(input.value);
      close();
      if (!isNaN(num) && typeof onConfirm === 'function') onConfirm(num);
    };
    overlay.querySelector('.cim-ok').addEventListener('click', confirm);
    overlay.querySelector('.cim-cancel').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); confirm(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    setTimeout(() => { try { input.focus(); input.select(); } catch (e) { window.RedDeFallos?.anotar(e, 'context-menu.js · showClipInputModal'); } }, 30);
  }

  function promptSplitClip(clipId, maxBars) {
    showClipInputModal(
      { title: '✂️ Dividir clip', label: `Bar de división`, value: Math.floor(maxBars / 2), min: 1, max: maxBars - 1, step: 1, integer: true, hint: `Entre 1 y ${maxBars - 1}` },
      (bar) => { if (bar > 0 && bar < maxBars) safeCall(window.splitClip, clipId, bar); }
    );
  }

  function promptFadeIn(clipId) {
    showClipInputModal(
      { title: '⏪ Fade In', label: 'Duración (segundos)', value: 0.5, min: 0, max: 2, step: 0.1, hint: '0 – 2 s' },
      (time) => safeCall(window.setClipFadeIn, clipId, time)
    );
  }

  function promptFadeOut(clipId) {
    showClipInputModal(
      { title: '⏩ Fade Out', label: 'Duración (segundos)', value: 0.5, min: 0, max: 2, step: 0.1, hint: '0 – 2 s' },
      (time) => safeCall(window.setClipFadeOut, clipId, time)
    );
  }

  function promptClipGain(clipId) {
    showClipInputModal(
      { title: '🔊 Ganancia del clip', label: 'Ganancia', value: 1.0, min: 0, max: 2, step: 0.05, hint: '1.0 = normal · 0 – 2' },
      (gain) => safeCall(window.setClipGain, clipId, gain)
    );
  }

  function promptTransposeClip(clipId) {
    showClipInputModal(
      { title: '🎼 Transponer', label: 'Semitonos', value: 0, min: -24, max: 24, step: 1, integer: true, hint: '-24 a +24' },
      (st) => safeCall(window.transposeClip, clipId, st)
    );
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const ContextMenuModule = {
    showClipContextMenu,
    findAdjacentClip,
    mergeWithNextClip,
    openClipInPianoRoll,
    openClipAutomation,
    duplicateClipToNextBar,
    fitClipToLoop,
    freezeClip,
    openFlexTime,
    detectClipTempo,
    promptSplitClip,
    promptFadeIn,
    promptFadeOut,
    promptClipGain,
    promptTransposeClip,
  };

  // Export interno
  window._arrangementContextMenu = ContextMenuModule;

  // Exports publicos
  window.showClipContextMenu = showClipContextMenu;
  window.findAdjacentClip = findAdjacentClip;
  window.mergeWithNextClip = mergeWithNextClip;
  window.openClipInPianoRoll = openClipInPianoRoll;
  window.openClipAutomation = openClipAutomation;
  window.duplicateClipToNextBar = duplicateClipToNextBar;
  window.fitClipToLoop = fitClipToLoop;
  window.freezeClip = freezeClip;
  window.openFlexTime = openFlexTime;
  window.detectClipTempo = detectClipTempo;
  window.promptSplitClip = promptSplitClip;
  window.promptFadeIn = promptFadeIn;
  window.promptFadeOut = promptFadeOut;
  window.promptClipGain = promptClipGain;
  window.promptTransposeClip = promptTransposeClip;

  console.log('[ArrangementContextMenu] Modulo cargado');

})();
