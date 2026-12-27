/**
 * ESCENARIO VISUAL — el visual de la portada de Ravero, en clave de pantalla de instrumento (2026-10-23).
 * ============================================================================
 * El usuario: «que sea mucho más moderna, sofisticada, más tecnológica, más visual». Antes eran tres
 * anillos lobulados y 26 puntitos orbitando: bonito, pero plano y sin pulso. Ahora, por capas:
 *
 *   rejilla polar  · círculos de puntos y marcas radiales, como un radar. Se pinta UNA vez en un lienzo
 *                    aparte (al cambiar de tamaño o de color) y por frame es un drawImage.
 *   onda de pulso  · un anillo nace en cada negra y tarda un compás en salir (el «túnel» de Ravero
 *                    Imagen); el del 1 del compás, más grueso.
 *   espectro radial· el analyser real en 64 agujas alrededor del anillo, espejadas para que la figura
 *                    sea simétrica (la «flor» de Ravero Imagen, con las barras de verdad).
 *   anillos        · los de antes, que hablan el idioma de la música (lóbulos = notas de la escala,
 *                    fase macro, emoción): ahora con brillo aditivo.
 *   arcos de HUD   · tres arcos con marcas que giran en tempo, cada uno a su velocidad.
 *   chispas        · un estallido en cada negra, más grande con el bombo (las «partículas» de Imagen).
 *
 * COSTE: nada de shadowBlur ni filtros (cuestan por píxel). El brillo es el truco barato: el mismo trazo
 * dos veces, ancho y tenue + fino y vivo, con composición 'lighter'. Chispas topadas a 140. Sigue al
 * ritmo de 30 fps que ya marca simple-mode.js. Solo LEE el analyser y el reloj del transporte.
 * Namespace único: window.EscenarioVisual = { dibujar, activo }. Con activo = false vuelve el dibujo de antes.
 */
(function () {
  'use strict';

  const AGUJAS = 64;               // 32 bandas espejadas
  const TOPE_CHISPAS = 140;
  const PASOS_POR_NEGRA = 4;

  let rejillaLienzo = null, rejillaClave = '';
  const bandasSuaves = new Float32Array(AGUJAS / 2);
  let ondasDePulso = [];           // { nacidoS, fuerza }
  let chispas = [];                // { x, y, vx, vy, vida, tono, tamano }
  let ultimaNegra = -1;
  let ultimoTiempoS = 0;

  // Bandas con reparto logarítmico: el oído (y la vista) piensan en octavas, no en hercios. Con un
  // reparto lineal, 28 de las 32 agujas serían agudos casi vacíos.
  function leerBandas(frecuencias) {
    const mitad = AGUJAS / 2;
    if (!frecuencias || !frecuencias.length) {
      for (let banda = 0; banda < mitad; banda++) bandasSuaves[banda] *= 0.9;
      return;
    }
    const util = Math.floor(frecuencias.length * 0.7);   // lo más alto del espectro casi nunca suena
    for (let banda = 0; banda < mitad; banda++) {
      const desde = Math.floor(Math.pow(util, banda / mitad));
      const hasta = Math.max(desde + 1, Math.floor(Math.pow(util, (banda + 1) / mitad)));
      let suma = 0, cuenta = 0;
      for (let indice = desde; indice < hasta && indice < frecuencias.length; indice++) { suma += frecuencias[indice]; cuenta++; }
      // Media de la banda, no su máximo, y una curva que aplasta el fondo: con el máximo lineal, una
      // nana y un drop ponían TODAS las agujas a tope (los bytes del analyser ya vienen en dB).
      // Los agudos llegan más flojos: un realce suave para que la flor no se quede coja por arriba.
      const crudo = cuenta ? suma / (cuenta * 255) : 0;
      const objetivo = Math.min(1, Math.pow(Math.max(0, crudo - 0.25) / 0.75, 1.6) * (1 + banda / mitad * 0.2));
      // Sube rápido (el golpe se ve), baja despacio (no parpadea).
      bandasSuaves[banda] += (objetivo - bandasSuaves[banda]) * (objetivo > bandasSuaves[banda] ? 0.55 : 0.14);
    }
  }
  const graves = () => (bandasSuaves[1] + bandasSuaves[2] + bandasSuaves[3]) / 3;

  function asegurarRejilla(ancho, alto, centroX, centroY, radioBase, tono) {
    const clave = `${Math.round(ancho)}x${Math.round(alto)}|${Math.round(radioBase)}|${Math.round(tono / 12)}`;
    if (rejillaLienzo && clave === rejillaClave) return rejillaLienzo;
    rejillaClave = clave;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    rejillaLienzo = rejillaLienzo || document.createElement('canvas');
    rejillaLienzo.width = Math.max(1, Math.round(ancho * dpr));
    rejillaLienzo.height = Math.max(1, Math.round(alto * dpr));
    const lienzo = rejillaLienzo.getContext('2d');
    lienzo.setTransform(dpr, 0, 0, dpr, 0, 0);
    lienzo.clearRect(0, 0, ancho, alto);

    // Trama de puntos de fondo, que se apaga lejos del centro: textura de pantalla, no ruido.
    const separacion = 22;
    const alcance = Math.hypot(ancho, alto) * 0.55;
    for (let y = separacion / 2; y < alto; y += separacion) {
      for (let x = separacion / 2; x < ancho; x += separacion) {
        const cercania = 1 - Math.min(1, Math.hypot(x - centroX, y - centroY) / alcance);
        if (cercania <= 0.05) continue;
        lienzo.fillStyle = `hsla(${tono}, 60%, 70%, ${0.07 * cercania})`;
        lienzo.fillRect(x, y, 1, 1);
      }
    }
    // Círculos de radar, punteados, y marcas radiales cada 15°.
    lienzo.lineWidth = 1;
    lienzo.setLineDash([2, 6]);
    for (let anillo = 1; anillo <= 4; anillo++) {
      lienzo.strokeStyle = `hsla(${tono}, 55%, 70%, ${0.11 - anillo * 0.018})`;
      lienzo.beginPath();
      lienzo.arc(centroX, centroY, radioBase * (0.55 + anillo * 0.62), 0, Math.PI * 2);
      lienzo.stroke();
    }
    lienzo.setLineDash([]);
    for (let marca = 0; marca < 24; marca++) {
      const angulo = (marca / 24) * Math.PI * 2;
      const larga = marca % 6 === 0;
      const radioDentro = radioBase * (larga ? 2.55 : 2.7), radioFuera = radioBase * 2.85;
      lienzo.strokeStyle = `hsla(${tono}, 60%, 75%, ${larga ? 0.22 : 0.1})`;
      lienzo.beginPath();
      lienzo.moveTo(centroX + Math.cos(angulo) * radioDentro, centroY + Math.sin(angulo) * radioDentro);
      lienzo.lineTo(centroX + Math.cos(angulo) * radioFuera, centroY + Math.sin(angulo) * radioFuera);
      lienzo.stroke();
    }
    // Cruz fina de mira por el centro.
    lienzo.strokeStyle = `hsla(${tono}, 50%, 70%, 0.06)`;
    lienzo.beginPath();
    lienzo.moveTo(centroX - radioBase * 3.2, centroY); lienzo.lineTo(centroX + radioBase * 3.2, centroY);
    lienzo.moveTo(centroX, centroY - radioBase * 3.2); lienzo.lineTo(centroX, centroY + radioBase * 3.2);
    lienzo.stroke();
    return rejillaLienzo;
  }

  // El reloj del transporte dice en qué negra estamos: cada negra nueva es un pulso.
  function detectarPulso(tiempoS, centroX, centroY, radioBase, tono, tono2) {
    const st = window.state || {};
    if (!st.playing) { ultimaNegra = -1; return; }
    // El paso que SE OYE, no el último programado (que va hasta ~0,8 s por delante con el colchón adaptativo).
    const paso = window.ColchonAdaptativo ? window.ColchonAdaptativo.pasoQueSuena() : Math.max(0, Number(st.playbackStepCounter) || 0);
    const negra = Math.floor(paso / PASOS_POR_NEGRA);
    if (negra === ultimaNegra) return;
    const esPrimeraDelCompas = (paso % ((Number(window.STEPS) || 16))) < PASOS_POR_NEGRA;
    ultimaNegra = negra;
    const fuerzaGrave = graves();
    ondasDePulso.push({ nacidoS: tiempoS, fuerza: (esPrimeraDelCompas ? 1 : 0.55) * (0.5 + fuerzaGrave) });
    if (ondasDePulso.length > 12) ondasDePulso = ondasDePulso.slice(-12);
    const cuantas = Math.round((esPrimeraDelCompas ? 14 : 6) * (0.4 + fuerzaGrave * 1.4));
    for (let indice = 0; indice < cuantas && chispas.length < TOPE_CHISPAS; indice++) {
      const angulo = Math.random() * Math.PI * 2;
      const velocidad = radioBase * (0.012 + Math.random() * 0.02) * (0.7 + fuerzaGrave);
      chispas.push({
        x: centroX + Math.cos(angulo) * radioBase * 1.05,
        y: centroY + Math.sin(angulo) * radioBase * 1.05,
        vx: Math.cos(angulo) * velocidad, vy: Math.sin(angulo) * velocidad,
        vida: 1, tono: Math.random() < 0.5 ? tono : tono2, tamano: 0.8 + Math.random() * 1.6,
      });
    }
  }

  // Trazo con brillo sin shadowBlur: ancho y tenue debajo, fino y vivo encima.
  function trazoConBrillo(ctx, color, colorBrillo, grosor) {
    ctx.strokeStyle = colorBrillo; ctx.lineWidth = grosor * 4; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = grosor; ctx.stroke();
  }

  function dibujar(ctx, ancho, alto, tiempoS, entrada) {
    const { centroX, centroY, radioBase, tono, tono2, sat, idioma, energia, frecuencias, giroEnTempo } = entrada;
    const radioRejilla = entrada.radioRejilla || radioBase;
    const pasoS = ultimoTiempoS ? Math.min(0.1, Math.max(0, tiempoS - ultimoTiempoS)) : 0.033;
    ultimoTiempoS = tiempoS;
    leerBandas(frecuencias);
    detectarPulso(tiempoS, centroX, centroY, radioBase, tono, tono2);

    // 1 · Rejilla de radar (cacheada).
    const rejilla = asegurarRejilla(ancho, alto, centroX, centroY, radioRejilla, tono);
    ctx.drawImage(rejilla, 0, 0, ancho, alto);

    // 2 · Halo del núcleo: late con el grave.
    const fuerzaGrave = graves();
    const halo = ctx.createRadialGradient(centroX, centroY, 0, centroX, centroY, radioBase * (1.6 + fuerzaGrave * 0.8));
    halo.addColorStop(0, `hsla(${tono}, ${sat}%, 60%, ${0.10 + energia * 0.16})`);
    halo.addColorStop(0.55, `hsla(${tono2}, ${sat}%, 50%, ${0.04 + energia * 0.06})`);
    halo.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(centroX - radioBase * 3, centroY - radioBase * 3, radioBase * 6, radioBase * 6);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    // 3 · Ondas de pulso: nacen en el anillo y salen en un compás.
    const st = window.state || {};
    const segundosPorCompas = 240 / Math.max(40, Math.min(220, Number(st.bpm) || 120));
    ondasDePulso = ondasDePulso.filter((onda) => tiempoS - onda.nacidoS < segundosPorCompas);
    for (const onda of ondasDePulso) {
      const avance = (tiempoS - onda.nacidoS) / segundosPorCompas;
      const radio = radioBase * (1 + avance * avance * 2.2);
      ctx.beginPath();
      ctx.arc(centroX, centroY, radio, 0, Math.PI * 2);
      ctx.strokeStyle = `hsla(${tono2}, ${sat}%, 70%, ${(1 - avance) * 0.45 * onda.fuerza})`;
      ctx.lineWidth = Math.max(0.6, (1 - avance) * 3 * onda.fuerza);
      ctx.stroke();
    }

    // 4 · Espectro radial: 64 agujas espejadas, ancladas fuera del anillo principal.
    const mitad = AGUJAS / 2;
    const largoMaximo = radioBase * 0.7;
    const radioInterior = radioBase * 1.08;
    const giroLento = giroEnTempo * 0.12;
    for (let aguja = 0; aguja < AGUJAS; aguja++) {
      const banda = aguja < mitad ? aguja : AGUJAS - 1 - aguja;
      const fuerza = bandasSuaves[banda];
      const angulo = -Math.PI / 2 + giroLento + (aguja / AGUJAS) * Math.PI * 2;
      const largo = 2 + fuerza * largoMaximo;
      const coseno = Math.cos(angulo), seno = Math.sin(angulo);
      ctx.beginPath();
      ctx.moveTo(centroX + coseno * radioInterior, centroY + seno * radioInterior);
      ctx.lineTo(centroX + coseno * (radioInterior + largo), centroY + seno * (radioInterior + largo));
      const tonoAguja = tono + ((tono2 - tono + 540) % 360 - 180) * (banda / mitad);
      trazoConBrillo(ctx,
        `hsla(${tonoAguja}, ${sat}%, ${62 + fuerza * 22}%, ${0.35 + fuerza * 0.6})`,
        `hsla(${tonoAguja}, ${sat}%, 55%, ${0.04 + fuerza * 0.1})`,
        Math.max(1.2, radioBase * 0.022));
      // La punta: un punto que marca el pico, como un medidor.
      if (fuerza > 0.12) {
        ctx.fillStyle = `hsla(${tonoAguja}, 90%, 85%, ${fuerza})`;
        ctx.fillRect(centroX + coseno * (radioInterior + largo + 4) - 1, centroY + seno * (radioInterior + largo + 4) - 1, 2, 2);
      }
    }

    // 5 · Los anillos que hablan el idioma de la música (lóbulos = notas de la escala).
    for (let anillo = 0; anillo < idioma.anillos; anillo++) {
      ctx.beginPath();
      const puntos = 120;
      const lobulos = idioma.lobulos + anillo * 2;
      const escala = anillo === 0 ? 1 : 1 - anillo * 0.17;   // hacia DENTRO: el espectro vive fuera
      for (let punto = 0; punto <= puntos; punto++) {
        const angulo = (punto / puntos) * Math.PI * 2 + giroEnTempo * (anillo % 2 ? -0.5 : 1);
        const onda = Math.sin(angulo * lobulos + tiempoS * (0.4 + anillo * 0.25) * idioma.nervio)
          * Math.sin(angulo * 2 - tiempoS * 0.6 * idioma.nervio);
        const radio = radioBase * escala + onda * radioBase * 0.16 * (0.4 + energia);
        const x = centroX + Math.cos(angulo) * radio;
        const y = centroY + Math.sin(angulo) * radio;
        if (punto === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const tonoAnillo = anillo % 2 ? tono2 : tono;
      trazoConBrillo(ctx,
        `hsla(${tonoAnillo}, ${sat}%, ${78 - anillo * 8}%, ${0.75 - anillo * 0.13})`,
        `hsla(${tonoAnillo}, ${sat}%, 55%, ${0.09 - anillo * 0.015})`,
        anillo === 0 ? 1.6 : 1);
    }

    // 6 · Arcos de HUD: giran en tempo a velocidades 1, −½ y ⅓, y se alargan con la energía.
    const ARCOS = [[1.62, 1, 0.9], [1.82, -0.5, 0.55], [2.38, 0.33, 0.35]];
    ARCOS.forEach(([factorRadio, velocidad, tramo], indiceArco) => {
      const radio = radioBase * factorRadio;
      const inicio = giroEnTempo * velocidad * 0.5 + indiceArco * 2.1;
      const largoArco = tramo * (0.6 + energia * 0.8);
      for (let copia = 0; copia < 2; copia++) {
        const desde = inicio + copia * Math.PI;
        ctx.beginPath();
        ctx.arc(centroX, centroY, radio, desde, desde + largoArco);
        trazoConBrillo(ctx,
          `hsla(${indiceArco === 1 ? tono2 : tono}, ${sat}%, 75%, ${0.55 - indiceArco * 0.12})`,
          `hsla(${indiceArco === 1 ? tono2 : tono}, ${sat}%, 55%, 0.05)`,
          indiceArco === 0 ? 2 : 1.2);
        // Remate en la punta del arco: una marca radial corta.
        const punta = desde + largoArco;
        ctx.beginPath();
        ctx.moveTo(centroX + Math.cos(punta) * (radio - 5), centroY + Math.sin(punta) * (radio - 5));
        ctx.lineTo(centroX + Math.cos(punta) * (radio + 5), centroY + Math.sin(punta) * (radio + 5));
        ctx.strokeStyle = `hsla(${tono}, 80%, 85%, 0.6)`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });

    // 7 · Chispas del pulso.
    const frenado = Math.pow(0.97, pasoS * 30);
    for (const chispa of chispas) {
      chispa.x += chispa.vx * pasoS * 30;
      chispa.y += chispa.vy * pasoS * 30;
      chispa.vx *= frenado; chispa.vy *= frenado;
      chispa.vida -= pasoS * 0.9;
      if (chispa.vida <= 0) continue;
      ctx.fillStyle = `hsla(${chispa.tono}, 95%, 75%, ${chispa.vida * 0.9})`;
      ctx.beginPath();
      ctx.arc(chispa.x, chispa.y, chispa.tamano, 0, Math.PI * 2);
      ctx.fill();
    }
    chispas = chispas.filter((chispa) => chispa.vida > 0);

    // 8 · Núcleo: un punto vivo que crece con el grave.
    ctx.beginPath();
    ctx.arc(centroX, centroY, 2 + fuerzaGrave * radioBase * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = `hsla(${tono}, 90%, 88%, ${0.5 + fuerzaGrave * 0.5})`;
    ctx.fill();
    ctx.restore();
  }

  window.EscenarioVisual = { dibujar, activo: true };
})();
