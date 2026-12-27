/**
 * MANDO MÓVIL — EL BAJO: LAS NOTAS DEL ACORDE, A TIEMPO, Y LA BANDA LE DEJA SITIO (2026-11-13)
 * =============================================================================================
 * El usuario: «añadir como instrumentos eléctrica y bajo». Un bajo en un teclado de piano no se siente
 * bajo: aquí el móvil enseña lo que toca un bajista — la raíz del acorde, su tercera, su quinta y la
 * octava — y las siete notas de la escala para caminar de un acorde a otro. Nunca hay nota mala.
 *
 *   {tipo:"bajo", cual, on, velocidad, nivel, sonido, acorde?, apagada?, callaElBajo?, t, retraso}
 *     cual        "raiz" | "tercera" | "quinta" | "octava" (del acorde) o "g0".."g6" (grado de la escala)
 *     on          true al pisar; false al soltar (la nota dura lo que dura el dedo, como un bajo)
 *     acorde      el que el móvil quiere (0..11, raíz primero); sin él, el que suena al LLEGAR
 *     apagada     con la palma: corta y seca
 *     callaElBajo false para que la banda NO se aparte (por defecto se aparta)
 *
 * La nota cae en su semicorchea (MandoInstrumento.momentoDelToque, como la txalaparta y el piano) y suena
 * con el sonido propio del teclado (mando-teclado-sonido.js). Mientras alguien toca el bajo en un móvil, el
 * grupo de bajo de Ravero se calla con un APORTE (MandoMovil.aportes.bajoDelMovil, como la subida): el fader
 * «Bajo» de la Mesa sigue siendo del usuario. Vuelve dos compases después de la última nota.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const NOTA_MAS_GRAVE = 28;            // Mi1: la cuerda al aire más grave de un bajo de cuatro
  const SONIDOS = ['bajo', 'bajo-slap', 'bajo-pua', 'contrabajo'];
  const DEL_ACORDE = ['raiz', 'tercera', 'quinta', 'octava'];
  const PASOS_PARA_VOLVER = 32;         // dos compases de 4/4 sin tocar y la banda recupera su bajo
  const SEGUNDOS_APAGADA = 0.18;
  const SEGUNDOS_MAXIMOS = 12;          // ninguna nota se queda colgada aunque se pierda su «soltar»

  const sonando = new Map();            // origen|cual → { midi, temporizador }
  let devolverElBajo = 0;

  function puente() { return window.MandoMovil; }
  // El contexto que SUENA: el del motor o, con la radio puesta, el de su reproductor (MandoMovil.dondeSuena, 13-11).
  function contexto() {
    const donde = window.MandoMovil && typeof window.MandoMovil.dondeSuena === 'function' ? window.MandoMovil.dondeSuena() : null;
    if (donde && donde.enRadio) return donde.ctx;
    return (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
  }
  function teclado() { return window.MandoTecladoSonido; }
  const traste = (nota, desde) => (((nota - desde) % 12) + 12) % 12;

  function acordeValido(acorde) {
    if (!Array.isArray(acorde) || acorde.length < 2 || acorde.length > 6) return null;
    return acorde.every((nota) => Number.isInteger(nota) && nota >= 0 && nota < 12) ? acorde : null;
  }

  function acordeVivo() {
    const voz = puente() && puente().voz;
    if (!voz) return null;
    return voz.acorde() || voz.notasDelRobot().slice(0, -1).map((nota) => nota % 12);
  }

  /** La nota (midi) de `cual`: la raíz entre Mi1 y Re#2, y lo demás por encima de ella. */
  function notaDe(cual, acorde, escala) {
    if (DEL_ACORDE.includes(cual)) {
      if (!acorde || !acorde.length) return null;
      const raiz = NOTA_MAS_GRAVE + traste(acorde[0], NOTA_MAS_GRAVE);
      if (cual === 'raiz') return raiz;
      if (cual === 'octava') return raiz + 12;
      // Una quinta del rock (dos notas) no tiene tercera: se toca la quinta.
      const otra = cual === 'tercera' && acorde.length >= 3 ? acorde[1] : acorde[acorde.length >= 3 ? 2 : 1];
      return raiz + traste(otra, acorde[0]);
    }
    const grado = /^g(\d)$/.exec(String(cual));
    if (!grado || !escala || !Array.isArray(escala.grados)) return null;
    const indice = Number(grado[1]);
    if (indice >= escala.grados.length) return null;
    return NOTA_MAS_GRAVE + traste(escala.tonica, NOTA_MAS_GRAVE) + escala.grados[indice];
  }

  // --- la banda se aparta --------------------------------------------------------------------------------

  function apartarElBajo(ctx) {
    const p = puente();
    if (!p) return;
    p.aportes = p.aportes || {};
    if (!p.aportes.bajoDelMovil) {
      p.aportes.bajoDelMovil = { bajo: -1 };
      if (window.MandoDesvio && typeof window.MandoDesvio.asegurarDesvioEnvios === 'function') window.MandoDesvio.asegurarDesvioEnvios(ctx);
    }
    clearTimeout(devolverElBajo);
    const paso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0.125;
    devolverElBajo = setTimeout(devolverLoSuyo, Math.max(1, PASOS_PARA_VOLVER * (paso > 0 ? paso : 0.125)) * 1000);
  }

  function devolverLoSuyo() {
    clearTimeout(devolverElBajo);
    // Con una nota aún pisada no se devuelve: se vuelve a mirar dentro de un rato.
    if (sonando.size) {
      devolverElBajo = setTimeout(devolverLoSuyo, 2000);
      return;
    }
    const p = puente();
    if (p && p.aportes) delete p.aportes.bajoDelMovil;
  }

  // --- tocar y soltar --------------------------------------------------------------------------------------

  function soltarClave(clave, segundos) {
    const nota = sonando.get(clave);
    if (!nota) return;
    clearTimeout(nota.temporizador);
    sonando.delete(clave);
    teclado()?.soltar(nota.midi, segundos);
  }

  function horaDelToque(dato, ctx) {
    const instrumento = window.MandoInstrumento;
    const toque = { t: dato.t, retraso: dato.retraso, llegada: ctx.currentTime };
    const enLaRejilla = instrumento && typeof instrumento.momentoDelToque === 'function' ? instrumento.momentoDelToque(toque) : null;
    return Number.isFinite(enLaRejilla) ? enLaRejilla : ctx.currentTime;
  }

  function pisar(dato, origen) {
    const ctx = contexto();
    if (!ctx || !teclado()) return;
    const escala = window.MandoInstrumento && typeof window.MandoInstrumento.escalaViva === 'function' ? window.MandoInstrumento.escalaViva() : null;
    const midi = notaDe(dato.cual, acordeValido(dato.acorde) || acordeVivo(), escala);
    if (!Number.isInteger(midi)) return;
    const clave = origen + '|' + dato.cual;
    soltarClave(clave, 0.03);   // pisar otra vez la misma: ataque nuevo
    const hora = horaDelToque(dato, ctx);
    const apagada = dato.apagada === true;
    const sonido = SONIDOS.includes(dato.sonido) ? dato.sonido : 'bajo';
    const fuerza = Number.isFinite(Number(dato.velocidad)) ? Math.max(0.2, Math.min(1, Number(dato.velocidad))) : 0.75;
    const ajustes = apagada ? { apagado: 0.8, brillo: 0.3 } : null;
    // 🎚 Por el canal de este móvil (mando-sonido-propio.js, 24-12): su volumen, su espacio y su eco.
    if (!teclado().tocar(midi, sonido, Number(dato.nivel), fuerza, ajustes, origen, hora, { canalDe: 'bajo' })) {
      teclado().precargar(sonido);
      return;
    }
    if (dato.callaElBajo !== false) apartarElBajo(ctx);
    const dura = apagada ? SEGUNDOS_APAGADA : SEGUNDOS_MAXIMOS;
    const espera = Math.max(0, hora - ctx.currentTime) + dura;
    sonando.set(clave, { midi, temporizador: setTimeout(() => soltarClave(clave, apagada ? 0.05 : undefined), espera * 1000) });
  }

  function recibir(dato) {
    const origen = (dato.origen && dato.origen.id) || 'mando';
    try {
      if (dato.on === true) pisar(dato, origen);
      else if (dato.cual === '*') {
        for (const clave of [...sonando.keys()]) if (clave.startsWith(origen + '|')) soltarClave(clave);
      } else soltarClave(origen + '|' + dato.cual);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'el bajo del mando');
    }
  }

  /** Pánico y relé caído: todo callado y la banda recupera su bajo. */
  function callar() {
    for (const clave of [...sonando.keys()]) soltarClave(clave, 0.08);
    clearTimeout(devolverElBajo);
    const p = puente();
    if (p && p.aportes) delete p.aportes.bajoDelMovil;
  }

  function iniciar() {
    const p = puente();
    if (!p || !p.extensiones) return;
    p.extensiones.bajo = { recibir, soltar: callar };
    p.bajo = { recibir, callar, notaDe, cuantas: () => sonando.size, apartado: () => Boolean(puente()?.aportes?.bajoDelMovil) };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
