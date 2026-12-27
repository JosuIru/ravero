/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                    NEON GRID MIXER - Routing Matrix                      ║
 * ╠══════════════════════════════════════════════════════════════════════════╣
 * ║  Sistema de routing flexible con:                                        ║
 * ║  - Buses y grupos dinámicos                                              ║
 * ║  - Sends configurables por canal                                         ║
 * ║  - Detección de ciclos                                                   ║
 * ║  - Matriz visual de conexiones                                           ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES
  // ============================================

  const STORAGE_KEY = 'ngm-routing-matrix';
  const MAX_BUSES = 16;
  const MAX_SENDS_PER_CHANNEL = 8;

  const NODE_TYPES = {
    INPUT: 'input',
    BUS: 'bus',
    SEND: 'send',
    MASTER: 'master',
    EXTERNAL: 'external'
  };

  function sanitizeStoredCollection(entries, { type, maxItems = Infinity }) {
    if (!Array.isArray(entries)) return [];
    const seenIds = new Set();
    const seenNames = new Set();
    const sanitized = [];

    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') continue;
      const id = String(entry.id || '').trim();
      const name = String(entry.name || '').trim();
      if (!id || !name) continue;
      if (seenIds.has(id)) continue;
      const dedupeName = name.toLowerCase();
      if (seenNames.has(dedupeName)) continue;
      if (sanitized.length >= maxItems) {
        console.warn(`[RoutingMatrix] ${type}: límite alcanzado al cargar almacenamiento`);
        break;
      }
      seenIds.add(id);
      seenNames.add(dedupeName);
      sanitized.push({
        ...entry,
        id,
        name,
        connections: Array.isArray(entry.connections) ? entry.connections : [],
      });
    }

    return sanitized;
  }

  function sanitizeStoredData(data) {
    const buses = sanitizeStoredCollection(data?.buses, { type: 'buses', maxItems: MAX_BUSES });
    const sends = sanitizeStoredCollection(data?.sends, { type: 'sends' });
    const validNodeIds = new Set(['master']);
    buses.forEach((entry) => validNodeIds.add(entry.id));
    sends.forEach((entry) => validNodeIds.add(entry.id));

    const sanitizeConnections = (entries) => entries.map((entry) => ({
      ...entry,
      connections: entry.connections.filter((destId) => validNodeIds.has(String(destId || '').trim())),
    }));

    return {
      buses: sanitizeConnections(buses),
      sends: sanitizeConnections(sends),
    };
  }

  // ============================================
  // CLASE: RoutingNode
  // ============================================

  class RoutingNode {
    constructor(id, type, name, audioContext) {
      this.id = id;
      this.type = type;
      this.name = name;
      this.audioContext = audioContext;

      // Nodos de audio
      this.inputGain = audioContext.createGain();
      this.outputGain = audioContext.createGain();

      // Para buses: pre/post fader
      if (type === NODE_TYPES.BUS || type === NODE_TYPES.SEND) {
        this.preFaderGain = audioContext.createGain();
        this.postFaderGain = audioContext.createGain();

        this.inputGain.connect(this.preFaderGain);
        this.preFaderGain.connect(this.postFaderGain);
        this.postFaderGain.connect(this.outputGain);
      } else {
        this.inputGain.connect(this.outputGain);
      }

      // Conexiones
      this.connections = new Set(); // IDs de nodos destino
      this.sources = new Set(); // IDs de nodos fuente

      // Estado
      this.muted = false;
      this.soloed = false;
      this.volume = 1.0;
      this.pan = 0;
    }

    get input() {
      return this.inputGain;
    }

    get output() {
      return this.outputGain;
    }

    setVolume(value) {
      this.volume = Math.max(0, Math.min(2, value));
      if (this.postFaderGain) {
        this.postFaderGain.gain.setTargetAtTime(this.volume, this.audioContext.currentTime, 0.01);
      } else {
        this.outputGain.gain.setTargetAtTime(this.volume, this.audioContext.currentTime, 0.01);
      }
    }

    setMute(muted) {
      this.muted = muted;
      const targetGain = muted ? 0 : this.volume;
      this.outputGain.gain.setTargetAtTime(targetGain, this.audioContext.currentTime, 0.01);
    }

    applyState({ volume = 1.0, muted = false } = {}) {
      this.setVolume(volume);
      this.setMute(muted);
    }

    toJSON() {
      return {
        id: this.id,
        type: this.type,
        name: this.name,
        volume: this.volume,
        pan: this.pan,
        muted: this.muted,
        connections: Array.from(this.connections)
      };
    }
  }

  // ============================================
  // CLASE: RoutingMatrix
  // ============================================

  class RoutingMatrix {
    constructor(audioContext) {
      this.audioContext = audioContext;
      this.nodes = new Map();
      this.buses = new Map();
      this.sends = new Map();

      // Nodo master siempre existe
      this.masterNode = this._createNode('master', NODE_TYPES.MASTER, 'Master');
      this.nodes.set('master', this.masterNode);

      // Callbacks
      this.onRoutingChange = null;
      this.onConnectionError = null;

      this._loadFromStorage();
    }

    // ============================================
    // GESTIÓN DE NODOS
    // ============================================

    _createNode(id, type, name) {
      return new RoutingNode(id, type, name, this.audioContext);
    }

    createBus(name) {
      if (this.buses.size >= MAX_BUSES) {
        console.warn('[RoutingMatrix] Máximo número de buses alcanzado');
        return null;
      }

      const id = `bus_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const bus = this._createNode(id, NODE_TYPES.BUS, name || `Bus ${this.buses.size + 1}`);

      this.nodes.set(id, bus);
      this.buses.set(id, bus);

      // Por defecto, conectar al master
      this.connect(id, 'master');

      this._dispatchChange();
      this._saveToStorage();

      return bus;
    }

    createSend(name) {
      const id = `send_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const send = this._createNode(id, NODE_TYPES.SEND, name || `Send ${this.sends.size + 1}`);

      this.nodes.set(id, send);
      this.sends.set(id, send);

      // Sends por defecto van al master
      this.connect(id, 'master');

      this._dispatchChange();
      this._saveToStorage();

      return send;
    }

    deleteBus(id) {
      const bus = this.buses.get(id);
      if (!bus) return false;

      // Desconectar todas las conexiones
      this._disconnectAll(id);

      this.nodes.delete(id);
      this.buses.delete(id);

      this._dispatchChange();
      this._saveToStorage();

      return true;
    }

    deleteSend(id) {
      const send = this.sends.get(id);
      if (!send) return false;

      this._disconnectAll(id);

      this.nodes.delete(id);
      this.sends.delete(id);

      this._dispatchChange();
      this._saveToStorage();

      return true;
    }

    getNode(id) {
      return this.nodes.get(id);
    }

    // ============================================
    // CONEXIONES
    // ============================================

    connect(sourceId, destId, amount = 1.0) {
      const source = this.nodes.get(sourceId);
      const dest = this.nodes.get(destId);

      if (!source || !dest) {
        console.error('[RoutingMatrix] Nodo no encontrado:', sourceId, destId);
        return false;
      }

      // Verificar ciclos
      if (this._wouldCreateCycle(sourceId, destId)) {
        console.error('[RoutingMatrix] Conexión crearía un ciclo:', sourceId, '->', destId);
        if (this.onConnectionError) {
          this.onConnectionError({
            type: 'cycle',
            source: sourceId,
            dest: destId,
            message: 'Esta conexión crearía un ciclo de retroalimentación'
          });
        }
        return false;
      }

      // Crear conexión de audio
      try {
        const sendGain = this.audioContext.createGain();
        sendGain.gain.value = amount;

        source.output.connect(sendGain);
        sendGain.connect(dest.input);

        // Guardar referencia
        source.connections.add(destId);
        dest.sources.add(sourceId);

        // Guardar el nodo de ganancia para control posterior
        if (!source._sendGains) source._sendGains = new Map();
        source._sendGains.set(destId, sendGain);

        this._dispatchChange();
        this._saveToStorage();

        return true;
      } catch (error) {
        console.error('[RoutingMatrix] Error conectando:', error);
        return false;
      }
    }

    disconnect(sourceId, destId) {
      const source = this.nodes.get(sourceId);
      const dest = this.nodes.get(destId);

      if (!source || !dest) return false;

      // Desconectar audio
      if (source._sendGains && source._sendGains.has(destId)) {
        const sendGain = source._sendGains.get(destId);
        try {
          source.output.disconnect(sendGain);
          sendGain.disconnect(dest.input);
        } catch (e) {
          // Ignorar errores de desconexión
        }
        source._sendGains.delete(destId);
      }

      source.connections.delete(destId);
      dest.sources.delete(sourceId);

      this._dispatchChange();
      this._saveToStorage();

      return true;
    }

    _disconnectAll(nodeId) {
      const node = this.nodes.get(nodeId);
      if (!node) return;

      // Desconectar de todos los destinos
      for (const destId of node.connections) {
        this.disconnect(nodeId, destId);
      }

      // Desconectar todas las fuentes
      for (const sourceId of node.sources) {
        this.disconnect(sourceId, nodeId);
      }
    }

    setSendAmount(sourceId, destId, amount) {
      const source = this.nodes.get(sourceId);
      if (!source || !source._sendGains) return false;

      const sendGain = source._sendGains.get(destId);
      if (!sendGain) return false;

      sendGain.gain.setTargetAtTime(
        Math.max(0, Math.min(2, amount)),
        this.audioContext.currentTime,
        0.01
      );

      return true;
    }

    // ============================================
    // DETECCIÓN DE CICLOS (DFS)
    // ============================================

    _wouldCreateCycle(sourceId, destId) {
      // Si conectamos source -> dest, verificar si hay camino dest -> source
      const visited = new Set();
      const stack = [destId];

      while (stack.length > 0) {
        const current = stack.pop();

        if (current === sourceId) {
          return true; // Ciclo detectado
        }

        if (visited.has(current)) continue;
        visited.add(current);

        const node = this.nodes.get(current);
        if (node) {
          for (const nextId of node.connections) {
            if (!visited.has(nextId)) {
              stack.push(nextId);
            }
          }
        }
      }

      return false;
    }

    // ============================================
    // ROUTING PRESETS
    // ============================================

    createDrumBus() {
      const bus = this.createBus('Drums');
      if (bus) {
        // Configurar compresión de bus típica para drums
        bus.drumBus = true;
      }
      return bus;
    }

    createMusicBus() {
      const bus = this.createBus('Music');
      return bus;
    }

    createReverbSend() {
      const send = this.createSend('Reverb');
      return send;
    }

    createDelaySend() {
      const send = this.createSend('Delay');
      return send;
    }

    // ============================================
    // OBTENER ESTRUCTURA DE ROUTING
    // ============================================

    getRoutingStructure() {
      const structure = {
        buses: [],
        sends: [],
        connections: []
      };

      for (const [id, bus] of this.buses) {
        structure.buses.push({
          id,
          name: bus.name,
          volume: bus.volume,
          muted: bus.muted
        });
      }

      for (const [id, send] of this.sends) {
        structure.sends.push({
          id,
          name: send.name,
          volume: send.volume,
          muted: send.muted
        });
      }

      for (const [id, node] of this.nodes) {
        for (const destId of node.connections) {
          let amount = 1.0;
          if (node._sendGains && node._sendGains.has(destId)) {
            amount = node._sendGains.get(destId).gain.value;
          }
          structure.connections.push({
            source: id,
            dest: destId,
            amount
          });
        }
      }

      return structure;
    }

    // ============================================
    // CONECTAR TRACK A BUS/SEND
    // ============================================

    routeTrackToBus(trackNode, busId) {
      const bus = this.buses.get(busId);
      if (!bus) return false;

      try {
        trackNode.connect(bus.input);
        return true;
      } catch (error) {
        console.error('[RoutingMatrix] Error routing track to bus:', error);
        return false;
      }
    }

    routeTrackToSend(trackNode, sendId, amount = 0.5) {
      const send = this.sends.get(sendId);
      if (!send) return false;

      try {
        const sendGain = this.audioContext.createGain();
        sendGain.gain.value = amount;
        trackNode.connect(sendGain);
        sendGain.connect(send.input);
        return sendGain; // Devolver para control posterior
      } catch (error) {
        console.error('[RoutingMatrix] Error routing track to send:', error);
        return null;
      }
    }

    // ============================================
    // CONECTAR AL DESTINO FINAL
    // ============================================

    connectToDestination(destination) {
      this.masterNode.output.connect(destination);
    }

    // ============================================
    // PERSISTENCIA
    // ============================================

    _saveToStorage() {
      try {
        const data = {
          buses: Array.from(this.buses.values()).map(b => b.toJSON()),
          sends: Array.from(this.sends.values()).map(s => s.toJSON())
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (error) {
        console.error('[RoutingMatrix] Error guardando:', error);
      }
    }

    _loadFromStorage() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return;

        const data = sanitizeStoredData(JSON.parse(stored));

        // Recrear buses
        if (data.buses) {
          for (const busData of data.buses) {
            const bus = this._createNode(busData.id, NODE_TYPES.BUS, busData.name);
            bus.applyState({
              volume: Number.isFinite(Number(busData.volume)) ? Number(busData.volume) : 1.0,
              muted: Boolean(busData.muted)
            });
            this.nodes.set(busData.id, bus);
            this.buses.set(busData.id, bus);
          }
        }

        // Recrear sends
        if (data.sends) {
          for (const sendData of data.sends) {
            const send = this._createNode(sendData.id, NODE_TYPES.SEND, sendData.name);
            send.applyState({
              volume: Number.isFinite(Number(sendData.volume)) ? Number(sendData.volume) : 1.0,
              muted: Boolean(sendData.muted)
            });
            this.nodes.set(sendData.id, send);
            this.sends.set(sendData.id, send);
          }
        }

        // Recrear conexiones
        for (const busData of (data.buses || [])) {
          for (const destId of (busData.connections || [])) {
            this.connect(busData.id, destId);
          }
        }

        for (const sendData of (data.sends || [])) {
          for (const destId of (sendData.connections || [])) {
            this.connect(sendData.id, destId);
          }
        }

      } catch (error) {
        console.error('[RoutingMatrix] Error cargando:', error);
      }
    }

    // ============================================
    // EVENTOS
    // ============================================

    _dispatchChange() {
      if (this.onRoutingChange) {
        this.onRoutingChange(this.getRoutingStructure());
      }

      document.dispatchEvent(new CustomEvent('routingmatrix:change', {
        detail: this.getRoutingStructure()
      }));
    }

    // ============================================
    // RESET
    // ============================================

    reset() {
      // Eliminar todos los buses y sends
      for (const id of this.buses.keys()) {
        this.deleteBus(id);
      }
      for (const id of this.sends.keys()) {
        this.deleteSend(id);
      }

      localStorage.removeItem(STORAGE_KEY);
    }
  }

  // ============================================
  // INSTANCIA GLOBAL
  // ============================================

  let routingMatrixInstance = null;

  function getRoutingMatrix(audioContext) {
    if (!routingMatrixInstance && audioContext) {
      routingMatrixInstance = new RoutingMatrix(audioContext);
    }
    return routingMatrixInstance;
  }

  function inspectRoutingStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { exists: false, key: STORAGE_KEY, buses: 0, sends: 0 };
      const parsed = JSON.parse(raw);
      return {
        exists: true,
        key: STORAGE_KEY,
        buses: Array.isArray(parsed?.buses) ? parsed.buses.length : 0,
        sends: Array.isArray(parsed?.sends) ? parsed.sends.length : 0,
        data: parsed
      };
    } catch (error) {
      return { exists: true, key: STORAGE_KEY, error: error.message };
    }
  }

  function repairRoutingStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { repaired: false, reason: 'missing' };
      const parsed = JSON.parse(raw);
      const sanitized = sanitizeStoredData(parsed);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
      return {
        repaired: true,
        buses: sanitized.buses.length,
        sends: sanitized.sends.length
      };
    } catch (error) {
      return { repaired: false, error: error.message };
    }
  }

  function clearRoutingStorage() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      return { cleared: true, key: STORAGE_KEY };
    } catch (error) {
      return { cleared: false, error: error.message };
    }
  }

  // ============================================
  // EXPORTAR
  // ============================================

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { RoutingMatrix, RoutingNode, getRoutingMatrix, NODE_TYPES };
  }

  if (typeof window !== 'undefined') {
    window.RoutingMatrix = RoutingMatrix;
    window.RoutingNode = RoutingNode;
    window.getRoutingMatrix = getRoutingMatrix;
    window.ROUTING_NODE_TYPES = NODE_TYPES;
    window.inspectRoutingStorage = inspectRoutingStorage;
    window.repairRoutingStorage = repairRoutingStorage;
    window.clearRoutingStorage = clearRoutingStorage;
  }

})();
