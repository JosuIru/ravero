/**
 * LA SEGUNDA VOZ DE LA FLAUTA CELTA, CON PAPEL PROPIO (2026-11-16)
 * ============================================================================
 * Usuario: "la flauta como segundo lead está bien, pero sus melodías podrían estar mejor compuestas
 * y más mimadas, que aporten de verdad algo a la canción, en reel-escocés por ejemplo".
 *
 * MEDIDO antes: la flauta era la tonada del violín copiada nota a nota —al unísono en las caras
 * irlandesas y una 3ª diatónica por encima de CADA corchea en las de banda (escocés, bretón,
 * gallego, vasco)—, sonando todos los compases en que sonaba. En el reel escocés (64 compases):
 * 268 de sus 307 solapes con el violín eran a la 3ª, el 95 % de sus ataques caía donde atacaba él,
 * 19 saltos de 10+ semitonos y un 6 % de roce con la armonía. Un clon desplazado un grado no es una segunda voz: no tiene ritmo propio, no deja hueco
 * y no dice nada que el violín no diga ya.
 *
 * Ahora la frase de 8 compases decide su PAPEL, y los papeles se suceden como en un arreglo de
 * sesión o de banda:
 *   · RESPUESTA: calla mientras el violín corre y contesta en sus huecos (nota larga o silencio del
 *     lead, y la segunda mitad de los compases de cadencia) con UN MOTIVO PROPIO de la canción.
 *   · SEGUNDA: armonía en notas largas (una por medio compás) a una 3ª diatónica sobre la nota de
 *     apoyo del violín —o a la 6ª por debajo si no cabe—, prefiriendo nota del acorde, conducida a la
 *     octava más cercana y con una corchea de paso hacia la siguiente. Es la "segunda" de las bandas
 *     escocesas y del fest-noz: otra línea, que respira, no la misma a otra altura. La frase se
 *     cierra con el motivo.
 *   · UNÍSONO: la heterofonía de sesión de siempre (la tonada con adornos propios, de celta-de-clip).
 * El MOTIVO se sortea una vez por canción (célula rítmica + contorno, con el "scotch snap" en las caras
 * escocesas) y se DESARROLLA en cada aparición: original, invertido, en espejo y adornado, siempre
 * aterrizando en nota del acorde. Las notas tendidas llevan a veces un cut (gracia de 35 ms del grado de
 * arriba, adelantada al pulso), el adorno del whistle y la flauta irlandesa.
 *
 * Consumidor: celta-de-clip.js (generarConjuntoCelta, rama de viento). El clip que escribe queda
 * sellado (__segundaDeTonada) y los pases genéricos no lo reescriben (CeltaDeClip.esTonadaIntacta).
 * Knob: window.SegundaVozCelta.conPapeles = false vuelve al doblaje de antes.
 */
(function () {
  'use strict';

  const PAPELES_DE_BANDA = ['respuesta', 'segunda', 'unisono', 'segunda'];
  const PAPELES_DE_SESION = ['respuesta', 'unisono', 'unisono', 'segunda'];
  // Células del motivo en pasos (inicio, duración) dentro de medio compás: corchea-corchea-negra,
  // corchea con puntillo y semicorchea, corchea y dos semicorcheas, y el "scotch snap"
  // (semicorchea acentuada y corchea con puntillo), la firma rítmica escocesa.
  const CELULAS_DEL_MOTIVO = [
    [[0, 2], [2, 2], [4, 4]],
    [[0, 3], [3, 1], [4, 4]],
    [[0, 2], [2, 1], [3, 1], [4, 4]],
  ];
  const CELULA_SCOTCH_SNAP = [[0, 1], [1, 3], [4, 4]];
  // Contornos en grados de la escala, relativos a la nota de llegada (la última, siempre 0).
  const CONTORNOS_DEL_MOTIVO = [[2, 1, 0], [-2, -1, 0], [4, 2, 0], [1, 2, 0]];
  const REGISTRO_FLAUTA = { suelo: 64, techo: 86 };
  // EL REGISTRO LO PONE EL BANCO QUE SUENA (2026-12-28, censo de 6 canciones, lector registro-del-banco: en zortziko y
  // fandango 139/305 y 61/288 notas de la flauta bajo su banco, hasta 12 st, y la frase partida en 22 y 16 compases).
  // El 64-86 de arriba es el de la travesera (muestras desde 59), el violín o el clarinete; pero diez caras ponen en
  // esta pista la flauta dulce soprano —el txistu de las vascas, el whistle de las irlandesas—, que no tiene nada por
  // debajo del Do5 (72): el sampler subía una octava CADA nota grave ella sola y el contorno escrito no era el que
  // sonaba. Si el banco no llega al suelo de siempre, la voz entera vive en la ventana cantable de su banco (la
  // misma que usa el pliegue de registro de las demás pistas: 72-91 para la dulce, 67-79 para el puntero de gaita).
  function registroDe(pista) {
    const utiles = window.UtilesDeClipMidi || {};
    const banco = typeof utiles.bancoEfectivoDePista === 'function' ? utiles.bancoEfectivoDePista(pista) : '';
    const ventanaDelBanco = banco && typeof utiles.ventanaRegistroDeBanco === 'function' ? utiles.ventanaRegistroDeBanco(banco) : null;
    if (!ventanaDelBanco || !(ventanaDelBanco[0] > REGISTRO_FLAUTA.suelo)) return REGISTRO_FLAUTA;
    return { suelo: ventanaDelBanco[0], techo: Math.max(ventanaDelBanco[1], ventanaDelBanco[0] + 12), delBanco: true };
  }

  function hashDeterminista(...valores) {
    let mezcla = 0x9e3779b9;
    for (const valor of valores) {
      mezcla = (mezcla ^ ((Math.round(Number(valor) || 0) >>> 0) + 0x7f4a7c15 + (mezcla << 6) + (mezcla >>> 2))) >>> 0;
      mezcla = Math.imul(mezcla ^ (mezcla >>> 15), 2246822519) >>> 0;
    }
    return mezcla >>> 0;
  }

  // Lo que la voz necesita saber de la armonía y del violín, sobre la escala anclada en la tónica que suena.
  function herramientasDeVoz(opciones) {
    const { notasDelLead, tonica, raizDelCompas } = opciones;
    const registro = opciones.registro || REGISTRO_FLAUTA;
    const escala = Array.isArray(opciones.escala) && opciones.escala.length >= 5
      ? [...new Set(opciones.escala.map((grado) => ((Math.round(grado) % 12) + 12) % 12))].sort((a, b) => a - b)
      : [0, 2, 3, 5, 7, 9, 10];
    const claseDeTonica = ((Math.round(tonica) % 12) + 12) % 12;
    const gradoDe = (altura) => {
      const relativa = Math.round(altura) - claseDeTonica;
      const octava = Math.floor(relativa / 12);
      const clase = ((relativa % 12) + 12) % 12;
      let indice = escala.indexOf(clase);
      if (indice < 0) indice = escala.findIndex((grado) => grado > clase) - 1;   // cromática: el grado de abajo
      if (indice < 0) indice = escala.length - 1;
      return octava * escala.length + indice;
    };
    const alturaDe = (gradoAbsoluto) => {
      const octava = Math.floor(gradoAbsoluto / escala.length);
      const indice = ((gradoAbsoluto % escala.length) + escala.length) % escala.length;
      return claseDeTonica + octava * 12 + escala[indice];
    };
    const claseDe = (altura) => ((Math.round(altura) % 12) + 12) % 12;
    const clasesDelAcorde = (compasRelativo) => {
      const raiz = Number(raizDelCompas(compasRelativo));
      const gradoRaiz = gradoDe(Number.isFinite(raiz) ? raiz : tonica);
      return new Set([0, 2, 4].map((salto) => claseDe(alturaDe(gradoRaiz + salto))));
    };
    const enRegistro = (altura) => {
      let ajustada = altura;
      while (ajustada > registro.techo) ajustada -= 12;
      while (ajustada < registro.suelo) ajustada += 12;
      return ajustada;
    };
    const leadEn = (paso) => {
      let sonando = null;
      for (const nota of notasDelLead) {
        const inicio = Number(nota.startStep) || 0;
        if (inicio > paso) break;
        if (inicio + Math.max(1, Number(nota.durationSteps) || 1) > paso) sonando = nota;
      }
      return sonando;
    };
    // Roce que la flauta no debe sostener contra el violín: 2ª menor/7ª mayor y tritono. Las corcheas
    // de paso del violín rozan y se van; cuentan las notas suyas largas y las que atacan a la vez.
    const choca = (alturaFlauta, inicio, duracion) => notasDelLead.some((nota) => {
      const inicioLead = Number(nota.startStep) || 0;
      const durLead = Math.max(1, Number(nota.durationSteps) || 1);
      if (inicioLead >= inicio + duracion || inicioLead + durLead <= inicio) return false;
      if (durLead < 3 && inicioLead !== inicio) return false;
      const intervalo = Math.abs(Math.round(alturaFlauta) - Math.round(Number(nota.pitch))) % 12;
      return intervalo === 1 || intervalo === 11 || intervalo === 6;
    });
    return {
      gradoDe, alturaDe, claseDe, clasesDelAcorde, enRegistro, leadEn, tonica, registro,
      velocidadDelLead: (paso) => Number((leadEn(paso) || {}).velocity) || 84,
      // La nota que mejor convive: la pedida si no choca; si choca, el grado vecino más cercano que no.
      consonante(altura, inicio, duracion) {
        if (!choca(altura, inicio, duracion)) return altura;
        const grado = gradoDe(altura);
        for (const salto of [1, -1, 2, -2]) {
          const candidata = enRegistro(alturaDe(grado + salto));
          if (!choca(candidata, inicio, duracion)) return candidata;
        }
        return null;   // mejor callar que rozar
      },
      // La gracia se adelanta al pulso, como el cut del violín (celta-idiom): la nota principal no pierde valor.
      conCut(salida, altura, inicio, duracion, velocidad, adornar = true) {
        if (adornar && duracion >= 3) {
          const antesDelPulso = (typeof window.microShiftDePaso === 'function') ? window.microShiftDePaso(-0.22) : -0.035;
          salida.push({ pitch: Math.min(registro.techo + 2, alturaDe(gradoDe(altura) + 1)), startStep: inicio, durationSteps: 1,
            velocity: Math.max(1, Math.round(velocidad * 0.5)), graceMs: 35, microShift: antesDelPulso, selected: false });
        }
        salida.push({ pitch: altura, startStep: inicio, durationSteps: duracion, velocity: Math.max(1, Math.round(velocidad)), selected: false });
      },
    };
  }

  // El motivo de la canción: una célula y un contorno, sorteados por canción y fijos toda ella; el
  // desarrollo depende de la aparición (por compás absoluto, así cualquier clip la calcula igual).
  function motivoDeLaCancion(cancion) {
    const subgenero = String(window.UtilesDeClipMidi.recetaVivaDeCancion().subgenre || '').toLowerCase();
    const sorteoDelMotivo = hashDeterminista(cancion, 4099);
    const celula = (subgenero === 'escoces' && sorteoDelMotivo % 3 !== 0)
      ? CELULA_SCOTCH_SNAP : CELULAS_DEL_MOTIVO[sorteoDelMotivo % CELULAS_DEL_MOTIVO.length];
    const contorno = CONTORNOS_DEL_MOTIVO[(sorteoDelMotivo >>> 4) % CONTORNOS_DEL_MOTIVO.length];
    const contornoDeLaAparicion = (aparicion) => {
      const transformacion = aparicion % 4;
      if (transformacion === 1) return contorno.map((grado) => -grado);              // invertido
      if (transformacion === 2) return contorno.slice(0, -1).reverse().concat([0]);   // espejo
      return contorno;                                                               // 0 original, 3 adornado
    };
    return { celula, contornoDeLaAparicion };
  }

  function tocarMotivo(voz, motivo, salida, inicioPaso, finPaso, compasRelativo, aparicion) {
    const pasoDeLlegada = Math.min(finPaso - 1, inicioPaso + 4);
    const notaDeApoyo = voz.leadEn(pasoDeLlegada) || voz.leadEn(inicioPaso);
    const acorde = voz.clasesDelAcorde(compasRelativo);
    // Llegada: nota del acorde a una 3ª-6ª del violín, en registro de flauta.
    let llegada = voz.enRegistro(voz.alturaDe(voz.gradoDe(Number((notaDeApoyo || {}).pitch) || voz.tonica + 12) + 2));
    for (let intento = 0; intento < 3 && !acorde.has(voz.claseDe(llegada)); intento += 1) llegada = voz.enRegistro(voz.alturaDe(voz.gradoDe(llegada) + 1));
    const gradoDeLlegada = voz.gradoDe(llegada);
    const figura = motivo.contornoDeLaAparicion(aparicion);
    const velocidad = voz.velocidadDelLead(inicioPaso) * 0.86;
    const { celula } = motivo;
    celula.forEach(([desfase, duracion], indice) => {
      const inicio = inicioPaso + desfase;
      if (inicio >= finPaso) return;
      const gradoFigura = figura[Math.max(0, figura.length - celula.length + indice)] ?? 0;
      const alturaPedida = voz.enRegistro(voz.alturaDe(gradoDeLlegada + gradoFigura));
      const esUltima = indice === celula.length - 1;
      const durReal = Math.max(1, Math.min(esUltima ? Math.max(duracion, finPaso - inicioPaso - desfase) : duracion, finPaso - inicio));
      const altura = voz.consonante(alturaPedida, inicio, durReal);
      if (altura === null) return;
      if (esUltima && aparicion % 4 === 3) voz.conCut(salida, altura, inicio, durReal, velocidad);   // adornado
      else salida.push({ pitch: altura, startStep: inicio, durationSteps: durReal, velocity: Math.max(1, Math.round(velocidad * (indice === 0 ? 1.04 : 0.96))), selected: false });
    });
  }

  // RESPUESTA: los huecos del violín —nota larga (≥4 pasos) o silencio (≥3)—. La flauta entra dos pasos
  // después del ataque, cuando el violín ya está tendido. En el compás de cadencia contesta SIEMPRE en la
  // segunda mitad: la pregunta y la respuesta de la frase, aunque el violín no pare.
  function compasDeRespuesta(voz, motivo, salida, compas) {
    const { desde, hasta, compasRelativo, aparicion, esCadencia } = compas;
    const enCompas = voz.notasDelLead.filter((nota) => (Number(nota.startStep) || 0) >= desde && (Number(nota.startStep) || 0) < hasta);
    for (let indice = 0; indice < enCompas.length; indice += 1) {
      const inicio = Number(enCompas[indice].startStep) || 0;
      const fin = inicio + Math.max(1, Number(enCompas[indice].durationSteps) || 1);
      const siguiente = indice + 1 < enCompas.length ? Number(enCompas[indice + 1].startStep) || hasta : hasta;
      const hueco = Math.min(hasta, Math.max(fin, siguiente)) - (inicio + 2);
      if ((fin - inicio >= 4 || siguiente - fin >= 3) && hueco >= 4) {
        tocarMotivo(voz, motivo, salida, inicio + 2, Math.min(hasta, inicio + 2 + Math.max(4, hueco)), compasRelativo, aparicion);
        return;
      }
    }
    if (esCadencia) tocarMotivo(voz, motivo, salida, desde + 8, hasta, compasRelativo, aparicion);
  }

  // La nota de apoyo de la segunda en un medio compás: 3ª, 5ª o 6ª sobre el violín (la primera que sea
  // del acorde), en registro y a la octava más cercana a la anterior (una segunda no salta octavas
  // porque el violín las salte; medido, Fa#5 → Fa#4 entre dos medios compases).
  function apoyoDeLaSegunda(voz, notaDeApoyo, compasRelativo, anterior) {
    const acorde = voz.clasesDelAcorde(compasRelativo);
    const gradoLead = voz.gradoDe(Number(notaDeApoyo.pitch));
    let elegida = null;
    for (const salto of [2, 4, 5]) {
      const candidata = voz.alturaDe(gradoLead + salto);
      if (acorde.has(voz.claseDe(candidata))) { elegida = candidata; break; }
    }
    if (elegida === null) elegida = voz.alturaDe(gradoLead + 2);
    if (elegida > voz.registro.techo) elegida -= 12;   // 6ª por debajo si arriba no cabe
    if (elegida < voz.registro.suelo) elegida += 12;
    if (voz.registro.delBanco) elegida = voz.enRegistro(elegida);   // con el registro del banco una octava puede no bastar
    if (anterior !== null) {
      for (const desplazamiento of [-12, 12]) {
        const alternativa = elegida + desplazamiento;
        if (alternativa >= voz.registro.suelo && alternativa <= voz.registro.techo
            && Math.abs(alternativa - anterior) < Math.abs(elegida - anterior)) elegida = alternativa;
      }
    }
    return elegida;
  }

  // SEGUNDA: una nota por medio compás, tendida 6 pasos (8 en el cierre), y una corchea que conduce a la
  // siguiente —el grado de en medio o, si repite, la bordadura de arriba—. Devuelve la última altura.
  function compasDeSegunda(voz, motivo, salida, compas, alturaPrevia) {
    const { desde, hasta, compasRelativo, compasAbsoluto, aparicion, esCadencia, cancion, pasosPorCompas } = compas;
    const apoyos = [];
    let ultima = alturaPrevia;
    for (const mitad of [desde, desde + pasosPorCompas / 2]) {
      const notaDeApoyo = voz.leadEn(mitad) || voz.leadEn(mitad + 1);
      if (!notaDeApoyo) { apoyos.push(null); continue; }
      ultima = apoyoDeLaSegunda(voz, notaDeApoyo, compasRelativo, ultima);
      apoyos.push({ altura: ultima, paso: mitad });
    }
    apoyos.forEach((apoyo, indice) => {
      if (!apoyo) return;
      const velocidad = voz.velocidadDelLead(apoyo.paso) * 0.72;
      const ultimaDelCompas = indice === apoyos.length - 1;
      const esCierre = ultimaDelCompas && esCadencia;
      const larga = esCierre ? 8 : 6;
      const altura = voz.consonante(apoyo.altura, apoyo.paso, larga);
      if (altura === null) return;
      // Un cut de cada cuatro notas tendidas (y siempre en el cierre): adorno, no tic.
      voz.conCut(salida, altura, apoyo.paso, larga, velocidad, esCierre || hashDeterminista(compasAbsoluto, indice, cancion) % 4 === 0);
      if (esCierre) return;
      const siguiente = ultimaDelCompas ? null : apoyos[indice + 1];
      const gradoAqui = voz.gradoDe(altura);
      const gradoAlla = siguiente ? voz.gradoDe(siguiente.altura) : gradoAqui + 1;
      const gradoDePaso = gradoAlla === gradoAqui ? gradoAqui + 1 : gradoAqui + Math.sign(gradoAlla - gradoAqui);
      const pasoConduce = voz.consonante(voz.enRegistro(voz.alturaDe(gradoDePaso)), apoyo.paso + larga, 2);
      if (pasoConduce !== null) salida.push({ pitch: pasoConduce, startStep: apoyo.paso + larga, durationSteps: 2, velocity: Math.max(1, Math.round(velocidad * 0.85)), selected: false });
    });
    // La cadencia de una frase de "segunda" se cierra con el motivo (que así vuelve en cada frase).
    if (esCadencia && compasAbsoluto % 8 === 7) {
      for (let indice = salida.length - 1; indice >= 0; indice -= 1) {
        if ((Number(salida[indice].startStep) || 0) >= desde + 8) salida.splice(indice, 1);
      }
      tocarMotivo(voz, motivo, salida, desde + 8, hasta, compasRelativo, aparicion);
    }
    return ultima;
  }

  /**
   * opciones: { notasUnisono, notasDelLead, compasInicial, compases, pasosPorCompas, tonica, escala,
   * tradicionDeBanda, raizDelCompas, registro (el de registroDe; sin él, el de la travesera) }. Devuelve las notas del clip de la flauta (vacío = calla).
   */
  function componer(opciones) {
    const { notasUnisono, notasDelLead, compasInicial, compases, pasosPorCompas, tradicionDeBanda } = opciones;
    const voz = Object.assign(herramientasDeVoz(opciones), { notasDelLead });
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const motivo = motivoDeLaCancion(cancion);
    const papeles = tradicionDeBanda ? PAPELES_DE_BANDA : PAPELES_DE_SESION;
    const salida = [];
    let alturaPrevia = null;   // la última nota de apoyo de la segunda, para conducir la siguiente
    for (let compasRelativo = 0; compasRelativo < compases; compasRelativo += 1) {
      const compasAbsoluto = compasInicial + compasRelativo;
      const desde = compasRelativo * pasosPorCompas;
      const compas = {
        desde, hasta: desde + pasosPorCompas, compasRelativo, compasAbsoluto, cancion, pasosPorCompas,
        esCadencia: compasAbsoluto % 4 === 3,
        aparicion: Math.floor(compasAbsoluto / 4),
      };
      const papel = papeles[Math.floor(compasAbsoluto / 8) % papeles.length];
      if (papel === 'unisono') {
        for (const nota of notasUnisono) {
          const inicio = Number(nota.startStep) || 0;
          if (inicio >= compas.desde && inicio < compas.hasta) salida.push(nota);
        }
      } else if (papel === 'respuesta') {
        compasDeRespuesta(voz, motivo, salida, compas);
      } else {
        alturaPrevia = compasDeSegunda(voz, motivo, salida, compas, alturaPrevia);
      }
    }
    // Monofonía: la flauta no se pisa a sí misma (las gracias van aparte, con su graceMs).
    salida.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const principales = salida.filter((nota) => !nota.graceMs);
    for (let indice = 0; indice < principales.length - 1; indice += 1) {
      const fin = principales[indice].startStep + principales[indice].durationSteps;
      if (fin > principales[indice + 1].startStep) principales[indice].durationSteps = Math.max(1, principales[indice + 1].startStep - principales[indice].startStep);
    }
    // Vacío también vale: en la frase de RESPUESTA sin hueco que contestar, la flauta calla (antes caía
    // al unísono y la respuesta se convertía en doblaje).
    return salida;
  }

  window.SegundaVozCelta = { componer, registroDe, conPapeles: true };
})();
