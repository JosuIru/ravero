/**
 * NOTAS COMPARTIDAS entre Raveros (2026-10-05)
 * ============================================
 * Los embudos del motor por los que pasa casi toda nota (triggerInstrumentOneShotAt y
 * triggerKick/Snare/Hat/Clap) preguntan aquí, con un gancho de una línea, antes de sonar:
 *
 *   if (window.NotasCompartidas?.nota(midi, time, dur, vel, opciones)) return null;
 *   if (window.NotasCompartidas?.golpe('kick', time, vel, extra)) return;
 *
 * Aquí se apuntan quienes quieren VER las notas (`escuchar`):
 *   · el reparto de pistas (mando-reparto.js): devuelve true y la nota no suena aquí, viaja a otro
 *     ordenador que la toca a la vez;
 *   · el enlace a distancia (`crearEnlace`, abajo): la copia —sigue sonando aquí— y la manda a otra
 *     casa, que la toca D compases después.
 * Sin nadie apuntado, `nota` y `golpe` devuelven false en la primera línea: el motor suena igual.
 *
 * Las notas que llegan de otro Ravero se tocan con `tocarDeFuera`, que las marca para que nadie las
 * vuelva a mandar (si no, dos casas enlazadas se las devolverían una a otra para siempre).
 *
 * POR QUÉ EN COMPASES Y NO EN HORAS (el enlace a distancia). Por internet una nota tarda 50-150 ms
 * y el planificador solo va 0,1-0,25 s por delante: no llega a tiempo. Así que viaja con su POSICIÓN
 * (compás y fracción) y la otra casa la toca en SU rejilla D compases más tarde, como NINJAM. Cada
 * casa oye lo suyo en directo y lo de la otra una frase después, siempre a tempo, sin que importe la
 * precisión del reloj. Con D = 4 (una frase) la armonía sigue encajando: las progresiones suelen
 * repetirse cada 4; con 1, el acorde de la otra casa iría un compás tarde contra el de aquí.
 */
(function () {
  'use strict';

  const oyentes = [];
  let tocandoDeFuera = false;

  function nota(midi, time, duration, velocity, opciones) {
    if (oyentes.length === 0 || tocandoDeFuera) return false;
    let desviada = false;
    for (const oyente of oyentes) {
      if (typeof oyente.nota === 'function' && oyente.nota(midi, time, duration, velocity, opciones || {}) === true) desviada = true;
    }
    return desviada;
  }

  function golpe(pista, time, velocity, extra) {
    if (oyentes.length === 0 || tocandoDeFuera) return false;
    let desviado = false;
    for (const oyente of oyentes) {
      if (typeof oyente.golpe === 'function' && oyente.golpe(pista, time, velocity, extra) === true) desviado = true;
    }
    return desviado;
  }

  /** A qué grupo (voz) pertenece una pista, por su nombre: bateria · bajo · armonia · melodia. Lo usan el
   *  reparto de la red (mando-reparto.js) y el reparto de una quedada (quedada.js): un solo vocabulario. */
  function grupoDePista(pista) {
    const nombre = String(pista || '').toLowerCase();
    if (/kick|snare|hihat|hat|clap|perc|drum|tom|ride|crash|cymbal/.test(nombre)) return 'bateria';
    if (/bass|sub\b|^sub|808/.test(nombre)) return 'bajo';
    if (/chord|pad|texture|cama|arp|keys|piano|organ|string|comp|rhythm|ritm/.test(nombre)) return 'armonia';
    return 'melodia';
  }

  function escuchar(oyente) {
    oyentes.push(oyente);
    return () => {
      const indice = oyentes.indexOf(oyente);
      if (indice >= 0) oyentes.splice(indice, 1);
    };
  }

  /** Toca algo que llegó de otro Ravero sin que nadie lo vuelva a compartir. */
  function tocarDeFuera(tocar) {
    tocandoDeFuera = true;
    try {
      return tocar();
    } finally {
      tocandoDeFuera = false;
    }
  }

  // --- La rejilla de aquí ------------------------------------------------------------------------
  function pasosPorCompas() {
    return Number(window.STEPS) || 16;
  }

  /** En qué compás (con decimales) cae un tiempo de audio de aquí, según el planificador. */
  function compasDeTiempo(tiempoAudio) {
    const st = window.state;
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!st || !(duracionPaso > 0) || !Number.isFinite(Number(st.nextNoteTime))) return null;
    return (Number(st.playbackStepCounter) + (Number(tiempoAudio) - Number(st.nextNoteTime)) / duracionPaso) / pasosPorCompas();
  }

  /** El tiempo de audio de aquí de una posición en compases (a tempo constante desde ahora). */
  function tiempoDeCompas(compas) {
    const st = window.state;
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    if (!st || !(duracionPaso > 0) || !Number.isFinite(Number(st.nextNoteTime))) return null;
    return Number(st.nextNoteTime) + (compas * pasosPorCompas() - Number(st.playbackStepCounter)) * duracionPaso;
  }

  function destinoDe(pista) {
    const canales = window.channels || {};
    return (canales[pista] && canales[pista].input) || window.masterBus || (window.audioCtx && window.audioCtx.destination);
  }

  /** Solo los ajustes simples de una nota (números, textos cortos, sí/no): lo demás no viaja. */
  function opcionesQueViajan(opciones) {
    const limpias = {};
    for (const clave of Object.keys(opciones || {})) {
      const valor = opciones[clave];
      if (clave.charAt(0) === '_') continue;
      // Redondeado (06-10, revisión): con todos sus decimales una nota pesaba ~340 B y un lote de 60
      // pasaba de los 16 KB del relé, que lo tira sin avisar.
      if (typeof valor === 'number' ? Number.isFinite(valor) : typeof valor === 'string' ? valor.length <= 60 : typeof valor === 'boolean') limpias[clave] = typeof valor === 'number' ? Math.round(valor * 10000) / 10000 : valor;
    }
    return limpias;
  }

  /**
   * Parte una lista en lotes de como mucho `maximo` caracteres de JSON (12 KB: el relé de la nube tira
   * en silencio lo que pase de 16 KB, y el sobre del mensaje también cuenta).
   */
  const TOPE_DE_LOTE = 12000;
  function partirPorTamano(lista, maximo = TOPE_DE_LOTE) {
    const lotes = [];
    let lote = [];
    let tamano = 0;
    for (const elemento of lista) {
      const suyo = JSON.stringify(elemento).length + 1;
      if (lote.length && tamano + suyo > maximo) {
        lotes.push(lote);
        lote = [];
        tamano = 0;
      }
      lote.push(elemento);
      tamano += suyo;
    }
    if (lote.length) lotes.push(lote);
    return lotes;
  }

  /**
   * Lo que llega de OTRA casa, saneado (06-10, revisión): no es de fiar. Nota MIDI entera 0-127, fuerza y
   * duración acotadas, sin opciones internas (las que empiezan por «_») y solo de tipos conocidos.
   */
  const TIPOS_DE_NOTA = ['n', 'kick', 'snare', 'hihat', 'clap'];
  function notaSaneada(nota) {
    if (!nota || typeof nota !== 'object' || TIPOS_DE_NOTA.indexOf(nota.k) < 0) return null;
    const limpia = { k: nota.k, v: Math.max(0, Math.min(1.2, Number(nota.v) || 0)) };
    if (nota.k === 'n') {
      const midi = Math.round(Number(nota.m));
      if (!(midi >= 0 && midi <= 127)) return null;
      limpia.m = midi;
      limpia.d = Math.max(0.01, Math.min(8, Number(nota.d) || 0.2));
      limpia.o = opcionesQueViajan(nota.o);
      // Lo que suene a volumen, acotado: una nota de fuera no puede pedir diez veces el volumen.
      for (const clave of Object.keys(limpia.o)) {
        if (/volume|volumen|gain|ganancia|velocity|fuerza/i.test(clave) && typeof limpia.o[clave] === 'number') limpia.o[clave] = Math.max(0, Math.min(1.5, limpia.o[clave]));
      }
    } else if (nota.x !== undefined) {
      limpia.x = typeof nota.x === 'number' ? Math.max(0, Math.min(1, nota.x)) : opcionesQueViajan(nota.x);
    }
    if (Number.isFinite(Number(nota.c))) limpia.c = Number(nota.c);
    if (Number.isFinite(Number(nota.h))) limpia.h = Number(nota.h);
    return limpia;
  }

  /**
   * Toca una nota ya en tiempo de audio de aquí (la forma de las notas: {k, m, d, v, o, x}). `volumen`
   * (0..1) escala su fuerza: lo de la otra casa, más bajo si se quiere.
   */
  function tocarNota(nota, cuando, volumen = 1) {
    const ctx = window.audioCtx;
    if (!ctx) return false;
    const escala = Number.isFinite(Number(volumen)) ? Math.max(0, Math.min(1, Number(volumen))) : 1;
    if (escala === 0) return false;
    const escalada = escala === 1 ? nota : Object.assign({}, nota, { v: (Number(nota.v) || (nota.k === 'n' ? 0.8 : 1)) * escala });
    try {
      return tocarDeFuera(() => tocarYa(escalada, cuando, ctx));
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'tocar una nota que llega de otro Ravero');
      return false;
    }
  }

  function tocarYa(nota, cuando, ctx) {
    if (nota.k === 'n') {
      if (typeof window.triggerInstrumentOneShotAt !== 'function') return false;
      window.triggerInstrumentOneShotAt(Number(nota.m), cuando, Number(nota.d) || 0.2, Number(nota.v) || 0.8, Object.assign({}, nota.o || {}));
    } else if (nota.k === 'kick' && typeof window.triggerKick === 'function') {
      window.triggerKick(ctx, destinoDe('kick'), cuando, Number(nota.v) || 1);
    } else if (nota.k === 'snare' && typeof window.triggerSnare === 'function') {
      window.triggerSnare(ctx, destinoDe('snare'), cuando, Number(nota.v) || 1, nota.x && typeof nota.x === 'object' ? nota.x : undefined);
    } else if (nota.k === 'hihat' && typeof window.triggerHat === 'function') {
      window.triggerHat(ctx, destinoDe('hihat'), cuando, Number(nota.v) || 1, typeof nota.x === 'number' ? nota.x : undefined);
    } else if (nota.k === 'clap' && typeof window.triggerClap === 'function') {
      window.triggerClap(ctx, destinoDe('clap'), cuando, Number(nota.v) || 1);
    } else {
      return false;
    }
    return true;
  }

  /**
   * UN ENLACE A DISTANCIA con otra casa: lo que suena aquí se copia y se manda (en lotes cada
   * 250 ms: no hay prisa, se toca D compases después), y lo que llega se toca en la rejilla de aquí.
   *   enviar(notas)        → cómo mandar un lote (cada nota lleva `c`: su compás de aquí, con decimales)
   *   desplazamiento()     → compás de la otra casa − compás de aquí (0 si cuentan igual)
   *   retraso()            → D, en compases
   *   volumen()            → 0..1, cuánto se oye lo de la otra casa (opcional, 1)
   */
  function crearEnlace({ enviar, desplazamiento, retraso, volumen = () => 1 }) {
    const pendientes = [];
    let temporizador = 0;
    const cuentas = { enviadas: 0, recibidas: 0, tocadas: 0, tarde: 0 };

    function apuntar(notaQueSale, tiempoAudio) {
      const compas = compasDeTiempo(tiempoAudio);
      if (compas === null || !(window.state && window.state.playing)) return;
      notaQueSale.c = Math.round(compas * 100000) / 100000;
      pendientes.push(notaQueSale);
      cuentas.enviadas += 1;
      if (!temporizador) {
        temporizador = setTimeout(() => {
          temporizador = 0;
          for (const lote of partirPorTamano(pendientes.splice(0))) enviar(lote);
        }, 250);
      }
    }

    const quitar = escuchar({
      nota(midi, time, duration, velocity, opciones) {
        if (!opciones._capaApilada) apuntar({ k: 'n', m: midi, d: duration, v: velocity, o: opcionesQueViajan(opciones) }, time);
        return false; // se copia: aquí sigue sonando
      },
      golpe(pista, time, velocity, extra) {
        const notaQueSale = { k: pista, v: velocity };
        if (typeof extra === 'number') notaQueSale.x = extra;
        else if (extra && typeof extra === 'object') notaQueSale.x = opcionesQueViajan(extra);
        apuntar(notaQueSale, time);
        return false;
      },
    });

    // EN COLA HASTA SU COMPÁS. Con D = 4 una nota llega unos 8 s antes de sonar; si su hora se calculara
    // al llegar, un cambio de tempo entre medias (el de Ravero respira por secciones) la dejaría fuera de
    // la rejilla. Se guarda con su compás de AQUÍ y se programa cuando faltan menos de 3/4 de compás,
    // con el tempo de ese momento.
    const enCola = [];
    let vigia = 0;
    const ANTES_DE_SU_COMPAS = 0.75;
    // LA REJILLA DE AQUÍ SE REINICIA AL DAR AL PLAY (2026-10-06, el usuario: «he pausado y al darle al
    // play se ha desincronizado»). playback-start pone el contador de pasos a 0, así que una nota en cola
    // para el compás 41 pasaba a estar 41 compases en el FUTURO y sonaba entonces, fuera de sitio. Si
    // aquí se para o el compás retrocede, la cola se vacía: lo de la otra casa vuelve a entrar limpio.
    let compasVisto = null;
    let enPausa = false;
    function vaciar() {
      enCola.length = 0;
      pendientes.length = 0;
    }

    function recibir(notas) {
      const salto = desplazamiento();
      if (typeof salto !== 'number' || !Number.isFinite(salto)) return; // aún no se sabe dónde cae: nada
      const espera = Number(retraso()) || 0;
      // 400: lo que cabe en un lote de 12 KB del emisor (segunda revisión 06-10: con 120 se tiraban en
      // silencio las de más con charles densos).
      for (const cruda of Array.isArray(notas) ? notas.slice(0, 400) : []) {
        const una = notaSaneada(cruda);
        if (!una) continue;
        cuentas.recibidas += 1;
        // Su compás → el de aquí (− desplazamiento), D compases después.
        if (Number.isFinite(Number(una.c))) enCola.push({ compas: Number(una.c) - salto + espera, nota: una });
      }
      if (enCola.length > 4000) enCola.splice(0, enCola.length - 4000); // una casa que no para de mandar sin que aquí suene
      if (!vigia) vigia = setInterval(programarLoQueToca, 100);
    }

    function programarLoQueToca() {
      const ctx = window.audioCtx;
      if (!ctx || ctx.state !== 'running' || !(window.state && window.state.playing)) {
        enPausa = true;
        return;
      }
      const ahora = compasDeTiempo(ctx.currentTime);
      if (ahora === null) return;
      if (enPausa || (compasVisto !== null && ahora < compasVisto - 1)) {
        vaciar();
        cuentas.vaciados = (cuentas.vaciados || 0) + 1;
      }
      enPausa = false;
      compasVisto = ahora;
      for (let i = enCola.length - 1; i >= 0; i -= 1) {
        const pendiente = enCola[i];
        if (pendiente.compas - ahora > ANTES_DE_SU_COMPAS) continue;
        enCola.splice(i, 1);
        const cuando = tiempoDeCompas(pendiente.compas);
        if (cuando === null || cuando < ctx.currentTime + 0.003) {
          cuentas.tarde += 1; // ni con D compases de colchón: la red se atascó más de una frase
          continue;
        }
        if (tocarNota(pendiente.nota, cuando, volumen())) cuentas.tocadas += 1;
      }
    }

    return {
      recibir: recibir,
      cuentas: () => Object.assign({}, cuentas),
      vaciar: vaciar,
      parar() {
        quitar();
        if (temporizador) clearTimeout(temporizador);
        if (vigia) clearInterval(vigia);
        temporizador = 0;
        vigia = 0;
        pendientes.length = 0;
        enCola.length = 0;
      },
    };
  }

  window.NotasCompartidas = {
    nota: nota,
    golpe: golpe,
    escuchar: escuchar,
    grupoDePista: grupoDePista,
    tocarDeFuera: tocarDeFuera,
    sonandoDeFuera: () => tocandoDeFuera,
    tocarNota: tocarNota,
    opcionesQueViajan: opcionesQueViajan,
    partirPorTamano: partirPorTamano,
    notaSaneada: notaSaneada,
    compasDeTiempo: compasDeTiempo,
    tiempoDeCompas: tiempoDeCompas, // el duelo y el grabador: el tiempo de audio del 1 de un compás
    crearEnlace: crearEnlace,
  };
})();
