/**
 * Workspace UI - Consolidated module
 * Contains: WORKSPACE_PANEL_SHORT, WORKSPACE_PANEL_TITLES_I18N, WORKSPACE_PANEL_TITLES,
 *           WORKSPACE_PANEL_SECTION_DEFS, WORKSPACE_PANEL_DOCS
 */
(function() {
  'use strict';

  // ========== WORKSPACE_PANEL_SHORT ==========
  const WORKSPACE_PANEL_SHORT = {
    mixer: "Mix",
    tracks: "Trk",
    master: "Mst",
    autodj: "DJ",
    instrument: "Ins",
    theremin: "Thr",
    sawblade: "Saw",
    visualizer: "Vis",
    markov: "Mkv",
    sonify: "Son",
    livecontrol: "Liv",
    guide: "Gui",
    metering: "Met",
    multiband: "Mlt",
    harmony: "Har",
    aiagent: "Agt",
    midi: "Mid",
    automation: "Aut",
    freeverb: "Rev",
    export: "Exp",
    promidi: "PMi",
    aichat: "Chat",
  };

  // ========== WORKSPACE_PANEL_TITLES_I18N ==========
  const WORKSPACE_PANEL_TITLES_I18N = {
    en: {
      mixer: "Mixer",
      tracks: "Track Manager",
      master: "Master FX",
      autodj: "Auto DJ",
      instrument: "Instrument",
      theremin: "Theremin",
      sawblade: "Musical Saw",
      visualizer: "Visualizer",
      markov: "Markov",
      sonify: "Sonic Lab",
      livecontrol: "Live Control",
      guide: "Style Guide",
      metering: "Metering",
      multiband: "Multiband",
      harmony: "Harmony",
      aiagent: "AI Agent",
      midi: "MIDI",
      automation: "Automation",
      freeverb: "Freeverb",
      export: "Export",
      promidi: "Pro MIDI",
      aichat: "AI Chat",
    },
    eu: {
      mixer: "Mixer",
      tracks: "Pisten Kudeatzailea",
      master: "Master FX",
      autodj: "Auto DJ",
      instrument: "Instrumentua",
      theremin: "Theremin",
      sawblade: "Musika Zerra",
      visualizer: "Bisualizatzailea",
      markov: "Markov",
      sonify: "Soinu Lab",
      livecontrol: "Live Kontrola",
      guide: "Estilo Gida",
      metering: "Neurketa",
      multiband: "Multibanda",
      harmony: "Harmonia",
      aiagent: "AI Agentea",
      midi: "MIDI",
      automation: "Automatizazioa",
      freeverb: "Freeverb",
      export: "Esportatu",
      promidi: "Pro MIDI",
      aichat: "AI Chat",
    },
  };

  // ========== WORKSPACE_PANEL_TITLES ==========
  const WORKSPACE_PANEL_TITLES = {
    mixer: "Mixer",
    tracks: "Gestor de Pistas",
    master: "Master FX",
    autodj: "Auto DJ",
    instrument: "Instrumento",
    theremin: "Theremin",
    sawblade: "Sierra Musical",
    visualizer: "Visualizador",
    markov: "Markov",
    sonify: "Lab Sonico",
    livecontrol: "Live Control",
    guide: "Guia de Estilos",
    metering: "Metering",
    multiband: "Multiband",
    harmony: "Armonia",
    aiagent: "AI Agent",
    midi: "MIDI",
    automation: "Automatizacion",
    freeverb: "Freeverb",
    export: "Export",
    promidi: "Pro MIDI",
    aichat: "AI Chat",
  };

  // ========== WORKSPACE_PANEL_SECTION_DEFS ==========
  const WORKSPACE_PANEL_SECTION_DEFS = {
    autodj: [
      { key: "engine", selector: ".auto-dj-grid:nth-of-type(1)", label: "Motor", minTier: "essential", defaultCollapsed: true },
      { key: "mood", selector: ".auto-dj-mood-section", label: "Intención", minTier: "essential", defaultCollapsed: true },
      { key: "arrange", selector: ".auto-dj-grid:nth-of-type(2)", label: "Arreglo", minTier: "advanced", defaultCollapsed: true },
      { key: "debug", selector: ".auto-composer-debug", label: "Depuración", minTier: "pro", defaultCollapsed: true },
    ],
    livecontrol: [
      { key: "control", selector: ".live-control-grid", label: "Control", minTier: "essential", defaultCollapsed: true },
      { key: "meters", selector: ".meter-grid", label: "Medición", minTier: "advanced", defaultCollapsed: true },
      { key: "diag", selector: ".live-control-diagnostics", label: "Diagnóstico", minTier: "pro", defaultCollapsed: true },
      { key: "styles", selector: ".live-control-style-tools", label: "Escenas rápidas", minTier: "advanced", defaultCollapsed: true },
      { key: "shortcuts", selector: ".live-control-shortcuts", label: "Atajos y ayuda", minTier: "pro", defaultCollapsed: true },
    ],
    instrument: [
      { key: "synth", selector: ".instrument-controls", label: "Síntesis", minTier: "essential" },
      { key: "sampler", selector: ".mic-sampler", label: "Sampler de micro", minTier: "advanced", defaultCollapsed: true },
      { key: "piano", selector: "#piano", label: "Teclado", minTier: "essential" },
      { key: "clip", selector: ".clip-grid", label: "Clip", minTier: "advanced", defaultCollapsed: true },
    ],
    theremin: [
      { key: "surface", selector: ".theremin-container", label: "Superficie", minTier: "essential" },
      { key: "controls", selector: ".theremin-controls", label: "Controles", minTier: "advanced", defaultCollapsed: true },
    ],
    sawblade: [
      { key: "surface", selector: ".sawblade-container", label: "Superficie", minTier: "essential" },
      { key: "controls", selector: ".sawblade-controls", label: "Controles", minTier: "advanced", defaultCollapsed: true },
    ],
    visualizer: [
      { key: "surface", selector: ".visualizer-container", label: "Escena", minTier: "essential" },
      { key: "controls", selector: ".visualizer-controls", label: "Controles", minTier: "advanced", defaultCollapsed: true },
    ],
    markov: [
      { key: "controls", selector: ".markov-controls", label: "Controles", minTier: "essential" },
    ],
    sonify: [
      { key: "controls", selector: ".sonify-grid", label: "Controles", minTier: "essential" },
    ],
  };

  // ========== WORKSPACE_PANEL_DOCS ==========
  const WORKSPACE_PANEL_DOCS = {
    mixer: {
      summary: "Secuenciador por pistas con control de patrones, mute/solo, fills y variaciones.",
      sections: [
        { title: "Flujo", items: ["Edita pasos por pista en la grilla.", "Usa Mute/Solo para limpiar el arreglo.", "Aplica Fill/Mutate para variaciones rapidas."] },
        { title: "Controles clave", items: ["Probabilidad por pista para grooves humanos.", "Swing/Humanize para mover el feel.", "Lock por pista para proteger partes importantes."] },
        { title: "Atajos", items: ["1..5 mutean pistas rapidas.", "Shift+M ejecuta Mutate.", "Shift+F ejecuta Fill.", "Shift+R restaura patrones base."] },
        { title: "Errores comunes", items: ["Si no suena una pista: revisa Mute/Solo y volumen de canal.", "Si cambia demasiado: baja Chaos y Humanize.", "Si un patron no cambia: la pista puede estar en Lock."] },
        { title: "Flujo pro recomendado", items: ["Construye primero kick+bass.", "Luego fija snare/clap y deja hats para variaciones.", "Guarda escena A estable y usa B/C para riesgo."] },
      ],
    },
    master: {
      summary: "Control global de mezcla, buses, dynamics, escenas y rendimiento.",
      sections: [
        { title: "Flujo", items: ["Ajusta volumenes de bus Drums/Music.", "Configura compresion, ceiling y color master.", "Guarda escenas A/B/C para cambios rapidos."] },
        { title: "Controles clave", items: ["Sidechain y fuente sidechain.", "Cue/prelisten y split de salida.", "Panic para apagar audio inmediatamente."] },
        { title: "Atajos", items: ["Space Play/Stop global.", "Shift+P ejecuta Panic.", "Shift+A/B/C carga escenas guardadas.", "Alt+2 enfoca panel Master."] },
        { title: "Errores comunes", items: ["Si hay bombeo excesivo: reduce Sidechain o cambia fuente.", "Si distorsiona: baja Drive/Fuzz y revisa Ceiling.", "Si no oyes cue: revisa cue volume y modo mix/split."] },
        { title: "Flujo pro recomendado", items: ["Deja headroom en buses antes de comprimir.", "Usa escenas para transiciones, no cambios bruscos manuales.", "Reserva Panic para situaciones de feedback o ruido residual."] },
      ],
    },
    autodj: {
      summary: "Motor Auto DJ para evolucion automatica de patrones, tono y performance con control fino en vivo.",
      sections: [
        { title: "Flujo", items: ["Activa Auto DJ y ajusta intensidad/estabilidad.", "Define genero, escala y longitud de frase.", "Usa modos Live/Concierto/Ceremonia para sets largos."] },
        { title: "Controles clave", items: ["Tempo Lock fija BPM objetivo del motor.", "Transition FX suaviza cambios entre bloques.", "Ritual Drift agrega variacion progresiva controlada."] },
        { title: "Atajos y uso rapido", items: ["Enfoca el panel desde launcher Auto DJ.", "Usa Play/Pause del header del panel para intervenir rapido.", "Guarda escena cuando encuentres una combinacion estable."] },
        { title: "Errores comunes", items: ["Si cambia demasiado: sube estabilidad y baja intensidad.", "Si suena plano: sube tone amount o melody range.", "Si tempo deriva: activa Tempo Lock y fija BPM."] },
      ],
    },
    instrument: {
      summary: "Sintetizador principal con teclado, acordes, arp, clip y sampler de micro.",
      sections: [
        { title: "Flujo", items: ["Elige preset y toca con teclado o piano visual.", "Usa chord/arp/voice mode para comportamiento armonico.", "Graba toma de micro para tocarla como instrumento."] },
        { title: "Controles clave", items: ["Latch mantiene notas hasta soltarlas manualmente.", "Arp inactivo evita repeticiones automaticas.", "Escape corta las notas al instante."] },
        { title: "Atajos", items: ["Mapa clásico: A W S E ...", "Mapa completo: Z S X D ... Q 2 W ...", "Z/X (clásico) cambia octava.", "Escape corta notas retenidas."] },
        { title: "Errores comunes", items: ["Nota repetida: revisa Arp y Latch.", "No suena: asegurate de no estar en mic-sample sin take.", "Sustain largo: baja release o usa voice mono."] },
        { title: "Flujo pro recomendado", items: ["Diseña el timbre sin efectos extremos al inicio.", "Activa clip armado para capturar ideas.", "Usa sampler de micro para texturas unicas y capas."] },
      ],
    },
    theremin: {
      summary: "Control expresivo continuo por posicion de puntero con modulacion en tiempo real.",
      sections: [
        { title: "Flujo", items: ["Activa Theremin.", "Mueve horizontal para tono y vertical para amplitud.", "Ajusta vibrato, forma y respuesta para mas precision."] },
        { title: "Controles clave", items: ["Modo edge-infinite para recorrido extendido.", "Play/Pause del bloque controla solo este modulo.", "Stop global corta tambien la salida theremin."] },
        { title: "Atajos", items: ["Shift+O activa/desactiva Theremin.", "Shift+I fullscreen de Theremin.", "Alt+5 enfoca panel Theremin."] },
        { title: "Errores comunes", items: ["Si no responde: revisa que este activo.", "Si salta mucho el tono: baja sensibilidad o suavizado.", "Si no para: usa Pause del panel o Stop global."] },
        { title: "Flujo pro recomendado", items: ["Empieza con rango estrecho y abre gradualmente.", "Graba pasajes cortos para evitar derivas largas.", "Combina con reverb moderada para mantener definicion."] },
      ],
    },
    sawblade: {
      summary: "Emulacion de sierra musical (arco/baqueta) con timbre friccionado.",
      sections: [
        { title: "Flujo", items: ["Activa Sierra.", "Selecciona modo Arco o Baqueta.", "Modula tension y brillo para el color final."] },
        { title: "Controles clave", items: ["Baqueta es mas percusiva, Arco mas sostenido.", "Stop global y pause del panel detienen su bus.", "Si hay ruido residual usa Panic o Escape."] },
        { title: "Atajos", items: ["Alt+5 para foco cercano (Theremin/Sierra stack).", "Play/Pause del header controla el modulo.", "Stop global limpia colas activas."] },
        { title: "Errores comunes", items: ["En baqueta con ruido: baja excitacion y brillo.", "Sin sonido: revisa que Sierra este activa.", "Cruce con Lab: usa stop del modulo y verifica dron inactivo."] },
        { title: "Flujo pro recomendado", items: ["Usa Arco para capas largas.", "Usa Baqueta para acentos cortos.", "Automatiza tension lentamente para transiciones organicas."] },
      ],
    },
    visualizer: {
      summary: "Motor visual reactivo a audio con modos, capas media y escena expandida.",
      sections: [
        { title: "Flujo", items: ["Elige modo visual (wave/spectrum/bars/circle).", "Ajusta glow, trails, particles y mezcla de fondo.", "Carga imagen/video/embed para capas extras."] },
        { title: "Controles clave", items: ["Fullscreen del panel expande visual al maximo.", "Pause del panel congela render sin parar audio.", "Escenas visuales guardan estado para recall rapido."] },
        { title: "Atajos", items: ["Shift+U fullscreen de visualizador.", "Alt+6 enfoca visualizador.", "Play/Pause en header del panel."] },
        { title: "Errores comunes", items: ["Si se ve pequeno: usa fullscreen del panel.", "Si no actualiza: revisa Pause del visualizador.", "Si va lento: baja particles/glow o calidad."] },
        { title: "Flujo pro recomendado", items: ["Configura una escena limpia para base.", "Prepara una escena intensa para drops.", "Usa background media con mezcla moderada para no saturar."] },
      ],
    },
    markov: {
      summary: "Generador de patrones por cadenas de Markov para variacion controlada.",
      sections: [
        { title: "Flujo", items: ["Entrena con Learn sobre patrones actuales.", "Genera nuevas variaciones con Generate.", "Ajusta temperature, density y similarity."] },
        { title: "Controles clave", items: ["Pause bloquea generacion sin perder modelo.", "Preserve anchors mantiene golpes clave.", "Trabaja mejor con escenas y auto-composer."] },
        { title: "Atajos", items: ["Play/Pause del header para activar o congelar Markov.", "Alt+4 para llegar rapido a la zona de generacion.", "Escenas A/B/C guardan resultados utiles."] },
        { title: "Errores comunes", items: ["Generate sin cambios: haz Learn primero.", "Cambios demasiado extremos: baja temperature.", "Sin groove: sube similarity y preserva anchors."] },
        { title: "Flujo pro recomendado", items: ["Entrena sobre un loop estable.", "Genera en lotes cortos y compara.", "Consolida en escena cuando encuentres variacion buena."] },
      ],
    },
    sonify: {
      summary: "Laboratorio sonico para mapear parametros abstractos a cambios musicales.",
      sections: [
        { title: "Flujo", items: ["Mapea color/material/macro/vibe.", "Usa Random Pro para explorar patches.", "Activa Drone como capa base continua."] },
        { title: "Controles clave", items: ["Pause congela cambios del lab.", "Dron inactivo y Stop eliminan fondo residual.", "Mapeo puede automatizar timbre y movimiento."] },
        { title: "Atajos", items: ["Botones Mapear y Random Pro para iterar rapido.", "Play/Pause del header para control independiente.", "Shift+P (panic) si hay fondo persistente."] },
        { title: "Errores comunes", items: ["Sigue sonando: verifica dron inactivo y pausa activa.", "No responde al mapear: revisa que no este pausado.", "Demasiado caotico: baja macro/vibe y remapea."] },
        { title: "Flujo pro recomendado", items: ["Mapea primero parametros suaves.", "Introduce Random Pro en momentos de transicion.", "Guarda escena tras cada patch util para no perderlo."] },
      ],
    },
    tracks: {
      summary: "Gestor de pistas para importar audio, mutear/solear rapido y controlar color, tags y prioridad.",
      sections: [
        { title: "Flujo", items: ["Importa archivos o URL.", "Organiza cada pista por color y tags.", "Usa panel rapido de M/S para balancear el arreglo."] },
        { title: "Controles clave", items: ["Mute All / Unmute All / Solo Off para limpieza instantanea.", "Ajusta ganancia por pista antes de enviar al master.", "Activa solo temporal para aislar problemas de mezcla."] },
        { title: "Errores comunes", items: ["Si no suena una pista importada: revisa formato y nivel.", "Si todo queda en silencio: revisa Solo Off.", "Si clippea: baja ganancia por pista o bus."] },
      ],
    },
    livecontrol: {
      summary: "Panel de control en vivo: WebSocket, MIDI, reactor y controles de respuesta rapida.",
      sections: [
        { title: "Flujo", items: ["Conecta WS/MIDI.", "Configura mapeo Learn.", "Lanza acciones con Reactor en compases clave."] },
        { title: "Controles clave", items: ["Mono check para validar traduccion en PA.", "PDC para compensar latencia.", "Reactor Hit para acentos de directo."] },
        { title: "Errores comunes", items: ["Si MIDI no responde: revisa permisos del navegador.", "Si hay desfase: ejecuta Measure PDC.", "Si WS cae: reconecta y valida endpoint."] },
      ],
    },
    guide: {
      summary: "Guias de estilo y modo examen para practicar objetivos por genero con score y precision.",
      sections: [
        { title: "Flujo", items: ["Carga una guia.", "Aplica estilo base.", "Completa objetivos secuenciales y sube score."] },
        { title: "Controles clave", items: ["Modo Examen valida en tiempo real.", "Modo Experto endurece los umbrales.", "Siguiente Objetivo avanza manualmente si procede."] },
        { title: "Errores comunes", items: ["Si no sube score: revisa objetivo activo.", "Si precision baja: evita cambios fuera de objetivo.", "Si timer no corre: activa modo examen."] },
      ],
    },
    midi: {
      summary: "Ruteo y mapeo MIDI con learn, presets de mapeo y estado de entradas/salidas.",
      sections: [
        { title: "Flujo", items: ["Activa MIDI.", "Arma Learn.", "Asigna controles fisicos a parametros clave."] },
        { title: "Controles clave", items: ["Guardar MIDI Map para reusar setup.", "Reset MIDI Map para limpiar conflictos.", "Filtra canal/dispositivo si hay dobles mensajes."] },
        { title: "Errores comunes", items: ["NotAllowedError: concede permisos MIDI.", "SysEx bloqueado: reactivar en permisos del sitio.", "Saltos de valor: usa soft takeover si aplica."] },
      ],
    },
    harmony: {
      summary: "Motor armonico: tonalidad, escala, progresion, acordes y generacion de bass line.",
      sections: [
        { title: "Flujo", items: ["Elige tonalidad y escala.", "Selecciona progresion/preset.", "Genera bass y avanza acordes por seccion."] },
        { title: "Controles clave", items: ["Aplicar base de mixer sincroniza con pistas.", "Auto-avance mantiene movimiento armonico.", "Generar Bass crea patron alineado a acordes."] },
        { title: "Errores comunes", items: ["Si no cambia acorde: revisa Auto-avance.", "Si bass no encaja: confirma escala activa.", "Si suena monotono: alterna progresion y rango."] },
      ],
    },
    aiagent: {
      summary: "Asistente de IA para ejecutar comandos musicales y proponer cambios de produccion.",
      sections: [
        { title: "Flujo", items: ["Selecciona proveedor/modelo.", "Escribe objetivo musical claro.", "Aplica acciones propuestas y refina."] },
        { title: "Controles clave", items: ["Auto-aplicar acelera iteracion.", "Prompts rapidos para arranque.", "Test valida conexion del proveedor."] },
        { title: "Errores comunes", items: ["Si no responde: revisa API key y red.", "Si aplica demasiado: desactiva Auto-aplicar.", "Si no suena como esperas: pide instrucciones mas concretas."] },
      ],
    },
    freeverb: {
      summary: "Reverb global con control de room, damping y mezcla para cohesionar la escena.",
      sections: [
        { title: "Flujo", items: ["Activa Freeverb.", "Ajusta room/damping.", "Compensa wet/dry para no perder definicion."] },
        { title: "Controles clave", items: ["Wet alto para atmosferas.", "Dry alto para mezcla definida.", "Damping controla brillo de cola."] },
        { title: "Errores comunes", items: ["Si embarra: baja wet y room.", "Si suena opaco: reduce damping.", "Si hay fatiga: evita cola excesiva en sesiones largas."] },
      ],
    },
    automation: {
      summary: "Automatizacion por lanes, captura por pasos y modos Read/Write para mezcla y performance.",
      sections: [
        { title: "Flujo", items: ["Elige parametro.", "Activa Write o Capture Step.", "Reproduce en Read y ajusta trim."] },
        { title: "Controles clave", items: ["Clear Lane limpia solo el lane actual.", "Clear Latch suelta valores retenidos.", "Quantize/Smooth mejora transiciones."] },
        { title: "Errores comunes", items: ["Si no escribe: verifica escritura activa.", "Si no lee: activa lectura.", "Si hay saltos: suaviza puntos o baja resolucion de captura."] },
      ],
    },
    metering: {
      summary: "Medicion profesional de niveles, correlacion y dinamica para evitar saturacion y fase.",
      sections: [
        { title: "Flujo", items: ["Abre medidores durante mezcla.", "Controla pico y RMS.", "Verifica correlacion en pasajes amplios."] },
        { title: "Controles clave", items: ["Alertas de clipping.", "Lectura de headroom real.", "Chequeo de balance entre buses."] },
        { title: "Errores comunes", items: ["Si marca clipping: baja bus/master.", "Si correlacion cae: revisa stereo widening.", "Si CPU sube: baja tasa de refresco visual."] },
      ],
    },
    multiband: {
      summary: "Compresion multibanda para estabilizar graves, medios y agudos sin perder pegada.",
      sections: [
        { title: "Flujo", items: ["Activa multiband.", "Ajusta cruces.", "Compensa makeup gain por banda."] },
        { title: "Controles clave", items: ["Low band controla subgrave.", "Mid band limpia mezcla central.", "High band contiene dureza y sibilancia."] },
        { title: "Errores comunes", items: ["Si bombea: baja ratio/threshold en low.", "Si pierde vida: reduce compresion en mid/high.", "Si cambia timbre: revisa gains de salida por banda."] },
      ],
    },
    export: {
      summary: "Exportacion de mezcla final, stems y snapshots para compartir o postproducir.",
      sections: [
        { title: "Flujo", items: ["Define formato/duracion.", "Exporta master o stems.", "Verifica nivel final antes de render."] },
        { title: "Controles clave", items: ["Export Stems para mezcla externa.", "Snapshot para recuperar estado exacto.", "Nombra versiones por fecha/estilo."] },
        { title: "Errores comunes", items: ["Archivo vacio: revisa Play/Stop y ruteo.", "Distorsion en export: deja headroom.", "Desfase entre stems: revisa PDC y latencia."] },
      ],
    },
    promidi: {
      summary: "Herramientas MIDI avanzadas para mapeo pro, sincronizacion y control por hardware.",
      sections: [
        { title: "Flujo", items: ["Configura dispositivo.", "Asigna mappings avanzados.", "Guarda perfil para directo/estudio."] },
        { title: "Controles clave", items: ["Learn con filtros.", "Gestor de conflictos de atajos.", "Persistencia de perfiles."] },
        { title: "Errores comunes", items: ["Control duplicado: limpia mapping conflictivo.", "Latencia percibida: ajusta audio timing.", "Permisos revocados: reconcede acceso MIDI."] },
      ],
    },
    aichat: {
      summary: "Chat operativo para iterar con la IA sobre beat, mezcla, armonia y arreglo en tiempo real.",
      sections: [
        { title: "Flujo", items: ["Define objetivo (genero, BPM, energia).", "Pide acciones concretas.", "Aplica, escucha y corrige iterativamente."] },
        { title: "Controles clave", items: ["Historial para mantener contexto.", "Prompts rapidos para empezar.", "Auto-aplicar solo cuando tengas confianza."] },
        { title: "Errores comunes", items: ["Respuesta vaga: pide parametros numericos.", "Cambios excesivos: limita alcance por bloque.", "No suena al genero: fija fidelidad y bancos de instrumento."] },
      ],
    },
  };

  // Exports
  window.WORKSPACE_PANEL_SHORT = WORKSPACE_PANEL_SHORT;
  window.WORKSPACE_PANEL_TITLES_I18N = WORKSPACE_PANEL_TITLES_I18N;
  window.WORKSPACE_PANEL_TITLES = WORKSPACE_PANEL_TITLES;
  window.WORKSPACE_PANEL_SECTION_DEFS = WORKSPACE_PANEL_SECTION_DEFS;
  window.WORKSPACE_PANEL_DOCS = WORKSPACE_PANEL_DOCS;

  console.log('[WorkspaceUI] Módulo cargado (5 constantes)');
})();
