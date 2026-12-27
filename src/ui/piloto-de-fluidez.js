/**
 * PILOTO DE FLUIDEZ — en Ravero, un punto que dice si el motor compone a pleno o está aligerando (2026-11-03).
 * ================================================================================================
 * El usuario: «¿hay algo que indique cuándo está componiendo a máximo rendimiento o no?». Lo había, pero
 * escondido (consola, ?diagnostico=1, la barra de estado del modo Pro, que bajo Ravero no se ve).
 *
 *   🟢 a pleno       nada aligerado; dice cuánto margen lleva el planificador (colchón adaptativo).
 *   🟡 aligerando    alivio de DSP, vigía en algún peldaño, protección prestada o el planificador justo.
 *                    La composición sigue entera desde el plan de fluidez 2.2: lo que se ahorra es sonido.
 *   🔴 cortes        el vigía ha visto en los últimos segundos que el audio no llega a tiempo.
 *
 * Al pasar el ratón (o tocarlo en el móvil) dice por qué y, si hay protección prestada, cuánto le falta.
 * Solo lee estados que ya existen; no mide nada por su cuenta. Se monta solo; para la consola: window.__PilotoDeFluidez.diagnostico().
 */
(function () {
  'use strict';

  const CADA_MS = 2000;
  // Segundos sin cortes para dejar el rojo: los mismos que el vigía tarda en llenar su ventana de juicio.
  const SEGUNDOS_DE_ROJO_TRAS_UN_CORTE = 10;
  const LAG_JUSTO_MS = 18;   // el umbral de «presión alta» del guardián del AutoDJ en escritorio

  let punto = null;
  let rotulo = null;
  let temporizador = null;

  function leerGlobal(lector, porDefecto) {
    try { return lector(); } catch (_e) { return porDefecto; }
  }

  function diagnostico() {
    const vigia = leerGlobal(() => window.VigiaDeFluidez?.estado?.(), null);
    const alivio = leerGlobal(() => window.AlivioDeCarga?.estado?.(), null);
    const prestado = leerGlobal(() => window.CongeladoPrestado?.estado?.(), null);
    const colchon = leerGlobal(() => window.ColchonAdaptativo?.estado?.(), null);
    // Estas dos son `let` del ámbito global de app.js, no propiedades de window.
    // eslint-disable-next-line no-undef
    const lagMs = leerGlobal(() => Number(performanceMonitorSchedulerLagEma) || 0, 0);
    // eslint-disable-next-line no-undef
    const estresDeAudio = leerGlobal(() => audioStressProtectionActive === true, false);

    const corteReciente = vigia && vigia.segundosConCortes > 0 && vigia.segundosEnCalma < SEGUNDOS_DE_ROJO_TRAS_UN_CORTE;
    // Rojo solo si los cortes se repiten (el vigía ya ha subido): un tirón suelto de 20 ms en una hora es ámbar
    // (11-03, el usuario veía rojo por un único corte de 22 ms en 106 s).
    if (corteReciente && vigia.nivel > 0) {
      return { color: 'rojo', texto: `Cortes de audio: el sonido no llega a tiempo (aligerando ${vigia.nivel}/${vigia.nivelMaximo || 4}).` };
    }
    const motivos = [];
    if (corteReciente) motivos.push(`un corte suelto de audio hace ${vigia.segundosEnCalma} s`);
    if (vigia && vigia.nivel > 0) motivos.push(`vigía en el peldaño ${vigia.nivel}/${vigia.nivelMaximo || 4}`);
    if (alivio && alivio.aliviado) motivos.push('efectos caros en pausa');
    if (prestado && prestado.prestado) {
      const quedan = Math.max(0, (Number(prestado.compasesParaVolver) || 24) - (Number(prestado.compasesLimpios) || 0));
      motivos.push(`protección por ${prestado.motivos.join(' y ')} (vuelve en ~${quedan} compases sin atasco)`);
    } else if (estresDeAudio) {
      motivos.push('protección de audio');
    }
    if (lagMs > LAG_JUSTO_MS) motivos.push(`el planificador va justo (${Math.round(lagMs)} ms)`);
    if (motivos.length) {
      return { color: 'ambar', texto: `Aligerando o vigilando el sonido, la composición sigue entera: ${motivos.join(' · ')}.` };
    }
    const margen = colchon && colchon.colchonS > 0 ? ` · margen extra ${colchon.colchonS.toFixed(1)} s` : '';
    return { color: 'verde', texto: `A pleno rendimiento${margen}.` };
  }

  const COLORES = { verde: 'var(--rv-verde, #7fdca0)', ambar: 'var(--rv-ambar, #ffc46b)', rojo: 'var(--rv-rojo, #ff7b7b)' };

  function pintar() {
    if (!punto) return;
    const enRavero = document.body.classList.contains('sm-active');
    const sonando = window.state && window.state.playing === true;
    punto.style.display = enRavero && sonando ? 'flex' : 'none';
    if (!enRavero || !sonando) return;
    const { color, texto } = diagnostico();
    punto.dataset.estado = color;
    punto.firstChild.style.background = COLORES[color];
    punto.firstChild.style.boxShadow = color === 'verde' ? 'none' : `0 0 8px ${COLORES[color]}`;
    punto.title = texto;
    rotulo.textContent = texto;
  }

  function montar() {
    if (punto || !document.body) return;
    punto = document.createElement('div');
    punto.id = 'pilotoDeFluidez';
    // sm-flota-encima: lo único fuera de #simpleMode que Ravero deja ver (simple-mode.js).
    punto.className = 'sm-flota-encima';
    punto.setAttribute('role', 'status');
    punto.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483000;display:none;align-items:center;gap:8px;'
      + 'cursor:pointer;font:12px var(--rv-cuerpo, sans-serif);color:var(--rv-espuma, #e9fff7);';
    const luz = document.createElement('span');
    luz.style.cssText = 'width:10px;height:10px;border-radius:50%;flex:none;transition:background .4s,box-shadow .4s;';
    rotulo = document.createElement('span');
    rotulo.style.cssText = 'display:none;max-width:min(70vw,420px);padding:4px 8px;border-radius:8px;'
      + 'background:var(--rv-panel, #0a2028);border:1px solid var(--rv-linea-fuerte, rgba(154,255,228,.32));';
    punto.append(luz, rotulo);
    // Tocar (o hacer clic) enseña el porqué: en el móvil no hay ratón que pase por encima.
    punto.addEventListener('click', () => { rotulo.style.display = rotulo.style.display === 'none' ? 'inline' : 'none'; });
    document.body.appendChild(punto);
    pintar();
    temporizador = setInterval(pintar, CADA_MS);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
  else montar();

  window.__PilotoDeFluidez = { diagnostico, pintar, parar: () => { if (temporizador) clearInterval(temporizador); temporizador = null; } };
})();
