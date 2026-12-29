/**
 * EL CORO DE LA TRIBU — la gente alrededor de los tambores en `raiz-tribal` de fusión (2026-12-29)
 * ==============================================================================================
 * El usuario, al oírla ya afinada: «está muy bien, pero un poco vacía aún; si se te ocurre algo que añadirle», y la batería, sin tocarla.
 * El hueco estaba en el verso: el primer compás de cada frase es de los tambores solos, y la máquina apenas dice tres notas. Lo que
 * falta en un ritual de tambores es la gente. Son GRABACIONES (banco `coro`, unas treinta personas, el de coro-de-voces.js): las voces
 * sintéticas ya se probaron y no gustaron.
 *
 *   intro       los ocho primeros compases, solo tambores; después un zumbido de pecho, y una llamada suelta antes de que entre el bajo.
 *   groove      desde la segunda frase, una llamada corta a una voz en el compás que era solo de tambores; la máquina contesta después.
 *   build       los «¡hup!» se van juntando: cada compás y, en los dos últimos, cada dos tiempos.
 *   estribillo  gritan con los tambores cada dos compases, y sostienen la raíz y la quinta al empezar cada ocho.
 *   break       un zumbido de pecho, muy flojo, debajo del solo.
 * Cada canción sortea su ritmo, su vocal y dónde grita. Entra poco a poco: en el primer verso, la primera frase sigue siendo solo tambor.
 *
 * Canta sobre la raíz que suena en ese compás (RegistroDeAcordes.gradoEn), así que no puede salirse. Con el interruptor de voces
 * encendido (CoroDeVoces) calla: ya hay un coro. Lo llama jungle-hand-percussion.js detrás de los tambores.
 * Knob: window.CORO_DE_LA_TRIBU_GAIN (def. 1; 0 lo apaga).
 */
(function () {
  'use strict';

  const PASOS = 16;
  const BANCO = 'coro';
  // Dónde empieza cada vocal en el banco: seis grabaciones por vocal, de tono en tono desde el Do.
  const VOCALES = { ah: 36, ooh: 48, oh: 60, mmm: 72, eh: 84 };
  const GRITOS = [108, 109, 110, 111, 112];
  // Medido el 12-29: con la mitad de esto no movían la mezcla ni 1 dB, o sea que no se oían.
  const NIVEL = { llamada: 0.8, grito: 0.6, sosten: 0.5, pecho: 0.35 };
  const GANANCIA_DE_SALIDA = 2.2;
  // La llamada: [paso, duración]. Sincopadas, y siempre dejan libre el final del compás, que es donde entra la máquina.
  const RITMOS_DE_LLAMADA = [[[0, 3], [3, 5]], [[2, 2], [4, 6]], [[0, 2], [3, 2], [6, 5]], [[2, 2], [5, 2], [8, 4]], [[0, 6], [6, 4]], [[3, 3], [6, 5]]];
  const PASOS_DE_GRITO = [[6], [10], [14], [6, 14], [3, 10], [10, 14]];

  const elegir = (lista, tirar) => lista[Math.floor(tirar() * lista.length)];
  let laDeAhora = { clave: '', material: null };
  function materialDeLaCancion() {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const clave = `${cancion}${window.Semillas ? window.Semillas.salDeLaSesion() : ''}`;
    if (laDeAhora.clave !== clave || !laDeAhora.material) {
      const tirar = window.Semillas ? window.Semillas.azar('fusion', 'tribu', 'coro', clave) : Math.random;
      const ritmo = elegir(RITMOS_DE_LLAMADA, tirar);
      // A una voz, sobre la raíz; en unas canciones la penúltima sube a la quinta y en otras baja a la séptima.
      const giro = elegir([0, 7, -2], tirar);
      laDeAhora = { clave, material: {
        ritmo, alturas: ritmo.map((sinUso, orden) => (orden === ritmo.length - 2 ? giro : 0)), vocal: elegir(['eh', 'oh', 'ah'], tirar),
        gritos: elegir(PASOS_DE_GRITO, tirar), compasDelGrito: elegir([1, 3], tirar),
      } };
    }
    return laDeAhora.material;
  }

  /** Lo que canta la gente en un compás: [{ paso, que, altura?, vocal?, largo? }]. Sin audio: determinista por canción y compás. */
  function compas({ papel, dentro, quedan }) {
    const { ritmo, alturas, vocal, gritos, compasDelGrito } = materialDeLaCancion();
    const enLaFrase = dentro % 4;
    const pecho = [{ paso: 0, largo: 40, que: 'pecho', altura: 0, vocal: 'mmm' }];
    const esLaLlamadaDeLaIntro = papel === 'intro' && dentro >= 8 && quedan > 1 && quedan <= 4;
    if (papel === 'intro' && !esLaLlamadaDeLaIntro) return dentro >= 8 && enLaFrase === 0 ? pecho : [];
    if (papel === 'groove' || esLaLlamadaDeLaIntro) {
      if (enLaFrase !== 0 || (papel === 'groove' && dentro < 4)) return [];
      return ritmo.map(([paso, largo], orden) => ({ paso, largo, que: 'llamada', altura: alturas[orden], vocal }));
    }
    if (papel === 'build') return (quedan <= 2 ? [0, 8] : [8]).map((paso) => ({ paso, que: 'grito' }));
    if (papel === 'estribillo') {
      const sosten = dentro % 8 === 0 ? [0, 7].map((altura) => ({ paso: 0, largo: 14, que: 'sosten', altura, vocal: 'oh' })) : [];
      return enLaFrase === compasDelGrito || enLaFrase === (compasDelGrito + 2) % 4 ? sosten.concat(gritos.map((paso) => ({ paso, que: 'grito' }))) : sosten;
    }
    if (papel === 'break' && enLaFrase === 0) return pecho;
    return [];
  }

  // LOS SONIDOS DE LA CARA, PEDIDOS AL COMPONER Y HASTA QUE LLEGUEN (12-29). El djembé se pedía una sola vez y con el primer golpe: en la
  // primera canción entraba tarde, y si un cambio de género cortaba esa tanda (en bank-preload.js la última gana) no volvía a pedirse y
  // la cara se quedaba sin él hasta recargar. Ahora lo pide quien compone (maquina-de-la-tribu.js) y se insiste en cada paso.
  // La petición entra en la cola aunque haya otras cargas (la cola ya reparte turnos): esperar a que acabasen lo dejaba para el sexto compás.
  // Y se marcan como bancos que suenan, que en la cola pasan delante de los que nadie está tocando.
  const SONIDOS_DE_LA_CARA = ['djembe', BANCO];
  let pidiendo = null;
  function pedirSonidos() {
    if (pidiendo) return pidiendo;
    if (typeof window.isBankCached !== 'function' || typeof window.preloadInstrumentBanks !== 'function') return null;
    const faltan = SONIDOS_DE_LA_CARA.filter((banco) => !window.isBankCached(banco));
    if (!faltan.length) return null;
    faltan.forEach((banco) => window.marcarBancoQueSuena?.(banco));
    pidiendo = Promise.resolve(window.preloadInstrumentBanks(faltan))
      .catch((error) => window.RedDeFallos?.anotar(error, 'raíz tribal: un banco no cargó'))
      .finally(() => { pidiendo = null; });
    return pidiendo;
  }
  // La radio y las grabaciones componen más deprisa de lo que baja un banco: sin esperarlo, el djembé entraba a los 10-30 s, según lo
  // cargado que fuese el equipo. Con tope: antes sin djembé que sin canción.
  const ESPERA_MAXIMA_MS = 15000;
  async function asegurarParaExport() {
    if (!window.TamboresDeLaTribu.caraActiva()) return;
    await Promise.race([pedirSonidos(), new Promise((seguir) => setTimeout(seguir, ESPERA_MAXIMA_MS))]);
  }

  // Detrás de los tambores: sin graves (son suyos), a la música y con sala.
  let salida = null;
  function salidaDelCoro(contexto) {
    if (salida && salida.context === contexto) return salida;
    salida = contexto.createBiquadFilter();
    salida.type = 'highpass'; salida.frequency.value = 200;
    const ganancia = contexto.createGain();
    ganancia.gain.value = GANANCIA_DE_SALIDA;
    salida.connect(ganancia);
    ganancia.connect(window.busDelContexto(contexto, window.musicBus, window.masterBus));
    const reverb = window.instrumentReverbSend;
    if (reverb && reverb.context === contexto) {
      const envio = contexto.createGain();
      envio.gain.value = 0.45;
      ganancia.connect(envio); envio.connect(reverb);
    }
    return salida;
  }

  function tocarPaso(pasoAbsoluto, tiempo) {
    pedirSonidos();
    const contexto = window.audioCtx;
    const mando = Number.isFinite(Number(window.CORO_DE_LA_TRIBU_GAIN)) ? Math.max(0, Number(window.CORO_DE_LA_TRIBU_GAIN)) : 1;
    if (!contexto || !(mando > 0) || window.CoroDeVoces?.encendido?.() || !window.isBankCached?.(BANCO)) return;
    const numeroDeCompas = Math.floor(pasoAbsoluto / PASOS);
    const paso = ((pasoAbsoluto % PASOS) + PASOS) % PASOS;
    const ahora = compas(window.TamboresDeLaTribu.momento(numeroDeCompas)).filter((voz) => voz.paso === paso);
    if (!ahora.length) return;
    const estado = window.state || {};
    const raiz = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0) + (window.RegistroDeAcordes?.gradoEn?.(numeroDeCompas) ?? 0);
    const duracionPaso = 60 / (Number(estado.bpm) || 130) / 4;
    for (const { que, altura, vocal, largo } of ahora) {
      if (que === 'grito') {
        const cual = window.Semillas ? window.Semillas.indiceEstable(`hup|${pasoAbsoluto}`, GRITOS.length) : 0;
        window.PercusionDeMuestras.tocarBuffer(BANCO, GRITOS[cual], tiempo, NIVEL.grito * mando, 0, contexto, salidaDelCoro(contexto));
        continue;
      }
      const clase = (((Math.round(raiz) + altura) % 12) + 12) % 12;
      const grabada = clase - (clase % 2);
      window.PercusionDeMuestras.tocarBuffer(BANCO, VOCALES[vocal] + grabada, tiempo, NIVEL[que] * mando, (clase - grabada) * 100, contexto, salidaDelCoro(contexto), { duracion: largo * duracionPaso });
    }
  }

  window.TamboresDeLaTribu.coro = { compas, tocarPaso, materialDeLaCancion, pedirSonidos, asegurarParaExport };
})();
