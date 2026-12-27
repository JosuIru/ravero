/**
 * MANDO MÓVIL — EL PROCESADOR DEL PLATO (separado de mando-plato.js el 01-10-2026)
 * ================================================================================
 * El AudioWorklet que hace sonar el disco del plato, como TEXTO: mando-plato.js lo carga con
 * addModule por contexto (Blob), el mismo patrón que cuerda-fisica.js. Se separó al darle a cada
 * móvil su propio plato, porque mando-plato.js no cabía en su tope de tamaño. Cómo funciona por
 * dentro (lee por posición, toques y sueltas como eventos con hora, el bucle a tempo…): la
 * cabecera de mando-plato.js.
 *
 * `procesadorDelPlato(medidas)` devuelve el texto con las medidas que le pase el plato (las
 * vueltas por segundo, cuánto se graba…), para que vivan en un solo sitio.
 * Puntos: [tiempoDeAudio, vueltas]. Fader: [tiempoDeAudio, 0..1].
 *
 * Condición que manda (§0 del plan): hasta que el mando se enciende este archivo no hace NADA.
 */
(function () {
  'use strict';

  function procesadorDelPlato(medidas) {
    return `
    const SEGUNDOS_POR_VUELTA = ${medidas.SEGUNDOS_POR_VUELTA};
    const VUELTAS_POR_SEGUNDO = 1 / SEGUNDOS_POR_VUELTA;
    const ARRANQUE_DEL_MOTOR_S = ${medidas.ARRANQUE_DEL_MOTOR_S};
    const SEGUNDOS_GRABADOS = ${medidas.SEGUNDOS_GRABADOS};
    const RELEASE_MAXIMO_S = ${medidas.RELEASE_MAXIMO_S};
    const OLVIDO_S = 0.5;              // puntos más viejos que esto ya no sirven
    const CORTE_DE_CONTINUA_HZ = 20;   // por debajo, el disco casi parado: no suena
    // La mano no va a tramos rectos (29-09, «mejorar el efecto al ir adelante y atrás»): la
    // posición pasa por dos polos a SUAVIZADO_DE_LA_MANO_HZ y el tono gira en curva, sin los
    // escalones de cada punto que llegaba del móvil.
    const SUAVIZADO_DE_LA_MANO_HZ = 45;
    // El brillo sigue a la velocidad: despacio, apagado (y sin el zumbido de leer entre muestras);
    // a 33⅓, abierto. Como se oye un scratch de verdad.
    const BRILLO_PARADO_HZ = 900;
    const BRILLO_POR_VELOCIDAD_HZ = 15000;
    const NIVEL_DEL_ROCE = ${medidas.NIVEL_DEL_ROCE};

    /** Vueltas que recorre el motor en \`segundos\` si arranca a \`velocidadInicial\` (vueltas/s). */
    function recorridoDelMotor(segundos, velocidadInicial) {
      if (segundos <= 0) return 0;
      const aceleracion = VUELTAS_POR_SEGUNDO / ARRANQUE_DEL_MOTOR_S;
      const hastaLaVelocidad = Math.abs(VUELTAS_POR_SEGUNDO - velocidadInicial) / aceleracion;
      const sentido = velocidadInicial <= VUELTAS_POR_SEGUNDO ? 1 : -1;
      const tramo = Math.min(segundos, hastaLaVelocidad);
      return velocidadInicial * tramo + sentido * aceleracion * tramo * tramo / 2
        + VUELTAS_POR_SEGUNDO * Math.max(0, segundos - hastaLaVelocidad);
    }

    class NgPlato extends AudioWorkletProcessor {
      constructor() {
        super();
        this.fuente = 'musica';
        this.disco = null;       // vinilo o voz: un disco de vueltasDelDisco vueltas
        this.vueltasDelDisco = 1; // el «aaah» cabe en una; una voz larga ocupa varias
        this.finDelSonido = 0;   // fracción del DISCO donde acaba el sonido
        this.enBucle = false;    // suelto, el disco no se calla al acabar el sonido: da vueltas y lo repite
        this.periodoDelBucle = 0; // a tempo: cada cuántos segundos vuelve el sonido (0 = en cada pasada del disco)
        this.unoDelBucle = 0;     // la hora de audio de un 1 del compás: de ahí se cuentan los periodos
        this.pasadaDelBucle = null;
        this.inicioDelSonido = 0; // fracción del DISCO donde empieza el sonido
        this.anillo = [new Float32Array(Math.round(SEGUNDOS_GRABADOS * sampleRate)), new Float32Array(Math.round(SEGUNDOS_GRABADOS * sampleRate))];
        this.escritas = 0;       // muestras grabadas desde que se abrió (cuenta absoluta)
        this.ancla = null;       // música: { vueltas, indice } — qué muestra estaba bajo la aguja al tocar
        this.puntos = [];
        this.eventos = [];       // { tipo: 'toque' | 'suelta', t, vueltas }, por orden de t
        this.suelta = null;      // la suelta en curso: el motor lleva el disco
        this.fader = [];
        this.faderActual = 1;
        this.nivel = 0;
        this.entradaPrevia = [0, 0];
        this.salidaPrevia = [0, 0];
        // Lo leído bajo la aguja, [izquierda, derecha]. Se reescribe en cada muestra: un array
        // nuevo por muestra (48 000/s) hacía trabajar al recolector DENTRO del hilo de audio.
        this.muestraLeida = new Float64Array(2);
        this.manoLenta = null;   // la posición suavizada (dos polos); null = empieza de cero
        this.manoMedia = 0;
        this.velocidadOida = 0;  // vueltas/s de la posición suavizada
        this.brillo = [0, 0];    // el paso bajo que sigue a la velocidad
        this.roce = 0;
        this.semilla = 22222;
        this.callado = false;    // el bloque anterior no sonó: el siguiente puede ir en reposo
        this.port.onmessage = (evento) => this.recibir(evento.data);
      }
      recibir(mensaje) {
        this.callado = false;
        if (mensaje.tipo === 'fin') { this.terminado = true; return; }
        if (mensaje.tipo === 'disco') {
          this.disco = mensaje.datos;
          this.finDelSonido = mensaje.finDelSonido;
          this.inicioDelSonido = Number(mensaje.inicioDelSonido) || 0;
          this.vueltasDelDisco = Math.max(1, Number(mensaje.vueltas) || 1);
        } else if (mensaje.tipo === 'bucle') {
          this.enBucle = mensaje.activo === true;
          this.periodoDelBucle = Number(mensaje.periodo) > 0 ? Number(mensaje.periodo) : 0;
          this.unoDelBucle = Number(mensaje.uno) || 0;
        } else if (mensaje.tipo === 'fuente') {
          this.fuente = mensaje.fuente;
          this.ancla = null;
          this.suelta = null;
          this.puntos = [];
        } else if (mensaje.tipo === 'puntos') {
          for (const punto of mensaje.puntos) this.puntos.push(punto);
          this.puntos.sort((a, b) => a[0] - b[0]);
        } else if (mensaje.tipo === 'toque' || mensaje.tipo === 'suelta') {
          this.eventos.push({ tipo: mensaje.tipo, t: mensaje.t, vueltas: mensaje.vueltas, velocidad: Number(mensaje.velocidad) || 0 });
          this.eventos.sort((a, b) => a.t - b.t);
        } else if (mensaje.tipo === 'fader') {
          for (const punto of mensaje.puntos) this.fader.push(punto);
          this.fader.sort((a, b) => a[0] - b[0]);
        } else if (mensaje.tipo === 'parar') {
          this.puntos = [];
          this.eventos = [];
          this.suelta = null;
          this.ancla = null;
        }
      }
      /** Los eventos cuyo momento ha llegado, en orden. */
      atenderEventos(t) {
        while (this.eventos.length && this.eventos[0].t <= t) {
          const evento = this.eventos.shift();
          if (evento.tipo === 'suelta') {
            this.suelta = evento;
            continue;
          }
          // Un toque: se acaba la suelta en curso y los puntos viejos ya no mandan.
          this.suelta = null;
          while (this.puntos.length && this.puntos[0][0] < evento.t) this.puntos.shift();
          // Música: si la canción volvía a sonar, se congela AQUÍ; si aún se oía la grabación
          // (se tocó antes de que el release llegara al final), se sigue sobre la misma.
          if (this.fuente === 'musica' && !this.ancla) this.ancla = { vueltas: evento.vueltas, indice: this.escritas - 1 };
        }
      }
      /** Dónde está la aguja (en vueltas) en el instante t, o null si el plato no suena. */
      posicion(t) {
        if (this.suelta) {
          const desde = t - this.suelta.t;
          const vueltas = this.suelta.vueltas + recorridoDelMotor(desde, this.suelta.velocidad);
          if (this.fuente === 'musica') {
            // Suelto: la grabación sigue hasta el momento en que se tocó; ahí vuelve la canción.
            if (!this.ancla || desde > RELEASE_MAXIMO_S || vueltas >= this.ancla.vueltas) {
              this.ancla = null;
              this.suelta = null;
              return null;
            }
            return vueltas;
          }
          if (this.enBucle && this.periodoDelBucle > 0) {
            // A tempo: pasado el primer punto de la rejilla tras soltar, el sonido sale de su
            // principio en cada periodo. Antes de ese punto, la pasada natural de abajo.
            const pasada = Math.floor((t - this.unoDelBucle) / this.periodoDelBucle);
            if (pasada > Math.floor((this.suelta.t - this.unoDelBucle) / this.periodoDelBucle)) {
              if (pasada !== this.pasadaDelBucle) {
                this.pasadaDelBucle = pasada;
                this.manoLenta = null; // la aguja SALTA al principio: sin esto el suavizado lo rebobinaba a la vista
              }
              const aguja = this.inicioDelSonido * this.vueltasDelDisco + (t - this.unoDelBucle - pasada * this.periodoDelBucle) * VUELTAS_POR_SEGUNDO;
              return aguja < this.finDelSonido * this.vueltasDelDisco ? aguja : null;
            }
          } else if (this.enBucle) {
            return vueltas; // sin rejilla: el disco sigue dando vueltas y leerVinilo lo cierra sobre sí mismo
          }
          const enElDisco = this.suelta.vueltas / this.vueltasDelDisco;
          const antes = enElDisco - Math.floor(enElDisco);
          const ahora = antes + (vueltas - this.suelta.vueltas) / this.vueltasDelDisco;
          // Disco suelto antes del final del sonido: suena hasta ahí. Después: nada.
          const loQueDuraElDisco = this.vueltasDelDisco * SEGUNDOS_POR_VUELTA + 0.2;
          if (desde > loQueDuraElDisco || antes >= this.finDelSonido || ahora >= this.finDelSonido) return null;
          return vueltas;
        }
        if (this.fuente === 'musica' && !this.ancla) return null;
        const puntos = this.puntos;
        if (!puntos.length) return null;
        while (puntos.length > 2 && puntos[1][0] <= t - OLVIDO_S) puntos.shift();
        if (t <= puntos[0][0]) return puntos[0][1];
        for (let i = 0; i < puntos.length - 1; i += 1) {
          const ta = puntos[i][0];
          const tb = puntos[i + 1][0];
          if (t >= ta && t < tb) {
            const va = puntos[i][1];
            return va + (puntos[i + 1][1] - va) * ((t - ta) / (tb - ta));
          }
        }
        return puntos[puntos.length - 1][1]; // el dedo quieto (o los puntos aún no han llegado)
      }
      valorDelFader(t) {
        while (this.fader.length > 1 && this.fader[1][0] <= t) this.fader.shift();
        if (this.fader.length && this.fader[0][0] <= t) this.faderActual = this.fader[0][1];
        // Curva de corte de scratch: casi todo el recorrido abierto, cierra en el último tramo.
        return Math.min(1, Math.max(0, this.faderActual * 4));
      }
      /** La grabación en la posición de la aguja, en this.muestraLeida. */
      leerMusica(vueltas) {
        const largo = this.anillo[0].length;
        const alFinal = this.ancla.indice;
        // La canción se sigue grabando bajo el dedo: hacia delante hay lo que ha sonado desde el
        // toque (el disco patinando más lento que la canción siempre tiene algo); más allá de lo
        // último grabado es el futuro. Hacia atrás, lo que quepa en el anillo.
        const ultima = this.escritas - 1;
        const exacta = Math.max(ultima - largo + 2, Math.min(ultima, alFinal + (vueltas - this.ancla.vueltas) * SEGUNDOS_POR_VUELTA * sampleRate));
        const indice = Math.floor(exacta);
        const fraccion = exacta - indice;
        const aqui = ((indice % largo) + largo) % largo;
        const siguiente = (aqui + 1) % largo;
        const izquierda = this.anillo[0];
        const derecha = this.anillo[1];
        this.muestraLeida[0] = izquierda[aqui] * (1 - fraccion) + izquierda[siguiente] * fraccion;
        this.muestraLeida[1] = derecha[aqui] * (1 - fraccion) + derecha[siguiente] * fraccion;
        return this.muestraLeida;
      }
      leerVinilo(vueltas) {
        const disco = this.disco;
        const largo = disco.length;
        // El surco es una espiral que se cierra: cada vuelta del dedo avanza una vuelta de sonido,
        // y pasado el disco entero (vueltasDelDisco) se vuelve al principio.
        const enElDisco = vueltas / this.vueltasDelDisco;
        const exacta = (enElDisco - Math.floor(enElDisco)) * largo;
        const indice = Math.floor(exacta);
        const fraccion = exacta - indice;
        const valor = disco[indice % largo] * (1 - fraccion) + disco[(indice + 1) % largo] * fraccion;
        this.muestraLeida[0] = valor;
        this.muestraLeida[1] = valor;
        return this.muestraLeida;
      }
      process(entradas, salidas) {
        if (this.terminado) return false; // desmontado: sin esto el procesador (y su anillo) vive para siempre
        const salida = salidas[0];
        const entrada = entradas[0] || [];
        const izquierda = entrada[0];
        const derecha = entrada[1] || entrada[0];
        const largo = this.anillo[0].length;
        // EN REPOSO (02-10): plato abierto pero sin dedo, sin suelta y ya callado. Antes hacía todo
        // el cálculo muestra a muestra igual: era la pieza del mando que más hilo de audio gastaba.
        // Ahora solo graba la canción (para cuando lo toquen) y devuelve silencio.
        const finDelBloque = currentTime + salida[0].length / sampleRate;
        // «callado» lo deja el bloque anterior si no sonó nada; cualquier mensaje lo quita, y un
        // bucle suelto nunca reposa (vuelve a sonar en la siguiente vuelta de la rejilla).
        const enReposo = this.callado && !(this.suelta && this.enBucle) && !(this.eventos.length && this.eventos[0].t <= finDelBloque);
        if (enReposo) {
          if (this.fuente === 'musica') {
            for (let i = 0; i < salida[0].length; i += 1) {
              const hueco = (this.escritas + i) % largo;
              this.anillo[0][hueco] = izquierda ? izquierda[i] : 0;
              this.anillo[1][hueco] = derecha ? derecha[i] : 0;
            }
            this.escritas += salida[0].length;
          }
          for (const canal of salida) canal.fill(0);
          this.nivel = 0;
          this.manoLenta = null;
          this.velocidadOida = 0;
          return true;
        }
        const suavizado = 1 - Math.exp(-1 / (0.004 * sampleRate)); // 4 ms: sin clics al entrar
        const polo = Math.exp(-2 * Math.PI * CORTE_DE_CONTINUA_HZ / sampleRate);
        const polosDeLaMano = 1 - Math.exp(-2 * Math.PI * SUAVIZADO_DE_LA_MANO_HZ / sampleRate);
        let callado = true;
        for (let i = 0; i < salida[0].length; i += 1) {
          const t = currentTime + i / sampleRate;
          this.atenderEventos(t);
          // Se graba siempre que el plato está en la canción: también bajo el dedo.
          if (this.fuente === 'musica') {
            const hueco = this.escritas % largo;
            this.anillo[0][hueco] = izquierda ? izquierda[i] : 0;
            this.anillo[1][hueco] = derecha ? derecha[i] : 0;
            this.escritas += 1;
          }
          const pedida = this.posicion(t);
          let vueltas = null;
          if (pedida !== null) {
            if (this.manoLenta === null) {
              this.manoLenta = pedida;
              this.manoMedia = pedida;
            }
            this.manoMedia += (pedida - this.manoMedia) * polosDeLaMano;
            const anterior = this.manoLenta;
            this.manoLenta += (this.manoMedia - this.manoLenta) * polosDeLaMano;
            vueltas = this.manoLenta;
            this.velocidadOida = (this.manoLenta - anterior) * sampleRate;
          } else {
            this.manoLenta = null;
            this.velocidadOida = 0;
          }
          const puedeSonar = vueltas !== null && (this.fuente === 'musica' ? Boolean(this.ancla) : Boolean(this.disco));
          if (puedeSonar) callado = false;
          const objetivo = puedeSonar ? this.valorDelFader(t) : 0;
          this.nivel += (objetivo - this.nivel) * suavizado;
          const muestra = puedeSonar
            ? (this.fuente === 'musica' ? this.leerMusica(vueltas) : this.leerVinilo(vueltas))
            : this.entradaPrevia;
          const rapidez = Math.min(3, Math.abs(this.velocidadOida) / VUELTAS_POR_SEGUNDO); // en veces 33⅓
          const corteDelBrillo = Math.min(0.45 * sampleRate, BRILLO_PARADO_HZ + BRILLO_POR_VELOCIDAD_HZ * rapidez);
          const pasoDelBrillo = 1 - Math.exp(-2 * Math.PI * corteDelBrillo / sampleRate);
          // El roce de la aguja en el surco: ruido suave que sube con la velocidad (en la canción;
          // el vinilo y la voz ya llevan su superficie en el disco).
          let roce = 0;
          if (puedeSonar && this.fuente === 'musica') {
            this.semilla = (this.semilla * 1103515245 + 12345) & 0x7fffffff;
            this.roce += ((this.semilla / 0x7fffffff) * 2 - 1 - this.roce) * 0.35;
            roce = this.roce * NIVEL_DEL_ROCE * Math.min(1.5, rapidez);
          }
          for (let canal = 0; canal < salida.length; canal += 1) {
            const lado = Math.min(canal, 1);
            // Filtro de continua: la aguja parada no suena, aunque lea un valor fijo.
            const sinContinua = muestra[lado] - this.entradaPrevia[lado] + polo * this.salidaPrevia[lado];
            if (canal === lado) {
              this.entradaPrevia[lado] = muestra[lado];
              this.salidaPrevia[lado] = sinContinua;
              this.brillo[lado] += (sinContinua + roce - this.brillo[lado]) * pasoDelBrillo;
            }
            salida[canal][i] = this.brillo[lado] * this.nivel;
          }
        }
        this.callado = callado && this.nivel < 1e-6;
        return true;
      }
    }
    registerProcessor('ng-plato', NgPlato);
  `;
  }

  function iniciar() {
    if (window.MandoMovil) window.MandoMovil.procesadorDelPlato = procesadorDelPlato;
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Va antes que mando-plato.js en la página: ya está cuando él lo pide.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
