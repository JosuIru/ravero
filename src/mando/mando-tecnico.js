/**
 * MANDO MÓVIL — «🎚 EL TÉCNICO»: la mesa de dub en cualquier género, desde el móvil (2026-12-24)
 * ============================================================================================
 * El usuario: «podríamos tener un instrumento que sería “el técnico”, parecido al que usamos en dub, pero que lo
 * podríamos extender o activar en el mando a cualquier género». Quien toca la mesa es TecnicoDeDub (tecnico-de-dub.js):
 * aquí solo llegan los encargos del móvil y se cuenta a todos cómo está.
 *
 *   móvil → Ravero   {tipo:'tecnico', nivel:0..3}      que toque solo: apagado, suave, medio, a tope
 *                    {tipo:'tecnico', base:true|false}  solo batería y bajo, y la banda de vuelta (en el uno)
 *                    {tipo:'tecnico', gesto}            un gesto a tiempo: caja, melodia, muelle, reves, cinta, bajo, sirena
 *                    {tipo:'tecnico'}                   ¿cómo está?
 *   Ravero → todos   {tipo:'tecnico-estado', nivel, base, delGenero, mezcla, sePuede, gestos, ultimo}
 *                    ultimo (25-12): lo último que ha salido por la mesa, {gesto, numero, pedido, falta} o null; `falta` son
 *                    los segundos hasta que suena (negativo: hace cuánto sonó). El móvil lo enseña: «¿qué está haciendo?».
 *
 * Con la radio puesta toca otro, más sencillo, sobre la canción entera (mando-tecnico-en-la-radio.js): `radio:true` y en
 * `gestos`, los que ahí se pueden.
 *
 * El nivel es de la sala, no de un móvil: sigue puesto aunque se vaya quien lo encendió, y cualquiera con permiso de
 * efectos lo ve y lo quita. La banda callada, no: si se va un móvil, vuelve. El pánico lo suelta todo.
 * Como todo el mando: hasta que se enciende no publica nada. Sin global propio: window.MandoMovil.tecnico.
 */
(function () {
  'use strict';

  const CADA_REPASO_MS = 700;    // el género y la mezcla cambian solos, y lo último que ha hecho el técnico: se cuenta si ha cambiado algo
  let ultimaFirma = '';
  let repaso = null;

  const puente = () => window.MandoMovil;
  const mesa = () => window.TecnicoDeDub && window.TecnicoDeDub.mando;

  /** El de la radio, si es lo que suena; si no, null. */
  const enLaRadio = () => (puente()?.tecnicoEnLaRadio?.suena() ? puente().tecnicoEnLaRadio : null);

  /** Lo último que ha hecho el que toca ahora (el del directo o el de la radio), con lo que falta para oírlo. */
  function loUltimo(deLaRadio) {
    const hecho = deLaRadio ? deLaRadio.estado().ultimo : (typeof mesa().ultimo === 'function' ? mesa().ultimo() : null);
    const contexto = deLaRadio ? puente().dondeSuena?.()?.ctx : window.audioCtx;
    if (!hecho || !contexto) return null;
    return { gesto: hecho.gesto, numero: hecho.numero, pedido: hecho.pedido === true, falta: Math.round((hecho.cuando - contexto.currentTime) * 10) / 10 };
  }

  function comoEsta() {
    const deLaRadio = enLaRadio();
    const estado = Object.assign(mesa().estado(), { gestos: mesa().GESTOS, ultimo: loUltimo(deLaRadio) });
    return deLaRadio ? Object.assign(estado, { radio: true, sePuede: true, base: false, delGenero: false, mezcla: false, gestos: deLaRadio.GESTOS }) : estado;
  }

  /** Lo que tiene que cambiar para volver a contarlo: el `falta` de lo último corre solo y no cuenta. */
  const firmaDe = (estado) => JSON.stringify(Object.assign({}, estado, { ultimo: estado.ultimo && estado.ultimo.numero }));

  function contar(aunqueNoCambie) {
    if (!mesa() || typeof puente()?.enviar !== 'function') return;
    puente().tecnicoEnLaRadio?.atender();   // la radio puede empezar o acabar con el nivel puesto
    const estado = comoEsta();
    const firma = firmaDe(estado);
    if (firma === ultimaFirma && !aunqueNoCambie) return;
    ultimaFirma = firma;
    puente().enviar(Object.assign({ v: 1, tipo: 'tecnico-estado' }, estado));
  }

  function recibir(dato) {
    if (!mesa()) return;
    repaso ??= setInterval(() => contar(false), CADA_REPASO_MS);
    mesa().escuchar();
    const { nivel, base, gesto } = dato;
    if (nivel === undefined && base === undefined && gesto === undefined) { contar(true); return; }
    if (Number.isFinite(nivel)) mesa().ponerNivel(nivel);
    if (typeof base === 'boolean') mesa().ponerBase(base);
    if (typeof gesto === 'string' && !(enLaRadio() || mesa()).pedir(gesto) && mesa().GESTOS.includes(gesto)) {
      puente().enviar({ v: 1, tipo: 'acuse', accion: 'tecnico', aceptada: false, motivo: 'radio', para: dato.origen && dato.origen.id });
    }
    contar(false);
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.tecnico = { recibir, soltar: () => { if (mesa()?.estado().base) { mesa().ponerBase(false); contar(false); } } };
    p.tecnico = { soltarTodo: () => { mesa()?.soltarTodo(); puente().tecnicoEnLaRadio?.soltarTodo(); contar(false); } };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
