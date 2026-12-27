/**
 * LECTOR "desarrollo" — ¿el material CRECE o se repite? (2026-09-17)
 * ================================================================================================
 * El usuario, oyendo rock en el panel: "creo que podía componer mejor". Su ficha lo decía con
 * números: novedad 0 (ninguna célula nueva en toda la canción), y tres alarmas de bucle seguidas
 * (guitar_rhythm 0,83 · synth_pad 0,82 · guitar_lead 0,81). El panel ve eso EN VIVO; los barridos
 * no lo veían, porque el arnés solo contaba notas por compás. Ahora graba la CELDA de cada compás
 * (paso:altura de sus notas) y aquí se lee el desarrollo:
 *
 *   · celdas distintas por pista y cuántos compases ocupa la más repetida
 *   · CUÁNDO aparece material nuevo: si todas las celdas salen en los primeros 16 compases,
 *     la canción no desarrolla — repite lo que plantó al principio
 *   · repetición = 1 − (celdas distintas / compases con notas), la misma idea que el panel
 *
 * Hallazgos (clase · pista):
 *   BUCLE        — una sola celda ocupa ≥70 % de los compases que toca esa pista
 *   SIN-NOVEDAD  — la pista no estrena ninguna celda después del compás 16 (y suena ≥32)
 *   REPITE-POR-OFICIO (informativo, 2026-10-10) — en vez de los tres de arriba, para el acompañamiento cuyo
 *                  oficio es repetir (bordón, rasgueo, oom-pah, skank, montuno, sub de minimal, colchón)
 */
'use strict';
const { generadorDominantePorPista, GENERADOR_QUE_REPITE_POR_OFICIO } = require('../../lib/generador-de-pista');

const REPETICION_DE_BUCLE = 0.7;
// UN COLCHÓN NO ES UN BUCLE (2026-09-17, primera pasada): con el umbral a secas salían 46 bucles y
// la mayoría eran `pad`, `texture` y el bajo rolling del club — una nota tenida por compás SIEMPRE
// tiene el mismo "ritmo", y en los hipnóticos el loop ES la identidad (lección de song-drum-variant).
// Se mide el desarrollo solo donde hay FIGURA que desarrollar: al menos dos notas por compás de media.
// ATAQUES, NO NOTAS (2026-10-18): un acorde tenido son tres notas y UN ataque. Contando notas, la díada de
// metales de la clásica (`0:47,0:54`, una por compás) pasaba por figura y salía como «cola reciclada»: el
// colchón que esta regla quería dejar fuera, entrando por la puerta del acorde.
const NOTAS_POR_COMPAS_MINIMAS = 2;
const COMPAS_DE_LA_EXPOSICION = 16;
const COMPASES_MINIMOS = 32;

module.exports = {
  nombre: 'desarrollo',
  pregunta: '¿aparece material nuevo o se repite lo del principio?',
  // LA FORMA, NO LA ALTURA (2026-09-17). La primera versión medía la celda literal (paso:altura) y
  // daba 80 celdas distintas de 96 compases en un riff que el panel marca como bucle 0,83: el riff
  // se TRANSPONE con la progresión, así que cada compás es distinto siendo la misma figura. Lo que
  // se repite —y lo que el oído reconoce— es el RITMO (en qué pasos) y el CONTORNO (los intervalos).
  clavesDeLaCelda(celda) {
    const notas = String(celda || '').split(',').filter(Boolean)
      .map((trozo) => { const [paso, altura] = trozo.split(':'); return { paso: Number(paso), altura: Number(altura) }; })
      .sort((a, b) => a.paso - b.paso || a.altura - b.altura);
    if (!notas.length) return null;
    const ritmo = notas.map((nota) => nota.paso).join(',');
    const contorno = notas.slice(1).map((nota, indice) => nota.altura - notas[indice].altura).join(',');
    return { ritmo, figura: `${ritmo}|${contorno}` };
  },
  // DONDE ACABA LA CANCIÓN (2026-10-18). El arnés graba 96 compases y hiphop y techno duran 76-80: lo que
  // sigue es la canción SIGUIENTE (intro, groove…), y su pad o su arpegio contaban como «cola» de esta — techno 2
  // salía con 47 compases reciclados de los que 20 eran de otra canción. El reloj de la forma ([compás, total])
  // vuelve atrás justo ahí; sin reloj, se lee la grabación entera, como antes.
  compasesDeLaCancion(grabacion) {
    const filas = grabacion.porCompas || [];
    for (let compas = 1; compas < filas.length; compas += 1) {
      const anterior = (filas[compas - 1] || {}).relojDeLaForma;
      const actual = (filas[compas] || {}).relojDeLaForma;
      if (Array.isArray(anterior) && Array.isArray(actual) && Number(actual[0]) < Number(anterior[0])) return filas.slice(0, compas);
    }
    return filas;
  },
  medir(grabacion) {
    const porPista = {};
    module.exports.compasesDeLaCancion(grabacion).forEach((fila, compas) => {
      for (const [pista, celda] of Object.entries(fila.celdas || {})) {
        const claves = module.exports.clavesDeLaCelda(celda);
        if (!claves) continue;   // compás sin notas: no es material
        const ficha = porPista[pista] || (porPista[pista] = { compases: 0, notas: 0, ataques: 0, celdas: new Map(), ritmos: new Map(), estrenosTardios: 0, ultimoEstreno: -1, ultimoCompas: -1, sonandoTrasElEstreno: 0 });
        ficha.ultimoCompas = compas;
        ficha.compases += 1;
        ficha.notas += String(celda).split(',').filter(Boolean).length;
        ficha.ataques += new Set(String(celda).split(',').filter(Boolean).map((trozo) => trozo.split(':')[0])).size;
        if (!ficha.celdas.has(claves.figura)) {
          ficha.celdas.set(claves.figura, 0);
          ficha.ultimoEstreno = compas;
          ficha.sonandoTrasElEstreno = -1;   // el propio compás del estreno no cuenta: abajo vuelve a 0
          if (compas >= COMPAS_DE_LA_EXPOSICION) ficha.estrenosTardios += 1;
        }
        ficha.sonandoTrasElEstreno += 1;
        ficha.celdas.set(claves.figura, ficha.celdas.get(claves.figura) + 1);
        ficha.ritmos.set(claves.ritmo, (ficha.ritmos.get(claves.ritmo) || 0) + 1);
      }
    });
    const medidas = {};
    for (const [pista, ficha] of Object.entries(porPista)) {
      const repeticionMaxima = Math.max(...ficha.celdas.values()) / ficha.compases;
      medidas[pista] = {
        compases: ficha.compases,
        notasPorCompas: ficha.notas / ficha.compases,
        ataquesPorCompas: ficha.ataques / ficha.compases,
        distintas: ficha.celdas.size,
        repeticionMaxima,
        ritmoMasRepetido: Math.max(...ficha.ritmos.values()) / ficha.compases,
        ritmosDistintos: ficha.ritmos.size,
        estrenosTardios: ficha.estrenosTardios,
        // CUÁNDO SE SECA LA FUENTE (2026-09-18). `estrenosTardios` dice si hubo algo nuevo
        // después de la exposición, pero no CUÁNDO fue lo último: una canción que estrena hasta
        // el compás 45 y luego recicla 50 compases pasa este filtro y aun así el panel del
        // directo marca "novedad 0" —él mide una VENTANA reciente, y al final ya no queda nada
        // por estrenar—. Esa discrepancia entre el lector y el panel era exactamente el hueco.
        ultimoEstreno: ficha.ultimoEstreno,
        // …CONTANDO SOLO LO QUE SUENA (2026-11-26, juez: COLA-RECICLADA del bajo en tres caras de bossa, 29 compases). La
        // cola era el tramo del último estreno al último compás, y en bossa el bajo CALLA en el puente: ocho de esos 29
        // compases eran silencio, y tras el puente vuelven el verso y la salida (20 compases que suenan, una recapitulación
        // de la forma). Un compás mudo no recicla nada: la cola cuenta los compases con notas desde el último estreno.
        colaReciclada: ficha.sonandoTrasElEstreno,
        ultimoCompas: ficha.ultimoCompas,
        variedad: ficha.celdas.size / ficha.compases,
      };
    }
    return medidas;
  },
  // ¿ESTRENA ALGO EL CLÍMAX? (2026-09-22). "Que pase ALGO en el pico": la emoción viene de la
  // riqueza combinada y de material nuevo en el clímax, no de quitar capas (dirección del 09-08).
  // Se toma la aparición de sección con más energía media fuera de la exposición y se cuentan
  // las figuras (ritmo+contorno, de cualquier pista) que suenan ahí por PRIMERA vez en la canción.
  climax(grabacion) {
    const vistas = new Set();
    const apariciones = [];
    grabacion.porCompas.forEach((fila, compas) => {
      const etiqueta = fila.seccion || fila.fase;
      let actual = apariciones[apariciones.length - 1];
      if (!actual || actual.etiqueta !== etiqueta) apariciones.push(actual = { etiqueta, desde: compas, energias: [], figuras: 0, estrenos: 0 });
      if (Number.isFinite(fila.energia)) actual.energias.push(fila.energia);
      for (const celda of Object.values(fila.celdas || {})) {
        const claves = module.exports.clavesDeLaCelda(celda);
        if (!claves) continue;
        actual.figuras += 1;
        if (!vistas.has(claves.figura)) { vistas.add(claves.figura); actual.estrenos += 1; }
      }
    });
    // LA SUBIDA QUE LLEVA A UN PICO NO ES EL CLÍMAX (2026-12-26, juez: edm electro). La energía del plan sube hasta el final de
    // la subida (0,975) y el pico que abre entra con 0,959: por esas centésimas se juzgaba la subida, que anuncia con lo ya oído
    // a propósito, y no el pico, que sí estrena. Una subida que no desemboca en un pico sí cuenta.
    const llevaAlPico = (aparicion) => aparicion.etiqueta === 'build' && /^(peak|drop|final)$/.test(String((apariciones[apariciones.indexOf(aparicion) + 1] || {}).etiqueta || ''));
    const candidatas = apariciones.filter((aparicion) => aparicion.desde >= COMPAS_DE_LA_EXPOSICION && aparicion.energias.length && aparicion.figuras && !llevaAlPico(aparicion));
    if (!candidatas.length) return null;
    const energiaMedia = (aparicion) => aparicion.energias.reduce((suma, valor) => suma + valor, 0) / aparicion.energias.length;
    const masAlta = candidatas.reduce((mejor, aparicion) => (energiaMedia(aparicion) > energiaMedia(mejor) ? aparicion : mejor));
    // EMPATE TÉCNICO: EL CLÍMAX ES EL ÚLTIMO (2026-12-26, buzzsaw y quiet-loud). Todos los estribillos piden la misma energía, pero
    // la viva la PERSIGUE compás a compás: el que sale del puente arranca más abajo y su media pierde una centésima (0,960 frente a
    // 0,973; 0,983 frente a 0,986). Con el máximo a secas el «clímax» era el SEGUNDO estribillo —que vuelve igual, y para eso es un
    // estribillo— y el último, donde el motor sí estrena, no lo miraba nadie. Mismo nombre de sección y dos centésimas: gana el último.
    return candidatas.filter((aparicion) => aparicion.etiqueta === masAlta.etiqueta && energiaMedia(aparicion) >= energiaMedia(masAlta) - 0.02).pop();
  },
  // ¿EL MATERIAL DERIVA DEL MOTIVO, Y DE CUÁNTAS MANERAS? (2026-11-03, PLAN-DIEZ F3.2). `medir` cuenta figuras distintas, y
  // eso no separa un desarrollo de una ocurrencia nueva: la clásica sale con 73 figuras de 96 compases y no se sabe si
  // alguna habla del tema. Aquí el motivo es la figura de la voz que más vuelve (≥3 ataques) y cada compás se clasifica
  // contra él como lo haría un analista: literal, invertido (los intervalos al revés), retrógrado, intervalo cambiado
  // (mismo ritmo y mismo dibujo de subidas y bajadas, otra distancia), desplazado (mismos intervalos con otro ritmo), en
  // secuencia (la cabeza dicha dos veces a otra altura dentro del compás), recortado o extendido (sus intervalos son el
  // principio o el final de los del motivo, o al revés) o ajeno. `tipos` son las maneras de variar que aparecen.
  parentesco(celdasPorCompas) {
    const figuras = celdasPorCompas.map((celda) => {
      const notas = String(celda || '').split(',').filter(Boolean)
        .map((trozo) => { const [paso, altura] = trozo.split(':'); return { paso: Number(paso), altura: Number(altura) }; })
        .sort((a, b) => a.paso - b.paso || b.altura - a.altura);
      // La voz de arriba de cada ataque: un acorde de apoyo no es otra nota del dibujo.
      const voz = notas.filter((nota, indice) => indice === 0 || nota.paso !== notas[indice - 1].paso);
      if (voz.length < 3) return null;
      return { ritmo: voz.map((nota) => nota.paso), intervalos: voz.slice(1).map((nota, indice) => nota.altura - voz[indice].altura) };
    });
    const clave = (figura) => `${figura.ritmo.join(',')}|${figura.intervalos.join(',')}`;
    const veces = new Map();
    for (const figura of figuras) if (figura) veces.set(clave(figura), (veces.get(clave(figura)) || 0) + 1);
    // UN TEMA SON VARIAS CÉLULAS (mismo día, primera medida): con UNA sola figura de referencia, la clásica daba como
    // motivo una variante del tema con una semicorchea de más (0,4,6,7,8,13,15 frente a 0,4,6,8,13,14,15) y su
    // inversión, que sí sonaba, salía «ajena». Se toman las tres figuras que más vuelven (al menos dos veces) y cada
    // compás se clasifica contra la que le sea más próxima: literal antes que derivado, derivado antes que ajeno.
    const motivos = [...veces.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([textoDeClave]) => figuras.find((figura) => figura && clave(figura) === textoDeClave));
    const cuenta = { literal: 0, invertido: 0, retrogrado: 0, intervalo: 0, desplazado: 0, secuencia: 0, recortado: 0, extendido: 0, ajeno: 0 };
    if (!motivos.length) return { motivo: null, compases: figuras.filter(Boolean).length, cuenta, tipos: 0, derivadas: 0 };
    const iguales = (a, b) => a.length === b.length && a.every((valor, indice) => valor === b[indice]);
    // Un semitono de holgura: el encaje a la escala viva convierte una 3ª mayor invertida en menor, y sigue siendo la inversión.
    const casi = (a, b) => a.length === b.length && a.every((valor, indice) => Math.abs(valor - b[indice]) <= 1);
    const signo = (lista) => lista.map(Math.sign).join(',');
    const empiezaPor = (larga, corta) => corta.length >= 2 && corta.length < larga.length && iguales(larga.slice(0, corta.length), corta);
    const acabaEn = (larga, corta) => corta.length >= 2 && corta.length < larga.length && iguales(larga.slice(-corta.length), corta);
    const clasificar = (figura, motivo) => {
      const invertidos = motivo.intervalos.map((salto) => -salto);
      const retrogrados = motivo.intervalos.slice().reverse().map((salto) => -salto);
      const cabeza = motivo.intervalos.slice(0, Math.min(2, motivo.intervalos.length));
      const enSecuencia = figura.intervalos.length >= 2 * cabeza.length + 1 && figura.intervalos[cabeza.length] !== 0
        && iguales(figura.intervalos.slice(0, cabeza.length), cabeza) && iguales(figura.intervalos.slice(cabeza.length + 1, 2 * cabeza.length + 1), cabeza);
      const mismoRitmo = iguales(figura.ritmo, motivo.ritmo);
      return mismoRitmo && iguales(figura.intervalos, motivo.intervalos) ? 'literal'
        : motivo.intervalos.some(Boolean) && casi(figura.intervalos, invertidos) ? 'invertido'
          : !casi(motivo.intervalos, retrogrados) && casi(figura.intervalos, retrogrados) ? 'retrogrado'
            : mismoRitmo && signo(figura.intervalos) === signo(motivo.intervalos) ? 'intervalo'
              : iguales(figura.intervalos, motivo.intervalos) ? 'desplazado'
                : enSecuencia ? 'secuencia'
                  : empiezaPor(motivo.intervalos, figura.intervalos) || acabaEn(motivo.intervalos, figura.intervalos) ? 'recortado'
                    : empiezaPor(figura.intervalos, motivo.intervalos) || acabaEn(figura.intervalos, motivo.intervalos) ? 'extendido'
                      : 'ajeno';
    };
    for (const figura of figuras) {
      if (!figura) continue;
      const tipos = motivos.map((motivo) => clasificar(figura, motivo));
      cuenta[tipos.includes('literal') ? 'literal' : (tipos.find((tipo) => tipo !== 'ajeno') || 'ajeno')] += 1;
    }
    const derivadas = Object.entries(cuenta).filter(([tipo]) => tipo !== 'literal' && tipo !== 'ajeno').reduce((suma, [, n]) => suma + n, 0);
    return { motivo: clave(motivos[0]), compases: figuras.filter(Boolean).length, cuenta, derivadas,
      tipos: Object.entries(cuenta).filter(([tipo, n]) => tipo !== 'literal' && tipo !== 'ajeno' && n > 0).length };
  },
  leer(grabacion) {
    const hallazgos = [];
    const pico = module.exports.climax(grabacion);
    if (pico && pico.estrenos === 0) {
      hallazgos.push({
        clase: 'CLIMAX-SIN-ESTRENO', pista: '(canción)',
        detalle: `la sección de más energía (${pico.etiqueta}@${pico.desde}) no estrena ni una figura de sus ${pico.figuras}: el pico recicla`,
      });
    }
    const medidas = module.exports.medir(grabacion);
    const generadores = generadorDominantePorPista(grabacion);
    for (const [pista, medida] of Object.entries(medidas)) {
      if (medida.compases < COMPASES_MINIMOS) continue;
      if (medida.ataquesPorCompas < NOTAS_POR_COMPAS_MINIMAS) continue;   // colchón tenido (nota o acorde): no hay figura
      // Acompañamiento que repite por oficio (bordón, rasgueo, oom-pah, skank…): su bucle es el idioma. Se
      // deja el dato como informativo para quien lo busque, sin acusar (ver GENERADOR_QUE_REPITE_POR_OFICIO).
      if (GENERADOR_QUE_REPITE_POR_OFICIO.test(generadores[pista] || '')) {
        hallazgos.push({ clase: 'REPITE-POR-OFICIO', pista, informativo: true,
          detalle: `${generadores[pista]}: el mismo ritmo en el ${Math.round(medida.ritmoMasRepetido * 100)} % de sus ${medida.compases} compases` });
        continue;
      }
      // EL BAJO SE REPITE POR LA FIGURA, NO POR EL RITMO (2026-11-21). Para un bajo el ritmo constante es el groove: el walking
      // de jazz son cuatro negras en el 100 % de los compases y es la línea más desarrollada que hay, y las cartas lo PIDEN
      // (tumbao en {3,6,11,14}, «bajo en 1 y 3» del chachachá, «pulgar monótono a negras» del delta, corcheas de raíz del ska).
      // Medido sobre 271 pistas de bajo de la caché: 58 salían BUCLE por el ritmo y 0 por la figura (ritmo + contorno) — el
      // bajo de slow-blues con 47 figuras en 96 compases, la más repetida en el 9 %, salía BUCLE. Un bajo es bucle si repite
      // la MISMA LÍNEA (la misma figura, aunque se transponga con el acorde), no si mantiene el pulso.
      // Y lo es quien lo ESCRIBE, no el nombre de la pista (2026-12-26): el contrabajo de banjo-reel vive en `strings` y lo
      // compone BassLineGen; juzgado como melodía salía BUCLE por mantener el pulso (71 %) con 28 figuras distintas.
      const esBajo = /^bass/.test(pista) || /^BassLineGen/.test(generadores[pista] || '');
      const repeticion = esBajo ? medida.repeticionMaxima : medida.ritmoMasRepetido;
      if (repeticion >= REPETICION_DE_BUCLE) {
        hallazgos.push({
          clase: 'BUCLE', pista,
          detalle: `${esBajo ? 'la misma línea' : 'el mismo ritmo'} en el ${Math.round(repeticion * 100)} % de sus ${medida.compases} compases`
            + ` (${medida.ritmosDistintos} ritmos, ${medida.distintas} figuras)`,
        });
      }
      // COLA RECICLADA: desde el último estreno hasta el final no pasa nada nuevo. El umbral
      // son 24 compases —tres frases de ocho— porque menos que eso es una coda, no un desierto.
      if (medida.colaReciclada >= 24) {
        hallazgos.push({
          clase: 'COLA-RECICLADA', pista,
          detalle: `último material nuevo en el compás ${medida.ultimoEstreno} y sigue sonando hasta el `
            + `${medida.ultimoCompas}: ${medida.colaReciclada} compases con notas sin estrenar nada`
            + ` (${medida.distintas} figuras en total)`,
        });
      }
      if (medida.estrenosTardios === 0) {
        hallazgos.push({
          clase: 'SIN-NOVEDAD', pista,
          detalle: `nada nuevo después del compás ${COMPAS_DE_LA_EXPOSICION}: ${medida.distintas} celdas, todas en la exposición`,
        });
      }
    }
    return hallazgos;
  },
};

// Control de la propia vara: siembra el defecto y un caso limpio; tiene que separarlos.
const { grabacionSintetica } = require('./resumen-por-pista');
module.exports.autoprueba = function autoprueba() {
  const grabacion = grabacionSintetica({ pistasDelCompas: () => ({}) });
  grabacion.porCompas.forEach((fila, compas) => {
    // bass: walking a negras (mismo ritmo siempre, otras notas cada compás) · bass_synth: la misma línea transpuesta
    const raiz = 36 + (compas % 5);
    fila.celdas = { lead: '0:60,4:62,8:64', guitar: `0:60,${1 + (compas % 13)}:${62 + (compas % 5)},${3 + (compas * 7) % 12}:67`, pad: '0:48,0:55,0:60',
      bass: `0:${36 + (compas % 7)},4:${38 + ((compas * 3) % 5)},8:${40 + ((compas * 5) % 6)},12:${37 + ((compas * 2) % 7)}`,
      bass_synth: `0:${raiz},4:${raiz + 7},8:${raiz + 12},12:${raiz + 7}` };
    // El mismo walking en otra pista: lo escribe el generador de bajos, así que se juzga como bajo.
    fila.celdas.strings = fila.celdas.bass;
    fila.generadores = Object.assign({}, fila.generadores, { strings: 'BassLineGen' });
  });
  const clases = {};
  for (const hallazgo of module.exports.leer(grabacion)) (clases[hallazgo.pista] = clases[hallazgo.pista] || []).push(hallazgo.clase);
  // Clímax: energía máxima en los compases 32-47; en una grabación solo recicla, en la otra estrena.
  const conPico = (estrena) => {
    const conClimax = grabacionSintetica({ seccionDelCompas: (compas) => ['verse', 'verse', 'chorus'][Math.floor(compas / 16)], pistasDelCompas: () => ({}) });
    conClimax.porCompas.forEach((fila, compas) => {
      fila.energia = compas >= 32 ? 0.9 : 0.4;
      fila.celdas = { lead: estrena && compas >= 32 ? `0:${70 + (compas % 7)},3:${72 + (compas % 5)},9:65` : `0:60,4:${62 + (compas % 4)},8:64` };
    });
    return module.exports.leer(conClimax).some((hallazgo) => hallazgo.clase === 'CLIMAX-SIN-ESTRENO');
  };
  // La subida con más energía que el pico: no se la juzga a ella, pero el pico que recicla sigue acusado.
  const conSubida = (estrena) => {
    const conClimax = grabacionSintetica({ seccionDelCompas: (compas) => ['groove', 'build', 'peak'][Math.floor(compas / 16)], pistasDelCompas: () => ({}) });
    conClimax.porCompas.forEach((fila, compas) => {
      fila.energia = compas >= 32 ? 0.9 : (compas >= 16 ? 0.95 : 0.4);
      fila.celdas = { lead: estrena && compas >= 32 ? `0:${70 + (compas % 7)},3:${72 + (compas % 5)},9:65` : `0:60,4:${62 + (compas % 4)},8:64` };
    });
    return module.exports.leer(conClimax).some((hallazgo) => hallazgo.clase === 'CLIMAX-SIN-ESTRENO');
  };
  clases['(clímax)'] = [conSubida(false) && !conSubida(true) ? 'subida→mira el pico' : 'subida→SE JUZGA A ELLA', conPico(false) ? 'recicla→acusa' : 'recicla→CALLA', conPico(true) ? 'estrena→ACUSA' : 'estrena→limpia'];
  // Parentesco: el motivo Do-Re-Mi-Do (+2 +2 −4) tres veces y sus derivaciones, contra el motivo y material ajeno.
  const motivo = '0:60,4:62,8:64,12:60';
  const derivaciones = {
    invertido: '0:60,4:58,8:56,12:60', retrogrado: '0:60,4:64,8:62,12:60', intervalo: '0:60,4:63,8:65,12:60',
    desplazado: '2:60,6:62,10:64,14:60', secuencia: '0:60,2:62,4:64,8:62,10:64,12:66', recortado: '0:60,4:62,8:64', extendido: '0:60,4:62,8:64,10:60,12:59',
  };
  const conDerivaciones = module.exports.parentesco([motivo, motivo, motivo, ...Object.values(derivaciones)]);
  const sinDerivar = module.exports.parentesco([motivo, motivo, motivo, '0:60,3:67,5:61,11:70', '0:72,1:71,7:65,9:66']);
  const reconocidas = Object.keys(derivaciones).filter((tipo) => conDerivaciones.cuenta[tipo] === 1);
  const parentescoOk = reconocidas.length === Object.keys(derivaciones).length && sinDerivar.tipos === 0 && sinDerivar.cuenta.ajeno === 2;
  const ok = (clases.lead || []).includes('BUCLE') && !clases.guitar && !clases.pad && !(clases.bass || []).includes('BUCLE') && !(clases.strings || []).includes('BUCLE') && (clases.bass_synth || []).includes('BUCLE') && conPico(false) && !conPico(true) && conSubida(false) && !conSubida(true) && parentescoOk;
  return { ok, detalle: `misma celda → ${(clases.lead || []).join('+') || 'limpia'} · figura que cambia → ${(clases.guitar || []).join('+') || 'limpia'} · acorde tenido → ${(clases.pad || []).join('+') || 'limpia'} · walking → ${(clases.bass || []).join('+') || 'limpia'} · bajo que repite su línea → ${(clases.bass_synth || []).join('+') || 'limpia'} · clímax ${clases['(clímax)'].join(', ')}`
    + ` · parentesco ${reconocidas.length}/${Object.keys(derivaciones).length} derivaciones, ajeno → ${sinDerivar.tipos} tipos` };
};
