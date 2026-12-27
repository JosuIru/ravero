/**
 * EL DIBUJO DEL PINBALL DE LA TORRE (partido de pinball.js el 2026-11-10, al pasar de 1.300 líneas).
 * Aquí solo se pinta: la mesa con sus elementos, las vías, la rampa, las bolas, el fondo de cada mesa,
 * el decorado de cada cara y el minimapa de la torre. No decide nada del juego: lo que necesita saber
 * (en qué planta se está, las bolas, las palas, la frase de los pasillos…) lo lee por `vista`, el objeto
 * que le pasa pinball.js. Lo único que escribe es `vista.transformacion = null` al acabar de pintar un
 * cambio de cara. Las mesas y sus medidas vienen de pinball-mesas.js.
 */
(function () {
  'use strict';
  const { color } = JuegosRavero;
  const {
    ANCHO, ALTO, TECHO, MEDIA_BOCA, FONDO_DE_BOCA, RADIO_DE_BOLA, RADIO_DE_HOYO, RADIO_DE_DIANA, GROSOR_DE_PALA, MS_DE_SAQUE, MS_DE_HOYO,
    MS_DE_DESLIZAMIENTO, MS_PARA_RECORRER_EL_CARRIL, MS_DE_TRANSFORMACION, Y_DEL_SALVABOLAS, MEDIO_ANCHO_DEL_SALVABOLAS, LARGO_DE_RAIL,
    DIANAS_POR_MESA, DESTINO_DEL_HOYO, MESAS, ULTIMA_MESA, ESTRELLAS,
  } = PinballMesas;

  function crear(vista) {
    function dibujar(pincel, latido, estaPartida) {
      const tema = estaPartida.tema;
      const fondo = pincel.createLinearGradient(0, 0, 0, ALTO);
      fondo.addColorStop(0, tema.suelo[0]); fondo.addColorStop(1, tema.suelo[1]);
      pincel.fillStyle = fondo; pincel.fillRect(0, 0, ANCHO, ALTO);
      const ahoraMs = estaPartida.ahora();
      const avance = vista.deslizamiento ? Math.min(1, Math.max(0, (ahoraMs - vista.deslizamiento.inicioMs) / MS_DE_DESLIZAMIENTO)) : 1;
      if (vista.deslizamiento && avance < 1) {
        const suave = (1 - Math.cos(Math.PI * avance)) / 2, recorrido = ALTO * suave * vista.deslizamiento.direccion;
        pincel.save(); pincel.translate(0, recorrido); dibujarMesa(pincel, vista.deslizamiento.desde, latido, tema, false); pincel.restore();
        pincel.save(); pincel.translate(0, recorrido - ALTO * vista.deslizamiento.direccion); dibujarMesa(pincel, vista.planta, latido, tema, false); pincel.restore();
      } else {
        const conBola = estaPartida.fase === 'jugando' || estaPartida.fase === 'pausa';
        if (vista.transformacion && ahoraMs - vista.transformacion.inicioMs >= MS_DE_TRANSFORMACION) vista.transformacion = null;
        if (!vista.transformacion) dibujarMesa(pincel, vista.planta, latido, tema, conBola);
        else {
          // La cara vieja debajo y la nueva dentro de un círculo que crece desde donde se provocó el cambio.
          const caraNueva = MESAS[vista.planta].cara, avanceDelCambio = Math.max(0, (ahoraMs - vista.transformacion.inicioMs) / MS_DE_TRANSFORMACION);
          const radio = 30 + Math.pow(avanceDelCambio, 0.7) * 1000;
          vista.ponerCara(vista.planta, vista.transformacion.desde); dibujarMesa(pincel, vista.planta, latido, tema, false); vista.ponerCara(vista.planta, caraNueva);
          pincel.save();
          pincel.beginPath(); pincel.arc(vista.transformacion.x, vista.transformacion.y, radio, 0, Math.PI * 2); pincel.clip();
          pincel.fillStyle = fondo; pincel.fillRect(0, 0, ANCHO, ALTO);
          dibujarMesa(pincel, vista.planta, latido, tema, conBola);
          pincel.restore();
          pincel.globalAlpha = 1 - avanceDelCambio; pincel.strokeStyle = tema.moneda; pincel.lineWidth = 7;
          pincel.beginPath(); pincel.arc(vista.transformacion.x, vista.transformacion.y, radio, 0, Math.PI * 2); pincel.stroke();
          pincel.globalAlpha = 1;
        }
      }
      if (vista.drop.activo) {
        // El drop: la mesa a oscuras y el ×3 latiendo.
        pincel.fillStyle = 'rgba(0, 0, 0, 0.3)'; pincel.fillRect(0, 0, ANCHO, ALTO);
        pincel.globalAlpha = 0.3 + 0.25 * latido; pincel.fillStyle = tema.moneda; pincel.font = '900 130px system-ui'; pincel.textAlign = 'center';
        pincel.fillText('×3', ANCHO / 2, 480);
        pincel.globalAlpha = 1;
      }
      dibujarTorre(pincel);
    }

    // ── EL DIBUJO ───────────────────────────────────────────────────────────────────────────────────
    function dibujarMesa(pincel, indice, latido, tema, conBola) {
      const mesa = MESAS[indice], ahoraMs = vista.partida.ahora();
      const abierta = vista.rampaAbierta(indice);
      dibujarFondoDeMesa(pincel, indice, latido);
      dibujarDecoradoDeCara(pincel, indice, latido, tema, ahoraMs);
      dibujarRampa(pincel, indice, abierta, ahoraMs);

      // Paredes.
      pincel.strokeStyle = mesa.completa ? mesa.tono : tema.linea; pincel.lineWidth = 4; pincel.lineCap = 'round';
      pincel.globalAlpha = mesa.completa ? 0.95 : 0.7;
      pincel.beginPath();
      for (const pared of mesa.paredes) { pincel.moveTo(pared.ax, pared.ay); pincel.lineTo(pared.bx, pared.by); }
      pincel.stroke();
      pincel.globalAlpha = 1;

      // La rampa: cerrada, una barra con lo que falta; abierta, una flecha que late hacia la mesa de arriba.
      const destinoDeLaRampa = indice === ULTIMA_MESA ? '⭐ azotea' : `${MESAS[indice + 1].icono}`;
      pincel.font = '700 14px system-ui'; pincel.textAlign = 'center';
      if (abierta) {
        pincel.fillStyle = tema.moneda;
        pincel.fillText(`⬆ ${destinoDeLaRampa}`, mesa.boca, TECHO + 36);
      } else {
        pincel.strokeStyle = tema.peligro || '#ff5a6e'; pincel.lineWidth = 5;
        pincel.beginPath(); pincel.moveTo(mesa.puerta.ax, mesa.puerta.ay); pincel.lineTo(mesa.puerta.bx, mesa.puerta.by); pincel.stroke();
        pincel.fillStyle = color('--tenue');
        pincel.fillText(`🔒 azotea: torre ${vista.mesasCompletas()}/${MESAS.length}`, mesa.boca, TECHO + 36);
      }

      // El desagüe: adónde se cae.
      pincel.fillStyle = color('--tenue'); pincel.font = '700 13px system-ui';
      pincel.fillText(indice > 0 ? `⬇ ${MESAS[indice - 1].icono}` : '⬇ fuera', ANCHO / 2, ALTO - 12);

      // El agujero: un pozo con el icono de la mesa a la que lleva.
      const hoyo = mesa.hoyo, dormido = indice === vista.planta && ahoraMs < vista.hoyoDormidoHastaMs;
      const pozo = pincel.createRadialGradient(hoyo.x, hoyo.y, 2, hoyo.x, hoyo.y, RADIO_DE_HOYO);
      pozo.addColorStop(0, '#000000'); pozo.addColorStop(1, MESAS[DESTINO_DEL_HOYO[indice]].tono);
      pincel.globalAlpha = dormido ? 0.35 : 0.9; pincel.fillStyle = pozo;
      pincel.beginPath(); pincel.arc(hoyo.x, hoyo.y, RADIO_DE_HOYO + 2 * latido, 0, Math.PI * 2); pincel.fill();
      pincel.globalAlpha = 1; pincel.font = '13px system-ui';
      // Vacío, el agujero se queda la bola (candado); con su bola presa dentro, es el atajo a la mesa del icono.
      pincel.fillText(mesa.presa ? MESAS[DESTINO_DEL_HOYO[indice]].icono : '🔒', hoyo.x, hoyo.y + RADIO_DE_HOYO + 16);
      if (mesa.presa) {
        pincel.fillStyle = tema.jugador; pincel.beginPath(); pincel.arc(hoyo.x, hoyo.y, RADIO_DE_BOLA - 1, 0, Math.PI * 2); pincel.fill();
        pincel.strokeStyle = tema.moneda; pincel.lineWidth = 3; pincel.beginPath(); pincel.arc(hoyo.x, hoyo.y, RADIO_DE_HOYO + 4, 0, Math.PI * 2); pincel.stroke();
      }
      // El DROP: encendido si está cargado.
      const drop = mesa.drop, dropListo = vista.drop.listo;
      pincel.globalAlpha = dropListo ? 0.7 + 0.3 * latido : 0.25 + 0.6 * drop.brillo; pincel.fillStyle = dropListo ? tema.moneda : mesa.tono;
      pincel.beginPath(); pincel.roundRect(drop.x - 26, drop.y - 9, 52, 18, 9); pincel.fill();
      pincel.globalAlpha = dropListo ? 1 : 0.5; pincel.fillStyle = tema.suelo[1]; pincel.font = '800 11px system-ui'; pincel.fillText('DROP', drop.x, drop.y + 4);
      pincel.globalAlpha = 1;

      // Los pasillos de la frase: numerados en su orden; el que toca late, los hechos se quedan encendidos.
      mesa.pasillos.forEach((pasillo, indiceDePasillo) => {
        const puesto = vista.frase ? vista.frase.orden.indexOf(indiceDePasillo) : indiceDePasillo;
        const hecho = Boolean(vista.frase) && puesto < vista.frase.hechas, elQueToca = Boolean(vista.frase) && puesto === vista.frase.hechas;
        pincel.globalAlpha = hecho ? 0.95 : elQueToca ? 0.55 + 0.4 * latido : 0.3 + 0.6 * pasillo.brillo;
        pincel.fillStyle = hecho || elQueToca || pasillo.brillo > 0.1 ? tema.moneda : mesa.tono;
        pincel.beginPath(); pincel.roundRect(pasillo.x - 16, pasillo.y - 4, 32, 8, 4); pincel.fill();
        pincel.font = '700 14px system-ui'; pincel.fillText(String(puesto + 1), pasillo.x, pasillo.y + 26);
      });
      // Las luces del carril del bajo: las de esta pasada, encendidas.
      for (const luz of mesa.luces) {
        const enLaPasada = ahoraMs - luz.pasadaMs < MS_PARA_RECORRER_EL_CARRIL;
        pincel.globalAlpha = enLaPasada ? 0.95 : 0.3 + 0.2 * latido; pincel.fillStyle = enLaPasada ? tema.moneda : mesa.tono;
        pincel.beginPath(); pincel.moveTo(luz.x, luz.y - 9); pincel.lineTo(luz.x + 11, luz.y + 6); pincel.lineTo(luz.x - 11, luz.y + 6); pincel.closePath(); pincel.fill();
      }
      pincel.globalAlpha = 1;
      if (mesa.molinete) {
        const molinete = mesa.molinete, anchoVisto = Math.cos(molinete.giro);
        pincel.strokeStyle = tema.linea; pincel.lineWidth = 2;
        pincel.beginPath(); pincel.moveTo(molinete.x - molinete.medioAncho, molinete.y); pincel.lineTo(molinete.x + molinete.medioAncho, molinete.y); pincel.stroke();
        pincel.fillStyle = molinete.brillo > 0.1 ? tema.moneda : mesa.tono; pincel.globalAlpha = 0.6 + 0.4 * molinete.brillo;
        pincel.fillRect(molinete.x - molinete.medioAncho + 6, molinete.y - 11 * Math.abs(anchoVisto) - 1, molinete.medioAncho * 2 - 12, 22 * Math.abs(anchoVisto) + 2);
        pincel.globalAlpha = 1;
      }

      // Hondas: el lado que patea.
      for (const honda of mesa.hondas) {
        pincel.strokeStyle = honda.brillo > 0.1 ? tema.moneda : mesa.tono; pincel.lineWidth = 4 + 5 * honda.brillo;
        pincel.beginPath(); pincel.moveTo(honda.ax, honda.ay); pincel.lineTo(honda.bx, honda.by); pincel.stroke();
      }
      // Postes.
      pincel.fillStyle = tema.linea;
      for (const poste of mesa.postes) { pincel.beginPath(); pincel.arc(poste.x, poste.y, poste.radio, 0, Math.PI * 2); pincel.fill(); }
      // Parachoques: laten con el pulso y saltan al golpe.
      const iman = indice === vista.planta ? vista.iman : null;
      for (const parachoques of mesa.parachoques) {
        const radio = parachoques.radio + 2 * latido + 6 * Math.min(1, parachoques.brillo);
        if (iman && parachoques === iman.parachoques) {
          // El imán: un aro que se va cerrando mientras se recarga y, activo, ondas que se encogen hacia él.
          pincel.strokeStyle = tema.moneda; pincel.lineWidth = 3; pincel.globalAlpha = iman.carga >= 1 ? 0.5 + 0.4 * latido : 0.35;
          pincel.beginPath(); pincel.arc(parachoques.x, parachoques.y, radio + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * iman.carga); pincel.stroke();
          if (iman.activo) for (let onda = 0; onda < 3; onda += 1) { pincel.globalAlpha = 0.5 - onda * 0.13; pincel.beginPath(); pincel.arc(parachoques.x, parachoques.y, radio + 22 + onda * 26 - (ahoraMs / 6) % 26, 0, Math.PI * 2); pincel.stroke(); }
        }
        // En la batería, un aro que se cierra sobre el parachoques y llega justo en el pulso: ahí vale doble.
        if (mesa.capa === 'bateria') { pincel.globalAlpha = 0.5 * latido; pincel.strokeStyle = tema.moneda; pincel.lineWidth = 2; pincel.beginPath(); pincel.arc(parachoques.x, parachoques.y, radio + 8 + 22 * (1 - latido), 0, Math.PI * 2); pincel.stroke(); }
        pincel.globalAlpha = Math.min(1, 0.25 + 0.5 * parachoques.brillo); pincel.fillStyle = mesa.tono;
        pincel.beginPath(); pincel.arc(parachoques.x, parachoques.y, radio + 6, 0, Math.PI * 2); pincel.fill();
        pincel.globalAlpha = 1; pincel.fillStyle = parachoques.brillo > 0.15 ? tema.moneda : mesa.tono;
        pincel.beginPath(); pincel.arc(parachoques.x, parachoques.y, radio, 0, Math.PI * 2); pincel.fill();
        pincel.fillStyle = tema.suelo[1];
        pincel.beginPath(); pincel.arc(parachoques.x, parachoques.y, radio * 0.55, 0, Math.PI * 2); pincel.fill();
      }
      // Dianas: apagadas, un aro; encendidas, llenas.
      mesa.dianas.forEach((diana, indiceDeDiana) => {
        const encendida = mesa.encendidas.has(indiceDeDiana);
        pincel.lineWidth = 3; pincel.strokeStyle = tema.moneda; pincel.fillStyle = tema.moneda;
        pincel.globalAlpha = encendida ? 0.9 : 0.25 + 0.25 * latido + 0.5 * diana.brillo;
        pincel.beginPath();
        // Las teclas de la armonía: en pie, un bloque; caídas, su hueco iluminado en el suelo.
        if (mesa.caen) pincel.roundRect(diana.x - 19, diana.y - (encendida ? 5 : 13), 38, encendida ? 10 : 26, 5);
        else pincel.arc(diana.x, diana.y, RADIO_DE_DIANA + 3 * diana.brillo, 0, Math.PI * 2);
        pincel.fill();
        if (!encendida) { pincel.globalAlpha = 0.9; pincel.stroke(); }
        pincel.globalAlpha = 1;
      });

      // Palas.
      pincel.strokeStyle = tema.acento; pincel.lineWidth = GROSOR_DE_PALA * 2; pincel.lineCap = 'round';
      for (const pala of mesa.todasLasPalas) {
        const punta = vista.puntaDe(pala);
        pincel.lineWidth = GROSOR_DE_PALA * 2;
        pincel.strokeStyle = pala.brillo > 0.15 ? tema.moneda : tema.acento;   // el palazo al pulso la enciende
        pincel.beginPath(); pincel.moveTo(pala.x, pala.y); pincel.lineTo(punta.x, punta.y); pincel.stroke();
      }

      dibujarVias(pincel, indice, tema, ahoraMs, latido);

      // El salvabolas: una barra encendida entre las palas mientras dura (parpadea al acabarse).
      if (indice === vista.planta && ahoraMs < vista.salvabolasHastaMs) {
        const queda = vista.salvabolasHastaMs - ahoraMs;
        pincel.globalAlpha = queda < 800 ? 0.3 + 0.5 * Math.abs(Math.sin(ahoraMs / 60)) : 0.85;
        pincel.strokeStyle = tema.moneda; pincel.lineWidth = 5;
        pincel.beginPath(); pincel.moveTo(ANCHO / 2 - MEDIO_ANCHO_DEL_SALVABOLAS + 8, Y_DEL_SALVABOLAS); pincel.lineTo(ANCHO / 2 + MEDIO_ANCHO_DEL_SALVABOLAS - 8, Y_DEL_SALVABOLAS); pincel.stroke();
        pincel.globalAlpha = 1;
      }

      if (!conBola) return;
      // La bola: en el saque, un aro que se cierra sobre ella; en el agujero, se encoge.
      if (vista.modo === 'azotea') return;
      for (const unaBola of vista.bolas) dibujarBola(pincel, unaBola, mesa, tema, ahoraMs);
    }
    // LAS VÍAS: dos raíles con el suelo hueco (lo de debajo se sigue viendo), flechas que corren hacia
    // donde lleva, un arco en la entrada y un rombo en el cruce.
    function dibujarVias(pincel, indice, tema, ahoraMs, latido) {
      const mesa = MESAS[indice];
      pincel.lineCap = 'round'; pincel.lineJoin = 'round';
      for (const via of mesa.vias) {
        if (!via.camino) { via.camino = new Path2D(); via.puntos.forEach((punto, puesto) => (puesto ? via.camino.lineTo(punto.x, punto.y) : via.camino.moveTo(punto.x, punto.y))); }
        const tono = via.fin === 'ascensor' ? '#ffe27a' : via.fin === 'sube' ? (indice === ULTIMA_MESA ? '#ffe27a' : MESAS[indice + 1].tono) : mesa.tono;
        pincel.globalAlpha = 0.75 + 0.25 * via.brillo; pincel.strokeStyle = tono; pincel.lineWidth = 24; pincel.stroke(via.camino);
        pincel.globalAlpha = 0.72; pincel.strokeStyle = tema.suelo[1]; pincel.lineWidth = 18; pincel.stroke(via.camino);
        pincel.globalAlpha = 0.35 + 0.65 * via.brillo; pincel.strokeStyle = tema.moneda; pincel.lineWidth = 4;
        pincel.setLineDash([3, 21]); pincel.lineDashOffset = vista.partida.movimientoReducido ? 0 : -((ahoraMs / 14) % 24);
        pincel.stroke(via.camino); pincel.setLineDash([]);
      }
      for (const via of mesa.vias) {
        const entrada = via.puntos[0], fin = via.puntos[via.puntos.length - 1];
        if (via.entrada) {
          // El arco de entrada, atravesado a la vía.
          pincel.globalAlpha = 0.6 + 0.4 * latido; pincel.strokeStyle = tema.moneda; pincel.lineWidth = 4;
          pincel.beginPath(); pincel.moveTo(entrada.x - via.direccion.y * 17, entrada.y + via.direccion.x * 17); pincel.lineTo(entrada.x + via.direccion.y * 17, entrada.y - via.direccion.x * 17); pincel.stroke();
        }
        if (via.fin === 'cruce') {
          const haciaLaDerecha = vista.palas[1].pulsada && !vista.palas[0].pulsada, haciaLaIzquierda = vista.palas[0].pulsada && !vista.palas[1].pulsada;
          pincel.globalAlpha = 1; pincel.fillStyle = tema.moneda;
          pincel.beginPath(); pincel.moveTo(fin.x, fin.y - 12); pincel.lineTo(fin.x + 12, fin.y); pincel.lineTo(fin.x, fin.y + 12); pincel.lineTo(fin.x - 12, fin.y); pincel.closePath(); pincel.fill();
          pincel.font = '700 13px system-ui'; pincel.textAlign = 'center';
          pincel.globalAlpha = haciaLaIzquierda ? 1 : 0.45; pincel.fillText('◀', fin.x - 24, fin.y - 12);
          pincel.globalAlpha = haciaLaDerecha ? 1 : 0.45; pincel.fillText('▶', fin.x + 24, fin.y - 12);
        }
      }
      pincel.globalAlpha = 1;
    }
    function dibujarBola(pincel, bola, mesa, tema, ahoraMs) {
      const encendida = ahoraMs < bola.encendidaHastaMs;
      if (encendida) { pincel.globalAlpha = 0.35; pincel.fillStyle = tema.moneda; pincel.beginPath(); pincel.arc(bola.x, bola.y, RADIO_DE_BOLA + 7, 0, Math.PI * 2); pincel.fill(); pincel.globalAlpha = 1; }
      bola.estela.forEach((punto, indiceDePunto) => {
        pincel.globalAlpha = 0.05 + 0.25 * (indiceDePunto / bola.estela.length); pincel.fillStyle = mesa.tono;
        pincel.beginPath(); pincel.arc(punto.x, punto.y, RADIO_DE_BOLA * (0.4 + 0.6 * indiceDePunto / bola.estela.length), 0, Math.PI * 2); pincel.fill();
      });
      pincel.globalAlpha = 1;
      const encogida = vista.modo === 'en-hoyo' ? Math.max(0.15, (vista.modoHastaMs - ahoraMs) / MS_DE_HOYO) : 1;
      pincel.fillStyle = encendida ? tema.moneda : tema.jugador;
      pincel.beginPath(); pincel.arc(bola.x, bola.y, RADIO_DE_BOLA * encogida, 0, Math.PI * 2); pincel.fill();
      pincel.fillStyle = 'rgba(255,255,255,0.7)';
      pincel.beginPath(); pincel.arc(bola.x - 3, bola.y - 3, 3 * encogida, 0, Math.PI * 2); pincel.fill();
      if (vista.modo === 'saque') {
        const falta = Math.max(0, (vista.modoHastaMs - ahoraMs) / MS_DE_SAQUE);
        pincel.strokeStyle = tema.moneda; pincel.lineWidth = 2; pincel.globalAlpha = 0.8;
        pincel.beginPath(); pincel.arc(bola.x, bola.y, RADIO_DE_BOLA + 3 + 26 * falta, 0, Math.PI * 2); pincel.stroke();
        pincel.globalAlpha = 1;
      }
    }

    // EL FONDO DE CADA MESA: su instrumento dibujado, tenue, y más vivo con la mesa encendida.
    function dibujarFondoDeMesa(pincel, indice, latido) {
      const mesa = MESAS[indice];
      const viveza = (mesa.completa ? 0.2 : 0.09) + 0.04 * latido;
      pincel.strokeStyle = mesa.tono; pincel.fillStyle = mesa.tono; pincel.lineCap = 'round';
      if (mesa.capa === 'bateria') {
        // El parche de un tambor: aros que respiran con el pulso.
        for (let aro = 1; aro <= 5; aro += 1) {
          pincel.globalAlpha = viveza * (1.2 - aro * 0.15); pincel.lineWidth = aro === 5 ? 10 : 3;
          pincel.beginPath(); pincel.arc(ANCHO / 2, 400, aro * 46 + 5 * latido, 0, Math.PI * 2); pincel.stroke();
        }
      } else if (mesa.capa === 'bajo') {
        // El mástil: cuatro cuerdas que vibran con los golpes y sus trastes.
        const vibracion = Math.max(...mesa.parachoques.map((parachoques) => parachoques.brillo), ...mesa.luces.map((luz) => luz.brillo));
        pincel.globalAlpha = viveza * 0.8; pincel.lineWidth = 2;
        for (let traste = 0; traste < 6; traste += 1) { const y = 150 + traste * (70 + traste * 8); pincel.beginPath(); pincel.moveTo(120, y); pincel.lineTo(360, y); pincel.stroke(); }
        [150, 210, 270, 330].forEach((x, cuerda) => {
          pincel.globalAlpha = viveza * 1.4; pincel.lineWidth = 5 - cuerda;
          pincel.beginPath(); pincel.moveTo(x, 120);
          pincel.quadraticCurveTo(x + Math.sin(vista.partida.ahora() / 22 + cuerda * 2) * 9 * vibracion, 380, x, 640); pincel.stroke();
        });
      } else if (mesa.capa === 'armonia') {
        // El teclado: siete blancas y sus negras.
        const izquierda = 100, anchoDeTecla = 40, arriba = 500, alto = 130;
        pincel.lineWidth = 2;
        for (let tecla = 0; tecla < 7; tecla += 1) { pincel.globalAlpha = viveza; pincel.beginPath(); pincel.roundRect(izquierda + tecla * anchoDeTecla + 2, arriba, anchoDeTecla - 4, alto, 5); pincel.stroke(); }
        for (const tecla of [0, 1, 3, 4, 5]) { pincel.globalAlpha = viveza * 1.3; pincel.beginPath(); pincel.roundRect(izquierda + (tecla + 1) * anchoDeTecla - 12, arriba, 24, alto * 0.6, 4); pincel.fill(); }
      } else {
        // El pentagrama, con las tres notas de la frase de los pasillos a su altura.
        pincel.lineWidth = 2;
        for (let linea = 0; linea < 5; linea += 1) { pincel.globalAlpha = viveza; pincel.beginPath(); pincel.moveTo(90, 500 + linea * 22); pincel.lineTo(390, 500 + linea * 22); pincel.stroke(); }
        if (vista.frase) {
          const grave = Math.min(...vista.frase.notas), aguda = Math.max(...vista.frase.notas);
          vista.frase.notas.forEach((midi, puesto) => {
            const x = 160 + puesto * 80, y = 588 - (aguda > grave ? (midi - grave) / (aguda - grave) : 0.5) * 88;
            pincel.globalAlpha = puesto < vista.frase.hechas ? 0.7 : viveza * 2.2;
            pincel.beginPath(); pincel.ellipse(x, y, 13, 9, -0.35, 0, Math.PI * 2); pincel.fill();
            pincel.lineWidth = 3; pincel.beginPath(); pincel.moveTo(x + 11, y - 3); pincel.lineTo(x + 11, y - 52); pincel.stroke();
          });
        }
      }
      pincel.globalAlpha = 1;
    }

    // EL DECORADO QUE EMERGE con cada cara: la mesa despierta suma un motivo; la encendida, un escenario
    // entero (focos, muro de altavoces, tubos de órgano, cielo de noche) y un tinte de su color.
    function dibujarDecoradoDeCara(pincel, indice, latido, tema, ahoraMs) {
      const mesa = MESAS[indice], encendida = mesa.cara === 2;
      if (!mesa.cara) return;
      const reloj = vista.partida.movimientoReducido ? 0 : ahoraMs;
      const tinte = pincel.createRadialGradient(ANCHO / 2, 380, 40, ANCHO / 2, 380, 520);
      tinte.addColorStop(0, mesa.tono); tinte.addColorStop(1, 'rgba(0,0,0,0)');
      pincel.globalAlpha = encendida ? 0.24 : 0.1; pincel.fillStyle = tinte; pincel.fillRect(0, 0, ANCHO, ALTO);
      pincel.strokeStyle = mesa.tono; pincel.fillStyle = mesa.tono; pincel.lineCap = 'round';
      if (mesa.capa === 'bateria') {
        // Despierta: rayos que giran desde el parche. Encendida: los focos del escenario barriendo desde el techo.
        pincel.lineWidth = 3;
        for (let rayo = 0; rayo < 12; rayo += 1) {
          const angulo = reloj / 4000 + rayo * Math.PI / 6;
          pincel.globalAlpha = 0.1 + 0.06 * latido;
          pincel.beginPath(); pincel.moveTo(ANCHO / 2 + Math.cos(angulo) * 70, 400 + Math.sin(angulo) * 70); pincel.lineTo(ANCHO / 2 + Math.cos(angulo) * 300, 400 + Math.sin(angulo) * 300); pincel.stroke();
        }
        if (encendida) {
          for (let foco = 0; foco < 5; foco += 1) {
            const origenX = 80 + foco * 80, caidaX = origenX + Math.sin(reloj / 900 + foco * 1.3) * 130;
            pincel.globalAlpha = 0.07 + 0.07 * latido; pincel.fillStyle = foco % 2 ? tema.moneda : mesa.tono;
            pincel.beginPath(); pincel.moveTo(origenX - 6, TECHO); pincel.lineTo(origenX + 6, TECHO); pincel.lineTo(caidaX + 70, 650); pincel.lineTo(caidaX - 70, 650); pincel.closePath(); pincel.fill();
          }
        }
      } else if (mesa.capa === 'bajo') {
        // Despierta: dos altavoces abajo. Encendida: el muro entero, con los conos latiendo.
        const altavoces = encendida ? [110, 240, 370].flatMap((x) => [200, 340, 480].map((y) => ({ x, y }))) : [{ x: 130, y: 540 }, { x: 350, y: 540 }];
        for (const altavoz of altavoces) {
          pincel.globalAlpha = encendida ? 0.13 : 0.1; pincel.lineWidth = 4;
          pincel.beginPath(); pincel.roundRect(altavoz.x - 56, altavoz.y - 56, 112, 112, 10); pincel.stroke();
          pincel.beginPath(); pincel.arc(altavoz.x, altavoz.y, 42 + 5 * latido, 0, Math.PI * 2); pincel.stroke();
          pincel.globalAlpha = (encendida ? 0.12 : 0.08) + 0.1 * latido;
          pincel.beginPath(); pincel.arc(altavoz.x, altavoz.y, 16 + 6 * latido, 0, Math.PI * 2); pincel.fill();
        }
      } else if (mesa.capa === 'armonia') {
        // Despierta: un segundo teclado arriba. Encendida: los tubos del órgano, cada uno a su altura.
        pincel.lineWidth = 2;
        for (let tecla = 0; tecla < 9; tecla += 1) { pincel.globalAlpha = 0.1; pincel.beginPath(); pincel.roundRect(62 + tecla * 40, 190, 36, 70, 5); pincel.stroke(); }
        if (encendida) {
          for (let tubo = 0; tubo < 11; tubo += 1) {
            const alturaDelTubo = 220 + Math.abs(5 - tubo) * 44, x = 44 + tubo * 36;
            pincel.globalAlpha = 0.08 + (tubo % 2 ? 0.07 * latido : 0.07 * (1 - latido));
            pincel.fillStyle = tubo % 3 ? mesa.tono : tema.moneda;
            pincel.beginPath(); pincel.roundRect(x, 650 - alturaDelTubo, 28, alturaDelTubo, 14); pincel.fill();
          }
        }
      } else {
        // Despierta: un segundo pentagrama arriba. Encendida: la noche, con sus estrellas y su luna.
        pincel.lineWidth = 2;
        for (let linea = 0; linea < 5; linea += 1) { pincel.globalAlpha = 0.1; pincel.beginPath(); pincel.moveTo(90, 250 + linea * 22); pincel.lineTo(390, 250 + linea * 22); pincel.stroke(); }
        if (encendida) {
          pincel.fillStyle = '#ffffff';
          for (const estrella of ESTRELLAS) {
            pincel.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(reloj / 500 + estrella.fase));
            pincel.beginPath(); pincel.arc(estrella.x, estrella.y, estrella.radio, 0, Math.PI * 2); pincel.fill();
          }
          pincel.globalAlpha = 0.35; pincel.fillStyle = tema.moneda;
          pincel.beginPath(); pincel.arc(385, 150, 30, 0, Math.PI * 2); pincel.fill();
          pincel.globalAlpha = 1; pincel.fillStyle = tema.suelo[0];
          pincel.beginPath(); pincel.arc(397, 142, 26, 0, Math.PI * 2); pincel.fill();
        }
      }
      pincel.globalAlpha = 1;
    }

    // LA RAMPA: el suelo del embudo y del canal, con flechas que suben hacia la mesa de arriba.
    function dibujarRampa(pincel, indice, abierta, ahoraMs) {
      const mesa = MESAS[indice], abajo = TECHO + LARGO_DE_RAIL, arriba = TECHO - FONDO_DE_BOCA;
      const tonoDeArriba = indice === ULTIMA_MESA ? '#ffe27a' : MESAS[indice + 1].tono;
      const suelo = pincel.createLinearGradient(0, abajo, 0, arriba);
      suelo.addColorStop(0, 'rgba(0,0,0,0)'); suelo.addColorStop(1, tonoDeArriba);
      pincel.globalAlpha = abierta ? 0.5 : 0.15; pincel.fillStyle = suelo;
      pincel.beginPath();
      pincel.moveTo(mesa.embudo.izquierda, abajo); pincel.lineTo(mesa.boca - MEDIA_BOCA, TECHO); pincel.lineTo(mesa.boca - MEDIA_BOCA, arriba);
      pincel.lineTo(mesa.boca + MEDIA_BOCA, arriba); pincel.lineTo(mesa.boca + MEDIA_BOCA, TECHO); pincel.lineTo(mesa.embudo.derecha, abajo);
      pincel.closePath(); pincel.fill();
      if (abierta) {
        pincel.strokeStyle = tonoDeArriba; pincel.lineWidth = 3; pincel.lineCap = 'round';
        const corrido = vista.partida.movimientoReducido ? 0 : (ahoraMs / 22) % 26;
        for (let y = abajo - 6 - corrido; y > arriba + 8; y -= 26) {
          pincel.globalAlpha = 0.25 + 0.6 * (abajo - y) / (abajo - arriba);
          pincel.beginPath(); pincel.moveTo(mesa.boca - 16, y + 9); pincel.lineTo(mesa.boca, y); pincel.lineTo(mesa.boca + 16, y + 9); pincel.stroke();
        }
      }
      pincel.globalAlpha = 1;
    }

    // LA TORRE, en el rincón muerto bajo la guía izquierda: las cuatro plantas, cuáles suenan y dónde está la bola.
    function dibujarTorre(pincel) {
      const x = 22, anchoDePlanta = 44, altoDePlanta = 17, abajo = ALTO - 12;
      MESAS.forEach((mesa, indice) => {
        const y = abajo - (indice + 1) * (altoDePlanta + 3);
        pincel.globalAlpha = mesa.completa ? 0.95 : 0.18 + 0.5 * (mesa.encendidas.size / DIANAS_POR_MESA);
        pincel.fillStyle = mesa.tono;
        pincel.beginPath(); pincel.roundRect(x, y, anchoDePlanta, altoDePlanta, 4); pincel.fill();
        pincel.globalAlpha = 1;
        if (indice === vista.planta) { pincel.strokeStyle = '#ffffff'; pincel.lineWidth = 2; pincel.beginPath(); pincel.roundRect(x - 1, y - 1, anchoDePlanta + 2, altoDePlanta + 2, 5); pincel.stroke(); }
        pincel.font = '12px system-ui'; pincel.textAlign = 'center'; pincel.textBaseline = 'middle';
        pincel.fillStyle = '#ffffff'; pincel.fillText(mesa.icono, x + anchoDePlanta / 2, y + altoDePlanta / 2 + 1);
      });
      // A la derecha, el nombre de la mesa.
      const mesa = MESAS[vista.planta];
      pincel.textBaseline = 'alphabetic'; pincel.textAlign = 'right';
      pincel.font = '700 15px system-ui'; pincel.fillStyle = mesa.tono;
      pincel.fillText(`${mesa.icono} ${mesa.nombre}`, ANCHO - 20, ALTO - 34);
      pincel.font = '12px system-ui'; pincel.fillStyle = color('--tenue');
      pincel.fillText(`planta ${vista.planta + 1} de ${MESAS.length}`, ANCHO - 20, ALTO - 16);
      pincel.textAlign = 'center';
    }

    return { dibujar };
  }

  window.PinballDibujo = Object.freeze({ crear });
})();
