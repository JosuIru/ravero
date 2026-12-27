/**
 * LA PANTALLA DEL PÚBLICO (2026-10-06): lo de la sala, también en el proyector
 * ============================================================================
 * Ravero Imagen (la pantalla del proyector) puede enseñar, encima de los vídeos, lo que pasa en la
 * fiesta: el QR para que los invitados entren a tocar, cuántos móviles hay, quién toca qué (los
 * ordenadores de la sala), las reacciones que llegan y la votación del siguiente estilo en vivo.
 *
 * Aquí solo se cuenta; Imagen decide si lo enseña (su casilla «👥 Pantalla del público», o el mando 🎬).
 *   · `publico` cada CADA_MS, solo si hay pantallas de Imagen: estilo, móviles, ordenadores y el QR.
 *     El QR viaja como la MATRIZ de cuadros (una cadena de 0 y 1), no como SVG: Imagen lo pinta en
 *     un lienzo y no mete en su página nada que llegue por la red.
 *   · `reaccion` y `votacion` no hace falta mandarlas: lo que Ravero manda sin `para` el relé ya lo
 *     reparte a móviles Y pantallas.
 *
 * §0: inerte hasta que el mando se enciende; sin pantallas no manda nada. Sin global nuevo:
 * MandoMovil.publico.
 */
(function () {
  'use strict';

  const CADA_MS = 3000;
  const QR_CADA_MS = 30000; // el QR casi nunca cambia: se repite por si una pantalla entra tarde

  let ultimoQr = 0;
  let firmaDelQr = null;

  function hayPantallas() {
    const puente = window.MandoMovil;
    return !!puente && typeof puente.pantallasDeImagen === 'function' && puente.pantallasDeImagen() > 0;
  }

  /** La matriz del QR de invitados: { n: lado, bits: '0101…' }, o null sin generador o sin sala. */
  function matrizDelQr() {
    const puente = window.MandoMovil;
    if (typeof window.qrcode !== 'function' || !puente || typeof puente.enlaceDeInvitados !== 'function') return null;
    try {
      const codigo = window.qrcode(0, 'M');
      codigo.addData(puente.enlaceDeInvitados());
      codigo.make();
      const lado = codigo.getModuleCount();
      let bits = '';
      for (let fila = 0; fila < lado; fila += 1) for (let columna = 0; columna < lado; columna += 1) bits += codigo.isDark(fila, columna) ? '1' : '0';
      return { n: lado, bits: bits };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'preparar el QR para la pantalla del público');
      return null;
    }
  }

  /** Quién toca, en frases cortas: los ordenadores de la sala (como «🔗 Conectados», sin botones). */
  function ordenadores() {
    const puente = window.MandoMovil;
    const lineas = [];
    const reparto = puente.reparto;
    if (reparto && typeof reparto.seguidores === 'function') {
      const nombres = { bateria: 'batería', bajo: 'bajo', armonia: 'armonía', melodia: 'melodía' };
      for (const { grupos } of reparto.seguidores()) lineas.push('🔊 Un ordenador toca ' + grupos.map((grupo) => nombres[grupo] || grupo).join(' y '));
    }
    if (reparto && typeof reparto.altavoces === 'function' && reparto.altavoces().length) lineas.push('🔈 Sonido envolvente: ' + (reparto.altavoces().length + 1) + ' altavoces');
    const conjunto = puente.conjunto;
    if (conjunto && typeof conjunto.ids === 'function') {
      for (const id of conjunto.ids()) {
        const encaje = typeof conjunto.estadoDe === 'function' ? conjunto.estadoDe(id) : null;
        if (typeof conjunto.esReserva === 'function' && conjunto.esReserva(id)) continue; // la reserva no se anuncia
        lineas.push('🎼 Otro Ravero compone a la vez' + (encaje && encaje.genero ? ': ' + encaje.genero : ''));
      }
    }
    return lineas.slice(0, 6);
  }

  let pantallasAntes = 0;
  function contar() {
    if (!hayPantallas()) {
      pantallasAntes = 0;
      return;
    }
    const puente = window.MandoMovil;
    // Una pantalla nueva no espera 30 s al QR.
    if (puente.pantallasDeImagen() > pantallasAntes) firmaDelQr = null;
    pantallasAntes = puente.pantallasDeImagen();
    const estado = typeof puente.estado === 'function' ? puente.estado() : null;
    const mensaje = {
      v: 1, tipo: 'publico', para: 'pantallas',
      genero: estado && typeof estado.genero === 'string' ? estado.genero : null,
      moviles: typeof puente.mandos === 'function' ? puente.mandos() : null,
      ordenadores: ordenadores(),
    };
    const ahora = Date.now();
    if (ahora - ultimoQr >= QR_CADA_MS || firmaDelQr === null) {
      const qr = matrizDelQr();
      if (qr) {
        mensaje.qr = qr;
        ultimoQr = ahora;
        firmaDelQr = qr.bits;
      }
    }
    puente.enviar(mensaje);
  }

  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente) return;
    setInterval(contar, CADA_MS);
    puente.publico = {
      contar: contar,
    };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
