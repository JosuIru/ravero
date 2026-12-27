/**
 * Monitor del motor — datos: la conexión con Ravero (BroadcastChannel) y la memoria del río.
 *
 * Relojes: el motor fecha cada cosa con su reloj de audio (audioCtx.currentTime) y las notas
 * llegan ANTES de sonar (se programan con adelanto). Aquí todo se pasa al reloj local
 * (performance.now) con el desfase que trae cada pulso, así una nota programada aparece a la
 * derecha de la raya del «ahora» y la cruza justo cuando suena.
 */
(function () {
  'use strict';

  const NOMBRE_DEL_CANAL = 'ravero-bitacora-v1';
  const PERIODO_DEL_SALUDO_MS = 2000;
  const MEMORIA_DEL_RIO_S = 90;
  const TOPE_DE_EVENTOS = 6000;
  const SIN_PULSO_TRAS_MS = 3000;
  // Suavizado del juicio: el río pinta cada pulso (250 ms), pero tapado y exceso se juzgan con
  // la energía media de ~2 s. Un pulso suelto es un golpe o un hueco entre acordes, no una mezcla.
  const PESO_DEL_PULSO_NUEVO = 0.12;

  const oyentes = { pulso: [], eventos: [], conexion: [] };

  const datos = {
    origen: 'ninguno',          // 'ravero' | 'demo' | 'ninguno'
    cancion: null,
    master: null,
    pistas: new Map(),          // nombre → ficha viva de la pista
    eventos: [],                // con .local (segundos del reloj local)
    pulsos: [],                 // {local, pistas:{nombre:{nivel,bandas,estado}}}
    desfase: null,              // relojLocal − relojDelMotor
    ultimoPulsoMs: 0,
    pausado: false,
    enlaceParaOtraPantalla: null,
    marcas: [],                 // {local, nota} — «Marcar aquí»
    instantePausado: 0,
  };

  function relojLocal() { return performance.now() / 1000; }
  function ahora() { return datos.pausado ? datos.instantePausado : relojLocal(); }

  function fichaDePista(nombre) {
    let ficha = datos.pistas.get(nombre);
    if (!ficha) {
      ficha = {
        nombre,
        familia: window.MonitorVocabulario.familiaDe(nombre),
        autor: '', papel: null, fader: null, nivel: -120, pico: -120, bandas: null,
        grave: null, agudo: null, ultimaEscritura: null, autoresVistos: new Map(),
        estado: 'calla', motivo: '', silencioIntencional: '',
        ultimaActividad: 0, vistaPorPrimeraVez: relojLocal(),
        notasTotales: 0, caidasPorMotivo: new Map(),
      };
      datos.pistas.set(nombre, ficha);
    }
    return ficha;
  }

  function avisar(tipo, carga) {
    for (const oyente of oyentes[tipo]) {
      try { oyente(carga); } catch (error) { console.error('[monitor]', error); }
    }
  }

  function recibirPulso(mensaje) {
    const local = relojLocal();
    // El desfase se suaviza: los mensajes llegan con unos ms de cola variable.
    const desfaseMedido = local - (Number(mensaje.t) || 0);
    datos.desfase = datos.desfase === null || Math.abs(desfaseMedido - datos.desfase) > 1
      ? desfaseMedido : datos.desfase * 0.9 + desfaseMedido * 0.1;
    datos.cancion = mensaje.cancion || null;
    datos.master = mensaje.master || null;
    datos.ultimoPulsoMs = Date.now();
    const instantanea = {};
    for (const [nombre, medida] of Object.entries(mensaje.pistas || {})) {
      const ficha = fichaDePista(nombre);
      ficha.fader = medida.fader;
      ficha.papel = medida.papel;
      ficha.nivel = medida.nivel;
      ficha.pico = medida.pico;
      ficha.bandas = medida.bandas;
      suavizar(ficha, medida);
      ficha.silencioIntencional = medida.silencioIntencional || '';
      ficha.silenciada = medida.silenciada === true;
      if (Number.isFinite(medida.nivel) && medida.nivel > -70) ficha.ultimaActividad = local;
      ficha.octavas = medida.octavas || null;
      instantanea[nombre] = { nivel: medida.nivel, bandas: medida.bandas, octavas: medida.octavas || null };
    }
    if (!datos.pausado) {
      datos.pulsos.push({ local, pistas: instantanea });
      while (datos.pulsos.length && datos.pulsos[0].local < local - MEMORIA_DEL_RIO_S) datos.pulsos.shift();
    }
    avisar('pulso', mensaje);
  }

  // Media exponencial EN POTENCIA (no en dB): un silencio de −120 no debe hundir la media de
  // una pista que suena a golpes, y un golpe fuerte pesa lo que pesa en el oído.
  function suavizar(ficha, medida) {
    if (!Number.isFinite(medida.nivel)) { ficha.nivelSuave = null; ficha.bandasSuaves = null; return; }
    const aPotencia = (decibelios) => Math.pow(10, (Number.isFinite(decibelios) ? decibelios : -120) / 10);
    const aDecibelios = (potencia) => (potencia > 1e-12 ? 10 * Math.log10(potencia) : -120);
    const mezclar = (anterior, nuevo) => (anterior === undefined || anterior === null ? nuevo : anterior * (1 - PESO_DEL_PULSO_NUEVO) + nuevo * PESO_DEL_PULSO_NUEVO);
    ficha.potenciaSuave = mezclar(ficha.potenciaSuave, aPotencia(medida.nivel));
    ficha.nivelSuave = aDecibelios(ficha.potenciaSuave);
    const bandas = Array.isArray(medida.bandas) ? medida.bandas : [-120, -120, -120, -120, -120];
    ficha.potenciaDeBandas = bandas.map((valor, indice) => mezclar(ficha.potenciaDeBandas && ficha.potenciaDeBandas[indice], aPotencia(valor)));
    ficha.bandasSuaves = ficha.potenciaDeBandas.map(aDecibelios);
  }

  function recibirEventos(lista) {
    if (datos.pausado) return;
    const local = relojLocal();
    const desfase = datos.desfase === null ? 0 : datos.desfase;
    for (const evento of lista) {
      evento.local = Number.isFinite(evento.t) && datos.desfase !== null ? evento.t + desfase : local;
      // Lo que llega fechado en el pasado lejano (export, reloj reiniciado) se pinta ahora.
      if (Math.abs(evento.local - local) > 10) evento.local = local;
      if (evento.pista) {
        const ficha = fichaDePista(evento.pista);
        if (evento.tipo === 'nota' || evento.tipo === 'golpe') { ficha.ultimaActividad = local; ficha.notasTotales += 1; }
        if (evento.tipo === 'escrita') registrarEscritura(ficha, evento);
        if (evento.tipo === 'caida') ficha.caidasPorMotivo.set(evento.motivo, (ficha.caidasPorMotivo.get(evento.motivo) || 0) + 1);
      }
      datos.eventos.push(evento);
    }
    if (datos.eventos.length > TOPE_DE_EVENTOS) datos.eventos.splice(0, datos.eventos.length - TOPE_DE_EVENTOS);
    const limite = local - MEMORIA_DEL_RIO_S;
    let primeroVigente = 0;
    while (primeroVigente < datos.eventos.length && datos.eventos[primeroVigente].local < limite) primeroVigente += 1;
    if (primeroVigente) datos.eventos.splice(0, primeroVigente);
    avisar('eventos', lista);
  }

  function registrarEscritura(ficha, evento) {
    ficha.ultimaEscritura = evento;
    ficha.autor = evento.quien;
    if (evento.notas > 0) { ficha.grave = evento.grave; ficha.agudo = evento.agudo; }
    ficha.autoresVistos.set(evento.quien, (ficha.autoresVistos.get(evento.quien) || 0) + 1);
  }

  function recibir(mensaje) {
    if (!mensaje || typeof mensaje !== 'object') return;
    if (mensaje.tipo === 'pulso') recibirPulso(mensaje);
    else if (mensaje.tipo === 'lote') recibirEventos(Array.isArray(mensaje.eventos) ? mensaje.eventos : []);
  }

  // ── Conexión con Ravero ──────────────────────────────────────────────────────────────────
  let canal = null;
  let estadoDeConexion = 'buscando';
  function fijarConexion(nuevo) {
    if (nuevo === estadoDeConexion) return;
    estadoDeConexion = nuevo;
    avisar('conexion', nuevo);
  }

  // ── Otro aparato: el relé del mando (como Ravero Imagen) ──────────────────────────────────
  // El enlace trae `#rele=wss://…/sala/CÓDIGO&t=LLAVE` (lo da el propio monitor en «Otra pantalla»).
  // Se entra como PANTALLA: solo mira. Cada 5 s se pide (`monitor-pide`); si se deja de pedir,
  // Ravero deja de mandar a los 15 s.
  const PERIODO_DE_PETICION_MS = 5000;
  const FORMATO_DE_LLAVE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
  function emparejamientoDelEnlace() {
    const fragmento = new URLSearchParams(location.hash.slice(1));
    const rele = fragmento.get('rele') || '';
    const llave = fragmento.get('t') || '';
    if (!/^wss?:\/\/[^\s#]+$/.test(rele) || !(llave === '' || FORMATO_DE_LLAVE.test(llave))) return null;
    return { rele, llave };
  }

  function conectarPorElRele(emparejamiento) {
    let socket = null; let peticiones = null; let reintento = 1000;
    const abrir = () => {
      socket = new WebSocket(emparejamiento.rele);
      socket.addEventListener('open', () => {
        reintento = 1000;
        socket.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'pantalla', nombre: 'Monitor del motor', token: emparejamiento.llave }));
        const pedir = () => { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ v: 1, tipo: 'monitor-pide' })); };
        pedir();
        peticiones = setInterval(pedir, PERIODO_DE_PETICION_MS);
      });
      socket.addEventListener('message', (mensaje) => {
        if (typeof mensaje.data !== 'string' || mensaje.data === 'pong') return;
        let dato = null;
        try { dato = JSON.parse(mensaje.data); } catch (error) { return; }
        if (!dato || dato.tipo !== 'monitor' || !dato.carga) return;
        datos.origen = 'ravero';
        recibir(dato.carga);
        if (dato.carga.tipo === 'pulso') fijarConexion('viva');
      });
      socket.addEventListener('close', (evento) => {
        clearInterval(peticiones);
        fijarConexion('buscando');
        // 4001 (sala o llave que ya no vale) y 4003 (echado): reintentar no lo arregla, hace falta abrir otro enlace.
        if (evento.code === 4001 || evento.code === 4003) return;
        setTimeout(abrir, reintento);
        reintento = Math.min(15000, reintento * 2);
      });
    };
    abrir();
    setInterval(() => { if (datos.origen === 'ravero' && Date.now() - datos.ultimoPulsoMs > SIN_PULSO_TRAS_MS) fijarConexion('buscando'); }, PERIODO_DEL_SALUDO_MS);
  }

  function conectar() {
    const emparejamiento = emparejamientoDelEnlace();
    if (emparejamiento) { conectarPorElRele(emparejamiento); return; }
    if (typeof BroadcastChannel !== 'function') { fijarConexion('sin-canal'); return; }
    canal = new BroadcastChannel(NOMBRE_DEL_CANAL);
    canal.onmessage = (mensaje) => {
      if (datos.origen === 'demo') return;
      datos.origen = 'ravero';
      recibir(mensaje.data);
      if (mensaje.data && (mensaje.data.tipo === 'pulso' || mensaje.data.tipo === 'hola')) fijarConexion('viva');
      if (mensaje.data && mensaje.data.tipo === 'hola') { datos.enlaceParaOtraPantalla = mensaje.data.enlace || null; avisar('conexion', estadoDeConexion); }
    };
    const saludar = () => {
      if (datos.origen !== 'demo') canal.postMessage({ tipo: 'busco' });
      if (datos.origen === 'ravero' && Date.now() - datos.ultimoPulsoMs > SIN_PULSO_TRAS_MS) fijarConexion('buscando');
    };
    saludar();
    setInterval(saludar, PERIODO_DEL_SALUDO_MS);
    window.addEventListener('pagehide', () => { try { canal.postMessage({ tipo: 'adios' }); } catch (error) { /* la página ya se va */ } });
  }

  function empezarDemostracion() {
    datos.origen = 'demo';
    fijarConexion('demo');
    if (canal) canal.postMessage({ tipo: 'adios' });
  }

  function alternarPausa() {
    datos.pausado = !datos.pausado;
    if (datos.pausado) datos.instantePausado = relojLocal();
    return datos.pausado;
  }

  function escuchar(tipo, oyente) { oyentes[tipo].push(oyente); }

  window.MonitorDatos = {
    datos, recibir, conectar, empezarDemostracion, escuchar, ahora, relojLocal, alternarPausa, fichaDePista,
    estadoDeConexion: () => estadoDeConexion,
  };
})();
