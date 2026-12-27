/**
 * MANDO MÓVIL — QUIÉN ESTÁ CONECTADO, en el panel del máster (2026-10-05)
 * =======================================================================
 * Debajo de los enlaces del panel «📱 Mando» (mando-nube.js), una sección «🔗 Conectados» con lo que
 * hay en la sala además de los móviles:
 *   · 🎬 las pantallas de Ravero Imagen;
 *   · 🔊 los ordenadores que tocan pistas de este (mando-reparto.js) y cuáles;
 *   · 🎼 los Ravero que componen a la vez (mando-conjunto.js) y, si están en otra casa, 🌍 a cuántos
 *     compases, cuántas notas van y vienen, y un volumen para lo suyo.
 * Así, probando entre dos casas, se ve desde aquí si todo va: si las notas no llegan, o llegan tarde.
 *
 * Se repinta cada segundo, y solo con el panel a la vista. §0: inerte hasta que el mando se enciende.
 */
(function () {
  'use strict';

  const NOMBRES_DE_GRUPO = { bateria: 'batería', bajo: 'bajo', armonia: 'armonía', melodia: 'melodía' };
  let seccion = null;
  const filas = new Map(); // clave → { fila, texto, volumen? }

  function montar() {
    const caja = document.getElementById('mandoPanelNube');
    if (!caja) return null;
    if (seccion && seccion.isConnected) return seccion;
    seccion = document.createElement('div');
    seccion.id = 'mandoConectados';
    seccion.style.cssText = 'display:none;border-top:1px solid rgba(255,255,255,.15);padding-top:6px;margin-top:2px;font-size:12px;gap:4px';
    const titulo = document.createElement('b');
    titulo.textContent = '🔗 Conectados';
    seccion.append(titulo);
    caja.append(seccion);
    filas.clear();
    return seccion;
  }

  /** La fila de una cosa conectada: se crea una vez (el volumen no salta al repintar) y se le cambia el texto. */
  function fila(clave, conVolumen, idParaEchar, accion) {
    if (filas.has(clave)) return filas.get(clave);
    const elemento = document.createElement('div');
    elemento.style.cssText = 'display:grid;gap:2px';
    const cabeza = document.createElement('div');
    cabeza.style.cssText = 'display:flex;gap:6px;align-items:flex-start';
    const texto = document.createElement('div');
    texto.style.cssText = 'font-variant-numeric:tabular-nums;white-space:pre-line;flex:1';
    cabeza.append(texto);
    // ✕ ECHAR (06-10, revisión): un ordenador que sobra (o que no debería estar) no se podía sacar de la sala.
    if (idParaEchar) {
      const echar = document.createElement('button');
      echar.type = 'button';
      echar.textContent = '✕';
      echar.title = 'Sacar este ordenador de la sala';
      echar.style.cssText = 'background:transparent;color:#ff9a9a;border:1px solid rgba(255,154,154,.4);border-radius:6px;padding:0 6px;cursor:pointer';
      echar.addEventListener('click', () => window.MandoMovil && window.MandoMovil.enviar({ v: 1, tipo: 'sala-echar', id: idParaEchar }));
      cabeza.append(echar);
    }
    // Un botón propio de la fila (p. ej. «Dejar» a un compañero que pide oírse a distancia).
    if (accion) {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.textContent = accion.texto;
      boton.style.cssText = 'background:transparent;color:#5dffc9;border:1px solid rgba(93,255,201,.5);border-radius:6px;padding:0 8px;cursor:pointer';
      boton.addEventListener('click', accion.alPulsar);
      cabeza.append(boton);
    }
    elemento.append(cabeza);
    const datos = { fila: elemento, texto: texto, volumen: null };
    if (conVolumen) {
      const etiqueta = document.createElement('label');
      etiqueta.style.cssText = 'display:flex;gap:6px;align-items:center';
      const volumen = document.createElement('input');
      volumen.type = 'range';
      volumen.min = '0';
      volumen.max = '100';
      volumen.style.cssText = 'flex:1';
      etiqueta.append('🔉 Lo suyo aquí ', volumen);
      elemento.append(etiqueta);
      datos.volumen = volumen;
    }
    seccion.append(elemento);
    filas.set(clave, datos);
    return datos;
  }

  function repintar() {
    const puente = window.MandoMovil;
    if (!puente || !montar()) return;
    // Panel cerrado: no se gasta nada (es fijo: offsetParent siempre es null, se mira la caja).
    if (seccion.parentElement.getClientRects().length === 0) return;
    const vistas = new Set();
    const pintar = (clave, texto, conVolumen, idParaEchar, accion) => {
      const datos = fila(clave, conVolumen, idParaEchar, accion);
      datos.texto.textContent = texto;
      vistas.add(clave);
      return datos;
    };

    const estado = typeof puente.estado === 'function' ? puente.estado() : null;
    const pantallas = estado && Number(estado.pantallas) > 0 ? Number(estado.pantallas) : 0;
    if (pantallas) pintar('imagen', '🎬 Ravero Imagen: ' + (pantallas === 1 ? '1 pantalla' : pantallas + ' pantallas'));

    const seguidores = puente.reparto && typeof puente.reparto.seguidores === 'function' ? puente.reparto.seguidores() : [];
    // Lo que toca DE VERDAD (06-10): cada grupo lo toca un solo ordenador, el último que lo pidió. Antes se
    // enseñaba lo que había pedido, y uno al que otro más nuevo le quitó la batería seguía «tocándola» aquí.
    const quienToca = typeof puente.reparto.reparto === 'function' ? puente.reparto.reparto() : {};
    const nombresDe = (lista) => lista.map((grupo) => NOMBRES_DE_GRUPO[grupo] || grupo).join(', ');
    for (const { id, grupos } of seguidores) {
      const suyos = grupos.filter((grupo) => quienToca[grupo] === id);
      const quitados = grupos.filter((grupo) => quienToca[grupo] && quienToca[grupo] !== id);
      const texto = '🔊 Ordenador ' + id + ': ' + (suyos.length ? 'toca ' + nombresDe(suyos) + ' (aquí no suenan)' : 'no toca nada')
        + (quitados.length ? '\n⚠ pidió ' + nombresDe(quitados) + ', pero ' + (quitados.length === 1 ? 'lo toca ' : 'los tocan ') + Array.from(new Set(quitados.map((grupo) => quienToca[grupo]))).join(', ') : '');
      pintar('seguidor:' + id + ':' + suyos.join(',') + ':' + quitados.join(','), texto, false, id);
    }

    // 📱 Los que SUMAN (06-10, móviles): tocan una copia; aquí sigue sonando todo.
    const sumas = puente.reparto && typeof puente.reparto.sumas === 'function' ? puente.reparto.sumas() : [];
    for (const { id, grupos } of sumas) {
      pintar('suma:' + id, '📱 ' + id + ' suma ' + grupos.map((grupo) => NOMBRES_DE_GRUPO[grupo] || grupo).join(', ') + ' (aquí también suenan)', false, id);
    }

    // 🎙 Grabadores de pistas (mando-grabador.js): uno por fila, y en la primera el botón de grabar todos a la vez.
    const grabadores = puente.reparto && typeof puente.reparto.grabadores === 'function' ? puente.reparto.grabadores() : [];
    const grabando = grabadores.length > 0 && puente.reparto.grabando();
    grabadores.forEach(({ id, grupos }, indice) => {
      const accion = indice > 0 ? null : grabando
        ? { texto: '⏹ Parar y guardar', alPulsar: () => puente.reparto.grabar(false) }
        : { texto: '⏺ Grabar las pistas', alPulsar: () => puente.reparto.grabar(true) };
      pintar('grabador:' + id + ':' + grupos.join(',') + (indice === 0 ? (grabando ? ':grabando' : ':parado') : ''), '🎙 Grabador ' + id + ': ' + grupos.map((grupo) => NOMBRES_DE_GRUPO[grupo] || grupo).join(', ') + (grabando ? ' · ⏺ grabando' : ' (copia; aquí sigue sonando)'), false, id, accion);
    });

    const altavoces = puente.reparto && typeof puente.reparto.altavoces === 'function' ? puente.reparto.altavoces() : [];
    const posiciones = window.NotasCompartidas && window.NotasCompartidas.envolvente ? window.NotasCompartidas.envolvente.POSICIONES : [];
    for (const { id, posicion, suma } of altavoces) {
      const nombre = (posiciones.find((una) => una.clave === posicion) || {}).nombre || posicion;
      pintar('altavoz:' + id + ':' + posicion, (suma ? '📱 ' : '🔈 ') + 'Altavoz ' + id + ' · ' + nombre + (suma ? ' (suma: giran los pads y rebotan los ecos también allí)' : ' (giran los pads, rebotan los ecos)'), false, id);
    }

    const conjunto = puente.conjunto;
    const companeros = conjunto && typeof conjunto.ids === 'function' ? conjunto.ids() : [];
    const lejos = conjunto && typeof conjunto.distancia === 'function' ? new Map(conjunto.distancia().map((uno) => [uno.id, uno])) : new Map();
    for (const id of companeros) {
      const aDistancia = lejos.get(id);
      const encaje = conjunto && typeof conjunto.estadoDe === 'function' ? conjunto.estadoDe(id) : null;
      let lineaDeEncaje = '';
      if (encaje) {
        const haceS = (performance.now() - encaje.recibidoMs) / 1000;
        const fueraDeSitio = encaje.compasMs !== null && Math.abs(encaje.compasMs) > 40;
        lineaDeEncaje = haceS > 10
          ? '\n⚠ sin noticias desde hace ' + Math.round(haceS) + ' s'
          : '\n' + (fueraDeSitio ? '⚠ ' : '⏱ ') + (encaje.sonando ? (encaje.genero ? encaje.genero + ' · ' : '') : 'en pausa · ')
            + (encaje.alineado ? 'compás a ' + (encaje.compasMs === null ? '—' : Math.abs(encaje.compasMs).toFixed(1)) + ' ms' : '⚠ sin alinear' + (encaje.motivo ? ': ' + encaje.motivo : ''))
            + (encaje.relojMs !== null ? ' · reloj ±' + Math.round(encaje.relojMs) + ' ms' : '')
            + (encaje.saltos ? ' · ' + encaje.saltos + ' saltos' : '') + (encaje.reinicios ? ' · ' + encaje.reinicios + ' reinicios' : '')
            + (encaje.cortes ? ' · ' + encaje.cortes + ' cortes allí (peor ' + encaje.peorCorteMs + ' ms)' : '');
      }
      const esReserva = typeof conjunto.esReserva === 'function' && conjunto.esReserva(id);
      const texto = (esReserva ? '🛟 Ravero ' + id + ' de reserva (callado; suena si este se cae)' : '🎼 Ravero ' + id + ' compone a la vez') + lineaDeEncaje + (aDistancia
        ? '\n🌍 a distancia, ' + aDistancia.retraso + ' compases: ' + aDistancia.cuentas.enviadas + ' notas enviadas · ' + aDistancia.cuentas.tocadas + ' suyas tocadas' + (aDistancia.cuentas.tarde ? ' · ' + aDistancia.cuentas.tarde + ' tarde' : '')
        : '');
      // ⚔ Duelo a aplausos (mando-duelo.js): con un compañero que compone, no con la reserva.
      const duelo = puente.duelo;
      const enDuelo = !!duelo && duelo.enDuelo() && duelo.rival() === id;
      const accion = !duelo || esReserva ? null
        : enDuelo ? { texto: '⏹ Parar el duelo', alPulsar: () => duelo.parar() }
          : { texto: '⚔ Duelo', alPulsar: () => duelo.empezar(id) };
      const datos = pintar('companero:' + id + (aDistancia ? ':lejos' : '') + (enDuelo ? ':duelo' : ''), texto + (enDuelo ? '\n' + textoDelDuelo(duelo.marcador()) : ''), !!aDistancia, id, accion);
      if (aDistancia && datos.volumen && !datos.volumen.dataset.enganchado) {
        datos.volumen.value = String(Math.round(aDistancia.volumen * 100));
        datos.volumen.addEventListener('input', () => conjunto.volumenDeLejos(id, Number(datos.volumen.value) / 100));
        datos.volumen.dataset.enganchado = '1';
      }
    }
    // Quien pide oírse «a distancia» con la llave de invitados espera a que el máster lo deje (segunda
    // revisión 06-10: sus notas sonarían en estos altavoces).
    const piden = conjunto && typeof conjunto.pendientesDeDistancia === 'function' ? conjunto.pendientesDeDistancia() : [];
    for (const id of piden) {
      pintar('pide:' + id, '🌍 Ravero ' + id + ' pide oírse a distancia (lo suyo sonaría aquí)', false, null, { texto: 'Dejar', alPulsar: () => conjunto.aprobarDistancia(id) });
    }

    for (const [clave, datos] of Array.from(filas.entries())) {
      if (!vistas.has(clave)) {
        datos.fila.remove();
        filas.delete(clave);
      }
    }
    seccion.style.display = vistas.size ? 'grid' : 'none';
  }

  /** El marcador del duelo en una línea: quién suena, aplausos y, al final, el ganador. */
  function textoDelDuelo(marcador) {
    if (!marcador) return '';
    const aplausos = '👏 ' + marcador.aplausos.A + ' – ' + marcador.aplausos.B;
    if (marcador.fase !== 'turnos') return '⚔ ' + aplausos + ' · ' + (marcador.ganador ? '🏆 gana ' + marcador.nombres[marcador.ganador] : 'empate: siguen los dos');
    const suena = marcador.quien === 'A' ? 'suena este' : marcador.quien === 'B' ? 'suena el rival' : 'empieza en nada';
    return '⚔ Turno ' + ((marcador.turno ?? -1) + 1) + '/' + marcador.turnos + ' · ' + suena + (marcador.quedanCompases !== null ? ' (' + marcador.quedanCompases + ' compases)' : '') + ' · ' + aplausos;
  }

  function iniciar() {
    setInterval(repintar, 1000);
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
