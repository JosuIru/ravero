/**
 * AUTO-MIGRATED: applyAutoDjSeedMixProfile (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjSeedMixProfile(coreTracks = [], melodicTracks = []) {
    const melodicCount = melodicTracks.length;
    const melodicAttenuation = clamp((melodicCount - 1) * 0.03, 0, 0.1);
    const allTracks = [...coreTracks, ...melodicTracks];
    // VOLÚMENES DE CANAL POR GÉNERO: el seed ponía valores genéricos hardcoded (kick 0.76…)
    // que NO respetaban el balance del género (hardtechno quiere kick 0.98 DOMINANTE) → el kick
    // quedaba por debajo del bass = mezcla descuadrada en un género kick-driven. Ahora los
    // percusivos/bajo se siembran con los channelVols del perfil del género si los tiene; si no,
    // caen a los genéricos de abajo. Coherente con apply-volume-balance (que lerpa al mismo target).
    const _genreTone = (window.AUTO_COMPOSER_TONE_PROFILES || {})[String((window.state || {}).autoComposerGenre || "").toLowerCase()];
    const _gcv = (_genreTone && _genreTone.channelVols) ? _genreTone.channelVols : {};
    const gcvOr = (key, fallback) => (Number.isFinite(Number(_gcv[key])) ? Number(_gcv[key]) : fallback);

    allTracks.forEach((trackId, index) => {
      const channel = state.channels?.[trackId];
      if (!channel) return;
      const id = String(trackId || "").toLowerCase();
      let targetVolume = Number(channel.volume) || 0.68;
      let targetPan = Number(channel.pan) || 0;
      // 7600 → 14000 (2026-09-08, medido publicando el corte real de cada voz de sample:
      // guitarra, rhodes, piano y trompeta salían TODAS a 7600 Hz exactos en pop/rock/jazz/
      // soul; era este defecto, que llega a trigger-one-shot como trackFilter y tapa por igual
      // samples y sintes). Un lowpass de 12 dB/oct a 7,6 kHz va −15 dB a 12 kHz: es el
      // "sordo" de las bandas, y lo que el máster intentaba devolver con shelves. Los techos
      // por banco (metal, cuerda, gaita…) siguen mandando por debajo; esto solo deja de
      // capar lo que no lo pedía. Knob: TECHO_FILTRO_MELODICO_HZ.
      const techoMelodico = Number.isFinite(Number(window.TECHO_FILTRO_MELODICO_HZ)) ? Number(window.TECHO_FILTRO_MELODICO_HZ) : 14000;
      let targetFilter = Number(channel.filterCutoff) || techoMelodico;
  
      if (id === "kick") {
        targetVolume = gcvOr('kick', 0.76);
        targetPan = 0;
        targetFilter = Math.max(2200, targetFilter);
      } else if (id === "snare") {
        targetVolume = gcvOr('snare', 0.7);
        targetPan = -0.02;
        targetFilter = Math.max(3000, targetFilter);
      } else if (id === "hihat") {
        targetVolume = gcvOr('hihat', 0.64);
        targetPan = 0.1;
        targetFilter = Math.max(4600, targetFilter);
      } else if (id === "clap") {
        targetVolume = gcvOr('clap', 0.62);
        targetPan = -0.08;
        targetFilter = Math.max(4200, targetFilter);
      } else if (id === "bass" || id === "808") {
        targetVolume = gcvOr('bass', 0.72);
        targetPan = 0;
        // 2600 → 3400: el ataque de la cuerda del bajo (el click del dedo/púa que lo hace
        // audible en un altavoz pequeño) vive en 2,5-4 kHz; a 2600 se perdía entero.
        targetFilter = Math.max(1400, Math.min(targetFilter, 3400));
      } else if (id.includes("perc")) {
        targetVolume = 0.6;
        targetPan = 0.06;
        targetFilter = Math.max(3400, targetFilter);
      } else if (id.includes("guitar")) {
        const isLeadGuitar = id.includes("lead");
        targetVolume = isLeadGuitar ? 0.8 : 0.76;
        // Guitarra rítmica algo más abierta para ensanchar; el lead queda casi centrado.
        // Escalable/reversible con window.AUTODJ_STEREO_WIDTH (mono-seguro: solo balance L/R).
        const guitarWidthRaw = Number(window.AUTODJ_STEREO_WIDTH);
        const guitarWidth = Number.isFinite(guitarWidthRaw)
          ? clamp(guitarWidthRaw, 0, 1.5)
          : 1.0;
        // EN METAL LAS DOS TOMAS VAN A LOS EXTREMOS (2026-10-30, el usuario: guitarras «flojas» frente a tres grupos de thrash y groove metal
        // de referencia). Separadas con demucs, sus guitarras dan lado/medio 1,06-1,37: una toma a cada lado y nada en medio;
        // la nuestra iba a +0,18 y su doble a −0,5. La rítmica a −0,85 y el doble al otro extremo (dobleDeGuitarra).
        const metalAbierto = !isLeadGuitar && String(state.autoComposerGenre || '').toLowerCase() === 'metal';
        targetPan = isLeadGuitar ? -0.08 : (metalAbierto ? -0.85 : clamp(0.18 * guitarWidth, -0.3, 0.3));
        targetFilter = Math.max(5200, targetFilter);
      } else {
        // Melódicos: el LEAD es la voz protagonista y DEBE sonar por encima del resto.
        // BUG cazado (medido en celta: lead=0.74 < bass=0.8): esta rama IGNORABA los
        // channelVols del género (la de kick/bass sí los respeta vía gcvOr) y clavaba el
        // lead a 0.74 recortado a un techo de 0.78 → el solista quedaba por debajo del
        // bajo en TODOS los géneros con lead protagonista (celta lead=0.98 nunca aplicaba).
        // Ahora cada capa melódica honra su channelVol de género (consistente con el bajo);
        // sin perfil, cae a bases genéricas con el lead arrancando alto a propósito.
        const baseMelodicVolume = id.includes("lead")
          ? gcvOr("lead", 0.9)
          : (id.includes("flute") ? gcvOr("flute", 0.82)
            : (id.includes("pad") ? gcvOr("pad", 0.67)
              : ((id.includes("chord") || id.includes("keys")) ? gcvOr("chords", 0.72)
                : (id.includes("string") ? gcvOr("strings", 0.72)
                  : gcvOr("instrument", 0.74)))));
        // Techo subido de 0.78 a 1.0: un género que quiere el lead dominante ya no queda
        // recortado por debajo del bass. El mínimo 0.64 evita que se hunda.
        targetVolume = clamp(baseMelodicVolume - melodicAttenuation * 0.5, 0.64, 1.0);
        const spreadPos = melodicCount <= 1 ? 0 : (index % Math.max(2, melodicCount));
        const spreadNorm = melodicCount <= 1 ? 0 : (spreadPos / Math.max(1, melodicCount - 1)) * 2 - 1;
        // ANCHURA ESTÉREO: separación L/R entre capas melódicas para una mezcla más ancha/pro.
        // Mono-seguro: solo panea capas melódicas (NUNCA kick/bass/sub/snare, que quedan
        // centrados en sus ramas explícitas). Panear no introduce cancelación de fase en mono;
        // al sumar L+R solo cambia el balance, no se pierde energía como con un widener M/S.
        // Reversible/ajustable con window.AUTODJ_STEREO_WIDTH (1.0 = por defecto, 0 = mono).
        const stereoWidthRaw = Number(window.AUTODJ_STEREO_WIDTH);
        const stereoWidth = Number.isFinite(stereoWidthRaw)
          ? clamp(stereoWidthRaw, 0, 1.5)
          : 1.0;
        // Antes: spreadNorm * 0.16 clamp ±0.22 (estrecho). Ahora base más ancha y escalable.
        targetPan = clamp(spreadNorm * 0.30 * stereoWidth, -0.42, 0.42);
        // Los bajos de synth (bass_synth, bass_mid, reese, sub) caían en este reparto como una capa
        // melódica más y salían descentrados (sonda 2026-09-16: bajo de techno a +0,30). El comentario
        // de arriba promete que el bajo va al centro; aquí se cumple.
        if (/^(bass|sub|reese)/.test(id)) targetPan = 0;
        targetFilter = Math.max(2400, targetFilter);
      }
  
      // El perfil de siembra da valores INICIALES, no manda sobre la mezcla viva:
      // corría en CADA resiembra y re-imponía el volumen (lead a 0.8) PISANDO la
      // orquestación por sección y los ajustes del usuario ("le bajo el volumen y
      // no afecta a lo que suena" — cazado con un spy: este setTrackVolume reponía
      // 0.8 una y otra vez). Si el track lo gestiona SectionOrchestration y ya
      // tiene volumen vivo, se respeta; pan/filtro sí se siembran (no los toca la
      // orquestación). Forzar el comportamiento previo: AUTODJ_SEED_MIX_FORCE=true.
      // "lead"/"pad"/"melody"/"instrument"/"arp" FALTABAN: el seed re-imponía su
      // volumen (lead→0.695) en cada resiembra PISANDO los channelVols del género y
      // los ajustes ("no oigo el arpa" en ingravidez — cazado con spy de setter:
      // applyAutoDjSeedMixProfile reescribía channels.lead.volume cada pocos compases).
      const orchestratedTrackIds = new Set([
        "drums", "bass", "guitar_rhythm", "guitar_rhythm2", "guitar_lead",
        "keys", "brass", "strings", "synth_pad", "chords",
        "lead", "pad", "melody", "instrument", "arp",
        // 2026-07-09 "las pistas suben y bajan de volumen": synth_stab NO estaba
        // aquí → cada resiembra (2 compases) el seed re-imponía su volumen mientras
        // la respiración por fase lo movía = DIENTES DE SIERRA medidos (0.74↔0.79
        // alternando cada compás en techno). flute/perc: misma clase (gobernadas
        // por el conjunto celta / el clang industrial).
        "synth_stab", "flute", "perc",
        // Auditoría 07-29: la PERCUSIÓN faltaba — kick/snare/hihat/clap/808 se
        // re-imponían en cada resiembra (~2 compases en radio) pisando la mezcla viva:
        // la misma clase de bug ya cazada con spy para lead/arp, sin arreglar para
        // drums. La familia del bajo (sub/reese/bass_synth), ídem.
        "kick", "snare", "hihat", "clap", "808", "tom", "cymbal", "crash", "ride",
        "sub", "reese", "bass_synth",
        // 2026-10-05 (usuario: «cada vez más denso»): la CAMA y la capa media del bajo faltaban. Cazado con un espía
        // de setChannelVolume en techno: esta siembra ponía `texture` a 0,64 seis veces en 40 s, contra el 0,14 que
        // su perfil decidió a oído el 09-17 («la cama sonaba 10 dB por encima del bombo»); bass_mid, igual. La
        // música salía 4-12 dB por encima de la batería a la salida de los buses.
        "texture", "bass_mid",
        // Y con la canción asentada, medido en 18 géneros (mismo espía, 30 s por género): el órgano y los vientos de
        // clásica y orquestal (×6 y ×4 en 30 s), las cuerdas de acústico (×5) y el reese de dnb (×2) seguían
        // re-impuestos. Son las mismas pistas que la orquestación por sección y el balance por rol ya gobiernan.
        "organ", "winds", "reese",
        // El ney del árabe (2026-12-28, medido en shaabi: fader a 0,87 en todas las secciones, 2-3,4 dB sobre el solista
        // cuando solo contesta). Su nivel por sección lo pone arabic-rhythms.js y la resiembra lo borraba.
        "ney",
      ]);
      // SILENCIO DELIBERADO ≠ CANAL SIN ESTRENAR (2026-07-25). La condición
      // `volume > 0.01` protegía la mezcla viva pero confundía las dos cosas: un canal que
      // SectionOrchestration acaba de poner a 0 porque su rol no toca en esta sección
      // parecía "aún sin volumen" y la siembra se lo devolvía. Resultado medido en rock:
      // keys y synth_pad PARPADEANDO (la orquestación los deja a 0 en las 31 fronteras de
      // sección; la resiembra los levantaba 1-2 compases hasta el siguiente corte).
      // El sello lo pone run-bar.js al aplicar la orquestación y lleva el género dentro,
      // así que al cambiar de género caduca solo y la siembra recupera el mando.
      const generoActual = String((window.state || {}).autoComposerGenre || "");
      const volumenLoMandaLaSeccion = channel.__seccionGobiernaVolumen === generoActual;
      // SELLO DE SILENCIO INTENCIONAL (censo de pausas 2026-07-31): el sello de sección
      // solo protegía a la BANDA — los ceros del arco étnico, de las dinámicas de
      // flamenco/balkan/arabic y del Director Musical caían en `volume > 0.01 === false`
      // y la siembra los resucitaba cada ~2 compases (el mismo parpadeo medido en rock,
      // por otra puerta). Un silencio sellado no se resiembra, venga de quien venga.
      const silencioSellado = (typeof window.isChannelSilencioIntencional === "function")
        && window.isChannelSilencioIntencional(trackId);
      // EL FADER QUE TOCÓ EL USUARIO NO SE PISA (2026-08-30, oído: "se oye muy poco, me
      // obliga a subirlo a mano, y entonces se sube de golpe y molesta un montón").
      // Esta siembra re-impone su perfil en CADA resiembra —cada ~2 compases— y escribe
      // `channel.volume` A PELO, saltándose setChannelVolume: o sea que se salta el respeto
      // al ajuste manual (isChannelVolumeUserHeld, 240 s) Y el limitador de pendiente. De los
      // cuatro escritores de faders, apply-volume-balance y run-bar sí lo respetan; éste no.
      // Resultado para el oído: el usuario sube la pista, la siembra la vuelve a bajar a los
      // dos compases, él la sube otra vez… y cuando entra el clímax, su ajuste manual y la
      // subida del arco se suman en un salto brutal.
      const faderDelUsuario = (typeof window.isChannelVolumeUserHeld === "function")
        && window.isChannelVolumeUserHeld(trackId);
      // EL DIRECTOR MANDA (2026-10-08, espía de setChannelVolume en trance): sin esto la resiembra subía el arp a 0,79
      // cada dos compases y el director lo devolvía a su nivel de intro (0,22) — con el limitador de pendiente, el arp
      // quedaba por encima de lo que el director pide. Si el director tiene papel para la pista en esta fase, la
      // siembra no le toca el volumen. Knob: window.SIEMBRA_CEDE_AL_DIRECTOR = false.
      // Solo las pistas que el bucle del director RECORRE (MELODIC_BREATHE_TRACKS de run-bar.js): las que tienen papel pero
      // no están ahí (guitarras, texture, organ, reese) se quedarían sin nadie que les ponga volumen.
      const estadoDeLaCancion = window.state || {};
      const directorTienePapel = window.SIEMBRA_CEDE_AL_DIRECTOR !== false && typeof window.DirectorMusical?.volObjetivo === "function"
        && /^(lead|melody|pad|synth_pad|arp|synth_stab|chords|keys|strings|brass|flute|instrument)$/.test(String(trackId || ""))
        && Number.isFinite(window.DirectorMusical.volObjetivo(String(estadoDeLaCancion.autoComposerGenre || "").toLowerCase(), String(estadoDeLaCancion.autoComposerMacroPhase || ""), trackId));
      const skipVolume = Boolean(silencioSellado)
          || Boolean(faderDelUsuario)
          || directorTienePapel
          || (orchestratedTrackIds.has(trackId)
            && (Number(channel.volume) > 0.01 || volumenLoMandaLaSeccion));
      if (!skipVolume) {
        channel.volume = clamp(targetVolume, 0, 1);
        if (typeof setTrackVolume === "function") setTrackVolume(trackId, channel.volume);
      }
      // El PAN del usuario manda (auditoría 07-29): esto reescribía channel.pan en CADA
      // resiembra, así que un paneo puesto a mano en el mixer revertía a los pocos
      // segundos. La siembra solo re-escribe si el pan vigente sigue siendo EL SUYO
      // (sello __panDeSiembra); si alguien lo movió desde fuera, se respeta. Mismo
      // principio y mismo knob de forzado que el volumen (AUTODJ_SEED_MIX_FORCE).
      const panVigente = Number(channel.pan) || 0;
      const panSigueSiendoDeLaSiembra = channel.__panDeSiembra === undefined
        || Math.abs(panVigente - Number(channel.__panDeSiembra)) < 0.001;
      const escribirPan = panSigueSiendoDeLaSiembra;
      if (escribirPan) {
        channel.pan = clamp(targetPan, -1, 1);
        channel.__panDeSiembra = channel.pan;
      }
      channel.filterCutoff = clamp(targetFilter, 120, 16000);
      // NO desmutear: mismo principio que skipVolume (la siembra da valores
      // INICIALES, no manda sobre la mezcla viva). Esto corría en CADA resiembra
      // con clips nuevos (cada 2 compases) y revertía el mute del mixer a los
      // pocos segundos de ponerse — cazado por validate:audibility ("suelo
      // contaminado" en techno: −11 dB con todo muteado; medido en vivo: 8
      // canales desmuteados y el re-mute revertido antes de 2.5s). El mute del
      // usuario/mixer MANDA (igual que en track-step-trigger). Los canales
      // nuevos ya nacen muted:false al crearse. Volver al comportamiento
      // previo: AUTODJ_SEED_UNMUTE=true.
      if (escribirPan && typeof setTrackPan === "function") setTrackPan(trackId, channel.pan);
      else if (typeof syncTrackMixUi === "function") syncTrackMixUi(trackId);
    });
  }

  window.applyAutoDjSeedMixProfile = applyAutoDjSeedMixProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjSeedMixProfile cargado');
})();
