/**
 * Monitor del motor — el río: la partitura viva de la canción.
 *
 * Cada pista es un carril; el tiempo corre de derecha a izquierda y la raya luminosa es el
 * AHORA. En cada carril: la banda de luz es el volumen que sale de la pista (su grosor), las
 * chispas son las notas a su altura, los rombos son las firmas de quien las escribió, y lo
 * que se cae (notas que no llegaron) son aros rojos que se hunden. Lo tapado se apaga a gris
 * y un hilo lo une, en la raya del ahora, con quien lo tapa. Arriba, el cielo: las decisiones
 * de directores, autoridades y guardianes, y las secciones.
 */
(function () {
  'use strict';

  const { FAMILIAS, ESTADOS, ROLES, nombreLegible, BANDAS } = window.MonitorVocabulario;
  const ORDEN_DE_FAMILIA = new Map(FAMILIAS.map((familia, indice) => [familia.clave, indice]));
  const ALTO_DEL_CIELO = 74;
  const MARGEN_DEL_AHORA = 64;
  const FOTOGRAMA_MINIMO_MS = 1000 / 30;
  const OLVIDO_DE_CARRIL_S = 45;
  const COLOR_DE_FONDO = '#0d0f2e';

  let lienzo = null; let pincel = null;
  let anchoCss = 0; let altoCss = 0; let densidad = 1;
  let ultimoFotograma = 0;
  const posicionDeCarril = new Map();   // nombre → y animada (suave al entrar/salir pistas)
  let carrilesVisibles = [];
  let modoEscena = false;
  let alTocarPista = null;
  let pistaResaltada = null;

  function iniciar(elemento, opciones) {
    lienzo = elemento;
    pincel = lienzo.getContext('2d');
    alTocarPista = opciones && opciones.alTocarPista;
    new ResizeObserver(redimensionar).observe(lienzo);
    redimensionar();
    lienzo.addEventListener('click', (evento) => {
      const caja = lienzo.getBoundingClientRect();
      const carril = carrilEn(evento.clientY - caja.top);
      if (carril && alTocarPista) alTocarPista(carril.nombre);
    });
    requestAnimationFrame(dibujar);
  }

  function redimensionar() {
    const caja = lienzo.getBoundingClientRect();
    densidad = Math.min(2, window.devicePixelRatio || 1);
    anchoCss = Math.max(200, caja.width); altoCss = Math.max(160, caja.height);
    lienzo.width = Math.round(anchoCss * densidad); lienzo.height = Math.round(altoCss * densidad);
  }

  function anchoDelMargen() { return modoEscena ? 150 : 196; }

  function carrilEn(y) {
    if (window.MonitorFrecuencias && window.MonitorFrecuencias.activa()) return null;
    return carrilesVisibles.find((carril) => y >= carril.y && y < carril.y + carril.alto) || null;
  }

  function elegirCarriles(local) {
    const { datos } = window.MonitorDatos;
    const vivas = [...datos.pistas.values()].filter((ficha) =>
      local - ficha.ultimaActividad < OLVIDO_DE_CARRIL_S
      || (ficha.ultimaEscritura && local - ficha.ultimaEscritura.local < OLVIDO_DE_CARRIL_S));
    vivas.sort((a, b) => (ORDEN_DE_FAMILIA.get(a.familia.clave) - ORDEN_DE_FAMILIA.get(b.familia.clave)) || a.nombre.localeCompare(b.nombre));
    const altoUtil = altoCss - ALTO_DEL_CIELO - 8;
    const alto = vivas.length ? Math.min(96, altoUtil / vivas.length) : altoUtil;
    carrilesVisibles = vivas.map((ficha, indice) => {
      const destino = ALTO_DEL_CIELO + indice * alto;
      const previa = posicionDeCarril.has(ficha.nombre) ? posicionDeCarril.get(ficha.nombre) : destino;
      const y = previa + (destino - previa) * 0.18;
      posicionDeCarril.set(ficha.nombre, y);
      return { nombre: ficha.nombre, ficha, y, alto };
    });
  }

  function escalaDeTiempo(local) {
    const cancion = window.MonitorDatos.datos.cancion || {};
    const bpm = cancion.bpm > 30 ? cancion.bpm : 120;
    const segundosVisibles = Math.max(14, Math.min(36, (16 * 4 * 60) / bpm));
    const xAhora = anchoCss - MARGEN_DEL_AHORA;
    const pixelesPorSegundo = (xAhora - anchoDelMargen()) / segundosVisibles;
    return { xAhora, pixelesPorSegundo, desde: local - segundosVisibles, hasta: local + MARGEN_DEL_AHORA / pixelesPorSegundo, bpm, x: (instante) => xAhora - (local - instante) * pixelesPorSegundo };
  }

  function nivelAGrosor(nivelDb, alto) {
    if (!Number.isFinite(nivelDb)) return 0;   // sin medida: la pista se lee por sus golpes
    const proporcion = Math.max(0, Math.min(1, (nivelDb + 66) / 60));
    return Math.pow(proporcion, 2.4) * alto * 0.4;
  }

  function colorDeEstado(estado, familia) {
    if (estado === 'tapada') return ESTADOS.tapada.color;
    if (estado === 'nollega') return ESTADOS.nollega.color;
    if (estado === 'sobra') return ESTADOS.sobra.color;
    if (estado === 'pisada') return ESTADOS.pisada.color;
    return familia.color;
  }

  // ── Capas del dibujo ───────────────────────────────────────────────────────────────────────
  function dibujarRejilla(escala, local) {
    const { datos } = window.MonitorDatos;
    const cancion = datos.cancion;
    if (!cancion || !datos.pulsos.length) return;
    const duracionDelCompas = (60 / escala.bpm) * 4;
    const ultimoPulso = datos.pulsos[datos.pulsos.length - 1];
    const inicioDelCompas = ultimoPulso.local - (cancion.fraccionDelCompas || 0) * duracionDelCompas;
    let compas = cancion.compas;
    let instante = inicioDelCompas;
    while (instante > escala.desde - duracionDelCompas) { instante -= duracionDelCompas; compas -= 1; }
    pincel.font = '12px Atkinson, sans-serif';
    pincel.textAlign = 'left';
    for (; instante < escala.hasta; instante += duracionDelCompas, compas += 1) {
      const x = escala.x(instante);
      if (x < anchoDelMargen()) continue;
      const fuerte = ((compas % 4) + 4) % 4 === 0;
      pincel.strokeStyle = fuerte ? 'rgba(120,130,200,.22)' : 'rgba(120,130,200,.08)';
      pincel.beginPath(); pincel.moveTo(x, ALTO_DEL_CIELO - 10); pincel.lineTo(x, altoCss); pincel.stroke();
      if (fuerte) { pincel.fillStyle = 'rgba(155,161,203,.55)'; pincel.fillText(String(compas + 1), x + 3, ALTO_DEL_CIELO - 12); }
    }
  }

  function dibujarCielo(escala, local, eventosVisibles) {
    let fila = 0;
    for (const evento of eventosVisibles) {
      if (evento.tipo !== 'decision') continue;
      const x = escala.x(evento.local);
      if (x < anchoDelMargen()) continue;
      const rol = ROLES[evento.rol] || ROLES.director;
      const edad = local - evento.local;
      const esSeccion = /^sección /.test(evento.que || '');
      if (esSeccion) {
        const gradiente = pincel.createLinearGradient(0, 0, 0, altoCss);
        gradiente.addColorStop(0, 'rgba(245,223,110,.55)'); gradiente.addColorStop(1, 'rgba(245,223,110,0)');
        pincel.strokeStyle = gradiente; pincel.lineWidth = 2;
        pincel.beginPath(); pincel.moveTo(x, 6); pincel.lineTo(x, altoCss); pincel.stroke(); pincel.lineWidth = 1;
        pincel.font = '30px Unica, sans-serif'; pincel.fillStyle = 'rgba(245,223,110,.9)';
        pincel.fillText(String(evento.que).replace(/^sección /, ''), x + 8, 34);
        continue;
      }
      const brillo = Math.max(0.35, 1 - edad / 10);
      // El acorde cambia cada compás: va en su fila, con el nombre del acorde y nada más.
      const acorde = /^acorde /.test(evento.que || '') ? String(evento.que).slice(7) : null;
      if (acorde) {
        pincel.font = '12px Atkinson, sans-serif'; pincel.globalAlpha = brillo * 0.8;
        pincel.fillStyle = rol.color; pincel.fillText(acorde, x + 3, ALTO_DEL_CIELO - 26); pincel.globalAlpha = 1;
        continue;
      }
      const altura = 50 + (fila % 2) * 10; fila += 1;
      dibujarEstrella(x, altura - 4, edad < 1.2 ? 6 : 4, rol.color, brillo);
      if (edad < 14) {
        pincel.font = '12px Atkinson, sans-serif'; pincel.globalAlpha = brillo;
        pincel.fillStyle = rol.color; pincel.fillText(`${evento.quien}: ${evento.que}`.slice(0, 48), x + 8, altura);
        pincel.globalAlpha = 1;
      }
    }
  }

  function dibujarEstrella(x, y, radio, color, alfa) {
    pincel.globalAlpha = alfa; pincel.fillStyle = color;
    pincel.beginPath();
    for (let punta = 0; punta < 8; punta += 1) {
      const angulo = (punta * Math.PI) / 4;
      const distancia = punta % 2 === 0 ? radio : radio * 0.35;
      pincel.lineTo(x + Math.cos(angulo) * distancia, y + Math.sin(angulo) * distancia);
    }
    pincel.closePath(); pincel.fill(); pincel.globalAlpha = 1;
  }

  function dibujarCinta(carril, escala) {
    const { pulsos } = window.MonitorDatos.datos;
    const centro = carril.y + carril.alto / 2;
    const familia = carril.ficha.familia;
    let anterior = null;
    for (const pulso of pulsos) {
      if (pulso.local < escala.desde - 1) continue;
      const medida = pulso.pistas[carril.nombre];
      const actual = { x: escala.x(pulso.local), grosor: medida ? nivelAGrosor(medida.nivel, carril.alto) : 0, estado: medida && medida.estado };
      if (anterior && actual.x > anchoDelMargen()) {
        const xInicio = Math.max(anchoDelMargen(), anterior.x);
        pincel.fillStyle = colorDeEstado(actual.estado, familia);
        pincel.globalAlpha = actual.estado && actual.estado !== 'suena' && actual.estado !== 'calla' ? 0.42 : 0.17;
        pincel.beginPath();
        pincel.moveTo(xInicio, centro - anterior.grosor); pincel.lineTo(actual.x, centro - actual.grosor);
        pincel.lineTo(actual.x, centro + actual.grosor); pincel.lineTo(xInicio, centro + anterior.grosor);
        pincel.closePath(); pincel.fill();
        if (actual.estado === 'tapada') dibujarRayado(xInicio, centro - actual.grosor, actual.x - xInicio, actual.grosor * 2);
      }
      anterior = actual;
    }
    pincel.globalAlpha = 1;
  }

  function dibujarRayado(x, y, ancho, alto) {
    if (ancho < 2 || alto < 2) return;
    pincel.save(); pincel.beginPath(); pincel.rect(x, y, ancho, alto); pincel.clip();
    pincel.strokeStyle = 'rgba(13,15,46,.55)'; pincel.lineWidth = 1.5;
    for (let paso = -alto; paso < ancho; paso += 6) { pincel.beginPath(); pincel.moveTo(x + paso, y + alto); pincel.lineTo(x + paso + alto, y); pincel.stroke(); }
    pincel.restore();
  }

  function alturaDeNota(carril, midi) {
    const ficha = carril.ficha;
    const grave = Number.isFinite(ficha.grave) ? ficha.grave - 3 : 30;
    const agudo = Number.isFinite(ficha.agudo) ? ficha.agudo + 3 : 96;
    const proporcion = Math.max(0, Math.min(1, (midi - grave) / Math.max(6, agudo - grave)));
    return carril.y + carril.alto * (0.88 - proporcion * 0.76);
  }

  function dibujarSucesosDelCarril(carril, escala, local, eventosDelCarril) {
    const familia = carril.ficha.familia;
    let finDeLaUltimaEtiqueta = -Infinity;
    let ultimaFirmaRotulada = '';
    let finDelUltimoRotulo = -Infinity;
    const centro = carril.y + carril.alto / 2;
    for (const evento of eventosDelCarril) {
      const x = escala.x(evento.local);
      if (x < anchoDelMargen() || x > anchoCss) continue;
      const cercaDelAhora = Math.abs(x - escala.xAhora) < 10;
      if (evento.tipo === 'nota') {
        const y = alturaDeNota(carril, evento.midi);
        const radio = Math.min(5, 1.6 + evento.pico * 5);
        if (cercaDelAhora) { pincel.fillStyle = familia.color; pincel.globalAlpha = 0.25; pincel.beginPath(); pincel.arc(x, y, radio * 3.2, 0, 7); pincel.fill(); }
        pincel.globalAlpha = x > escala.xAhora ? 0.45 : 0.95;
        pincel.fillStyle = cercaDelAhora ? '#ffffff' : familia.color;
        pincel.beginPath(); pincel.arc(x, y, radio, 0, 7); pincel.fill();
      } else if (evento.tipo === 'golpe') {
        const media = Math.max(2, carril.alto * (0.08 + Math.min(1, evento.vel) * 0.26));
        pincel.globalAlpha = x > escala.xAhora ? 0.4 : 0.85;
        pincel.strokeStyle = cercaDelAhora ? '#ffffff' : familia.color; pincel.lineWidth = cercaDelAhora ? 3 : 2;
        pincel.beginPath(); pincel.moveTo(x, centro - media); pincel.lineTo(x, centro + media); pincel.stroke(); pincel.lineWidth = 1;
      } else if (evento.tipo === 'caida') {
        const edad = Math.max(0, local - evento.local);
        pincel.globalAlpha = Math.max(0.15, 1 - edad / 12);
        pincel.strokeStyle = ESTADOS.nollega.color; pincel.lineWidth = 1.5;
        pincel.beginPath(); pincel.arc(x, Math.min(carril.y + carril.alto - 3, centro + edad * 2.5), 3.2, 0, 7); pincel.stroke(); pincel.lineWidth = 1;
      } else if (evento.tipo === 'escrita') {
        // Rótulo solo cuando cambia el autor (o pisa): el mismo escritor compás tras compás es un rombo.
        const firma = `${evento.quien}|${evento.notas > 0}`;
        const cambia = firma !== ultimaFirmaRotulada || window.MonitorDiagnostico.esPisotonDeVerdad(evento);
        ultimaFirmaRotulada = firma;
        // Si el rótulo anterior aún ocupa este sitio, este rombo va sin texto: se lee en la ficha.
        const rotular = cambia && x > finDelUltimoRotulo;
        const anchoDelRotulo = dibujarFirma(carril, x, evento, local, rotular);
        if (rotular) finDelUltimoRotulo = x + 14 + anchoDelRotulo;
      } else if (evento.tipo === 'fader' && Math.abs(20 * Math.log10(Math.max(1e-4, evento.despues) / Math.max(1e-4, evento.antes || 1e-4))) >= 3) {
        const sube = evento.despues > evento.antes;
        pincel.globalAlpha = 0.8; pincel.fillStyle = ROLES.gobernador.color;
        const y = carril.y + carril.alto - 6;
        pincel.beginPath(); pincel.moveTo(x - 4, y + (sube ? 2 : -2)); pincel.lineTo(x + 4, y + (sube ? 2 : -2)); pincel.lineTo(x, y + (sube ? -5 : 5)); pincel.closePath(); pincel.fill();
        if (local - evento.local < 8 && carril.alto > 30 && x > finDeLaUltimaEtiqueta) {
          pincel.font = '11px Atkinson, sans-serif'; pincel.fillText(evento.quien, x + 6, y + 3);
          finDeLaUltimaEtiqueta = x + 10 + pincel.measureText(evento.quien).width;
        }
      }
    }
    pincel.globalAlpha = 1;
  }

  function dibujarFirma(carril, x, evento, local, rotular) {
    const edad = local - evento.local;
    const pisa = window.MonitorDiagnostico.esPisotonDeVerdad(evento);
    const color = pisa ? ESTADOS.pisada.color : carril.ficha.familia.color;
    const y = carril.y + 7;
    pincel.globalAlpha = edad < 6 ? 1 : 0.5;
    pincel.fillStyle = color; pincel.strokeStyle = color;
    pincel.beginPath(); pincel.moveTo(x, y - 5); pincel.lineTo(x + 5, y); pincel.lineTo(x, y + 5); pincel.lineTo(x - 5, y); pincel.closePath();
    if (evento.notas > 0) pincel.fill(); else pincel.stroke();
    if (rotular && carril.alto > 26) {
      pincel.font = (edad < 6 ? 'bold ' : '') + '12px Atkinson, sans-serif';
      const texto = evento.notas > 0 ? evento.quien : `calla · ${evento.quien}`;
      const rotulo = pisa ? `${texto} pisa a ${evento.pisados[evento.pisados.length - 1]}` : texto;
      pincel.fillText(rotulo, x + 8, y + 4);
      pincel.globalAlpha = 1;
      return pincel.measureText(rotulo).width;
    }
    pincel.globalAlpha = 1;
    return 0;
  }

  function dibujarAhora(escala, local) {
    const x = escala.xAhora;
    const gradiente = pincel.createLinearGradient(x - 18, 0, x + 2, 0);
    gradiente.addColorStop(0, 'rgba(232,233,244,0)'); gradiente.addColorStop(1, 'rgba(232,233,244,.16)');
    pincel.fillStyle = gradiente; pincel.fillRect(x - 18, ALTO_DEL_CIELO - 10, 20, altoCss);
    pincel.strokeStyle = 'rgba(232,233,244,.85)'; pincel.beginPath(); pincel.moveTo(x, ALTO_DEL_CIELO - 10); pincel.lineTo(x, altoCss); pincel.stroke();
    const latido = 0.5 + 0.5 * Math.sin(local * 6);
    for (const carril of carrilesVisibles) {
      const ficha = carril.ficha;
      const centro = carril.y + carril.alto / 2;
      const radio = Number.isFinite(ficha.nivel) ? 2 + nivelAGrosor(ficha.nivel, carril.alto) * 0.55 : (local - ficha.ultimaActividad < 0.3 ? 7 : 3);
      pincel.fillStyle = ficha.familia.color; pincel.globalAlpha = ficha.estado === 'calla' ? 0.25 : 0.95;
      pincel.beginPath(); pincel.arc(x, centro, radio, 0, 7); pincel.fill();
      if (ficha.estado !== 'suena' && ficha.estado !== 'calla') {
        pincel.strokeStyle = ESTADOS[ficha.estado].color; pincel.lineWidth = 2; pincel.globalAlpha = 0.5 + latido * 0.5;
        pincel.beginPath(); pincel.arc(x, centro, radio + 5 + latido * 3, 0, 7); pincel.stroke(); pincel.lineWidth = 1;
      }
    }
    pincel.globalAlpha = 1;
  }

  // El hilo de lo tapado: une, en la raya del ahora, la pista tapada con la que la tapa.
  function dibujarHilosDeTapado(escala) {
    const porNombre = new Map(carrilesVisibles.map((carril) => [carril.nombre, carril]));
    pincel.setLineDash([4, 4]);
    for (const carril of carrilesVisibles) {
      const ficha = carril.ficha;
      if (ficha.estado !== 'tapada' || !ficha.tapadora || !porNombre.has(ficha.tapadora)) continue;
      const otra = porNombre.get(ficha.tapadora);
      const yDesde = otra.y + otra.alto / 2; const yHasta = carril.y + carril.alto / 2;
      const x = escala.xAhora;
      pincel.strokeStyle = ESTADOS.tapada.color; pincel.globalAlpha = 0.85;
      pincel.beginPath(); pincel.moveTo(x, yDesde);
      pincel.bezierCurveTo(x + 40, yDesde, x + 40, yHasta, x, yHasta); pincel.stroke();
      if (ficha.bandaTapada >= 0) {
        pincel.setLineDash([]); pincel.font = '11px Atkinson, sans-serif'; pincel.fillStyle = ESTADOS.tapada.color;
        pincel.fillText(BANDAS[ficha.bandaTapada], x + 30, (yDesde + yHasta) / 2 + 4); pincel.setLineDash([4, 4]);
      }
    }
    pincel.setLineDash([]); pincel.globalAlpha = 1;
  }

  function dibujarMargen() {
    const ancho = anchoDelMargen();
    pincel.fillStyle = 'rgba(10,12,38,.94)'; pincel.fillRect(0, 0, ancho, altoCss);
    pincel.strokeStyle = '#2a3068'; pincel.beginPath(); pincel.moveTo(ancho, 0); pincel.lineTo(ancho, altoCss); pincel.stroke();
    pincel.textAlign = 'left';
    for (const carril of carrilesVisibles) {
      const ficha = carril.ficha;
      const resaltada = pistaResaltada === ficha.nombre;
      if (resaltada) { pincel.fillStyle = 'rgba(245,223,110,.08)'; pincel.fillRect(0, carril.y, anchoCss, carril.alto); }
      pincel.strokeStyle = 'rgba(42,48,104,.6)'; pincel.beginPath(); pincel.moveTo(0, carril.y + carril.alto); pincel.lineTo(anchoCss, carril.y + carril.alto); pincel.stroke();
      const estado = ESTADOS[ficha.estado] || ESTADOS.calla;
      const tamano = Math.max(12, Math.min(17, carril.alto * 0.36));
      const base = carril.y + Math.min(carril.alto / 2 + 5, tamano + 6);
      pincel.fillStyle = ficha.estado === 'calla' ? '#5d6394' : ficha.familia.color;
      pincel.font = `bold ${tamano}px Atkinson, sans-serif`;
      pincel.fillText(nombreLegible(ficha.nombre), 14, base);
      pincel.fillStyle = estado.color; pincel.beginPath(); pincel.arc(7, base - tamano * 0.33, 3, 0, 7); pincel.fill();
      if (carril.alto >= 40 && !modoEscena) {
        pincel.font = '12px Atkinson, sans-serif'; pincel.fillStyle = '#9ba1cb';
        const autor = ficha.autor || (ficha.familia.clave === 'ritmo' ? 'patrón de batería' : '—');
        pincel.fillText(recortar(autor, ancho - 26), 14, base + 15);
        if (ficha.estado !== 'suena' && ficha.estado !== 'calla') { pincel.fillStyle = estado.color; pincel.fillText(recortar(`${estado.nombre}: ${ficha.motivo}`, ancho - 26), 14, base + 29); }
      }
    }
  }

  function recortar(texto, anchoMaximo) {
    if (pincel.measureText(texto).width <= anchoMaximo) return texto;
    let recortado = texto;
    while (recortado.length > 2 && pincel.measureText(recortado + '…').width > anchoMaximo) recortado = recortado.slice(0, -1);
    return recortado + '…';
  }

  function dibujar(instanteMs) {
    requestAnimationFrame(dibujar);
    if (instanteMs - ultimoFotograma < FOTOGRAMA_MINIMO_MS) return;
    ultimoFotograma = instanteMs;
    const local = window.MonitorDatos.ahora();
    pincel.setTransform(densidad, 0, 0, densidad, 0, 0);
    pincel.fillStyle = COLOR_DE_FONDO; pincel.fillRect(0, 0, anchoCss, altoCss);
    elegirCarriles(local);
    const escala = escalaDeTiempo(local);
    const eventos = window.MonitorDatos.datos.eventos;
    const visibles = eventos.filter((evento) => evento.local >= escala.desde && evento.local <= escala.hasta);
    const porCarril = new Map();
    for (const evento of visibles) {
      if (!evento.pista) continue;
      if (!porCarril.has(evento.pista)) porCarril.set(evento.pista, []);
      porCarril.get(evento.pista).push(evento);
    }
    dibujarRejilla(escala, local);
    // Vista de frecuencias: mismo lienzo, mismo tiempo, otro dibujo (monitor-frecuencias.js).
    if (window.MonitorFrecuencias && window.MonitorFrecuencias.activa()) {
      window.MonitorFrecuencias.dibujar(pincel, { escala, ancho: anchoCss, alto: altoCss, margen: anchoDelMargen(), cielo: ALTO_DEL_CIELO });
      dibujarCielo(escala, local, visibles);
      dibujarMarcas(escala);
      dibujarRayaDelAhora(escala);
      return;
    }
    for (const carril of carrilesVisibles) dibujarCinta(carril, escala);
    for (const carril of carrilesVisibles) dibujarSucesosDelCarril(carril, escala, local, porCarril.get(carril.nombre) || []);
    dibujarCielo(escala, local, visibles);
    dibujarHilosDeTapado(escala);
    dibujarAhora(escala, local);
    dibujarMarcas(escala);
    dibujarMargen();
  }

  function dibujarRayaDelAhora(escala) {
    pincel.strokeStyle = 'rgba(232,233,244,.85)';
    pincel.beginPath(); pincel.moveTo(escala.xAhora, ALTO_DEL_CIELO - 10); pincel.lineTo(escala.xAhora, altoCss); pincel.stroke();
  }

  // Las marcas del usuario («Marcar aquí»): una bandera blanca con su nota, donde se marcó.
  function dibujarMarcas(escala) {
    const marcas = window.MonitorDatos.datos.marcas || [];
    pincel.setLineDash([3, 5]);
    for (const marca of marcas) {
      const x = escala.x(marca.local);
      if (x < anchoDelMargen() || x > anchoCss) continue;
      pincel.strokeStyle = 'rgba(255,255,255,.75)';
      pincel.beginPath(); pincel.moveTo(x, 8); pincel.lineTo(x, altoCss); pincel.stroke();
      pincel.setLineDash([]);
      pincel.fillStyle = '#ffffff'; pincel.font = 'bold 12px Atkinson, sans-serif';
      pincel.beginPath(); pincel.moveTo(x, 8); pincel.lineTo(x + 12, 13); pincel.lineTo(x, 18); pincel.closePath(); pincel.fill();
      if (marca.nota) pincel.fillText(String(marca.nota).slice(0, 40), x + 16, 17);
      pincel.setLineDash([3, 5]);
    }
    pincel.setLineDash([]);
  }

  window.MonitorRio = {
    iniciar,
    fijarEscena: (activa) => { modoEscena = !!activa; },
    resaltar: (nombre) => { pistaResaltada = nombre; },
    hayCarriles: () => carrilesVisibles.length > 0,
  };
})();
