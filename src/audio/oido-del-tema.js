/**
 * OÍDO DEL TEMA — tempo y tonalidad de un audio que suena, en el navegador (2026-10-08)
 * ============================================================================
 * «Tocar encima»: suena un tema (un vídeo en otra pestaña, un vinilo por el micro) y la banda entra a
 * su tempo y en su tonalidad. El oído artificial de verdad (CLAP, Python, 800 MB) no cabe en Ravero;
 * esto sí: dos medidas clásicas de recuperación musical, sin modelo, sobre muestras en crudo.
 *
 *   · TEMPO: flujo espectral (cuánto CRECE el espectro de un instante al siguiente = dónde hay
 *     golpes), autocorrelación de esa envolvente entre 50 y 200 BPM, con una preferencia suave por
 *     los tempos cercanos a 120 (log-normal de una octava, como librosa) para elegir entre el tempo y
 *     su doble o su mitad, que la autocorrelación no distingue por sí sola.
 *   · TONALIDAD: croma (energía por clase de nota entre 55 y 1.760 Hz) contra los perfiles de
 *     Krumhansl, los mismos de scripts/oido/analizar.py. Devuelve también la CLARIDAD (distancia
 *     entre la mejor y la segunda): baja = armonía ambigua, y entonces mejor no imponerla.
 *
 * Funciones puras: (muestras Float32Array mono, frecuencia de muestreo) → resultado. Sin AudioContext,
 * así que la vara las corre en Node contra renders del motor con tempo y tónica conocidos
 * (scripts/oido/vara-oido-del-tema.js). Namespace único: window.OidoDelTema.
 */
(function () {
  'use strict';

  const FRECUENCIA_DE_TRABAJO = 11025;
  const VENTANA_DE_GOLPES = 1024;
  const SALTO_DE_GOLPES = 128;
  const VENTANA_DE_NOTAS = 8192;
  const SALTO_DE_NOTAS = 2048;
  const BPM_MINIMO = 50;
  const BPM_MAXIMO = 200;
  const BPM_PREFERIDO = 120;
  const OCTAVAS_DE_PREFERENCIA = 1;
  // El flujo con log-magnitud ve el golpe ANTES del centro de la ventana (la compresión log hace visible el
  // borde de la Hann): medido con clics sintéticos a 90-174 BPM, el 1 salía 26-35 ms antes, constante.
  const RETRASO_DEL_GOLPE_S = 0.032;
  // Cuánto pesan los graves al buscar la fase (primerUnoDe, opción pesoGrave). EN 0 A PROPÓSITO (08-10): en siete temas
  // reales ningún peso ganó en todos — ×1 arregló el enganche a contratiempos de uno (−160 → 16 ms) y estropeó otro
  // (23 → −223 ms) — y no hay verdad limpia de golpes para decidir (librosa se pega a su tempo redondeado; un
  // detector de bombos por graves contaba notas de bajo). Pendiente: una verdad de golpes anotada a mano.
  const PESO_DE_LOS_GRAVES = 0;
  const NOTA_MAS_GRAVE_HZ = 55;
  const NOTA_MAS_AGUDA_HZ = 1760;
  // Cuánto empujan los GRAVES (hasta 330 Hz) hacia su nota más presente al elegir la tónica (tonalidadDe, opción pesoGraves).
  // EN 0 A PROPÓSITO (09-10): con los perfiles de Krumhansl el croma se iba a la QUINTA (10 de 18 fallos en 39 renders con
  // verdad) y con 4 la tónica exacta subía de 21 a 26 de 39 — pero arreglaba 8 y rompía 3 (drill, funkrock, hiphop: el 808
  // y el bombo también tienen nota), y 8 contra 3 no se distingue del azar. Los perfiles de abajo ya arreglan la quinta. Se decide cuando el corpus traiga
  // más verdad: `node scripts/oido/vara-oido-del-tema.js --peso-graves=4`. Para tocar encima el daño es pequeño: la quinta
  // comparte seis de siete notas, y los acordes se siguen compás a compás aparte.
  const PESO_DE_LOS_GRAVES_EN_LA_TONICA = 0;
  const TECHO_DE_LOS_GRAVES_HZ = 330;
  const NOMBRES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  // Perfiles de tonalidad de Albrecht y Shanahan (2013), sacados de un corpus de partituras, en vez de los de Krumhansl
  // (1982, de pruebas de escucha). Medido el 09-10 con 39 renders del corpus con verdad: tónica exacta 21 → 28, fallos a
  // la quinta 10 → 3; arregla 9 y rompe 2 (dark, drill). Sin parámetro ajustado a esos renders. Con el umbral de claridad
  // de tocar encima (0,05) se imponen 22 y aciertan 17 (con Krumhansl, 21 y 14). Probado y descartado: restar el tercer
  // armónico (27/39 solo, peor combinado), los perfiles de Temperley (19/39), comprimir o igualar el croma.
  const PERFIL_MAYOR = [0.238, 0.006, 0.111, 0.006, 0.137, 0.094, 0.016, 0.214, 0.009, 0.080, 0.008, 0.081];
  const PERFIL_MENOR = [0.220, 0.006, 0.104, 0.123, 0.019, 0.103, 0.012, 0.214, 0.062, 0.022, 0.061, 0.052];

  /** Promedia bloques para bajar a ~11 kHz: basta para golpes y notas, y es 4× menos trabajo. */
  let ultimaBajada = { muestras: null, frecuencia: 0, resultado: null };   // las tres medidas piden las mismas muestras seguidas
  function bajarFrecuencia(muestras, frecuencia) {
    if (ultimaBajada.muestras === muestras && ultimaBajada.frecuencia === frecuencia) return ultimaBajada.resultado;
    const resultado = calcularBajada(muestras, frecuencia);
    ultimaBajada = { muestras, frecuencia, resultado };
    return resultado;
  }
  function calcularBajada(muestras, frecuencia) {
    const factor = Math.max(1, Math.round(frecuencia / FRECUENCIA_DE_TRABAJO));
    if (factor === 1) return { senal: muestras, frecuencia };
    const senal = new Float32Array(Math.floor(muestras.length / factor));
    for (let indice = 0; indice < senal.length; indice += 1) {
      let suma = 0;
      for (let paso = 0; paso < factor; paso += 1) suma += muestras[indice * factor + paso];
      senal[indice] = suma / factor;
    }
    return { senal, frecuencia: frecuencia / factor };
  }

  // Giros precalculados por tamaño: recalcular senos en cada ventana costaba la mitad del tiempo (medido 08-10:
  // 500 ms por envolvente de 30 s, y bloquear así el hilo principal al lanzar una grabación se oye).
  const girosPorTamano = new Map();
  function girosDe(tamano) {
    let giros = girosPorTamano.get(tamano);
    if (!giros) {
      giros = { coseno: new Float64Array(tamano / 2), seno: new Float64Array(tamano / 2) };
      for (let k = 0; k < tamano / 2; k += 1) { giros.coseno[k] = Math.cos((-2 * Math.PI * k) / tamano); giros.seno[k] = Math.sin((-2 * Math.PI * k) / tamano); }
      girosPorTamano.set(tamano, giros);
    }
    return giros;
  }

  /** FFT radix-2 en sitio (real e imaginaria). `tamano` potencia de dos. */
  function fft(real, imaginaria) {
    const tamano = real.length;
    for (let i = 1, j = 0; i < tamano; i += 1) {
      let bit = tamano >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        const realDeI = real[i]; real[i] = real[j]; real[j] = realDeI;
        const imaginariaDeI = imaginaria[i]; imaginaria[i] = imaginaria[j]; imaginaria[j] = imaginariaDeI;
      }
    }
    const { coseno, seno } = girosDe(tamano);
    for (let largo = 2; largo <= tamano; largo <<= 1) {
      const mitad = largo >> 1;
      const zancada = tamano / largo;
      for (let inicio = 0; inicio < tamano; inicio += largo) {
        for (let k = 0; k < mitad; k += 1) {
          const giroReal = coseno[k * zancada];
          const giroImaginario = seno[k * zancada];
          const par = inicio + k;
          const impar = par + mitad;
          const productoReal = real[impar] * giroReal - imaginaria[impar] * giroImaginario;
          const productoImaginario = real[impar] * giroImaginario + imaginaria[impar] * giroReal;
          real[impar] = real[par] - productoReal;
          imaginaria[impar] = imaginaria[par] - productoImaginario;
          real[par] += productoReal;
          imaginaria[par] += productoImaginario;
        }
      }
    }
  }

  /** Magnitudes de cada ventana (Hann), una por `salto`, de una en una. */
  function* ventanasDelEspectro(senal, ventana, salto) {
    const hann = new Float32Array(ventana);
    for (let i = 0; i < ventana; i += 1) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / ventana);
    const real = new Float32Array(ventana);
    const imaginaria = new Float32Array(ventana);
    const magnitudes = new Float32Array(ventana / 2);
    for (let inicio = 0; inicio + ventana <= senal.length; inicio += salto) {
      for (let i = 0; i < ventana; i += 1) { real[i] = senal[inicio + i] * hann[i]; imaginaria[i] = 0; }
      fft(real, imaginaria);
      for (let k = 0; k < magnitudes.length; k += 1) magnitudes[k] = Math.sqrt(real[k] * real[k] + imaginaria[k] * imaginaria[k]);
      yield magnitudes;
    }
  }

  /** Recorre el espectro con un consumidor ({ volcar, terminar }) de una sentada. */
  function recorrer(senal, ventana, salto, consumidor) {
    for (const magnitudes of ventanasDelEspectro(senal, ventana, salto)) consumidor.volcar(magnitudes);
    return consumidor.terminar();
  }

  /** Igual, cediendo el hilo cada `porRespiro` ventanas: el planificador de notas va solo 0,12-0,24 s por
   *  delante y 30 s de audio de una sentada lo bloqueaban ~0,5 s (medido 08-10): notas tarde al lanzar. */
  async function recorrerPorPartes(senal, ventana, salto, consumidor, porRespiro) {
    let cuenta = 0;
    for (const magnitudes of ventanasDelEspectro(senal, ventana, salto)) {
      consumidor.volcar(magnitudes);
      cuenta += 1;
      if (cuenta % porRespiro === 0) await new Promise((seguir) => setTimeout(seguir, 0));
    }
    return consumidor.terminar();
  }

  /** Envolvente de golpes: flujo espectral sobre log-magnitud, sin su media local de ~0,4 s, rectificado. */
  // LOS GRAVES APARTE (08-10, «va descompasado» con una pestaña real): con todo el espectro sumado, los charles de
  // los contratiempos pesan tanto como el bombo y la rejilla podía engancharse a ellos — medido contra librosa en
  // siete temas reales: dos a 28 % y 43 % de negra. El flujo de los graves (bombo, bajo) va en su propia envolvente.
  const HERCIOS_DE_LOS_GRAVES = 200;
  function consumidorDeGolpes() {
    const flujo = [];
    const flujoGrave = [];
    const binesGraves = Math.max(2, Math.round((HERCIOS_DE_LOS_GRAVES * VENTANA_DE_GOLPES) / FRECUENCIA_DE_TRABAJO));
    let anterior = null;
    const sinMediaLocal = (lista) => {
      const radio = Math.round((0.2 * FRECUENCIA_DE_TRABAJO) / SALTO_DE_GOLPES);
      return lista.map((valor, indice) => {
        let suma = 0;
        let cuenta = 0;
        for (let otro = Math.max(0, indice - radio); otro <= Math.min(lista.length - 1, indice + radio); otro += 1) { suma += lista[otro]; cuenta += 1; }
        return Math.max(0, valor - suma / cuenta);
      });
    };
    return {
      volcar(magnitudes) {
        const actual = Float32Array.from(magnitudes, (valor) => Math.log1p(100 * valor));
        let crecimiento = 0;
        let crecimientoGrave = 0;
        if (anterior) {
          for (let k = 0; k < actual.length; k += 1) {
            const sube = Math.max(0, actual[k] - anterior[k]);
            crecimiento += sube;
            if (k < binesGraves) crecimientoGrave += sube;
          }
        }
        flujo.push(crecimiento);
        flujoGrave.push(crecimientoGrave);
        anterior = actual;
      },
      terminar() {
        const envolvente = sinMediaLocal(flujo);
        envolvente.grave = sinMediaLocal(flujoGrave);
        return envolvente;
      },
    };
  }

  /** Croma medio: energía por clase de nota entre 55 y 1.760 Hz, normalizada por ventana. Null sin notas. */
  // LA AFINACIÓN DEL TEMA (08-10, «los acordes chocan» con YouTube). El croma repartía cada frecuencia a la nota más
  // cercana con La = 440. Un tema afinado fuera (a 432 Hz, o un vídeo acelerado) cae ENTRE dos casillas y el oído
  // confundía notas vecinas: en un techno en Mi menor salían Mi mayor y Fa menor alternados. Ahora el espectro se
  // reparte en décimas de semitono, se saca el desvío medio de las notas (media circular, pesada por energía) y se
  // pliega a las 12 casillas con ese desvío corregido. Va en `afinacionCents` del croma.
  const DECIMAS_POR_SEMITONO = 10;
  function consumidorDeCroma(frecuenciaDeTrabajo) {
    const casillasFinas = 12 * DECIMAS_POR_SEMITONO;
    const finaDeBin = new Int16Array(VENTANA_DE_NOTAS / 2).fill(-1);
    for (let k = 1; k < finaDeBin.length; k += 1) {
      const hz = (k * frecuenciaDeTrabajo) / VENTANA_DE_NOTAS;
      if (hz < NOTA_MAS_GRAVE_HZ || hz > NOTA_MAS_AGUDA_HZ) continue;
      finaDeBin[k] = ((Math.round(12 * Math.log2(hz / 440) * DECIMAS_POR_SEMITONO) % casillasFinas) + casillasFinas) % casillasFinas;
    }
    const finasPorVentana = [];   // décimas de semitono (desde La) de cada ventana; null si calla
    const finaMedia = new Float64Array(casillasFinas);
    const graves = new Float64Array(casillasFinas);
    const ultimaCasillaGrave = Math.floor((TECHO_DE_LOS_GRAVES_HZ * VENTANA_DE_NOTAS) / frecuenciaDeTrabajo);
    return {
      volcar(magnitudes) {
        const fina = new Float32Array(casillasFinas);
        let total = 0;
        for (let k = 1; k < magnitudes.length; k += 1) {
          if (finaDeBin[k] < 0) continue;
          const peso = Math.sqrt(magnitudes[k]);
          fina[finaDeBin[k]] += peso;
          if (k <= ultimaCasillaGrave) graves[finaDeBin[k]] += peso;
          total += peso;
        }
        if (total <= 0) { finasPorVentana.push(null); return; }
        for (let casilla = 0; casilla < casillasFinas; casilla += 1) { fina[casilla] /= total; finaMedia[casilla] += fina[casilla]; }
        finasPorVentana.push(fina);
      },
      terminar() {
        const conSonido = finasPorVentana.filter(Boolean).length;
        if (!conSonido) return null;
        // Desvío: media circular de la posición dentro del semitono, pesada por energía al cuadrado (las notas, no la fuga).
        let seno = 0;
        let coseno = 0;
        let pesoTotal = 0;
        for (let casilla = 0; casilla < casillasFinas; casilla += 1) {
          const angulo = (2 * Math.PI * (casilla % DECIMAS_POR_SEMITONO)) / DECIMAS_POR_SEMITONO;
          const peso = finaMedia[casilla] * finaMedia[casilla];
          seno += peso * Math.sin(angulo);
          coseno += peso * Math.cos(angulo);
          pesoTotal += peso;
        }
        // CUÁNTO FIARSE DEL DESVÍO (11-06, antes de afinar la banda con él): la longitud de la media circular, 0-1. Alta
        // si las notas caen todas en el mismo sitio del semitono; baja si se reparten (samples a distintas alturas, ruido).
        const desvio = Math.atan2(seno, coseno) / (2 * Math.PI);   // en semitonos, −0,5 … 0,5
        const plegar = (fina) => {
          const croma = new Float64Array(12);
          for (let casilla = 0; casilla < casillasFinas; casilla += 1) {
            const clase = ((Math.round(casilla / DECIMAS_POR_SEMITONO - desvio) + 9) % 12 + 12) % 12;   // La = clase 9
            croma[clase] += fina[casilla];
          }
          return croma;
        };
        const porVentana = finasPorVentana.map((fina) => (fina ? plegar(fina) : null));
        const medio = new Array(12).fill(0);
        for (const croma of porVentana) if (croma) for (let clase = 0; clase < 12; clase += 1) medio[clase] += croma[clase] / conSonido;
        const gravesPlegados = plegar(graves);
        const sumaDeGraves = gravesPlegados.reduce((suma, valor) => suma + valor, 0) || 1;
        return { medio, porVentana, afinacionCents: Math.round(desvio * 100), afinacionConfianza: pesoTotal > 0 ? Math.round((Math.hypot(seno, coseno) / pesoTotal) * 1000) / 1000 : 0, graves: Array.from(gravesPlegados, (valor) => valor / sumaDeGraves) };
      },
    };
  }

  // Lo último calculado se guarda: las tres medidas piden las mismas muestras seguidas, y prepararPorPartes
  // lo deja hecho para que las tres sean casi instantáneas.
  let ultimaEnvolvente = { senal: null, envolvente: null };
  let ultimoCroma = { senal: null, croma: null };
  let ultimaMelodia = { senal: null, melodia: null };
  function envolventeDeGolpes(senal) {
    if (ultimaEnvolvente.senal !== senal) ultimaEnvolvente = { senal, envolvente: recorrer(senal, VENTANA_DE_GOLPES, SALTO_DE_GOLPES, consumidorDeGolpes()) };
    return ultimaEnvolvente.envolvente;
  }
  function cromaDe(senal, frecuenciaDeTrabajo) {
    if (ultimoCroma.senal !== senal) ultimoCroma = { senal, croma: recorrer(senal, VENTANA_DE_NOTAS, SALTO_DE_NOTAS, consumidorDeCroma(frecuenciaDeTrabajo)) };
    return ultimoCroma.croma;
  }

  /** Calcula por partes, sin bloquear, lo pesado de las tres medidas; luego tempoDe, primerUnoDe y
   *  tonalidadDe con las MISMAS muestras salen de la caché. */
  async function prepararPorPartes(muestras, frecuencia) {
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    if (ultimaEnvolvente.senal !== senal) {
      const envolvente = await recorrerPorPartes(senal, VENTANA_DE_GOLPES, SALTO_DE_GOLPES, consumidorDeGolpes(), 48);
      ultimaEnvolvente = { senal, envolvente };
    }
    if (ultimoCroma.senal !== senal || ultimaMelodia.senal !== senal) {
      // El croma y la melodía, en la MISMA pasada por el espectro de notas (las dos piden las mismas ventanas de 8.192).
      const deCroma = consumidorDeCroma(frecuenciaDeTrabajo);
      const deMelodia = consumidorDeMelodia(frecuenciaDeTrabajo);
      const ambos = { volcar(magnitudes) { deCroma.volcar(magnitudes); deMelodia.volcar(magnitudes); }, terminar: () => [deCroma.terminar(), deMelodia.terminar()] };
      const [croma, melodia] = await recorrerPorPartes(senal, VENTANA_DE_NOTAS, SALTO_DE_NOTAS, ambos, 6);
      ultimoCroma = { senal, croma };
      ultimaMelodia = { senal, melodia };
    }
  }

  function autocorrelacion(envolvente, retardo) {
    let suma = 0;
    for (let i = retardo; i < envolvente.length; i += 1) suma += envolvente[i] * envolvente[i - retardo];
    return suma / Math.max(1, envolvente.length - retardo);
  }

  /** { bpm, confianza, candidatos: [{bpm, peso}] } o null si no hay golpes que medir. */
  function tempoDe(muestras, frecuencia) {
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    const envolvente = envolventeDeGolpes(senal);
    const ventanasPorSegundo = frecuenciaDeTrabajo / SALTO_DE_GOLPES;
    const retardoMinimo = Math.floor((60 / BPM_MAXIMO) * ventanasPorSegundo);
    const retardoMaximo = Math.ceil((60 / BPM_MINIMO) * ventanasPorSegundo);
    if (envolvente.length < retardoMaximo * 3) return null;
    const puntuaciones = [];
    for (let retardo = retardoMinimo; retardo <= retardoMaximo; retardo += 1) {
      const bpm = (60 * ventanasPorSegundo) / retardo;
      const preferencia = Math.exp(-0.5 * (Math.log2(bpm / BPM_PREFERIDO) / OCTAVAS_DE_PREFERENCIA) ** 2);
      // El doble del retardo refuerza al pulso de verdad frente a una subdivisión suelta.
      const fuerza = autocorrelacion(envolvente, retardo) + 0.5 * autocorrelacion(envolvente, 2 * retardo);
      puntuaciones.push({ retardo, bpm, peso: fuerza * preferencia });
    }
    let mejor = 0;
    for (let i = 1; i < puntuaciones.length; i += 1) if (puntuaciones[i].peso > puntuaciones[mejor].peso) mejor = i;
    // Interpolación parabólica: el retardo entero redondea el tempo a ±1-2 BPM a 140.
    let retardoFino = puntuaciones[mejor].retardo;
    if (mejor > 0 && mejor < puntuaciones.length - 1) {
      const [izquierda, centro, derecha] = [puntuaciones[mejor - 1].peso, puntuaciones[mejor].peso, puntuaciones[mejor + 1].peso];
      const curvatura = izquierda - 2 * centro + derecha;
      if (curvatura < 0) retardoFino += (0.5 * (izquierda - derecha)) / curvatura;
    }
    const media = puntuaciones.reduce((suma, entrada) => suma + entrada.peso, 0) / puntuaciones.length;
    const candidatos = puntuaciones.filter((entrada, indice) => indice > 0 && indice < puntuaciones.length - 1
      && entrada.peso >= puntuaciones[indice - 1].peso && entrada.peso >= puntuaciones[indice + 1].peso)
      .sort((a, b) => b.peso - a.peso).slice(0, 3).map((entrada) => ({ bpm: Math.round(entrada.bpm * 10) / 10, peso: entrada.peso }));
    return {
      bpm: Math.round(((60 * ventanasPorSegundo) / retardoFino) * 10) / 10,
      confianza: media > 0 ? Math.round((puntuaciones[mejor].peso / media) * 100) / 100 : 0,
      candidatos,
    };
  }

  /**
   * DÓNDE CAEN LOS GOLPES (08-10, tocar encima de una grabación: se sabe cuándo arranca, así que su primer
   * tiempo puede caer en el 1 de la banda sin «el 1» a mano). La rejilla de negras que más golpes recoge da a
   * la vez la FASE y un TEMPO AFINADO (se prueban ±1,5 % alrededor del medido: con 0,4 % de error la rejilla
   * se reparte a lo largo del audio y el 1 salía 50 ms antes; medido con clics sintéticos). De sus cuatro
   * negras, la que más pesa cada cuatro es el 1 (bombo y acento suelen estar ahí: una apuesta, no una
   * certeza). El flujo de una ventana se atribuye a su centro. Devuelve { segundos del PRIMER 1, bpm } o null.
   */
  function primerUnoDe(muestras, frecuencia, bpmMedido, opciones) {
    if (!(bpmMedido > 0)) return null;
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    const completa = envolventeDeGolpes(senal);
    const pesoGrave = opciones && Number.isFinite(opciones.pesoGrave) ? opciones.pesoGrave : PESO_DE_LOS_GRAVES;
    const media = (lista) => lista.reduce((suma, valor) => suma + valor, 0) / Math.max(1, lista.length) || 1e-9;
    const mediaCompleta = media(completa);
    const mediaGrave = completa.grave ? media(completa.grave) : 1;
    const envolvente = completa.grave && pesoGrave > 0
      ? completa.map((valor, indice) => valor / mediaCompleta + pesoGrave * completa.grave[indice] / mediaGrave)
      : completa;
    const ventanasPorSegundo = frecuenciaDeTrabajo / SALTO_DE_GOLPES;
    if (envolvente.length < ((60 / bpmMedido) * ventanasPorSegundo) * 8) return null;
    const recoger = (desde, paso) => {
      let suma = 0;
      for (let posicion = desde; posicion < envolvente.length; posicion += paso) suma += envolvente[Math.round(posicion)] || 0;
      return suma;
    };
    let mejor = { suma: -1, fase: 0, periodo: (60 / bpmMedido) * ventanasPorSegundo, bpm: bpmMedido };
    for (let factor = 0.985; factor <= 1.0151; factor += 0.001) {
      const bpm = bpmMedido * factor;
      const periodo = (60 / bpm) * ventanasPorSegundo;
      for (let fase = 0; fase < periodo; fase += 0.5) {
        const suma = recoger(fase, periodo);
        if (suma > mejor.suma) mejor = { suma, fase, periodo, bpm };
      }
    }
    let mejorNegra = 0;
    let pesoDelUno = -1;
    for (let negra = 0; negra < 4; negra += 1) {
      const peso = recoger(mejor.fase + negra * mejor.periodo, 4 * mejor.periodo);
      if (peso > pesoDelUno) { pesoDelUno = peso; mejorNegra = negra; }
    }
    const ventanaDelUno = mejor.fase + mejorNegra * mejor.periodo;
    const segundosDelUno = (ventanaDelUno * SALTO_DE_GOLPES + VENTANA_DE_GOLPES / 2) / frecuenciaDeTrabajo + RETRASO_DEL_GOLPE_S;
    // El PRIMERO: la rejilla puede salir anclada en un 1 posterior (el golpe del segundo 0 cae en la primera
    // ventana, que no tiene anterior con la que compararse). Hacia atrás de compás en compás.
    const segundosPorCompas = (4 * 60) / mejor.bpm;
    return {
      segundos: Math.round((segundosDelUno - Math.floor(segundosDelUno / segundosPorCompas) * segundosPorCompas) * 1000) / 1000,
      bpm: Math.round(mejor.bpm * 100) / 100,
    };
  }

  /**
   * LOS ACORDES, COMPÁS A COMPÁS (08-10, fase 3 de tocar encima: que la banda siga los acordes del tema). Con la
   * rejilla ya medida (primer 1 y tempo), cada compás entero junta el croma de sus ventanas —solo las que caen
   * casi del todo dentro: la ventana de notas dura 0,74 s y en el borde mezcla dos acordes— y se compara con las
   * 24 tríadas (raíz, tercera mayor o menor, quinta; la raíz pesa más). Devuelve por compás { inicio (s desde el
   * principio de las muestras), raiz 0-11, menor, parecido, margen sobre la segunda } o null si el compás calla.
   */
  function acordesPorCompas(muestras, frecuencia, unoSegundos, bpm) {
    if (!(bpm > 0) || !Number.isFinite(unoSegundos)) return [];
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    const croma = cromaDe(senal, frecuenciaDeTrabajo);
    if (!croma) return [];
    const segundosPorVentana = SALTO_DE_NOTAS / frecuenciaDeTrabajo;
    const mediaVentana = VENTANA_DE_NOTAS / 2 / frecuenciaDeTrabajo;
    const segundosPorCompas = (4 * 60) / bpm;
    const duracion = senal.length / frecuenciaDeTrabajo;
    const acordes = [];
    for (let inicio = unoSegundos; inicio + segundosPorCompas <= duracion; inicio += segundosPorCompas) {
      const suma = new Float64Array(12);
      let cuantas = 0;
      croma.porVentana.forEach((deLaVentana, indice) => {
        const centro = indice * segundosPorVentana + mediaVentana;
        if (!deLaVentana || centro < inicio + mediaVentana * 0.6 || centro > inicio + segundosPorCompas - mediaVentana * 0.6) return;
        for (let clase = 0; clase < 12; clase += 1) suma[clase] += deLaVentana[clase];
        cuantas += 1;
      });
      if (!cuantas) { acordes.push(null); continue; }
      const delCompas = Array.from(suma, (valor) => valor / cuantas);
      const candidatos = [];
      for (let raiz = 0; raiz < 12; raiz += 1) {
        for (const menor of [false, true]) {
          const plantilla = new Array(12).fill(0);
          plantilla[raiz] = 1;
          plantilla[(raiz + (menor ? 3 : 4)) % 12] = 0.8;
          plantilla[(raiz + 7) % 12] = 0.9;
          candidatos.push({ raiz, menor, parecido: correlacion(delCompas, plantilla) });
        }
      }
      candidatos.sort((a, b) => b.parecido - a.parecido);
      // La CALIDAD aparte (08-10, «los acordes chocan» con un tema real): la raíz puede estar clara y la tercera no
      // (un acorde sin tercera, un riff de quinta). Lo que distingue mayor de menor es solo la tercera, y es lo que más
      // choca si se equivoca: margenDeCalidad = la mejor menos la misma raíz con la otra tercera.
      const otraCalidad = candidatos.find((candidato) => candidato.raiz === candidatos[0].raiz && candidato.menor !== candidatos[0].menor);
      acordes.push({
        inicio: Math.round(inicio * 1000) / 1000, raiz: candidatos[0].raiz, menor: candidatos[0].menor,
        parecido: Math.round(candidatos[0].parecido * 1000) / 1000, margen: Math.round((candidatos[0].parecido - candidatos[1].parecido) * 1000) / 1000,
        margenDeCalidad: Math.round((candidatos[0].parecido - otraCalidad.parecido) * 1000) / 1000,
      });
    }
    return acordes;
  }

  /**
   * LA ENERGÍA, COMPÁS A COMPÁS (08-10, tocar encima: que la banda se calme cuando el tema se calma y crezca en el
   * estribillo). Por compás desde el primer 1: el nivel (RMS en dB) y la densidad de golpes (la envolvente sumada,
   * relativa a la media del audio). Las dos cuentan: un break puede bajar el bombo sin bajar el volumen.
   * Devuelve [{ inicio, db, golpes, energia }] — `energia` = dB + 6 dB por cada doblar de golpes.
   */
  function energiaPorCompas(muestras, frecuencia, unoSegundos, bpm) {
    if (!(bpm > 0) || !Number.isFinite(unoSegundos)) return [];
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    const envolvente = envolventeDeGolpes(senal);
    const ventanasPorSegundo = frecuenciaDeTrabajo / SALTO_DE_GOLPES;
    const golpesMedios = envolvente.reduce((suma, valor) => suma + valor, 0) / Math.max(1, envolvente.length) || 1e-9;
    const segundosPorCompas = (4 * 60) / bpm;
    const duracion = senal.length / frecuenciaDeTrabajo;
    const compases = [];
    for (let inicio = unoSegundos; inicio + segundosPorCompas <= duracion; inicio += segundosPorCompas) {
      let cuadrados = 0;
      const desde = Math.round(inicio * frecuenciaDeTrabajo);
      const hasta = Math.round((inicio + segundosPorCompas) * frecuenciaDeTrabajo);
      for (let i = desde; i < hasta; i += 1) cuadrados += senal[i] * senal[i];
      const db = 10 * Math.log10(cuadrados / Math.max(1, hasta - desde) + 1e-12);
      let golpes = 0;
      const primera = Math.round(inicio * ventanasPorSegundo);
      const ultima = Math.round((inicio + segundosPorCompas) * ventanasPorSegundo);
      for (let ventana = primera; ventana < ultima && ventana < envolvente.length; ventana += 1) golpes += envolvente[ventana];
      golpes /= Math.max(1, ultima - primera) * golpesMedios;
      compases.push({
        inicio: Math.round(inicio * 1000) / 1000, db: Math.round(db * 10) / 10, golpes: Math.round(golpes * 100) / 100,
        energia: Math.round((db + 6 * Math.log2(Math.max(0.05, golpes))) * 10) / 10,
      });
    }
    return compases;
  }

  /**
   * EL BALANCEO DEL TEMA (2026-10-28, «que tocar encima se adapte mejor a lo que suena»: el tema va en shuffle y la banda
   * recta, o al revés, y los charles de los dos se pisan a destiempo). Con la rejilla ya medida, la envolvente de golpes se
   * pliega sobre UNA negra (48 casillas): el perfil de dónde caen los golpes dentro del pulso, promediado en todos los
   * pulsos oídos. Su pico en la 2.ª corchea dice el swing de corchea (0,5 recto, 0,67 tresillo) y los de la 2.ª y 4.ª
   * semicorchea, el de semicorchea (el garage, el boom bap). Todo relativo al pico del propio pulso: el retraso constante
   * de la ventana se cancela. Devuelve { pasos: [0, d1, d2, d3] —desvío de cada semicorchea del pulso, en semicorcheas—,
   * presentes: [true, …] —si esa semicorchea se toca de verdad—, corchea (posición de la 2.ª corchea, 0,5 = recto),
   * nitidez (pico del pulso sobre la mediana del perfil) } o null si no hay pulsos bastantes.
   */
  const CASILLAS_POR_NEGRA = 48;
  const PRESENCIA_MINIMA_DE_UNA_SEMICORCHEA = 0.15;   // altura del pico sobre la mediana, frente a la del pulso
  function perfilDelPulsoDe(muestras, frecuencia, unoSegundos, bpm) {
    if (!(bpm > 0) || !Number.isFinite(unoSegundos)) return null;
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    const envolvente = envolventeDeGolpes(senal);
    const negra = 60 / bpm;
    if (envolvente.length * SALTO_DE_GOLPES / frecuenciaDeTrabajo < negra * 8) return null;
    const perfil = new Float64Array(CASILLAS_POR_NEGRA);
    for (let ventana = 0; ventana < envolvente.length; ventana += 1) {
      const segundos = (ventana * SALTO_DE_GOLPES + VENTANA_DE_GOLPES / 2) / frecuenciaDeTrabajo + RETRASO_DEL_GOLPE_S;
      const enNegras = (segundos - unoSegundos) / negra;
      const posicion = (enNegras - Math.floor(enNegras)) * CASILLAS_POR_NEGRA;
      const casilla = Math.floor(posicion);
      const reparto = posicion - casilla;   // la ventana cae entre dos casillas: se reparte (la rejilla no coincide con las ventanas)
      perfil[casilla % CASILLAS_POR_NEGRA] += envolvente[ventana] * (1 - reparto);
      perfil[(casilla + 1) % CASILLAS_POR_NEGRA] += envolvente[ventana] * reparto;
    }
    const total = perfil.reduce((suma, valor) => suma + valor, 0);
    return total > 0 ? perfil.map((valor) => valor / total) : null;
  }

  /** Lee un perfil del pulso (de perfilDelPulsoDe, o la media de varios: una medida sola de 8-12 s es ruidosa —en el
   *  mismo shuffle, un trozo da tresillo y otro recto—, y tocar encima los acumula). */
  function microtiempoDelPerfil(perfil) {
    if (!perfil || perfil.length !== CASILLAS_POR_NEGRA) return null;
    const suave = perfil.map((_, casilla) => (perfil[(casilla + CASILLAS_POR_NEGRA - 1) % CASILLAS_POR_NEGRA]
      + 2 * perfil[casilla] + perfil[(casilla + 1) % CASILLAS_POR_NEGRA]) / 4);
    const mediana = Array.from(suave).sort((a, b) => a - b)[Math.floor(CASILLAS_POR_NEGRA / 2)] || 1e-9;
    const valorEn = (casilla) => suave[((casilla % CASILLAS_POR_NEGRA) + CASILLAS_POR_NEGRA) % CASILLAS_POR_NEGRA];
    // El pico más alto dentro de [desde, hasta) (en fracciones de negra, pueden ser negativas), afinado con una parábola.
    // `enElBorde`: el máximo cae en la primera o la última casilla — es la ladera de un pico vecino (el pulso siguiente),
    // no un golpe propio (medido en country a 170: la «4.ª semicorchea» salía a +0,66, pegada al pulso).
    const picoEntre = (desde, hasta) => {
      const primera = Math.ceil(desde * CASILLAS_POR_NEGRA);
      let mejor = null;
      for (let casilla = primera; casilla < hasta * CASILLAS_POR_NEGRA; casilla += 1) {
        if (!mejor || valorEn(casilla) > mejor.valor) mejor = { casilla, valor: valorEn(casilla) };
      }
      const [izquierda, derecha] = [valorEn(mejor.casilla - 1), valorEn(mejor.casilla + 1)];
      const curvatura = izquierda - 2 * mejor.valor + derecha;
      const ajuste = curvatura < 0 ? (0.5 * (izquierda - derecha)) / curvatura : 0;
      const enElBorde = mejor.casilla === primera || mejor.casilla + 1 >= hasta * CASILLAS_POR_NEGRA;
      return { posicion: (mejor.casilla + ajuste) / CASILLAS_POR_NEGRA, valor: mejor.valor, enElBorde };
    };
    const pulso = picoEntre(-0.1, 0.1);
    const alturaDelPulso = pulso.valor - mediana;
    if (!(alturaDelPulso > 0)) return null;
    // Ventanas de cada semicorchea: la 2.ª corchea puede ir de recta (0,5) a tresillo (0,67) o más; la 2.ª y 4.ª
    // semicorchea, de rectas (0,25 / 0,75) a tresillo de semicorchea (0,33 / 0,83).
    const VENTANAS = [null, [0.15, 0.4], [0.4, 0.72], [0.72, 0.92]];
    const pasos = [0, 0, 0, 0];
    const presentes = [true, false, false, false];
    for (let semicorchea = 1; semicorchea <= 3; semicorchea += 1) {
      const pico = picoEntre(VENTANAS[semicorchea][0] + pulso.posicion, VENTANAS[semicorchea][1] + pulso.posicion);
      presentes[semicorchea] = !pico.enElBorde && (pico.valor - mediana) / alturaDelPulso >= PRESENCIA_MINIMA_DE_UNA_SEMICORCHEA;
      pasos[semicorchea] = Math.round(((pico.posicion - pulso.posicion) * 4 - semicorchea) * 100) / 100;
    }
    // Lo que no se toca no se mide: sin 2.ª corchea, recta; sin la semicorchea, a medio camino de sus vecinas (en un shuffle
    // de corchea las semicorcheas casi no suenan, y si la banda las toca tienen que caer dentro del vaivén).
    if (!presentes[2]) pasos[2] = 0;
    if (!presentes[1]) pasos[1] = Math.round((pasos[2] / 2) * 100) / 100;
    if (!presentes[3]) pasos[3] = Math.round((pasos[2] / 2) * 100) / 100;
    return {
      pasos, presentes,
      corchea: Math.round(((2 + pasos[2]) / 4) * 1000) / 1000,
      nitidez: Math.round(Math.min(99, pulso.valor / mediana) * 100) / 100,
    };
  }

  function microtiempoDe(muestras, frecuencia, unoSegundos, bpm) {
    return microtiempoDelPerfil(perfilDelPulsoDe(muestras, frecuencia, unoSegundos, bpm));
  }

  /**
   * DÓNDE CANTA EL TEMA (2026-10-28, «la banda pisa la melodía»). Por ventana de notas, la nota que más suena con sus
   * armónicos (suma armónica sobre el espectro BLANQUEADO —sin la pendiente de la mezcla, que daría siempre los graves—,
   * fundamentales de 156 a 1.047 Hz: por debajo están el bajo y el bombo). Solo cuentan las ventanas donde esa nota
   * destaca (una voz, un solista); con un colchón de acordes o una pista sin melodía, ninguna nota gana y no se dice nada.
   * Devuelve { grave, central, aguda (notas MIDI: percentiles 20, 50 y 80), presencia (fracción de ventanas con melodía
   * clara) } o null si no hay melodía.
   */
  const NOTA_MAS_GRAVE_DE_LA_MELODIA = 51;   // Mi♭3, 156 Hz
  const NOTA_MAS_AGUDA_DE_LA_MELODIA = 84;   // Do6, 1.047 Hz
  const ARMONICOS_DE_LA_MELODIA = 5;
  const DESTAQUE_MINIMO_DE_LA_MELODIA = 1.6;   // la mejor nota frente a la media de las candidatas
  function consumidorDeMelodia(frecuenciaDeTrabajo) {
    const hzPorBin = frecuenciaDeTrabajo / VENTANA_DE_NOTAS;
    const binDe = (hz) => Math.round(hz / hzPorBin);
    const notas = [];
    for (let nota = NOTA_MAS_GRAVE_DE_LA_MELODIA; nota <= NOTA_MAS_AGUDA_DE_LA_MELODIA; nota += 1) {
      const hz = 440 * Math.pow(2, (nota - 69) / 12);
      // Cada armónico, su franja de ±media nota en bins (el máximo dentro: la nota puede ir desafinada o con vibrato).
      const armonicos = [];
      for (let armonico = 1; armonico <= ARMONICOS_DE_LA_MELODIA; armonico += 1) {
        armonicos.push({ desde: binDe(hz * armonico * Math.pow(2, -0.5 / 12)), hasta: binDe(hz * armonico * Math.pow(2, 0.5 / 12)), peso: Math.pow(0.8, armonico - 1) });
      }
      notas.push({ nota, armonicos });
    }
    const radioDelBlanqueo = (bin) => Math.max(3, Math.round(bin * 0.12));   // ± un sexto de octava, más o menos
    const elegidas = [];
    let ventanas = 0;
    /** La nota que más destaca en una ventana: { nota, destaque } (o null si todo calla). */
    function mejorDe(magnitudes) {
      const ultimo = Math.min(magnitudes.length - 1, binDe(5000));
      const logaritmica = new Float32Array(ultimo + 1);
      for (let bin = 1; bin <= ultimo; bin += 1) logaritmica[bin] = Math.log1p(1000 * magnitudes[bin]);
      // Sumas acumuladas: la media local de cada bin en O(1).
      const acumulada = new Float64Array(ultimo + 2);
      for (let bin = 1; bin <= ultimo; bin += 1) acumulada[bin + 1] = acumulada[bin] + logaritmica[bin];
      const blanqueada = new Float32Array(ultimo + 1);
      for (let bin = 2; bin <= ultimo; bin += 1) {
        const radio = radioDelBlanqueo(bin);
        const desde = Math.max(1, bin - radio);
        const hasta = Math.min(ultimo, bin + radio);
        blanqueada[bin] = Math.max(0, logaritmica[bin] - (acumulada[hasta + 1] - acumulada[desde]) / (hasta - desde + 1));
      }
      let mejor = null;
      let suma = 0;
      for (const candidata of notas) {
        let saliencia = 0;
        for (const armonico of candidata.armonicos) {
          let maximo = 0;
          for (let bin = armonico.desde; bin <= armonico.hasta && bin <= ultimo; bin += 1) if (blanqueada[bin] > maximo) maximo = blanqueada[bin];
          saliencia += armonico.peso * maximo;
        }
        suma += saliencia;
        if (!mejor || saliencia > mejor.saliencia) mejor = { nota: candidata.nota, saliencia };
      }
      const media = suma / notas.length;
      return mejor && media > 0 ? { nota: mejor.nota, destaque: Math.round((mejor.saliencia / media) * 100) / 100 } : null;
    }
    return {
      mejorDe,
      volcar(magnitudes) {
        ventanas += 1;
        const mejor = mejorDe(magnitudes);
        if (mejor && mejor.destaque >= DESTAQUE_MINIMO_DE_LA_MELODIA) elegidas.push(mejor.nota);
      },
      terminar() {
        if (elegidas.length < Math.max(3, ventanas * 0.2)) return null;
        const ordenadas = elegidas.slice().sort((a, b) => a - b);
        const percentil = (fraccion) => ordenadas[Math.min(ordenadas.length - 1, Math.floor(fraccion * ordenadas.length))];
        return { grave: percentil(0.2), central: percentil(0.5), aguda: percentil(0.8), presencia: Math.round((elegidas.length / ventanas) * 100) / 100 };
      },
    };
  }

  /**
   * ¿CANTA EL TEMA AHORA? (2026-10-28, el hueco que respira). La misma suma armónica de registroDe sobre UNA ventana de notas
   * (las últimas 8.192 muestras de trabajo, ~0,74 s): { nota (MIDI) , destaque (la mejor frente a la media; ≥ 1,6 = melodía
   * clara) } o null si no llega audio. Barata: una FFT; se llama cada cuarto de segundo.
   */
  function melodiaAhora(muestras, frecuencia) {
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    if (senal.length < VENTANA_DE_NOTAS) return null;
    const consumidor = consumidorDeMelodia(frecuenciaDeTrabajo);
    let ultima = null;
    for (const magnitudes of ventanasDelEspectro(senal.subarray(senal.length - VENTANA_DE_NOTAS), VENTANA_DE_NOTAS, VENTANA_DE_NOTAS)) ultima = consumidor.mejorDe(magnitudes);
    return ultima;
  }

  function registroDe(muestras, frecuencia) {
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    if (ultimaMelodia.senal !== senal) ultimaMelodia = { senal, melodia: recorrer(senal, VENTANA_DE_NOTAS, SALTO_DE_NOTAS, consumidorDeMelodia(frecuenciaDeTrabajo)) };
    return ultimaMelodia.melodia;
  }

  function correlacion(a, b) {
    const mediaA = a.reduce((suma, valor) => suma + valor, 0) / a.length;
    const mediaB = b.reduce((suma, valor) => suma + valor, 0) / b.length;
    let cruzada = 0; let cuadradosA = 0; let cuadradosB = 0;
    for (let i = 0; i < a.length; i += 1) {
      cruzada += (a[i] - mediaA) * (b[i] - mediaB);
      cuadradosA += (a[i] - mediaA) ** 2;
      cuadradosB += (b[i] - mediaB) ** 2;
    }
    return cruzada / Math.sqrt(cuadradosA * cuadradosB || 1);
  }

  /**
   * La tonalidad de un croma YA HECHO ({ medio, graves? }): la usa tonalidadDe y, con un croma acumulado entre medidas,
   * tocar encima para notar que el tema cambió de tono (09-10). Además de la mejor, `parecidoDe(tonica, menor)` dice cuánto
   * se parece a cualquier otra: para cambiar de tono, la nueva tiene que ganarle a la que ya suena por un margen.
   */
  function tonalidadDelCroma(croma, opciones) {
    const cromaMedio = croma.medio;
    const pesoGraves = opciones && Number.isFinite(opciones.pesoGraves) ? opciones.pesoGraves : PESO_DE_LOS_GRAVES_EN_LA_TONICA;
    const candidatos = [];
    for (let tonica = 0; tonica < 12; tonica += 1) {
      for (const [perfil, menor] of [[PERFIL_MAYOR, false], [PERFIL_MENOR, true]]) {
        const girado = perfil.map((_, clase) => perfil[(clase - tonica + 12) % 12]);
        const empujeGrave = pesoGraves && croma.graves ? pesoGraves * (croma.graves[tonica] - 1 / 12) : 0;
        candidatos.push({ tonica, menor, parecido: correlacion(cromaMedio, girado) + empujeGrave });
      }
    }
    const parecidos = new Map(candidatos.map((candidato) => [`${candidato.tonica}${candidato.menor ? 'm' : ''}`, candidato.parecido]));
    candidatos.sort((a, b) => b.parecido - a.parecido);
    const mejor = candidatos[0];
    // La CLARIDAD, contra la mejor tonalidad con OTRAS notas (09-10): la relativa (La menor ↔ Do mayor) son las mismas notas
    // y empatar con ella no es dudar de la tonalidad. Con los perfiles de Albrecht pasaba en lo más sencillo —Lam·Fa·Do·Sol
    // salía «dudoso»— y quien la usa (tocar encima, con imponerTono) ya elige entre las dos por la escala de la cara.
    const casaDeLasNotas = (candidato) => (candidato.menor ? (candidato.tonica + 3) % 12 : candidato.tonica);
    const rival = candidatos.find((candidato) => casaDeLasNotas(candidato) !== casaDeLasNotas(mejor));
    return {
      tonica: mejor.tonica,
      menor: mejor.menor,
      nombre: NOMBRES[mejor.tonica] + (mejor.menor ? 'm' : ''),
      claridad: Math.round((mejor.parecido - rival.parecido) * 1000) / 1000,
      afinacionCents: croma.afinacionCents,
      afinacionConfianza: croma.afinacionConfianza,
      croma: cromaMedio.map((valor) => Math.round(valor * 1000) / 1000),
      graves: croma.graves || null,
      parecidoDe: (tonica, menor) => parecidos.get(`${tonica}${menor ? 'm' : ''}`),
    };
  }

  /** { tonica: 0-11, menor, nombre ("Ebm"), claridad, croma, graves, parecidoDe } o null si no hay notas. `opciones.pesoGraves`: ver arriba. */
  function tonalidadDe(muestras, frecuencia, opciones) {
    const { senal, frecuencia: frecuenciaDeTrabajo } = bajarFrecuencia(muestras, frecuencia);
    const croma = cromaDe(senal, frecuenciaDeTrabajo);
    return croma ? tonalidadDelCroma(croma, opciones) : null;
  }

  /**
   * ¿TRAE GRAVES EL TEMA, AHORA? (2026-10-23, «pone lo que falta» y el relevo en los breaks de tocar encima). La
   * proporción de energía por debajo de 120 Hz (paso bajo de 4.º orden) en un trozo corto. Medida en las 146
   * referencias reales en tramos de 1 s: un tema con bombo y bajo da de −1 a −6 dB; en sus breaks cae de golpe a
   * −12…−50 (tech house, dnb líquido, EDM de festival, minimal, techno duro y psytrance: todos se ven); una voz
   * hablada o un violín, por debajo de −25. El bombo y el bajo casi siempre entran y salen juntos, así que no se
   * intentan separar (el vaivén del grave no los distinguía: el bajo rodante del psy lo aplana). Sin remuestreo:
   * son dos biquads sobre medio segundo, nada. Devuelve { nivelDb, proporcionDb } o null sin audio.
   */
  const CORTE_DE_LOS_GRAVES_HZ = 120;
  function gravesDe(muestras, frecuencia) {
    if (!muestras || muestras.length < frecuencia * 0.1) return null;
    const angulo = (2 * Math.PI * CORTE_DE_LOS_GRAVES_HZ) / frecuencia;
    const alfa = Math.sin(angulo) / (2 * Math.SQRT1_2);
    const coseno = Math.cos(angulo);
    const normal = 1 + alfa;
    const b0 = (1 - coseno) / 2 / normal; const b1 = (1 - coseno) / normal; const a1 = (-2 * coseno) / normal; const a2 = (1 - alfa) / normal;
    const memoria = [0, 0, 0, 0, 0, 0, 0, 0];   // dos etapas en cascada: x1, x2, y1, y2 de cada una
    let energia = 0;
    let energiaGrave = 0;
    for (let i = 0; i < muestras.length; i += 1) {
      let valor = muestras[i];
      energia += valor * valor;
      for (let etapa = 0; etapa < 8; etapa += 4) {
        const salida = b0 * valor + b1 * memoria[etapa] + b0 * memoria[etapa + 1] - a1 * memoria[etapa + 2] - a2 * memoria[etapa + 3];
        memoria[etapa + 1] = memoria[etapa]; memoria[etapa] = valor;
        memoria[etapa + 3] = memoria[etapa + 2]; memoria[etapa + 2] = salida;
        valor = salida;
      }
      energiaGrave += valor * valor;
    }
    return {
      nivelDb: 10 * Math.log10(energia / muestras.length + 1e-12),
      proporcionDb: 10 * Math.log10(energiaGrave / (energia + 1e-12) + 1e-12),
    };
  }

  // LA VOZ NO DICTA ACORDES (2026-11-06, el usuario: «a veces desafina bastante lo de tocar encima… puede ser que se
  // interfieran las voces»). Las notas del cantante entran en el croma como si fueran del acorde. La voz va casi siempre
  // al centro y guitarras y teclados abiertos: el LATERAL (izquierda − derecha) la cancela, y el grave del centro conserva
  // la raíz del bajo. Medido en 26 temas con cantante contra su instrumental (demucs) con la misma rejilla: el mono dicta
  // 116 de 183 compases con 27 acordes equivocados; el lateral, 124 con 24; y exigir que los dos COINCIDAN, 80 con 10.
  // Un acorde equivocado choca; uno de menos deja a la banda en lo suyo: se dicta solo lo que coincide. Sin lateral (un
  // tema mono: una bossa de los 50 a −75 dB) no hay segunda opinión y vale el mono, como antes.
  const LATERAL_MINIMO_DB = -30;
  const CORTE_DEL_GRAVE_HZ = 220;
  function pasaBajos(entrada, frecuencia, corteHz) {
    // Butterworth de 2.º orden (Q 0,707), forma directa I.
    const w = Math.tan((Math.PI * corteHz) / frecuencia); const norma = 1 / (1 + Math.SQRT2 * w + w * w);
    const b0 = w * w * norma; const b1 = 2 * b0; const a1 = 2 * (w * w - 1) * norma; const a2 = (1 - Math.SQRT2 * w + w * w) * norma;
    const salida = new Float32Array(entrada.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < entrada.length; i += 1) {
      const y = b0 * entrada[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = entrada[i]; y2 = y1; y1 = y; salida[i] = y;
    }
    return salida;
  }
  /** Como acordesPorCompas, con `lado` = (izquierda − derecha) / 2 de las mismas muestras. Sin lado útil, el del mono. */
  function acordesPorCompasConLado(muestras, lado, frecuencia, unoSegundos, bpm, margenMinimo = 0.08) {
    const delMono = acordesPorCompas(muestras, frecuencia, unoSegundos, bpm);
    if (!lado || lado.length !== muestras.length) return delMono;
    let energiaDelLado = 0, energiaDelCentro = 0;
    for (let i = 0; i < muestras.length; i += 1) { energiaDelLado += lado[i] * lado[i]; energiaDelCentro += muestras[i] * muestras[i]; }
    if (!(energiaDelCentro > 0) || 10 * Math.log10(energiaDelLado / energiaDelCentro + 1e-12) < LATERAL_MINIMO_DB) return delMono;
    const grave = pasaBajos(pasaBajos(muestras, frecuencia, CORTE_DEL_GRAVE_HZ), frecuencia, CORTE_DEL_GRAVE_HZ);
    const sinVoz = new Float32Array(muestras.length);
    for (let i = 0; i < muestras.length; i += 1) sinVoz[i] = lado[i] + grave[i];
    const delLado = acordesPorCompas(sinVoz, frecuencia, unoSegundos, bpm);
    return delMono.map((acorde, indice) => {
      const otro = delLado[indice];
      return acorde && otro && acorde.margen >= margenMinimo && otro.margen >= margenMinimo
        && acorde.raiz === otro.raiz && acorde.menor === otro.menor ? acorde : null;
    });
  }

  const OidoDelTema = { tempoDe, tonalidadDe, tonalidadDelCroma, primerUnoDe, acordesPorCompas, acordesPorCompasConLado, energiaPorCompas, perfilDelPulsoDe, microtiempoDelPerfil, microtiempoDe, registroDe, melodiaAhora, DESTAQUE_MINIMO_DE_LA_MELODIA, gravesDe, prepararPorPartes, NOMBRES };
  if (typeof window !== 'undefined') window.OidoDelTema = OidoDelTema;
  if (typeof module !== 'undefined' && module.exports) module.exports = OidoDelTema;
})();
