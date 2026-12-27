/**
 * ============================================================================
 *  NEON GRID MIXER - UI Config
 * ============================================================================
 *  Configuraciones de interfaz de usuario, textos i18n y tooltips.
 *
 *  Responsabilidades:
 *  - Presets de percusión y parámetros
 *  - Títulos de paneles del workspace
 *  - Documentación de paneles
 *  - Tooltips multiidioma
 *  - Textos de UI (español, inglés, euskera)
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // SISTEMA DE PRESETS DE PERCUSIÓN
  // ============================================

  // FUENTE ÚNICA (unificación 2026-07-04): incluye los presets industriales que
  // antes solo vivían en la copia superset de app.js (y la sombreaban en runtime).
  const DRUM_PRESETS = {
    kick: ["808", "909", "acoustic", "industrial", "minimal", "gabber", "industrialkick"],
    snare: ["808", "909", "acoustic", "clap909", "noise", "rim", "industrialsnare"],
    hihat: ["808closed", "808open", "909closed", "acoustic", "metallic", "noise", "chains"],
    bass: ["sub", "acid", "fm", "distorted", "reese", "industrialbass", "gatedsynth"],
    clap: ["909", "808", "reverb", "layered", "snap", "clang"],
  };

  // OJO: ESTA COPIA NO MANDA. `window.DRUM_PRESET_PARAMS` lo escribe
  // src/config/ui-configs.js, que carga DESPUÉS (index.html 5355 contra 4326), así que los
  // parámetros que usa set-drum-preset.js son los de allí y editar aquí no tiene efecto.
  // Lo que SÍ manda de este archivo es `DRUM_PRESETS` (la lista de presets válidos), que es
  // el único sitio donde vive. Las dos tablas ya divergen: en 2026-09-21 la lista declaraba
  // seis presets industriales que la tabla de parámetros no tenía, y el resultado era un kit
  // que se quedaba con los valores del género anterior.
  const DRUM_PRESET_PARAMS = {
    kick: {
      "808": { pitch: -5, decay: 0.6, attack: 0, filter: 1, drive: 0.1 },
      "909": { pitch: 0, decay: 0.4, attack: 0.02, filter: 0.9, drive: 0.2 },
      "acoustic": { pitch: -1, decay: 0.5, attack: 0.015, filter: 0.82, drive: 0.08, volume: 0.96 },
      "industrial": { pitch: -2, decay: 0.5, attack: 0.01, filter: 0.7, drive: 0.6 },
      "minimal": { pitch: 2, decay: 0.3, attack: 0, filter: 1, drive: 0 },
      "gabber": { pitch: -8, decay: 0.7, attack: 0, filter: 0.6, drive: 0.9 },
    },
    snare: {
      "808": { pitch: 0, decay: 0.3, attack: 0, filter: 1, drive: 0.1 },
      "909": { pitch: 2, decay: 0.45, attack: 0.01, filter: 0.85, drive: 0.15 },
      "acoustic": { pitch: 1, decay: 0.38, attack: 0.012, filter: 0.8, drive: 0.06, volume: 0.92 },
      "clap909": { pitch: 0, decay: 0.4, attack: 0.02, filter: 0.9, drive: 0.2 },
      "noise": { pitch: 5, decay: 0.25, attack: 0, filter: 0.7, drive: 0.3 },
      "rim": { pitch: 8, decay: 0.15, attack: 0, filter: 1, drive: 0.05 },
    },
    hihat: {
      "808closed": { pitch: 0, decay: 0.1, attack: 0, filter: 0.8, drive: 0 },
      "808open": { pitch: 0, decay: 0.5, attack: 0, filter: 0.75, drive: 0 },
      "909closed": { pitch: 3, decay: 0.12, attack: 0, filter: 0.9, drive: 0.1 },
      "acoustic": { pitch: 1, decay: 0.14, attack: 0, filter: 0.78, drive: 0.03, volume: 0.82 },
      "metallic": { pitch: 5, decay: 0.2, attack: 0, filter: 1, drive: 0.15 },
      "noise": { pitch: 0, decay: 0.15, attack: 0, filter: 0.6, drive: 0.2 },
    },
    bass: {
      "sub": { pitch: 0, decay: 0.7, attack: 0, filter: 0.3, drive: 0 },
      "acid": { pitch: 0, decay: 0.5, attack: 0.01, filter: 0.4, drive: 0.3 },
      "fm": { pitch: 0, decay: 0.45, attack: 0, filter: 0.8, drive: 0.1 },
      "distorted": { pitch: -2, decay: 0.55, attack: 0, filter: 0.6, drive: 0.7 },
      "reese": { pitch: 0, decay: 0.6, attack: 0.02, filter: 0.5, drive: 0.25 },
    },
    clap: {
      "909": { pitch: 0, decay: 0.4, attack: 0.03, filter: 0.85, drive: 0.1 },
      "808": { pitch: -2, decay: 0.3, attack: 0.02, filter: 0.9, drive: 0.05 },
      "reverb": { pitch: 0, decay: 0.7, attack: 0.03, filter: 0.8, drive: 0 },
      "layered": { pitch: 2, decay: 0.5, attack: 0.04, filter: 0.85, drive: 0.15 },
      "snap": { pitch: 5, decay: 0.2, attack: 0, filter: 1, drive: 0 },
    },
  };

  const DRUM_PARAMS_LIST = ["pitch", "decay", "attack", "filter", "drive", "volume"];

  // ============================================
  // TÍTULOS DE PANELES DEL WORKSPACE
  // ============================================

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

  // Abreviaturas cortas distintivas para dock de minimizados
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

  // ============================================
  // DOCUMENTACIÓN DE PANELES
  // ============================================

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

  // ============================================
  // TOOLTIPS POR ID (ESPAÑOL)
  // ============================================

  // ============================================
  // TOOLTIPS EN INGLÉS
  // ============================================

  // ============================================
  // TOOLTIPS EN EUSKERA
  // ============================================

  // ============================================
  // TEXTOS DE UI MULTIIDIOMA
  // ============================================

  const UI_TEXT = {
    es: {
      play: "Play",
      stop: "Stop",
      tooltipsOn: "Ayuda visible",
      tooltipsOff: "Ayuda oculta",
      calmOn: "Enfoque guiado activo",
      calmOff: "Enfoque guiado inactivo",
      hoverOn: "Ayuda al pasar activa",
      hoverOff: "Ayuda al pasar inactiva",
      docTitle: "Documentacion",
      docMissingSummary: "Documentacion no disponible para este bloque.",
      docMissingSection: "Estado",
      docMissingItem: "Sin contenido especifico en esta version.",
      viewFull: "Completa",
      viewCompact: "Compacta",
      viewSteps: "Solo Steps",
      workflowCreate: "Crear",
      workflowConfig: "Configurar",
      workflowMixed: "Equilibrado",
      workspaceProduction: "Producción",
      workspacePerformance: "Directo",
      workspaceEdit: "Edición",
      toggleDetailBasic: "Modo Basico",
      toggleDetailPro: "Modo Pro",
      uiLabel: "UI",
      tipsLabel: "Tips",
      languageLabel: "Idioma",
      hoverLabel: "Hover",
      themeLabel: "Tema",
      sectionScene: "Escena",
      sectionUi: "Vista y UI",
      sectionNav: "Navegacion y Paneles",
      sectionPerf: "Rendimiento",
      sectionLayout: "Layout",
      sidebarMix: "Mezcla",
      sidebarProduce: "Crear",
      sidebarDesign: "Sonido",
      sidebarPerform: "Directo",
      sidebarAll: "Todo",
      sidebarTools: "Control",
      statusState: "Estado",
      statusStyle: "Estilo",
      statusClip: "Clip",
      statusPlaying: "reproduciendo",
      statusStopped: "detenido",
      clipEmpty: "vacio",
      clipModeMelodyDirect: "Melodia directa",
      melody: "Melodia",
      markovPaused: "Pausado",
      markovStatus: "Estado",
      mode: "Modo",
      section: "Section",
      steps: "pasos",
      arrangeOn: "Arrangement activo",
      arrangeOff: "Arrangement inactivo",
      panelMinimize: "Minimizar panel",
      panelExpand: "Expandir panel",
      panelRestore: "Restaurar panel",
      panelDocs: "Ver documentacion del bloque",
      panelMoveUp: "Mover arriba",
      panelMoveDown: "Mover abajo",
      panelPinHint: "Fijar panel (ciclo: arriba -> derecha -> footer -> izquierda -> esquinas)",
      panelPinnedAt: "Fijado",
      panelPinnedClick: "Pulsa para cambiar posición",
      panelHome: "Restaurar posición inicial",
      panelPlay: "Iniciar panel",
      panelPause: "Pausar panel",
      panelBasic: "Panel basico",
      panelFullscreen: "Pantalla completa",
      panelExitFullscreen: "Salir de pantalla completa",
      panelResetSize: "Reset tamaño",
      wsConnect: "WS Conectar",
      wsDisconnect: "WS Desconectar",
      midiSelectIn: "Selecciona MIDI In",
      midiOn: "MIDI activo",
      midiOff: "MIDI inactivo",
      songPlay: "Play canción",
      songStop: "Detener canción",
      songNoFile: "Canción: sin archivo cargado.",
      songReady: "lista",
      songPlaying: "Reproduciendo",
      songImported: "importada",
      songLoaded: "Canción cargada",
      songLoadError: "Canción: no se pudo leer el archivo.",
      songInvalid: "Canción inválida o formato no soportado.",
      loopOn: "Bucle activo",
      loopOff: "Bucle inactivo",
      webcamOn: "Cámara activa",
      webcamOff: "Cámara inactiva",
      freeverbOn: "Freeverb activa",
      freeverbOff: "Freeverb inactiva",
      guideExamOn: "Modo examen activo",
      guideExamOff: "Modo examen inactivo",
      guideExpertOn: "Modo experto activo",
      guideExpertOff: "Modo experto inactivo",
      objective: "Objetivo",
      guideExamDisabled: "examen desactivado.",
      guideCompleted: "guia completada.",
      score: "Score",
      certification: "Certificacion",
      certExpert: "experto",
      certObtained: "obtenida",
      certPending: "pendiente",
      certReady: "lista para validar",
      certInProgress: "en progreso",
      time: "Tiempo",
      precision: "Precision",
      best: "mejor",
      conflictsNone: "Conflictos: ninguno",
    },
    en: {
      play: "Play",
      stop: "Stop",
      tooltipsOn: "Tooltips On",
      tooltipsOff: "Tooltips Off",
      calmOn: "Focus On",
      calmOff: "Focus Off",
      hoverOn: "Hover Assist On",
      hoverOff: "Hover Assist Off",
      docTitle: "Documentation",
      docMissingSummary: "Documentation is not available for this panel.",
      docMissingSection: "Status",
      docMissingItem: "No specific content in this version.",
      viewFull: "Full",
      viewCompact: "Compact",
      viewSteps: "Steps Only",
      workflowCreate: "Create",
      workflowConfig: "Configure",
      workflowMixed: "Balanced",
      workspaceProduction: "Production",
      workspacePerformance: "Live",
      workspaceEdit: "Edit",
      toggleDetailBasic: "Basic Mode",
      toggleDetailPro: "Pro Mode",
      uiLabel: "UI",
      tipsLabel: "Tips",
      languageLabel: "Language",
      hoverLabel: "Hover",
      themeLabel: "Theme",
      sectionScene: "Scene",
      sectionUi: "View & UI",
      sectionNav: "Navigation & Panels",
      sectionPerf: "Performance",
      sectionLayout: "Layout",
      sidebarMix: "Mix",
      sidebarProduce: "Create",
      sidebarDesign: "Sound",
      sidebarPerform: "Live",
      sidebarAll: "All",
      sidebarTools: "Control",
      statusState: "State",
      statusStyle: "Style",
      statusClip: "Clip",
      statusPlaying: "playing",
      statusStopped: "stopped",
      clipEmpty: "empty",
      clipModeMelodyDirect: "Direct melody",
      melody: "Melody",
      markovPaused: "Paused",
      markovStatus: "State",
      mode: "Mode",
      section: "Section",
      steps: "steps",
      arrangeOn: "Arrange On",
      arrangeOff: "Arrange Off",
      panelMinimize: "Minimize panel",
      panelExpand: "Expand panel",
      panelRestore: "Restore panel",
      panelDocs: "Open panel documentation",
      panelMoveUp: "Move up",
      panelMoveDown: "Move down",
      panelPinHint: "Pin panel (cycle: top -> right -> footer -> left -> corners)",
      panelPinnedAt: "Pinned",
      panelPinnedClick: "Click to change position",
      panelHome: "Restore initial position",
      panelPlay: "Start panel",
      panelPause: "Pause panel",
      panelBasic: "Basic panel",
      panelFullscreen: "Fullscreen",
      panelExitFullscreen: "Exit fullscreen",
      panelResetSize: "Reset size",
      wsConnect: "WS Connect",
      wsDisconnect: "WS Disconnect",
      midiSelectIn: "Select MIDI In",
      midiOn: "MIDI On",
      midiOff: "MIDI Off",
      songPlay: "Play song",
      songStop: "Stop song",
      songNoFile: "Song: no file loaded.",
      songReady: "ready",
      songPlaying: "Playing",
      songImported: "imported",
      songLoaded: "Song loaded",
      songLoadError: "Song: could not read file.",
      songInvalid: "Invalid song or unsupported format.",
      loopOn: "Loop On",
      loopOff: "Loop Off",
      webcamOn: "Webcam On",
      webcamOff: "Webcam Off",
      freeverbOn: "Freeverb On",
      freeverbOff: "Freeverb Off",
      guideExamOn: "Exam Mode On",
      guideExamOff: "Exam Mode Off",
      guideExpertOn: "Expert Mode On",
      guideExpertOff: "Expert Mode Off",
      objective: "Objective",
      guideExamDisabled: "exam disabled.",
      guideCompleted: "guide completed.",
      score: "Score",
      certification: "Certification",
      certExpert: "expert",
      certObtained: "obtained",
      certPending: "pending",
      certReady: "ready to validate",
      certInProgress: "in progress",
      time: "Time",
      precision: "Precision",
      best: "best",
      conflictsNone: "Conflicts: none",
      perfLogsShow: "Show Logs",
      perfLogsHide: "Hide Logs",
      telemetryNone: "No telemetry data yet.",
      testAudioStart: "Audio test 30s",
      testAudioStop: "Stop test",
      meterStart: "Start",
      meterStop: "Stop",
      clockRunning: "Clock: Running",
      clockStopped: "Clock: Stopped",
      riskSnapshots: "Risk snapshots",
      autoOn: "on",
      autoOff: "off",
      exporting: "Exporting...",
      exportDone: "Export complete!",
      exportMaster: "Export Master",
    },
    eu: {
      play: "Play",
      stop: "Stop",
      tooltipsOn: "Argibideak On",
      tooltipsOff: "Argibideak Off",
      calmOn: "Fokua On",
      calmOff: "Fokua Off",
      hoverOn: "Hover Assist On",
      hoverOff: "Hover Assist Off",
      docTitle: "Dokumentazioa",
      docMissingSummary: "Bloke honetarako dokumentazioa ez dago eskuragarri.",
      docMissingSection: "Egoera",
      docMissingItem: "Bertsio honetan ez dago eduki espezifikorik.",
      viewFull: "Osoa",
      viewCompact: "Trinkoa",
      viewSteps: "Step-ak Bakarrik",
      workflowCreate: "Sortu",
      workflowConfig: "Konfiguratu",
      workflowMixed: "Orekatua",
      workspaceProduction: "Ekoizpena",
      workspacePerformance: "Zuzenean",
      workspaceEdit: "Edizioa",
      toggleDetailBasic: "Oinarrizko Modua",
      toggleDetailPro: "Pro Modua",
      uiLabel: "UI",
      tipsLabel: "Argibideak",
      languageLabel: "Hizkuntza",
      hoverLabel: "Hover",
      themeLabel: "Gaia",
      sectionScene: "Eszena",
      sectionUi: "Ikuspegia eta UI",
      sectionNav: "Nabigazioa eta Panelak",
      sectionPerf: "Errendimendua",
      sectionLayout: "Layout",
      sidebarMix: "Mix",
      sidebarProduce: "Produzitu",
      sidebarDesign: "Diseinu",
      sidebarPerform: "Jokatu",
      sidebarAll: "Guztia",
      sidebarTools: "Tresnak",
      statusState: "Egoera",
      statusStyle: "Estiloa",
      statusClip: "Clip",
      statusPlaying: "erreproduzitzen",
      statusStopped: "geldituta",
      clipEmpty: "hutsa",
      clipModeMelodyDirect: "Melodia zuzena",
      melody: "Melodia",
      markovPaused: "Pausatuta",
      markovStatus: "Egoera",
      mode: "Modua",
      section: "Sekzioa",
      steps: "urrats",
      arrangeOn: "Arrange On",
      arrangeOff: "Arrange Off",
      panelMinimize: "Panela minimizatu",
      panelExpand: "Panela zabaldu",
      panelRestore: "Panela leheneratu",
      panelDocs: "Panelaren dokumentazioa ikusi",
      panelMoveUp: "Gora mugitu",
      panelMoveDown: "Behera mugitu",
      panelPinHint: "Panela finkatu (zikloa: goian -> eskuin -> footer -> ezker -> izkinak)",
      panelPinnedAt: "Finkatua",
      panelPinnedClick: "Klik egin posizioa aldatzeko",
      panelHome: "Hasierako posizioa leheneratu",
      panelPlay: "Panela hasi",
      panelPause: "Panela pausatu",
      panelBasic: "Oinarrizko panela",
      panelFullscreen: "Pantaila osoa",
      panelExitFullscreen: "Pantaila osotik irten",
      panelResetSize: "Tamaina berrezarri",
      wsConnect: "WS Konektatu",
      wsDisconnect: "WS Deskonektatu",
      midiSelectIn: "MIDI In hautatu",
      midiOn: "MIDI On",
      midiOff: "MIDI Off",
      songPlay: "Abestia Play",
      songStop: "Abestia Gelditu",
      songNoFile: "Abestia: ez dago fitxategirik kargatuta.",
      songReady: "prest",
      songPlaying: "Erreproduzitzen",
      songImported: "inportatua",
      songLoaded: "Abestia kargatuta",
      songLoadError: "Abestia: ezin izan da fitxategia irakurri.",
      songInvalid: "Abesti baliogabea edo formatua ez da onartzen.",
      loopOn: "Loop On",
      loopOff: "Loop Off",
      webcamOn: "Webcam On",
      webcamOff: "Webcam Off",
      freeverbOn: "Freeverb On",
      freeverbOff: "Freeverb Off",
      guideExamOn: "Azterketa Modua On",
      guideExamOff: "Azterketa Modua Off",
      guideExpertOn: "Aditu Modua On",
      guideExpertOff: "Aditu Modua Off",
      objective: "Helburua",
      guideExamDisabled: "azterketa desaktibatuta.",
      guideCompleted: "gida osatuta.",
      score: "Score",
      certification: "Ziurtapena",
      certExpert: "aditua",
      certObtained: "lortua",
      certPending: "zain",
      certReady: "baliozkotzeko prest",
      certInProgress: "prozesuan",
      time: "Denbora",
      precision: "Zehaztasuna",
      best: "onena",
      conflictsNone: "Gatazkak: bat ere ez",
      perfLogsShow: "Logak Ikusi",
      perfLogsHide: "Logak Ezkutatu",
      telemetryNone: "Telemetria daturik ez oraindik.",
      testAudioStart: "Audio Test 30s",
      testAudioStop: "Test Gelditu",
      meterStart: "Start",
      meterStop: "Stop",
      clockRunning: "Clock: Martxan",
      clockStopped: "Clock: Geldituta",
      riskSnapshots: "Arrisku snapshot-ak",
      autoOn: "on",
      autoOff: "off",
      exporting: "Esportatzen...",
      exportDone: "Esportazioa osatuta!",
      exportMaster: "Master Esportatu",
    },
  };

  // ============================================
  // FUNCIONES HELPER
  // ============================================

  const UI_LANGUAGE_SET = new Set(["es", "en", "eu"]);

  /**
   * Limpia texto de tooltip
   * @param {string} text - Texto a limpiar
   * @returns {string} Texto limpio
   */
  function cleanTooltipText(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  /**
   * Obtiene el idioma actual de la UI
   * @returns {string} Código de idioma ('es', 'en', 'eu')
   */
  function getUiLanguage() {
    const stateRef = typeof state !== 'undefined' ? state : {};
    return UI_LANGUAGE_SET.has(stateRef?.uiLanguage) ? stateRef.uiLanguage : "es";
  }

  /**
   * Traduce una clave de UI al idioma actual
   * @param {string} key - Clave de traducción
   * @returns {string} Texto traducido
   */
  function tUi(key) {
    const lang = getUiLanguage();
    return UI_TEXT[lang]?.[key] || UI_TEXT.es[key] || key;
  }

  /**
   * Obtiene el título de un panel del workspace
   * @param {string} key - ID del panel
   * @returns {string} Título traducido
   */
  function getWorkspacePanelTitle(key) {
    const lang = getUiLanguage();
    return WORKSPACE_PANEL_TITLES_I18N[lang]?.[key] || WORKSPACE_PANEL_TITLES[key] || key;
  }

  /**
   * Obtiene los presets de un instrumento de percusión
   * @param {string} instrument - Nombre del instrumento
   * @returns {string[]|null} Lista de presets
   */
  function getDrumPresets(instrument) {
    return DRUM_PRESETS[instrument] || null;
  }

  /**
   * Obtiene los parámetros de un preset de percusión
   * @param {string} instrument - Nombre del instrumento
   * @param {string} presetName - Nombre del preset
   * @returns {Object|null} Parámetros del preset
   */
  function getDrumPresetParams(instrument, presetName) {
    return DRUM_PRESET_PARAMS[instrument]?.[presetName] || null;
  }

  /**
   * Obtiene la documentación de un panel
   * @param {string} panelKey - ID del panel
   * @returns {Object|null} Documentación del panel
   */
  function getPanelDocs(panelKey) {
    return WORKSPACE_PANEL_DOCS[panelKey] || null;
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const UiConfig = {
    // Presets de percusión
    DRUM_PRESETS,
    DRUM_PRESET_PARAMS,
    DRUM_PARAMS_LIST,
    getDrumPresets,
    getDrumPresetParams,

    // Títulos de paneles
    WORKSPACE_PANEL_TITLES,
    WORKSPACE_PANEL_TITLES_I18N,
    WORKSPACE_PANEL_SHORT,
    getWorkspacePanelTitle,

    // Documentación
    WORKSPACE_PANEL_DOCS,
    getPanelDocs,

    // Textos de UI
    UI_TEXT,
    UI_LANGUAGE_SET,

    // Funciones helper
    cleanTooltipText,
    getUiLanguage,
    tUi,
  };

  // Exportación dual
  window.UiConfig = UiConfig;

  // Compatibilidad con constantes globales
  window.DRUM_PRESETS = DRUM_PRESETS;
  window.DRUM_PARAMS_LIST = DRUM_PARAMS_LIST;
  // export retirado (lote colisiones 2026-07-09): WORKSPACE_PANEL_TITLES_I18N —
  // copia RANCIA pisada por workspace-ui.js; su lector local (getWorkspacePanelTitle)
  // ya quedó pisado en la auditoría 07-08 (ver nota de abajo).
  window.UI_LANGUAGE_SET = UI_LANGUAGE_SET;
  // Exports RETIRADOS (consolidación de duplicados, sin efecto en runtime: estas
  // copias ya las pisaban sus fuentes únicas por orden de carga): DRUM_PRESET_PARAMS
  // (ui-configs.js), WORKSPACE_PANEL_TITLES/SHORT/DOCS (workspace-ui.js),
  // UI_TEXT (ui-text.js). Las const locales se conservan: este módulo las usa
  // internamente. Ver find-duplicate-globals.js.
  // TOOLTIP_HINTS_BY_ID/EN/EU: copias BORRADAS (2026-08-17). Su único lector local era
  // getTooltipById, que no llamaba nadie — 218 entradas duplicadas de tooltip-hints.js
  // (la fuente viva, que consume i18n-tooltips.js) esperando a divergir.

  // Funciones globales helper
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (cleanTooltipText)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (getUiLanguage)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (tUi)
  // export retirado (auditoría 2026-07-08): quedaba PISADO por el ganador de carga — cadáver que confundía al guardián src↔src. (getWorkspacePanelTitle)

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = UiConfig;
  }

  console.log('[UiConfig] Módulo cargado');

})();
