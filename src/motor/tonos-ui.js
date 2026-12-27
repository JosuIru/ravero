/**
 * TONOS: COMPONER DESDE CERO — la parte de tonos.html que usa el MOTOR (2026-09-25).
 * ============================================================================
 * El camino normal de tonos.html es INSTANTÁNEO: corta el tono de una canción base pregrabada con
 * el motor en Node (scripts/build/render-bases-tonos.js), y vive en el propio panel
 * (scripts/motor/tonos-panel.html, window.TonosPagina) con tonos-forma.js (window.TonosForma).
 * Este archivo es la sección "Compón uno que no exista": compone una canción NUEVA con el estilo,
 * la cara y los ajustes elegidos en la página, la graba en el aparato y la corta con la misma
 * regla (TonosForma.darForma). El motor solo se descarga si se abre esa sección.
 *
 * Por qué dos caminos (el usuario, 2026-09-25: "se ha pegado más de 160 segundos para un solo
 * tono", "no te deja personalizar mucho"): grabar en el móvil es lento por naturaleza (0,6× tiempo
 * real medido con CPU ×4); cortar de una base ya grabada tarda un segundo y deja elegir mucho más.
 *
 * Lo que se aprendió al hacerlo rápido (medido con CPU ×4 y 4G, 2026-09-25):
 *   - Bajar SOLO los bancos que suenan: preparar sin bancos ni batería, componer un TANTEO corto
 *     para saber qué banco lleva cada pista (más el bajo de la receta y el solista de sesión, que
 *     solo se asignan si su banco está cargado), y bajar esos. Si la canción final quiere otro, se
 *     baja y se recompone una vez. La página apaga las dos precargas de género completas
 *     (PRECARGA_BANCOS_AL_FIJAR_GENERO, GENRE_TRANSITION_EAGER_PRELOAD).
 *   - El kit de batería lo elige asegurarKitsParaExport (house bajaba dos kits).
 *   - Pantalla encendida mientras graba: si el móvil se bloquea, la grabación se pierde.
 *   - exportarCancionOffline devuelve el audio solo con conservarBuffers.
 *
 * La palabra del usuario entra en la semilla, pero NO garantiza el mismo tono: dentro de una
 * sesión el motor evita repetir la cara anterior. La página no lo promete.
 *
 * Namespace único: window.TonosUI = { iniciar, crear, precalentar }.
 */
(function () {
  'use strict';

  // Margen para buscar la ventana: la intro de los géneros de club dura unos 8 compases.
  const COMPASES_DE_MARGEN = 6;
  // 32 kHz: llega a 16 kHz, más que el altavoz de un móvil, y graba más rápido que a 44,1.
  const FRECUENCIA_DE_GRABACION = 32000;

  const $ = (id) => document.getElementById(id);
  const pagina = () => window.TonosPagina;
  let trabajando = false;
  let variante = 0;

  function hashDeTexto(texto) {
    let acumulado = 0x811c9dc5;
    for (let indice = 0; indice < texto.length; indice += 1) {
      acumulado ^= texto.charCodeAt(indice);
      acumulado = Math.imul(acumulado, 0x01000193) >>> 0;
    }
    return acumulado;
  }
  function semillaDelTono(eleccion) {
    const palabra = String(eleccion.palabra || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return hashDeTexto([palabra || String(Date.now()), eleccion.estilo, eleccion.cara, eleccion.tipo, variante].join('|')) % 1000000000;
  }

  // Lo que la canción QUIERE, no solo lo que ya tiene cada pista.
  function bancosQueQuiereLaCancion() {
    const estadoMotor = window.state || {};
    const esBancoReal = typeof window.isInstrumentSamplerBankKey === 'function' ? window.isInstrumentSamplerBankKey : () => false;
    return [...new Set([
      ...window.Motor.bancosDeLasPistas(),
      (estadoMotor.autoComposerSongRecipe || {}).bassBank,
      estadoMotor.autoComposerSessionLeadBank,
    ].filter((banco) => typeof banco === 'string' && banco && esBancoReal(banco)))];
  }
  function bancosSinCargar(bancos) {
    return bancos.filter((banco) => typeof window.isBankCached === 'function' && !window.isBankCached(banco));
  }

  // PRECALENTAR: una promesa por estilo+cara; Crear espera a la MISMA descarga.
  const precalentados = new Map();
  function precalentar(estilo, cara) {
    if (!window.Motor || !estilo) return Promise.resolve(null);
    const clave = estilo + '|' + (cara || '');
    if (!precalentados.has(clave)) {
      const promesa = (async () => {
        await window.Motor.preparar(estilo, { tiempoMaximoMs: 60000, bancos: [], bateria: false });
        const kitDeBateria = (typeof window.asegurarKitsParaExport === 'function')
          ? window.asegurarKitsParaExport(estilo).catch((error) => window.RedDeFallos?.avisar(error, 'Tonos: precalentar el kit (el export lo reintenta)'))
          : Promise.resolve();
        if (window.state) window.state.playing = false;
        window.Motor.componer({ genero: estilo, cara: cara || undefined, compases: 8, completa: true, semilla: 1 });
        if (window.state) window.state.playing = false;
        const preparacion = await window.Motor.preparar(estilo, { tiempoMaximoMs: 60000, bancos: bancosQueQuiereLaCancion(), bateria: false });
        await kitDeBateria;
        return preparacion;
      })();
      promesa.catch(() => precalentados.delete(clave));
      precalentados.set(clave, promesa);
    }
    return precalentados.get(clave);
  }

  let bloqueoDePantalla = null;
  async function mantenerPantallaEncendida(encendida) {
    try {
      if (encendida && navigator.wakeLock && !bloqueoDePantalla) bloqueoDePantalla = await navigator.wakeLock.request('screen');
      if (!encendida && bloqueoDePantalla) { await bloqueoDePantalla.release(); bloqueoDePantalla = null; }
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'tonos-ui.js · mantenerPantallaEncendida'); /* sin permiso o sin soporte: el aviso de la página pide no bloquearlo */ }
  }

  // Progreso en palabras de quien lo usa, con los segundos que van.
  let faseActual = '';
  let relojDeProgreso = null;
  function empezarProgreso() {
    const inicio = Date.now();
    pagina().progreso(true);
    clearInterval(relojDeProgreso);
    relojDeProgreso = setInterval(() => pagina().pintarEstado(`${faseActual} ${Math.round((Date.now() - inicio) / 1000)} s · no bloquees el móvil`), 1000);
  }
  function terminarProgreso() {
    clearInterval(relojDeProgreso);
    relojDeProgreso = null;
    pagina().progreso(false);
  }

  // El ánimo de la cara que ha sonado, con la MISMA regla que las bases (TonosForma.animoDeCara).
  function animoDeLaCancion() {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : (window.state && window.state.autoComposerSongRecipe);
    return window.TonosForma.animoDeCara(receta, window.state && (window.state.autoComposerScale || window.state.autoComposerSongScale));
  }

  async function crear() {
    if (trabajando || !pagina() || !window.TonosForma) return null;
    if (!window.Motor || typeof window.exportarCancionOffline !== 'function') { pagina().pintarEstado('Esta versión no trae el motor de grabación.'); return null; }
    const eleccion = pagina().seleccion();
    variante += 1;
    trabajando = true;
    const boton = $('toComponer');
    if (boton) boton.disabled = true;
    pagina().asegurarContexto();
    mantenerPantallaEncendida(true);
    faseActual = 'Cargando instrumentos…';
    empezarProgreso();
    try {
      if (window.state) window.state.playing = false;
      await precalentar(eleccion.estilo, eleccion.cara);
      faseActual = 'Componiendo…';
      await new Promise((resolver) => setTimeout(resolver, 30));   // que se pinte antes del trabajo síncrono
      const tipo = window.TonosForma.TIPOS[eleccion.tipo] || window.TonosForma.TIPOS.llamada;
      // Se compone para el tempo MÁS RÁPIDO plausible (~1,3 s por compás) y se graba solo lo que
      // pide el real: componer de más es barato, grabar de más no.
      const segundos = Math.max(tipo.minimo, Math.min(tipo.maximo, Number(eleccion.segundos) || tipo.segundos));
      const peticion = { genero: eleccion.estilo, cara: eleccion.cara || undefined, compases: Math.max(16, Math.ceil(segundos / 1.3) + COMPASES_DE_MARGEN + 1), completa: true, semilla: semillaDelTono(eleccion) };
      let cancion = window.Motor.componer(peticion);
      const faltan = bancosSinCargar(bancosQueQuiereLaCancion());
      if (faltan.length) {
        faseActual = 'Cargando instrumentos…';
        await window.Motor.preparar(eleccion.estilo, { tiempoMaximoMs: 60000, bancos: faltan, bateria: false });
        faseActual = 'Componiendo…';
        if (window.state) window.state.playing = false;
        cancion = window.Motor.componer(peticion);
      }
      const bancosDeLaCancion = bancosQueQuiereLaCancion();
      faseActual = 'Grabando…';
      const segundosPorCompas = 4 * 60 / (Number(cancion.tempo) || 120);
      const compasesDelTono = Math.max(1, Math.floor(segundos / segundosPorCompas));
      const segundosAGrabar = Math.min(cancion.compases * segundosPorCompas, (compasesDelTono + COMPASES_DE_MARGEN) * segundosPorCompas + 1);
      if (window.state) window.state.playing = false;   // Motor.componer deja el transporte "en marcha"
      const informe = await window.exportarCancionOffline({
        segundos: Math.ceil(segundosAGrabar), stems: false, componer: false, download: false, conservarBuffers: true,
        sampleRate: FRECUENCIA_DE_GRABACION, bancos: bancosDeLaCancion,
        restaurarDirecto: false,   // esta página no toca en directo
        fadersPorCompas: cancion.fadersPorCompas,
        onStatus: (texto) => { faseActual = /Precargando|kits|bancos/i.test(texto) ? 'Cargando instrumentos…' : 'Grabando…'; },
      });
      if (!informe || informe.error) throw new Error((informe && informe.error) || 'sin respuesta del grabador');
      const pista = (informe.archivos || [])[0];
      if (!pista || !pista.buffer) throw new Error('el grabador no devolvió el audio');
      if (pista.mudo) throw new Error('la grabación salió muda (¿no llegaron los instrumentos?)');
      const resultado = window.TonosForma.darForma(pista.buffer, cancion.tempo, { tipo: eleccion.tipo, segundos, crecida: eleccion.crecida, zona: eleccion.zona });
      const tono = { ...resultado, tipo: eleccion.tipo, estilo: eleccion.estilo, nombreDeEstilo: eleccion.nombreDeEstilo, cara: cancion.cara || eleccion.cara, emocion: animoDeLaCancion(), bpm: cancion.tempo };
      terminarProgreso();
      pagina().mostrarTono(tono);
      pagina().pintarEstado('¡Listo! Es una canción nueva: no la tiene nadie más.');
      return tono;
    } catch (error) {
      terminarProgreso();
      pagina().pintarEstado('No se pudo componer el tono: ' + error.message);
      return null;
    } finally {
      terminarProgreso();
      mantenerPantallaEncendida(false);
      trabajando = false;
      if (boton) boton.disabled = false;
    }
  }

  function iniciar() {
    if (!$('ravero-tonos') || !window.Motor || !pagina()) return;
    const boton = $('toComponer');
    if (!boton) return;
    boton.disabled = false;
    boton.textContent = 'Componer uno nuevo';
    boton.addEventListener('click', crear);
    // Con la sección abierta ya se sabe que va a componer: se precalienta lo elegido. Cerrada (en
    // local el motor carga siempre), se espera a que la abra: el camino instantáneo no baja nada.
    const seccion = $('toDesdeCero');
    const precalentarLoElegido = () => {
      const eleccion = pagina().seleccion();
      precalentar(eleccion.estilo, eleccion.cara).catch((error) => window.RedDeFallos?.avisar(error, 'Tonos: precalentar al abrir'));
    };
    if (!seccion || seccion.open) precalentarLoElegido();
    else seccion.addEventListener('toggle', () => { if (seccion.open) precalentarLoElegido(); });
  }

  window.TonosUI = Object.freeze({ iniciar, crear, precalentar });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
