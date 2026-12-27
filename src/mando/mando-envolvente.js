/**
 * SONIDO ENVOLVENTE con varios ordenadores (2026-10-06)
 * =====================================================
 * Cada ordenador de más es un ALTAVOZ en un sitio de la sala. Se abre con el enlace «🔈 Altavoz
 * envolvente» del panel del mando (…?seguir=…#t=<anfitrión>&m=envolvente) y en su panel se elige
 * dónde está: detrás a la izquierda, a la derecha… El máster es el de delante.
 *
 * Lo que se mueve (lo demás —batería, bajo, la melodía en seco— sigue en el máster, que manda):
 *   · ARMONÍA QUE GIRA: los pads, acordes y arpegios dan la vuelta a la sala cada VUELTA_COMPASES.
 *     Cada nota sale por los altavoces cercanos a su ángulo, con reparto de potencia constante (la
 *     suma de cuadrados es 1: el volumen total no cambia, solo de dónde viene). El ángulo sale del
 *     COMPÁS de la nota, no de la hora: todos los altavoces lo calculan igual.
 *   · ECO QUE REBOTA: cada nota de la melodía suena en el máster y su eco salta a otro altavoz una
 *     corchea con puntillo después, y otra vez al siguiente. Con la sala alrededor, el eco recorre la sala.
 *
 * Viaja como el reparto (mando-reparto.js): notas con su HORA DE SALIDA por el reloj común, y cada
 * altavoz las toca a esa hora. Con un altavoz que no ha medido el reloj, no se le manda nada.
 * La parte del máster de una nota que gira se toca aquí mismo, más baja, con sus opciones enteras.
 *
 * Sin altavoces, el oyente devuelve false en la primera línea: Ravero suena igual.
 * Interruptor: NotasCompartidas.envolvente.encender(false) lo apaga aunque haya altavoces (se quedan callados).
 */
(function () {
  'use strict';

  /** Dónde puede estar un altavoz, en grados (0 = delante, positivo = a la derecha). */
  const POSICIONES = [
    { clave: 'izquierda', nombre: '⬅ A la izquierda', angulo: -90 },
    { clave: 'derecha', nombre: '➡ A la derecha', angulo: 90 },
    { clave: 'tras-izquierda', nombre: '↙ Detrás, a la izquierda', angulo: -135 },
    { clave: 'tras-derecha', nombre: '↘ Detrás, a la derecha', angulo: 135 },
    { clave: 'detras', nombre: '⬇ Detrás', angulo: 180 },
    { clave: 'delante-izquierda', nombre: '↖ Delante, a la izquierda', angulo: -45 },
    { clave: 'delante-derecha', nombre: '↗ Delante, a la derecha', angulo: 45 },
  ];
  const ANGULO_DEL_MASTER = 0;

  const VUELTA_COMPASES = 8; // una vuelta por frase: se nota que gira sin marear
  const DIRECCIONALIDAD = 2; // cuánto se concentra la nota en los altavoces cercanos a su ángulo
  const SUELO = 0.12; // nadie se queda del todo sin armonía: si un altavoz cae, no hay agujero
  const ECO_PASOS = 3; // corchea con puntillo
  const ECOS = [0.45, 0.25]; // fuerza de cada rebote
  const FUERZA_MINIMA = 0.03;

  const cuentas = { giradas: 0, ecos: 0, enviadas: 0 };
  let encendido = true;

  function anguloDe(clave) {
    const posicion = POSICIONES.find((una) => una.clave === clave);
    return posicion ? posicion.angulo : null;
  }

  /** A qué capa pertenece una nota: lo que gira (armonía), lo que rebota (melodía) o lo que se queda. */
  function capaDe(opciones) {
    const nombre = String(opciones.trackId || opciones.track || '').toLowerCase();
    if (/kick|snare|hihat|hat|clap|perc|drum|tom|ride|crash|cymbal|bass|sub\b|^sub|808/.test(nombre)) return null;
    if (/chord|pad|texture|cama|arp|keys|piano|organ|string|comp|rhythm|ritm/.test(nombre)) return 'gira';
    return 'rebota';
  }

  /**
   * Cuánto suena una fuente en cada altavoz. Peso (1 + cos Δ)/2 elevado a DIRECCIONALIDAD, con suelo,
   * y normalizado a potencia constante.
   */
  function reparto(anguloFuente, altavoces) {
    const pesos = altavoces.map(({ angulo }) => {
      const diferencia = ((anguloFuente - angulo) * Math.PI) / 180;
      return Math.max(SUELO, Math.pow((1 + Math.cos(diferencia)) / 2, DIRECCIONALIDAD));
    });
    const potencia = Math.sqrt(pesos.reduce((suma, peso) => suma + peso * peso, 0)) || 1;
    return pesos.map((peso) => peso / potencia);
  }

  /** Los altavoces de la sala, el máster el primero; ordenados por ángulo para que el eco dé la vuelta. */
  function sala() {
    const puente = window.MandoMovil;
    const lejanos = puente && puente.reparto && typeof puente.reparto.altavoces === 'function' ? puente.reparto.altavoces() : [];
    const conAngulo = lejanos
      .map(({ id, posicion, suma }) => ({ id, angulo: anguloDe(posicion), suma: suma === true }))
      .filter(({ angulo }) => angulo !== null);
    if (conAngulo.length === 0) return null;
    const todos = [{ id: null, angulo: ANGULO_DEL_MASTER }].concat(conAngulo);
    return todos.sort((uno, otro) => ((uno.angulo + 360) % 360) - ((otro.angulo + 360) % 360));
  }

  function horaDe(tiempoAudio) {
    const reloj = window.MandoMovil && window.MandoMovil.reloj;
    const hora = reloj ? reloj.horaDeSalida(Number(tiempoAudio)) : null;
    return Number.isFinite(hora) ? Math.round(hora * 10) / 10 : null;
  }

  function mandar(id, midi, tiempoAudio, duracion, fuerza, opciones) {
    const hora = horaDe(tiempoAudio);
    if (hora === null) return;
    window.MandoMovil.reparto.mandar(id, { k: 'n', h: hora, m: midi, d: duracion, v: Math.round(fuerza * 1000) / 1000, o: window.NotasCompartidas.opcionesQueViajan(opciones) });
    cuentas.enviadas += 1;
  }

  /** La parte del máster, aquí mismo y con las opciones enteras (sin volver a pasar por los oyentes). */
  function tocarAqui(midi, tiempoAudio, duracion, fuerza, opciones) {
    window.NotasCompartidas.tocarDeFuera(() => window.triggerInstrumentOneShotAt(midi, tiempoAudio, duracion, fuerza, opciones));
  }

  function alNota(midi, time, duration, velocity, opciones) {
    if (!encendido || opciones._capaApilada) return false;
    const puente = window.MandoMovil;
    if (!puente || !puente.reparto || typeof puente.reparto.mandar !== 'function') return false;
    if (typeof puente.conectado === 'function' && !puente.conectado()) return false; // un bache: todo aquí
    const altavoces = sala();
    if (!altavoces) return false;
    const capa = capaDe(opciones);
    if (!capa) return false;
    // Si un seguidor se ha quedado ese grupo (reparto de pistas), es suyo: no se mueve dos veces.
    const quien = typeof puente.reparto.reparto === 'function' ? puente.reparto.reparto() : {};
    if (quien[capa === 'gira' ? 'armonia' : 'melodia']) return false;
    const fuerza = Number(velocity) || 0.8;

    if (capa === 'rebota') {
      // La nota en seco suena aquí como siempre; sus ecos saltan por la sala.
      const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0;
      if (!(duracionPaso > 0)) return false;
      const yo = altavoces.findIndex((uno) => uno.id === null);
      ECOS.forEach((cuanto, indice) => {
        const destino = altavoces[(yo + indice + 1) % altavoces.length];
        const retraso = ECO_PASOS * (indice + 1) * duracionPaso;
        if (destino.id === null) tocarAqui(midi, time + retraso, duration, fuerza * cuanto, opciones);
        else mandar(destino.id, midi, time + retraso, duration, fuerza * cuanto, opciones);
        cuentas.ecos += 1;
      });
      return false;
    }

    // Gira: cada altavoz su parte, según el ángulo que toca en el compás de la nota.
    const compas = window.NotasCompartidas.compasDeTiempo(time);
    if (compas === null) return false;
    const angulo = ((compas % VUELTA_COMPASES) / VUELTA_COMPASES) * 360;
    // LOS MÓVILES SUMAN (06-10): el reparto de potencia constante se hace entre el máster y los ORDENADORES,
    // como antes; un móvil no entra en ese reparto (no le quita nada a nadie) y añade encima su parte, la
    // que le tocaría si la sala fuera de todos. Con solo móviles, el máster suena entero y la armonía,
    // además, gira por los teléfonos.
    const fijos = altavoces.filter((altavoz) => !altavoz.suma);
    const gananciasFijas = reparto(angulo, fijos);
    const gananciasDeTodos = reparto(angulo, altavoces);
    altavoces.forEach((altavoz, indice) => {
      const suya = fuerza * (altavoz.suma ? gananciasDeTodos[indice] : gananciasFijas[fijos.indexOf(altavoz)]);
      if (suya < FUERZA_MINIMA) return;
      if (altavoz.id === null) tocarAqui(midi, time, duration, suya, opciones);
      else mandar(altavoz.id, midi, time, duration, suya, opciones);
    });
    cuentas.giradas += 1;
    return true; // la parte de aquí ya se ha tocado arriba
  }

  // La tabla de posiciones la usa también el panel del altavoz (mando-seguidor.js): un único sitio.
  if (window.NotasCompartidas) {
    window.NotasCompartidas.envolvente = {
      POSICIONES: POSICIONES,
      anguloDe: anguloDe,
      reparto: reparto,
      cuentas: () => Object.assign({}, cuentas),
      encender: (valor) => {
        encendido = valor !== false;
      },
      encendido: () => encendido,
    };
  }

  function iniciar() {
    if (window.NotasCompartidas) window.NotasCompartidas.escuchar({ nota: alNota });
  }

  // Como el reparto: con ?mando= al cargar; si no, cuando se enciende el mando.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
