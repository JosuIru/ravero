/**
 * LA BANDA TE CONTESTA — tocas unas notas y un músico te las devuelve en el compás siguiente (2026-11-19)
 * ============================================================================
 * El usuario, al empezar con la cocreación: «la música fluye y un usuario intrépido solo puede tocar SOBRE ella».
 * El tema del oyente (tema-del-oyente.js) ya recoge lo que tocas, pero lo devuelve en la canción SIGUIENTE: es autoría,
 * no conversación. Esto es la otra mitad: tocar CON la banda. Tres notas o más —con el teclado del ordenador, uno MIDI o
 * el del mando— y, en el 1 del compás siguiente, un músico que está sonando te las contesta en su instrumento.
 *
 * QUÉ CONTESTA. Tu frase, no una frase suya: el mismo dibujo (TemaDelOyente.motivoDeLaFrase, la misma cuenta que usa el
 * tema: lo que cabe en un compás, en corcheas o semicorcheas, con las alturas llevadas a la escala que suena) en la
 * octava en la que ese músico está tocando. Dura un compás y él sigue con su parte.
 *
 * UNA CONVERSACIÓN, NO UN ECO. La primera vez te la devuelve tal cual, para que la reconozcas; después la banda la
 * trabaja, una manera por respuesta: una tercera arriba, dada la vuelta (lo que subía baja) o jugando con su final
 * (tus dos últimas notas, dos veces, y una larga). Y siempre CIERRA: la última nota se posa en la nota del acorde que
 * suena más cercana, que es lo que hace que una respuesta suene a respuesta y no a pregunta repetida.
 *
 * QUIÉN. Una voz que cante: las melodías van muy por delante de la armonía, y entre ellas se turnan (quien contestó la
 * última vez cede el sitio). Vale la que tenga el fader abierto aunque en ese momento descanse: para eso se le llama.
 * El acompañamiento solo contesta si no hay melodía a mano. Nunca la batería ni el bajo, ni un músico callado o
 * apartado; y mientras alguien tiene la palabra (dirigir-la-banda.js) no contesta nadie: ese momento es del solista.
 *
 * QUE SE DISTINGA (2026-11-19, el usuario tras probarlo: «me dice que me contesta el saxo, la guitarra… pero no te puedo
 * asegurar que funcione»). Medido: cuando contestaban la guitarra rítmica o las teclas, la respuesta salía con la misma
 * fuerza (0,46 frente a 0,51), el mismo registro (nota media 56 frente a 54) y el mismo timbre con el que ya estaban
 * acompañando: cuatro notas que se confundían con su parte. Por eso manda la melodía, la respuesta nunca baja del
 * centro del teclado y el acompañamiento, si contesta, lo hace una octava por encima de donde acompaña.
 *
 * CÓMO, sin escribir un sonido propio. La respuesta se pone en el clip del músico, en el compás que el secuenciador va
 * a programar, justo antes de su paso 0 (el gancho de DirigirLaBanda.antesDelPaso: en el 1 exacto). Suena con su
 * instrumento, su canal y su mezcla, como cualquier nota suya. Durante ese compás el motor no recompone el clip
 * (`__respuestaAlOyente`), y al siguiente vuelve a ser el que era: se guarda y se repone, no se recompone.
 *
 * EN EL CLUB, TU FRASE ENTRA EN EL LOOP (2026-11-19, el usuario: «¿y para los géneros de club?»). Medido en techno,
 * trance, acid y minimal: contestaba, pero un compás suelto, al nivel al que esa capa ya sonaba (fuerza 0,34-0,51), se
 * pierde. En club una idea no se contesta: se REPITE hasta que hipnotiza. En los géneros electrónicos la capa se queda
 * con tu frase cuatro compases seguidos (una frase de club) y luego vuelve a lo suyo. Si tocas otra, la nueva entra
 * en su sitio. Y no contesta un invitado que no está en la canción: en techno salía la guitarra metal, que es de una
 * canción de cada varias, sin estar sonando.
 *
 * Y TU RITMO, EN LA MÁQUINA. Una sola tecla repetida no es una frase, pero es un ritmo; y los golpes del mando
 * (txalaparta, pads) también. En club, tres golpes o más pasan a la CAJA, que toca tu ritmo cuatro compases sobre el
 * groove y luego vuelve al suyo. Mientras dura, la batería lee su patrón vivo (DirigirLaBanda.soleaLaMaquina, las
 * mismas tres puertas que abre el solo de la caja de ritmos) y run-bar no lo pisa (`reponerTuRitmo`).
 *
 * LE HACEN SITIO. Durante ese compás las demás melodías callan (sus notas de ese compás se guardan y se reponen igual
 * que las del que contesta): la respuesta se oye sola sobre el acompañamiento, como cuando en una banda alguien levanta
 * la cabeza para contestar y el solista le deja el hueco.
 *
 * QUEDA EN EL CUADERNO (gesto `contesta`): quién, con qué alturas y qué ritmo. La sesión repetida no vuelve a oír tus
 * teclas, pero la banda contesta lo mismo en el mismo compás.
 *
 * CUÁNDO NO. Si sigues tocando al llegar el 1 (tu última nota tiene menos de un cuarto de segundo), espera al compás
 * siguiente: no se pisa a quien está en mitad de la frase. Una respuesta cada dos compases como mucho. Una sola tecla
 * repetida no es una frase (hacen falta dos alturas). Lo tocado hace más de tres compases ya no se contesta.
 *
 * Inerte hasta que alguien toca: sin notas del oyente no hace nada en el camino del secuenciador.
 * Sin global propio: window.DirigirLaBanda.contesta = { oir, oirGolpe, alUno, hayAlgoQueHacer, aplicarGesto, reponerTuRitmo, tocaTuRitmo, estado }.
 */
(function () {
  'use strict';

  const banda = window.DirigirLaBanda;
  if (!banda) return;

  const NOTAS_MINIMAS = 3;
  const SILENCIO_ANTES_DE_CONTESTAR_S = 0.25;
  // Lo tocado vale unos compases, no unos segundos: con el equipo cargado el secuenciador se retrasa, y por reloj las
  // notas caducaban sin que nadie hubiera tenido ocasión de contestar (medido en acid).
  const COMPASES_QUE_VALE_LO_TOCADO = 3;
  const COMPASES_ENTRE_RESPUESTAS = 2;
  const NOTAS_QUE_SE_RECUERDAN = 16;     // de lo último tocado: de ahí sale la frase (no es la rejilla del compás)
  const MISMA_PULSACION_MS = 40;         // dos caminos avisando de la misma tecla (el mando que cae al teclado)
  const CENTRO_SIN_REFERENCIA = 64;      // la octava de quien no tiene notas en su clip con las que compararse
  const CENTRO_MINIMO = 62;              // por debajo, la respuesta se pierde entre el acompañamiento
  // Con menos fader, el aviso diría que contesta alguien a quien no se oye. En club las capas van bajas a propósito
  // (medido en la intro de techno: 0,08-0,27, y con 0,3 no podía contestar nadie): vale desde 0,15, y se prefiere a
  // quien va por encima de 0,3.
  const FADER_PARA_CONTESTAR = 0.15;
  const FADER_QUE_SE_OYE_BIEN = 0.3;
  const COMPASES_DEL_LOOP_DE_CLUB = 4;   // una frase de club: lo que tarda una idea repetida en hacerse del tema
  // Capas que solo están en algunas canciones o que son fondo: contestan si están sonando, no se las llama.
  const SOLO_SI_YA_SUENA = /^(guitarra_metal|texture)$/;
  const FUERZA_DE_LA_PRIMERA = 124;
  const FUERZA_DEL_RESTO = 112;

  // Las maneras de contestar, en el orden en que se turnan. La primera respuesta de la sesión es siempre la literal.
  const MANERAS = [
    { nombre: 'tal-cual', dicho: 'te contesta' },
    { nombre: 'sube', dicho: 'te contesta una tercera arriba' },
    { nombre: 'espejo', dicho: 'le da la vuelta a tu frase' },
    { nombre: 'cola', dicho: 'juega con el final de tu frase' },
  ];

  let tocadas = [];                      // [{ hora, midi }] · hora de pared, en segundos
  let respuesta = null;                  // { prestados: [{ midiClip, originales, puestas }], hastaPaso }
  let loop = null;                       // en club: { musico, alturas, ritmo, quedan } · compases que le quedan a tu frase
  let ritmoEnLaCaja = null;              // en club: { pasos: [0|1 × compás], quedan, cajaDeAntes, fuerzasDeAntes }
  let dictada = null;                    // la respuesta que repite el cuaderno de sesión: { musico, alturas, ritmo, manera }
  let ultimoCompasContestado = -99;
  let ultimoQueContesto = '';
  let ultimaManera = '';
  // Por qué NO se contestó, cada vez: sin esto, «toco y nadie contesta» no se puede diagnosticar.
  const contadores = { oidas: 0, respuestas: 0, ritmos: 0, sinFrase: 0, sinMusico: 0, caducadas: 0, conPalabra: 0, sinEscala: 0 };
  let porQueNo = '';

  function estadoDelMotor() { return window.state || {}; }
  function ahora() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }

  /** Una nota que toca el oyente (la reenvía TemaDelOyente.oir, que es por donde pasan todas). */
  function oir(midi) {
    if (!Number.isFinite(Number(midi)) || estadoDelMotor().playing !== true) return;
    const hora = ahora();
    const ultima = tocadas[tocadas.length - 1];
    if (ultima && ultima.midi === Math.round(Number(midi)) && (hora - ultima.hora) * 1000 < MISMA_PULSACION_MS) return;
    tocadas.push({ hora, midi: Math.round(Number(midi)), paso: Number(estadoDelMotor().playbackStepCounter) || 0 });
    if (tocadas.length > NOTAS_QUE_SE_RECUERDAN) tocadas.shift();
    contadores.oidas += 1;
    // Mirar a la banda: para saber quién está sonando cuando llegue el 1, la escucha tiene que estar despierta ya.
    try { banda.musicos(); } catch (error) { window.RedDeFallos?.anotar?.(error, 'LaBandaContesta: mirar a la banda'); }
  }

  /** Un golpe del oyente (txalaparta o pads del mando; lo reenvía TemaDelOyente.oirGolpe): cuenta como una tecla repetida. */
  function oirGolpe() { oir(-1); }

  // ── Tu ritmo en la máquina ─────────────────────────────────────────────────
  /** Los pasos del compás en que cayeron los golpes, o null si no hay tres casillas distintas. */
  function ritmoDeLoTocado(notas, pasoSegundos, pasosPorCompas) {
    const pasos = new Array(pasosPorCompas).fill(0);
    for (const nota of notas) {
      const paso = Math.round((nota.hora - notas[0].hora) / pasoSegundos);
      if (paso >= 0 && paso < pasosPorCompas) pasos[paso] = 1;
    }
    return pasos.filter(Boolean).length >= NOTAS_MINIMAS ? pasos : null;
  }

  /** Escribe tu ritmo en la caja (también lo llama run-bar tras su volcado, que si no lo pisaría a mitad de compás). */
  function reponerTuRitmo() {
    if (!ritmoEnLaCaja) return;
    const patrones = estadoDelMotor().patterns || {};
    const fuerzas = estadoDelMotor().patternVelocities || {};
    if (!Array.isArray(patrones.snare)) return;
    ritmoEnLaCaja.pasos.forEach((golpe, paso) => {
      patrones.snare[paso] = Boolean(golpe);
      if (Array.isArray(fuerzas.snare)) fuerzas.snare[paso] = golpe ? (paso % 4 === 0 ? 1 : 0.86) : 0;
    });
    if (typeof window.syncPatternToBank === 'function') window.syncPatternToBank('snare');
  }

  function empezarTuRitmo(pasos, compases) {
    const patrones = estadoDelMotor().patterns || {};
    const fuerzas = estadoDelMotor().patternVelocities || {};
    if (!Array.isArray(patrones.snare)) return false;
    ritmoEnLaCaja = { pasos, quedan: compases, cajaDeAntes: patrones.snare.slice(0, pasos.length), fuerzasDeAntes: Array.isArray(fuerzas.snare) ? fuerzas.snare.slice(0, pasos.length) : null };
    return true;
  }

  /** En cada 1 mientras dura: lo vuelve a poner y descuenta; al acabar, la caja recupera el patrón que tenía. */
  function seguirTuRitmo() {
    if (!ritmoEnLaCaja) return;
    if (ritmoEnLaCaja.quedan > 0) { ritmoEnLaCaja.quedan -= 1; reponerTuRitmo(); return; }
    const { cajaDeAntes, fuerzasDeAntes } = ritmoEnLaCaja;
    ritmoEnLaCaja = null;
    const patrones = estadoDelMotor().patterns || {};
    const fuerzas = estadoDelMotor().patternVelocities || {};
    if (!Array.isArray(patrones.snare)) return;
    cajaDeAntes.forEach((golpe, paso) => { patrones.snare[paso] = golpe; if (fuerzasDeAntes && Array.isArray(fuerzas.snare)) fuerzas.snare[paso] = fuerzasDeAntes[paso]; });
    if (typeof window.syncPatternToBank === 'function') window.syncPatternToBank('snare');
  }

  function decirQueLaCajaTocaTuRitmo(compases) {
    const texto = `🥁 la caja toca tu ritmo ${compases} compases`;
    try { window.showToast?.(texto, { severity: 'ok', key: 'la-banda-contesta', autoCloseMs: 2500 }); } catch (error) { window.RedDeFallos?.anotar?.(error, 'LaBandaContesta: aviso'); }
    try {
      const puente = window.MandoMovil;
      if (puente && typeof puente.enviar === 'function') puente.enviar({ v: 1, tipo: 'aviso', clave: 'la-banda-contesta', texto, tono: 'bien' });
    } catch (error) { window.RedDeFallos?.anotar?.(error, 'LaBandaContesta: aviso al móvil'); }
  }

  /** Para el secuenciador: ¿hay algo que hacer en este 1? (Dos comparaciones cuando nadie toca.) */
  function hayAlgoQueHacer() { return respuesta !== null || dictada !== null || loop !== null || ritmoEnLaCaja !== null || tocadas.length >= NOTAS_MINIMAS; }

  /** Los músicos que pueden contestar, del mejor al peor. */
  function quienesPuedenContestar() {
    const musicos = (banda.estado().musicos || []).filter((musico) => (musico.grupo === 'melodia' || musico.grupo === 'armonia') && !musico.callado && !musico.apartado
      && (musico.suena || !SOLO_SI_YA_SUENA.test(musico.id)));
    const canales = estadoDelMotor().channels || {};
    const vaBajo = (musico) => !(Number((canales[musico.id] || {}).volume) >= FADER_QUE_SE_OYE_BIEN);
    const puntos = (musico) => (musico.grupo === 'melodia' ? 0 : 8) + (musico.id === ultimoQueContesto ? 5 : 0) + (musico.suena ? 0 : 1) + (vaBajo(musico) ? 6 : 0);
    return musicos.sort((uno, otro) => puntos(uno) - puntos(otro));
  }

  /** El clip de ese músico en el compás que se va a programar, si el motor puede escribir en él y se va a oír. */
  function clipDondeContestar(musico, pasoAbsoluto, yaEstaEnElLoop) {
    if (typeof getActiveArrangementClipForTrack !== 'function') return null;
    const canal = (estadoDelMotor().channels || {})[musico.id];
    // Para ENTRAR hace falta el fader; para SEGUIR en el loop basta con no estar callado (medido en minimal: la capa bajaba
    // de fader a mitad y el loop se cortaba a los dos compases).
    if (!canal || canal.muted || !(yaEstaEnElLoop || Number(canal.volume) >= FADER_PARA_CONTESTAR)) return null;
    const clip = getActiveArrangementClipForTrack(musico.id, pasoAbsoluto);
    if (!clip || !clip.midiClipId) return null;
    if (typeof window.esClipReescribiblePorElMotor === 'function' && !window.esClipReescribiblePorElMotor(clip)) return null;
    const midiClip = typeof window.getMidiClip === 'function' ? window.getMidiClip(clip.midiClipId) : null;
    return midiClip && Array.isArray(midiClip.notes) ? { clip, midiClip } : null;
  }

  /** El dibujo y el ritmo de la respuesta según la manera: { contorno, ritmo }. */
  function trabajarElMotivo(motivo, manera, pasosPorCompas) {
    const contorno = motivo.contorno.slice();
    const ritmo = motivo.ritmo.map((par) => par.slice());
    if (manera === 'sube') return { contorno: contorno.map((salto) => salto + 2), ritmo };
    if (manera === 'espejo') return { contorno: contorno.map((salto) => -salto), ritmo };
    if (manera === 'cola' && contorno.length >= 2) {
      const penultima = contorno[contorno.length - 2];
      const ultima = contorno[contorno.length - 1];
      const corchea = Math.max(1, Math.round(pasosPorCompas / 8));
      return {
        contorno: [penultima, ultima, penultima, ultima, ultima],
        ritmo: [[0, corchea], [corchea, corchea], [2 * corchea, corchea], [3 * corchea, corchea], [4 * corchea, 3 * corchea]],
      };
    }
    return { contorno, ritmo };
  }

  /** Las clases de altura (0-11) del acorde que suena en ese compás: el de la banda o el del clip; si no, la tónica. */
  function clasesDelAcorde(escala, clip, midiClip, pasoAbsoluto, pasosPorCompas) {
    let raiz = Number(estadoDelMotor().autoComposerBandChordRoot);
    if (!Number.isFinite(raiz)) {
      const raices = midiClip && midiClip.__chordRootPerBar;
      const compasLocal = Math.floor(pasoAbsoluto / pasosPorCompas) - (Number(clip && clip.startBar) || 0);
      raiz = Array.isArray(raices) && raices.length ? Number(raices[((compasLocal % raices.length) + raices.length) % raices.length]) : NaN;
    }
    const claseDeLaRaiz = Number.isFinite(raiz) ? ((Math.round(raiz) % 12) + 12) % 12 : escala.tonica;
    const gradoDeLaRaiz = escala.intervalos.indexOf((((claseDeLaRaiz - escala.tonica) % 12) + 12) % 12);
    if (gradoDeLaRaiz < 0) return [claseDeLaRaiz, (claseDeLaRaiz + 7) % 12];   // raíz fuera de la escala: ella y su quinta
    const gradosPorOctava = escala.intervalos.length;
    return [0, 2, 4].map((salto) => (escala.tonica + escala.intervalos[(gradoDeLaRaiz + salto) % gradosPorOctava]) % 12);
  }

  /** La altura más cercana a `altura` cuya clase está en `clases` (empate, hacia abajo). */
  function posarEnElAcorde(altura, clases) {
    for (let distancia = 0; distancia <= 6; distancia += 1) {
      for (const candidata of [altura - distancia, altura + distancia]) if (clases.includes(((candidata % 12) + 12) % 12)) return candidata;
    }
    return altura;
  }

  /** Las alturas del dibujo, en la escala que suena y en la octava en la que toca ese músico. */
  function alturasDelMotivo(motivo, escala, notasDelMusico, acompana) {
    const gradosPorOctava = escala.intervalos.length;
    const sueltas = motivo.contorno.map((salto) => {
      const grado = motivo.gradoInicial + salto;
      const octava = Math.floor(grado / gradosPorOctava);
      return escala.tonica + 12 * octava + escala.intervalos[grado - octava * gradosPorOctava];
    });
    const suyas = notasDelMusico.map((nota) => Number(nota.pitch)).filter(Number.isFinite).sort((una, otra) => una - otra);
    const dondeToca = suyas.length ? suyas[Math.floor(suyas.length / 2)] : CENTRO_SIN_REFERENCIA;
    const centro = Math.max(CENTRO_MINIMO, dondeToca + (acompana ? 12 : 0));
    const media = sueltas.reduce((suma, altura) => suma + altura, 0) / sueltas.length;
    const octavas = Math.round((centro - media) / 12);
    return sueltas.map((altura) => Math.max(36, Math.min(96, altura + 12 * octavas)));
  }

  /** Presta un compás de un clip: guarda sus notas y pone las nuevas. El motor no lo recompone mientras tanto. */
  function prestarElCompas(midiClip, puestas) {
    const prestado = { midiClip, originales: midiClip.notes, puestas };
    midiClip.notes = puestas;
    // Medido: sin esta marca el mantenimiento se llevaba una respuesta de cada tres.
    midiClip.__respuestaAlOyente = true;
    window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    return prestado;
  }

  function reponerLosClips() {
    if (!respuesta) return;
    const prestados = respuesta.prestados;
    respuesta = null;
    for (const { midiClip, originales, puestas } of prestados) {
      delete midiClip.__respuestaAlOyente;
      // Si algo ha cambiado las notas entre tanto, manda eso: lo guardado ya es de otra versión.
      if (midiClip.notes !== puestas) continue;
      midiClip.notes = originales;
      window.UtilesDeClipMidi?.marcarClipModificado?.(midiClip);
    }
  }

  /** Las otras melodías callan ese compás: devuelve lo prestado de cada una. */
  function hacerleSitio(idDelQueContesta, pasoAbsoluto, pasosPorCompas) {
    const prestados = [];
    for (const musico of banda.estado().musicos || []) {
      if (musico.grupo !== 'melodia' || musico.id === idDelQueContesta || musico.callado) continue;
      const sitio = clipDondeContestar(musico, pasoAbsoluto);
      if (!sitio) continue;
      const pasoLocal = typeof getClipLocalStep === 'function' ? Number(getClipLocalStep(sitio.clip, pasoAbsoluto)) || 0 : 0;
      const fuera = sitio.midiClip.notes.filter((nota) => Number(nota.startStep) < pasoLocal || Number(nota.startStep) >= pasoLocal + pasosPorCompas);
      if (fuera.length !== sitio.midiClip.notes.length) prestados.push(prestarElCompas(sitio.midiClip, fuera));
    }
    return prestados;
  }

  /** Pone una respuesta ya decidida (alturas y ritmo) en el clip de ese músico. Devuelve si pudo. */
  function ponerLaRespuesta(musico, sitio, alturas, ritmo, pasoAbsoluto, compas, pasosPorCompas, esRepeticionDelLoop) {
    const { clip, midiClip } = sitio;
    const pasoLocal = typeof getClipLocalStep === 'function' ? Number(getClipLocalStep(clip, pasoAbsoluto)) || 0 : 0;
    const delMusicoFuera = midiClip.notes.filter((nota) => Number(nota.startStep) < pasoLocal || Number(nota.startStep) >= pasoLocal + pasosPorCompas);
    const delOyente = ritmo.map(([paso, duracion], indice) => {
      const fuerza = indice === 0 ? FUERZA_DE_LA_PRIMERA : FUERZA_DEL_RESTO;
      return typeof window.createMidiNote === 'function'
        ? window.createMidiNote(alturas[indice], pasoLocal + paso, duracion, fuerza)
        : { pitch: alturas[indice], startStep: pasoLocal + paso, durationSteps: duracion, velocity: fuerza, selected: false };
    });
    // Le hacen sitio el compás en que entra; mientras se repite en el loop, las demás voces ya han vuelto.
    const prestados = [prestarElCompas(midiClip, delMusicoFuera.concat(delOyente))].concat(esRepeticionDelLoop ? [] : hacerleSitio(musico.id, pasoAbsoluto, pasosPorCompas));
    respuesta = { prestados, hastaPaso: pasoAbsoluto + pasosPorCompas };
    ultimoCompasContestado = compas;
    if (esRepeticionDelLoop) return;
    ultimoQueContesto = musico.id;
    contadores.respuestas += 1;
  }

  /** ¿Es un género de club? Ahí la frase se queda en el loop unos compases. */
  function compasesQueSeQueda() {
    const genero = String(estadoDelMotor().autoComposerGenre || '').toLowerCase();
    return typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genero) ? COMPASES_DEL_LOOP_DE_CLUB : 1;
  }

  /** El loop de club: repone la frase en el compás que viene. Devuelve si sigue en pie. */
  function seguirElLoop(pasoAbsoluto, compas, pasosPorCompas) {
    if (!loop || respuesta) return false;
    const musico = (banda.estado().musicos || []).find((uno) => uno.id === loop.musico);
    const sitio = musico && !banda.estado().palabra ? clipDondeContestar(musico, pasoAbsoluto, true) : null;
    if (!sitio) { loop = null; return false; }
    ponerLaRespuesta(musico, sitio, loop.alturas, loop.ritmo, pasoAbsoluto, compas, pasosPorCompas, true);
    loop.quedan -= 1;
    if (loop.quedan <= 0) loop = null;
    return true;
  }

  /** El cuaderno de sesión repite una respuesta apuntada: se pone en el 1 que viene (el mismo en que cayó). */
  function aplicarGesto(valor) {
    if (valor && typeof valor === 'object' && ((Array.isArray(valor.alturas) && Array.isArray(valor.ritmo)) || Array.isArray(valor.caja))) dictada = valor;
  }

  /** En la pantalla y en los móviles del mando: quien tocó desde el otro lado de la sala no ve el ordenador. */
  function decirQuienContesta(musico, manera, compases) {
    const texto = `${musico.emoji} ${musico.nombre} ${manera.dicho}${compases > 1 ? ` y se la queda ${compases} compases` : ''}`;
    try { window.showToast?.(texto, { severity: 'ok', key: 'la-banda-contesta', autoCloseMs: 2500 }); } catch (error) { window.RedDeFallos?.anotar?.(error, 'LaBandaContesta: aviso'); }
    try {
      const puente = window.MandoMovil;
      if (puente && typeof puente.enviar === 'function') puente.enviar({ v: 1, tipo: 'aviso', clave: 'la-banda-contesta', texto, tono: 'bien' });
    } catch (error) { window.RedDeFallos?.anotar?.(error, 'LaBandaContesta: aviso al móvil'); }
  }

  /**
   * El secuenciador va a programar el paso 0 de un compás (lo llama DirigirLaBanda.antesDelPaso). Repone el clip de la
   * respuesta anterior y, si hay una frase del oyente cerrada, pone la respuesta en este compás.
   */
  function alUno(pasoAbsoluto, compas, pasosPorCompas) {
    if (respuesta && pasoAbsoluto >= respuesta.hastaPaso) reponerLosClips();
    seguirTuRitmo();
    if (dictada) {
      const pedida = dictada;
      dictada = null;
      if (Array.isArray(pedida.caja)) {
        if (empezarTuRitmo(pedida.caja, Math.max(1, Math.round(Number(pedida.compases) || 1)))) { seguirTuRitmo(); decirQueLaCajaTocaTuRitmo(ritmoEnLaCaja.quedan + 1); }
        return;
      }
      const musico = (banda.estado().musicos || []).find((uno) => uno.id === pedida.musico);
      const sitio = musico && !respuesta ? clipDondeContestar(musico, pasoAbsoluto) : null;
      if (sitio) {
        ponerLaRespuesta(musico, sitio, pedida.alturas, pedida.ritmo, pasoAbsoluto, compas, pasosPorCompas);
        const compasesDictados = Math.max(1, Math.round(Number(pedida.compases) || 1));
        loop = compasesDictados > 1 ? { musico: musico.id, alturas: pedida.alturas, ritmo: pedida.ritmo, quedan: compasesDictados - 1 } : null;
        const manera = MANERAS.find((una) => una.nombre === pedida.manera) || MANERAS[0];
        ultimaManera = manera.nombre;
        decirQuienContesta(musico, manera, compasesDictados);
      }
      return;
    }
    if (respuesta) return;
    if (tocadas.length < NOTAS_MINIMAS) { seguirElLoop(pasoAbsoluto, compas, pasosPorCompas); return; }
    const ahoraMismo = ahora();
    tocadas = tocadas.filter((nota) => pasoAbsoluto - nota.paso <= COMPASES_QUE_VALE_LO_TOCADO * pasosPorCompas);
    if (tocadas.length < NOTAS_MINIMAS) { contadores.caducadas += 1; porQueNo = 'lo tocado caducó'; seguirElLoop(pasoAbsoluto, compas, pasosPorCompas); return; }
    // Sigue tocando: al próximo compás (y mientras, el loop de club no se cae).
    if (ahoraMismo - tocadas[tocadas.length - 1].hora < SILENCIO_ANTES_DE_CONTESTAR_S) { seguirElLoop(pasoAbsoluto, compas, pasosPorCompas); return; }
    if (!loop && compas - ultimoCompasContestado < COMPASES_ENTRE_RESPUESTAS) return;
    if (banda.estado().palabra) { tocadas = []; contadores.conPalabra += 1; porQueNo = 'alguien tiene la palabra'; return; }   // el momento es del solista
    const oido = window.TemaDelOyente;
    if (!oido || typeof oido.motivoDeLaFrase !== 'function' || typeof oido.escalaDeAhora !== 'function') { contadores.sinEscala += 1; return; }
    const escala = oido.escalaDeAhora();
    const pasoSegundos = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0;
    // Una sola altura (una tecla repetida, o golpes del mando): no es una frase, es un RITMO. En club va a la caja.
    const esUnRitmo = new Set(tocadas.map((nota) => nota.midi)).size === 1;
    if (esUnRitmo) {
      const pasos = pasoSegundos > 0 ? ritmoDeLoTocado(tocadas, pasoSegundos, pasosPorCompas) : null;
      const compases = compasesQueSeQueda();
      tocadas = [];
      if (!pasos) { contadores.sinFrase += 1; porQueNo = 'los golpes no dan para un ritmo (hacen falta tres en casillas distintas)'; return; }
      if (compases <= 1) { contadores.sinFrase += 1; porQueNo = 'un ritmo solo entra en la máquina en los géneros de club'; return; }
      if (ritmoEnLaCaja || !empezarTuRitmo(pasos, compases)) return;
      seguirTuRitmo();
      contadores.ritmos += 1;
      ultimoCompasContestado = compas;
      window.CuadernoDeSesion?.apuntar?.('contesta', { caja: pasos, compases });
      decirQueLaCajaTocaTuRitmo(compases);
      return;
    }
    const motivo = escala && pasoSegundos > 0 ? oido.motivoDeLaFrase(tocadas, escala, pasoSegundos, pasosPorCompas) : null;
    tocadas = [];
    if (!motivo) { contadores.sinFrase += 1; porQueNo = escala ? 'lo tocado no da para una frase' : 'el motor aún no sabe la escala'; return; }
    for (const musico of quienesPuedenContestar()) {
      const sitio = clipDondeContestar(musico, pasoAbsoluto);
      if (!sitio) continue;
      const { clip, midiClip } = sitio;
      const manera = MANERAS[contadores.respuestas % MANERAS.length];
      const trabajado = trabajarElMotivo(motivo, manera.nombre, pasosPorCompas);
      const alturas = alturasDelMotivo({ gradoInicial: motivo.gradoInicial, contorno: trabajado.contorno }, escala, midiClip.notes, musico.grupo !== 'melodia');
      const ultima = alturas.length - 1;
      alturas[ultima] = posarEnElAcorde(alturas[ultima], clasesDelAcorde(escala, clip, midiClip, pasoAbsoluto, pasosPorCompas));
      ponerLaRespuesta(musico, sitio, alturas, trabajado.ritmo, pasoAbsoluto, compas, pasosPorCompas);
      ultimaManera = manera.nombre;
      const compases = compasesQueSeQueda();
      loop = compases > 1 ? { musico: musico.id, alturas, ritmo: trabajado.ritmo, quedan: compases - 1 } : null;
      window.CuadernoDeSesion?.apuntar?.('contesta', { musico: musico.id, alturas, ritmo: trabajado.ritmo, manera: manera.nombre, compases });
      decirQuienContesta(musico, manera, compases);
      return;
    }
    contadores.sinMusico += 1;
    porQueNo = 'no hay ningún músico que pueda contestar ahora';
  }

  function estado() {
    return { ...contadores, porQueNo, cajaConTuRitmo: ritmoEnLaCaja ? ritmoEnLaCaja.quedan : 0, pendientes: tocadas.length, contestando: respuesta !== null, enElLoop: loop ? loop.quedan : 0, ultimoQueContesto, ultimaManera, ultimoCompasContestado };
  }

  banda.contesta = { oir, oirGolpe, alUno, hayAlgoQueHacer, aplicarGesto, reponerTuRitmo, tocaTuRitmo: () => ritmoEnLaCaja !== null, estado };
})();
