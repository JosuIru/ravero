/**
 * LO COMÚN DE LOS JUEGOS DE RAVERO (2026-09-30): las canciones (una por escalón, cruzadas en el
 * compás siguiente), la melodía y los golpes de la partitura, y el CONTROLADOR DE PARTIDA, que pone
 * lo que todo juego necesita y ninguno debería reescribir.
 *
 * JUEGO SIN FIN (2026-09-30, a petición): no hay vidas ni «fin de la partida». Las canciones son una
 * ESCALERA por la que se sube y se baja según cómo se juegue — partida.avanzar() / retroceder() — y
 * tras la última vuelve la primera, una vuelta más difícil. El objetivo no es pasar de nivel: es
 * seguir tocando. Fallar cuesta música (capas, canción), no la partida.
 *
 * NUNCA SE ATASCA: cambiar de canción no congela el juego (se sigue jugando mientras la siguiente se
 * descarga y entra en su compás); si la descarga falla, se queda en la que está; si el móvil suspende
 * el audio, el juego pasa a pausa y lo dice en vez de quedarse clavado; un error de carga se ve en
 * el lienzo y se reintenta con un toque.
 *
 * Lo que pone el controlador:
 *   · pantallas de carga (con progreso), inicio y pausa DENTRO del lienzo (clic, toque, Intro o espacio);
 *   · pausa con P o Esc que congela TAMBIÉN la música (suspende el AudioContext): los juegos que se
 *     mueven con el reloj de la canción no se descuadran al volver;
 *   · paso fijo de 1/60 s: el juego va igual en un móvil de 120 Hz que en uno lento;
 *   · pantalla completa (botón, tecla F y sola al empezar en un móvil), en horizontal si el móvil deja;
 *   · reinicio con R, récord por juego y MEJOR MARCA POR CANCIÓN (lo ganado en una estancia en ella;
 *     se anuncia al llegar y al superarla) — localStorage, si el navegador lo deja;
 *   · marcador con barra de progreso, partículas, sacudida de pantalla y rótulos;
 *   · botones táctiles que se comportan como teclas;
 *   · (2026-10-01) ELEGIR CANCIÓN en la pantalla de inicio (◀ ▶, se recuerda) y RESUMEN de la
 *     partida en la pausa (tiempo, canciones, subidas y bajadas, marcas batidas y `mundoActivo.resumen()`);
 *   · (2026-10-01) ⏺ GRABAR TU VERSIÓN: lo que suena (canción + lo que tocas) a un archivo de audio;
 *     ? AYUDA con las instrucciones, los controles y las opciones: «menos destellos y sacudidas»
 *     (de serie si el sistema pide menos movimiento) y CALIBRAR EL RITMO (el retraso del sonido,
 *     medido tocando al clic: con auriculares Bluetooth el «a tiempo» no se podía acertar).
 *
 * DOS JUEGOS, UNA PARTIDA (2026-10-01, a petición: «pasar por un portal de un juego a otro»). Ir de una
 * página a otra cortaría la música y pediría otro toque para el audio, así que los dos juegos viven
 * en la MISMA página: el primero que llama a crearPartida es el de la casa y monta la partida; el
 * segundo, sobre el mismo lienzo, se apunta como otro MUNDO de esa partida. partida.cruzarA(clave)
 * cambia de mundo sin tocar la canción: sigue sonando, y lo que cambia es qué se ve y cómo se toca.
 * Cada juego recibe una vista de la partida cuya `fase` solo dice 'jugando' cuando su mundo es el
 * activo, así que sus teclas y toques se callan solos mientras se juega al otro. Ganchos opcionales:
 * alEntrarAlMundo(partida, equipaje) — equipaje: { puntos, desde } — y alSalirDelMundo(partida).
 * El cruce se hace al ACABAR el paso en curso: el juego que lo pide termina su fotograma entero antes
 * de que el otro toque la música.
 *
 * EL SOLO DE BATERÍA: si la página carga también tambores.js, partida.pedirSolo() cruza a los tambores
 * ocho compases (la batería de la canción calla y la toca quien juega) y vuelve solo al juego del que
 * se venía, con un premio según el acierto. Cada juego decide con qué logro lo da.
 *
 * EL PORTAL LLEVA AL JUEGO SIGUIENTE de los cargados en la página (partida.destinoDelPortal()): con dos,
 * al otro; con más, forman un anillo y se recorren todos. Cada juego rotula su portal con el `icono`
 * y el `nombreCorto` del destino en vez de llevar escrito adónde va.
 *
 * LA PARTIDA DE LA PÁGINA: una página puede presentarse con nombre propio aunque su primer juego sea
 * otro (el viaje empieza en el corredor): un <script type="application/json" id="partida-de-la-pagina">
 * con { clave, titulo, lema, instrucciones } da su título de inicio, sus récords y su cancionero.
 *
 * LA LLAVE DE LOS PORTALES: si la página carga también eco.js, cruzar de un juego a otro pasa antes
 * por el eco: la canción toca tres notas de su melodía y hay que repetirlas. Acertadas, se cruza;
 * si no, el portal se cierra y se vuelve al juego del que se venía. Los juegos no tienen que saberlo:
 * siguen llamando a cruzarA(destino).
 *
 * Cada juego aporta sus reglas: crearPartida({ lienzo, clave, titulo, instrucciones, empezar(partida),
 * actualizar(dt, partida), dibujar(pincel, latido, partida), marcador(), progreso(), puntos(),
 * DIFICULTAD (2026-10-20, tras una tarde de «es un poco difícil» juego a juego): fácil / normal / difícil,
 * elegida en la pantalla de inicio (D o un toque en la fila), recordada y común a todos los juegos.
 * `partida.dificultad` da tres factores y cada juego los aplica a lo suyo: `ventana` (ventanas de
 * tiempo: ×1,3 / ×1 / ×0,8), `exigencia` (umbrales para subir de canción y abrir portales: ×0,8 / ×1 /
 * ×1,2) y `corriente` (lo que empuja en contra: ×0,75 / ×1 / ×1,2).
 * LA VOZ DEL JUGADOR (2026-10-21, «que el jugador sienta de verdad que hace la música»). Tres cosas
 * comunes que cada juego solo tiene que llamar:
 *   · partida.voz.nota(midi, { duracion, velocidad }) — toca la nota con el sinte del reproductor, DENTRO
 *     de la mezcla (pasa por el filtro y los efectos de la canción) y CUANTIZADA a la semicorchea: lo
 *     que tocas siempre cae en su sitio. En combate, donde la melodía de la canción ya suena, va una
 *     octava arriba y más suave: la dobla en vez de taparla.
 *   · EL BUCLE: lo que tocas en un compás vuelve en los dos siguientes, cada vez más bajo, como una capa
 *     tuya. Oír tu frase volver es lo que hace sentir que la música la has hecho tú.
 *   · partida.voz.acierto() / fallo() — la racha abre el filtro de la canción de forma continua
 *     (musica.apertura): jugar bien se oye como una subida; fallar, como una caída. Sin aciertos, baja sola.
 *   · GOLPES PROPIOS: con la intensidad alta, una palmada en el 2 y el 4 (y con la racha larga, el charles a
 *     contratiempo) que solo existe mientras dura: la batería te refleja. Un fallo y se va.
 *   · partida.fill() — un redoble de caja en el medio compás que viene: lo lanza el controlador al cruzar un
 *     portal, al entrar al solo y antes de la canción siguiente; un juego puede pedirlo en su propio hito.
 * EL REMATE (2026-10-20): cuando un juego gana la canción siguiente, antes de que entre, la música se
 * queda un compás con solo la armonía y el último compás lo tocas tú: cuatro toques al pulso (cualquier
 * toque o tecla), cada uno una campana del acorde. Con tres o más, la canción siguiente entra con
 * subidón. partida.avanzar() lo hace solo; mientras dura, partida.cambiando es true.
 * TU VERSIÓN (2026-10-20): en una página con anillo, cada vuelta se graba sola (la ⏺ de siempre) y al
 * cerrarla se para el juego con una pantalla para oírte o guardar la grabación: la canción más lo que
 * has tocado por los siete juegos. Al seguir, empieza la grabación de la vuelta siguiente.
 * BIENVENIDA: la primera vez que se entra a cada juego de la página por un portal, su título y la
 * primera línea de su «?» se quedan tres segundos en pantalla (se caía en un juego nuevo sin saber qué hacer).
 * objetivo() — una línea bajo el marcador con QUÉ FALTA para la canción siguiente y para el portal
 * (2026-10-20, «no sé cómo se pasa de nivel»: las reglas estaban en ? y en avisos de un segundo) —,
 * alCambiarDeCancion(partida, direccion), controles }). Necesita ravero-adaptativo.js.
 */
(function () {
  'use strict';

  const PASO_FIJO = 1 / 60;
  const SEGUNDOS_DE_AUDIO_PARADO_ANTES_DE_PAUSAR = 1.2;
  const SEGUNDOS_DE_TOPE_AL_CAMBIAR = 25;

  // Las variables de color del CSS no cambian: se leen una vez (se pedían cientos por fotograma).
  const coloresLeidos = new Map();
  const color = (variable) => {
    if (!coloresLeidos.has(variable)) coloresLeidos.set(variable, getComputedStyle(document.documentElement).getPropertyValue(variable).trim());
    return coloresLeidos.get(variable);
  };
  const esTactil = () => matchMedia('(pointer: coarse)').matches;

  // Las canciones de musica/niveles.json como escalera. Solo hay dos descodificadas a la vez (la que
  // suena y la siguiente): las cuatro juntas son ~170 MB de audio y un móvil modesto tira la pestaña.
  // `indiceInicial`: la canción en la que se empieza (la que eligió el jugador); «de nuevo» vuelve a ella.
  // `claveDeJuego`: cada juego tiene su cancionero en niveles.json (`cancioneros`), para que dos juegos
  // no suenen al mismo disco en el mismo orden. Sin cancionero propio, el repertorio entero.
  async function prepararNiveles(alProgresar, contextoDeAudio, indiceInicial = 0, claveDeJuego = '') {
    // Sin caché: es el índice que dice qué versión de cada canción toca pedir.
    const respuesta = await fetch('musica/niveles.json', { cache: 'no-cache' });
    if (!respuesta.ok) throw new Error(`No se pudo leer musica/niveles.json (${respuesta.status})`);
    const repertorio = await respuesta.json();
    const idsDelJuego = (repertorio.cancioneros && repertorio.cancioneros[claveDeJuego]) || [];
    const cancionesDelJuego = idsDelJuego.map((id) => repertorio.niveles.find((nivel) => nivel.id === id)).filter(Boolean);
    const niveles = cancionesDelJuego.length ? cancionesDelJuego : repertorio.niveles;
    const preferirRespaldo = /[?&]respaldo\b/.test(location.search);   // para probar las capas AAC
    const direccionDe = (nivel) => (nivel.version ? `${nivel.manifiesto}?v=${nivel.version}` : nivel.manifiesto);
    const cargar = (indice, contexto, avisar) => RaveroAdaptativo.cargar(direccionDe(niveles[indice]), { ...(contexto ? { contexto } : {}), alProgresar: avisar, preferirRespaldo });
    const inicio = Number.isInteger(indiceInicial) && niveles[indiceInicial] ? indiceInicial : 0;
    const musicaInicial = await cargar(inicio, contextoDeAudio, alProgresar);
    let precarga = null;     // { indice, promesa }
    let pendiente = null;    // el cruce ya programado: { musica, indice, vuelta, direccion, momento }
    let vueltaAlPrincipioPedida = null;   // «de nuevo» pedido mientras entraba otra canción: { estado }

    // Se pidió volver al principio en mitad de un cambio: ahora que ha acabado (o fallado), se va.
    function atenderVueltaAlPrincipio() {
      if (!vueltaAlPrincipioPedida) return;
      const { estado } = vueltaAlPrincipioPedida;
      vueltaAlPrincipioPedida = null;
      if (gestor.indice === gestor.inicio) gestor.vuelta = 0; else irA(gestor.inicio, estado, 0, 0);
    }
    let eleccionPedida = null;

    function cargada(indice) {
      if (precarga && precarga.indice === indice) return precarga.promesa;
      const promesa = cargar(indice, gestor.musica.contexto);
      precarga = { indice, promesa };
      promesa.catch(() => { if (precarga && precarga.promesa === promesa) precarga = null; });   // se reintenta al pedirla
      return promesa;
    }

    // Cruza a otra canción SIN parar el juego: devuelve true cuando el cruce queda programado. La
    // canción nueva pasa a ser gestor.musica cuando EMPIEZA a sonar (alDia), no antes: hasta entonces
    // el reloj que mueve el juego es el de la que se va.
    async function irA(destino, estadoInicial, vueltaNueva, direccion) {
      if (gestor.cambiando || destino === gestor.indice) return false;
      gestor.cambiando = true;
      try {
        // Con tope: una descarga colgada dejaba `cambiando` en true para siempre (en la tabla, con la
        // bola ya fuera). Pasado el tope se queda la canción que suena y la próxima vez se pide de nuevo.
        let avisoDeTope = 0;
        const siguiente = await Promise.race([
          cargada(destino),
          new Promise((_resuelta, rechazar) => { avisoDeTope = setTimeout(() => { if (precarga && precarga.indice === destino) precarga = null; rechazar(new Error('La canción siguiente tarda demasiado en llegar')); }, SEGUNDOS_DE_TOPE_AL_CAMBIAR * 1000); }),
        ]).finally(() => clearTimeout(avisoDeTope));
        await RaveroAdaptativo.cruzar(gestor.musica, siguiente, estadoInicial || gestor.musica.estadoActual);
        pendiente = { musica: siguiente, indice: destino, vuelta: vueltaNueva, direccion, momento: siguiente.inicio };
        return true;
      } catch (error) {
        gestor.cambiando = false;
        gestor.ultimoError = error;
        atenderVueltaAlPrincipio();
        return false;
      }
    }

    const gestor = {
      niveles,
      indice: inicio,
      inicio,                  // la canción de salida: la elegida al empezar
      vuelta: 0,               // cuántas veces se ha dado la vuelta a la escalera: sube la dificultad
      musica: musicaInicial,
      cambiando: false,
      ultimoError: null,
      get nivel() { return niveles[gestor.indice]; },
      empezar(estadoInicial) {
        if (!gestor.musica.sonando) gestor.musica.empezar(estadoInicial);
        else gestor.musica.estado(estadoInicial);
        if (niveles.length > 1) cargada((gestor.indice + 1) % niveles.length).catch(() => {});
      },
      // La canción siguiente; tras la última, la primera con una vuelta más.
      avanzar(estadoInicial) {
        if (niveles.length < 2) return Promise.resolve(false);
        const destino = (gestor.indice + 1) % niveles.length;
        return irA(destino, estadoInicial, gestor.vuelta + (destino === 0 ? 1 : 0), 1);
      },
      // La canción anterior. En la primera no hay adónde bajar.
      retroceder(estadoInicial) {
        if (gestor.indice === 0) return Promise.resolve(false);
        return irA(gestor.indice - 1, estadoInicial, gestor.vuelta, -1);
      },
      // A CUALQUIER canción (un juego con mapa, no con escalera: la tabla y sus puertas). La vuelta no
      // cambia: aquí no hay «dar la vuelta», la dificultad la lleva el juego.
      saltarA(destino, estadoInicial) {
        if (!niveles[destino]) return Promise.resolve(false);
        return irA(destino, estadoInicial, gestor.vuelta, Math.sign(destino - gestor.indice));
      },
      // Una canción ya descargada y descodificada, para oírla antes de cruzar a ella. Ocupa el sitio
      // de la precarga (sigue habiendo dos en memoria): pedir otra suelta la anterior.
      preparar(indice) {
        if (!niveles[indice]) return Promise.reject(new Error(`No hay canción ${indice}`));
        return indice === gestor.indice ? Promise.resolve(gestor.musica) : cargada(indice);
      },
      alPrincipio(estadoInicial) {
        if (gestor.cambiando) { vueltaAlPrincipioPedida = { estado: estadoInicial }; return Promise.resolve(false); }
        if (gestor.indice === gestor.inicio) { gestor.vuelta = 0; return Promise.resolve(false); }
        return irA(gestor.inicio, estadoInicial, 0, 0);
      },
      // ANTES DE EMPEZAR: cambiar la canción de salida. Se descarga (con progreso) y pasa a ser la
      // actual; si mientras tanto se eligió otra, esta se descarta. Con la música sonando, no hace nada.
      async elegirInicio(destino, alProgresarEleccion) {
        if (gestor.musica.sonando || gestor.cambiando || !niveles[destino]) return false;
        eleccionPedida = destino;
        if (destino === gestor.indice) { gestor.inicio = destino; return true; }
        const promesa = precarga && precarga.indice === destino ? precarga.promesa : cargar(destino, gestor.musica.contexto, alProgresarEleccion);
        precarga = { indice: destino, promesa };
        const nueva = await promesa;
        if (eleccionPedida !== destino || gestor.musica.sonando) return false;
        gestor.musica = nueva; gestor.indice = destino; gestor.inicio = destino; gestor.vuelta = 0;
        precarga = null;
        return true;
      },
      // Una vez por fotograma: si el cruce programado ya ha entrado, la canción nueva es la actual.
      alDia() {
        if (!pendiente || gestor.musica.contexto.currentTime < pendiente.momento) return null;
        const hecho = pendiente;
        pendiente = null;
        gestor.musica = hecho.musica;
        gestor.indice = hecho.indice;
        gestor.vuelta = hecho.vuelta;
        gestor.cambiando = false;
        precarga = null;
        if (niveles.length > 1) cargada((gestor.indice + 1) % niveles.length).catch(() => {});
        atenderVueltaAlPrincipio();
        return { direccion: hecho.direccion };
      },
    };
    return gestor;
  }

  // Las notas de la melodía en orden: la primera pista melódica que tenga notas en el bucle.
  function melodiaDe(partitura) {
    // Tras las de club, las que cantan en una banda (repertorio del 10-01: rock, reggae, funk, ska, celta):
    // sin ellas esas canciones caían a la pentatónica de respaldo y el juego tocaba otra cosa que la canción.
    for (const pista of ['lead', 'guitar_lead', 'melody', 'arp', 'flute', 'brass', 'synth_stab', 'instrument', 'keys', 'organ', 'strings', 'chords', 'pad']) {
      const notas = partitura && partitura.pistas && partitura.pistas[pista];
      if (notas && notas.length) return notas;
    }
    return [];
  }

  // La nota número `indice` de la melodía de la canción (da vueltas). Sin partitura, una pentatónica.
  const PENTATONICA_DE_RESPALDO = [57, 60, 62, 64, 67, 69, 72];
  function notaDeMelodia(musica, indice) {
    const melodia = melodiaDe(musica && musica.partitura);
    if (melodia.length) return melodia[indice % melodia.length];
    return { midi: PENTATONICA_DE_RESPALDO[indice % PENTATONICA_DE_RESPALDO.length], velocidad: 90 };
  }

  // La nota que el BAJO está tocando ahora (la última que entró antes de este paso): lo que el
  // jugador toque encima de ella siempre encaja con el acorde.
  function bajoQueSuena(musica) {
    const pistas = musica && musica.partitura && musica.partitura.pistas;
    if (!pistas) return null;
    const bajo = ['bass', 'bass_synth', 'bass_mid', 'reese', 'sub'].map((pista) => pistas[pista]).find((notas) => notas && notas.length);
    if (!bajo) return null;
    const { paso } = musica.tiempoEnBucle();
    let elegida = bajo[bajo.length - 1];
    for (const nota of bajo) { if (nota.paso > paso) break; elegida = nota; }
    return elegida.midi;
  }

  // LA COMPOSICIÓN, PARA QUE EL JUEGO LA SIGA (partitura.compases: la raíz del acorde y la energía
  // de cada compás). Ya a escala: `raiz` de 0 (el acorde más grave de la canción) a 1 (el más
  // agudo), `energia` de 0 (el compás más flojo) a 1 (el más fuerte), y `flojos`, los compases de
  // menos energía (el respiro de la canción). Sin partitura de formato 2, `hay` es false.
  function composicionDe(musica, cuantosFlojos = 5) {
    const compases = (musica && musica.partitura && musica.partitura.compases) || [];
    const energias = compases.map((compas) => compas.energia);
    const menor = Math.min(...energias), mayor = Math.max(...energias);
    const hay = compases.length > 0 && mayor > menor;
    const distancias = compases.map((compas) => ((compas.raiz - compases[0].raiz + 18) % 12) - 6);
    const masBaja = Math.min(...distancias), masAlta = Math.max(...distancias);
    const energia = energias.map((valor) => (mayor > menor ? (valor - menor) / (mayor - menor) : 1));
    const composicion = {
      hay,
      compases: compases.length,
      raiz: distancias.map((distancia) => (masAlta > masBaja ? (distancia - masBaja) / (masAlta - masBaja) : 0.5)),
      energia,
      flojos: new Set(hay ? energia.map((valor, compas) => [valor, compas]).sort((a, b) => a[0] - b[0]).slice(0, cuantosFlojos).map(([, compas]) => compas) : []),
      // El compás que suena ahora (0 si la música no ha empezado).
      compasActual: () => (hay && musica.sonando ? Math.floor(musica.tiempoEnBucle().paso / 16) % compases.length : 0),
      // La energía media de los `cuantos` compases que empiezan en `compas`.
      viene(compas, cuantos = 2) {
        if (!hay) return 0.5;
        let suma = 0;
        for (let i = 0; i < cuantos; i += 1) suma += energia[(compas + i) % compases.length];
        return suma / cuantos;
      },
    };
    return composicion;
  }

  // Un plazo en COMPASES de la canción que acaba en barra de compás (en tiempo del contexto de
  // audio: no corre en pausa).
  const dentroDeCompases = (musica, compases) => musica.proximoCompas() + (compases - 1) * (240 / musica.manifiesto.tempo);

  // Dos rótulos con su barra de tiempo (lo que queda, de 1 a 0): a la izquierda el modo en curso,
  // a la derecha la prueba. Cada uno: { texto, color, queda } o null.
  function dibujarPlazos(pincel, ancho, y, izquierda, derecha) {
    pincel.save();
    pincel.textBaseline = 'middle'; pincel.font = '700 13px system-ui'; pincel.globalAlpha = 1;
    if (izquierda) {
      pincel.textAlign = 'left'; pincel.fillStyle = izquierda.color;
      pincel.fillText(izquierda.texto, 12, y);
      pincel.fillRect(12, y + 9, 150 * Math.max(0, Math.min(1, izquierda.queda)), 2);
    }
    if (derecha) {
      const largo = 150 * Math.max(0, Math.min(1, derecha.queda));
      pincel.textAlign = 'right'; pincel.fillStyle = derecha.color;
      pincel.fillText(derecha.texto, ancho - 12, y);
      pincel.fillRect(ancho - 12 - largo, y + 9, largo, 2);
    }
    pincel.restore();
  }

  // Los golpes de varias pistas juntos y ordenados (p. ej. caja y palmada = el contratiempo).
  function golpesDe(partitura, pistas) {
    const golpes = [];
    for (const pista of pistas) for (const nota of (partitura && partitura.pistas && partitura.pistas[pista]) || []) golpes.push({ ...nota, pista });
    return golpes.sort((a, b) => a.paso - b.paso);
  }

  // Los récords (y la canción de salida y la dificultad) son de CADA JUGADOR (jugadores.js): el prefijo del
  // perfil activo va delante. Sin perfil, las claves de siempre.
  const prefijoDelJugador = () => (window.JugadoresRavero ? JugadoresRavero.prefijo() : '');
  function leerRecord(clave) {
    try { return Number(localStorage.getItem(`ravero-juego-${prefijoDelJugador()}${clave}`)) || 0; } catch (_error) { return 0; }
  }
  function guardarRecord(clave, puntos) {
    try { localStorage.setItem(`ravero-juego-${prefijoDelJugador()}${clave}`, String(puntos)); } catch (_error) { /* sin almacenamiento: el récord dura la sesión */ }
  }

  // EL BOMBO EN LA MANO (2026-09-30, a petición): el móvil da un toque corto en cada golpe de bombo de
  // la canción, para sentir el pulso además de oírlo. Solo los golpes con cuerpo (velocidad ≥ 60), solo
  // si la batería está sonando (en el salmón solo, sin banco, no hay bombo que sentir), y nunca encima
  // de una vibración del propio juego (un choque, un drop): navigator.vibrate corta la que estaba.
  const VELOCIDAD_MINIMA_DE_BOMBO = 60, NIVEL_DE_BATERIA_PARA_VIBRAR = 0.3, MS_DE_RESPETO_A_LAS_DEL_JUEGO = 250, MS_DEL_TOQUE_DE_BOMBO = 25;
  const pasosDeBomboPorMusica = new WeakMap();
  function pasosDeBomboDe(musica) {
    if (!pasosDeBomboPorMusica.has(musica)) {
      pasosDeBomboPorMusica.set(musica, new Set(golpesDe(musica.partitura, ['kick']).filter((golpe) => (golpe.velocidad || 100) >= VELOCIDAD_MINIMA_DE_BOMBO).map((golpe) => golpe.paso)));
    }
    return pasosDeBomboPorMusica.get(musica);
  }
  function vibrarUnToque(milisegundos) {
    try {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ tipo: 'vibra', patron: [milisegundos] }));
      else if (navigator.vibrate) navigator.vibrate(milisegundos);
    } catch (_error) { /* sin vibración */ }
  }
  function leerPreferencia(clave, porDefecto) {
    try { const guardada = localStorage.getItem(`ravero-juego-${clave}`); return guardada === null ? porDefecto : guardada === '1'; } catch (_error) { return porDefecto; }
  }
  function guardarPreferencia(clave, valor) {
    try { localStorage.setItem(`ravero-juego-${clave}`, valor ? '1' : '0'); } catch (_error) { /* dura la sesión */ }
  }
  // La vibración es UNA preferencia para todo (el botón 📳/📴): el bombo y los golpes de cada juego.
  let vibracionActivada = null;
  const vibracionActiva = () => { if (vibracionActivada === null) vibracionActivada = leerPreferencia('vibrar-con-el-bombo', esTactil()); return vibracionActivada; };
  let ultimaVibracionDelJuegoMs = -Infinity;
  // Un toque del propio juego (un golpe acertado, un choque): respeta el 📴 y el bombo no lo pisa.
  function vibrar(milisegundos) {
    if (!vibracionActiva()) return;
    ultimaVibracionDelJuegoMs = performance.now();
    vibrarUnToque(milisegundos);
  }

  // PARTÍCULAS CON CARÁCTER (2026-10-22): tres formas. `emitir` son los puntos de siempre (ahora con
  // estela corta); `chispas` pesan poco y caen despacio dejando rastro, para aciertos; `confeti` son
  // rectángulos de los colores del tema que giran y planean, para celebraciones. Sin sombras ni
  // desenfoques (en móvil cuestan): la estela es una línea desde donde estaba.
  function crearParticulas() {
    const vivas = [];
    const TOPE = 500;
    const sumar = (particula) => { vivas.push(particula); if (vivas.length > TOPE) vivas.splice(0, vivas.length - TOPE); };
    return {
      emitir(x, y, tono, cantidad = 12, fuerza = 3) {
        for (let i = 0; i < cantidad; i += 1) {
          const angulo = Math.random() * Math.PI * 2, velocidad = fuerza * (0.4 + Math.random());
          sumar({ forma: 'punto', x, y, vx: Math.cos(angulo) * velocidad, vy: Math.sin(angulo) * velocidad, vida: 1, caduca: 1.6, gravedad: 0.05, tono, radio: 1.5 + Math.random() * 2.5, estela: 0.5 });
        }
      },
      chispas(x, y, tono, cantidad = 16, fuerza = 4) {
        for (let i = 0; i < cantidad; i += 1) {
          const angulo = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.2, velocidad = fuerza * (0.5 + Math.random());
          sumar({ forma: 'chispa', x, y, vx: Math.cos(angulo) * velocidad, vy: Math.sin(angulo) * velocidad, vida: 1, caduca: 1.1, gravedad: 0.12, tono, radio: 1 + Math.random() * 1.5, estela: 2.2 });
        }
      },
      confeti(x, y, tonos, cantidad = 40, fuerza = 5) {
        const paleta = Array.isArray(tonos) && tonos.length ? tonos : [tonos || '#ffffff'];
        for (let i = 0; i < cantidad; i += 1) {
          const angulo = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9, velocidad = fuerza * (0.6 + Math.random());
          sumar({ forma: 'confeti', x, y, vx: Math.cos(angulo) * velocidad, vy: Math.sin(angulo) * velocidad, vida: 1, caduca: 0.55, gravedad: 0.07, tono: paleta[i % paleta.length], ancho: 4 + Math.random() * 5, alto: 2 + Math.random() * 3, giro: Math.random() * Math.PI, vueltas: (Math.random() - 0.5) * 0.4, vaiven: Math.random() * Math.PI * 2 });
        }
      },
      actualizar(dt) {
        for (let i = vivas.length - 1; i >= 0; i -= 1) {
          const particula = vivas[i];
          particula.xAntes = particula.x; particula.yAntes = particula.y;
          particula.x += particula.vx; particula.y += particula.vy; particula.vy += particula.gravedad; particula.vida -= dt * particula.caduca;
          if (particula.forma === 'confeti') {
            // Planea: el aire frena la caída y lo mece de lado a lado.
            particula.vy = Math.min(particula.vy, 2.2); particula.vx *= 0.96;
            particula.vaiven += 0.15; particula.x += Math.sin(particula.vaiven) * 0.8; particula.giro += particula.vueltas;
          }
          if (particula.vida <= 0) vivas.splice(i, 1);
        }
      },
      dibujar(pincel) {
        for (const particula of vivas) {
          pincel.globalAlpha = Math.max(0, particula.vida);
          pincel.fillStyle = particula.tono;
          if (particula.forma === 'confeti') {
            pincel.save(); pincel.translate(particula.x, particula.y); pincel.rotate(particula.giro);
            pincel.fillRect(-particula.ancho / 2, -particula.alto / 2, particula.ancho, particula.alto * Math.abs(Math.cos(particula.giro * 1.7)) + 0.6);
            pincel.restore();
            continue;
          }
          if (particula.estela && particula.xAntes !== undefined) {
            pincel.strokeStyle = particula.tono; pincel.lineWidth = particula.radio * 1.4; pincel.lineCap = 'round';
            pincel.beginPath(); pincel.moveTo(particula.x - particula.vx * particula.estela, particula.y - particula.vy * particula.estela); pincel.lineTo(particula.x, particula.y); pincel.stroke();
          }
          pincel.beginPath(); pincel.arc(particula.x, particula.y, particula.radio, 0, Math.PI * 2); pincel.fill();
        }
        pincel.globalAlpha = 1;
      },
      get cuantas() { return vivas.length; },
    };
  }

  // Parte un texto en líneas que quepan en `anchoMaximo` con la fuente ya puesta en el pincel.
  function partirEnLineas(pincel, texto, anchoMaximo) {
    const lineas = [];
    let linea = '';
    // La frase se traduce entera antes de partirla: por trozos no se encontraría.
    const frase = window.IdiomaRavero ? IdiomaRavero.t(String(texto)) : String(texto);
    for (const palabra of frase.split(/\s+/)) {
      const candidata = linea ? `${linea} ${palabra}` : palabra;
      if (linea && pincel.measureText(candidata).width > anchoMaximo) { lineas.push(linea); linea = palabra; } else linea = candidata;
    }
    if (linea) lineas.push(linea);
    return lineas;
  }

  const partidaDeCadaLienzo = new WeakMap();
  function leerPartidaDeLaPagina() {
    const declarada = document.getElementById('partida-de-la-pagina');
    try { return declarada ? JSON.parse(declarada.textContent) : {}; } catch (_error) { return {}; }
  }
  // Los mundos por los que solo se pasa (un solo, una llave): no son destino ni origen de un portal.
  const MUNDOS_DE_PASO = ['tambores', 'eco'];

  function crearPartida(juego) {
    // Otro juego ya montó la partida en este lienzo: este entra como un mundo más de ella.
    const partidaYaMontada = partidaDeCadaLienzo.get(juego.lienzo);
    if (partidaYaMontada) return partidaYaMontada.anadirMundo(juego);
    const lienzo = juego.lienzo;
    // `juego` es siempre el de la casa (título, récords, cancionero); `mundoActivo`, el que se juega ahora.
    let mundoActivo = juego;
    const mundos = new Map([[juego.clave, juego]]);
    // Cómo se presenta la página (título de inicio, récords, cancionero): lo suyo si lo declara, o el juego de la casa.
    const presentacion = { clave: juego.clave, titulo: juego.titulo, lema: juego.lema, instrucciones: juego.instrucciones, ...leerPartidaDeLaPagina() };
    const pincel = lienzo.getContext('2d');
    const ANCHO = lienzo.width, ALTO = lienzo.height;
    const particulas = crearParticulas();
    const estadoInicial = juego.estadoInicial || 'calma';
    let fase = 'cargando';              // cargando | error | inicio | jugando | pausa
    let niveles = null;
    let contextoDeAudio = null;
    let progresoDeCarga = 0;
    let mensajeDeError = '';
    let record = leerRecord(presentacion.clave);
    let recordGuardadoMs = 0;
    let sacudida = 0;
    let rotuloActual = null;            // { texto, sub, hasta, desde }
    // EFECTOS COMPARTIDOS (2026-10-22): destello de pantalla, ondas de choque, viñeta según el estado
    // musical y transición al cambiar de canción o de mundo. Todo lo pueden pedir los juegos por
    // partida.efectos.*; el común los dispara solo en sus momentos (portal, remate, vuelta, canción nueva).
    let destello = null;                // { tono, fuerza, hasta, duracion }
    const ondas = [];                   // { x, y, tono, desde, duracion, radio }
    let transicion = null;              // { tipo: 'barrido' | 'tunel', lienzo, desde, duracion, direccion }
    let vinetaActual = 0.3, vinetas = {};
    let rachaVista = 0, rachaCambioMs = 0, anchoDelMarcador = 0;
    const lienzoAnterior = document.createElement('canvas'); lienzoAnterior.width = ANCHO; lienzoAnterior.height = ALTO;
    const temaDeLaCancion = () => (window.EscenariosRavero ? EscenariosRavero.temaDe(niveles && niveles.nivel ? niveles.nivel.genero : '') : { acento: color('--acento'), secundario: '#ffffff', moneda: '#ffe27a', linea: '#ffffff' });
    // EL SONIDO DE LOS EFECTOS (2026-10-22): lo que se ve, se oye. Sintetizado al momento y por la salida común
    // (con limitador), así que entra en la grabación. Afinado a la tónica de la canción: el brillo es su acorde.
    let ruidoBlanco = null;
    function sonarEfecto(tipo) {
      const musica = niveles && niveles.musica;
      if (!contextoDeAudio || contextoDeAudio.state !== 'running' || !musica || !musica.sonando || !window.RaveroAdaptativo) return;
      const salida = RaveroAdaptativo.salidaDe(contextoDeAudio), ahora = contextoDeAudio.currentTime;
      const raiz = musica.partitura && Number.isFinite(musica.partitura.raiz) ? ((musica.partitura.raiz % 12) + 12) % 12 : 0;
      const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
      const tono = (frecuencia, desde, dura, volumen, forma = 'sine') => {
        const oscilador = contextoDeAudio.createOscillator(), envolvente = contextoDeAudio.createGain();
        oscilador.type = forma; oscilador.frequency.value = frecuencia;
        envolvente.gain.setValueAtTime(0.0001, desde); envolvente.gain.exponentialRampToValueAtTime(volumen, desde + 0.006); envolvente.gain.exponentialRampToValueAtTime(0.0001, desde + dura);
        oscilador.connect(envolvente); envolvente.connect(salida); oscilador.start(desde); oscilador.stop(desde + dura + 0.05);
      };
      if (tipo === 'brillo') {
        // Tónica, quinta y octava muy agudas, escalonadas: un «tling» que pertenece a la canción.
        [84, 91, 96].forEach((desplazamiento, indice) => tono(hz(raiz + desplazamiento), ahora + indice * 0.025, 0.45, 0.05));
      } else if (tipo === 'confeti') {
        const escala = [0, 4, 7, 12, 16, 19];
        for (let indice = 0; indice < 7; indice += 1) tono(hz(raiz + 84 + escala[Math.floor(Math.random() * escala.length)]), ahora + indice * 0.045 + Math.random() * 0.02, 0.14, 0.03, 'triangle');
      } else if (tipo === 'barrido' || tipo === 'tunel') {
        // Un «fuuush» de ruido por un pasa-banda que sube (barrido) o baja y se cierra (túnel).
        if (!ruidoBlanco) {
          ruidoBlanco = contextoDeAudio.createBuffer(1, contextoDeAudio.sampleRate, contextoDeAudio.sampleRate);
          const datos = ruidoBlanco.getChannelData(0);
          for (let indice = 0; indice < datos.length; indice += 1) datos[indice] = Math.random() * 2 - 1;
        }
        const fuente = contextoDeAudio.createBufferSource(), filtro = contextoDeAudio.createBiquadFilter(), envolvente = contextoDeAudio.createGain();
        fuente.buffer = ruidoBlanco; filtro.type = 'bandpass'; filtro.Q.value = 1.4;
        const dura = 0.55;
        filtro.frequency.setValueAtTime(tipo === 'barrido' ? 500 : 5000, ahora); filtro.frequency.exponentialRampToValueAtTime(tipo === 'barrido' ? 6000 : 300, ahora + dura);
        envolvente.gain.setValueAtTime(0.0001, ahora); envolvente.gain.exponentialRampToValueAtTime(0.12, ahora + dura * 0.6); envolvente.gain.exponentialRampToValueAtTime(0.0001, ahora + dura);
        fuente.connect(filtro); filtro.connect(envolvente); envolvente.connect(salida); fuente.start(ahora); fuente.stop(ahora + dura + 0.05);
      }
    }
    const efectos = {
      // Un lavado de color de toda la pantalla que se apaga en `ms`: el golpe gordo (portal, drop, robo).
      destello(tono, fuerza = 1, ms = 260) { if (fuerza >= 0.8) sonarEfecto('brillo'); if (movimientoReducido) fuerza *= 0.3; destello = { tono: tono || temaDeLaCancion().acento, fuerza, hasta: performance.now() + ms, duracion: ms }; },
      // Un anillo que crece desde (x, y) y se desvanece: el acierto con sitio.
      onda(x, y, tono, radio = 160, ms = 520) { ondas.push({ x, y, tono: tono || temaDeLaCancion().acento, desde: performance.now(), duracion: ms, radio: movimientoReducido ? radio * 0.6 : radio }); if (ondas.length > 12) ondas.shift(); },
      // Confeti de los colores del tema de la canción.
      confeti(x = ANCHO / 2, y = ALTO / 2, cantidad = 50) { sonarEfecto('confeti'); const tema = temaDeLaCancion(); particulas.confeti(x, y, [tema.acento, tema.secundario, tema.moneda, tema.linea, '#ffffff'], movimientoReducido ? cantidad / 2 : cantidad, 6); },
      chispas(x, y, tono, cantidad = 16) { particulas.chispas(x, y, tono || temaDeLaCancion().moneda, cantidad); },
      // Se guarda la pantalla tal cual está y entra la nueva: 'barrido' (la vieja se va de lado) o 'tunel' (la vieja se acerca y se funde).
      transicion(tipo = 'barrido', direccion = 1, ms = 650) {
        sonarEfecto(tipo);
        if (movimientoReducido) { ms = Math.min(ms, 300); }
        lienzoAnterior.getContext('2d').drawImage(lienzo, 0, 0);
        transicion = { tipo, direccion, desde: performance.now(), duracion: ms };
      },
    };
    let ultimoMs = performance.now();
    let tiempoAcumulado = 0;
    let audioParadoDesdeMs = 0;
    let escalaDeTexto = 1;              // en un móvil el lienzo se ve pequeño: los textos crecen
    let relojDeJuegoMs = 0;             // avanza solo mientras se juega: los plazos del juego no corren en pausa
    // La estancia en la canción que suena: con cuántos puntos se llegó, su mejor marca guardada y si ya se anunció que se ha superado.
    let estancia = null;                // { genero, nombre, desde, mejor, superada }
    const teclasPulsadas = new Set();
    // MENOS DESTELLOS Y SACUDIDAS: sin sacudida de pantalla, y el latido y los destellos, flojos. De
    // serie, lo que diga el sistema (prefers-reduced-motion); la ayuda lo cambia y se recuerda.
    let movimientoReducido = leerPreferencia('menos-movimiento', matchMedia('(prefers-reduced-motion: reduce)').matches);
    // ELEGIR CANCIÓN (2026-10-01): en la pantalla de inicio, ◀ ▶ (o las flechas) cambian la canción de
    // salida; se recuerda para la próxima vez. `mostrada` es la que se ve; se descarga medio segundo
    // después de la última pulsación, para no bajar cinco canciones al pasar por ellas.
    // (La clave cambió con los cancioneros por juego: el índice guardado con la antigua señalaba a otra canción.)
    const claveDeSalida = `${presentacion.clave}-sale-de`;
    const eleccion = { mostrada: leerRecord(claveDeSalida), temporizador: 0, cargando: false, progreso: 0, empezarAlCargar: false };
    // La dificultad: una para todos los juegos, recordada (se guarda índice+1: el 0 es «sin guardar»).
    const DIFICULTADES = [
      { clave: 'facil', nombre: 'fácil', ventana: 1.3, exigencia: 0.8, corriente: 0.75 },
      { clave: 'normal', nombre: 'normal', ventana: 1, exigencia: 1, corriente: 1 },
      { clave: 'dificil', nombre: 'difícil', ventana: 0.8, exigencia: 1.2, corriente: 1.2 },
    ];
    let indiceDeDificultad = Math.min(DIFICULTADES.length, Math.max(1, leerRecord('dificultad') || 2)) - 1;
    function elegirDificultad(indice) {
      indiceDeDificultad = (indice + DIFICULTADES.length) % DIFICULTADES.length;
      guardarRecord('dificultad', indiceDeDificultad + 1);
    }
    // RESUMEN DE LA PARTIDA (2026-10-01): lo que se lleva hecho, en la pantalla de pausa.
    let resumen = null;                 // { desdeMs, canciones[], subidas, bajadas, marcasBatidas, masAlta }

    document.documentElement.style.setProperty('--proporcion', String(ANCHO / ALTO));
    function medirEscala() {
      const anchoEnPantalla = lienzo.getBoundingClientRect().width || ANCHO;
      escalaDeTexto = Math.max(1, Math.min(2, 0.72 / (anchoEnPantalla / ANCHO)));
    }
    addEventListener('resize', medirEscala);
    medirEscala();

    const partida = {
      get fase() { return fase; },
      get niveles() { return niveles; },
      get musica() { return niveles && niveles.musica; },
      get cancion() { return niveles ? niveles.indice : 0; },
      get vuelta() { return niveles ? niveles.vuelta : 0; },
      get cambiando() { return Boolean(remate) || Boolean(niveles && niveles.cambiando); },
      get record() { return record; },
      get movimientoReducido() { return movimientoReducido; },
      particulas,
      ancho: ANCHO,
      alto: ALTO,
      sacudir(intensidad) { if (!movimientoReducido) sacudida = Math.max(sacudida, intensidad); },
      rotulo(texto, sub, ms = 2200) { rotuloActual = { texto, sub: sub || '', hasta: performance.now() + ms, desde: performance.now() }; },
      efectos,
      get tema() { return temaDeLaCancion(); },
      // Milisegundos JUGADOS. Para los plazos del juego (invulnerable, saque, premios): con
      // performance.now() caducaban durante la pausa y al volver la bola salía sola o el premio ya no estaba.
      ahora: () => relojDeJuegoMs,
      // Subir o bajar por la escalera de canciones. El juego NO se para: el cambio entra en su compás
      // y entonces se llama a mundoActivo.alCambiarDeCancion. Devuelve false si no hubo cambio.
      avanzar(estadoMusical) { return avanzarConRemate(estadoMusical); },
      get version() { return Boolean(version); },
      retroceder(estadoMusical) { return niveles.retroceder(estadoMusical); },
      saltarA(indice, estadoMusical) { return niveles.saltarA(indice, estadoMusical); },
      preparar(indice) { return niveles.preparar(indice); },
      // LOS MUNDOS (ver la cabecera): en cuál se está, si existe el otro y cruzar a él.
      get mundo() { return mundoActivo.clave; },
      hayMundo: (clave) => mundos.has(clave),
      // Adónde lleva el portal del juego en el que se está: { clave, nombre, icono }, o null si no hay otro juego.
      destinoDelPortal() {
        const juegos = [...mundos.values()].filter((mundo) => !MUNDOS_DE_PASO.includes(mundo.clave));
        const puesto = juegos.indexOf(mundoActivo);
        if (puesto < 0 || juegos.length < 2) return null;
        const destino = juegos[(puesto + 1) % juegos.length];
        return { clave: destino.clave, nombre: destino.nombreCorto || destino.titulo, icono: destino.icono || '✦' };
      },
      // Devuelve true si el cruce queda pedido (se hace al acabar este paso). `rotulo`: [texto, sub].
      cruzarA(claveDeDestino, opciones = {}) {
        const destino = mundos.get(claveDeDestino);
        if (!destino || destino === mundoActivo || fase !== 'jugando' || crucePendiente) return false;
        // De juego a juego, el portal pide su llave: se pasa por el eco, que sabe adónde se iba.
        const deJuegoAJuego = !MUNDOS_DE_PASO.includes(mundoActivo.clave) && !MUNDOS_DE_PASO.includes(claveDeDestino);
        if (deJuegoAJuego && mundos.has('eco') && !opciones.sinLlave) {
          crucePendiente = { destino: mundos.get('eco'), rotulo: ['La llave del portal', 'escucha la frase y repítela'], equipaje: { llavePara: claveDeDestino, nombreDelDestino: destino.titulo } };
          return true;
        }
        crucePendiente = { destino, rotulo: opciones.rotulo, equipaje: opciones.equipaje };
        return true;
      },
      // `premioMaximo`: lo que vale un solo perfecto, en los puntos del juego que lo da (cada juego
      // puntúa a su escala: un golpe de la tabla vale 1 y una nota del corredor, 10).
      pedirSolo(premioMaximo = 200) {
        if (!mundos.has('tambores') || mundoActivo.clave === 'tambores' || partida.cambiando) return false;
        return partida.cruzarA('tambores', { rotulo: ['¡Solo de batería!', 'ocho compases: la batería eres tú'], equipaje: { premioMaximo } });
      },
      anadirMundo(mundo) { mundos.set(mundo.clave, mundo); return vistaPara(mundo); },
      get vueltasAlAnillo() { return anillo.vueltas; },
      // Un juego que sabe cuál es la mejor frase del jugador (la robada en Frases) la hace su tema.
      guardarTema(notas, fuente) { return guardarElTema(notas, fuente); },
      voz: {
        nota(midi, opciones = {}) { return tocarConLaVoz(midi, opciones); },
        acierto() { rachaDeLaVoz += 1; intensidad = Math.min(1, intensidad + 0.08 + 0.02 * Math.min(10, rachaDeLaVoz)); ultimoAciertoMs = performance.now(); sumarAlRecuerdo(); if (rachaDeLaVoz === RACHA_PARA_EL_TEMA) capturarElTemaDeLaRacha(); },
        fallo() { rachaDeLaVoz = 0; intensidad = Math.max(0, intensidad - 0.35); },
        get intensidad() { return intensidad; },
        get racha() { return rachaDeLaVoz; },
        get enElBucle() { return [...tocadoPorCompas.values()].reduce((total, lista) => total + lista.length, 0); },   // para las pruebas
      },
      fill() { return lanzarFill(); },
      get dificultad() { return DIFICULTADES[indiceDeDificultad]; },
      elegirDificultad(clave) { const indice = DIFICULTADES.findIndex((dificultad) => dificultad.clave === clave); if (indice >= 0) elegirDificultad(indice); },
    };
    // Lo que recibe cada juego: la partida, con una `fase` que solo es la de verdad si su mundo es el activo.
    const vistaPara = (mundo) => Object.create(partida, { fase: { get: () => (mundoActivo === mundo ? fase : 'en-otro-mundo') } });
    partidaDeCadaLienzo.set(lienzo, partida);
    // Empezar (o «de nuevo») es siempre en el juego de la casa.
    // El título de la página dice a qué se está jugando (el texto de ayuda de debajo es el de la casa:
    // el del otro juego está en «?»).
    const tituloDeLaPagina = document.querySelector('h1');
    function rotularElMundo() { if (tituloDeLaPagina) tituloDeLaPagina.textContent = mundoActivo.titulo; }
    let crucePendiente = null;               // { destino, rotulo }
    // EL ANILLO (2026-10-20): con tres o más juegos en la página, por dónde se ha pasado en esta vuelta
    // y cuántas vueltas completas se han dado. Al cerrar la vuelta (volver al juego de la casa con todos
    // visitados) se celebra. Se ve en la pausa y en la ayuda.
    const anillo = { visitados: new Set(), vueltas: 0, portales: 0, solos: 0 };   // portales cruzados y solos tocados: los logros de la pausa
    const presentados = new Set();           // juegos a los que ya se ha entrado en esta partida: la bienvenida es una vez

    // LA VOZ DEL JUGADOR: la nota en la mezcla, el bucle de lo tocado y la apertura por racha.
    let rachaDeLaVoz = 0, intensidad = 0, ultimoAciertoMs = 0, aperturaEnviada = 1;
    const tocadoPorCompas = new Map();       // compás absoluto → [{ desfase, midi, velocidad, duracion }]
    let compasDelBucleVisto = -1;
    const NOTAS_POR_COMPAS = 16, COMPASES_QUE_VUELVE = 2, VOLUMEN_DE_LA_VUELTA = [0.55, 0.3];
    function compasAbsoluto(musica) { const { vuelta, segundos } = musica.tiempoEnBucle(); const segundosPorCompas = 240 / musica.manifiesto.tempo; return { indice: vuelta * (musica.manifiesto.compasesDelBucle || Math.round(musica.tiempoEnBucle().segundosDelBucle / segundosPorCompas)) + Math.floor(segundos / segundosPorCompas), desfase: segundos % segundosPorCompas, segundosPorCompas }; }
    function tocarConLaVoz(midi, opciones) {
      const musica = niveles && niveles.musica;
      if (!musica || !musica.sonando || fase !== 'jugando' || !Number.isFinite(midi)) return null;
      const enCombate = musica.estadoActual === 'combate' && (musica.nivelDeCapaAhora ? musica.nivelDeCapaAhora('melodia') > 0.3 : true);
      const nota = enCombate ? midi + 12 : midi;
      const velocidad = (opciones.velocidad || 0.85) * (enCombate ? 0.55 : 1);
      const momento = musica.tocarNota(nota, { velocidad, duracion: opciones.duracion });
      notasRecientes.push({ momento, midi, duracion: opciones.duracion });
      if (notasRecientes.length > 24) notasRecientes.shift();
      // Se apunta para que vuelva en los compases siguientes (lo que vuelve no se vuelve a apuntar).
      const { indice, segundosPorCompas } = compasAbsoluto(musica);
      const desfase = ((momento - musica.inicio) % segundosPorCompas + segundosPorCompas) % segundosPorCompas;
      const compasDeLaNota = momento - musica.inicio >= 0 ? Math.floor((momento - musica.inicio) / segundosPorCompas) : indice;
      const lista = tocadoPorCompas.get(compasDeLaNota) || [];
      if (lista.length < NOTAS_POR_COMPAS) { lista.push({ desfase, midi: nota, velocidad, duracion: opciones.duracion }); tocadoPorCompas.set(compasDeLaNota, lista); }
      return momento;
    }
    function atenderLaVoz(ahoraMs) {
      const musica = niveles && niveles.musica;
      if (!musica || !musica.sonando) return;
      // El bucle: al entrar en un compás, lo tocado en los anteriores vuelve, más bajo cada vez.
      const { indice, segundosPorCompas } = compasAbsoluto(musica);
      if (indice !== compasDelBucleVisto) {
        compasDelBucleVisto = indice;
        const inicioDelCompas = musica.inicio + indice * segundosPorCompas;
        for (let atras = 1; atras <= COMPASES_QUE_VUELVE; atras += 1) {
          for (const nota of tocadoPorCompas.get(indice - atras) || []) {
            musica.tocarNota(nota.midi, { en: inicioDelCompas + nota.desfase, velocidad: nota.velocidad * VOLUMEN_DE_LA_VUELTA[atras - 1], duracion: nota.duracion });
          }
        }
        for (const compas of tocadoPorCompas.keys()) if (compas < indice - COMPASES_QUE_VUELVE) tocadoPorCompas.delete(compas);
        atenderElTema(indice, segundosPorCompas);
      }
      // La apertura: sin aciertos un par de segundos, la intensidad baja sola.
      if (ahoraMs - ultimoAciertoMs > 2000) intensidad = Math.max(0, intensidad - 0.004);
      const apertura = 0.75 + 0.65 * intensidad;
      if (Math.abs(apertura - aperturaEnviada) > 0.03 && musica.apertura) { musica.apertura(apertura); aperturaEnviada = apertura; }
    }
    // EL TEMA DEL JUGADOR (2026-10-22): su mejor frase se queda (jugadores.js) y vuelve en cada canción.
    const RACHA_PARA_EL_TEMA = 12, MUNDOS_SIN_TEMA = ['frases', 'eco', 'tambores'];
    const notasRecientes = [];               // [{ momento, midi, duracion }]
    let temaGuardadoEnCancion = -1, temaPendiente = null;   // { esperar, compas }
    function escalaDeLaCancion() {
      const partitura = niveles && niveles.musica && niveles.musica.partitura;
      return { tonica: partitura && Number.isFinite(partitura.raiz) ? partitura.raiz : 0, intervalos: (window.JugadoresRavero && partitura && JugadoresRavero.escalaDe(partitura.escala)) || [0, 2, 4, 5, 7, 9, 11] };
    }
    function guardarElTema(notas, fuente = '') {
      if (!window.JugadoresRavero || !JugadoresRavero.guardarTema(notas, escalaDeLaCancion(), fuente)) return false;
      const perfil = JugadoresRavero.activo();
      partida.rotulo(perfil ? `🎵 Nuevo tema de ${perfil.nombre}` : '🎵 ¡Tienes tema nuevo!', 'sonará en tus canciones, en otros juegos y en Ravero', 2400);
      efectos.chispas(ANCHO / 2, ALTO / 2, null, 24);
      return true;
    }
    function capturarElTemaDeLaRacha() {
      const musica = niveles && niveles.musica;
      if (!musica || temaGuardadoEnCancion === niveles.indice) return;
      const segundosPorCompas = 240 / musica.manifiesto.tempo, segundosPorPaso = segundosPorCompas / 16, ahora = contextoDeAudio.currentTime;
      const ultimas = notasRecientes.filter((nota) => ahora - nota.momento < segundosPorCompas * 2);
      if (ultimas.length < 3) return;
      const primera = ultimas[0].momento;
      const notas = ultimas.map((nota) => ({ paso: (nota.momento - primera) / segundosPorPaso, midi: nota.midi, largo: nota.duracion ? nota.duracion / segundosPorPaso : 2 }));
      if (guardarElTema(notas, `racha en ${mundoActivo.nombreCorto || mundoActivo.titulo}`)) temaGuardadoEnCancion = niveles.indice;
    }
    // Suena dos compases después de entrar en una canción (o en un juego del viaje): «tu melodía, aquí también».
    function programarElTema(compasesDeEspera = 2) {
      if (window.JugadoresRavero && JugadoresRavero.tema()) temaPendiente = { esperar: compasesDeEspera, compas: null };
    }
    function atenderElTema(indice, segundosPorCompas) {
      if (!temaPendiente || partida.cambiando) return;
      if (MUNDOS_SIN_TEMA.includes(mundoActivo.clave)) { temaPendiente = null; return; }
      if (temaPendiente.compas === null) temaPendiente.compas = indice + temaPendiente.esperar;
      if (indice + 1 !== temaPendiente.compas) return;
      temaPendiente = null;
      const musica = niveles.musica, { tonica, intervalos } = escalaDeLaCancion();
      const inicio = musica.inicio + (indice + 1) * segundosPorCompas, segundosPorPaso = segundosPorCompas / 16;
      const notas = JugadoresRavero.notasDelTema(tonica, intervalos);
      for (const nota of notas) musica.tocarNota(nota.midi, { en: inicio + nota.paso * segundosPorPaso, velocidad: 0.8, duracion: segundosPorPaso * Math.max(1.5, nota.largo) });
      const perfil = JugadoresRavero.activo();
      setTimeout(() => { if (fase === 'jugando') partida.rotulo(`♪ el tema de ${perfil ? perfil.nombre : 'ti'}`, 'tu melodía, en esta canción', 1800); }, Math.max(0, (inicio - musica.contexto.currentTime) * 1000));
    }
    // EL RECUERDO DEL MUNDO: cada acierto suma en el cielo de esta canción; cada estrella nueva se dice un momento.
    let avisoDelRecuerdo = null;             // { texto, hasta }
    function sumarAlRecuerdo() {
      if (!window.JugadoresRavero || !niveles) return;
      const recuerdo = JugadoresRavero.sumarRecuerdo(niveles.nivel.genero, 1);
      if (recuerdo.nueva) avisoDelRecuerdo = { texto: recuerdo.estrellas === 1 ? `✨ tu primera estrella en el cielo de ${niveles.nivel.nombre}` : `✨ ${recuerdo.estrellas} estrellas tuyas en el cielo de ${niveles.nivel.nombre}`, hasta: performance.now() + 2400 };
    }

    function reiniciarLaVoz() { rachaDeLaVoz = 0; intensidad = 0; tocadoPorCompas.clear(); compasDelBucleVisto = -1; pulsoProgramado = -1; }

    // LOS GOLPES PROPIOS: se programan con un pulso de antelación (reloj del audio, no del fotograma).
    let pulsoProgramado = -1;                // pulso absoluto ya programado
    const INTENSIDAD_PARA_LA_PALMADA = 0.6, RACHA_PARA_EL_CHARLES = 12;
    function atenderLosGolpes() {
      const musica = niveles && niveles.musica;
      if (!musica || !musica.sonando || !musica.tocarGolpe) return;
      const segundosPorPulso = 60 / musica.manifiesto.tempo;
      const desdeElInicio = contextoDeAudio.currentTime - musica.inicio;
      if (desdeElInicio < 0) return;
      const pulsoSiguiente = Math.floor(desdeElInicio / segundosPorPulso) + 1;
      if (pulsoSiguiente <= pulsoProgramado) return;
      const momento = musica.inicio + pulsoSiguiente * segundosPorPulso;
      if (momento - contextoDeAudio.currentTime > segundosPorPulso * 0.5) return;   // aún no toca programarlo
      pulsoProgramado = pulsoSiguiente;
      if (intensidad < INTENSIDAD_PARA_LA_PALMADA || remate) return;
      const tiempoEnCompas = pulsoSiguiente % 4;
      if (tiempoEnCompas === 1 || tiempoEnCompas === 3) musica.tocarGolpe('caja', { en: momento, velocidad: 0.35 + 0.4 * intensidad });
      if (rachaDeLaVoz >= RACHA_PARA_EL_CHARLES) musica.tocarGolpe('charles', { en: momento + segundosPorPulso / 2, velocidad: 0.25 + 0.3 * intensidad });
    }
    // EL FILL: ocho semicorcheas de caja creciendo en el medio compás que viene, y el 1 con bombo y charles.
    function lanzarFill() {
      const musica = niveles && niveles.musica;
      if (!musica || !musica.sonando || !musica.tocarGolpe) return false;
      const segundosPorPulso = 60 / musica.manifiesto.tempo, semicorchea = segundosPorPulso / 4;
      const uno = musica.proximoCompas();
      const desde = Math.max(contextoDeAudio.currentTime + 0.02, uno - 2 * segundosPorPulso);
      for (let momento = desde; momento < uno - 0.01; momento += semicorchea) {
        const avance = 1 - (uno - momento) / (2 * segundosPorPulso);
        musica.tocarGolpe('caja', { en: momento, velocidad: 0.25 + 0.65 * avance });
      }
      musica.tocarGolpe('bombo', { en: uno, velocidad: 0.95 });
      musica.tocarGolpe('charles', { en: uno, velocidad: 0.7 });
      return true;
    }

    // EL REMATE: el último compás antes de la canción siguiente lo tocas tú.
    let remate = null;                       // { musica, empieza, fin, hechos[4], notas, estadoMusical, resolver, callado, calladas }
    let instrumentoComun = null;
    const PULSOS_DEL_REMATE = 4, TOQUES_PARA_EL_SUBIDON = 3, VENTANA_DEL_REMATE = 0.25;
    function instrumentoComunDe(musica) {
      if (!window.InstrumentoRavero || !contextoDeAudio) return null;
      if (!instrumentoComun) instrumentoComun = InstrumentoRavero.crear(contextoDeAudio, { tempo: musica.manifiesto.tempo });
      return instrumentoComun;
    }
    function avanzarConRemate(estadoMusical) {
      const musica = niveles && niveles.musica;
      if (remate || !musica || !musica.sonando || niveles.cambiando || niveles.niveles.length < 2 || fase !== 'jugando' || movimientoReducido) return niveles.avanzar(estadoMusical);
      const segundosPorPulso = 60 / musica.manifiesto.tempo;
      const empieza = musica.proximoCompas();
      const bajo = bajoQueSuena(musica), partitura = musica.partitura || {};
      const raiz = 72 + ((((bajo === null ? partitura.raiz : bajo) || 60) % 12) + 12) % 12;
      remate = { musica, empieza, fin: empieza + PULSOS_DEL_REMATE * segundosPorPulso, hechos: Array(PULSOS_DEL_REMATE).fill(false), notas: [raiz, raiz + 7, raiz + 12, raiz + 19], estadoMusical, resolver: null, callado: false, calladas: [] };
      return new Promise((resolver) => { remate.resolver = resolver; });
    }
    function atenderRemate() {
      if (!remate) return;
      const { musica } = remate;
      const ahora = contextoDeAudio.currentTime;
      if (!remate.callado && ahora >= remate.empieza - 0.05) {
        // Empieza el compás del remate: calla todo menos la armonía, que se queda a media voz.
        remate.callado = true;
        for (const capa of Object.keys(musica.manifiesto.capas || {})) { musica.fijarCapa(capa, capa === 'armonia' ? 0.5 : 0); remate.calladas.push(capa); }
        partida.rotulo('¡Remátala!', 'cuatro toques al pulso y entra la siguiente', 1500);
      }
      if (ahora < remate.fin) return;
      // Se acabó el compás: la música vuelve y la canción siguiente entra (con subidón si se remató).
      const { estadoMusical, resolver, hechos, calladas } = remate;
      const toques = hechos.filter(Boolean).length;
      remate = null;
      for (const capa of calladas) musica.fijarCapa(capa, null);
      if (toques >= TOQUES_PARA_EL_SUBIDON) { musica.efecto('subidon', { ya: true }); efectos.confeti(ANCHO / 2, ALTO - 60, 60); efectos.destello(null, 1); }
      lanzarFill();
      partida.rotulo(toques >= TOQUES_PARA_EL_SUBIDON ? `¡Remate ${toques}/${PULSOS_DEL_REMATE}!` : `Remate ${toques}/${PULSOS_DEL_REMATE}`, 'entra la canción siguiente', 1500);
      niveles.avanzar(estadoMusical).then(resolver, () => resolver(false));
    }
    // Un toque o una tecla durante el remate: si cae al pulso, suena su campana del acorde.
    function golpeDeRemate() {
      if (!remate || !remate.callado) return;
      const { musica } = remate;
      const ahora = contextoDeAudio.currentTime;
      if (ahora < remate.empieza - 0.15 || ahora > remate.fin + 0.1) return;
      const { tiempo, fase: faseDelPulso } = musica.pulso({ oido: true });
      const indice = faseDelPulso < 0.5 ? tiempo : (tiempo + 1) % PULSOS_DEL_REMATE;
      const alPulso = Math.min(faseDelPulso, 1 - faseDelPulso) < VENTANA_DEL_REMATE * partida.dificultad.ventana;
      const instrumento = instrumentoComunDe(musica);
      if (!alPulso || remate.hechos[indice]) { if (instrumento) instrumento.tocar('pulso', remate.notas[indice % remate.notas.length] - 12, { duracion: 0.2, velocidad: 0.3 }); return; }
      remate.hechos[indice] = true;
      if (instrumento) instrumento.tocar('campana', remate.notas[indice % remate.notas.length], { duracion: 0.9, velocidad: 0.9 });
      vibrar(30);
      particulas.emitir(ANCHO / 2 + (indice - 1.5) * 44, ALTO - 48, color('--acento'), 14, 3);
    }
    function dibujarRemate() {
      if (!remate || !remate.callado) return;
      const { tiempo, fase: faseDelPulso } = remate.musica.pulso({ oido: true });
      const y = ALTO - 48;
      pincel.save();
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
      pincel.font = `700 ${Math.round(13 * Math.min(1.5, escalaDeTexto))}px system-ui`; pincel.fillStyle = color('--acento');
      pincel.fillText('REMÁTALA · toca al pulso', ANCHO / 2, y - 30);
      remate.hechos.forEach((hecho, indice) => {
        const x = ANCHO / 2 + (indice - 1.5) * 44;
        const esElQueViene = indice === (faseDelPulso < 0.5 ? tiempo : (tiempo + 1) % PULSOS_DEL_REMATE);
        pincel.beginPath(); pincel.arc(x, y, hecho ? 14 : esElQueViene ? 10 + 8 * (1 - faseDelPulso) : 10, 0, Math.PI * 2);
        pincel.globalAlpha = hecho ? 1 : 0.6; pincel.lineWidth = 3; pincel.strokeStyle = color('--acento'); pincel.stroke();
        if (hecho) { pincel.fillStyle = color('--acento'); pincel.fill(); }
      });
      pincel.restore();
    }

    // LA ESTANTERÍA (2026-10-22): cada grabación se queda, con portada sacada del lienzo y un nombre. jugadores.js
    // la guarda en IndexedDB; estanteria.html la enseña.
    function portadaDelLienzo() {
      try {
        const ancho = 320, alto = Math.round(320 * ALTO / ANCHO), copia = document.createElement('canvas');
        copia.width = ancho; copia.height = alto; copia.getContext('2d').drawImage(lienzo, 0, 0, ancho, alto);
        return copia.toDataURL('image/jpeg', 0.72);
      } catch (_error) { return ''; }
    }
    function tituloPorDefecto() {
      const perfil = window.JugadoresRavero && JugadoresRavero.activo(), cancion = niveles ? niveles.nivel.nombre : presentacion.titulo;
      // Se guarda ya en el idioma de quien juega: luego es un título suyo y no se vuelve a traducir.
      const t = (texto) => (window.IdiomaRavero ? IdiomaRavero.t(texto) : texto);
      return perfil ? t('{cancion} de {nombre}').replace('{cancion}', t(cancion)).replace('{nombre}', perfil.nombre) : t(`Mi ${cancion}`);
    }
    async function guardarEnLaEstanteria(audio, datos = {}) {
      if (!window.JugadoresRavero || !audio || !audio.size) return null;
      try {
        return await JugadoresRavero.estanteria.guardar({ titulo: tituloPorDefecto(), juego: mundoActivo.titulo || presentacion.titulo, cancion: niveles ? niveles.nivel.nombre : '', genero: niveles ? niveles.nivel.genero : '', segundos: 0, tipo: audio.type, ...datos }, audio);
      } catch (_error) { return null; }
    }

    // TU VERSIÓN: la vuelta al anillo, grabada sola, y la pantalla para oírla o guardarla.
    let version = null;                      // { blob, url, audio, lineas, titulo, creacion }
    let grabandoLaVuelta = false, vueltaCerradaPendiente = false;
    const BOTONES_DE_VERSION = [{ clave: 'oir', ancho: 150 }, { clave: 'nombre', ancho: 150 }, { clave: 'guardar', ancho: 150 }];
    function empezarLaVuelta() {
      if (grabandoLaVuelta || grabacion || juegosDelAnillo().length < 3 || !puedeGrabar()) return;
      empezarGrabacion({ silenciosa: true, alTerminar: guardarLaVersion });
      grabandoLaVuelta = Boolean(grabacion);
    }
    function cerrarLaVuelta() {
      if (!grabandoLaVuelta) return;
      vueltaCerradaPendiente = true; grabandoLaVuelta = false;
      pararGrabacion();
    }
    function guardarLaVersion(blob) {
      grabandoLaVuelta = false;
      if (!vueltaCerradaPendiente) { entregarGrabacion(blob); return; }   // la paró el jugador con ⏺: se guarda como siempre
      vueltaCerradaPendiente = false;
      if (!blob.size) return;
      const segundos = Math.round(resumen ? (relojDeJuegoMs - resumen.desdeMs) / 1000 : 0);
      version = {
        blob, url: URL.createObjectURL(blob), audio: null,
        lineas: [
          `Vuelta ${anillo.vueltas} al anillo: ${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')} de música con los ${juegosDelAnillo().length} juegos.`,
          `🏅 ${anillo.portales} portales · ${anillo.solos} ${anillo.solos === 1 ? 'solo de batería' : 'solos de batería'} · ${resumen ? resumen.marcasBatidas : 0} marcas batidas.`,
          'La grabación es la canción y lo que tú has tocado: notas, golpes, remates y solos.',
          window.JugadoresRavero ? '📚 Ya está en tu estantería (en el menú de juegos).' : '',
        ].filter(Boolean),
        titulo: tituloPorDefecto(), creacion: null,
      };
      const laVersion = version;
      guardarEnLaEstanteria(blob, { portada: portadaDelLienzo(), segundos, titulo: laVersion.titulo, viaje: true }).then((creacion) => { laVersion.creacion = creacion; });
      if (fase === 'jugando') pausar();
    }
    function cerrarLaVersion() {
      if (!version) return;
      if (version.audio) { version.audio.pause(); version.audio = null; }
      setTimeout((url) => URL.revokeObjectURL(url), 60000, version.url);
      version = null;
      empezarLaVuelta();
    }
    function rectangulosDeVersion() {
      const total = BOTONES_DE_VERSION.reduce((suma, boton) => suma + boton.ancho, 0) + 20 * (BOTONES_DE_VERSION.length - 1);
      let x = ANCHO / 2 - total / 2;
      return BOTONES_DE_VERSION.map((boton) => { const rectangulo = { ...boton, x, y: ALTO - 96, alto: 44 }; x += boton.ancho + 20; return rectangulo; });
    }
    function dibujarVersion() {
      dibujarPantalla('🏅 Tu versión del viaje', [`«${version.titulo}»`, ...version.lineas], esTactil() ? 'Toca fuera de los botones para seguir' : 'Espacio para seguir', undefined, 120);
      pincel.save();
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.font = `700 ${Math.round(15 * Math.min(1.5, escalaDeTexto))}px system-ui`;
      for (const boton of rectangulosDeVersion()) {
        const sonando = version.audio && !version.audio.paused;
        pincel.fillStyle = boton.clave === 'oir' ? color('--acento') : 'rgba(255,255,255,0.12)';
        pincel.beginPath(); pincel.roundRect(boton.x, boton.y, boton.ancho, boton.alto, 12); pincel.fill();
        pincel.fillStyle = boton.clave === 'oir' ? '#0f1016' : color('--texto');
        pincel.fillText(boton.clave === 'oir' ? (sonando ? '⏸ parar' : '▶ oírte') : boton.clave === 'nombre' ? '✏️ nombre' : '💾 guardar', boton.x + boton.ancho / 2, boton.y + boton.alto / 2);
      }
      pincel.restore();
    }
    function tocaLaVersion(evento) {
      if (fase !== 'pausa' || !version) return false;
      const caja = lienzo.getBoundingClientRect();
      const x = (evento.clientX - caja.left) * (ANCHO / caja.width), y = (evento.clientY - caja.top) * (ALTO / caja.height);
      const boton = rectangulosDeVersion().find((candidato) => x >= candidato.x && x <= candidato.x + candidato.ancho && y >= candidato.y && y <= candidato.y + candidato.alto);
      if (!boton) return false;
      if (boton.clave === 'guardar') entregarGrabacion(version.blob);
      else if (boton.clave === 'nombre' && window.JugadoresRavero) {
        const laVersion = version;
        JugadoresRavero.pedirTexto('¿Cómo se llama tu canción?', laVersion.titulo, (texto) => {
          if (!texto) return;
          laVersion.titulo = texto;
          if (laVersion.creacion) JugadoresRavero.estanteria.renombrar(laVersion.creacion.id, texto);
        });
      }
      else if (version.audio && !version.audio.paused) version.audio.pause();
      else {
        if (!version.audio) { version.audio = new Audio(version.url); }
        version.audio.play().catch(() => partida.rotulo('No se pudo reproducir', '', 1500));
      }
      return true;
    }
    function primeraLineaDeAyuda(mundo) {
      const instrucciones = typeof mundo.instrucciones === 'function' ? mundo.instrucciones(partida) : mundo.instrucciones;
      return instrucciones && instrucciones.length ? instrucciones[0] : (mundo.lema || '');
    }
    const PUNTOS_POR_VUELTA_AL_ANILLO = 500;   // en la escala del juego al que se llega (el corredor: una nota vale 10)
    const juegosDelAnillo = () => [...mundos.values()].filter((mundo) => !MUNDOS_DE_PASO.includes(mundo.clave));
    function mapaDelAnillo() {
      const juegos = juegosDelAnillo();
      if (juegos.length < 3) return '';
      const t = (texto) => (window.IdiomaRavero ? IdiomaRavero.t(texto) : texto);
      return juegos.map((mundo) => `${mundo.icono || '✦'} ${t(mundo.nombreCorto || mundo.titulo)}${mundo === mundoActivo ? ' ●' : anillo.visitados.has(mundo.clave) ? ' ✓' : ''}`).join('  →  ');
    }
    function anotarLlegada(destino) {
      if (MUNDOS_DE_PASO.includes(destino.clave)) return false;
      const juegos = juegosDelAnillo();
      anillo.visitados.add(destino.clave);
      if (juegos.length < 3 || destino !== juego || anillo.visitados.size < juegos.length) return false;
      anillo.visitados.clear(); anillo.visitados.add(destino.clave);
      anillo.vueltas += 1;
      return true;
    }
    function hacerElCruce() {
      const { destino, rotulo, equipaje: equipajeDeMas } = crucePendiente;
      crucePendiente = null;
      if (destino.clave !== 'eco') lanzarFill();   // la llave del eco no es un cambio de sección: no anuncia
      efectos.transicion('tunel', 1, 600);
      efectos.destello(null, 0.8, 320);
      const equipaje = { ...equipajeDeMas, puntos: mundoActivo.puntos ? mundoActivo.puntos() : 0, desde: mundoActivo.clave };
      if (mundoActivo.alSalirDelMundo) mundoActivo.alSalirDelMundo(partida);
      const veniaDeUnJuego = !MUNDOS_DE_PASO.includes(mundoActivo.clave) || mundoActivo.clave === 'eco';
      mundoActivo = destino;
      montarControles(destino.controles);
      rotularElMundo();
      if (destino.clave === 'tambores') anillo.solos += 1;
      const vueltaCerrada = anotarLlegada(destino);
      if (vueltaCerrada) equipaje.puntos += PUNTOS_POR_VUELTA_AL_ANILLO * anillo.vueltas;   // el premio viaja con los puntos
      else if (veniaDeUnJuego && !MUNDOS_DE_PASO.includes(destino.clave) && equipaje.desde !== destino.clave) anillo.portales += 1;
      if (destino.alEntrarAlMundo) destino.alEntrarAlMundo(partida, equipaje);
      if (!MUNDOS_DE_PASO.includes(destino.clave)) programarElTema(2);
      if (vueltaCerrada) {
        anillo.portales += 1;
        cerrarLaVuelta();
        partida.rotulo(`¡Vuelta ${anillo.vueltas} al viaje!`, `+${PUNTOS_POR_VUELTA_AL_ANILLO * anillo.vueltas} · los ${juegosDelAnillo().length} juegos sobre la misma canción`, 2200);
        partida.musica.efecto('subidon', { ya: true });
        efectos.confeti(ANCHO / 2, ALTO / 2, 80); efectos.destello(null, 1.2, 400);
      } else if (!MUNDOS_DE_PASO.includes(destino.clave) && !presentados.has(destino.clave)) {
        // Primera vez en este juego: su nombre y cómo se juega, el tiempo de leerlo.
        presentados.add(destino.clave);
        partida.rotulo(`${destino.icono || ''} ${destino.titulo}`.trim(), primeraLineaDeAyuda(destino), 3200);
      } else partida.rotulo(rotulo ? rotulo[0] : destino.titulo, rotulo ? rotulo[1] : (destino.lema || ''), 1600);
    }
    function volverAlMundoDeCasa() {
      crucePendiente = null;
      if (mundoActivo === juego) return;
      if (mundoActivo.alSalirDelMundo) mundoActivo.alSalirDelMundo(partida);
      mundoActivo = juego;
      montarControles(juego.controles);
      rotularElMundo();
    }

    // MEJOR MARCA POR CANCIÓN: lo ganado desde que se llegó a ella. Se guarda al irse, al pausar y al
    // cerrar; y la primera vez que se supera en una estancia, se dice.
    const claveDeCancion = (genero) => `${presentacion.clave}-${genero}`;
    function abrirEstancia() {
      if (!niveles || !mundoActivo.puntos) return;
      const nivel = niveles.nivel;
      estancia = { genero: nivel.genero, nombre: nivel.nombre, desde: mundoActivo.puntos(), mejor: leerRecord(claveDeCancion(nivel.genero)), superada: false };
    }
    function apuntarEstancia(alIrse) {
      if (!estancia || !mundoActivo.puntos) return;
      const hechos = mundoActivo.puntos() - estancia.desde;
      if (hechos > estancia.mejor) {
        if (!estancia.superada && estancia.mejor > 0 && !alIrse) partida.rotulo(`¡Mejor marca en ${estancia.nombre}!`, `${hechos} (antes ${estancia.mejor})`, 1600);
        if (!estancia.superada && estancia.mejor > 0 && resumen) resumen.marcasBatidas += 1;
        estancia.superada = true;
        guardarRecord(claveDeCancion(estancia.genero), hechos);
        estancia.mejor = hechos;
      }
    }
    partida.mejorEnEstaCancion = () => (estancia ? estancia.mejor : 0);

    function reanudarAudio() {
      if (contextoDeAudio && contextoDeAudio.state !== 'running') contextoDeAudio.resume().catch(() => {});
    }

    function abrirResumen() {
      resumen = { desdeMs: relojDeJuegoMs, canciones: [niveles.nivel.nombre], subidas: 0, bajadas: 0, marcasBatidas: 0, masAlta: niveles.indice + niveles.vuelta * niveles.niveles.length };
      anillo.visitados.clear(); anillo.vueltas = 0; anillo.portales = 0; anillo.solos = 0;
      presentados.clear(); presentados.add(juego.clave);
      reiniciarLaVoz();
    }
    // Los juegos montan su nivel pensando en la primera canción; si se empieza (o se vuelve) en otra,
    // se les dice como si acabaran de llegar a ella.
    function avisarSiNoEsLaPrimera() {
      if (niveles.indice !== 0 && mundoActivo.alCambiarDeCancion) mundoActivo.alCambiarDeCancion(partida, 0);
    }
    function empezar() {
      if (fase !== 'inicio') return;
      reanudarAudio();
      // La canción elegida aún se está descargando (o espera su medio segundo): se empieza al tenerla.
      if (eleccion.cargando || eleccion.temporizador) {
        // Se empezará al tener la canción, ya FUERA de este toque: lo que el navegador solo concede
        // dentro de un gesto (sensores en el iPhone, pantalla completa) se pide ahora.
        if (window.MovilRavero && window.MovilRavero.pedirPermisoDeMovimiento) window.MovilRavero.pedirPermisoDeMovimiento();
        if (esTactil()) pantallaCompleta(true);
        eleccion.empezarAlCargar = true; if (eleccion.temporizador) aplicarEleccion(); return; }
      niveles.empezar(estadoInicial);
      fase = 'jugando';
      audioParadoDesdeMs = 0;
      volverAlMundoDeCasa();
      juego.empezar(partida);
      avisarSiNoEsLaPrimera();
      abrirResumen();
      abrirEstancia();
      partida.rotulo(niveles.nivel.nombre, estancia && estancia.mejor ? `tu mejor marca aquí: ${estancia.mejor}` : (presentacion.lema || ''));
      if (esTactil()) pantallaCompleta(true);
      empezarLaVuelta();
      programarElTema(2);
    }
    function reiniciar() {
      if (fase !== 'jugando' && fase !== 'pausa') return;
      if (fase === 'pausa') reanudarAudio();
      if (version) { if (version.audio) version.audio.pause(); version = null; }
      if (grabandoLaVuelta) { grabandoLaVuelta = false; vueltaCerradaPendiente = true; pararGrabacion(); vueltaCerradaPendiente = false; }   // se descarta
      remate = null;
      fase = 'jugando';
      apuntarEstancia(true);
      niveles.alPrincipio(estadoInicial);
      volverAlMundoDeCasa();
      juego.empezar(partida);
      if (niveles.indice === niveles.inicio && !niveles.cambiando) avisarSiNoEsLaPrimera();   // si hay cruce, lo avisa al entrar
      abrirResumen();
      abrirEstancia();
      partida.rotulo('De nuevo', niveles.nivel.nombre, 1400);
    }
    function pausar() {
      if (fase === 'jugando') { fase = 'pausa'; contextoDeAudio.suspend().catch(() => {}); guardarRecord(presentacion.clave, record); apuntarEstancia(true); }
      else if (fase === 'pausa') { reanudarAudio(); fase = 'jugando'; audioParadoDesdeMs = 0; ultimoMs = performance.now(); tiempoAcumulado = 0; cerrarLaVersion(); }
    }
    // El gesto que sirve para todo: empezar, seguir tras la pausa o reintentar la carga.
    function gestoPrincipal() {
      if (fase === 'inicio') empezar();
      else if (fase === 'pausa') pausar();
      else if (fase === 'error') cargarMusica();
    }
    partida.empezar = empezar;
    partida.pausar = pausar;

    function elegirCancion(paso) {
      if (fase !== 'inicio' || !niveles || niveles.niveles.length < 2) return;
      const total = niveles.niveles.length;
      eleccion.mostrada = (eleccion.mostrada + paso + total) % total;
      clearTimeout(eleccion.temporizador);
      eleccion.temporizador = setTimeout(aplicarEleccion, 500);
    }
    function aplicarEleccion() {
      clearTimeout(eleccion.temporizador); eleccion.temporizador = 0;
      const destino = eleccion.mostrada;
      eleccion.cargando = true; eleccion.progreso = 0;
      niveles.elegirInicio(destino, (hechas, total) => { eleccion.progreso = total ? hechas / total : 0; }).then((hecho) => {
        if (eleccion.mostrada !== destino) return;          // ya se eligió otra: su carga manda
        eleccion.cargando = false;
        if (hecho) {
          guardarRecord(claveDeSalida, destino);
          if (juego.alCargar) juego.alCargar(partida);
        }
        if (eleccion.empezarAlCargar) { eleccion.empezarAlCargar = false; empezar(); }
      }).catch(() => {
        if (eleccion.mostrada !== destino) return;
        eleccion.cargando = false; eleccion.empezarAlCargar = false;
        eleccion.mostrada = niveles.indice;                 // no se pudo: se queda la que había
        partida.rotulo('No se pudo cargar esa canción', '', 1600);
      });
    }
    // ¿QUIÉN JUEGA? (2026-10-22): una ficha por niño encima de la dificultad. Tocar la tuya la edita, tocar otra
    // la elige, ＋ crea una. Al cambiar de jugador cambian sus récords, su dificultad y su cielo.
    const ALTO_DE_PERFILES = 46;
    const hayPerfiles = () => Boolean(window.JugadoresRavero) && fase === 'inicio' && Boolean(niveles);
    function rectangulosDePerfiles() {
      if (!hayPerfiles()) return [];
      const lista = JugadoresRavero.perfiles().slice(0, 5), activoAhora = JugadoresRavero.activo();
      const escala = Math.min(1.4, escalaDeTexto), alto = 32 * escala;
      const abajo = haySelector() ? ALTO_DEL_SELECTOR + ALTO_DE_LA_DIFICULTAD + 12 : 0;
      const y = ALTO - abajo - ALTO_DE_PERFILES / 2 - 4 - alto / 2;
      pincel.font = `700 ${Math.round(14 * escala)}px system-ui`;
      const fichas = lista.map((perfil) => ({ tipo: 'perfil', perfil, texto: `${perfil.emoji} ${perfil.nombre}`, activa: Boolean(activoAhora && activoAhora.id === perfil.id) }));
      fichas.push({ tipo: 'nuevo', texto: lista.length ? '＋' : '＋  ¿Quién juega? Crea tu ficha' });
      const anchos = fichas.map((ficha) => { pincel.sinTraducir = ficha.tipo === 'perfil'; return pincel.measureText(ficha.texto).width + 28 * escala; });
      pincel.sinTraducir = false;
      const hueco = 10, total = anchos.reduce((suma, ancho) => suma + ancho, 0) + hueco * (fichas.length - 1);
      let x = ANCHO / 2 - total / 2;
      return fichas.map((ficha, indice) => { const rectangulo = { ...ficha, x, y, ancho: anchos[indice], alto }; x += anchos[indice] + hueco; return rectangulo; });
    }
    function dibujarPerfiles() {
      const fichas = rectangulosDePerfiles();
      if (!fichas.length) return;
      pincel.save();
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.font = `700 ${Math.round(14 * Math.min(1.4, escalaDeTexto))}px system-ui`;
      for (const ficha of fichas) {
        const tono = ficha.perfil ? ficha.perfil.color : color('--acento');
        const crece = ficha.activa && !movimientoReducido ? 1 + 0.04 * Math.sin(performance.now() / 300) : 1;
        pincel.save(); pincel.translate(ficha.x + ficha.ancho / 2, ficha.y + ficha.alto / 2); pincel.scale(crece, crece);
        pincel.beginPath(); pincel.roundRect(-ficha.ancho / 2, -ficha.alto / 2, ficha.ancho, ficha.alto, ficha.alto / 2);
        if (ficha.activa) { pincel.fillStyle = tono; pincel.fill(); }
        else {
          pincel.fillStyle = 'rgba(10, 11, 16, 0.6)'; pincel.fill();
          pincel.setLineDash(ficha.tipo === 'nuevo' ? [5, 4] : []); pincel.strokeStyle = tono; pincel.lineWidth = 2; pincel.stroke(); pincel.setLineDash([]);
        }
        pincel.fillStyle = ficha.activa ? '#0f1016' : color('--texto');
        pincel.sinTraducir = ficha.tipo === 'perfil'; pincel.fillText(ficha.texto, 0, 1); pincel.sinTraducir = false;
        pincel.restore();
      }
      pincel.restore();
    }
    function tocaLosPerfiles(evento) {
      if (!hayPerfiles()) return false;
      const caja = lienzo.getBoundingClientRect();
      const x = (evento.clientX - caja.left) * (ANCHO / caja.width), y = (evento.clientY - caja.top) * (ALTO / caja.height);
      const ficha = rectangulosDePerfiles().find((candidata) => x >= candidata.x && x <= candidata.x + candidata.ancho && y >= candidata.y - 6 && y <= candidata.y + candidata.alto + 6);
      if (!ficha) return false;
      if (ficha.tipo === 'nuevo') JugadoresRavero.abrirFicha(null, (perfil) => { if (perfil) alCambiarDeJugador(); });
      else if (ficha.activa) JugadoresRavero.abrirFicha(ficha.perfil, () => alCambiarDeJugador());
      else { JugadoresRavero.elegir(ficha.perfil.id); alCambiarDeJugador(); }
      return true;
    }
    function siguienteJugador() {
      const lista = JugadoresRavero.perfiles();
      if (!lista.length) { JugadoresRavero.abrirFicha(null, (perfil) => { if (perfil) alCambiarDeJugador(); }); return; }
      const actual = JugadoresRavero.activo(), indice = actual ? lista.findIndex((perfil) => perfil.id === actual.id) : -1;
      JugadoresRavero.elegir(lista[(indice + 1) % lista.length].id);
      alCambiarDeJugador();
    }
    function alCambiarDeJugador() {
      record = leerRecord(presentacion.clave);
      indiceDeDificultad = Math.min(DIFICULTADES.length, Math.max(1, leerRecord('dificultad') || 2)) - 1;
      generoDePantalla = null;                 // el cielo de la pantalla se rehace con SUS estrellas
      faseCambioMs = performance.now();
    }

    // La franja de abajo de la pantalla de inicio: ◀ canción ▶.
    const ALTO_DEL_SELECTOR = 64, ALTO_DE_LA_DIFICULTAD = 30;
    const haySelector = () => fase === 'inicio' && niveles && niveles.niveles.length > 1;
    function dibujarDificultad(centroY) {
      pincel.font = `${Math.round(11 * Math.min(1.5, escalaDeTexto))}px system-ui`; pincel.fillStyle = color('--tenue'); pincel.textAlign = 'right';
      pincel.fillText('DIFICULTAD', ANCHO / 2 - 150 * Math.min(1.5, escalaDeTexto), centroY);
      pincel.textAlign = 'center';
      const COLOR_DE_DIFICULTAD = ['#7be08a', color('--acento'), color('--fallo')];
      DIFICULTADES.forEach((dificultad, indice) => {
        const activa = indice === indiceDeDificultad, escala = Math.min(1.5, escalaDeTexto);
        const x = ANCHO / 2 + (indice - 1) * 95 * escala, anchoDeFicha = 84 * escala, altoDeFicha = 22 * escala;
        pincel.globalAlpha = activa ? 1 : 0.7;
        pincel.beginPath(); pincel.roundRect(x - anchoDeFicha / 2, centroY - altoDeFicha / 2, anchoDeFicha, altoDeFicha, altoDeFicha / 2);
        if (activa) { pincel.fillStyle = COLOR_DE_DIFICULTAD[indice]; pincel.fill(); } else { pincel.strokeStyle = COLOR_DE_DIFICULTAD[indice]; pincel.lineWidth = 1.5; pincel.stroke(); }
        pincel.font = `${activa ? '800' : '600'} ${Math.round(13 * escala)}px system-ui`;
        pincel.fillStyle = activa ? '#0f1016' : COLOR_DE_DIFICULTAD[indice];
        pincel.fillText(dificultad.nombre, x, centroY + 1);
        pincel.globalAlpha = 1;
      });
    }
    function dibujarSelector() {
      const nivel = niveles.niveles[eleccion.mostrada];
      const centroY = ALTO - ALTO_DEL_SELECTOR / 2 - 6;
      pincel.save();
      pincel.fillStyle = 'rgba(255,255,255,0.06)'; pincel.fillRect(0, ALTO - ALTO_DEL_SELECTOR - ALTO_DE_LA_DIFICULTAD - 12, ANCHO, ALTO_DEL_SELECTOR + ALTO_DE_LA_DIFICULTAD + 12);
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
      dibujarDificultad(ALTO - ALTO_DEL_SELECTOR - ALTO_DE_LA_DIFICULTAD / 2 - 6);
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
      const cuerpo = Math.round(15 * Math.min(1.6, escalaDeTexto));
      pincel.font = `${Math.round(11 * Math.min(1.5, escalaDeTexto))}px system-ui`; pincel.fillStyle = color('--tenue');
      pincel.fillText('EMPIEZAS EN', ANCHO / 2, centroY - cuerpo * 0.95);
      pincel.font = `700 ${cuerpo}px system-ui`; pincel.fillStyle = color('--texto');
      const mejor = leerRecord(claveDeCancion(nivel.genero));
      const estado = eleccion.cargando ? ` · cargando ${Math.round(eleccion.progreso * 100)} %` : (mejor ? ` · tu mejor: ${mejor}` : '');
      pincel.fillText(`${eleccion.mostrada + 1}/${niveles.niveles.length} · ${nivel.nombre} · ${nivel.tempo} BPM${estado}`, ANCHO / 2, centroY + cuerpo * 0.35, ANCHO - 170);
      pincel.font = `700 ${Math.round(26 * Math.min(1.5, escalaDeTexto))}px system-ui`; pincel.fillStyle = color('--acento');
      pincel.fillText('◀', 40, centroY); pincel.fillText('▶', ANCHO - 40, centroY);
      pincel.restore();
    }
    // Un clic o toque en la franja: a la izquierda, la anterior; a la derecha, la siguiente. El resto, empezar.
    function tocaElSelector(evento) {
      if (!haySelector()) return false;
      const caja = lienzo.getBoundingClientRect();
      const x = (evento.clientX - caja.left) * (ANCHO / caja.width), y = (evento.clientY - caja.top) * (ALTO / caja.height);
      if (y < ALTO - ALTO_DEL_SELECTOR - ALTO_DE_LA_DIFICULTAD - 12) return false;
      if (y < ALTO - ALTO_DEL_SELECTOR - 6) {   // la fila de dificultad: tercio izquierdo, centro, derecho
        elegirDificultad(x < ANCHO * 0.4 ? 0 : x > ANCHO * 0.6 ? 2 : 1);
        return true;
      }
      if (x < ANCHO * 0.3) { elegirCancion(-1); return true; }
      if (x > ANCHO * 0.7) { elegirCancion(1); return true; }
      return false;
    }

    // PANTALLA COMPLETA. En Android: la API de verdad, y en horizontal. En iPhone no existe para una
    // página: queda el modo inmersivo por CSS (el lienzo ocupa la ventana y lo demás se quita).
    let pidioPantallaCompletaMs = 0;
    async function pantallaCompleta(activar) {
      const raizDePagina = document.documentElement;
      pidioPantallaCompletaMs = performance.now();
      document.body.classList.toggle('inmersivo', activar);
      try {
        if (activar) {
          if (raizDePagina.requestFullscreen) await raizDePagina.requestFullscreen({ navigationUI: 'hide' });
          else if (raizDePagina.webkitRequestFullscreen) raizDePagina.webkitRequestFullscreen();
          // Horizontal salvo que el juego pida ir en vertical (`orientacion: 'vertical'`: el salmón, un río que sube).
          // Se bloquea la orientación CONCRETA (primary o secondary), no la familia: con 'landscape' el
          // navegador sigue al sensor entre las dos horizontales aunque el móvil tenga la rotación
          // bloqueada, y el giro de muñeca del corredor (voltear al techo) daba la vuelta a la pantalla.
          if (screen.orientation && screen.orientation.lock) {
            const familia = juego.orientacion === 'vertical' ? 'portrait' : 'landscape';
            const actual = screen.orientation.type || '';
            await screen.orientation.lock(actual.startsWith(familia) ? actual : `${familia}-primary`).catch(() => {});
          }
        } else {
          if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
          if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
          else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
      } catch (_error) { /* el navegador no deja: queda el modo inmersivo por CSS */ }
      medirEscala();
    }
    const enPantallaCompleta = () => document.body.classList.contains('inmersivo');
    for (const evento of ['fullscreenchange', 'webkitfullscreenchange']) {
      document.addEventListener(evento, () => {
        // Salir con el gesto del sistema (atrás, Esc) también quita el modo inmersivo.
        if (!document.fullscreenElement && !document.webkitFullscreenElement) document.body.classList.remove('inmersivo');
        medirEscala();
      });
    }

    addEventListener('keydown', (evento) => {
      const tecla = evento.key;
      // Con la ficha de un jugador abierta, el teclado es del formulario (jugadores.js ya para las suyas).
      if (window.JugadoresRavero && JugadoresRavero.fichaAbierta()) { evento.stopImmediatePropagation(); return; }
      if (ayudaAbierta()) {
        // Con la ayuda abierta el teclado es suyo: Esc la cierra y el juego no recibe nada.
        if (tecla === 'Escape' || tecla === 'h' || tecla === 'H' || tecla === '?') { evento.preventDefault(); cerrarAyuda(); }
        else if (calibracion && (tecla === ' ' || tecla === 'Enter')) { evento.preventDefault(); apuntarToqueDeCalibracion(); }
        evento.stopImmediatePropagation();
        return;
      }
      teclasPulsadas.add(tecla);
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return;   // Ctrl+R, Ctrl+F… son del navegador
      if (tecla === 'h' || tecla === 'H' || tecla === '?') { abrirAyuda(); return; }
      if (haySelector() && (tecla === 'ArrowLeft' || tecla === 'ArrowRight')) { evento.preventDefault(); elegirCancion(tecla === 'ArrowLeft' ? -1 : 1); return; }
      if (fase === 'inicio' && (tecla === 'd' || tecla === 'D')) { elegirDificultad(indiceDeDificultad + 1); return; }
      if (fase === 'inicio' && window.JugadoresRavero && (tecla === 'j' || tecla === 'J')) { siguienteJugador(); return; }
      if (fase === 'jugando') reanudarAudio();
      if (remate && fase === 'jugando' && !evento.repeat && !['p', 'P', 'Escape', 'r', 'R', 'f', 'F'].includes(tecla)) golpeDeRemate();
      if (tecla === 'p' || tecla === 'P' || tecla === 'Escape') { evento.preventDefault(); pausar(); return; }
      if (tecla === 'r' || tecla === 'R') { reiniciar(); return; }
      if (tecla === 'f' || tecla === 'F') { pantallaCompleta(!enPantallaCompleta()); return; }
      if ((tecla === 'Enter' || tecla === ' ') && fase !== 'jugando') {
        // La tecla que empieza o reanuda no llega al juego: si no, el mismo espacio sacaba la bola o saltaba.
        evento.preventDefault(); evento.stopImmediatePropagation();
        gestoPrincipal();
      }
    });
    addEventListener('keyup', (evento) => teclasPulsadas.delete(evento.key));
    // Al perder el foco con una tecla pulsada su keyup no llega nunca y la tecla se quedaba «puesta»
    // (la pala o la bola yéndose solas, el corredor agachado): se sueltan todas.
    function soltarTeclas() {
      for (const tecla of [...teclasPulsadas]) dispatchEvent(new KeyboardEvent('keyup', { key: tecla }));
      teclasPulsadas.clear();
    }
    addEventListener('blur', soltarTeclas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) soltarTeclas(); });
    // A PANTALLA COMPLETA el lienzo no llena la pantalla (bandas a los lados o arriba y abajo) y los
    // dedos caen justo ahí: lo que se toque fuera del lienzo vale como tocado dentro.
    for (const tipo of ['pointerdown', 'pointermove']) {
      document.addEventListener(tipo, (evento) => {
        if (!evento.isTrusted || evento.target === lienzo || !enPantallaCompleta()) return;
        if (evento.target.closest && evento.target.closest('button, a, .panel-de-ayuda')) return;
        lienzo.dispatchEvent(new PointerEvent(tipo, evento));
      });
    }
    document.addEventListener('click', (evento) => {
      if (evento.target === lienzo || !enPantallaCompleta()) return;
      if (evento.target.closest && evento.target.closest('button, a, .panel-de-ayuda')) return;
      gestoPrincipal();
    });
    // `click` y no `pointerdown`: con el dedo, pointerdown todavía no cuenta como gesto del usuario
    // y ni el audio ni la pantalla completa arrancarían.
    lienzo.addEventListener('click', (evento) => { if (!tocaLosPerfiles(evento) && !tocaElSelector(evento) && !tocaLaVersion(evento)) gestoPrincipal(); });
    lienzo.addEventListener('pointerdown', () => { if (fase === 'jugando') golpeDeRemate(); });
    for (const evento of ['pointerup', 'touchend']) addEventListener(evento, () => { if (fase === 'jugando') reanudarAudio(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden && fase === 'jugando') pausar(); });
    addEventListener('blur', () => {
      // Perder el foco pausa (escritorio). Entrar en pantalla completa también lo quita un instante.
      if (fase === 'jugando' && !esTactil() && performance.now() - pidioPantallaCompletaMs > 1500) pausar();
    });
    addEventListener('pagehide', () => { guardarRecord(presentacion.clave, record); apuntarEstancia(true); });

    // Botones: los del juego se comportan como teclas (keydown al pulsar, keyup al soltar) y solo se
    // ven con dedo; pausa y pantalla completa están siempre.
    const barraDePartida = document.createElement('div');
    barraDePartida.className = 'barra-de-partida';
    const crearBoton = (texto, etiqueta, alPulsar) => {
      const boton = document.createElement('button');
      boton.type = 'button'; boton.textContent = texto; boton.setAttribute('aria-label', etiqueta); boton.title = etiqueta;
      boton.addEventListener('click', (evento) => { alPulsar(); evento.currentTarget.blur(); });
      barraDePartida.appendChild(boton);
    };
    crearBoton('⏸', 'Pausa (P)', () => { if (fase === 'jugando' || fase === 'pausa') pausar(); else gestoPrincipal(); });
    crearBoton('↺', 'Empezar de nuevo (R)', reiniciar);
    crearBoton('⛶', 'Pantalla completa (F)', () => pantallaCompleta(!enPantallaCompleta()));
    // El bombo en la mano: activado por defecto en los móviles; el botón lo quita y lo pone.
    let ultimoPasoDelBombo = -1;
    crearBoton(vibracionActiva() ? '📳' : '📴', 'Vibración (con el bombo y los golpes)', () => cambiarVibracion(!vibracionActiva()));
    const botonDelBombo = barraDePartida.lastElementChild;
    function cambiarVibracion(activar) {
      vibracionActivada = activar;
      guardarPreferencia('vibrar-con-el-bombo', vibracionActivada);
      botonDelBombo.textContent = vibracionActivada ? '📳' : '📴';
      if (vibracionActivada) vibrarUnToque(60);
    }

    // GRABAR TU VERSIÓN: la salida común (canción, notas y golpes del jugador, todo pasa por el
    // limitador de salidaDe) a un MediaRecorder. La pausa también pausa la grabación, y al parar se
    // comparte (móvil) o se descarga. Sin MediaRecorder (navegadores viejos) el botón no aparece.
    let grabacion = null;               // { grabadora, destino, segundos, ultimoMs }
    const FORMATOS_DE_GRABACION = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
    const puedeGrabar = () => Boolean(window.MediaRecorder && window.RaveroAdaptativo && RaveroAdaptativo.salidaDe);
    function empezarGrabacion(opciones = {}) {
      if (grabacion || !niveles || !contextoDeAudio || !contextoDeAudio.createMediaStreamDestination) return;
      if (fase === 'inicio') empezar();
      const salida = RaveroAdaptativo.salidaDe(contextoDeAudio);
      const destino = contextoDeAudio.createMediaStreamDestination();
      salida.connect(destino);
      const formato = FORMATOS_DE_GRABACION.find((candidato) => !MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(candidato));
      let grabadora;
      try {
        grabadora = new MediaRecorder(destino.stream, formato ? { mimeType: formato, audioBitsPerSecond: 160000 } : undefined);
      } catch (_error) {
        salida.disconnect(destino);
        partida.rotulo('Este navegador no deja grabar', '', 1800);
        return;
      }
      const trozos = [];
      grabadora.ondataavailable = (evento) => { if (evento.data && evento.data.size) trozos.push(evento.data); };
      grabadora.onstop = () => {
        salida.disconnect(destino);
        (opciones.alTerminar || entregarYGuardar)(new Blob(trozos, { type: grabadora.mimeType || formato || 'audio/webm' }));
      };
      grabadora.start(1000);
      grabacion = { grabadora, destino, segundos: 0, ultimoMs: performance.now() };
      botonDeGrabar.classList.add('grabando');
      botonDeGrabar.setAttribute('aria-label', 'Parar y guardar la grabación'); botonDeGrabar.title = 'Parar y guardar la grabación';
      if (!opciones.silenciosa) partida.rotulo('⏺ Grabando', 'vuelve a tocar ⏺ para guardarla', 1800);
    }
    let segundosDeLaUltimaGrabacion = 0;
    function entregarYGuardar(audio) {
      guardarEnLaEstanteria(audio, { portada: portadaDelLienzo(), segundos: Math.round(segundosDeLaUltimaGrabacion) }).then((creacion) => { if (creacion) partida.rotulo('📚 A tu estantería', `«${creacion.titulo}»`, 1800); });
      entregarGrabacion(audio);
    }
    function pararGrabacion() {
      if (!grabacion) return;
      const { grabadora } = grabacion;
      segundosDeLaUltimaGrabacion = grabacion.segundos;
      grabacion = null;
      botonDeGrabar.classList.remove('grabando');
      botonDeGrabar.setAttribute('aria-label', 'Grabar tu versión'); botonDeGrabar.title = 'Grabar tu versión';
      if (grabadora.state !== 'inactive') grabadora.stop();
    }
    // La grabación sigue a la partida: en pausa (la manual, la de cambiar de app o la del audio parado) no graba silencio.
    function sincronizarGrabacion(ahoraMs) {
      if (!grabacion) return;
      const { grabadora } = grabacion;
      if (fase === 'jugando') {
        if (grabadora.state === 'paused') grabadora.resume();
        grabacion.segundos += (ahoraMs - grabacion.ultimoMs) / 1000;
      } else if (grabadora.state === 'recording') grabadora.pause();
      grabacion.ultimoMs = ahoraMs;
    }
    async function entregarGrabacion(audio) {
      if (!audio.size) { partida.rotulo('La grabación salió vacía', '', 1800); return; }
      const extension = /mp4/.test(audio.type) ? 'm4a' : /ogg/.test(audio.type) ? 'ogg' : 'webm';
      const fecha = new Date();
      const dosCifras = (numero) => String(numero).padStart(2, '0');
      const cancion = niveles ? niveles.nivel.genero : 'ravero';
      const nombre = `ravero-${presentacion.clave}-${cancion}-${fecha.getFullYear()}${dosCifras(fecha.getMonth() + 1)}${dosCifras(fecha.getDate())}-${dosCifras(fecha.getHours())}${dosCifras(fecha.getMinutes())}.${extension}`;
      const archivo = new File([audio], nombre, { type: audio.type });
      if (esTactil() && navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try { await navigator.share({ files: [archivo], title: `Mi versión — ${presentacion.titulo}` }); return; }
        catch (error) { if (error && error.name === 'AbortError') return; }   // sin permiso para compartir: se descarga
      }
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(archivo); enlace.download = nombre;
      document.body.appendChild(enlace); enlace.click(); enlace.remove();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
      partida.rotulo('Grabación guardada', nombre, 2200);
    }
    crearBoton('⏺', 'Grabar tu versión', () => (grabacion ? pararGrabacion() : empezarGrabacion()));
    const botonDeGrabar = barraDePartida.lastElementChild;
    botonDeGrabar.classList.add('boton-de-grabar');
    if (!puedeGrabar()) botonDeGrabar.hidden = true;
    crearBoton('?', 'Ayuda y opciones (H)', () => abrirAyuda());

    // AYUDA: un panel encima del juego (no en el lienzo: se lee mejor, se desplaza y tiene casillas).
    // Abrirla pausa; cerrarla deja la pausa, y se sigue con un toque, como siempre.
    let panelDeAyuda = null;
    let calibracion = null;              // { contexto, clics[], toques[] }
    const ayudaAbierta = () => Boolean(panelDeAyuda && !panelDeAyuda.hidden);
    const crearElemento = (etiqueta, clase, texto) => {
      const elemento = document.createElement(etiqueta);
      if (clase) elemento.className = clase;
      if (texto !== undefined) elemento.textContent = texto;
      return elemento;
    };
    function textoDeLatencia() {
      const calibrada = RaveroAdaptativo.latenciaCalibrada ? RaveroAdaptativo.latenciaCalibrada() : null;
      if (calibrada !== null) return `${Math.round(calibrada * 1000)} ms, medido por ti`;
      const declarada = contextoDeAudio ? (Number(contextoDeAudio.baseLatency) || 0) + (Number(contextoDeAudio.outputLatency) || 0) : 0;
      return `${Math.round(declarada * 1000)} ms, el que dice el navegador`;
    }
    function construirAyuda() {
      panelDeAyuda = crearElemento('div', 'panel-de-ayuda');
      panelDeAyuda.setAttribute('role', 'dialog'); panelDeAyuda.setAttribute('aria-modal', 'true'); panelDeAyuda.setAttribute('aria-label', 'Ayuda');
      panelDeAyuda.addEventListener('click', (evento) => { if (evento.target === panelDeAyuda) cerrarAyuda(); });
      const hoja = crearElemento('div', 'hoja');
      const cerrar = crearElemento('button', 'cerrar', '✕');
      cerrar.type = 'button'; cerrar.setAttribute('aria-label', 'Cerrar la ayuda (Esc)');
      cerrar.addEventListener('click', cerrarAyuda);
      hoja.append(cerrar, crearElemento('h2', '', mundoActivo.titulo));   // la ayuda es la del juego en el que se está

      hoja.append(crearElemento('h3', '', 'Cómo se juega'));
      // Las instrucciones pueden depender de a qué se está (el eco como llave, los tambores como solo).
      const instrucciones = typeof mundoActivo.instrucciones === 'function' ? mundoActivo.instrucciones(partida) : mundoActivo.instrucciones;
      for (const parrafo of instrucciones || []) hoja.append(crearElemento('p', '', parrafo));
      if (!MUNDOS_DE_PASO.includes(mundoActivo.clave) || mundoActivo === juego) hoja.append(crearElemento('p', '', 'No hay vidas ni final: las canciones son una escalera que se sube jugando bien y se baja fallando. El objetivo es seguir tocando.'));
      // EL MAPA DEL VIAJE: con varios juegos en la página, el anillo con dónde se está y por dónde se ha pasado.
      const mapa = mapaDelAnillo();
      if (mapa) { hoja.append(crearElemento('h3', '', 'El viaje')); hoja.append(crearElemento('p', '', mapa)); hoja.append(crearElemento('p', 'tenue', `Vueltas completas al anillo: ${anillo.vueltas}.`)); }

      hoja.append(crearElemento('h3', '', 'Controles'));
      const ayudaDeLaPagina = document.querySelector('.ayuda');
      if (ayudaDeLaPagina) hoja.append(crearElemento('p', '', ayudaDeLaPagina.textContent.trim()));
      hoja.append(crearElemento('p', 'tenue', 'Botones: ⏸ pausa · ↺ de nuevo · ⛶ pantalla completa · 📳 vibración · ⏺ grabar · ? esta ayuda (tecla H).'));

      hoja.append(crearElemento('h3', '', 'Opciones'));
      const casilla = (texto, activa, alCambiar) => {
        const etiqueta = crearElemento('label', 'opcion');
        const entrada = document.createElement('input');
        entrada.type = 'checkbox'; entrada.checked = activa;
        entrada.addEventListener('change', () => alCambiar(entrada.checked));
        etiqueta.append(entrada, document.createTextNode(` ${texto}`));
        hoja.append(etiqueta);
        return entrada;
      };
      casilla('Menos destellos y sacudidas', movimientoReducido, (activar) => {
        movimientoReducido = activar; guardarPreferencia('menos-movimiento', activar);
        if (activar) sacudida = 0;
      });
      panelDeAyuda.casillaDeVibracion = casilla('Vibración con el bombo y los golpes', vibracionActiva(), cambiarVibracion);
      if (!navigator.vibrate) panelDeAyuda.casillaDeVibracion.parentElement.hidden = true;

      const ritmo = crearElemento('div', 'ritmo');
      ritmo.append(crearElemento('p', '', 'Ritmo: el retraso entre que el juego toca un sonido y tú lo oyes. Con auriculares Bluetooth pasa de 150 ms, y entonces los golpes «a tiempo» no se pueden acertar. Mídelo tocando al clic.'));
      panelDeAyuda.textoDeRitmo = crearElemento('p', 'dato');
      const botonDeCalibrar = crearElemento('button', 'accion', 'Calibrar el ritmo');
      botonDeCalibrar.type = 'button';
      botonDeCalibrar.addEventListener('click', empezarCalibracion);
      const botonAutomatico = crearElemento('button', 'accion secundaria', 'Volver al automático');
      botonAutomatico.type = 'button';
      botonAutomatico.addEventListener('click', () => { RaveroAdaptativo.fijarLatencia(null); refrescarAyuda(); });
      panelDeAyuda.botonAutomatico = botonAutomatico;
      const zona = crearElemento('div', 'calibracion');
      zona.hidden = true;
      const tecla = crearElemento('button', 'toque', 'Toca aquí con cada clic');
      tecla.type = 'button';
      tecla.addEventListener('pointerdown', (evento) => { evento.preventDefault(); apuntarToqueDeCalibracion(); });
      panelDeAyuda.estadoDeCalibracion = crearElemento('p', 'dato');
      panelDeAyuda.botonDeToque = tecla;
      zona.append(tecla, panelDeAyuda.estadoDeCalibracion);
      panelDeAyuda.zonaDeCalibracion = zona;
      ritmo.append(panelDeAyuda.textoDeRitmo, botonDeCalibrar, botonAutomatico, zona);
      hoja.append(ritmo);

      if (puedeGrabar()) {
        hoja.append(crearElemento('h3', '', 'Grabar tu versión'));
        hoja.append(crearElemento('p', '', 'Toca ⏺ y juega: se graba la canción con todo lo que tocas encima. Vuelve a tocarlo para guardarla (en el móvil se abre «compartir»). En pausa no graba.'));
      }

      hoja.append(crearElemento('h3', '', 'La música'));
      const creditoDeLaPagina = document.getElementById('credito');
      hoja.append(crearElemento('p', '', creditoDeLaPagina && creditoDeLaPagina.textContent ? creditoDeLaPagina.textContent : 'Música: Ravero, el motor libre.'));
      hoja.append(crearElemento('p', 'tenue', 'Cada canción está hecha en capas por el motor de Ravero; lo que haces enciende y apaga capas, abre filtros y toca notas que encajan en su acorde.'));
      const enlaces = crearElemento('p', 'enlaces');
      const aTodos = crearElemento('a', '', '← Todos los juegos');
      aTodos.href = 'index.html';
      enlaces.append(aTodos);
      hoja.append(enlaces);

      panelDeAyuda.append(hoja);
      document.body.append(panelDeAyuda);
    }
    function refrescarAyuda() {
      if (!panelDeAyuda) return;
      panelDeAyuda.textoDeRitmo.textContent = `Retraso ahora: ${textoDeLatencia()}.`;
      panelDeAyuda.botonAutomatico.hidden = !RaveroAdaptativo.latenciaCalibrada || RaveroAdaptativo.latenciaCalibrada() === null;
      panelDeAyuda.casillaDeVibracion.checked = vibracionActiva();
    }
    function abrirAyuda() {
      if (!panelDeAyuda) construirAyuda();
      if (fase === 'jugando') pausar();
      refrescarAyuda();
      panelDeAyuda.hidden = false;
      soltarTeclas();
      panelDeAyuda.querySelector('.cerrar').focus();
    }
    function cerrarAyuda() {
      if (!panelDeAyuda) return;
      terminarCalibracion(false);
      panelDeAyuda.hidden = true;
    }
    partida.abrirAyuda = abrirAyuda;

    // CALIBRAR EL RITMO: dieciséis clics a 100 BPM en un contexto de audio propio (el del juego está
    // en pausa y no se toca), y el jugador toca con cada uno. El retraso es la mediana de lo que sus
    // toques llegan tarde contra el reloj del audio: salida + pantalla + mano, justo lo que el juego
    // tiene que descontar al juzgar. Los cuatro primeros no cuentan (se está cogiendo el pulso).
    const CLICS_DE_CALIBRACION = 16, SEGUNDOS_ENTRE_CLICS = 0.6, TOQUES_QUE_NO_CUENTAN = 4;
    function empezarCalibracion() {
      terminarCalibracion(false);
      let contexto;
      try { contexto = new (window.AudioContext || window.webkitAudioContext)(); } catch (_error) { return; }
      const primerClic = contexto.currentTime + 0.8;
      const clics = [];
      for (let indice = 0; indice < CLICS_DE_CALIBRACION; indice += 1) {
        const momento = primerClic + indice * SEGUNDOS_ENTRE_CLICS;
        const oscilador = contexto.createOscillator(), volumen = contexto.createGain();
        oscilador.frequency.value = indice % 4 === 0 ? 1500 : 1000;
        volumen.gain.setValueAtTime(0.0001, momento);
        volumen.gain.exponentialRampToValueAtTime(0.5, momento + 0.002);
        volumen.gain.exponentialRampToValueAtTime(0.0001, momento + 0.05);
        oscilador.connect(volumen).connect(contexto.destination);
        oscilador.start(momento); oscilador.stop(momento + 0.06);
        clics.push(momento);
      }
      calibracion = { contexto, clics, toques: [], fin: setTimeout(() => terminarCalibracion(true), (0.8 + CLICS_DE_CALIBRACION * SEGUNDOS_ENTRE_CLICS + 0.6) * 1000) };
      panelDeAyuda.zonaDeCalibracion.hidden = false;
      panelDeAyuda.botonDeToque.hidden = false;
      panelDeAyuda.estadoDeCalibracion.textContent = 'Escucha y toca con cada clic (o espacio). Sin mirar: con el oído.';
    }
    function apuntarToqueDeCalibracion() {
      if (!calibracion) return;
      const momento = calibracion.contexto.currentTime;
      // El clic al que responde: el último que ha sonado (con 100 ms de margen para los que se adelantan).
      const anteriores = calibracion.clics.filter((clic) => clic <= momento + 0.1);
      if (!anteriores.length) return;
      calibracion.toques.push({ clic: anteriores.length - 1, retraso: momento - anteriores[anteriores.length - 1] });
      panelDeAyuda.estadoDeCalibracion.textContent = `${calibracion.toques.length} toques…`;
    }
    function terminarCalibracion(conResultado) {
      if (!calibracion) return;
      const { contexto, toques, fin } = calibracion;
      calibracion = null;
      clearTimeout(fin);
      contexto.close().catch(() => {});
      if (!conResultado) { if (panelDeAyuda) panelDeAyuda.zonaDeCalibracion.hidden = true; return; }
      panelDeAyuda.botonDeToque.hidden = true;     // acabados los clics, queda solo el resultado
      // Un toque por clic (el primero), sin los del arranque ni los que se fueron más de medio clic.
      const porClic = new Map();
      for (const toque of toques) if (!porClic.has(toque.clic)) porClic.set(toque.clic, toque.retraso);
      const retrasos = [...porClic].filter(([clic, retraso]) => clic >= TOQUES_QUE_NO_CUENTAN && retraso > -0.1 && retraso < 0.5).map(([, retraso]) => retraso).sort((a, b) => a - b);
      const mediana = (lista) => lista[Math.floor(lista.length / 2)];
      if (retrasos.length < 6) {
        panelDeAyuda.estadoDeCalibracion.textContent = 'Pocos toques para medir. Prueba otra vez, tocando con cada clic hasta que acaben.';
        return;
      }
      const centro = mediana(retrasos);
      const dispersion = mediana(retrasos.map((retraso) => Math.abs(retraso - centro)).sort((a, b) => a - b));
      if (dispersion > 0.07) {
        panelDeAyuda.estadoDeCalibracion.textContent = `Los toques van muy irregulares (±${Math.round(dispersion * 1000)} ms): prueba otra vez, más tranquilo.`;
        return;
      }
      const milisegundos = Math.max(0, Math.min(450, centro * 1000));
      RaveroAdaptativo.fijarLatencia(milisegundos);
      panelDeAyuda.estadoDeCalibracion.textContent = `Hecho: ${Math.round(milisegundos)} ms (±${Math.round(dispersion * 1000)}). Los juegos lo descuentan al juzgar si vas a tiempo.`;
      refrescarAyuda();
    }
    function vibrarConElPulso(musica) {
      if (!vibracionActiva() || !musica || !musica.sonando) return;
      const { paso } = musica.tiempoEnBucle();
      if (paso === ultimoPasoDelBombo) return;
      ultimoPasoDelBombo = paso;
      if (!pasosDeBomboDe(musica).has(paso)) return;
      if (musica.nivelDeCapaAhora && musica.nivelDeCapaAhora('bateria') < NIVEL_DE_BATERIA_PARA_VIBRAR) return;
      if (performance.now() - ultimaVibracionDelJuegoMs < MS_DE_RESPETO_A_LAS_DEL_JUEGO) return;
      if (window.MovilRavero && window.MovilRavero.msDesdeLaUltimaVibracion && window.MovilRavero.msDesdeLaUltimaVibracion() < MS_DE_RESPETO_A_LAS_DEL_JUEGO) return;
      vibrarUnToque(MS_DEL_TOQUE_DE_BOMBO);
    }
    lienzo.insertAdjacentElement('afterend', barraDePartida);
    // Los botones táctiles son los del mundo que se juega: al cruzar un portal se cambian.
    let barraDeControles = null;
    function montarControles(controles) {
      if (barraDeControles) { barraDeControles.remove(); barraDeControles = null; }
      if (!controles || !controles.length) return;
      const barra = document.createElement('div');
      barra.className = 'controles-tactiles';
      for (const { texto, tecla } of controles) {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.textContent = texto;
        const enviar = (tipo) => dispatchEvent(new KeyboardEvent(tipo, { key: tecla }));
        boton.addEventListener('pointerdown', (evento) => { evento.preventDefault(); enviar('keydown'); });
        for (const suelta of ['pointerup', 'pointerleave', 'pointercancel']) boton.addEventListener(suelta, () => enviar('keyup'));
        barra.appendChild(boton);
      }
      lienzo.insertAdjacentElement('afterend', barra);
      barraDeControles = barra;
    }
    montarControles(juego.controles);

    function dibujarMarcador() {
      const alturaBarra = 34;
      pincel.fillStyle = 'rgba(10, 11, 16, 0.55)';
      pincel.fillRect(0, 0, ANCHO, alturaBarra);
      pincel.textBaseline = 'middle'; pincel.textAlign = 'left'; pincel.font = `600 ${Math.round(14 * Math.min(1.45, escalaDeTexto))}px system-ui`;
      pincel.fillStyle = color('--texto');
      const vueltas = niveles && niveles.vuelta ? ` ×${niveles.vuelta + 1}` : '';
      const quienJuega = window.JugadoresRavero && JugadoresRavero.activo();
      const cancion = niveles ? `${quienJuega ? `${quienJuega.emoji} ${quienJuega.nombre}  ` : ''}♪ ${niveles.indice + 1}/${niveles.niveles.length} ${niveles.nivel.nombre}${vueltas}` : '';
      const textoDelMarcador = `${cancion}   ${mundoActivo.marcador ? mundoActivo.marcador() : ''}`;
      pincel.fillText(textoDelMarcador, 12, alturaBarra / 2);
      anchoDelMarcador = pincel.measureText(textoDelMarcador).width;
      pincel.textAlign = 'right'; pincel.fillStyle = color('--tenue');
      pincel.fillText(`récord ${record}`, ANCHO - 12, alturaBarra / 2);
      if (grabacion) {
        const segundosGrabados = Math.floor(grabacion.segundos);
        const anchoDelRecord = pincel.measureText(`récord ${record}`).width;
        pincel.fillStyle = color('--fallo');
        pincel.fillText(`● ${Math.floor(segundosGrabados / 60)}:${String(segundosGrabados % 60).padStart(2, '0')}`, ANCHO - 12 - anchoDelRecord - 16, alturaBarra / 2);
      }
      // Progreso hacia la canción siguiente.
      const progreso = Math.max(0, Math.min(1, mundoActivo.progreso ? mundoActivo.progreso() : 0));
      pincel.fillStyle = 'rgba(255,255,255,0.08)'; pincel.fillRect(0, alturaBarra - 3, ANCHO, 3);
      pincel.fillStyle = color('--acento'); pincel.fillRect(0, alturaBarra - 3, ANCHO * progreso, 3);
      // Bajo la barra: qué falta para subir de canción y para el portal (cada juego lo dice con sus cuentas).
      const recuerdoVivo = avisoDelRecuerdo && performance.now() < avisoDelRecuerdo.hasta && fase === 'jugando';
      const objetivo = recuerdoVivo ? avisoDelRecuerdo.texto : mundoActivo.objetivo && fase === 'jugando' ? mundoActivo.objetivo() : '';
      if (objetivo) {
        pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
        pincel.font = `600 ${Math.round(12 * Math.min(1.45, escalaDeTexto))}px system-ui`;
        const anchoDelTexto = pincel.measureText(objetivo).width + 20;
        // Un poco más abajo que la fila donde el corredor, la sombra y el rompeladrillos escriben su modo y su prueba (y = 48).
        pincel.fillStyle = 'rgba(10, 11, 16, 0.5)'; pincel.fillRect(ANCHO / 2 - anchoDelTexto / 2, alturaBarra + 28, anchoDelTexto, 20);
        pincel.fillStyle = recuerdoVivo ? temaDeLaCancion().moneda : color('--tenue'); pincel.fillText(objetivo, ANCHO / 2, alturaBarra + 38, ANCHO - 40);
      }
    }

    // LAS PANTALLAS VIVAS (2026-10-22): al empezar, detrás del título late el escenario de la canción elegida
    // (a su tempo, con las estrellas que el jugador ya dejó en ese cielo). En pausa, el juego quieto, en penumbra.
    let escenarioDePantalla = null, generoDePantalla = null, faseVista = null, faseCambioMs = 0;
    function dibujarFondoDePantalla() {
      const nivel = niveles ? (fase === 'inicio' ? niveles.niveles[eleccion.mostrada] : niveles.nivel) : null;
      if (fase === 'inicio' && nivel && window.EscenariosRavero) {
        if (generoDePantalla !== nivel.genero || !escenarioDePantalla) { escenarioDePantalla = EscenariosRavero.crear({ genero: nivel.genero, semilla: 'pantalla', ancho: ANCHO, alto: ALTO, horizonte: ALTO - 30, velocidad: 30 }); generoDePantalla = nivel.genero; }
        const segundos = performance.now() / 1000, pulso = ((segundos * (nivel.tempo || 120)) / 60) % 1;
        const latidoDePantalla = movimientoReducido ? 0 : Math.pow(1 - pulso, 3) * 0.7;
        escenarioDePantalla.dibujar(pincel, segundos, { latido: latidoDePantalla, bombo: latidoDePantalla, intensidad: 0.55 });
        pincel.fillStyle = 'rgba(8, 9, 13, 0.55)';
      } else pincel.fillStyle = fase === 'pausa' ? 'rgba(8, 9, 13, 0.72)' : 'rgba(8, 9, 13, 0.8)';
      pincel.fillRect(0, 0, ANCHO, ALTO);
    }
    function dibujarPantalla(titulo, parrafos, invitacion, barra, reservaAbajo = 0) {
      dibujarFondoDePantalla();
      pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
      const cuerpo = Math.round(15 * escalaDeTexto), interlinea = Math.round(cuerpo * 1.45);
      pincel.font = `${cuerpo}px system-ui`;
      const lineas = parrafos.flatMap((parrafo) => partirEnLineas(pincel, parrafo, ANCHO - 70));
      const altoDelTitulo = Math.round(30 * Math.min(1.5, escalaDeTexto));
      const altoTotal = altoDelTitulo + 18 + lineas.length * interlinea + (invitacion || barra !== undefined ? interlinea + 16 : 0);
      let y = Math.max(40 + altoDelTitulo / 2, (ALTO - reservaAbajo) / 2 - altoTotal / 2 + altoDelTitulo / 2);
      // El título entra con rebote y luego flota al pulso, con contorno para leerse sobre el escenario.
      const llevaMs = performance.now() - faseCambioMs;
      const rebote = movimientoReducido ? 1 : llevaMs < 260 ? 0.6 + 0.4 * (1 + 2.2 * Math.pow(llevaMs / 260 - 1, 3) + 2.2 * Math.pow(llevaMs / 260 - 1, 2)) : 1 + 0.015 * Math.sin(performance.now() / 420);
      pincel.save(); pincel.translate(ANCHO / 2, y); pincel.scale(rebote, rebote);
      pincel.font = `800 ${altoDelTitulo}px system-ui`; pincel.lineJoin = 'round'; pincel.lineWidth = 6; pincel.strokeStyle = 'rgba(8, 9, 13, 0.8)';
      pincel.strokeText(titulo, 0, 0, ANCHO - 40);
      pincel.fillStyle = color('--texto'); pincel.fillText(titulo, 0, 0, ANCHO - 40);
      pincel.restore();
      y += altoDelTitulo / 2 + 18 + interlinea / 2;
      pincel.font = `${cuerpo}px system-ui`; pincel.fillStyle = color('--tenue');
      for (const linea of lineas) { pincel.fillText(linea, ANCHO / 2, y, ANCHO - 40); y += interlinea; }
      y += 16;
      if (barra !== undefined) {
        const anchoDeBarra = Math.min(360, ANCHO - 120);
        pincel.fillStyle = 'rgba(255,255,255,0.12)'; pincel.fillRect(ANCHO / 2 - anchoDeBarra / 2, y - 4, anchoDeBarra, 8);
        pincel.fillStyle = color('--acento'); pincel.fillRect(ANCHO / 2 - anchoDeBarra / 2, y - 4, anchoDeBarra * Math.max(0.04, barra), 8);
      } else if (invitacion) {
        const pulso = 0.6 + 0.4 * Math.sin(performance.now() / 260);
        pincel.globalAlpha = pulso; pincel.fillStyle = color('--acento'); pincel.font = `600 ${Math.round(16 * escalaDeTexto)}px system-ui`;
        pincel.fillText(invitacion, ANCHO / 2, y, ANCHO - 40);
        pincel.globalAlpha = 1;
      }
    }

    function lineasDelResumen() {
      const lineas = [];
      if (resumen) {
        const segundos = Math.floor((relojDeJuegoMs - resumen.desdeMs) / 1000);
        const partes = [`${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')} jugando`];
        const distintas = new Set(resumen.canciones).size;
        partes.push(`${distintas} ${distintas === 1 ? 'canción' : 'canciones'}`);
        if (resumen.subidas || resumen.bajadas) partes.push(`▲${resumen.subidas} ▼${resumen.bajadas}`);
        if (resumen.marcasBatidas) partes.push(`${resumen.marcasBatidas} ${resumen.marcasBatidas === 1 ? 'marca batida' : 'marcas batidas'}`);
        lineas.push(partes.join('  ·  '));
        if (resumen.canciones.length > 1) {
          const recorrido = resumen.canciones.slice(-6).join(' → ');
          lineas.push(resumen.canciones.length > 6 ? `… → ${recorrido}` : recorrido);
        }
        const propias = mundoActivo.resumen ? mundoActivo.resumen(partida) : null;
        if (propias) lineas.push(propias);
        const mapa = mapaDelAnillo();
        if (mapa) lineas.push(mapa);
        // Los logros de la partida: portales cruzados, solos tocados, vueltas al anillo.
        const logros = [];
        if (anillo.portales) logros.push(`${anillo.portales} ${anillo.portales === 1 ? 'portal' : 'portales'}`);
        if (anillo.solos) logros.push(`${anillo.solos} ${anillo.solos === 1 ? 'solo de batería' : 'solos de batería'}`);
        if (anillo.vueltas) logros.push(`${anillo.vueltas} ${anillo.vueltas === 1 ? 'vuelta al viaje' : 'vueltas al viaje'}`);
        if (logros.length) lineas.push(`🏅 ${logros.join('  ·  ')}`);
      }
      if (grabacion) lineas.push(`⏺ Grabando (${Math.floor(grabacion.segundos / 60)}:${String(Math.floor(grabacion.segundos) % 60).padStart(2, '0')}): toca ⏺ para guardarla.`);
      lineas.push('La música espera: al volver, sigue a tiempo.');
      return lineas;
    }

    // ── los efectos compartidos ──
    function dibujarOndas(ahoraMs) {
      for (let indice = ondas.length - 1; indice >= 0; indice -= 1) {
        // (ahoraMs es el del fotograma y puede ir por detrás de performance.now(): el avance se acota, o el radio sale negativo)
        const onda = ondas[indice], avance = Math.max(0, (ahoraMs - onda.desde) / onda.duracion);
        if (avance >= 1) { ondas.splice(indice, 1); continue; }
        const suave = 1 - Math.pow(1 - avance, 3);
        pincel.globalAlpha = (1 - avance) * 0.8; pincel.strokeStyle = onda.tono; pincel.lineWidth = 6 * (1 - avance) + 1.5;
        pincel.beginPath(); pincel.arc(onda.x, onda.y, 6 + onda.radio * suave, 0, Math.PI * 2); pincel.stroke();
      }
      pincel.globalAlpha = 1;
    }
    function dibujarDestello(ahoraMs) {
      if (!destello) return;
      const restante = destello.hasta - ahoraMs;
      if (restante <= 0) { destello = null; return; }
      pincel.globalAlpha = 0.45 * destello.fuerza * Math.pow(Math.min(1, restante / destello.duracion), 1.5);
      pincel.fillStyle = destello.tono; pincel.fillRect(0, 0, ANCHO, ALTO);
      pincel.globalAlpha = 1;
    }
    // LA VIÑETA: los bordes se cierran en calma y se abren en combate. Tres degradados, en caché.
    function dibujarVineta(musica) {
      const estado = musica && musica.estadoActual;
      const objetivo = fase !== 'jugando' ? 0.3 : estado === 'combate' ? 0.12 : estado === 'tension' ? 0.24 : 0.4;
      vinetaActual += (objetivo - vinetaActual) * 0.04;
      const paso = Math.round(vinetaActual * 20) / 20;
      if (paso <= 0) return;
      if (!vinetas[paso]) {
        const degradado = pincel.createRadialGradient(ANCHO / 2, ALTO / 2, Math.min(ANCHO, ALTO) * 0.35, ANCHO / 2, ALTO / 2, Math.max(ANCHO, ALTO) * 0.72);
        degradado.addColorStop(0, 'rgba(5, 6, 10, 0)'); degradado.addColorStop(1, `rgba(5, 6, 10, ${paso})`);
        vinetas[paso] = degradado;
      }
      pincel.fillStyle = vinetas[paso]; pincel.fillRect(0, 0, ANCHO, ALTO);
    }
    // LA TRANSICIÓN: la pantalla anterior, guardada, se va (barrido de lado o túnel que se acerca).
    function dibujarTransicion(ahoraMs) {
      if (!transicion) return;
      const avance = Math.max(0, (ahoraMs - transicion.desde) / transicion.duracion);
      if (avance >= 1) { transicion = null; return; }
      const suave = 1 - Math.pow(1 - avance, 3);
      pincel.save();
      if (transicion.tipo === 'tunel') {
        const escala = 1 + 0.7 * suave;
        pincel.globalAlpha = 1 - suave;
        pincel.translate(ANCHO / 2, ALTO / 2); pincel.scale(escala, escala); pincel.translate(-ANCHO / 2, -ALTO / 2);
        pincel.drawImage(lienzoAnterior, 0, 0);
      } else {
        pincel.globalAlpha = 1 - Math.pow(avance, 2);
        pincel.drawImage(lienzoAnterior, -transicion.direccion * ANCHO * suave, 0);
      }
      pincel.restore();
      pincel.globalAlpha = 1;
    }
    // LA RACHA DE LA VOZ: un sello bajo el marcador que da un salto cada vez que crece.
    function dibujarRacha(ahoraMs) {
      const racha = partida.voz ? partida.voz.racha : 0;
      if (racha !== rachaVista) { if (racha > rachaVista) rachaCambioMs = ahoraMs; rachaVista = racha; }
      if (fase !== 'jugando' || racha < 3) return;
      const llevaMs = ahoraMs - rachaCambioMs, salto = movimientoReducido ? 1 : 1 + 0.35 * Math.max(0, 1 - llevaMs / 180);
      const texto = `racha ${racha}`;
      // Dentro de la barra de arriba, a la derecha del marcador: ahí ningún juego pinta.
      pincel.font = '800 12px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
      const ancho = pincel.measureText(texto).width + 16;
      if (12 + anchoDelMarcador + 20 + ancho > ANCHO - 140) return;   // si el marcador es largo, no hay sitio: se calla
      pincel.save(); pincel.translate(12 + anchoDelMarcador + 20 + ancho / 2, 34 / 2 - 1); pincel.scale(salto, salto);
      pincel.fillStyle = racha >= 12 ? temaDeLaCancion().moneda : 'rgba(10, 11, 16, 0.55)';
      pincel.beginPath(); pincel.roundRect(-ancho / 2, -9, ancho, 18, 9); pincel.fill();
      pincel.fillStyle = racha >= 12 ? '#0f1016' : color('--a-tiempo'); pincel.fillText(texto, 0, 0);
      pincel.restore();
    }

    function fotograma(ahoraMs) {
      requestAnimationFrame(fotograma);   // lo primero: si un fotograma falla, el siguiente sigue
      const dtReal = Math.min(0.1, Math.max(0, (ahoraMs - ultimoMs) / 1000));
      ultimoMs = ahoraMs;
      const musica = niveles && niveles.musica;

      // El móvil puede suspender el audio por su cuenta (llamada, bloqueo, otra app). Serpiente y
      // corredor se mueven con ese reloj: mejor una pausa que lo dice que un juego clavado.
      if (fase === 'jugando' && contextoDeAudio.state !== 'running') {
        audioParadoDesdeMs = audioParadoDesdeMs || ahoraMs;
        if (ahoraMs - audioParadoDesdeMs > SEGUNDOS_DE_AUDIO_PARADO_ANTES_DE_PAUSAR * 1000) { pausar(); audioParadoDesdeMs = 0; }   // la pausa entera: si el sistema devuelve el audio solo (iPhone tras una llamada), la música no suena detrás de la pantalla de pausa
      } else audioParadoDesdeMs = 0;

      if (fase === 'jugando') {
        vibrarConElPulso(musica);
        const cambio = niveles.alDia();
        if (cambio) {
          apuntarEstancia(true);                 // la canción que se va
          if (resumen) {
            if (cambio.direccion > 0) resumen.subidas += 1; else if (cambio.direccion < 0) resumen.bajadas += 1;
            resumen.canciones.push(niveles.nivel.nombre);
            resumen.masAlta = Math.max(resumen.masAlta, niveles.indice + niveles.vuelta * niveles.niveles.length);
          }
          const flecha = cambio.direccion > 0 ? '▲ ' : cambio.direccion < 0 ? '▼ ' : '';
          efectos.transicion('barrido', cambio.direccion || 1, 650);   // (antes de que el mundo pinte la canción nueva: se guarda la vieja)
          if (mundoActivo.alCambiarDeCancion) mundoActivo.alCambiarDeCancion(partida, cambio.direccion);
          efectos.destello(null, 0.6, 500);
          programarElTema(2);
          abrirEstancia();                       // (tras alCambiarDeCancion: un juego que reinicia puntos ya lo ha hecho)
          partida.rotulo(`${flecha}${niveles.nivel.nombre}`, `${niveles.nivel.tempo} BPM${niveles.vuelta ? ` · vuelta ${niveles.vuelta + 1}` : ''}${estancia && estancia.mejor ? ` · tu mejor aquí: ${estancia.mejor}` : ''}`);
        }
        // Paso fijo: a 60 Hz es un paso por fotograma; a 120 Hz, uno de cada dos; si va lento, varios.
        // (El ajuste a un paso exacto es solo para el temblor de una pantalla de 60 Hz: con más
        // tolerancia, una de 75 Hz contaba como 60 y el juego iba un 25 % más rápido.)
        tiempoAcumulado = Math.abs(dtReal - PASO_FIJO) < 0.0012 ? tiempoAcumulado + PASO_FIJO : tiempoAcumulado + dtReal;
        let pasosDados = 0;
        while (tiempoAcumulado >= PASO_FIJO - 1e-6 && pasosDados < 5 && fase === 'jugando') {
          relojDeJuegoMs += PASO_FIJO * 1000;
          mundoActivo.actualizar(PASO_FIJO, partida);
          atenderRemate();
          atenderLaVoz(ahoraMs);
          atenderLosGolpes();
          if (crucePendiente) hacerElCruce();
          particulas.actualizar(PASO_FIJO);
          tiempoAcumulado -= PASO_FIJO; pasosDados += 1;
        }
        if (pasosDados === 5) tiempoAcumulado = 0;
        if (mundoActivo.puntos) {
          const puntos = mundoActivo.puntos();
          if (estancia && puntos - estancia.desde > estancia.mejor && !estancia.superada && estancia.mejor > 0) apuntarEstancia(false);
          if (puntos > record) {
            record = puntos;
            if (ahoraMs - recordGuardadoMs > 3000) { guardarRecord(presentacion.clave, record); recordGuardadoMs = ahoraMs; }
          }
        }
      }

      sincronizarGrabacion(ahoraMs);
      if (fase !== faseVista) { faseVista = fase; faseCambioMs = ahoraMs; }
      const latido = musica && musica.sonando && fase === 'jugando' ? Math.pow(1 - musica.pulso().fase, 3) * (movimientoReducido ? 0.3 : 1) : 0;
      pincel.save();
      if (sacudida > 0.2) pincel.translate((Math.random() - 0.5) * sacudida, (Math.random() - 0.5) * sacudida);
      sacudida *= 0.88;
      mundoActivo.dibujar(pincel, latido, partida);
      particulas.dibujar(pincel);
      dibujarOndas(ahoraMs);
      pincel.restore();
      dibujarTransicion(ahoraMs);
      dibujarVineta(musica);
      dibujarDestello(ahoraMs);
      dibujarMarcador();
      dibujarRacha(ahoraMs);
      if (fase === 'jugando') dibujarRemate();
      if (rotuloActual && performance.now() < rotuloActual.hasta && fase === 'jugando') {
        // RÓTULO VIVO: entra con un rebote de escala (160 ms), lleva contorno oscuro para leerse sobre
        // cualquier fondo, y se apaga en el último medio segundo.
        const restante = rotuloActual.hasta - performance.now(), llevaMs = performance.now() - (rotuloActual.desde || 0);
        const rebote = movimientoReducido ? 1 : llevaMs < 160 ? 0.7 + 0.3 * (1 + 1.7 * Math.pow(llevaMs / 160 - 1, 3) + 1.7 * Math.pow(llevaMs / 160 - 1, 2)) : 1;
        pincel.globalAlpha = Math.min(1, restante / 500, llevaMs / 60);
        pincel.save(); pincel.translate(ANCHO / 2, ALTO / 2); pincel.scale(rebote, rebote);
        pincel.textAlign = 'center'; pincel.textBaseline = 'middle'; pincel.lineJoin = 'round';
        pincel.font = `700 ${Math.round(28 * Math.min(1.5, escalaDeTexto))}px system-ui`;
        pincel.lineWidth = 5; pincel.strokeStyle = 'rgba(10, 11, 16, 0.75)'; pincel.strokeText(rotuloActual.texto, 0, -14, ANCHO - 40);
        pincel.fillStyle = color('--texto'); pincel.fillText(rotuloActual.texto, 0, -14, ANCHO - 40);
        if (rotuloActual.sub) {
          pincel.font = `${Math.round(15 * escalaDeTexto)}px system-ui`;
          pincel.lineWidth = 4; pincel.strokeText(rotuloActual.sub, 0, 14 + 8 * escalaDeTexto, ANCHO - 40);
          pincel.fillStyle = color('--tenue'); pincel.fillText(rotuloActual.sub, 0, 14 + 8 * escalaDeTexto, ANCHO - 40);
        }
        pincel.restore();
        pincel.globalAlpha = 1;
      }
      const tactil = esTactil();
      if (fase === 'cargando') dibujarPantalla(presentacion.titulo, ['Cargando la música…'], '', progresoDeCarga);
      else if (fase === 'error') dibujarPantalla('No se pudo cargar la música', [mensajeDeError], tactil ? 'Toca para reintentar' : 'Espacio o clic para reintentar');
      else if (fase === 'inicio') {
        const conSelector = haySelector();
        // Con el dedo el lienzo se ve pequeño y los textos crecen: todas las instrucciones no caben con el
        // selector debajo. Va la primera; el resto está en la ayuda.
        const todas = (typeof presentacion.instrucciones === 'function' ? presentacion.instrucciones(partida) : presentacion.instrucciones) || [];
        const instrucciones = tactil && todas.length > 1 ? [todas[0], 'El resto, en ? (la ayuda).'] : todas;
        const conPerfiles = Boolean(window.JugadoresRavero);
        dibujarPantalla(presentacion.titulo, instrucciones, eleccion.empezarAlCargar ? 'Cargando la canción…' : tactil ? 'Toca para empezar  ·  ? ayuda' : `Espacio, Intro o clic para empezar  ·  ${conSelector ? '← → canción  ·  D dificultad  ·  ' : ''}${conPerfiles ? 'J jugador  ·  ' : ''}H ayuda`, undefined, (conSelector ? ALTO_DEL_SELECTOR + ALTO_DE_LA_DIFICULTAD + 12 : 0) + (conPerfiles ? ALTO_DE_PERFILES : 0));
        if (conSelector) dibujarSelector();
        dibujarPerfiles();
      } else if (fase === 'pausa' && version) dibujarVersion();
      else if (fase === 'pausa') dibujarPantalla('Pausa', lineasDelResumen(), tactil ? 'Toca para seguir' : 'P, Esc o espacio para seguir');
    }
    requestAnimationFrame(fotograma);

    function cargarMusica() {
      fase = 'cargando'; progresoDeCarga = 0;
      const credito = document.getElementById('credito');
      try {
        // Un solo contexto para toda la sesión, también si hay que reintentar (los navegadores dan pocos).
        contextoDeAudio = contextoDeAudio || new (window.AudioContext || window.webkitAudioContext)();
      } catch (error) {
        fase = 'error'; mensajeDeError = 'Este navegador no tiene audio web.';
        return;
      }
      prepararNiveles((hechas, total) => { progresoDeCarga = total ? hechas / total : 0; }, contextoDeAudio, eleccion.mostrada, presentacion.clave).then((gestor) => {
        niveles = gestor;
        eleccion.mostrada = gestor.indice;
        if (juego.alCargar) juego.alCargar(partida);
        fase = 'inicio';
        if (credito) credito.textContent = `Música: Ravero, el motor libre (${gestor.niveles.map((nivel) => nivel.nombre).join(' → ')}).`;
      }).catch((error) => {
        fase = 'error';
        mensajeDeError = navigator.onLine === false ? 'No hay conexión.' : String((error && error.message) || error);
        if (credito) credito.textContent = `No se pudo cargar la música: ${mensajeDeError}`;
      });
    }
    cargarMusica();
    return vistaPara(juego);
  }

  // La partida montada en un lienzo (para las pruebas y para quien quiera mandar desde fuera: cruzarA, pedirSolo).
  const partidaDe = (lienzo) => partidaDeCadaLienzo.get(lienzo) || null;
  window.JuegosRavero = Object.freeze({ partidaDe, vibrar, vibracionActiva, prepararNiveles, melodiaDe, notaDeMelodia, bajoQueSuena, golpesDe, composicionDe, dentroDeCompases, dibujarPlazos, color, esTactil, crearPartida, crearParticulas });
})();
