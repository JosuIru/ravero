/**
 * MANDO MÓVIL — DIRIGIR LA BANDA (2026-11-18)
 * ===========================================
 * La banda de la canción que suena, en el móvil, y las órdenes de dirigir-la-banda.js («calla», «vuelve», «ahora tú»).
 * Aquí no se decide nada: se cuenta lo que dice DirigirLaBanda y se le pasan las órdenes, con el apodo de quien las dio.
 *
 *   {tipo:"banda", accion:"mira"}                      el móvil tiene la banda a la vista; lo repite cada pocos segundos
 *   {tipo:"banda", accion:"orden", musico, orden}      orden: calla | vuelve | palabra | suelta | todos  (DIRECCIÓN)
 *   {tipo:"banda", accion:"llegada", nombre}           cómo cae el drop (como-cae-el-drop.js): una de las cartas   (DIRECCIÓN)
 *
 *   → {tipo:"banda", musicos:[{id, emoji, nombre, papel, grupo, suena, callado, apartado, palabra, entrando, descansa}],
 *      palabra:{musico, compasesQueQuedan}|null, aviso, compasesDeLaPalabra}     a todos, y solo cuando cambia
 *      (`aviso`: «el saxo no puede entrar en esta parte de la canción», unos segundos)
 *      + llegada:{cartas:[{nombre, rotulo}], elegida}|null   las dos cartas de la subida que suena, en club (null si no hay)
 *   → {tipo:"acuse", accion:"banda", aceptada, dicho}                     a quien dio la orden: `dicho` es lo que va a
 *                                                                         pasar (o por qué no), dicho para una persona
 *
 * Solo se cuenta mientras algún móvil mira (su último «mira» hace menos de SEGUNDOS_QUE_VALE_UNA_MIRADA): si nadie mira,
 * DirigirLaBanda deja de escuchar las notas del motor y aquí no queda temporizador.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const SEGUNDOS_QUE_VALE_UNA_MIRADA = 8;
  // Las luces de «suena» cambian varias veces por compás: más deprisa que esto sería gastar relé en un parpadeo.
  const CADA_CUANTO_SE_CUENTA_MS = 400;

  let ultimaMirada = 0;
  let temporizador = null;
  let firmaEnviada = '';

  function puente() { return window.MandoMovil; }

  function contar(aunqueNoCambie) {
    const p = puente();
    const banda = window.DirigirLaBanda;
    if (!p || typeof p.enviar !== 'function' || !banda) return;
    let estado = null;
    try {
      banda.musicos();   // mirar: mantiene despierta su escucha mientras haya un móvil delante
      estado = banda.estado();
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'la banda para el mando');
      return;
    }
    const subida = banda.llegada && typeof banda.llegada.estado === 'function' ? banda.llegada.estado() : null;
    const llegada = subida && Array.isArray(subida.cartas) && subida.cartas.length ? { cartas: subida.cartas, elegida: subida.elegida || '' } : null;
    const mensaje = { v: 1, tipo: 'banda', musicos: estado.musicos, palabra: estado.palabra, aviso: estado.aviso, compasesDeLaPalabra: banda.COMPASES_DE_LA_PALABRA, llegada };
    const firma = JSON.stringify([mensaje.musicos, mensaje.palabra, mensaje.aviso, mensaje.llegada]);
    if (firma === firmaEnviada && !aunqueNoCambie) return;
    firmaEnviada = firma;
    p.enviar(mensaje);
  }

  function vuelta() {
    if (Date.now() - ultimaMirada > SEGUNDOS_QUE_VALE_UNA_MIRADA * 1000) {
      clearInterval(temporizador);
      temporizador = null;
      firmaEnviada = '';   // el próximo que mire la recibe entera
      return;
    }
    contar(false);
  }

  function recibir(dato) {
    const banda = window.DirigirLaBanda;
    if (!banda) return;
    ultimaMirada = Date.now();
    if (!temporizador) temporizador = setInterval(vuelta, CADA_CUANTO_SE_CUENTA_MS);
    if (dato.accion === 'orden') {
      const quien = typeof dato.de === 'string' ? dato.de.slice(0, 24) : 'mando';
      let respuesta = { ok: false, dicho: 'no he podido' };
      try {
        respuesta = banda.ordenar(typeof dato.musico === 'string' ? dato.musico : '', String(dato.orden || ''), { quien });
      } catch (error) {
        window.RedDeFallos?.avisar(error, 'una orden a la banda desde el mando');
      }
      puente()?.enviar?.({ v: 1, tipo: 'acuse', accion: 'banda', aceptada: Boolean(respuesta.ok), motivo: null, dicho: respuesta.dicho || null, para: dato.origen && dato.origen.id });
    }
    if (dato.accion === 'llegada') {
      let dicho = '';
      try { dicho = (banda.llegada && banda.llegada.elegir(typeof dato.nombre === 'string' ? dato.nombre : '')) || ''; } catch (error) { window.RedDeFallos?.avisar(error, 'elegir cómo cae el drop desde el mando'); }
      puente()?.enviar?.({ v: 1, tipo: 'acuse', accion: 'banda', aceptada: Boolean(dicho), motivo: null, dicho: dicho || 'ahora no hay ninguna subida que elegir', para: dato.origen && dato.origen.id });
    }
    // Quien acaba de mirar (o de ordenar) la recibe ya, aunque no haya cambiado: puede ser un móvil recién llegado.
    contar(true);
  }

  function soltar() {
    // Que se vaya un móvil no devuelve a nadie: las órdenes son de la canción, no del móvil (el pánico sí: p.banda.soltar).
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.banda = { recibir, soltar };
    p.banda = { soltar: () => { try { window.DirigirLaBanda?.ordenar('', 'todos'); } catch (error) { window.RedDeFallos?.avisar(error, 'soltar la banda desde el mando'); } } };
    // Lo ordenado desde el ordenador (cajón 🎻) también se cuenta a los móviles que miran.
    document.addEventListener('ravero:banda', () => { if (temporizador) contar(false); });
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
