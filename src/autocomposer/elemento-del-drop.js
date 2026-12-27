/**
 * EL ELEMENTO DEL DROP — lo que el pico de hard techno trae y antes no estaba (2026-11-22).
 * ============================================================================
 * El usuario: «los peak se parecen todos mucho». Medido en dos canciones enteras (hipnótico y schranz, semilla 7):
 * en el pico sonaban EXACTAMENTE las mismas pistas que en el groove —bombo, rumble, stab, cama, chapa, palmada— y solo
 * se añadía algún golpe de caja. Hard techno tiene tres voces encima del bombo (bajo, stab, cama), así que las once
 * cartas de pico de la baraja apenas tienen qué repartir. En una pista real el drop trae ALGO que no había sonado.
 *
 * Cada canción saca uno de tres elementos (sorteo estable por canción) y suena en TODOS sus picos, desde el primer
 * compás del drop:
 *   timbre     el stab suena en el pico con un banco que la cara no usa en ningún otro sitio (ni declarado ni hermano):
 *              el 303, el hoover, el gruñido, el stab ácido o el golpe oscuro de FM. Va por el mismo camino que la voz
 *              invitada y el timbre de una vez (PlanDeCancion.bancoInvitadoEn).
 *   figura     el stab cambia de figura al entrar el drop: empujada, galope o síncopa doble, la que no sea la
 *              de su cara (HypnoStab la pregunta al escribir el clip del pico).
 *   chapa      el charles pasa a semicorcheas con el contratiempo arriba y crece en cada frase de cuatro (schedule-note
 *              lo pregunta por golpe, mismo contrato que BarajaDeBuilds.golpe).
 * «descontrol» no lo lleva: su pico ya es el caos, y un elemento encima taparía los golpes.
 *
 * Namespace único: window.ElementoDelDrop. Diagnóstico: window.ElementoDelDrop.ultimo (lo que sacó la última canción).
 */
(function () {
  'use strict';

  const GENERO = 'hardtechno';
  const TIPOS = ['timbre', 'figura', 'chapa'];
  const TIMBRES_DEL_DROP = ['acid', 'hoover', 'wt-growl', 'acid-stab', 'fm-golpe-oscuro', 'distorted'];
  const FIGURAS_DEL_DROP = [
    // Nada de corcheas seguidas (8 golpes): medido 11-22, un stab tan denso se vaciaba entero en el pico. Seis como mucho.
    { nombre: 'empujada', pasos: [0, 3, 6, 8, 11, 14], dur: 1 },
    { nombre: 'galope', pasos: [2, 4, 6, 10, 12, 14], dur: 1 },
    { nombre: 'sincopa', pasos: [2, 3, 6, 10, 11, 14], dur: 1 },
  ];
  const CARAS_SIN_ELEMENTO = /^(descontrol)$/;
  const FASES_DE_PICO = /^(peak|drop|final)$/;
  let ultimo = null;

  function sorteo(clave, modulo) {
    return window.Semillas ? window.Semillas.indiceEstable(clave, modulo) : 0;
  }

  /** Lo llama plan-de-cancion al construir: { tipo, ventanas, track, tracks, banco?, figura? } o null. */
  function elegir({ genero, receta, cancion, segmentos }) {
    ultimo = null;
    const nombreDeCara = String((receta && receta.name) || '');
    if (String(genero || '').toLowerCase() !== GENERO || CARAS_SIN_ELEMENTO.test(nombreDeCara)) return null;
    const picos = (segmentos || []).filter((segmento) => FASES_DE_PICO.test(segmento.key));
    if (!picos.length) return null;
    const tipo = TIPOS[sorteo(`${genero}|elemento-del-drop|${cancion}`, TIPOS.length)];
    const ventanas = picos.map((pico) => [pico.desde, pico.hasta]);
    const elemento = { tipo, ventanas, track: 'instrument', tracks: ['instrument'], cara: nombreDeCara };
    if (tipo === 'timbre') {
      const deLaCara = new Set([((receta && receta.bancos) || {}).instrument, ...((((receta && receta.hermanos) || {}).instrument) || [])].filter(Boolean));
      const libres = TIMBRES_DEL_DROP.filter((banco) => !deLaCara.has(banco));
      if (!libres.length) return null;
      elemento.banco = libres[sorteo(`${genero}|timbre-del-drop|${cancion}`, libres.length)];
    }
    if (tipo === 'figura') {
      const golpeDeLaCara = JSON.stringify(((receta && receta.golpe) || {}).pasos || []);
      const otras = FIGURAS_DEL_DROP.filter((figura) => JSON.stringify(figura.pasos) !== golpeDeLaCara);
      elemento.figura = otras[sorteo(`${genero}|figura-del-drop|${cancion}`, otras.length)];
    }
    ultimo = elemento;
    return elemento;
  }

  function enUnaVentana(elemento, compas) {
    return Boolean(elemento && elemento.ventanas.some(([desde, hasta]) => compas >= desde && compas <= hasta));
  }
  function elementoDelPlan() {
    const plan = window.PlanDeCancion?.actual?.();
    return plan && plan.elementoDelDrop ? plan.elementoDelDrop : null;
  }

  /** El banco del drop para (pista, compás en el reloj musical), o null. Lo consulta PlanDeCancion.bancoInvitadoEn. */
  function bancoEn(elemento, pista, compasMusical) {
    if (!elemento || elemento.tipo !== 'timbre' || !elemento.tracks.includes(pista)) return null;
    return enUnaVentana(elemento, compasMusical) ? elemento.banco : null;
  }

  /** La figura del stab en el pico (HypnoStab, al escribir un clip en fase de pico), o null. */
  function figuraDelPico() {
    const elemento = elementoDelPlan();
    return elemento && elemento.tipo === 'figura' ? elemento.figura : null;
  }

  /** La chapa rodante del pico: false calla, { fuerza } suena, null deja el patrón. */
  function golpe(pista, paso, pasoAbsoluto) {
    if (!/^(hihat|hat)/.test(String(pista || '').toLowerCase())) return null;
    const estado = window.state || {};
    if (String(estado.autoComposerGenre || '').toLowerCase() !== GENERO || estado.__gestoHipnotico) return null;
    const elemento = elementoDelPlan();
    if (!elemento || elemento.tipo !== 'chapa') return null;
    const pasosPorCompas = window.STEPS || 16;
    const compas = Math.floor(Number(pasoAbsoluto) / pasosPorCompas);
    const pico = window.BarajaDeBuilds?.limitesDelPico?.(compas);
    if (!pico || pico.quedan <= 1) return null;
    const pasoDelCompas = Math.round(Number(paso) || 0);
    const enLaFrase = pico.dentro % 4;
    // Las impares a 0,45: a 0,32 no llegaban a sonar (medido 11-22: el charles se quedaba en corcheas).
    const base = pasoDelCompas % 4 === 2 ? 0.9 : (pasoDelCompas % 2 === 0 ? 0.6 : 0.45);
    return { fuerza: Math.min(1, base * (0.85 + 0.05 * enLaFrase)) };
  }

  window.ElementoDelDrop = { elegir, bancoEn, figuraDelPico, golpe, TIMBRES_DEL_DROP, FIGURAS_DEL_DROP, get ultimo() { return ultimo; } };
})();
