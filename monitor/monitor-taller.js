/**
 * Monitor del motor — el taller: cabecera, «quién manda ahora», lo que falla, la explicación
 * de lo que acaba de pasar y la ficha de una pista. Todo DOM, refrescado a 2-4 Hz: el río es
 * lo único que se anima a 30 fps.
 */
(function () {
  'use strict';

  const { ROLES, PAPELES, ESTADOS, LECCIONES, nombreLegible, motivoLegible, BANDAS } = window.MonitorVocabulario;
  const ORDEN_DE_ROLES = ['director', 'autoridad', 'compositor', 'guardian', 'gobernador'];
  const ENCENDIDO_MS = 1800;

  const elemento = (identificador) => document.getElementById(identificador);
  const ultimoPorRol = new Map();
  const explicaciones = [];
  let aprender = true;
  let pistaAbierta = null;

  function escribirTexto(nodo, texto) { if (nodo && nodo.textContent !== texto) nodo.textContent = texto; }

  function pintarCabecera(cancion) {
    if (!cancion) return;
    escribirTexto(elemento('genero'), cancion.genero || 'ravero');
    escribirTexto(elemento('cara'), cancion.cara || '');
    escribirTexto(elemento('seccion'), cancion.seccion || cancion.fase || '—');
    escribirTexto(elemento('compas'), String((cancion.compas || 0) + 1));
    escribirTexto(elemento('bpm'), cancion.bpm ? String(Math.round(cancion.bpm)) : '—');
    escribirTexto(elemento('tono'), cancion.tonica ? `${cancion.tonica} ${cancion.escala || ''}`.trim() : '—');
    escribirTexto(elemento('acorde'), cancion.acorde || '—');
    const barra = elemento('energia');
    if (barra) barra.style.width = Number.isFinite(cancion.energia) ? `${Math.round(Math.max(0, Math.min(1, cancion.energia)) * 100)}%` : '0%';
  }

  function construirCadena() {
    const cadena = elemento('cadena');
    cadena.innerHTML = '';
    for (const clave of ORDEN_DE_ROLES) {
      const fila = document.createElement('div');
      fila.className = 'eslabon'; fila.dataset.rol = clave;
      fila.title = ROLES[clave].explica;
      fila.innerHTML = `<span class="rol" style="color:${ROLES[clave].color}">${ROLES[clave].nombre}</span><span class="quien">—</span><span class="que"></span>`;
      cadena.appendChild(fila);
    }
  }

  function rolDeEvento(evento) {
    if (evento.tipo === 'decision') return evento.rol;
    if (evento.tipo === 'escrita' || evento.tipo === 'capa') return 'compositor';
    if (evento.tipo === 'fader' && !evento.usuario) return 'gobernador';
    if (evento.tipo === 'caida' && /poda|pool|densidad/.test(evento.motivo)) return 'guardian';
    return null;
  }

  function resumenDeEvento(evento) {
    if (evento.tipo === 'escrita') return evento.notas > 0 ? `${evento.notas} notas para ${nombreLegible(evento.pista)}` : `calla ${nombreLegible(evento.pista)}`;
    if (evento.tipo === 'capa') return `${evento.eventos} notas de adorno`;
    if (evento.tipo === 'fader') return `${evento.despues > evento.antes ? 'sube' : 'baja'} ${nombreLegible(evento.pista)}`;
    if (evento.tipo === 'caida') return `${nombreLegible(evento.pista)}: ${motivoLegible(evento.motivo)}`;
    return evento.que || '';
  }

  function quienDeEvento(evento) {
    if (evento.tipo === 'caida') return evento.motivo === 'densidad-turno' ? 'Gobernador de densidad' : 'Protección de voces';
    return evento.quien || '?';
  }

  function recibirEventos(lista) {
    for (const evento of lista) {
      const rol = rolDeEvento(evento);
      if (rol) ultimoPorRol.set(rol, { evento, ms: Date.now() });
      const leccion = leccionDe(evento);
      if (leccion) { explicaciones.push({ texto: leccion, rol: rol || 'director', ms: Date.now() }); if (explicaciones.length > 40) explicaciones.shift(); }
    }
  }

  // Solo lo que merece una frase: las notas y los golpes son el río, no la explicación.
  function leccionDe(evento) {
    if (evento.tipo === 'escrita') {
      if (window.MonitorDiagnostico.esPisotonDeVerdad(evento)) return LECCIONES.pisada(evento);
      return evento.notas > 0 ? LECCIONES.escrita(evento) : LECCIONES.escritaMuda(evento);
    }
    // El acorde cambia cada compás: se ve en el cielo, explicarlo cada vez taparía lo importante.
    if (evento.tipo === 'decision') return /^acorde /.test(evento.que || '') ? null : LECCIONES.decision(evento);
    if (evento.tipo === 'fader' && !evento.usuario) return LECCIONES.fader(evento);
    if (evento.tipo === 'capa') return LECCIONES.capa(evento);
    return null;
  }

  function pintarCadena() {
    const ahoraMs = Date.now();
    for (const fila of document.querySelectorAll('.eslabon')) {
      const ultimo = ultimoPorRol.get(fila.dataset.rol);
      if (!ultimo) continue;
      escribirTexto(fila.querySelector('.quien'), quienDeEvento(ultimo.evento));
      escribirTexto(fila.querySelector('.que'), resumenDeEvento(ultimo.evento));
      fila.classList.toggle('encendido', ahoraMs - ultimo.ms < ENCENDIDO_MS);
    }
  }

  function pintarExplicacion() {
    const contenedor = elemento('explica');
    escribirTexto(elemento('titulo-explica'), aprender ? 'Qué está pasando' : 'Últimas decisiones');
    const ultimas = explicaciones.slice(aprender ? -3 : -6).reverse();
    const html = ultimas.map((explicacion) => aprender
      ? `<p><span class="clave" style="color:${(ROLES[explicacion.rol] || ROLES.director).color}">${(ROLES[explicacion.rol] || ROLES.director).nombre}.</span> ${escapar(explicacion.texto)}</p>`
      : `<p>${escapar(explicacion.texto.split('. ')[0])}</p>`).join('');
    if (contenedor.dataset.ultimo !== html) { contenedor.innerHTML = html || '<p>Las decisiones del motor aparecerán aquí, explicadas.</p>'; contenedor.dataset.ultimo = html; }
  }

  function escapar(texto) {
    return String(texto).replace(/[&<>"]/g, (caracter) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[caracter]));
  }

  function pintarHallazgos() {
    const contenedor = elemento('lista-hallazgos');
    const lista = window.MonitorDiagnostico.lista().slice(0, 40);
    if (!lista.length) return;
    const ahoraMs = Date.now();
    const html = lista.map((hallazgo) => `<div class="hallazgo${ahoraMs - hallazgo.ultimoMs < 3000 ? ' vivo' : ''}" data-tipo="${hallazgo.tipo}" data-pista="${escapar(hallazgo.pista)}" tabindex="0">
        <span class="cuenta">${hallazgo.veces}× · c.${(hallazgo.ultimoCompas || 0) + 1}</span>
        <div class="titulo">${escapar(hallazgo.titulo)}</div>
        <div class="detalle">${escapar(hallazgo.detalle)}${hallazgo.secciones.size ? ` En ${escapar([...hallazgo.secciones].join(', '))}.` : ''}</div>
      </div>`).join('');
    if (contenedor.dataset.ultimo !== html) { contenedor.innerHTML = html; contenedor.dataset.ultimo = html; }
  }

  function abrirFicha(nombre) {
    pistaAbierta = nombre;
    window.MonitorRio.resaltar(nombre);
    pintarFicha();
  }

  function cerrarFicha() {
    pistaAbierta = null;
    window.MonitorRio.resaltar(null);
    elemento('ficha').classList.remove('abierta');
  }

  function pintarFicha() {
    const ficha = pistaAbierta && window.MonitorDatos.datos.pistas.get(pistaAbierta);
    const panel = elemento('ficha');
    if (!ficha) { panel.classList.remove('abierta'); return; }
    const estado = ESTADOS[ficha.estado] || ESTADOS.calla;
    const autores = [...ficha.autoresVistos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const caidas = [...ficha.caidasPorMotivo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const bandas = Array.isArray(ficha.bandas) ? ficha.bandas.map((valor, indice) => `${BANDAS[indice]} ${valor > -100 ? valor.toFixed(0) : '—'}`).join(' · ') : '—';
    const fader = Number.isFinite(ficha.fader) ? `${ficha.fader.toFixed(2)} (${ficha.fader > 0 ? (20 * Math.log10(ficha.fader)).toFixed(1) : '−∞'} dB)` : '—';
    panel.innerHTML = `<button class="cerrar" aria-label="Cerrar">×</button>
      <h4 style="color:${ficha.familia.color}">${escapar(nombreLegible(ficha.nombre))} <small style="color:var(--tenue);font-weight:400">${escapar(ficha.nombre)}</small></h4>
      <div style="color:${estado.color}">${escapar(estado.nombre)}${ficha.motivo ? ': ' + escapar(ficha.motivo) : ''}</div>
      <dl>
        <dt>Papel</dt><dd>${escapar(PAPELES[ficha.papel] || 'sin papel del director')}</dd>
        <dt>Escribe</dt><dd>${escapar(ficha.autor || '—')}</dd>
        <dt>Nivel</dt><dd>${!Number.isFinite(ficha.nivel) ? 'sin medida: suena directa al bus de batería' : ficha.nivel > -100 ? ficha.nivel.toFixed(1) + ' dBFS' : 'silencio'}</dd>
        <dt>Fader</dt><dd>${fader}</dd>
        <dt>Bandas</dt><dd>${bandas}</dd>
        <dt>Registro</dt><dd>${Number.isFinite(ficha.grave) ? `${ficha.grave}–${ficha.agudo} (MIDI)` : '—'}</dd>
        <dt>Notas</dt><dd>${ficha.notasTotales} sonadas desde que se abrió el monitor</dd>
        ${ficha.silencioIntencional ? `<dt>Silencio</dt><dd>${escapar(ficha.silencioIntencional)}</dd>` : ''}
      </dl>
      ${autores.length ? `<p style="margin:10px 0 0;color:var(--tenue);font-size:13px">Quién la ha escrito</p><ul>${autores.map(([quien, veces]) => `<li>${escapar(quien)} · ${veces}×</li>`).join('')}</ul>` : ''}
      ${caidas.length ? `<p style="margin:10px 0 0;color:var(--tenue);font-size:13px">Notas que no llegaron</p><ul>${caidas.map(([motivo, veces]) => `<li>${escapar(motivoLegible(motivo))} · ${veces}</li>`).join('')}</ul>` : ''}`;
    panel.classList.add('abierta');
    panel.querySelector('.cerrar').addEventListener('click', cerrarFicha);
  }

  // «Otra pantalla»: el QR del enlace que manda Ravero (sala del mando + llave de pantalla).
  function pintarOtraPantalla() {
    const panel = elemento('otra');
    const { datos } = window.MonitorDatos;
    const enlace = datos.enlaceParaOtraPantalla;
    const remoto = /[#&]rele=/.test(location.hash);
    let cuerpo;
    if (remoto) {
      cuerpo = '<p>Este monitor ya está en otra pantalla, conectado por la sala del mando.</p>';
    } else if (!enlace) {
      cuerpo = '<p>Para verlo en otro aparato, enciende el <b>Mando</b> en Ravero (que abra su sala en la nube) y vuelve aquí: saldrá el código.</p>';
    } else {
      let qr = '';
      if (typeof window.qrcode === 'function') {
        const codigo = window.qrcode(0, 'M');
        codigo.addData(enlace.url); codigo.make();
        qr = `<div class="qr">${codigo.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>`;
      }
      cuerpo = `${qr}<p>Escanéalo con el móvil o ábrelo en la tele. Solo mira: no toca la música.</p>
        ${enlace.local ? '<p class="aviso">Ravero está abierto como «localhost»: otro aparato no llega a esa dirección. Ábrelo por la IP de la red (o desde la web publicada) y el código servirá.</p>' : ''}
        <input readonly value="${escapar(enlace.url)}" aria-label="Enlace del monitor">`;
    }
    panel.innerHTML = `<button class="cerrar" aria-label="Cerrar" style="position:absolute;right:10px;top:8px;background:none;border:0;font-size:22px;cursor:pointer;color:var(--tenue)">×</button><h4>Otra pantalla</h4>${cuerpo}`;
    panel.querySelector('.cerrar').addEventListener('click', () => alternarOtraPantalla(false));
    const campo = panel.querySelector('input');
    if (campo) campo.addEventListener('focus', () => campo.select());
  }

  function alternarOtraPantalla(abrir) {
    const panel = elemento('otra');
    const abierta = typeof abrir === 'boolean' ? abrir : !panel.classList.contains('abierta');
    if (abierta) pintarOtraPantalla();
    panel.classList.toggle('abierta', abierta);
    elemento('btn-otra').setAttribute('aria-expanded', abierta ? 'true' : 'false');
  }

  // ── «Marcar aquí» ─────────────────────────────────────────────────────────────────────────
  // El instante se fija al PULSAR (lo que se oyó), no al guardar: escribir la nota lleva segundos.
  const SEGUNDOS_DE_LA_MARCA = 60;
  let instanteDeLaMarca = null;
  let cancionDeLaMarca = null;

  function abrirMarca() {
    instanteDeLaMarca = window.MonitorDatos.ahora();
    cancionDeLaMarca = Object.assign({}, window.MonitorDatos.datos.cancion);
    elemento('resultado-marca').textContent = '';
    elemento('marca').classList.add('abierta');
    elemento('nota-marca').value = '';
    elemento('nota-marca').focus();
  }

  function cerrarMarca() {
    elemento('marca').classList.remove('abierta');
    instanteDeLaMarca = null;
  }

  function construirMarca(nota, instante) {
    const { datos } = window.MonitorDatos;
    const desde = instante - SEGUNDOS_DE_LA_MARCA;
    const ahoraMs = Date.now();
    const informe = window.MonitorDiagnostico.informe();
    const relativo = (local) => Math.round((local - instante) * 100) / 100;
    return {
      tipo: 'marca',
      fecha: new Date().toISOString(),
      nota,
      segundosAntes: SEGUNDOS_DE_LA_MARCA,
      origen: datos.origen,
      cancion: cancionDeLaMarca || datos.cancion,   // la del momento de PULSAR
      // Lo que el monitor estaba acusando en ese minuto (no la sesión entera).
      hallazgos: informe.hallazgos.filter((hallazgo) => ahoraMs - hallazgo.ultimoMs < SEGUNDOS_DE_LA_MARCA * 1000),
      pistas: informe.pistas,
      // Tiempos en segundos respecto a la marca: −12,5 = doce segundos y medio antes de pulsar.
      eventos: datos.eventos.filter((evento) => evento.local >= desde && evento.local <= instante + 1)
        .map((evento) => Object.assign({}, evento, { s: relativo(evento.local), local: undefined })),
      pulsos: datos.pulsos.filter((pulso) => pulso.local >= desde && pulso.local <= instante + 1)
        .map((pulso) => ({ s: relativo(pulso.local), pistas: pulso.pistas })),
    };
  }

  async function guardarMarca(evento) {
    if (evento) evento.preventDefault();
    if (instanteDeLaMarca === null) return;
    const nota = elemento('nota-marca').value.trim();
    const instante = instanteDeLaMarca;
    window.MonitorDatos.datos.marcas.push({ local: instante, nota });
    const marca = construirMarca(nota, instante);
    const guardada = await enviarAlServidor(marca, `marca-${marca.fecha.replace(/[:.]/g, '-')}.json`);
    elemento('resultado-marca').textContent = guardada ? 'Guardada en reports/monitor. Claude la puede leer.' : 'Descargada (sin servidor de desarrollo detrás).';
    setTimeout(cerrarMarca, 1600);
  }

  // ── «¿Te llega?» — la nota de la CANCIÓN entera (2026-10-15) ──────────────────────────────────
  // El ✓/✗ de escucha.html juzga un cambio; esto juzga la canción: lo que de verdad se busca es que llegue y emocione,
  // y sin una nota por canción no hay forma de saber qué combinaciones (género, cara, forma, idea) lo consiguen.
  // Se guarda con la identidad de la canción (género, cara, nº y semilla de sesión) para poder volver a oírla.
  // Pulsar otra nota en la misma canción la corrige (cuenta la última). Lo resume `npm run notas`.
  let cancionPuntuada = null;

  function claveDeCancion(cancion) {
    return cancion ? `${cancion.genero}|${cancion.cara}|${cancion.cancion}|${cancion.semilla}` : null;
  }

  function pintarNotaPuesta(nota) {
    for (const boton of document.querySelectorAll('#nota-cancion button')) {
      boton.classList.toggle('puesta', Number(boton.dataset.nota) === nota);
    }
  }

  async function ponerNotaALaCancion(nota) {
    const cancion = window.MonitorDatos.datos.cancion;
    if (!cancion || !cancion.genero) return;
    cancionPuntuada = claveDeCancion(cancion);
    pintarNotaPuesta(nota);
    const valoracion = { tipo: 'nota-de-cancion', fecha: new Date().toISOString(), nota, cancion: Object.assign({}, cancion), hallazgos: [] };
    await enviarAlServidor(valoracion, `nota-${valoracion.fecha.replace(/[:.]/g, '-')}.json`);
  }

  // Al cambiar de canción se apaga la nota puesta: la siguiente aún no tiene.
  function vigilarCambioDeCancion(cancion) {
    if (cancionPuntuada && claveDeCancion(cancion) !== cancionPuntuada) { cancionPuntuada = null; pintarNotaPuesta(0); }
  }

  // Con el servidor de desarrollo detrás, a reports/monitor/; si no, se descarga.
  async function enviarAlServidor(contenido, nombreDeDescarga) {
    const texto = JSON.stringify(contenido, null, 1);
    try {
      const respuesta = await fetch('/__dev/monitor-informe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: texto });
      if (respuesta.ok) return true;
    } catch (error) { /* sin servidor de desarrollo: se descarga abajo */ }
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    enlace.download = nombreDeDescarga; enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);
    return false;
  }

  async function guardarInforme() {
    const informe = window.MonitorDiagnostico.informe();
    const texto = JSON.stringify(informe, null, 2);
    const nombre = `monitor-${informe.fecha.replace(/[:.]/g, '-')}.json`;
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    enlace.download = nombre; enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 4000);
    // Con el servidor de desarrollo detrás, el informe queda también en reports/monitor/ para que
    // la siguiente sesión lo lea sin pasar por Descargas.
    try {
      const respuesta = await fetch('/__dev/monitor-informe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: texto });
      elemento('btn-guardar').textContent = respuesta.ok ? 'Guardado en reports/monitor' : 'Descargado';
    } catch (error) { elemento('btn-guardar').textContent = 'Descargado'; }
    setTimeout(() => { elemento('btn-guardar').textContent = 'Guardar informe'; }, 4000);
  }

  function iniciar() {
    construirCadena();
    window.MonitorDatos.escuchar('pulso', (mensaje) => { pintarCabecera(mensaje.cancion); vigilarCambioDeCancion(mensaje.cancion); });
    elemento('nota-cancion').addEventListener('click', (evento) => {
      const boton = evento.target.closest('button[data-nota]');
      if (boton) ponerNotaALaCancion(Number(boton.dataset.nota));
    });
    window.MonitorDatos.escuchar('eventos', recibirEventos);
    elemento('lista-hallazgos').addEventListener('click', (evento) => {
      const tarjeta = evento.target.closest('.hallazgo');
      if (tarjeta) abrirFicha(tarjeta.dataset.pista);
    });
    elemento('btn-guardar').addEventListener('click', guardarInforme);
    elemento('btn-otra').addEventListener('click', () => alternarOtraPantalla());
    elemento('btn-marcar').addEventListener('click', abrirMarca);
    elemento('marca').addEventListener('submit', guardarMarca);
    elemento('btn-cancelar-marca').addEventListener('click', cerrarMarca);
    // Enter guarda, Mayúsculas+Enter salta de línea, Esc cancela.
    elemento('nota-marca').addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter' && !evento.shiftKey) guardarMarca(evento);
      else if (evento.key === 'Escape') { evento.stopPropagation(); cerrarMarca(); }
    });
    // Si el enlace llega (o cambia) con el panel abierto, se repinta.
    window.MonitorDatos.escuchar('conexion', () => { if (elemento('otra').classList.contains('abierta')) pintarOtraPantalla(); });
    setInterval(() => { pintarCadena(); pintarExplicacion(); if (pistaAbierta) pintarFicha(); }, 400);
    setInterval(pintarHallazgos, 700);
  }

  window.MonitorTaller = {
    iniciar, abrirFicha, cerrarFicha, abrirMarca, ponerNotaALaCancion,
    fijarAprender: (activo) => { aprender = !!activo; },
  };
})();
