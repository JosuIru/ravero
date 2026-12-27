/**
 * TIMÓN — el carácter de la sesión, que el oyente lleva (plan de sesiones, S3, 2026-10-13).
 * ============================================================================
 * Cinco ejes de 0 a 1 (0,5 = neutro, lo de siempre). No sustituyen a los compositores: INCLINAN sus
 * sorteos, así que cada género sigue sonando a sí mismo, pero a la manera de quien lleva el timón.
 *
 *   oscuridad   → qué emociones salen (oscuras: tristeza, furia, agresividad, nostalgia; claras: alegría,
 *                 amor, asombro, serenidad, esperanza). Lo consume emotion-engine al sortear.
 *   energia     → el MISMO deslizador de energía del AutoDJ (un dueño: el timón lo mueve, no lo duplica).
 *                 No inclina las emociones: el deslizador casi nunca está en el centro, y eso habría
 *                 cambiado el sorteo de todo el mundo sin que nadie tocara el timón.
 *   densidad    → cuántas capas melódicas entran por sección: por debajo de 0,35 calla una más; por
 *                 encima de 0,65 vuelve una que el plan había callado (dos por encima de 0,85).
 *                 Lo consume section-layer-plan.
 *   organico    → hacia qué géneros rota el AutoDJ: 0 máquina (club, electrónica), 1 orgánico (banda,
 *                 acústico, mundo). Lo consume pick-next-genre.
 *   sorpresa    → cuánto se aleja del camino: con sorpresa alta, la rotación de géneros se salta la
 *                 vecindad más a menudo; con baja, se queda cerca. El orgánico inclinado también deja salir
 *                 del barrio (si no, solo reordenaba vecinos de la misma familia).
 *
 * Orgánico y sorpresa actúan en la ROTACIÓN. Donde no la hay (estilo fijado, géneros que no rotan) invitan
 * a un ALMA de otro género por canción (alEmpezarCancionSinRotacion); en Combinar inclinan el sorteo del par
 * (ordenarParaCombinar, compatibilidadParaCombinar).
 *
 * Los ejes se guardan en la sesión (cuaderno) y en el navegador (`ravero.timon`), y cada movimiento pasa
 * por el cuaderno como gesto: la sesión se vuelve a oír con el mismo timón.
 *
 * EL PÚBLICO (S5): los invitados del mando empujan los ejes con poco peso (`empujeDelPublico`). Su empuje
 * se suma al valor del eje sin pisarlo y se va apagando compás a compás (media vida ~24 compases, unos 45 s):
 * la sala colorea la sesión, no se la lleva. El máster decide qué ejes puede empujar el público y cuánto
 * (`limites` de la sesión). El apagado va por compases, no por reloj: la sesión se repite igual.
 *
 * DOS VELOCIDADES Y UN ACUSE (2026-10-19, «¿el timón afecta lo suficiente?»): los ejes llegaban tarde —la
 * oscuridad en la canción siguiente—, y un efecto que llega minutos después no se liga al gesto. Ahora la
 * oscuridad se oye al momento en el sonido (emotion-sound), repiensa la emoción en la siguiente sección
 * (emotion-engine) y todo gesto del oyente se acusa con un redoble al compás siguiente (`tomarAcuse`).
 *
 * Knob: window.TIMON = false — el timón no inclina nada (los sorteos de siempre).
 * Namespace único: window.Timon.
 */
(function () {
  'use strict';

  const EJES = ['oscuridad', 'energia', 'densidad', 'organico', 'sorpresa'];
  const NEUTRO = 0.5;
  const CLAVE = 'ravero.timon';

  const EMOCIONES_OSCURAS = ['tristeza', 'furia', 'agresividad', 'nostalgia', 'ansiedad', 'misterio'];
  const EMOCIONES_CLARAS = ['alegria', 'amor', 'asombro', 'serenidad', 'esperanza', 'epica', 'osadia', 'euforia'];   // deseo: ni clara ni oscura

  // Familias para el eje orgánico ↔ máquina. Lo que no está en ninguna cuenta como intermedio.
  const GENEROS_MAQUINA = ['techno', 'minimal', 'house', 'deephouse', 'techhouse', 'trance', 'psytrance', 'goa', 'acid',
    'hardtechno', 'edm', 'drumandbass', 'dubstep', 'breakbeat', 'gabber', 'hardcore', 'industrial', 'synthwave', 'dark',
    'trap', 'drill', 'jungle', 'fusion', 'asiandub', 'balkanbeats', 'palimpsesto-hard'];
  const GENEROS_ORGANICOS = ['rock', 'punk', 'reggae', 'ska', 'metal', 'funkrock', 'grunge', 'blues', 'jazz', 'pop', 'hardrock',
    'salsa', 'latin', 'bossanova', 'soul', 'funk', 'gospel', 'country', 'rnb', 'flamenco', 'celtic', 'classical', 'orchestral',
    'balkan', 'arabic', 'indian', 'medieval', 'nativeamerican', 'gypsyswing', 'acustico', 'world'];

  const valores = {};
  EJES.forEach((eje) => { valores[eje] = NEUTRO; });
  let ultimoFalloDeAlmacen = null;   // sin almacén el timón no se recuerda: queda aquí (Timon.ultimoFallo())
  const empujeDelPublico = {};   // eje → desplazamiento (−TOPE…+TOPE) que se apaga solo
  // EL TIRÓN DE LA SALA (10-23, mando-timon.js): la media de los dedos de todos en su pad, mientras
  // están puestos. No se apaga con los compases: dura lo que duran los dedos, y al soltar vuelve.
  const tironDelPublico = {};   // eje → desplazamiento (−TOPE…+TOPE)
  let energiaAntesDelTiron = null;
  let energiaPuestaPorElTiron = null;
  const APAGADO_POR_COMPAS = 0.972;   // media vida ≈ 24 compases
  let limitesDelPublico = { ejes: ['oscuridad', 'energia', 'densidad', 'organico', 'sorpresa'], tope: 0.3, paso: 0.04 };
  // Una sesión abierta por enlace (o repetida) trae su propio timón: el de este navegador no cuenta, o el
  // mismo enlace sonaría distinto en cada aparato.
  const sesionDeEnlace = /[?&](g|n|cara|a|bpm|tono|s|repetir|retomar)=/.test(String(window.location.search || ''));
  // ORGÁNICO Y SORPRESA EMPIEZAN EN EL CENTRO CADA SESIÓN (2026-12-17, el usuario: «los géneros se mezclan solos sin
  // que se lo pidas… estaba oyendo techno y le ha metido grunge»). Esos dos ejes no son un color: invitan a OTRO género
  // en cada frontera de canción (timon-sin-rotacion.js). Recordados en el navegador, un gesto de hace días seguía
  // mezclando hoy sin que nada en pantalla lo explicara. Como la energía, valen para la sesión en que se mueven.
  const EJES_QUE_NO_SE_RECUERDAN = ['energia', 'organico', 'sorpresa'];
  if (!sesionDeEnlace) try {
    const guardado = JSON.parse(window.localStorage.getItem(CLAVE) || 'null');
    if (guardado && typeof guardado === 'object') EJES.forEach((eje) => { if (!EJES_QUE_NO_SE_RECUERDAN.includes(eje) && Number.isFinite(Number(guardado[eje]))) valores[eje] = acotar(guardado[eje]); });
  } catch (error) { ultimoFalloDeAlmacen = error; }

  function acotar(valor) { return Math.max(0, Math.min(1, Number(valor))); }
  function activo() { return window.TIMON !== false; }
  function guardar() {
    if (sesionDeEnlace) return;   // tocar el timón de una sesión ajena no cambia el tuyo
    try { window.localStorage.setItem(CLAVE, JSON.stringify(valores)); } catch (error) { ultimoFalloDeAlmacen = error; }
  }

  /** El valor de un eje. La energía es la que PIDE el oyente (con el timón o moviendo a mano un deslizador de
   *  energía), no la intensidad viva: la curva de la canción la mueve en cada compás y refreshAutoComposerControls
   *  arrastra con ella al deslizador del AutoDJ. Leyéndola, el eje bailaba solo mientras se editaba (10-13). */
  let energiaPedida = null;
  document.addEventListener('input', (evento) => {
    const objetivo = evento.target;
    if (!evento.isTrusted || !objetivo || !['autoDjEnergyUnified', 'smEnergia', 'mdjEnergy'].includes(objetivo.id)) return;
    energiaPedida = acotar(Number(objetivo.value) / 100);
  }, true);
  function leer(eje) {
    if (eje === 'energia') {
      if (energiaPedida !== null) return energiaPedida;
      // Hasta que el oyente la toque, la de cuando se mira por primera vez, y se queda quieta.
      const intensidad = Number((window.state || {}).autoComposerIntensity);
      if (!Number.isFinite(intensidad)) return NEUTRO;
      energiaPedida = acotar(intensidad);
      return energiaPedida;
    }
    const base = Object.prototype.hasOwnProperty.call(valores, eje) ? valores[eje] : NEUTRO;
    // Empuje y tirón comparten el tope del máster: juntos no pasan de él (con dos topes se doblaba).
    const tope = limitesDelPublico.tope;
    const publico = Math.max(-tope, Math.min(tope, (empujeDelPublico[eje] || 0) + (tironDelPublico[eje] || 0)));
    return acotar(base + publico);
  }

  function foto() {
    const salida = {};
    EJES.forEach((eje) => { salida[eje] = +leer(eje).toFixed(3); });
    return salida;
  }

  function fijar(eje, valor) {
    if (!EJES.includes(eje) || !Number.isFinite(Number(valor))) return false;
    const nuevo = acotar(valor);
    if (eje === 'energia') {
      energiaPedida = nuevo;
      const deslizador = document.getElementById('autoDjEnergyUnified');
      if (deslizador) { deslizador.value = String(Math.round(nuevo * 100)); deslizador.dispatchEvent(new Event('input', { bubbles: true })); }
      else if (window.state) window.state.autoComposerIntensity = nuevo;
      const portada = document.getElementById('smEnergia');
      if (portada) portada.value = String(Math.round(nuevo * 100));
    } else {
      valores[eje] = nuevo;
      guardar();
    }
    document.dispatchEvent(new CustomEvent('ravero:timon', { detail: { eje, valor: nuevo, ejes: foto() } }));
    if (eje === 'oscuridad') responderEnElSonido();
    return true;
  }
  // La oscuridad se oye al momento (emotion-sound): se le avisa aquí, sin esperar al compás.
  function responderEnElSonido() {
    try { window.ensureEmotionSound?.(1.5); } catch (error) { window.RedDeFallos?.avisar(error, 'Timon: respuesta en el sonido'); }
  }

  // EL ACUSE (2026-10-19): quien mueve el timón tiene que oír que le han hecho caso, y no dentro de dos
  // minutos. El gesto deja un acuse pendiente que el compás siguiente cobra con un redoble (run-bar).
  // Arrastrar un deslizador dispara decenas de cambios: se acumulan en UN acuse, desde el valor de antes
  // del gesto, y tras cobrarlo hay unos compases de silencio para que no suene un redoble por compás.
  // Solo los gestos del oyente (y su repetición desde el cuaderno); el público colorea sin acuse. Y caduca:
  // si en dos compases no se ha podido cobrar (arranque protegido, sin batería), se pierde — un redoble
  // que llega un minuto tarde ya no contesta a nadie.
  // Knob: window.TIMON_ACUSE = false.
  const MOVIMIENTO_QUE_ACUSA = 0.08;
  const COMPASES_ENTRE_ACUSES = 4;
  const COMPASES_QUE_DURA_UN_ACUSE = 2;
  let acusePendiente = null;   // { eje, desde, compas }
  let compasesHastaOtroAcuse = 0;
  let compasesContados = 0;
  function anotarAcuse(eje, valorAntes) {
    if (!acusePendiente || acusePendiente.eje !== eje) acusePendiente = { eje, desde: valorAntes, compas: compasesContados };
    else acusePendiente.compas = compasesContados;   // seguir arrastrando lo mantiene vivo
  }
  /** Lo cobra run-bar al empezar cada compás: { eje, sentido } o null. */
  function tomarAcuse() {
    if (!acusePendiente || window.TIMON_ACUSE === false || !activo() || compasesHastaOtroAcuse > 0) return null;
    const movimiento = leer(acusePendiente.eje) - acusePendiente.desde;
    const eje = acusePendiente.eje;
    acusePendiente = null;
    if (Math.abs(movimiento) < MOVIMIENTO_QUE_ACUSA) return null;
    compasesHastaOtroAcuse = COMPASES_ENTRE_ACUSES;
    return { eje, sentido: Math.sign(movimiento) };
  }

  /** Mueve un eje como gesto del oyente: se apunta en el cuaderno (y siembra su azar). */
  function mover(eje, valor, opciones = {}) {
    const valorAntes = EJES.includes(eje) ? leer(eje) : null;
    if (!fijar(eje, valor)) return false;
    anotarAcuse(eje, valorAntes);
    window.CuadernoDeSesion?.apuntar?.('timon', { eje, valor: +acotar(valor).toFixed(3) }, { fundir: true, quien: opciones.quien });
    return true;
  }

  /** Empujar un eje (+/−) — lo usan «decirle algo» y los votos del público. */
  function empujar(eje, delta, opciones = {}) {
    return mover(eje, leer(eje) + Number(delta || 0), opciones);
  }

  /** Un invitado empuja un eje (+1 / −1). Devuelve false si el máster no se lo deja. */
  function empujarComoPublico(eje, sentido, quien) {
    if (!limitesDelPublico.ejes.includes(eje) || !Number.isFinite(Number(sentido))) return false;
    if (eje === 'energia') return empujar('energia', Math.sign(sentido) * limitesDelPublico.paso, { quien: quien || 'publico' });
    aplicarEmpujeDelPublico(eje, Math.sign(sentido) * limitesDelPublico.paso);
    window.CuadernoDeSesion?.apuntar?.('publico', { eje, delta: Math.sign(sentido) * limitesDelPublico.paso }, { quien: quien || 'publico' });
    return true;
  }
  function aplicarEmpujeDelPublico(eje, delta) {
    const tope = limitesDelPublico.tope;
    empujeDelPublico[eje] = Math.max(-tope, Math.min(tope, (empujeDelPublico[eje] || 0) + Number(delta || 0)));
    document.dispatchEvent(new CustomEvent('ravero:timon', { detail: { eje, valor: leer(eje), ejes: foto(), publico: { ...empujeDelPublico } } }));
    if (eje === 'oscuridad') responderEnElSonido();
  }
  /**
   * La sala tira (10-23): `medias` = eje → −1..1 (la media de los dedos) o null al soltarse todos. Cada eje
   * se mueve como mucho el tope que deja el máster, y solo los ejes que deja. La energía no es un
   * desplazamiento leído (es la que se pide al motor): se pide la de antes más el tirón, y al soltar vuelve
   * la de antes; si alguien la movió mientras tanto, esa es la nueva «de antes».
   */
  function tirarComoPublico(medias) {
    const tope = limitesDelPublico.tope;
    for (const eje of ['oscuridad', 'energia']) {
      const media = medias && Number(medias[eje]);
      const objetivo = limitesDelPublico.ejes.includes(eje) && Number.isFinite(media) ? Math.max(-1, Math.min(1, media)) * tope : 0;
      if (eje === 'energia') {
        // Alguien la movió durante el tirón: lo que puso es la nueva base (y a ella vuelve al soltar).
        if (energiaPuestaPorElTiron !== null && Math.abs(leer('energia') - energiaPuestaPorElTiron) > 0.02) energiaAntesDelTiron = leer('energia');
        if (objetivo !== 0 && energiaAntesDelTiron === null) energiaAntesDelTiron = leer('energia');
        if (energiaAntesDelTiron === null) continue;
        const pedida = acotar(energiaAntesDelTiron + objetivo);
        if (Math.abs(pedida - leer('energia')) > 0.005) fijar('energia', pedida);
        if (objetivo === 0) { energiaAntesDelTiron = null; energiaPuestaPorElTiron = null; delete tironDelPublico.energia; }
        else { energiaPuestaPorElTiron = pedida; tironDelPublico.energia = objetivo; }
        continue;
      }
      const antes = tironDelPublico[eje] || 0;
      if (objetivo === 0) delete tironDelPublico[eje];
      else tironDelPublico[eje] = objetivo;
      if (Math.abs(antes - objetivo) > 0.01 && eje === 'oscuridad') responderEnElSonido();
    }
  }
  /** Cada compás (lo llama SemillaDeSesion): el empuje del público se apaga un poco. */
  function alCompas() {
    compasesContados += 1;
    if (compasesHastaOtroAcuse > 0) compasesHastaOtroAcuse -= 1;
    if (acusePendiente && compasesContados - acusePendiente.compas > COMPASES_QUE_DURA_UN_ACUSE) acusePendiente = null;
    for (const eje of Object.keys(empujeDelPublico)) {
      empujeDelPublico[eje] *= APAGADO_POR_COMPAS;
      if (Math.abs(empujeDelPublico[eje]) < 0.005) delete empujeDelPublico[eje];
    }
  }
  function fijarLimitesDelPublico(limites) {
    if (!limites || typeof limites !== 'object') return limitesDelPublico;
    limitesDelPublico = {
      ejes: Array.isArray(limites.ejes) ? limites.ejes.filter((eje) => EJES.includes(eje)) : limitesDelPublico.ejes,
      tope: Number.isFinite(Number(limites.tope)) ? Math.max(0, Math.min(0.5, Number(limites.tope))) : limitesDelPublico.tope,
      paso: Number.isFinite(Number(limites.paso)) ? Math.max(0.005, Math.min(0.15, Number(limites.paso))) : limitesDelPublico.paso,
    };
    return limitesDelPublico;
  }

  function aplicarFoto(fotoGuardada) {
    if (!fotoGuardada) return;
    EJES.forEach((eje) => { if (Number.isFinite(Number(fotoGuardada[eje]))) fijar(eje, fotoGuardada[eje]); });
  }

  /** Para el cuaderno: repetir un gesto que no es un botón ni un control de la página. */
  function aplicarGesto(gesto, valor) {
    if (gesto === 'timon' && valor) {
      const valorAntes = EJES.includes(valor.eje) ? leer(valor.eje) : null;
      if (!fijar(valor.eje, valor.valor)) return false;
      anotarAcuse(valor.eje, valorAntes);   // la sesión repetida suena con sus acuses
      return true;
    }
    if (gesto === 'publico' && valor) { aplicarEmpujeDelPublico(valor.eje, valor.delta); return true; }
    if (gesto === 'accion') {
      if (valor === 'siguiente') { window.SimpleMode?.siguiente?.(); return true; }
      if (valor === 'calma') { return Boolean(window.PlanDeCancion?.empujar?.('calma')); }
    }
    return false;
  }

  // ── Lo que consumen los compositores ──────────────────────────────────────
  /** Peso relativo de una emoción en el sorteo (1 = sin inclinar). */
  function pesoDeEmocion(nombre) {
    if (!activo()) return 1;
    const oscuridad = leer('oscuridad') - NEUTRO;   // −0,5 … +0,5
    let peso = 1;
    // Con el eje a tope, una emoción de su lado pesa ×4 y una del otro ×0,25: inclina sin prohibir.
    if (EMOCIONES_OSCURAS.includes(nombre)) peso *= Math.pow(4, oscuridad * 2);
    if (EMOCIONES_CLARAS.includes(nombre)) peso *= Math.pow(4, -oscuridad * 2);
    return peso;
  }

  /** Elige de `lista` con los pesos del timón usando `azar` (Math.random por defecto). */
  function elegirConPeso(lista, pesoDe, azar = Math.random) {
    if (!Array.isArray(lista) || !lista.length) return undefined;
    const pesos = lista.map((elemento) => Math.max(0, Number(pesoDe(elemento)) || 0));
    const total = pesos.reduce((suma, peso) => suma + peso, 0);
    if (!(total > 0)) return lista[Math.floor(azar() * lista.length)];
    let tirada = azar() * total;
    for (let indice = 0; indice < lista.length; indice += 1) { tirada -= pesos[indice]; if (tirada < 0) return lista[indice]; }
    return lista[lista.length - 1];
  }

  function elegirEmocion(lista, azar) {
    if (!activo() || ejeNeutro('oscuridad')) return lista[Math.floor((azar || Math.random)() * lista.length)];
    return elegirConPeso(lista, pesoDeEmocion, azar);
  }

  /** De qué lado del eje de oscuridad cae una emoción: +1 oscura, −1 clara, 0 ninguna. */
  function ladoDeEmocion(nombre) {
    if (EMOCIONES_OSCURAS.includes(nombre)) return 1;
    if (EMOCIONES_CLARAS.includes(nombre)) return -1;
    return 0;
  }

  function ejeNeutro(eje) { return Math.abs(leer(eje) - NEUTRO) < 0.04; }

  /** Peso relativo de un género en la rotación (eje orgánico ↔ máquina). */
  function pesoDeGenero(genero) {
    if (!activo()) return 1;
    const organico = leer('organico') - NEUTRO;
    const clave = String(genero || '').toLowerCase();
    if (GENEROS_ORGANICOS.includes(clave)) return Math.pow(5, organico * 2);
    if (GENEROS_MAQUINA.includes(clave)) return Math.pow(5, -organico * 2);
    return 1;
  }

  /** Probabilidad (0-1) de que la rotación ignore la vecindad del género y salte lejos. La pide la sorpresa y
   *  también el eje orgánico inclinado (2026-10-20, «¿seguro que se aplica el timón?»): el peso por familia
   *  solo reordenaba los VECINOS, y los de house son casi todos máquina — medido, orgánico a tope desde house
   *  daba 30 % de géneros orgánicos (15 % en neutro), y máquina a tope desde rock seguía en 83 % orgánicos.
   *  Para ir hacia la otra familia hay que poder salir del barrio. */
  function probabilidadDeSaltoLejos() {
    if (!activo()) return 0;
    const sorpresa = leer('sorpresa');
    const porSorpresa = sorpresa <= NEUTRO ? 0 : (sorpresa - NEUTRO) * 1.2;   // a tope, 60 %
    const porFamilia = ejeNeutro('organico') ? 0 : Math.abs(leer('organico') - NEUTRO) * 1.2;
    return Math.max(porSorpresa, porFamilia);
  }

  /** Cuántas capas melódicas añade (+) o quita (−) a cada sección. */
  function capasDeMas() {
    if (!activo()) return 0;
    const densidad = leer('densidad');
    if (densidad < 0.15) return -2;
    if (densidad < 0.35) return -1;
    if (densidad > 0.85) return 2;
    if (densidad > 0.65) return 1;
    return 0;
  }

  /** +1 orgánico, −1 máquina, 0 intermedio (lo usa timon-sin-rotacion.js). */
  function familiaDeGenero(genero) {
    const clave = String(genero || '').toLowerCase();
    if (GENEROS_ORGANICOS.includes(clave)) return 1;
    return GENEROS_MAQUINA.includes(clave) ? -1 : 0;
  }

  window.Timon = {
    EJES, leer, foto, mover, empujar, aplicarFoto, aplicarGesto,
    empujarComoPublico, alCompas, fijarLimitesDelPublico, limitesDelPublico: () => ({ ...limitesDelPublico }), empujeDelPublico: () => ({ ...empujeDelPublico }), tirarComoPublico, tironDelPublico: () => ({ ...tironDelPublico }),
    pesoDeEmocion, elegirEmocion, ladoDeEmocion, pesoDeGenero, elegirConPeso, probabilidadDeSaltoLejos, capasDeMas,
    familiaDeGenero, ejeNeutro,
    tomarAcuse, activo, ultimoFallo: () => ultimoFalloDeAlmacen,
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[Timon] cargado');
})();
