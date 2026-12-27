/**
 * EL SOLO DE BATERÍA (2026-11-05, el usuario: «un batería de verdad sabe cuándo reventar, cuándo respirar y cuándo
 * lucirse; sus solos son variados y emocionantes»). Hasta hoy el solo —el break «solo-de-bateria» de la banda y los
 * cuatros de jazz— era UN compás fijo (REPERTORIO_DE_PUENTES['solo-de-bateria']) para todos los géneros y canciones.
 *
 * Un solo tiene arco, no compás: EXPONE un motivo con aire, lo DESARROLLA llevándolo por los toms y desplazando los
 * acentos, ESCALA (semicorcheas lineales, crescendo, bajada por los toms) y REMATA el compás que devuelve a la banda.
 * El motivo es de la canción —vuelve, transformado, en cada compás y en cada turno— y el sabor, de la familia: jazz en
 * caja y toms con el pie del charles, metal con doble bombo en la escalada, funk lineal con fantasmas, latino con el
 * macho del timbal. Todo sale de (género, canción, turno, compás): la misma canción solea igual.
 *
 * Devuelve un patrón de BandComposer con `_solo: true` (el groove aprendido no lo reescribe) y `tomVelocity` (los toms
 * con su fuerza; antes iban todos a 0,9).
 */
(function () {
  'use strict';

  const PASOS = 16;

  // Células del motivo (1 = golpe), de 4 a 8 pasos: la frase que el batería presenta y luego trabaja.
  const CELULAS = [
    [1, 0, 1, 1],
    [1, 0, 0, 1, 0, 0, 1, 0],            // 3-3-2: el tresillo largo
    [1, 1, 0, 1],
    [1, 0, 1, 0, 1, 1, 0, 0],
    [1, 0, 0, 1, 1, 0, 1, 0],
    [1, 1, 0, 1, 0, 1, 0, 0],
  ];
  const BAJADAS = [['high', 'high', 'mid', 'mid', 'low', 'low'], ['high', 'mid', 'low'], ['high', 'mid', 'high', 'low']];

  const FAMILIAS = {
    jazz: { bombo: 'pluma', pieDelCharles: true, fantasmas: 0.55, techo: 0.85, dobleBombo: false, timbal: false },
    metal: { bombo: 'doble', pieDelCharles: false, fantasmas: 0.1, techo: 1, dobleBombo: true, timbal: false },
    funk: { bombo: 'sincopado', pieDelCharles: true, fantasmas: 0.7, techo: 0.95, dobleBombo: false, timbal: false },
    latino: { bombo: 'sincopado', pieDelCharles: false, fantasmas: 0.3, techo: 0.95, dobleBombo: false, timbal: true },
    rock: { bombo: 'sincopado', pieDelCharles: false, fantasmas: 0.25, techo: 1, dobleBombo: false, timbal: false },
  };
  function familiaDe(genero) {
    const nombre = String(genero || '').toLowerCase();
    if (/^(jazz|bossanova|bossa|gypsyswing|blues)$/.test(nombre)) return FAMILIAS.jazz;
    if (/^(metal|hardcore|punk|crossover)/.test(nombre)) return FAMILIAS.metal;
    if (/^(funk|funkrock|soul|rnb|gospel|disco|afrobeat)/.test(nombre)) return FAMILIAS.funk;
    if (/^(salsa|latin|cumbia|reggaeton)/.test(nombre)) return FAMILIAS.latino;
    return FAMILIAS.rock;
  }

  function dado(semilla) {
    let estado = 2166136261;
    for (const caracter of String(semilla)) { estado ^= caracter.charCodeAt(0); estado = Math.imul(estado, 16777619) >>> 0; }
    return function siguiente() {
      estado = (estado + 0x6D2B79F5) >>> 0; let mezcla = estado;
      mezcla = Math.imul(mezcla ^ (mezcla >>> 15), mezcla | 1);
      mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
      return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
    };
  }

  function vacio(relleno) { return new Array(PASOS).fill(relleno); }

  // Parte del arco en la que cae el compás: 0 exposición, 1 desarrollo, 2 escalada, 3 remate.
  function parteDelArco(compasEnElSolo, largo) {
    if (compasEnElSolo >= largo - 1) return 3;
    const avance = compasEnElSolo / Math.max(1, largo - 1);
    if (largo <= 2) return 2;
    if (avance < 0.3) return 0;
    if (avance < 0.65) return 1;
    return 2;
  }

  /**
   * @param {object} opciones { genero, cancion, turno, compasEnElSolo, largo }
   */
  function compas({ genero, cancion = 0, turno = 0, compasEnElSolo = 0, largo = 4 }) {
    const familia = familiaDe(genero);
    const delMotivo = dado(`${genero}|${cancion}|motivo`);
    const celula = CELULAS[Math.floor(delMotivo() * CELULAS.length)];
    const bajada = BAJADAS[Math.floor(delMotivo() * BAJADAS.length)];
    const desplazamientoDeLaCancion = Math.floor(delMotivo() * 4);
    const azar = dado(`${genero}|${cancion}|${turno}|${compasEnElSolo}`);
    const parte = parteDelArco(compasEnElSolo, largo);
    // La fuerza sube por el solo entero (crescendo) y cada turno empieza algo más arriba que el anterior.
    const avance = largo > 1 ? compasEnElSolo / (largo - 1) : 1;
    const base = Math.min(familia.techo, 0.5 + 0.12 * Math.min(turno, 3) + 0.35 * avance);

    const patron = {
      kick: vacio(0), snare: vacio(0), hihat: vacio(0), tom: vacio(null), crash: vacio(false), ride: vacio(false),
      kickVelocity: vacio(0), snareVelocity: vacio(0), hihatVelocity: vacio(0), tomVelocity: vacio(0), _solo: true,
    };
    const golpe = (voz, paso, fuerza) => {
      const donde = ((paso % PASOS) + PASOS) % PASOS;
      const valor = Math.max(0.2, Math.min(1.2, fuerza));
      if (voz === 'snare') { patron.snare[donde] = 1; patron.snareVelocity[donde] = valor; return; }
      if (voz === 'kick') { patron.kick[donde] = 1; patron.kickVelocity[donde] = valor; return; }
      // Tom: una sola mano por paso — si ya hay caja ahí, el tom gana solo si es acento.
      patron.tom[donde] = voz; patron.tomVelocity[donde] = valor;
      if (patron.snare[donde] && valor >= patron.snareVelocity[donde]) { patron.snare[donde] = 0; patron.snareVelocity[donde] = 0; }
    };

    // El tiempo no se pierde: el pie del charles en el 2 y el 4 (jazz/funk) o nada, que el solo respire.
    if (familia.pieDelCharles) for (const paso of [4, 12]) { patron.hihat[paso] = 1; patron.hihatVelocity[paso] = 0.35; }

    // EXPOSICIÓN: el motivo una vez en la caja, y el compás par lo CONTESTA el bombo en la otra mitad; lo demás, aire
    // (un batería que empieza un solo deja que se oiga la idea antes de trabajarla).
    if (parte === 0) {
      const contesta = compasEnElSolo % 2 === 1;
      celula.forEach((enLaCelula, indice) => {
        if (!enLaCelula) return;
        golpe('snare', indice, base + (indice === 0 ? 0.15 : 0));
        if (contesta) golpe('kick', 8 + indice, base);
        else if (indice + 8 < 12) golpe('snare', 8 + ((indice + desplazamientoDeLaCancion) % celula.length), base - 0.05);
      });
      for (let paso = 0; paso < PASOS; paso += 1) if (!patron.snare[paso] && !patron.kick[paso] && azar() < familia.fantasmas * 0.15) golpe('snare', paso, 0.26);
      golpe('kick', 0, base + 0.1);
    }
    // DESARROLLO: el mismo motivo repartido por el kit (caja → toms) y desplazado un paso por compás.
    if (parte === 1) {
      const giro = compasEnElSolo + turno;
      for (let paso = 0; paso < PASOS; paso += 1) {
        if (!celula[(paso + giro) % celula.length]) {
          if (azar() < familia.fantasmas * 0.5) golpe('snare', paso, 0.3);
          continue;
        }
        const voz = paso < 4 ? 'snare' : bajada[Math.floor((paso / PASOS) * bajada.length)];
        golpe(voz, paso, base + (paso % 4 === 0 ? 0.15 : 0.02 * (paso % 4)));
      }
      for (const paso of familia.bombo === 'pluma' ? [0] : [0, 6, 10]) golpe('kick', paso, base);
    }
    // ESCALADA: semicorcheas lineales —una voz por paso— que bajan por los toms con el crescendo dentro del compás.
    if (parte === 2) {
      const orquestacion = ['snare', 'snare', ...bajada];
      for (let paso = 0; paso < PASOS; paso += 1) {
        const dentro = paso / (PASOS - 1);
        const fuerza = base + 0.25 * dentro;
        if (familia.dobleBombo && paso % 2 === 1) { golpe('kick', paso, fuerza - 0.1); continue; }
        if (!familia.dobleBombo && paso % 4 === 3 && azar() < 0.6) { golpe('kick', paso, fuerza); continue; }
        if (familia.timbal && paso % 3 === 2) { golpe('high', paso, fuerza + 0.1); continue; }
        golpe(orquestacion[Math.floor(dentro * orquestacion.length * 0.999)], paso, fuerza + (paso % 4 === 0 ? 0.12 : 0));
      }
      golpe('kick', 0, base + 0.15);
    }
    // REMATE: la frase del motivo una última vez, fuerte, y el redoble que entrega al uno de la banda.
    if (parte === 3) {
      for (let paso = 0; paso < 8; paso += 1) if (celula[paso % celula.length]) golpe(paso < 4 ? 'snare' : 'high', paso, familia.techo);
      // La bajada de la canción, estirada a los ocho últimos pasos (cada canción remata a su manera).
      const cierre = Array.from({ length: 8 }, (_, indice) => (indice < 2 ? 'snare' : bajada[Math.floor(((indice - 2) / 6) * bajada.length)]));
      for (let paso = 8; paso < PASOS; paso += 1) golpe(cierre[paso - 8], paso, Math.min(1.2, familia.techo + 0.03 * (paso - 8)));
      for (const paso of [0, 8, 14]) golpe('kick', paso, familia.techo);
    }
    return patron;
  }

  /**
   * EL SOLO DE LA CAJA DE RITMOS (2026-11-18, dirigir-la-banda.js: «ahora tú» a la batería de club dejaba el ritmo de la
   * sección sonando a solas). En el club no hay baterista que se lance por los toms: el solo es alguien TOCANDO la
   * máquina. El bombo es el suelo y solo se mueve para decir algo; la idea va en la caja y el charles.
   *   · expone: el groove de la sección, y encima el motivo de la canción en la caja (el compás par lo contesta);
   *   · desarrolla: el motivo se desplaza un paso por compás, el charles pasa a semicorcheas con el contratiempo
   *     marcado y el bombo suelta un tiempo (cada canción el suyo) y lo devuelve sincopado;
   *   · escala: bombo a negras firme y la caja redobla —corcheas, luego semicorcheas— creciendo;
   *   · remata: el motivo fuerte y, en la segunda mitad, redoble sin bombo: el hueco que hace que la vuelta pegue.
   * Todo sale de (género, canción, compás): la misma canción solea igual. `base`: el patrón de la sección.
   */
  function compasDeMaquina({ genero, cancion = 0, compasEnElSolo = 0, largo = 8, base = null }) {
    const delMotivo = dado(`${genero}|${cancion}|motivo`);
    const celula = CELULAS[Math.floor(delMotivo() * CELULAS.length)];
    const tiempoQueSuelta = [12, 4, 8][Math.floor(delMotivo() * 3)];      // el tiempo del bombo que cae en el desarrollo
    const sincopaDelBombo = [10, 7, 14][Math.floor(delMotivo() * 3)];     // …y dónde vuelve, fuera del pulso
    const parte = parteDelArco(compasEnElSolo, largo);
    const avance = largo > 1 ? compasEnElSolo / (largo - 1) : 1;
    // Desde 0,78: por debajo, con la caja a nivel de intro, el golpe no llega a dispararse (medido en techno y trance: la
    // exposición entera salía muda a 0,6).
    const fuerza = 0.78 + 0.22 * avance;
    const suena = (lista, paso) => Array.isArray(lista) && (Number(lista[paso]) > 0 || lista[paso] === true);
    const bomboDeLaSeccion = Array.from({ length: PASOS }, (_, paso) => (suena(base && base.kick, paso) ? 1 : 0));
    const hayBombo = bomboDeLaSeccion.some(Boolean);
    const patron = {
      kick: hayBombo ? bomboDeLaSeccion : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: vacio(0), hihat: vacio(0),
      kickVelocity: vacio(0), snareVelocity: vacio(0), hihatVelocity: vacio(0), _solo: true,
    };
    const caja = (paso, cuanta) => {
      const donde = ((paso % PASOS) + PASOS) % PASOS;
      patron.snare[donde] = 1;
      patron.snareVelocity[donde] = Math.max(0.25, Math.min(1.15, Math.max(patron.snareVelocity[donde], cuanta)));
    };
    // El charles: el de la sección mientras se expone; después, semicorcheas con el contratiempo delante.
    for (let paso = 0; paso < PASOS; paso += 1) {
      const delGroove = suena(base && base.hihat, paso) || (!(base && Array.isArray(base.hihat)) && paso % 4 === 2);
      if (parte === 0 ? delGroove : true) {
        patron.hihat[paso] = 1;
        patron.hihatVelocity[paso] = paso % 4 === 2 ? 0.95 : (paso % 2 === 0 ? 0.6 : 0.4 + 0.2 * avance);
      }
    }
    if (parte === 0) {
      const contesta = compasEnElSolo % 2 === 1;
      celula.forEach((enLaCelula, indice) => { if (enLaCelula) caja((contesta ? 8 : 4) + indice, fuerza + (indice === 0 ? 0.12 : 0)); });
      caja(12, fuerza + 0.1);   // el 4 no se pierde: es lo que sostiene el baile mientras se oye la idea
    }
    if (parte === 1) {
      // El motivo una vez, entrando un paso más tarde en cada compás, y contestado en la segunda mitad a doble distancia:
      // se reconoce y no cae dos veces en el mismo sitio (repetido en cada pulso eran doce cajas por compás, un redoble).
      celula.forEach((enLaCelula, indice) => {
        if (!enLaCelula) return;
        caja((compasEnElSolo % 4) + indice, fuerza + (indice === 0 ? 0.12 : 0));
        caja(8 + ((indice * 2 + compasEnElSolo) % 8), fuerza);
      });
      patron.kick[tiempoQueSuelta] = 0;
      patron.kick[sincopaDelBombo] = 1;
    }
    if (parte === 2) {
      patron.kick = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
      // Corcheas en el primer compás de la escalada, semicorcheas desde el segundo; siempre creciendo dentro del compás.
      const yaEscalaba = compasEnElSolo > 0 && parteDelArco(compasEnElSolo - 1, largo) === 2;
      for (let paso = yaEscalaba ? 0 : 8; paso < PASOS; paso += (yaEscalaba ? 1 : 2)) caja(paso, fuerza - 0.15 + 0.3 * (paso / (PASOS - 1)));
      if (!yaEscalaba) celula.forEach((enLaCelula, indice) => { if (enLaCelula) caja(indice, fuerza); });
    }
    if (parte === 3) {
      patron.kick = [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let paso = 0; paso < 8; paso += 1) if (celula[paso % celula.length]) caja(paso, 1);
      for (let paso = 8; paso < PASOS; paso += 1) caja(paso, 0.7 + 0.06 * (paso - 8));
      for (let paso = 12; paso < PASOS; paso += 1) { patron.hihat[paso] = 0; patron.hihatVelocity[paso] = 0; }   // el redoble, a solas
    }
    for (let paso = 0; paso < PASOS; paso += 1) patron.kickVelocity[paso] = patron.kick[paso] ? (paso % 4 === 0 ? 1 : 0.85) : 0;
    return patron;
  }

  window.SoloDeBateria = { compas, compasDeMaquina, parteDelArco };
})();
