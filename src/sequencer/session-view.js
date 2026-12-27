/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Session View                        ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Vista de sesión estilo Ableton con:                                     ║
 * ║  - Grid de clips: tracks (vertical) x escenas (horizontal)              ║
 * ║  - Launch individual o por escena                                        ║
 * ║  - Quantización de launch                                                ║
 * ║  - Follow actions                                                        ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const LAUNCH_QUANTIZE = {
    IMMEDIATE: 0,
    QUARTER: 0.25,
    HALF: 0.5,
    BAR: 1,
    TWO_BARS: 2,
    FOUR_BARS: 4
  };

  const FOLLOW_ACTIONS = {
    NONE: 'none',
    STOP: 'stop',
    NEXT: 'next',
    PREVIOUS: 'previous',
    FIRST: 'first',
    LAST: 'last',
    RANDOM: 'random',
    RANDOM_OTHER: 'random_other'
  };

  const CLIP_STATES = {
    STOPPED: 'stopped',
    PLAYING: 'playing',
    QUEUED: 'queued',
    RECORDING: 'recording'
  };

  // ============================================
  // CLASE: SessionClip
  // ============================================

  class SessionClip {
    constructor(options = {}) {
      this.id = options.id || `clip_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      this.name = options.name || '';
      this.color = options.color || '#00ffaa';

      // Posición en la grid
      this.trackIndex = options.trackIndex || 0;
      this.sceneIndex = options.sceneIndex || 0;

      // Estado
      this.state = CLIP_STATES.STOPPED;

      // Contenido (pattern o audio)
      this.type = options.type || 'pattern'; // 'pattern' o 'audio'
      this.patternId = options.patternId || null;
      this.audioClipId = options.audioClipId || null;

      // Configuración de loop
      this.loopEnabled = options.loopEnabled !== false;
      this.loopStart = options.loopStart || 0;
      this.loopEnd = options.loopEnd || null;

      // Follow action
      this.followAction = options.followAction || FOLLOW_ACTIONS.NONE;
      this.followActionTime = options.followActionTime || 1; // En bars
      this.followActionChance = options.followActionChance || 100; // Porcentaje

      // Legato (continuar desde posición actual)
      this.legato = options.legato || false;
    }

    toJSON() {
      return {
        id: this.id,
        name: this.name,
        color: this.color,
        trackIndex: this.trackIndex,
        sceneIndex: this.sceneIndex,
        type: this.type,
        patternId: this.patternId,
        audioClipId: this.audioClipId,
        loopEnabled: this.loopEnabled,
        loopStart: this.loopStart,
        loopEnd: this.loopEnd,
        followAction: this.followAction,
        followActionTime: this.followActionTime,
        followActionChance: this.followActionChance,
        legato: this.legato
      };
    }
  }

  // ============================================
  // CLASE: Scene
  // ============================================

  class Scene {
    constructor(index, options = {}) {
      this.id = options.id || `scene_${index}`;
      this.index = index;
      this.name = options.name || `Scene ${index + 1}`;
      this.tempo = options.tempo || null; // null = usar tempo del proyecto
      this.timeSignature = options.timeSignature || null;
    }
  }

  // ============================================
  // CLASE: SessionView
  // ============================================

  class SessionView {
    constructor(options = {}) {
      this.numTracks = options.numTracks || 8;
      this.numScenes = options.numScenes || 8;

      // Grid de clips [track][scene]
      this.clips = Array(this.numTracks).fill(null).map(() =>
        Array(this.numScenes).fill(null)
      );

      // Escenas
      this.scenes = Array(this.numScenes).fill(null).map((_, i) => new Scene(i));

      // Estado de reproducción por track
      this.playingClips = new Map(); // trackIndex -> clipId
      this.queuedClips = new Map();  // trackIndex -> clipId (encolados para ARRANCAR)
      this.queuedStops = new Map();  // trackIndex -> clipId (encolados para PARAR en el quantize)

      // Configuración
      this.launchQuantize = options.launchQuantize || LAUNCH_QUANTIZE.BAR;
      this.selectOnLaunch = options.selectOnLaunch !== false;

      // Referencia al transport
      this.transport = options.transport || null;

      // Callbacks
      this.onClipLaunched = options.onClipLaunched || null;
      this.onClipStopped = options.onClipStopped || null;
      this.onSceneLaunched = options.onSceneLaunched || null;
      this.onStateChange = options.onStateChange || null;

      // Follow action timer
      this._followActionTimers = new Map();
    }

    // ============================================
    // GESTIÓN DE CLIPS
    // ============================================

    createClip(trackIndex, sceneIndex, options = {}) {
      if (!this._isValidPosition(trackIndex, sceneIndex)) return null;

      // Eliminar clip existente si hay
      this.deleteClip(trackIndex, sceneIndex);

      const clip = new SessionClip({
        ...options,
        trackIndex,
        sceneIndex
      });

      this.clips[trackIndex][sceneIndex] = clip;
      this._dispatchStateChange();

      return clip;
    }

    getClip(trackIndex, sceneIndex) {
      if (!this._isValidPosition(trackIndex, sceneIndex)) return null;
      return this.clips[trackIndex][sceneIndex];
    }

    deleteClip(trackIndex, sceneIndex) {
      if (!this._isValidPosition(trackIndex, sceneIndex)) return false;

      const clip = this.clips[trackIndex][sceneIndex];
      if (!clip) return false;

      // Detener si está reproduciendo
      if (clip.state === CLIP_STATES.PLAYING) {
        this.stopClip(trackIndex, sceneIndex);
      }

      this.clips[trackIndex][sceneIndex] = null;
      this._dispatchStateChange();

      return true;
    }

    moveClip(fromTrack, fromScene, toTrack, toScene) {
      if (!this._isValidPosition(fromTrack, fromScene) ||
          !this._isValidPosition(toTrack, toScene)) {
        return false;
      }

      const clip = this.clips[fromTrack][fromScene];
      if (!clip) return false;

      // No mover si destino ocupado
      if (this.clips[toTrack][toScene]) return false;

      clip.trackIndex = toTrack;
      clip.sceneIndex = toScene;
      this.clips[toTrack][toScene] = clip;
      this.clips[fromTrack][fromScene] = null;

      this._dispatchStateChange();
      return true;
    }

    duplicateClip(trackIndex, sceneIndex, toTrack, toScene) {
      const original = this.getClip(trackIndex, sceneIndex);
      if (!original) return null;

      if (!this._isValidPosition(toTrack, toScene)) return null;
      if (this.clips[toTrack][toScene]) return null;

      const duplicate = new SessionClip({
        ...original.toJSON(),
        id: undefined, // Generar nuevo ID
        trackIndex: toTrack,
        sceneIndex: toScene
      });

      this.clips[toTrack][toScene] = duplicate;
      this._dispatchStateChange();

      return duplicate;
    }

    // ============================================
    // LAUNCH / STOP
    // ============================================

    launchClip(trackIndex, sceneIndex, immediate = false) {
      const clip = this.getClip(trackIndex, sceneIndex);
      if (!clip) return false;

      const quantize = immediate ? 0 : this.launchQuantize;

      if (quantize === 0) {
        // Lanzar inmediatamente
        this._startClip(clip);
      } else {
        // Encolar para el siguiente punto de quantización
        this._queueClip(clip);
      }

      return true;
    }

    stopClip(trackIndex, sceneIndex, immediate = false) {
      const clip = this.getClip(trackIndex, sceneIndex);
      if (!clip) return false;

      if (immediate || this.launchQuantize === 0) {
        this._stopClip(clip);
      } else {
        // Encolar la PARADA para el siguiente punto de quantización. Antes solo ponía
        // state=QUEUED pero onQuantizePoint solo procesaba queuedClips (arranques) → el
        // clip quedaba en playingClips, atascado en QUEUED y SIN PARARSE JAMÁS.
        clip.state = CLIP_STATES.QUEUED;
        this.queuedStops.set(trackIndex, clip.id);
      }

      return true;
    }

    launchScene(sceneIndex, immediate = false) {
      if (sceneIndex < 0 || sceneIndex >= this.numScenes) return false;

      const scene = this.scenes[sceneIndex];

      // Lanzar todos los clips de la escena
      for (let trackIndex = 0; trackIndex < this.numTracks; trackIndex++) {
        const clip = this.clips[trackIndex][sceneIndex];
        if (clip) {
          this.launchClip(trackIndex, sceneIndex, immediate);
        } else {
          // Detener cualquier clip reproduciendo en este track
          this.stopTrack(trackIndex, immediate);
        }
      }

      // Cambiar tempo si la escena lo define
      if (scene.tempo && this.transport) {
        this.transport.setBpm(scene.tempo);
      }

      if (this.onSceneLaunched) {
        this.onSceneLaunched(sceneIndex, scene);
      }

      return true;
    }

    stopTrack(trackIndex, immediate = false) {
      const playingClipId = this.playingClips.get(trackIndex);
      if (!playingClipId) return;

      // Encontrar el clip
      for (let sceneIndex = 0; sceneIndex < this.numScenes; sceneIndex++) {
        const clip = this.clips[trackIndex][sceneIndex];
        if (clip && clip.id === playingClipId) {
          this.stopClip(trackIndex, sceneIndex, immediate);
          break;
        }
      }
    }

    stopAllClips(immediate = false) {
      for (let trackIndex = 0; trackIndex < this.numTracks; trackIndex++) {
        this.stopTrack(trackIndex, immediate);
      }
    }

    // ============================================
    // INTERNAL: Start/Stop
    // ============================================

    _startClip(clip) {
      // Detener clip anterior en el mismo track
      const previousClipId = this.playingClips.get(clip.trackIndex);
      if (previousClipId && previousClipId !== clip.id) {
        // Encontrar y detener el clip anterior
        for (let s = 0; s < this.numScenes; s++) {
          const prevClip = this.clips[clip.trackIndex][s];
          if (prevClip && prevClip.id === previousClipId) {
            this._stopClip(prevClip);
            break;
          }
        }
      }

      clip.state = CLIP_STATES.PLAYING;
      this.playingClips.set(clip.trackIndex, clip.id);
      this.queuedClips.delete(clip.trackIndex);

      // Configurar follow action timer
      this._setupFollowAction(clip);

      if (this.onClipLaunched) {
        this.onClipLaunched(clip);
      }

      this._dispatchStateChange();
    }

    _stopClip(clip) {
      clip.state = CLIP_STATES.STOPPED;

      if (this.playingClips.get(clip.trackIndex) === clip.id) {
        this.playingClips.delete(clip.trackIndex);
      }

      // Cancelar follow action
      this._cancelFollowAction(clip);

      if (this.onClipStopped) {
        this.onClipStopped(clip);
      }

      this._dispatchStateChange();
    }

    _queueClip(clip) {
      clip.state = CLIP_STATES.QUEUED;
      this.queuedClips.set(clip.trackIndex, clip.id);
      this._dispatchStateChange();
    }

    // ============================================
    // QUANTIZACIÓN
    // ============================================

    onQuantizePoint() {
      // Llamar desde el transport en cada punto de quantización.
      // 1) PARADAS encoladas — antes que los arranques (un arranque en la misma pista ya
      //    para el clip previo, pero una parada pura no tenía quién la ejecutara).
      for (const [trackIndex, clipId] of this.queuedStops) {
        for (let sceneIndex = 0; sceneIndex < this.numScenes; sceneIndex++) {
          const clip = this.clips[trackIndex][sceneIndex];
          if (clip && clip.id === clipId) {
            this._stopClip(clip);
            break;
          }
        }
      }
      this.queuedStops.clear();
      // 2) ARRANQUES encolados.
      for (const [trackIndex, clipId] of this.queuedClips) {
        for (let sceneIndex = 0; sceneIndex < this.numScenes; sceneIndex++) {
          const clip = this.clips[trackIndex][sceneIndex];
          if (clip && clip.id === clipId) {
            this._startClip(clip);
            break;
          }
        }
      }
    }

    // ============================================
    // FOLLOW ACTIONS
    // ============================================

    _setupFollowAction(clip) {
      if (clip.followAction === FOLLOW_ACTIONS.NONE) return;

      // Cancelar timer anterior
      this._cancelFollowAction(clip);

      // Calcular duración en ms
      const barsInMs = (clip.followActionTime * 4 * 60 * 1000) / (this.transport?.bpm || 120);

      const timerId = setTimeout(() => {
        this._executeFollowAction(clip);
      }, barsInMs);

      this._followActionTimers.set(clip.id, timerId);
    }

    _cancelFollowAction(clip) {
      const timerId = this._followActionTimers.get(clip.id);
      if (timerId) {
        clearTimeout(timerId);
        this._followActionTimers.delete(clip.id);
      }
    }

    _executeFollowAction(clip) {
      // Verificar probabilidad
      if (Math.random() * 100 > clip.followActionChance) {
        // Reiniciar timer para siguiente intento
        this._setupFollowAction(clip);
        return;
      }

      const trackIndex = clip.trackIndex;
      let nextSceneIndex = null;

      switch (clip.followAction) {
        case FOLLOW_ACTIONS.STOP:
          this.stopClip(clip.trackIndex, clip.sceneIndex, true);
          return;

        case FOLLOW_ACTIONS.NEXT:
          nextSceneIndex = this._findNextClip(trackIndex, clip.sceneIndex, 1);
          break;

        case FOLLOW_ACTIONS.PREVIOUS:
          nextSceneIndex = this._findNextClip(trackIndex, clip.sceneIndex, -1);
          break;

        case FOLLOW_ACTIONS.FIRST:
          nextSceneIndex = this._findFirstClip(trackIndex);
          break;

        case FOLLOW_ACTIONS.LAST:
          nextSceneIndex = this._findLastClip(trackIndex);
          break;

        case FOLLOW_ACTIONS.RANDOM:
          nextSceneIndex = this._findRandomClip(trackIndex);
          break;

        case FOLLOW_ACTIONS.RANDOM_OTHER:
          nextSceneIndex = this._findRandomClip(trackIndex, clip.sceneIndex);
          break;
      }

      if (nextSceneIndex !== null) {
        this.launchClip(trackIndex, nextSceneIndex, true);
      }
    }

    _findNextClip(trackIndex, currentScene, direction) {
      let sceneIndex = currentScene + direction;

      while (sceneIndex >= 0 && sceneIndex < this.numScenes) {
        if (this.clips[trackIndex][sceneIndex]) {
          return sceneIndex;
        }
        sceneIndex += direction;
      }

      // Wrap around
      if (direction > 0) {
        return this._findFirstClip(trackIndex);
      } else {
        return this._findLastClip(trackIndex);
      }
    }

    _findFirstClip(trackIndex) {
      for (let s = 0; s < this.numScenes; s++) {
        if (this.clips[trackIndex][s]) return s;
      }
      return null;
    }

    _findLastClip(trackIndex) {
      for (let s = this.numScenes - 1; s >= 0; s--) {
        if (this.clips[trackIndex][s]) return s;
      }
      return null;
    }

    _findRandomClip(trackIndex, excludeScene = null) {
      const available = [];
      for (let s = 0; s < this.numScenes; s++) {
        if (this.clips[trackIndex][s] && s !== excludeScene) {
          available.push(s);
        }
      }

      if (available.length === 0) return null;
      return available[Math.floor(Math.random() * available.length)];
    }

    // ============================================
    // ESCENAS
    // ============================================

    addScene() {
      const newIndex = this.numScenes;
      this.numScenes++;

      // Expandir grid de clips
      for (let t = 0; t < this.numTracks; t++) {
        this.clips[t].push(null);
      }

      // Crear nueva escena
      this.scenes.push(new Scene(newIndex));

      this._dispatchStateChange();
      return newIndex;
    }

    deleteScene(sceneIndex) {
      if (sceneIndex < 0 || sceneIndex >= this.numScenes) return false;
      if (this.numScenes <= 1) return false; // Mantener al menos una escena

      // Detener clips de esta escena
      for (let t = 0; t < this.numTracks; t++) {
        const clip = this.clips[t][sceneIndex];
        if (clip && clip.state === CLIP_STATES.PLAYING) {
          this._stopClip(clip);
        }
      }

      // Eliminar de la grid
      for (let t = 0; t < this.numTracks; t++) {
        this.clips[t].splice(sceneIndex, 1);
      }

      this.scenes.splice(sceneIndex, 1);
      this.numScenes--;

      // Actualizar índices de escenas y clips
      for (let s = sceneIndex; s < this.numScenes; s++) {
        this.scenes[s].index = s;
        for (let t = 0; t < this.numTracks; t++) {
          if (this.clips[t][s]) {
            this.clips[t][s].sceneIndex = s;
          }
        }
      }

      this._dispatchStateChange();
      return true;
    }

    // ============================================
    // UTILIDADES
    // ============================================

    _isValidPosition(trackIndex, sceneIndex) {
      return trackIndex >= 0 && trackIndex < this.numTracks &&
             sceneIndex >= 0 && sceneIndex < this.numScenes;
    }

    _dispatchStateChange() {
      if (this.onStateChange) {
        this.onStateChange(this.getState());
      }

      document.dispatchEvent(new CustomEvent('sessionview:change', {
        detail: this.getState()
      }));
    }

    getState() {
      return {
        numTracks: this.numTracks,
        numScenes: this.numScenes,
        playingClips: Object.fromEntries(this.playingClips),
        queuedClips: Object.fromEntries(this.queuedClips),
        scenes: this.scenes.map(s => ({ ...s }))
      };
    }

    toJSON() {
      return {
        numTracks: this.numTracks,
        numScenes: this.numScenes,
        launchQuantize: this.launchQuantize,
        clips: this.clips.map(trackClips =>
          trackClips.map(clip => clip ? clip.toJSON() : null)
        ),
        scenes: this.scenes.map(s => ({
          id: s.id,
          name: s.name,
          tempo: s.tempo,
          timeSignature: s.timeSignature
        }))
      };
    }

    loadFromJSON(data) {
      this.numTracks = data.numTracks || 8;
      this.numScenes = data.numScenes || 8;
      this.launchQuantize = data.launchQuantize || LAUNCH_QUANTIZE.BAR;

      // Recrear escenas
      this.scenes = (data.scenes || []).map((s, i) => new Scene(i, s));

      // Recrear clips
      this.clips = Array(this.numTracks).fill(null).map(() =>
        Array(this.numScenes).fill(null)
      );

      if (data.clips) {
        for (let t = 0; t < Math.min(data.clips.length, this.numTracks); t++) {
          for (let s = 0; s < Math.min(data.clips[t].length, this.numScenes); s++) {
            if (data.clips[t][s]) {
              this.clips[t][s] = new SessionClip(data.clips[t][s]);
            }
          }
        }
      }

      this._dispatchStateChange();
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      SessionView,
      SessionClip,
      Scene,
      LAUNCH_QUANTIZE,
      FOLLOW_ACTIONS,
      CLIP_STATES
    };
  }

  if (typeof window !== 'undefined') {
    window.SessionView = SessionView;
    window.SessionClip = SessionClip;
    window.Scene = Scene;
    window.LAUNCH_QUANTIZE = LAUNCH_QUANTIZE;
    window.FOLLOW_ACTIONS = FOLLOW_ACTIONS;
    window.CLIP_STATES = CLIP_STATES;
  }

})();
