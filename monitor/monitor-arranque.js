/**
 * Monitor del motor — arranque: une datos, diagnóstico, río y taller, y los mandos.
 * URL: ?demo=1 arranca la demostración · ?escena=1 abre en modo Escena (solo el río) ·
 * ?vista=frecuencias abre el mapa de frecuencias · ?incrustado=1 la pantalla de Ravero Imagen (sin
 * botones ni paneles: solo la vista) · #rele=…&t=… entra por la sala del mando (otro aparato).
 */
(function () {
  'use strict';

  const parametros = new URLSearchParams(location.search);
  const elemento = (identificador) => document.getElementById(identificador);
  const TEXTOS_DE_CONEXION = {
    buscando: 'buscando Ravero…', viva: 'conectado a Ravero', demo: 'demostración', 'sin-canal': 'este navegador no puede hablar con Ravero',
  };

  function pintarConexion(estado) {
    const caja = elemento('conexion');
    caja.className = 'conexion' + (estado === 'viva' ? ' viva' : estado === 'demo' ? ' demo' : '');
    caja.querySelector('span').textContent = TEXTOS_DE_CONEXION[estado] || estado;
  }

  // Cada pulso: diagnóstico y, después, el estado se graba en la muestra del río para que la
  // cinta de esa pista quede pintada del color de lo que le pasaba en ese instante.
  function alPulso() {
    window.MonitorDiagnostico.evaluar();
    const { datos } = window.MonitorDatos;
    const ultimo = datos.pulsos[datos.pulsos.length - 1];
    if (ultimo) for (const [nombre, muestra] of Object.entries(ultimo.pistas)) {
      const ficha = datos.pistas.get(nombre);
      if (ficha) muestra.estado = ficha.estado;
    }
    elemento('rio').classList.toggle('sin-datos', !window.MonitorRio.hayCarriles() && !datos.cancion);
  }

  function alternarBoton(boton, activo) { boton.setAttribute('aria-pressed', activo ? 'true' : 'false'); }

  function fijarEscena(activa) {
    document.body.classList.toggle('escena', activa);
    window.MonitorRio.fijarEscena(activa);
    alternarBoton(elemento('btn-escena'), activa);
  }

  function fijarAprender(activo) {
    window.MonitorTaller.fijarAprender(activo);
    alternarBoton(elemento('btn-aprender'), activo);
  }

  function fijarFrecuencias(activa) {
    window.MonitorFrecuencias.fijar(activa);
    alternarBoton(elemento('btn-frecuencias'), activa);
    if (activa) window.MonitorTaller.cerrarFicha();
  }

  function alternarPausa() {
    alternarBoton(elemento('btn-pausa'), window.MonitorDatos.alternarPausa());
  }

  function iniciar() {
    window.MonitorRio.iniciar(elemento('lienzo'), { alTocarPista: (nombre) => window.MonitorTaller.abrirFicha(nombre) });
    window.MonitorTaller.iniciar();
    window.MonitorDatos.escuchar('pulso', alPulso);
    window.MonitorDatos.escuchar('conexion', pintarConexion);
    window.MonitorDatos.conectar();
    elemento('btn-demo').addEventListener('click', () => window.MonitorDemo.empezar());
    elemento('btn-escena').addEventListener('click', () => fijarEscena(!document.body.classList.contains('escena')));
    elemento('btn-aprender').addEventListener('click', () => fijarAprender(elemento('btn-aprender').getAttribute('aria-pressed') !== 'true'));
    elemento('btn-pausa').addEventListener('click', alternarPausa);
    elemento('btn-frecuencias').addEventListener('click', () => fijarFrecuencias(!window.MonitorFrecuencias.activa()));
    document.addEventListener('keydown', (evento) => {
      if (evento.target.closest('input,textarea')) return;
      if (evento.key === 'm' || evento.key === 'M') { evento.preventDefault(); window.MonitorTaller.abrirMarca(); return; }
      if (evento.key === 'h' || evento.key === 'H') { fijarFrecuencias(!window.MonitorFrecuencias.activa()); return; }
      if (/^[1-5]$/.test(evento.key)) { window.MonitorTaller.ponerNotaALaCancion(Number(evento.key)); return; }
      if (evento.key === 'e' || evento.key === 'E') fijarEscena(!document.body.classList.contains('escena'));
      else if (evento.key === 'a' || evento.key === 'A') elemento('btn-aprender').click();
      else if (evento.key === ' ') { evento.preventDefault(); alternarPausa(); }
      else if (evento.key === 'Escape') window.MonitorTaller.cerrarFicha();
      else if (evento.key === 'f' || evento.key === 'F') document.documentElement.requestFullscreen?.();
    });
    // Por la sala del mando la espera no es «abre otra pestaña»: es que Ravero aún no suena allí.
    if (/[#&]rele=/.test(location.hash)) {
      elemento('vacio-como').textContent = 'Conectando con la sala del mando. En cuanto Ravero suene con el Mando encendido, el motor aparece aquí.';
      elemento('vacio-demo').textContent = '';
    }
    if (parametros.get('incrustado') === '1') {
      document.body.classList.add('incrustado');
      fijarEscena(true);
      fijarAprender(false);
    }
    if (parametros.get('escena') === '1') fijarEscena(true);
    if (parametros.get('vista') === 'frecuencias') fijarFrecuencias(true);
    if (parametros.get('demo') === '1') window.MonitorDemo.empezar();
  }

  // Las fuentes del lienzo tienen que estar cargadas antes del primer trazo o el río sale en Arial.
  const fuentes = document.fonts ? Promise.all([document.fonts.load('12px Atkinson'), document.fonts.load('bold 12px Atkinson'), document.fonts.load('30px Unica')]) : Promise.resolve();
  fuentes.catch(() => null).then(iniciar);
})();
