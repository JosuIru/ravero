/**
 * QUEDADA — un enlace de canción con HORA: todos arrancan a la vez (2026-10-08).
 * ============================================================================
 * El usuario: «se podrían programar quedadas: un link que te abra el Ravero preparado para la
 * ocasión». Ravero no transmite audio, transmite una semilla: con el mismo enlace, dos navegadores
 * componen la misma canción (sesión efímera, ver enlace-de-cancion.js). Lo único que falta para
 * sonar JUNTOS es acordar el instante del compás cero. Eso es este módulo:
 *
 *   ?g=house&n=12&a=1791500400000      ← `a`: hora acordada, ms de época (o fecha ISO)
 *
 * Al abrirlo antes de la hora, una franja arriba enseña la cuenta atrás y pide UN gesto
 * («estoy listo»): el navegador no deja sonar sin él, así que el gesto despierta el audio y
 * precarga los bancos (Motor.preparar) mientras se espera. A la hora, arranca en el compás cero.
 *
 * RELOJ: el del aparato puede ir minutos mal. Se corrige contra el servidor que sirvió la página
 * (cabecera Date de un HEAD, tres muestras, la de menor ida y vuelta): precisión de ±0,5 s, que a
 * 128 BPM es un cuarto de compás. Para un concierto en una sala sobra; para ir nota a nota con
 * alguien al lado haría falta un reloj mejor (el relé de la red), y eso es otra pieza.
 *
 * Si la hora ya pasó al abrir: se dice cuánto hace y el gesto arranca al momento (en el compás
 * cero, no «por donde van los demás»: eso exige saber el tempo de cada sección y no se promete).
 *
 * ACCESORIO (mismo día, el usuario: «que la configures, semilla o género y hora, y te dé enlace para
 * compartir en redes, por mail o como sea»): `Quedada.abrirPanel()` abre un panel con género, nº de
 * canción, hora, y el enlace listo para copiar, compartir (Web Share), mandar por correo o abrir. Se
 * cuelga del botón «⏰ Quedada» de la cabecera del modo sencillo y del «quedada» del panel de diagnóstico.
 * La hora viaja en ms de época: cada invitado la ve en su zona y todos arrancan en el mismo instante.
 *
 * REPARTO DE VOCES (mismo día, «Todos somos uno»): `&voz=bateria|bajo|armonia|melodia` (o varias con
 * coma). Este aparato compone la canción ENTERA, igual que todos, pero solo deja sonar su voz: las notas
 * de las otras se desvían en los embudos de notas-compartidas.js (el mismo gancho con el que el reparto
 * de la red manda pistas a otro ordenador), así que la composición no cambia y el compás cero es el
 * mismo. Nadie oye la canción completa: solo existe si están todos. No pasan por el embudo (y suenan en
 * todos) las percusiones de género sueltas, el bajo de patrón sin clip y los osciladores continuos.
 *
 * Namespace único: window.Quedada = { enlace, enlaceDe, abrirPanel, programar, estado }. Apagar: window.QUEDADA = false.
 */
(function () {
  'use strict';

  const MUESTRAS_DE_RELOJ = 3;
  const ANTICIPO_ARRANQUE_MS = 60;   // lo que tarda start() en poner el primer compás en marcha

  let horaAcordadaMs = null;
  let desfaseServidorMs = 0;         // + = el servidor va por delante de este aparato
  let precisionRelojMs = null;
  let listo = false;
  let arrancada = false;
  let franja = null;
  let temporizador = null;
  const VOCES = ['bateria', 'bajo', 'armonia', 'melodia'];
  const NOMBRE_DE_VOZ = { bateria: 'la batería', bajo: 'el bajo', armonia: 'la armonía', melodia: 'la melodía' };
  let vocesDeEsteAparato = null;   // null = todas (sin reparto)
  const cuentaDeVoz = { suenan: 0, calladas: 0 };

  function leerVoces() {
    try {
      const crudo = new URLSearchParams(window.location.search).get('voz');
      if (!crudo) return null;
      const lista = crudo.split(',').map((v) => v.trim().toLowerCase()).filter((v) => VOCES.includes(v));
      return lista.length ? lista : null;
    } catch (e) { return null; }
  }

  /** Solo suena aquí la voz de este aparato: lo demás se desvía (y se cuenta) en los embudos de notas. */
  let repartoMontado = false;
  function montarReparto() {
    if (repartoMontado || !vocesDeEsteAparato || !window.NotasCompartidas || typeof window.NotasCompartidas.escuchar !== 'function') return;
    repartoMontado = true;
    const grupoDe = (pista) => window.NotasCompartidas.grupoDePista(pista);
    const callar = (pista) => {
      const mia = vocesDeEsteAparato.includes(grupoDe(pista));
      if (mia) cuentaDeVoz.suenan += 1; else cuentaDeVoz.calladas += 1;
      return !mia;
    };
    window.NotasCompartidas.escuchar({
      nota: (midi, time, duration, velocity, opciones) => callar((opciones && (opciones.trackId || opciones.track)) || 'instrument'),
      golpe: (pista) => callar(pista || 'kick'),
    });
  }

  function leerHora() {
    try {
      const crudo = new URLSearchParams(window.location.search).get('a');
      if (!crudo) return null;
      const numero = Number(crudo);
      const ms = Number.isFinite(numero) && numero > 1e11 ? numero : Date.parse(crudo);
      return Number.isFinite(ms) ? ms : null;
    } catch (e) { return null; }
  }

  function ahoraCorregido() { return Date.now() + desfaseServidorMs; }

  /** Desfase contra el reloj del servidor: cabecera Date de un HEAD, la muestra de menor ida y vuelta. */
  async function medirDesfaseDelReloj() {
    let mejor = null;
    for (let i = 0; i < MUESTRAS_DE_RELOJ; i += 1) {
      try {
        const antes = Date.now();
        const respuesta = await fetch(window.location.href, { method: 'HEAD', cache: 'no-store' });
        const despues = Date.now();
        const fechaServidor = Date.parse(respuesta.headers.get('Date') || '');
        if (!Number.isFinite(fechaServidor)) continue;
        const idaYVuelta = despues - antes;
        // La cabecera Date se trunca al segundo: el servidor estaba entre ese segundo y el siguiente.
        const desfase = (fechaServidor + 500) - (antes + idaYVuelta / 2);
        if (!mejor || idaYVuelta < mejor.idaYVuelta) mejor = { desfase, idaYVuelta };
      } catch (e) { console.warn('[quedada] sin red o sin cabecera Date: se queda el reloj local', e); }
    }
    if (mejor) { desfaseServidorMs = Math.round(mejor.desfase); precisionRelojMs = Math.round(500 + mejor.idaYVuelta / 2); }
    return mejor;
  }

  function formatearRestante(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return (h ? `${h} h ` : '') + `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function arrancar() {
    if (arrancada) return;
    arrancada = true;
    montarReparto();
    try {
      if (window.state && window.state.playing) return;
      // EL MISMO CAMINO QUE EL PLAY DEL MODO SENCILLO (2026-10-08, el usuario: «ha intentado sincronizarse
      // pero no ha sonado la canción»). window.start() arranca el TRANSPORTE, no al Auto DJ: con la rejilla
      // vacía el reloj corre y no suena nada (en la sonda el conteo de notas se quedó en cero). El botón
      // del Auto DJ enciende al compositor y arranca; togglePlay es el reserva, como en simple-mode.js.
      const botonAutoDj = document.getElementById('autoDjPlayBtn');
      if (botonAutoDj) botonAutoDj.click();
      else if (typeof window.togglePlay === 'function') window.togglePlay();
      else if (typeof window.start === 'function') window.start({ source: 'quedada' });
      if (window.BackgroundPlayback && typeof window.BackgroundPlayback.enable === 'function') window.BackgroundPlayback.enable();
    } catch (e) { window.RedDeFallos?.avisar(e, 'Quedada.arrancar'); }
    if (franja) { franja.querySelector('.quedada-texto').textContent = vocesDeEsteAparato ? `Quedada: sonando a la vez · aquí, ${vocesDeEsteAparato.map((v) => NOMBRE_DE_VOZ[v]).join(' y ')}` : 'Quedada: sonando a la vez'; setTimeout(() => franja && franja.remove(), vocesDeEsteAparato ? 20000 : 6000); }
  }

  async function prepararTrasElGesto() {
    listo = true;
    montarReparto();
    const boton = franja && franja.querySelector('button');
    if (boton) { boton.disabled = true; boton.textContent = 'preparando…'; }
    try { if (typeof window.warmupAudioFromUserGesture === 'function') window.warmupAudioFromUserGesture(); } catch (e) { console.warn('[quedada] el audio no despertó con el gesto; se reintenta al arrancar', e); }
    try {
      const genero = window.state && window.state.autoComposerGenre;
      if (window.Motor && typeof window.Motor.preparar === 'function' && genero) await window.Motor.preparar(genero);
    } catch (e) { window.RedDeFallos?.avisar(e, 'Quedada.preparar'); }
    if (boton) boton.textContent = 'listo ✓';
    if (horaAcordadaMs - ahoraCorregido() <= 0) arrancar();
  }

  function refrescarFranja() {
    if (!franja) return;
    const restante = horaAcordadaMs - ahoraCorregido();
    const texto = franja.querySelector('.quedada-texto');
    const hora = new Date(horaAcordadaMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const reloj = precisionRelojMs !== null ? ` · reloj corregido ${desfaseServidorMs >= 0 ? '+' : ''}${(desfaseServidorMs / 1000).toFixed(1)} s (±${(precisionRelojMs / 1000).toFixed(1)} s)` : ' · reloj sin corregir';
    const voz = vocesDeEsteAparato ? ` · aquí suena ${vocesDeEsteAparato.map((v) => NOMBRE_DE_VOZ[v]).join(' y ')}` : '';
    if (restante > 0) texto.textContent = `Quedada a las ${hora} · faltan ${formatearRestante(restante)}${listo ? '' : ' · pulsa «estoy listo»'}${voz}${reloj}`;
    else if (!arrancada) texto.textContent = listo ? 'Quedada: ¡ya!' : `La quedada empezó hace ${formatearRestante(-restante)} · pulsa «estoy listo» para entrar${reloj}`;
    if (listo && !arrancada && restante <= ANTICIPO_ARRANQUE_MS) arrancar();
  }

  function montarFranja() {
    if (franja || !document.body) return;
    franja = document.createElement('div');
    franja.id = 'quedada-franja';
    franja.setAttribute('role', 'status');
    franja.style.cssText = ['position:fixed', 'top:64px', 'left:50%', 'transform:translateX(-50%)', 'z-index:100000', 'display:flex', 'align-items:center', 'gap:12px',
      'padding:10px 14px', 'border-radius:10px', 'background:rgba(12,18,24,0.96)', 'border:1px solid rgba(255,200,80,0.6)', 'box-shadow:0 6px 24px rgba(0,0,0,0.5)',
      'color:#ffe9b0', 'font:13px/1.3 system-ui,sans-serif', 'max-width:92vw'].join(';');
    // El modo sencillo (body.sm-active) pone visibility:hidden a todo lo que no es él: la franja tiene que
    // verse también ahí, que es donde abre la mayoría. Y por encima de sus 8900 de z-index.
    franja.style.setProperty('visibility', 'visible', 'important');
    const texto = document.createElement('span'); texto.className = 'quedada-texto'; texto.textContent = 'Quedada: midiendo el reloj…';
    const boton = document.createElement('button'); boton.className = 'btn btn-small'; boton.textContent = 'estoy listo';
    boton.title = 'Despierta el audio y precarga los bancos; a la hora acordada arranca solo';
    boton.addEventListener('click', prepararTrasElGesto);
    franja.append(texto, boton);
    document.body.appendChild(franja);
  }

  async function programar() {
    horaAcordadaMs = leerHora();
    if (!horaAcordadaMs || window.QUEDADA === false) return;
    vocesDeEsteAparato = leerVoces();
    // notas-compartidas.js carga mucho después que este script: el reparto se monta al gesto (y por si acaso al arrancar).
    const montar = () => { montarFranja(); refrescarFranja(); };
    if (document.body) montar(); else document.addEventListener('DOMContentLoaded', montar, { once: true });
    await medirDesfaseDelReloj();
    refrescarFranja();
    temporizador = setInterval(refrescarFranja, 250);
  }

  /** Enlace de la canción que suena ahora con hora acordada (Date, ms de época o minutos desde ahora). */
  function enlace(cuando) {
    let ms = cuando instanceof Date ? cuando.getTime() : Number(cuando);
    if (Number.isFinite(ms) && ms < 1e9) ms = Date.now() + ms * 60000;   // minutos desde ahora
    if (!Number.isFinite(ms)) return null;
    const base = window.EnlaceDeCancion && typeof window.EnlaceDeCancion.actual === 'function' ? window.EnlaceDeCancion.actual() : window.location.href;
    const url = new URL(base);
    url.searchParams.set('a', String(Math.round(ms)));
    return url.toString();
  }

  /** Enlace de una quedada configurada a mano (no de lo que suena): género, nº de canción, cara opcional, hora. */
  function enlaceDe({ genero, numero, cara, cuandoMs, voz }) {
    const url = new URL(window.location.href);
    url.search = ''; url.hash = '';
    if (genero) url.searchParams.set('g', String(genero).toLowerCase());
    if (Number.isFinite(Number(numero)) && Number(numero) > 0) url.searchParams.set('n', String(Math.round(Number(numero))));
    if (cara) url.searchParams.set('cara', String(cara));
    url.searchParams.set('a', String(Math.round(Number(cuandoMs))));
    if (voz) url.searchParams.set('voz', String(voz));
    const build = String(window.__BUILD__ || '').split('·')[0].trim();
    if (build && build !== '?') url.searchParams.set('b', build);
    return url.toString();
  }

  // El nombre que ve la gente («Drum & Bass»), no la clave interna («drumandbass»).
  function nombreDeGenero(clave) {
    return typeof window.formatAutoDjGenreLabel === 'function' ? window.formatAutoDjGenreLabel(clave) : String(clave);
  }

  function listaDeGeneros() {
    const todos = (Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) && window.AUTO_COMPOSER_ALL_GENRES.length)
      ? window.AUTO_COMPOSER_ALL_GENRES : Object.keys(window.AUTO_COMPOSER_STYLE_POOLS || {});
    return todos.map((g) => String(g).toLowerCase()).filter((g) => g && g !== 'mixed');
  }

  function fechaLocalParaInput(ms) {
    const d = new Date(ms);
    const dos = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
  }

  let panel = null;
  function abrirPanel() {
    if (panel) { panel.remove(); panel = null; }
    const st = window.state || {};
    const generoActual = String(st.autoComposerGenre || 'house').toLowerCase();
    const numeroActual = Number(st.autoComposerSongCounter) > 0 ? Number(st.autoComposerSongCounter) : 1 + Math.floor(Math.random() * 99998);
    // Por defecto dentro de diez minutos, redondeado al minuto: lo que se tarda en pasar el enlace.
    const enDiezMin = Math.ceil((Date.now() + 10 * 60000) / 60000) * 60000;

    panel = document.createElement('div');
    panel.id = 'quedada-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Programar una quedada');
    panel.style.cssText = ['position:fixed', 'inset:0', 'z-index:100001', 'display:flex', 'align-items:center', 'justify-content:center', 'background:rgba(4,8,12,0.72)', 'font:14px/1.4 system-ui,sans-serif', 'color:#e6fff6'].join(';');
    panel.style.setProperty('visibility', 'visible', 'important');
    const caja = document.createElement('div');
    caja.style.cssText = ['width:min(520px,94vw)', 'max-height:92vh', 'overflow:auto', 'background:rgba(12,18,24,0.98)', 'border:1px solid rgba(255,200,80,0.55)', 'border-radius:14px', 'padding:18px 18px 14px', 'box-shadow:0 12px 40px rgba(0,0,0,0.6)', 'display:grid', 'gap:12px'].join(';');
    const opciones = listaDeGeneros().map((g) => `<option value="${g}"${g === generoActual ? ' selected' : ''}>${nombreDeGenero(g)}</option>`).join('');
    caja.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px">
        <strong style="font-size:1.1rem;color:#ffe9b0">⏰ Programar una quedada</strong>
        <button type="button" data-accion="cerrar" class="btn btn-small" style="margin-left:auto" aria-label="Cerrar">✕</button>
      </div>
      <p style="margin:0;color:#b9d9cf">Todos los que abran el enlace oirán la <em>misma</em> canción y arrancarán a la vez. La hora viaja en absoluto: cada uno la verá en su zona.</p>
      <label style="display:grid;gap:4px">Una frase <span style="color:#8fb8ab;font-weight:normal">(opcional: el nombre de la fiesta, una fecha, lo que sea; elige género y canción por ti)</span>
        <input data-campo="frase" type="text" maxlength="120" autocomplete="off" placeholder="Ej.: cumple de Ane, solsticio 2026" style="padding:8px;border-radius:8px;background:#0b1a22;color:#e6fff6;border:1px solid rgba(154,255,228,0.3)">
      </label>
      <label style="display:grid;gap:4px">Género
        <select data-campo="genero" style="padding:8px;border-radius:8px;background:#0b1a22;color:#e6fff6;border:1px solid rgba(154,255,228,0.3)">${opciones}</select>
      </label>
      <label style="display:grid;gap:4px">Canción nº <span style="color:#8fb8ab;font-weight:normal">(la semilla: el mismo número es la misma canción)</span>
        <span style="display:flex;gap:8px"><input data-campo="numero" type="number" min="1" max="99999" value="${numeroActual}" style="flex:1;padding:8px;border-radius:8px;background:#0b1a22;color:#e6fff6;border:1px solid rgba(154,255,228,0.3)">
        <button type="button" data-accion="azar" class="btn btn-small" title="Otra canción al azar">🎲</button></span>
      </label>
      <label style="display:grid;gap:4px">Hora de inicio <span style="color:#8fb8ab;font-weight:normal">(tu hora local)</span>
        <input data-campo="hora" type="datetime-local" value="${fechaLocalParaInput(enDiezMin)}" step="60" style="padding:8px;border-radius:8px;background:#0b1a22;color:#e6fff6;border:1px solid rgba(154,255,228,0.3)">
      </label>
      <div style="display:grid;gap:6px">
        <span style="color:#8fb8ab">Enlace</span>
        <textarea data-campo="enlace" readonly rows="3" style="width:100%;box-sizing:border-box;resize:none;padding:8px;border-radius:8px;background:#06121a;color:#d4fff1;border:1px solid rgba(154,255,228,0.3);font:12px/1.3 ui-monospace,monospace"></textarea>
        <span data-campo="aviso" style="min-height:1.2em;color:#ffe9b0"></span>
      </div>
      <details data-campo="reparto" style="border:1px solid rgba(154,255,228,0.2);border-radius:10px;padding:8px 10px">
        <summary style="cursor:pointer;color:#ffe9b0">Reparto de voces: un enlace por aparato</summary>
        <p style="margin:6px 0;color:#8fb8ab">Cada aparato compone la canción entera pero solo deja sonar su voz. Nadie la oye completa: solo existe si están todos.</p>
        <div data-campo="voces" style="display:grid;gap:6px"></div>
      </details>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        <button type="button" data-accion="copiar" class="btn btn-small btn-primary">Copiar enlace</button>
        <button type="button" data-accion="compartir" class="btn btn-small">Compartir…</button>
        <a data-accion="correo" class="btn btn-small" href="#" style="text-decoration:none">Por correo</a>
        <a data-accion="whatsapp" class="btn btn-small" href="#" target="_blank" rel="noopener" style="text-decoration:none">WhatsApp</a>
        <a data-accion="telegram" class="btn btn-small" href="#" target="_blank" rel="noopener" style="text-decoration:none">Telegram</a>
        <a data-accion="abrir" class="btn btn-small" href="#" target="_blank" rel="noopener" style="text-decoration:none;margin-left:auto">Abrir aquí</a>
      </div>`;
    panel.appendChild(caja);
    const campo = (nombre) => caja.querySelector(`[data-campo="${nombre}"]`);
    const accion = (nombre) => caja.querySelector(`[data-accion="${nombre}"]`);
    const avisar = (texto) => { campo('aviso').textContent = texto; setTimeout(() => { if (campo('aviso').textContent === texto) campo('aviso').textContent = ''; }, 2500); };

    const leerConfig = () => {
      const cuandoMs = Date.parse(campo('hora').value);
      return { genero: campo('genero').value, numero: Number(campo('numero').value), cuandoMs: Number.isFinite(cuandoMs) ? cuandoMs : null };
    };
    const refrescarEnlace = () => {
      const cfg = leerConfig();
      if (!cfg.cuandoMs) { campo('enlace').value = ''; avisar('Pon una hora válida'); return null; }
      const url = enlaceDe(cfg);
      campo('enlace').value = url;
      const cuando = new Date(cfg.cuandoMs).toLocaleString(window.IdiomaRavero?.region || [], { weekday: 'short', hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' });
      const frase = campo('frase').value.trim();
      // La invitación viaja por correo o WhatsApp en el idioma de quien invita.
      const enSuIdioma = (frase) => window.IdiomaRavero?.t(frase) ?? frase;
      const texto = enSuIdioma(`Quedada en Ravero${frase ? ` «${frase}»` : ''}: ${nombreDeGenero(cfg.genero)}, canción nº ${cfg.numero}, el ${cuando}. Abre el enlace antes y pulsa «estoy listo»: arrancamos todos a la vez.`);
      accion('correo').href = `mailto:?subject=${encodeURIComponent(enSuIdioma('Quedada en Ravero'))}&body=${encodeURIComponent(texto + '\n\n' + url)}`;
      accion('whatsapp').href = `https://wa.me/?text=${encodeURIComponent(texto + '\n' + url)}`;
      accion('telegram').href = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(texto)}`;
      accion('abrir').href = url;
      const zonaVoces = campo('voces');
      zonaVoces.innerHTML = '';
      for (const voz of VOCES) {
        const fila = document.createElement('div'); fila.style.cssText = 'display:flex;gap:8px;align-items:center';
        const nombre = document.createElement('span'); nombre.textContent = NOMBRE_DE_VOZ[voz]; nombre.style.cssText = 'min-width:7.5em;text-transform:capitalize';
        const enlaceVoz = enlaceDe(Object.assign({}, cfg, { voz }));
        const copiarVoz = document.createElement('button'); copiarVoz.type = 'button'; copiarVoz.className = 'btn btn-small'; copiarVoz.textContent = 'copiar';
        copiarVoz.addEventListener('click', () => { try { navigator.clipboard.writeText(enlaceVoz).then(() => avisar(`Enlace de ${NOMBRE_DE_VOZ[voz]} copiado ✓`), () => avisar('No se pudo copiar')); } catch (e) { avisar('No se pudo copiar'); } });
        const abrirVoz = document.createElement('a'); abrirVoz.className = 'btn btn-small'; abrirVoz.textContent = 'abrir'; abrirVoz.href = enlaceVoz; abrirVoz.target = '_blank'; abrirVoz.rel = 'noopener'; abrirVoz.style.textDecoration = 'none';
        fila.append(nombre, copiarVoz, abrirVoz);
        zonaVoces.appendChild(fila);
      }
      if (cfg.cuandoMs < Date.now()) avisar('Esa hora ya pasó: quien abra el enlace arrancará al momento');
      return { url, texto };
    };
    ['genero', 'numero', 'hora'].forEach((n) => campo(n).addEventListener('input', refrescarEnlace));
    // LA FRASE ELIGE (tu-cancion.html hace lo mismo con la misma receta): «cumple de Ane» → género y nº
    // por hash, siempre los mismos. Tocar género o nº a mano después no borra la frase: el enlace manda.
    campo('frase').addEventListener('input', () => {
      const eleccion = window.CancionDeFrase && window.CancionDeFrase.cancionDe(campo('frase').value);
      if (!eleccion) return;
      const existe = Array.from(campo('genero').options).some((o) => o.value === eleccion.claveDeGenero);
      if (existe) campo('genero').value = eleccion.claveDeGenero;
      campo('numero').value = String(eleccion.numeroDeCancion);
      refrescarEnlace();
    });
    accion('azar').addEventListener('click', () => { campo('numero').value = String(1 + Math.floor(Math.random() * 99998)); refrescarEnlace(); });
    accion('cerrar').addEventListener('click', () => { panel.remove(); panel = null; });
    panel.addEventListener('click', (ev) => { if (ev.target === panel) { panel.remove(); panel = null; } });
    accion('copiar').addEventListener('click', () => {
      const r = refrescarEnlace(); if (!r) return;
      try { navigator.clipboard.writeText(r.url).then(() => avisar('Enlace copiado ✓'), () => avisar('No se pudo copiar: selecciónalo y copia a mano')); }
      catch (e) { avisar('No se pudo copiar: selecciónalo y copia a mano'); }
    });
    accion('compartir').addEventListener('click', () => {
      const r = refrescarEnlace(); if (!r) return;
      if (navigator.share) navigator.share({ title: 'Quedada en Ravero', text: r.texto, url: r.url }).catch(() => { /* cancelado */ });
      else avisar('Este navegador no comparte: usa copiar, correo, WhatsApp o Telegram');
    });
    document.body.appendChild(panel);
    refrescarEnlace();
    return panel;
  }

  // El botón de la cabecera del modo sencillo se pinta más tarde que este script: se escucha en el documento.
  document.addEventListener('click', (ev) => {
    const objetivo = ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('#smQuedada') : null;
    if (objetivo) { ev.preventDefault(); abrirPanel(); }
  });

  window.Quedada = {
    enlace,
    enlaceDe,
    abrirPanel,
    programar,
    estado: () => ({ horaAcordadaMs, desfaseServidorMs, precisionRelojMs, listo, arrancada, faltanMs: horaAcordadaMs ? horaAcordadaMs - ahoraCorregido() : null, temporizador: Boolean(temporizador), voces: vocesDeEsteAparato, cuentaDeVoz: Object.assign({}, cuentaDeVoz) }),
  };
  programar();
})();
