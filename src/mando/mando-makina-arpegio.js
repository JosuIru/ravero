/**
 * MANDO MÓVIL — LA MAKINA: EL ARPEGIADOR (2026-11-23)
 * ===================================================
 * El arpegiador de la Juno: se mantiene un acorde y la máquina lo desgrana a tempo, subiendo, bajando o en vaivén, a
 * lo largo de una, dos o tres octavas. Aquí el acorde ni siquiera hay que pisarlo: es el que suena en la canción (el
 * mismo que tocan el omnichord y el bajo del móvil), así que el arpegio cambia de acorde con la banda y nunca
 * desafina. El móvil solo dice cómo se desgrana y con qué sonido; las notas caen en la rejilla de Ravero
 * (mando-makina-reloj.js) y suenan con las voces del teclado del móvil (mando-teclado-sonido.js).
 *
 *   {tipo:"arpegiador", on:true, modo, division, octavas, compuerta?, sonido, nivel, acorde?}
 *     modo       "sube" | "baja" | "vaiven" | "azar"
 *     division   pasos de la rejilla por nota: 1 (semicorcheas), 2 (corcheas), 4 (negras); 3 = corchea con puntillo
 *     octavas    1..3
 *     compuerta  0,1..1: cuánto de su hueco dura cada nota (0,5 = picado, 0,95 = ligado)
 *     acorde     0..11, raíz primero: el que el móvil quiere (el «chord memory»); sin él, el que suena
 *   {tipo:"arpegiador", on:false}   para
 *   {tipo:"arpegiador", bender:{tono, brillo}}   la palanca: tono −1..1 dobla hasta ±2 semitonos lo que suena y lo que
 *                                   entra; brillo 0..1 abre el sonido de las notas nuevas. Vuelve al soltar (0, 0).
 *
 * EL CHORD MEMORY (la tecla que toca un acorde entero, el stab del house de los 90): se guarda una FORMA de acorde
 * (sus intervalos desde la raíz) y cada tecla la toca entera transportada a su nota, en la rejilla.
 *   {tipo:"stab", tecla, on, raiz, forma, sonido, nivel, velocidad, t, retraso}
 *     raiz   0..11, la nota de la tecla; forma: intervalos desde la raíz ([0,4,7], [0,3,7,10]…)
 *     on     el acorde dura lo que el dedo; si ese móvil arpegia, mientras se mantiene el arpegio toca ESE acorde
 *
 * Mientras está encendido el móvil lo repite cada 3 s; si deja de hacerlo, para solo a los 8 s.
 * Condición que manda (§0): hasta que el mando se enciende este archivo no hace nada.
 */
(function () {
  'use strict';

  const CADUCA_SIN_NOTICIAS_MS = 8000;
  const NOTA_MAS_GRAVE = 52;           // Mi3: la raíz del arpegio cae entre Mi3 y Re#4, el registro de una mano derecha
  const MODOS = ['sube', 'baja', 'vaiven', 'azar'];
  const DIVISIONES = [1, 2, 3, 4];
  const CENTS_DEL_BENDER = 200;
  const NOTA_DEL_STAB = 55;            // la raíz del stab, entre Sol3 y Fa#4: el registro de los acordes de piano del house
  const SEGUNDOS_MAXIMOS_DEL_STAB = 8;

  const arpegios = new Map();   // origen → { modo, division, octavas, compuerta, sonido, nivel, acorde, hora, indice }
  const silenciados = new Set();   // tras el pánico, hasta que el móvil pare él mismo

  const acotado = (valor, minimo, maximo, porDefecto) => (Number.isFinite(Number(valor)) ? Math.max(minimo, Math.min(maximo, Number(valor))) : porDefecto);

  function acordeValido(acorde) {
    if (!Array.isArray(acorde) || acorde.length < 2 || acorde.length > 6) return null;
    return acorde.every((nota) => Number.isInteger(nota) && nota >= 0 && nota < 12) ? acorde : null;
  }

  /** Las notas del arpegio de grave a agudo: el acorde en posición cerrada sobre su raíz, repetido `octavas` veces. */
  function notasDelArpegio(acorde, octavas) {
    const raiz = NOTA_MAS_GRAVE + ((((acorde[0] - NOTA_MAS_GRAVE) % 12) + 12) % 12);
    const unaOctava = acorde.map((nota) => raiz + ((((nota - acorde[0]) % 12) + 12) % 12)).sort((una, otra) => una - otra);
    const notas = [];
    for (let octava = 0; octava < octavas; octava += 1) for (const nota of unaOctava) notas.push(nota + 12 * octava);
    notas.push(raiz + 12 * octavas);   // la raíz de arriba cierra la subida, como en la Juno
    return [...new Set(notas)];
  }

  /** La nota número `indice` del recorrido según el modo. */
  function notaDelRecorrido(notas, modo, indice) {
    const largo = notas.length;
    if (modo === 'baja') return notas[largo - 1 - (indice % largo)];
    if (modo === 'vaiven') {
      const vuelta = Math.max(1, 2 * largo - 2);
      const posicion = indice % vuelta;
      return notas[posicion < largo ? posicion : vuelta - posicion];
    }
    if (modo === 'azar') return notas[Math.floor(Math.random() * largo)];
    return notas[indice % largo];
  }

  function alPaso(momento) {
    const ahora = Date.now();
    for (const [origen, arpegio] of arpegios) if (ahora - arpegio.hora > CADUCA_SIN_NOTICIAS_MS) arpegios.delete(origen);
    if (!arpegios.size) { apagar(); return; }
    const p = window.MandoMovil;
    const teclado = window.MandoTecladoSonido;
    if (!teclado || !p.makina) return;
    for (const [origen, arpegio] of arpegios) {
      if (momento.paso % arpegio.division !== 0) continue;
      const acorde = arpegio.acordeDelStab || arpegio.acorde || acordeValido(p.makina.acordeVivo());
      if (!acorde) continue;
      const notas = notasDelArpegio(acorde, arpegio.octavas);
      const midi = notaDelRecorrido(notas, arpegio.modo, arpegio.indice);
      arpegio.indice += 1;
      // El primer golpe de cada compás, un poco más fuerte: el arpegio respira con el compás.
      const fuerza = momento.pasoEnCompas === 0 ? 0.85 : 0.68;
      const bender = arpegio.bender || { tono: 0, brillo: 0 };
      const ajustes = bender.brillo > 0 ? { brillo: 0.5 + 0.5 * bender.brillo } : null;
      if (!teclado.tocar(midi, arpegio.sonido, arpegio.nivel, fuerza, ajustes, origen + '|arpegio', momento.cuando, { doblable: true, cents: bender.tono * CENTS_DEL_BENDER })) {
        teclado.precargar(arpegio.sonido);
        continue;
      }
      const voz = teclado.vozDe(midi);
      const dura = momento.duracion * arpegio.division * arpegio.compuerta;
      const espera = Math.max(0, momento.cuando - momento.ctx.currentTime) + dura;
      setTimeout(() => teclado.soltarSiEs(midi, voz, 0.06), espera * 1000);
    }
  }

  function recibir(dato) {
    try {
      const reloj = window.MandoMovil && window.MandoMovil.makina;
      if (!reloj) return;
      const origen = reloj.origenDe(dato);
      // La palanca sola: dobla lo que ya suena y se guarda para lo que entre.
      if (dato.bender && dato.on === undefined) {
        const arpegio = arpegios.get(origen);
        const tono = acotado(dato.bender.tono, -1, 1, 0);
        if (arpegio) arpegio.bender = { tono, brillo: acotado(dato.bender.brillo, 0, 1, 0) };
        if (window.MandoTecladoSonido) window.MandoTecladoSonido.doblar(origen + '|arpegio', tono * CENTS_DEL_BENDER, 0.03);
        return;
      }
      if (dato.on !== true) {
        silenciados.delete(origen);
        arpegios.delete(origen);
        if (!arpegios.size) apagar();
        return;
      }
      if (silenciados.has(origen)) return;
      const teclado = window.MandoTecladoSonido;
      const sonido = teclado && teclado.sonidoValido(dato.sonido) ? dato.sonido : 'electrico';
      const anterior = arpegios.get(origen);
      arpegios.set(origen, {
        modo: MODOS.includes(dato.modo) ? dato.modo : 'sube',
        division: DIVISIONES.includes(Number(dato.division)) ? Number(dato.division) : 2,
        octavas: Math.round(acotado(dato.octavas, 1, 3, 2)),
        compuerta: acotado(dato.compuerta, 0.1, 1, 0.6),
        sonido,
        nivel: acotado(dato.nivel, 0, 1, 0.7),
        acorde: acordeValido(dato.acorde),
        hora: Date.now(),
        indice: anterior ? anterior.indice : 0,
        bender: anterior ? anterior.bender : null,
        acordeDelStab: anterior ? anterior.acordeDelStab : null,
      });
      if (teclado) teclado.precargar(sonido);
      reloj.suscribir('arpegiador', alPaso);
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'el arpegiador del mando');
    }
  }

  function apagar() {
    arpegios.clear();
    const reloj = window.MandoMovil && window.MandoMovil.makina;
    if (reloj) reloj.soltar('arpegiador');
  }

  /** Pánico: todo callado, y quien arpegiaba no vuelve hasta que suelte él. */
  function callar() {
    for (const origen of arpegios.keys()) silenciados.add(origen);
    for (const clave of [...stabs.keys()]) soltarStab(clave, 0.05);
    apagar();
  }

  // ── el chord memory ────────────────────────────────────────────────────────────────────────────────────────

  const stabs = new Map();   // origen|tecla → { voces:[{midi, voz}], temporizador }

  function formaValida(forma) {
    if (!Array.isArray(forma) || forma.length < 2 || forma.length > 6) return null;
    const limpia = [...new Set(forma.map(Number).filter((intervalo) => Number.isInteger(intervalo) && intervalo >= 0 && intervalo < 24))].sort((uno, otro) => uno - otro);
    return limpia.length >= 2 && limpia[0] === 0 ? limpia : null;
  }

  /** Las notas del stab: la forma sobre la raíz de la tecla, con la raíz entre Sol3 y Fa#4. */
  function notasDelStab(raiz, forma) {
    const base = NOTA_DEL_STAB + ((((raiz - NOTA_DEL_STAB) % 12) + 12) % 12);
    return forma.map((intervalo) => base + intervalo);
  }

  function soltarStab(clave, segundos) {
    const stab = stabs.get(clave);
    if (!stab) return;
    clearTimeout(stab.temporizador);
    stabs.delete(clave);
    const teclado = window.MandoTecladoSonido;
    for (const { midi, voz } of stab.voces) teclado?.soltarSiEs(midi, voz, segundos);
    const [origen] = clave.split('|');
    const arpegio = arpegios.get(origen);
    if (arpegio && ![...stabs.keys()].some((otra) => otra.startsWith(origen + '|'))) arpegio.acordeDelStab = null;
  }

  function recibirStab(dato) {
    try {
      const reloj = window.MandoMovil && window.MandoMovil.makina;
      const teclado = window.MandoTecladoSonido;
      if (!reloj || !teclado) return;
      const origen = reloj.origenDe(dato);
      const clave = origen + '|' + String(dato.tecla);
      if (dato.on !== true) { soltarStab(clave); return; }
      if (silenciados.has(origen)) return;
      const forma = formaValida(dato.forma);
      const raiz = Number(dato.raiz);
      if (!forma || !Number.isInteger(raiz) || raiz < 0 || raiz > 11) return;
      soltarStab(clave, 0.03);
      const lugar = reloj.donde();
      const ctx = lugar.ctx;
      if (!ctx) return;
      // En su semicorchea, como el bajo y la txalaparta del mando.
      const instrumento = window.MandoInstrumento;
      const enLaRejilla = instrumento && typeof instrumento.momentoDelToque === 'function'
        ? instrumento.momentoDelToque({ t: dato.t, retraso: dato.retraso, llegada: ctx.currentTime }) : null;
      const hora = Number.isFinite(enLaRejilla) ? enLaRejilla : ctx.currentTime;
      const sonido = teclado.sonidoValido(dato.sonido) ? dato.sonido : 'electrico';
      // Las notas del acorde se suman: cada una baja para que el acorde entero suene como una nota fuerte (cuatro notas
      // de piano a nivel entero daban picos de 2,2 en el máster).
      const nivel = acotado(dato.nivel, 0, 1, 0.7) * Math.min(1, 1.2 / forma.length);
      const fuerza = acotado(dato.velocidad, 0.2, 1, 0.8);
      const voces = [];
      for (const midi of notasDelStab(raiz, forma)) {
        if (teclado.tocar(midi, sonido, nivel, fuerza, null, origen + '|stab', hora)) voces.push({ midi, voz: teclado.vozDe(midi) });
      }
      if (!voces.length) { teclado.precargar(sonido); return; }
      const espera = Math.max(0, hora - ctx.currentTime) + SEGUNDOS_MAXIMOS_DEL_STAB;
      stabs.set(clave, { voces, temporizador: setTimeout(() => soltarStab(clave), espera * 1000) });
      // Si este móvil arpegia, el arpegio pasa a desgranar el acorde de la tecla mientras se mantiene.
      const arpegio = arpegios.get(origen);
      if (arpegio) arpegio.acordeDelStab = forma.map((intervalo) => (raiz + intervalo) % 12);
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'el stab del mando');
    }
  }

  function iniciar() {
    const p = window.MandoMovil;
    if (!p || !p.extensiones) return;
    p.extensiones.arpegiador = { recibir, soltar: () => {} };
    p.extensiones.stab = { recibir: recibirStab, soltar: () => {} };
    p.arpegiador = { recibir, callar, cuantos: () => arpegios.size, notasDelArpegio, notaDelRecorrido, notasDelStab, stabs: () => stabs.size, acordesDelStab: () => [...arpegios.values()].map((arpegio) => arpegio.acordeDelStab) };
  }

  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
