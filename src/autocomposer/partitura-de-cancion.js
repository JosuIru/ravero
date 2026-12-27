/**
 * PARTITURA DE CANCIÓN — el tema se escribe ANTES que los clips (tanda 1b del plan del compositor,
 * docs/PLAN-COMPOSITOR-DE-CANCION-2026-09-08.md).
 * ============================================================================
 * Hasta hoy el motor componía al revés que un músico: cada generador escribía un clip de 1-2
 * compases mirando el acorde de ese compás, y el "tema" era lo primero que salía (song-theme lo
 * capturaba del lead; PeriodoDelSolista memorizaba el primer compás). Aquí el tema se COMPONE en
 * la frontera de canción, como lo haría un compositor, y los demás lo leen:
 *
 *   PERÍODO DE 8 COMPASES  =  antecedente (4) + consecuente (4)
 *     compás 1  A   el motivo: 3-5 notas con un contorno (salto + paso, o paso + salto)
 *     compás 2  A'  el motivo con el final movido un grado (se reconoce sin repetirse)
 *     compás 3  B   secuencia del motivo un grado arriba (el contraste)
 *     compás 4  ·   semicadencia: nota larga en la 5ª (la pregunta queda abierta)
 *     compás 5  A   el motivo otra vez
 *     compás 6  A'' el motivo llevado a su ÁPICE (la nota más alta de la frase, una sola vez)
 *     compás 7  B'  descenso hacia la dominante (2º o 5º grado)
 *     compás 8  ·   cadencia: nota larga en la tónica (la respuesta cierra)
 *
 * El tema vive en GRADOS de escala relativos a la tónica (no en semitonos): vale en cualquier
 * tonalidad, se transpone con la modulación y se cuadra a la escala viva al sonar. La rítmica
 * sale de un arquetipo por familia (el club en corcheas con huecos, la balada en blancas, la
 * banda sincopada). Determinista por canción (misma canción, mismo tema). El modo autor puede
 * fijarlo: PartituraDeCancion.fijarTema({ compases: [[{paso, grado, dur}]…] }).
 *
 * Quién lo lee: PeriodoDelSolista (lo expone en vez de memorizar el primer clip). song-theme lo
 * captura del lead como hasta ahora (ya es este tema) y lo reexpone.
 *
 * Knobs: window.PARTITURA_TEMA = false (vuelve a la captura). Diagnóstico: PartituraDeCancion.actual().
 */
(function () {
  'use strict';

  let partitura = null;
  let temaManual = null;

  function hash(seed, i) {
    let h = (Math.imul((Number(seed) || 0) ^ Math.imul(i + 1, 2654435761), 2246822519) >>> 0);
    h = (h ^ (h >>> 15)) >>> 0;
    return h;
  }
  function elegir(lista, seed, i) { return lista[hash(seed, i) % lista.length]; }

  // ARQUETIPOS RÍTMICOS por familia: pasos (de 16 por compás) donde cae cada nota del motivo y
  // su duración. El último de cada uno es la nota larga del motivo.
  const RITMOS = {
    // Club/EDM: corcheas con hueco y una nota que se sostiene (la topline cantable).
    club:   [[[0, 2], [2, 2], [4, 2], [8, 6]], [[0, 2], [4, 2], [6, 2], [8, 8]], [[2, 2], [4, 2], [6, 2], [10, 6]]],
    // Pop/banda: síncopa (la 2ª nota anticipada) y llegada larga.
    pop:    [[[0, 3], [3, 1], [4, 4], [8, 8]], [[0, 2], [3, 3], [6, 2], [8, 8]], [[2, 2], [4, 2], [6, 4], [10, 6]]],
    // Balada/lento: negras y blancas.
    lento:  [[[0, 4], [4, 4], [8, 8]], [[0, 4], [4, 2], [6, 2], [8, 8]], [[0, 6], [6, 2], [8, 8]]],
    // Urbano: tresillo insinuado y hueco.
    urbano: [[[0, 2], [3, 2], [6, 2], [8, 8]], [[0, 2], [2, 2], [6, 2], [10, 6]], [[2, 2], [4, 2], [8, 8]]],
    // MACHAQUE (2026-09-09, el usuario: "uno tocando melodías feas"). El tema de metal se estaba
    // componiendo con el arquetipo de POP —síncopa y llegada larga—, que es exactamente lo
    // contrario de lo que hace un riff de metal. Sus tres formas reales:
    //   · el GALOPE (corchea + dos semicorcheas), el pulso del heavy británico y de medio género;
    //   · el machaque en corcheas iguales, sin síncopa: la precisión ES el gesto;
    //   · el riff lento de tresillos, para el metal pesado.
    // Todos acaban en nota larga porque el riff de metal aterriza y se sostiene.
    // Lo comparten el metal y la ELECTRÓNICA DURA (industrial, dark, gabber, hardcore): los dos
    // mundos machacan, y a los cuatro les tocaba también el arquetipo de pop.
    machaque: [
      [[0, 2], [2, 1], [3, 1], [4, 2], [8, 8]],
      [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]],
      [[0, 3], [3, 3], [6, 2], [8, 8]],
    ],
  };

  // EL RITMO DEL MOTIVO SALE DE LA MÚSICA REAL (2026-12-01, piloto en soul; el usuario, al preguntar por creatividad y
  // música sorprendente: «tira»). Los arquetipos de arriba son TRES por familia: en 200 canciones seguidas de pop, soul
  // o rock el motivo nacía de 3 ritmos, y él no quiere «que dentro de dos meses me conozca todas las melodías». La
  // tabla de abajo son los dibujos de un compás (paso.duración) que usa la melodía de 874 canciones de pop reales
  // (POP909) en al menos 5 canciones distintas cada uno —vocabulario común, no la firma de ninguna—, de 3 a 6 notas y
  // que abren el compás: 376 en vez de 3. Solo ritmo: las alturas siguen saliendo del contorno, como siempre. Se sortea
  // por canción pesando por la raíz de las canciones en que sale (lo corriente sale más, lo raro también sale).
  // Para regenerarla o cambiar el filtro: node scripts/build/ritmos-de-motivo-desde-pop909.js --escribir
  // Las tablas (ritmos, el compás que sigue, contornos) viven en src/autocomposer/tablas-reales-de-motivo.js, GENERADO,
  // que se carga DESPUÉS de este archivo y las cuelga de PartituraDeCancion.tablasReales (se leen al componer, no al cargar).
  // Sin ese archivo cargado todo esto se apaga solo y el tema vuelve a los arquetipos y contornos escritos a mano.
  const tablasReales = () => (window.PartituraDeCancion && window.PartituraDeCancion.tablasReales) || { ritmos: [], seguidores: [], contornos: [] };
  // Los géneros de canción de la frase que cruza la barra, menos ACÚSTICO (medido al extender, 300 temas: canta por grados
  // conjuntos y con el ritmo real sus saltos de 4.ª pasaban de 1,2 a 2,0 por tema, y copla dejaba la frase encerrada) y
  // blues, que ya estaba fuera de aquella lista.
  // Acústico se VOLVIÓ A MEDIR el 12-03, ya con el contorno real (8 canciones, con y sin): sigue fuera. Canciones con
  // defecto 2 → 4 (FRASE-ENCERRADA nueva en las dos coplas, SALTARINA en copla y confesión) y sorpresa de ritmo 3,57 → 3,91.
  // + LOFI, SYNTHWAVE Y REGGAETÓN (2026-12-27; el usuario: «cuando llevas un rato oyendo siempre al final las melodías las
  // reconoces, es como que siempre son las mismas canciones»). Medido en 60 temas seguidos: pop, rock o soul abrían con
  // 58-60 ritmos distintos; lofi con 12 (uno de ellos 14 veces), synthwave con 16 y reggaetón con 13 (uno, 17 veces).
  const GENEROS_CON_RITMO_REAL_DE_MOTIVO = /^(soul|pop|rnb|rock|gospel|country|disco|funkrock|hiphop|grunge|funk|punk|lofi|synthwave|reggaeton)$/;
  let ritmosRealesLeidos = null;
  function ritmosReales() {
    if (!ritmosRealesLeidos) {
      ritmosRealesLeidos = tablasReales().ritmos.map((entrada) => {
        const [dibujo, canciones] = entrada.split(':');
        return { ritmo: dibujo.split(' ').map((nota) => nota.split('.').map(Number)), peso: Math.sqrt(Number(canciones) || 1) };
      });
    }
    return ritmosRealesLeidos;
  }
  // Sorteo por peso, determinista por canción: lo corriente sale más y lo raro también sale.
  function sortearPorPeso(candidatos, semilla, tirada) {
    let punto = (hash(semilla, tirada) / 4294967296) * candidatos.reduce((suma, entrada) => suma + entrada.peso, 0);
    for (const entrada of candidatos) { punto -= entrada.peso; if (punto <= 0) return entrada; }
    return candidatos[candidatos.length - 1];
  }
  const elegirRitmoReal = (semilla, tirada, distintoDe) => sortearPorPeso(ritmosReales().filter((entrada) => entrada.ritmo !== distintoDe), semilla, tirada).ritmo;
  // EL CONTORNO DEL MOTIVO TAMBIÉN SALE DE LA MÚSICA REAL (2026-12-03; el usuario: «continúa con lo que veas»). Medido
  // sobre código fresco: el ritmo de la melodía ya está dentro de lo real (sorpresa de ritmo 2,48; pop real 1,92, p90
  // 2,57) y lo que queda fuera es la ALTURA (3,66; pop real 2,92, p90 3,58). Y la forma del motivo salía de 6 contornos
  // escritos a mano o de las ~8 frases del banco del género: la misma falta de repertorio que tenía el ritmo. Aquí se
  // sortea entre los contornos de un compás del pop real con TANTAS NOTAS como el ritmo (352 en total, cada uno en ≥ 5
  // canciones y sin pasar de una quinta): ya no hace falta inventar la continuación. Donde el género tiene banco de
  // frases, el banco se queda una de cada tres canciones: es su idioma, escrito con criterio.
  let contornosRealesLeidos = null;
  function contornoReal(cuantasNotas, semilla, hayBancoDeFrases) {
    if (hayBancoDeFrases && hash(semilla, 15) % 3 === 0) return null;
    if (!contornosRealesLeidos) {
      contornosRealesLeidos = new Map();
      for (const entrada of tablasReales().contornos) {
        const [grados, canciones] = entrada.split(':');
        const contorno = grados.split(' ').map(Number);
        if (!contornosRealesLeidos.has(contorno.length)) contornosRealesLeidos.set(contorno.length, []);
        contornosRealesLeidos.get(contorno.length).push({ contorno, peso: Math.sqrt(Number(canciones) || 1) });
      }
    }
    const candidatos = contornosRealesLeidos.get(cuantasNotas) || [];
    return candidatos.length ? sortearPorPeso(candidatos, semilla, 16).contorno : null;
  }
  // LA RESPUESTA NO REPITE EL RITMO DE LA PREGUNTA (mismo día). Con el ritmo real, A y A' llevaban el mismo dibujo y, como
  // muchos dibujos reales ya traen su levare, tampoco los distinguía la anacrusa: el dibujo repetido de un compás al
  // siguiente subió de 7-9 % a 19-24 % (en lo real es el 1 %, p90 14 %). En la música real la respuesta empieza como
  // la pregunta y acaba de otra manera: A' toma un ritmo PARIENTE, otro dibujo real con los dos primeros ataques
  // iguales. Se reconoce por la cabeza y cambia por la cola. Sin pariente, el mismo ritmo.
  function ritmoPariente(ritmo, semilla, tirada) {
    const cabeza = `${ritmo[0][0]},${ritmo[1][0]}`;
    const parientes = ritmosReales().filter((entrada) => entrada.ritmo !== ritmo && `${entrada.ritmo[0][0]},${entrada.ritmo[1][0]}` === cabeza);
    return parientes.length ? parientes[hash(semilla, tirada) % parientes.length].ritmo : ritmo;
  }
  // El contorno tiene 3-5 notas y el ritmo real hasta 6: las que faltan siguen POR GRADOS en el sentido en que venía la
  // línea y se dan la vuelta cada dos (una carrera corta que vuelve), no el vaivén entre dos notas del himno: en una
  // voz cantada el trino de corcheas no es idioma, y repetir la última nota la deja plana.
  function continuarPorGrados(contorno, cuantas) {
    const salida = contorno.slice(0, cuantas);
    let sentido = salida.length >= 2 ? (Math.sign(salida[salida.length - 1] - salida[salida.length - 2]) || -1) : 1;
    let seguidosEnEsteSentido = 0;
    // …y SIN SALIR DEL ÁMBITO DEL CONTORNO (al extenderlo a los demás géneros de canción): la carrera añadida ensanchaba
    // el tema (los de más de una décima pasaban del 5 al 11 %) y con el tema más ancho la estrofa ya no cabía por debajo
    // del estribillo (CUMBRE-PLANA en gospel y grunge). Lo mismo que le pasó al levare en funk.
    const suelo = Math.min(...contorno);
    const techo = Math.max(...contorno, suelo + 1);
    while (salida.length < cuantas) {
      const ultima = salida[salida.length - 1];
      if (seguidosEnEsteSentido === 2 || ultima + sentido > techo || ultima + sentido < suelo) { sentido = -sentido; seguidosEnEsteSentido = 0; }
      salida.push(ultima + sentido);
      seguidosEnEsteSentido += 1;
    }
    return salida;
  }
  const indiceDeLaMasLarga = (notas) => notas.reduce((mejor, nota, i) => (nota.dur >= notas[mejor].dur ? i : mejor), 0);
  // La tabla está en semicorcheas de un compás de 4/4: solo vale donde el compás tiene esos 16 pasos.
  const usaRitmoReal = (genero, pasosPorCompas) => GENEROS_CON_RITMO_REAL_DE_MOTIVO.test(String(genero || '').toLowerCase()) && pasosPorCompas === 16 && ritmosReales().length > 1;
  // El compás de contraste de la secuencia: el mismo contorno sobre OTRO ritmo (real, o del resto de arquetipos de la familia).
  function compasDeContraste({ ritmo, contornoBase, gradoInicial, delta, semilla, conRitmoReal, arquetipos }) {
    const ritmoDeContraste = conRitmoReal ? elegirRitmoReal(semilla, 6, ritmo) : elegir(arquetipos.filter((otro) => otro !== ritmo), semilla, 6);
    const contornoDeContraste = conRitmoReal ? continuarPorGrados(contornoBase, ritmoDeContraste.length) : alargarContorno(contornoBase, ritmoDeContraste.length);
    return ritmoDeContraste.map(([paso, dur], i) => ({ paso, dur, grado: gradoInicial + contornoDeContraste[i] + delta }));
  }
  // EL MOTIVO DE DOS COMPASES (2026-12-02; el usuario, a «motivos de dos compases»: «dale»). Hasta hoy la idea de cada
  // canción cabía en UN compás y el segundo la repetía con otro final. En las canciones cuyo ritmo tiene
  // seguidor en la música real (139 de los 376; salen en casi la mitad de los sorteos), el segundo compás es LO QUE SIGUE: el ritmo que en el pop real viene detrás de ese
  // (motivo → ocho corcheas, cuatro negras → redonda…) y la línea CONTINÚA desde donde la dejó el primero, por grados y
  // sin salir del ámbito del motivo (la lección del levare y de la carrera: ensanchar el tema rompe verso/estribillo).
  // Las demás siguen con la respuesta pariente: las dos maneras de frasear conviven y hay más repertorio. Solo actúa en
  // las formas que llevan respuesta (período, abac y seis); la sentencia y el aab repiten el motivo tal cual.
  let seguidoresLeidos = null;
  function seguidoresDe(ritmo) {
    if (!seguidoresLeidos) {
      seguidoresLeidos = new Map();
      for (const entrada of tablasReales().seguidores) {
        const [pareja, canciones] = entrada.split(':');
        const [indice, dibujo] = pareja.split('>');
        const anterior = ritmosReales()[Number(indice)];
        if (!anterior) continue;
        if (!seguidoresLeidos.has(anterior.ritmo)) seguidoresLeidos.set(anterior.ritmo, []);
        seguidoresLeidos.get(anterior.ritmo).push({ ritmo: dibujo.split(' ').map((nota) => nota.split('.').map(Number)), peso: Math.sqrt(Number(canciones) || 1) });
      }
    }
    return seguidoresLeidos.get(ritmo) || [];
  }
  function seguidorDelMotivo(ritmo, semilla) {
    const seguidores = seguidoresDe(ritmo);
    return seguidores.length ? sortearPorPeso(seguidores, semilla, 14).ritmo : null;
  }
  function compasQueSigue(motivo, ritmoDelSeguidor) {
    const grados = motivo.map((nota) => nota.grado);
    const suelo = Math.min(...grados);
    const techo = Math.max(...grados, suelo + 1);
    let grado = grados[grados.length - 1];
    // Vuelve hacia donde empezó el motivo; si acabó donde empezó, hacia donde haya sitio.
    let sentido = Math.sign(grados[0] - grado) || (grado >= techo ? -1 : 1);
    return ritmoDelSeguidor.map(([paso, dur]) => {
      if (grado + sentido > techo || grado + sentido < suelo) sentido = -sentido;
      grado += sentido;
      return { paso, dur, grado };
    });
  }
  // La respuesta (A') con ritmo real: el compás que sigue (motivo de dos compases) o, si no, un ritmo pariente del de la
  // pregunta con el mismo contorno y `delta` en su nota de llegada.
  function respuestaConRitmoPariente(motivo, ritmo, contornoBase, gradoInicial, delta, semilla) {
    const seguidor = seguidorDelMotivo(ritmo, semilla);
    if (seguidor) return compasQueSigue(motivo, seguidor);
    const ritmoDeLaRespuesta = ritmoPariente(ritmo, semilla, 12);
    const contornoDeLaRespuesta = continuarPorGrados(contornoBase, ritmoDeLaRespuesta.length);
    const respuesta = ritmoDeLaRespuesta.map(([paso, dur], i) => ({ paso, dur, grado: gradoInicial + contornoDeLaRespuesta[i] }));
    const llegadaDeLaRespuesta = indiceDeLaMasLarga(respuesta);
    return respuesta.map((x, i) => (i === llegadaDeLaRespuesta ? { ...x, grado: x.grado + delta } : x));
  }

  // CONTORNOS del motivo en grados de escala relativos a su nota inicial (tantas entradas
  // como notas tenga el ritmo, se recortan o repiten la última).
  const CONTORNOS = [
    [0, 2, 1, 0],      // salto de 3ª y vuelta por grados (el más cantable)
    [0, -1, 0, 2],     // bordadura y salto arriba
    [0, 1, 2, 4],      // escala que sube a la 5ª
    [0, 0, 3, 2],      // nota repetida y salto de 4ª (el hook de club)
    [0, 4, 3, 2],      // salto de 5ª y descenso
    [0, -2, -1, 0],    // hacia abajo y vuelta
  ];
  // EL CANTO ANCESTRAL VA POR GRADOS (2026-10-26, censo SALTARINA en asiandub tabla-step, meditación y steppers: 38-43 %
  // de intervalos de paso, lo cantable ronda el 60-70 %). Atribuido con el arnés: el motivo del generador ya iba por
  // grados; lo que saltaba era el TEMA de la partitura, que para asiandub caía en la familia «pop» y sus contornos
  // son los del estribillo (salto de 3.ª, de 4.ª, de 5.ª). El alap de un raga, el canto nativo y la frase fantasmal
  // serpentean: el salto es el acento, no el enunciado. Mismos ritmos, contornos de un grado.
  const CONTORNOS_CONJUNTOS = [
    [0, 1, 2, 1],      // sube dos grados y vuelve uno
    [0, -1, 0, 1],     // bordadura inferior y un grado arriba
    [0, 1, 0, -1],     // bordadura superior y cae
    [0, -1, -2, -1],   // baja dos grados y vuelve
    [0, 1, 2, 3],      // escala que sube
    [0, 2, 1, 0],      // la única tercera: la más cantable, y vuelve por grados
  ];
  const GENEROS_QUE_CANTAN_POR_GRADOS = /^(asiandub|indian|nativeamerican|ingravidez|asia)$/;

  function familiaDe(genero) {
    const g = String(genero || '').toLowerCase();
    if (/^(house|deephouse|techhouse|techno|minimal|trance|psytrance|goa|edm|acid|breakbeat|drumandbass|dubstep|synthwave|fusion|hardtechno)$/.test(g)) return 'club';
    if (/^(trap|drill|hiphop|reggaeton|raggamuffin|lofi|afrobeats)$/.test(g)) return 'urbano';
    if (/^(metal|deathmetal|heavymetal|metalcore|thrash|punk|hardcorepunk|hardrock|grunge|postpunk)$/.test(g)) return 'machaque';
    // Electrónica dura: 4x4 sin síncopa de pop. Y jungle es ritmo roto, no pop.
    if (/^(industrial|taller|dark|gabber|hardcore|palimpsesto-hard)$/.test(g)) return 'machaque';
    if (/^(jungle)$/.test(g)) return 'club';
    if (/^(rnb)$/.test(g)) return 'urbano';
    // DISCO es pop a propósito (2026-10-29): bajo el four-on-the-floor, el tema es un gancho CANTADO de canción, con
    // la síncopa de la voz de diva — no el motivo corto y repetido del club.
    if (/^(disco)$/.test(g)) return 'pop';
    if (/^(ambient|newage|chillout|cinematic|classical|orchestral|medieval|ingravidez|orbita|palimpsesto|bossanova|acustico)$/.test(g)) return 'lento';
    return 'pop';
  }

  // EL BANCO DE FRASES COMO SEMILLA (2026-09-09, el usuario: "¿puedes añadir más frases o cómo ves
  // eso?"). El banco tiene 216 frases idiomáticas escritas a mano en 27 géneros, y hasta aquí solo
  // se usaban COMO MELODÍA ENTERA — que es justo donde se agotan: con ocho por género y canciones
  // de 96 compases, el usuario oye la misma melodía ("las de deephouse se parecen", "flamenco se
  // atasca"). Usadas como SEMILLA rinden mucho más: se toma el contorno de una frase real del
  // género (los intervalos entre sus primeras notas) y el tema lo desarrolla con su período
  // completo — A, A', secuencia, ápice, descenso y cadencia. Ocho frases por ocho desarrollos por
  // doce tonalidades no se agotan, y el idioma sigue siendo el que escribió alguien con criterio.
  // …MENOS EN PUNK (2026-12-25, juez: la solista SALTARINA en cuatro caras, 43-50 % de paso). Su banco son riffs de rítmica:
  // machacan la tónica y rebotan en ella («punk-octave-jump»: 0 12 0 12 7), y el tema que salía de ahí era «La Sol La La Sol»
  // a semicorcheas, de octava en octava, a 186 BPM. Lo que lleva la solista en el estribillo es lo que corea la sala: el
  // motivo sale de los contornos y ritmos de voz cantada (arriba, con rock y grunge). El banco sigue para la frase entera.
  const GENEROS_CON_BANCO_DE_RIFFS = /^punk$/;
  function contornoDelBanco(cancion, genero) {
    if (GENEROS_CON_BANCO_DE_RIFFS.test(String(genero || '').toLowerCase())) return null;
    try {
      if (!window.PhraseBank || typeof window.PhraseBank.pickPhrase !== 'function') return null;
      const frase = window.PhraseBank.pickPhrase(genero, cancion);
      const notas = frase && Array.isArray(frase.notes) ? frase.notes.filter((n) => n && n[0] !== null && Number.isFinite(Number(n[0]))) : null;
      if (!notas || notas.length < 3) return null;
      // Los grados relativos a la primera nota, en pasos de escala aproximados: la frase está en
      // semitonos y el tema piensa en grados, así que se convierte por la escala mayor/menor de
      // referencia (2 semitonos por grado, con el redondeo que da el contorno).
      const base = Number(notas[0][0]);
      const pasos = notas.slice(0, 5).map((n) => semitonosAGrados(Number(n[0]) - base));
      return pasos.length >= 3 ? pasos : null;
    } catch (e) { window.RedDeFallos?.avisar(e, 'PartituraDeCancion.contornoDelBanco'); return null; }
  }

  // SEMITONOS → GRADOS, IGUAL HACIA ARRIBA QUE HACIA ABAJO (2026-10-06, revisión de compositores).
  // `Math.round(s / 2)` no es simétrico: redondea −1,5 a −1, así que una 3ª menor que SUBE daba
  // una 3ª y la que BAJA, una 2ª; un semitono que baja daba 0 (nota repetida) y la octava, una
  // 7ª. Los contornos descendentes del banco —la mitad de las cadencias— salían aplastados. Ahora
  // el intervalo se mide sin signo contra la escala diatónica (las dos 2ª son un paso, las dos 3ª
  // son dos, el tritono cuenta como 4ª aumentada) y se le devuelve el signo.
  // (El knob que volvía al redondeo antiguo se inlinó el 2026-10-17: once días sin queja.)
  const GRADOS_POR_SEMITONO = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
  function semitonosAGrados(semitonos) {
    const distancia = Math.abs(Math.round(semitonos));
    const grados = Math.floor(distancia / 12) * 7 + GRADOS_POR_SEMITONO[distancia % 12];
    return semitonos < 0 ? -grados : grados;
  }

  // EL COMPÁS PROPIO MANDA SOBRE EL ARQUETIPO (2026-09-09, el usuario: "flamenco no suena como
  // debe"). El motor ya sabe dónde apoya cada uno de estos géneros y lo PUBLICA: la soleá y la
  // bulería en los pasos 0-5-9, la siguiriya en 0-2-4-7-10, el aksak balcánico y el iqa árabe en
  // los suyos. El compositor simbólico y la rejilla de acentos ya los consultan; esta partitura,
  // escrita hoy, no — así que le colocaba al tema los acentos de un pop encima de un compás de
  // 12. Eso es exactamente el bug de "la melodía acentúa en 4/4 contra el compás propio" que ya
  // costó una sesión en julio, reintroducido por otra puerta.
  // (Deuda anotada: esta consulta está copiada en tres sitios más —symbolic-composer,
  // shared-accent-grid y maqam-idiom—; merece una función canónica el día que se toquen.)
  function acentosDelGenero(genero) {
    const g = String(genero || '').toLowerCase();
    try {
      if (g === 'flamenco' && typeof window.flamencoAcentosDelPalo === 'function') return window.flamencoAcentosDelPalo();
      if (g === 'arabic' && typeof window.arabicAcentosDelIqa === 'function') return window.arabicAcentosDelIqa();
      if (/^balkan/.test(g) && typeof window.balkanAcentosDelAksak === 'function') return window.balkanAcentosDelAksak();
    } catch (e) { window.RedDeFallos?.avisar(e, 'PartituraDeCancion.acentosDelGenero'); }
    return null;
  }

  // El motivo cae en los apoyos del compás y dura hasta el siguiente: así el tema RESPIRA con el
  // palo en vez de contra él. La última se sostiene hasta el fin del compás, como el remate.
  function ritmoDesdeAcentos(acentos, pasosPorCompas) {
    const ac = acentos.filter((p) => Number.isFinite(Number(p)) && p >= 0 && p < pasosPorCompas)
      .slice(0, 5).sort((a, b) => a - b);
    if (ac.length < 2) return null;
    return ac.map((paso, i) => {
      const siguiente = (i + 1 < ac.length) ? ac[i + 1] : pasosPorCompas;
      return [paso, Math.max(1, siguiente - paso)];
    });
  }

  // EL LEAD DE HIMNO (2026-10-13, tanda 2 de docs/PLAN-CLUB-VIVO-2026-10-13.md; el usuario sobre el lead de
  // trance: «a veces como muy básico»). Medido: 3-4 notas por compás en todas las secciones y 0-6 % de
  // semicorcheas en el drop; el tema de trance y edm salía con el arquetipo `club` (cuatro corcheas) en 6 de
  // sus 8 compases. El lead de himno vive de la síncopa 3-3-2, de la semicorchea que arranca y del vaivén entre
  // dos notas; la secuencia cambia de célula (el contraste) y el descenso baja en carrera hacia la dominante.
  // Knob: window.LEAD_DE_HIMNO = false (vuelve al arquetipo de club).
  const GENEROS_DE_HIMNO = /^(trance|edm)$/;
  const RITMOS_DE_HIMNO = [
    [[0, 3], [3, 3], [6, 2], [8, 2], [10, 2], [12, 4]],          // 3-3-2 y corcheas que llegan
    [[0, 1], [1, 1], [2, 2], [4, 3], [7, 3], [10, 2], [12, 4]],  // la semicorchea que arranca y se abre
    [[0, 4], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2]],          // nota tenida y el 3-3-2 al final
  ];
  const CARRERA_DE_HIMNO = [[0, 2], [2, 2], [4, 1], [5, 1], [6, 1], [7, 1], [8, 8]];
  // CADA HIMNO CON SU LLEGADA Y SU CARRERA (2026-11-05, el usuario: «las frases del lead de trance se parecen mucho entre
  // canciones»). Medido en 6 canciones de trance: las notas del motivo cambian, pero el compás 8 era SIEMPRE [1, 0] (la
  // penúltima un grado sobre la tónica), la semicadencia siempre bajaba por grados a la quinta y el compás 7 era siempre
  // la misma carrera hacia abajo: la misma plantilla de período en todas. Por canción (semilla), una de cuatro llegadas
  // —bajando por grado, subiendo desde abajo, en arpegio, en salto que cae— para cadencia y semicadencia, y una de cuatro
  // carreras con uno de tres ritmos. La nota larga de la carrera sigue en el paso 8 (la cuadra el acorde) y en el mismo
  // grado final, para que la cadencia llegue igual.
  const MANERAS_DE_LLEGAR = ['baja', 'sube', 'arpegio', 'salto'];
  function gradosDeLaLlegada(destino, notas, manera) {
    const previas = notas - 1;
    const escalones = Array.from({ length: previas }, (_, i) => previas - i);   // …3, 2, 1 grados antes del destino
    const delante = escalones.map((distancia) => {
      if (manera === 'sube') return destino - distancia;
      if (manera === 'arpegio') return destino + 2 * distancia;
      if (manera === 'salto') return destino + (distancia === 1 ? 4 : 4 + distancia);
      return destino + distancia;
    });
    return delante.concat(destino);
  }
  const RITMOS_DE_CARRERA = [CARRERA_DE_HIMNO, [[0, 1], [1, 1], [2, 1], [3, 1], [4, 2], [6, 2], [8, 8]], [[0, 2], [2, 1], [3, 1], [4, 2], [6, 1], [7, 1], [8, 8]]];
  const CARRERAS = {
    cae: (apice) => [1, 2, 3, 4, 5, 6, 7].map((k) => apice - k),
    vaiven: (apice) => [1, 3, 2, 4, 3, 5, 7].map((k) => apice - k),
    escalones: (apice) => [1, 1, 3, 3, 5, 6, 7].map((k) => apice - k),
    arpegio: (apice) => [1, 3, 5, 3, 5, 6, 7].map((k) => apice - k),
  };

  // Contorno de n notas: las que faltan oscilan entre las dos últimas (el vaivén), no repiten la última.
  function alargarContorno(contorno, n) {
    const salida = contorno.slice(0, n);
    const k = contorno.length;
    while (salida.length < n) salida.push(k >= 2 ? contorno[(salida.length - k) % 2 === 0 ? k - 2 : k - 1] : contorno[k - 1]);
    return salida;
  }

  // POR GRADOS (2026-10-16, PLAN-DIEZ F3.5). El lector `melodia` mide el paso de la voz principal en 32 % y el
  // corpus real (Nottingham + Bach, boletin:franjas) va de 49 a 74: la línea saltaba más de lo que cantaba
  // (SALTARINA en el 67 % de las canciones). Los saltos vienen de aquí: los contornos de 3ª/4ª/5ª, el ápice,
  // la 5ª de la semicadencia. Un cantante no los evita, LLEGA a ellos: antes de un salto de 4ª o más, la nota
  // anterior cede su segunda mitad a una nota de paso a un grado del destino. No cambia ritmo de apoyos ni
  // destinos; añade la nota de paso donde hay sitio (duración ≥ 2). Knob: TEMA_POR_GRADOS = false.
  function porGrados(compas) {
    const salida = [];
    for (let i = 0; i < compas.length; i += 1) {
      const nota = compas[i]; const siguiente = compas[i + 1];
      const salto = siguiente && !siguiente.saltoBuscado ? siguiente.grado - nota.grado : 0;   // el salto de la apuesta no se rellena
      // LA TERCERA SOBRE NOTA LARGA TAMBIÉN SE RELLENA (2026-10-17, PLAN-DIEZ F3: boletín «melodía saltarina»).
      // Con el banco de frases el contorno sale de la CARA, y las frases de cara son licks y arpegios: en la página
      // el motivo de country honky-tonk era 2-4-6-4 (68 % de terceras), el de la balada de pop 2-3-5-3 (48 %), y la
      // voz que canta lo llevaba tal cual (synthpop: la mitad de los intervalos del verso, terceras; 36 % de paso
      // contra el 60-70 % de lo cantable). Solo sobre una negra o más (dur ≥ 4): partida en dos corcheas sigue
      // siendo cantable; las cortas se quedan, que el arpegio rápido también es idioma.
      // Knob: window.TEMA_RELLENA_TERCERAS = false (solo los saltos de cuarta o más, como antes).
      const rellenaLaTercera = window.TEMA_RELLENA_TERCERAS !== false && Math.abs(salto) === 2 && nota.dur >= 4 && !nota.dePaso;
      if (siguiente && ((Math.abs(salto) >= 3 && nota.dur >= 2) || rellenaLaTercera)) {
        const primera = Math.ceil(nota.dur / 2);
        const resto = nota.dur - primera;
        // EL SALTO GRANDE SE RELLENA ENTERO SI CABE (2026-10-18, censo del boletín: clásica pastoral 39 % de saltos de 5+
        // semitonos, 108 desde notas largas). Una sola nota de aproximación deja la quinta en cuarta + paso: sigue
        // saltando. Si la mitad cedida da para más, la línea baja (o sube) por grados hasta el destino —hasta tres notas
        // de paso, una por semicorchea como poco—, que es como un cantante llega a una quinta. Destinos y apoyos, igual.
        // Knob: window.TEMA_RELLENA_EL_SALTO = false (una sola nota de paso, como antes).
        const pasos = window.TEMA_RELLENA_EL_SALTO === false ? 1 : Math.max(1, Math.min(Math.abs(salto) - 1, resto, 3));
        salida.push({ ...nota, dur: primera });
        let paso = nota.paso + primera;
        for (let k = pasos; k >= 1; k -= 1) {
          const dur = k === 1 ? nota.paso + nota.dur - paso : Math.floor(resto / pasos);
          salida.push({ paso, dur, grado: siguiente.grado - Math.sign(salto) * k, dePaso: true });
          paso += dur;
        }
      } else salida.push({ ...nota });
    }
    return salida;
  }

  // UN TEMA POR GÉNERO Y CANCIÓN (2026-10-17, ronda nocturna). La semilla era solo el contador de canción: la
  // canción n de pop, rock y metal tenía el MISMO contorno, arranque, variación y ápice (censo: 68 temas distintos
  // en 126 grabaciones; la primera canción tras cargar cantaba lo mismo en todos los géneros). El género entra en
  // la semilla; el ritmo sigue siendo el de su familia. Knob: TEMA_POR_GENERO = false (la semilla de antes).
  function semillaDelTema(cancion, genero) {
    if (window.TEMA_POR_GENERO === false) return cancion;
    let h = 2166136261 >>> 0; const texto = String(genero || '').toLowerCase();
    for (let i = 0; i < texto.length; i += 1) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return ((Math.abs(Math.round(Number(cancion) || 0)) ^ h) >>> 0);
  }

  // LA FORMA DE LA FRASE, POR CANCIÓN (2026-10-19, PLAN-DIEZ F3.1). Todos los temas eran el mismo período —A A' B ½ | A
  // A'' B' ‖— con la misma llegada de 4+12: lo que cambiaba era el motivo, no la manera de decirlo, y el oído reconoce
  // la plantilla antes que el motivo. Ahora cada canción elige una de cuatro formas de 8 compases que se escriben de
  // verdad en el repertorio, pesadas por familia:
  //   · período   A A' B ½ | A Á B' ‖   antecedente y consecuente paralelos (el de siempre)
  //   · sentencia A A B ½ | F F+ Á ‖    la idea dicha dos veces, luego troceada y acelerando hasta la cumbre (Beethoven,
  //                                     y medio pop de estribillo: «la frase que se acelera»)
  //   · aab       A ½ A ½ | B Á B' ‖    bar form: dos frases cortas iguales y una larga que contesta (el blues, el
  //                                     coral, el hook urbano de dos compases que vuelve)
  //   · abac      A A' B ½ | A A' Á ‖   la segunda mitad empieza igual y se desvía a la cumbre (el estándar de musical)
  //   · seis      A A' B ½ | Á ‖ e ‖    FRASE DE 6 CON EXTENSIÓN CADENCIAL (3.1 2/2): el consecuente se comprime a dos
  //                                     compases y cadencia en el 6; el 7 y el 8 repiten la fórmula 3-2-1 como coda (el
  //                                     minueto, la canción popular que «remata dos veces»). Frases de 6 o 10 de verdad
  //                                     romperían el marco del que viven la voz, el solista, el coro de blues y las
  //                                     secciones múltiplo de 8; dentro del marco, el oído oye 4 + 2 + 2.
  // El marco no se mueve: 8 compases, nota larga al final del 4 y del 8 (ahí contesta el lick de VozQueCanta) y una sola
  // cumbre. Knob: window.TEMA_CON_FORMA = false (siempre período, llegada de 4+12).
  const FORMAS_POR_FAMILIA = {
    lento: ['periodo', 'periodo', 'periodo', 'abac', 'abac', 'aab', 'aab', 'sentencia', 'seis', 'seis'],
    pop: ['periodo', 'periodo', 'sentencia', 'sentencia', 'aab', 'aab', 'abac', 'abac', 'seis'],
    club: ['periodo', 'periodo', 'sentencia', 'sentencia', 'sentencia', 'abac', 'abac', 'aab'],
    urbano: ['aab', 'aab', 'aab', 'sentencia', 'sentencia', 'periodo', 'abac'],
    machaque: ['sentencia', 'sentencia', 'sentencia', 'aab', 'aab', 'aab', 'periodo'],
  };
  function elegirForma(familia, semilla) { return elegir(FORMAS_POR_FAMILIA[familia] || FORMAS_POR_FAMILIA.pop, semilla, 8); }
  // Las llegadas: [paso, dur] de las notas que caen a la nota larga (la última). La penúltima va un grado por encima
  // (2 → 1 en la cadencia), la antepenúltima dos.
  const LLEGADAS = [[[0, 4], [4, 12]], [[0, 8], [8, 8]], [[0, 2], [2, 2], [4, 12]], [[0, 6], [6, 10]]];
  // La FRAGMENTACIÓN de la sentencia: la primera mitad del motivo, comprimida a medio compás y dicha dos veces, la
  // segunda un grado más arriba. El motivo se oye entero en los compases 1-2 y aquí solo su cabeza, más deprisa.
  function fragmentado(motivo, desplazamiento, pasosPorCompas) {
    const mitad = Math.floor(pasosPorCompas / 2);
    const cabeza = motivo.slice(0, Math.max(2, Math.ceil(motivo.length / 2)));
    const inicio = cabeza[0].paso;
    const ultimaDeLaCabeza = cabeza[cabeza.length - 1];
    const escala = Math.min(1, mitad / Math.max(1, ultimaDeLaCabeza.paso + ultimaDeLaCabeza.dur - inicio));
    // Dos notas de la cabeza pueden caer en el mismo paso al comprimirla (con los ritmos reales, de hasta seis notas, pasa:
    // dos semicorcheas seguidas a la mitad de tamaño): se queda la primera, o saldrían dos notas a la vez en una voz sola.
    const comprimida = cabeza.map((nota) => ({ paso: Math.round((nota.paso - inicio) * escala), dur: Math.max(1, Math.round(nota.dur * escala)), grado: nota.grado }))
      .filter((nota, i, todas) => i === 0 || nota.paso > todas[i - 1].paso)
      .map((nota, i, todas) => ({ ...nota, dur: Math.max(1, Math.min(nota.dur, (i + 1 < todas.length ? todas[i + 1].paso : mitad) - nota.paso)) }));
    return [0, 1].flatMap((vez) => comprimida.map((nota) => ({ ...nota, paso: nota.paso + vez * mitad, grado: nota.grado + desplazamiento + vez })));
  }

  // La cumbre que BAJA en el mismo compás (sentencia y abac no tienen compás de descenso): sube por grados a la cumbre
  // en la primera mitad (comprimir el compás del ápice dejaba saltos de 4ª en semicorcheas, que nadie rellena) y baja
  // en la segunda hasta un grado por encima de donde arranca la cadencia.
  function apiceQueBaja(compasApice, destino, pasosPorCompas) {
    const mitad = Math.floor(pasosPorCompas / 2);
    const ultima = compasApice[compasApice.length - 1];
    const arriba = [{ paso: 0, dur: 2, grado: ultima.grado - 2 }, { paso: 2, dur: 2, grado: ultima.grado - 1 }, { paso: 4, dur: mitad - 4, grado: ultima.grado }];
    // Hasta seis escalones (antes cuatro): con la cumbre alta el último caía a una 6ª de la cadencia, un salto tras la
    // carrera que nadie compensa.
    const escalones = Math.max(1, Math.min(6, ultima.grado - destino - 1));
    const durDelEscalon = Math.max(1, Math.floor(mitad / escalones));
    const abajo = Array.from({ length: escalones }, (_, i) => ({ paso: mitad + i * durDelEscalon, dur: i === escalones - 1 ? pasosPorCompas - mitad - i * durDelEscalon : durDelEscalon, grado: ultima.grado - 1 - i }));
    return arriba.concat(abajo);
  }

  // La CODA de la frase de 6: la fórmula de la cadencia (3-2-1 sobre la tónica) dicha dos veces en medio compás cada
  // una, la segunda un poco más larga en su tónica: remata lo que ya cerró el compás 6 sin abrir nada nuevo.
  function ecoCadencial(tonica, pasosPorCompas) {
    const mitad = Math.floor(pasosPorCompas / 2);
    const cuarto = Math.max(1, Math.floor(mitad / 4));
    const formula = (desde, final) => [{ paso: desde, dur: cuarto, grado: tonica + 2 }, { paso: desde + cuarto, dur: cuarto, grado: tonica + 1 }, { paso: desde + 2 * cuarto, dur: final, grado: tonica }];
    return formula(0, mitad - 2 * cuarto).concat(formula(mitad, pasosPorCompas - mitad - 2 * cuarto));
  }

  // LA COSTURA ENTRE COMPASES (mismo día). porGrados rellena los saltos dentro del compás; la sentencia y el aab repiten
  // el motivo tras su nota larga, y de esa nota a la cabeza del motivo hay a menudo una 4ª o una 5ª (medido en el tema
  // simbólico: 64 % de paso frente al 67 % del período). Si la nota final de un compás es larga (una negra o más) y el
  // siguiente arranca a 3 grados o más, su último tiempo pasa a una nota de paso. No en los compases 4 y 8: ahí la voz
  // respira y contesta el lick.
  const COMPASES_QUE_RESPIRAN = new Set([3, 7]);
  function enlazarCompases(compases, pasosPorCompas) {
    return compases.map((compas, indice) => {
      const siguiente = compases[indice + 1];
      const ultima = compas[compas.length - 1];
      if (!siguiente || !siguiente.length || !ultima || COMPASES_QUE_RESPIRAN.has(indice) || ultima.dur < 4) return compas;
      if (siguiente[0].arranqueBajo) return compas;   // a la nota grave de la apuesta de octava no se baja por escalera: se cae y se salta
      const salto = siguiente[0].grado - ultima.grado;
      if (Math.abs(salto) < 3 || ultima.paso + ultima.dur < pasosPorCompas - 2) return compas;
      // Toda la escalera, no una sola nota de paso (una sola dejaba 7 → 4 → 3: el salto, un grado antes).
      const resto = Math.floor(ultima.dur / 2);
      const pasos = Math.max(1, Math.min(Math.abs(salto) - 1, 3, resto));
      const durDelPaso = Math.max(1, Math.floor(resto / pasos));
      const escalera = Array.from({ length: pasos }, (_, k) => ({ paso: ultima.paso + ultima.dur - (pasos - k) * durDelPaso, dur: durDelPaso,
        grado: siguiente[0].grado - Math.sign(salto) * (pasos - k), dePaso: true }));
      return compas.slice(0, -1).concat([{ ...ultima, dur: ultima.dur - pasos * durDelPaso }], escalera);
    });
  }

  // LA FRASE CRUZA LA BARRA (2026-12-01; el usuario: «compone de maravilla, pero ir al siguiente escalón», y tras oír
  // el piloto de soul contra lo de antes: «suena mejor, extiéndelo» → pop, rnb, rock, gospel y country). Medido contra 874 melodías de pop real (reportes/piloto-juez-llega/por-compas.js): la voz real ataca en
  // el 4.º tiempo en el 78 % de sus compases (p10 51 %) y casi nunca repite el dibujo de ataques del compás anterior
  // (1 %, p90 14 %); la de Ravero atacaba en el 4.º tiempo en el 35 % (soul) y repetía el dibujo en el 34 %. La causa
  // está aquí: el arquetipo es de UN compás —motivo en la primera mitad y nota larga hasta la barra— y el período lo
  // dice en seis de sus ocho compases, así que cada compás se cierra sobre sí mismo. Un cantante no para en cada
  // barra: el final de la nota larga lo gasta en la ANACRUSA, una o dos corcheas que caminan por grados hacia la
  // primera nota del compás siguiente, y la frase se oye de dos compases. Por canción (semilla) uno de cada cuatro
  // compases conserva su nota larga entera, para que el levare no sea otro molde. No en los compases 4 y 8, ni en uno
  // de (semi)cadencia —el aab y la frase de seis las llevan en otros compases—: ahí la voz respira y contesta el lick.
  // Y el compás de contraste (la secuencia) lleva OTRO ritmo de su familia, como ya hacía
  // el himno. Solo los géneros de canción donde se midió el molde; el club, el metal y lo lento tienen su idioma y no
  // se tocan sin medirlos. Medido en 12 canciones (dos por género) con y sin: 4.º tiempo 35 → 61 % de media, el dibujo
  // repetido baja en todas, el tema vuelve más en las doce y el lector `melodia` no gana ningún hallazgo. Sin knob: se
  // midió con uno y se quitó al aprobarlo el oído (para volver atrás, vaciar la lista de géneros).
  // SEGUNDA TANDA (mismo día, «dales»): disco, funkrock, hiphop, acústico y grunge, medidos igual (dos canciones con y
  // sin): el 4.º tiempo sube en las diez y cuatro pierden FRASE-ENCERRADA. FUERA A PROPÓSITO, que también se midió:
  //   · blues — shuffle pierde el reposo de la frase (65 → 26 %, gana FRASE-SIN-REPOSO): su frase corta de dos compases
  //     con silencio ES el idioma, y delta ni se mueve (su solista no sale del tema);
  // FUNK ENTRÓ DESPUÉS (misma noche): en jazz-funk el estribillo dejaba de subir sobre la estrofa (13 → 0 semitonos);
  // era el levare ensanchando el tema (ver conAnacrusas). Con el levare dentro del ámbito, tres canciones de funk:
  // 4.º tiempo 22 → 53, 53 → 69 y 53 → 72 %, el estribillo sube lo mismo que antes y ningún hallazgo nuevo.
  const GENEROS_DE_FRASE_QUE_CRUZA_LA_BARRA = /^(soul|pop|rnb|rock|gospel|country|disco|funkrock|hiphop|acustico|grunge|funk)$/;
  function fraseCruzaLaBarra(genero) {
    return GENEROS_DE_FRASE_QUE_CRUZA_LA_BARRA.test(String(genero || '').toLowerCase());
  }
  // EL LEVARE NO ENSANCHA EL TEMA (2026-12-01, noche). Medido en funk jazz-funk: con el levare el estribillo dejaba de
  // subir sobre la estrofa (13 → 0 semitonos, CUMBRE-PLANA). El levare se acerca al destino desde dos grados, y si el
  // destino es la nota más grave (o más aguda) del tema, queda por fuera de su ámbito; VozQueCanta decide con ese
  // ámbito si la estrofa cabe por debajo del estribillo (y el atril, en qué octava cabe el tema), y un grado de más
  // abajo bastaba para que no cupiera. Las notas del levare se quedan dentro de lo que el tema ya abarcaba: si por su
  // lado se salen, llegan por el otro; si tampoco, el levare se acorta a una corchea, y si ni así, la nota larga se queda.
  function conAnacrusas(compases, pasosPorCompas, semilla, compasesDeLlegada) {
    const corchea = Math.max(1, Math.floor(pasosPorCompas / 8));
    const inicioDelUltimoTiempo = pasosPorCompas - 2 * corchea;
    const gradosDelTema = compases.flatMap((compas) => compas.map((nota) => nota.grado));
    const gradoMasGrave = Math.min(...gradosDelTema); const gradoMasAgudo = Math.max(...gradosDelTema);
    const cabeEnElTema = (grado) => grado >= gradoMasGrave && grado <= gradoMasAgudo;
    return compases.map((compas, indice) => {
      const siguiente = compases[indice + 1];
      const notaLarga = compas[compas.length - 1];
      if (!siguiente || !siguiente.length || !notaLarga || COMPASES_QUE_RESPIRAN.has(indice) || compasesDeLlegada.has(indice) || siguiente[0].arranqueBajo) return compas;   // ni levare hacia la nota grave de la apuesta (grunge, 12-16: una nota suelta a 53 al final de la frase)
      // Ya enlazado por la costura (su escalera vive en el último tiempo), o la última no llega a la barra: se queda.
      if (compas.some((nota) => nota.paso >= inicioDelUltimoTiempo) || notaLarga.paso + notaLarga.dur < pasosPorCompas) return compas;
      const maneraDelLevare = hash(semilla, 20 + indice) % 4;   // 0: nota larga entera · 1: una corchea · 2 y 3: dos corcheas
      if (maneraDelLevare === 0) return compas;
      // La nota larga tiene que seguir siendo una llegada: le queda al menos una negra, o el levare es de una sola corchea.
      const cabenDos = notaLarga.paso + 2 * corchea <= inicioDelUltimoTiempo;
      const cabeUna = notaLarga.paso + 2 * corchea <= pasosPorCompas - corchea;
      const notasQueCaben = maneraDelLevare >= 2 && cabenDos ? 2 : (cabeUna ? 1 : 0);
      if (!notasQueCaben) return compas;
      const destino = siguiente[0].grado;
      // Por el lado desde el que viene la nota larga; si ya está en el destino, la bordadura inferior.
      const ladoDeLaNotaLarga = notaLarga.grado > destino ? 1 : -1;
      const gradosDelLevare = (cuantas, lado) => Array.from({ length: cuantas }, (_, k) => destino + lado * (cuantas - k));
      const candidatos = [[notasQueCaben, ladoDeLaNotaLarga], [notasQueCaben, -ladoDeLaNotaLarga], [1, ladoDeLaNotaLarga], [1, -ladoDeLaNotaLarga]]
        .map(([cuantas, lado]) => gradosDelLevare(cuantas, lado));
      const grados = candidatos.find((lista) => lista.every(cabeEnElTema));
      if (!grados) return compas;
      const levare = grados.map((grado, k) => ({ paso: pasosPorCompas - (grados.length - k) * corchea, dur: corchea, grado, dePaso: true }));
      return compas.slice(0, -1).concat([{ ...notaLarga, dur: levare[0].paso - notaLarga.paso }], levare);
    });
  }

  function soloSusApoyos(compas, pasosPorCompas) {
    const mitad = Math.floor(pasosPorCompas / 2);
    const ultima = compas[compas.length - 1];
    const apoyos = compas.filter((nota, indice) => indice === 0 || nota.paso === mitad || nota === ultima);
    return apoyos.map((nota, indice) => ({ paso: nota.paso, grado: nota.grado,
      dur: (indice + 1 < apoyos.length ? apoyos[indice + 1].paso : Math.max(pasosPorCompas, nota.paso + nota.dur)) - nota.paso }));
  }
  // LOS APOYOS DEL ADAGIO CAMINAN (2026-12-04, lector `melodia`: orquestal SALTARINA en 4 de 8 canciones —adagio y nocturno,
  // 12-15 % de paso en el clímax— y clásica «oscuro» 27 %). Espiado: el tema del adagio era «Re Fa♯ | Do♯ Fa♯» en blancas y
  // volvía en cada cita. Al quedarse con los apoyos se caía la nota de paso que unía la tercera, y lo que en el arquetipo
  // era «1 2 3» quedaba «1 3»: una voz lenta que solo arpegia. Aquí el apoyo SIGUE al contorno un grado cada vez: todo salto
  // se canta como un paso hacia su nota (probado dejando la quinta: la variación del motivo la traía en el segundo compás
  // y el nocturno seguía «Mi Fa♯ | Mi Si» en cada cita). La (semi)cadencia llega a su nota, y la anterior se le arrima.
  // PROBADO Y DESCARTADO el mismo día: que el compás no vuelva atrás y arranque ya hacia su nota más lejana (para que la
  // variación no calque al motivo: «0 2» y «0 4» salen los dos «0 1»). La primera nota dejaba de ser la del motivo, el
  // acorde la movía en el 1 y volvían las terceras: nocturno 53 → 36 % de paso, clásica «oscuro» 53 → 39 %.
  function apoyosQueCaminan(compasesDeApoyos, compasesDeLlegada) {
    let gradoAnterior = null;
    return compasesDeApoyos.map((compas, indiceDelCompas) => {
      const caminado = compas.map((nota) => {
        const distancia = gradoAnterior === null ? 0 : nota.grado - gradoAnterior;
        const grado = Math.abs(distancia) >= 2 ? gradoAnterior + Math.sign(distancia) : nota.grado;
        gradoAnterior = grado;
        return { ...nota, grado };
      });
      if (compasesDeLlegada.has(indiceDelCompas) && caminado.length >= 2) {
        const destino = compas[compas.length - 1].grado;
        const penultima = caminado[caminado.length - 2];
        if (Math.abs(penultima.grado - destino) > 1) penultima.grado = destino + (penultima.grado > destino ? 1 : -1);
        caminado[caminado.length - 1].grado = destino;
        gradoAnterior = destino;
      }
      return caminado;
    });
  }
  /** ¿Pide la cara que suena un fraseo de notas tenidas? (`fraseo: 'sostenido'` en la receta: orquestal adagio). */
  function caraDeFraseoSostenido(genero) {
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    return !!(receta && receta.fraseo === 'sostenido' && (!receta.genre || String(receta.genre).toLowerCase() === String(genero || '').toLowerCase()));
  }

  // LA SENTENCIA NO CALCA EL COMPÁS ANTERIOR (2026-12-03, lector frase-cruza-la-barra: DIBUJO-REPETIDO en rnb, country y
  // pop balada). Medido en seco: en la sentencia el 27 % de los compases repetía el ritmo del anterior (pop real 1 %,
  // p90 14 %) — los compases 1-2 (la idea dicha dos veces) y 5-6 (el mismo fragmento dos veces) en casi todos sus temas;
  // las otras formas, del 0,5 al 6,6 %. Con ritmo real, la repetición es la RESPUESTA (como en el período) y el segundo
  // fragmento sale del compás de contraste: la idea se reconoce por el contorno y no por el dibujo calcado (27 → 3 %).
  function compasesDeSentencia({ motivo, variacion, contraste, secuenciaArriba, semicadencia, apiceBajando, cadencia, motivoParaTrocear }, conRitmoReal, pasosPorCompas) {
    // La cabeza que se trocea es la del motivo SIN la apuesta de octava: dicha dos veces en medio compás, el salto se
    // quedaba sin marca y `porGrados` lo rellenaba con escaleras (medido: −7 −1 0 1 0 −5 −6 0…).
    const paraTrocear = motivoParaTrocear || motivo;
    return [motivo, conRitmoReal ? variacion : motivo, secuenciaArriba, semicadencia,
      fragmentado(paraTrocear, 0, pasosPorCompas), fragmentado(conRitmoReal ? contraste : paraTrocear, 1, pasosPorCompas), apiceBajando, cadencia];
  }

  // LA APUESTA «OCTAVA» (ver temaQueSeAbre): el motivo arranca una octava por debajo y SALTA a su sitio. El resto del
  // tema no se mueve (el registro se sigue centrando en `gradoInicial`), así que la octava se abre hacia abajo y
  // vuelve cada vez que vuelve el motivo: es la firma de la canción, no un adorno. La nota de llegada va marcada
  // para que `porGrados` no rellene el salto, que es justo lo que aquí se quiere oír.
  // Siete grados, sin mirar la escala viva: al componer el tema todavía no es la de la cara (rock daba cinco notas
  // aquí y cantaba con siete; probado el 12-16, el salto se quedaba en una sexta). Medido en los ocho géneros: octava.
  function arrancarOctavaAbajo(motivo) {
    motivo[0] = { ...motivo[0], grado: motivo[1].grado - 7, arranqueBajo: true };
    motivo[1] = { ...motivo[1], saltoBuscado: true };
  }

  // LA PREGUNTA QUE ACABA ARRIBA (2026-12-17, el usuario: «melodías que se queden»; medido en 108 estribillos: la primera
  // mitad sube 2-3 grados sobre su primera nota y baja 3, porque la semicadencia va a la dominante MÁS CERCANA al final
  // del motivo y, si el motivo acaba bajando, es la de abajo: el estribillo se abría hacia el grave). Con `apuesta`
  // 'arriba' la semicadencia sube por grados a la dominante de encima, si queda a una quinta o menos. El primer intento
  // exigía que cupiera bajo el ápice y solo se podía componer en 4 de 72 temas: el ápice está 2-4 grados sobre el motivo
  // y esa dominante, casi siempre a su altura. Así que el ápice sube con ella y sigue siendo la cumbre del período.
  function dominanteYApice({ puedeLlegarPorArriba, quintaCercana, gradoDeLlegada, gradosDelMotivo, subidaAlApice, himno }) {
    const masAlta = Math.max(...gradosDelMotivo);
    const llegaPorArriba = puedeLlegarPorArriba && quintaCercana <= gradoDeLlegada && quintaCercana + 7 - gradoDeLlegada <= 4;
    const quinta = llegaPorArriba ? quintaCercana + 7 : quintaCercana;
    const apiceDelMotivo = masAlta + (himno ? Math.max(1, Math.min(subidaAlApice, 9 - (masAlta - Math.min(...gradosDelMotivo)))) : subidaAlApice);
    return { llegaPorArriba, quinta, apice: llegaPorArriba ? Math.max(apiceDelMotivo, quinta + 1) : apiceDelMotivo };
  }

  // Del esqueleto de compases a lo que se canta: apoyos del adagio, notas de paso, enlaces y anacrusas.
  function rematarCompases({ compases, semicadencia, cadencia, pasosPorCompas, semilla, fraseoSostenido, delOyente, conForma, cruzaLaBarra }) {
    // EL TEMA DE UN ADAGIO SE CANTA EN SUS APOYOS (2026-11-08, carta de orchestral/adagio: ≥60 % de notas de 8 pasos o
    // más). El arquetipo lento lleva negra-corchea-corchea y el relleno por grados parte la negra en semicorcheas de paso:
    // el chelo citaba carreras de 16avos (11-15 % de notas largas). La cara que pide `fraseo: 'sostenido'` se queda con
    // el esqueleto: la nota del tiempo 1, la del 3 y la de llegada, cada una tenida hasta la siguiente. Los saltos
    // entre notas largas no se rellenan con notas cortas; desde el 12-04 los apoyos caminan (apoyosQueCaminan).
    if (fraseoSostenido && !delOyente) return apoyosQueCaminan(compases.map((compas) => soloSusApoyos(compas, pasosPorCompas)), new Set(compases.map((compas, indice) => (compas === semicadencia || compas === cadencia ? indice : -1))));
    // Lo del oyente no se rellena: sus intervalos y su ritmo son su firma —un arpegio que tocó convertido en
    // escala, o un tresillo con una nota de paso en medio, ya no es suyo—. El enlace entre compases sí.
    const porGradosYa = (window.TEMA_POR_GRADOS === false || delOyente) ? compases : compases.map(porGrados);
    const enlazados = conForma ? enlazarCompases(porGradosYa, pasosPorCompas) : porGradosYa;
    const compasesDeLlegada = new Set(compases.map((compas, indice) => (compas === semicadencia || compas === cadencia ? indice : -1)));
    return cruzaLaBarra ? conAnacrusas(enlazados, pasosPorCompas, semilla, compasesDeLlegada) : enlazados;
  }
  function componerTema(cancion, genero, apuesta) {
    const fraseoSostenido = caraDeFraseoSostenido(genero);
    const familia = familiaDe(genero);
    const semilla = semillaDelTema(cancion, genero);
    const pasosPorCompas = Math.max(8, Math.round(Number(window.STEPS) || 16));
    const acentosPropios = acentosDelGenero(genero);
    const ritmoDelCompas = Array.isArray(acentosPropios) ? ritmoDesdeAcentos(acentosPropios, pasosPorCompas) : null;
    const himno = window.LEAD_DE_HIMNO !== false && !ritmoDelCompas && GENEROS_DE_HIMNO.test(String(genero || '').toLowerCase());
    // EL MOTIVO DEL OYENTE (2026-10-19, src/sesion/tema-del-oyente.js): su frase es el motivo y la partitura la desarrolla
    // como cualquier otro; si solo golpeó un ritmo, ella pone la melodía sobre él.
    const delOyente = window.TemaDelOyente && typeof window.TemaDelOyente.motivoPara === 'function' ? window.TemaDelOyente.motivoPara(cancion, genero) : null;
    const melodiaDelOyente = delOyente && Array.isArray(delOyente.contorno);
    const conRitmoReal = usaRitmoReal(genero, pasosPorCompas) && !ritmoDelCompas && !delOyente && !himno && !fraseoSostenido;
    const ritmo = delOyente ? delOyente.ritmo : (ritmoDelCompas || (conRitmoReal ? elegirRitmoReal(semilla, 1) : elegir(himno ? RITMOS_DE_HIMNO : (RITMOS[familia] || RITMOS.pop), semilla, 1)));
    const delBanco = melodiaDelOyente ? null : contornoDelBanco(cancion, genero);
    const porGradosConjuntos = GENEROS_QUE_CANTAN_POR_GRADOS.test(String(genero || '').toLowerCase());
    // LA CARA DE CLUB QUE CANTA POR GRADOS ESCRIBE ASÍ SU TEMA (2026-12-25, breakbeat bigbeat y funky, SALTARINA): el riff del
    // groove ya andaba, y en el build y el pico el tema de la partitura traía el contorno real sorteado (Do-Do-Mi, Re-Re-Fa…
    // una tercera por golpe). Con `cantaPorGrados` en la receta el dibujo del tema sale de los contornos por grados.
    const temaDeClubPorGrados = familia === 'club' && !melodiaDelOyente && !!window.OrchestralMelodyGenerator?.cantaPorGrados?.(genero);
    const contornoBase = melodiaDelOyente ? delOyente.contorno : temaDeClubPorGrados ? elegir(CONTORNOS_CONJUNTOS, semilla, 2) : ((conRitmoReal && contornoReal(ritmo.length, semilla, !!delBanco)) || delBanco || elegir(porGradosConjuntos ? CONTORNOS_CONJUNTOS : CONTORNOS, semilla, 2));
    const contorno = conRitmoReal ? continuarPorGrados(contornoBase, ritmo.length) : (!melodiaDelOyente && (himno || delOyente) ? alargarContorno(contornoBase, ritmo.length) : contornoBase);
    const gradoInicial = melodiaDelOyente ? delOyente.gradoInicial : elegir([0, 2, 4, 7], semilla, 3);   // tónica, 3ª, 5ª u octava
    const n = ritmo.length;
    const motivo = ritmo.map(([paso, dur], i) => ({ paso, dur, grado: gradoInicial + contorno[Math.min(i, contorno.length - 1)] }));
    const motivoSinApuesta = motivo.map((nota) => ({ ...nota }));
    if (apuesta === 'octava' && n >= 3 && !himno && !fraseoSostenido && !delOyente) arrancarOctavaAbajo(motivo);
    const ultimo = motivo[n - 1];
    // La nota de LLEGADA del motivo (la que la variación mueve y la que lleva la cumbre): en los arquetipos es la última;
    // en un ritmo real la más larga —«nota tenida y dos corcheas de levare» es de lo más común, y ahí la última es el levare—.
    const indiceDeLlegada = conRitmoReal ? indiceDeLaMasLarga(motivo) : n - 1;
    const variar = (delta) => (conRitmoReal ? respuestaConRitmoPariente(motivo, ritmo, contornoBase, gradoInicial, delta, semilla)
      : motivo.map((x, i) => (i === indiceDeLlegada ? { ...x, grado: x.grado + delta } : { ...x })));
    const cruzaLaBarra = fraseCruzaLaBarra(genero) && !ritmoDelCompas && !delOyente && !himno && !fraseoSostenido;
    const secuencia = (delta) => (!himno && !cruzaLaBarra ? motivo.map((x) => ({ ...x, grado: x.grado + delta }))
      : compasDeContraste({ ritmo, contornoBase, gradoInicial, delta, semilla, conRitmoReal, arquetipos: himno ? RITMOS_DE_HIMNO : (RITMOS[familia] || RITMOS.pop) }));
    // En el himno el ápice sube lo que deja el ámbito del motivo: el período entero en ~9 grados (una décima).
    // Medido: con el contorno del banco alargado por el vaivén, el período de trance#2 iba de 71 a 95 (dos
    // octavas) y no cabía en ningún atril.
    const gradosDelMotivo = motivo.map((x) => x.grado);
    const subidaAlApice = elegir([2, 3, 4], semilla, 4);
    const cadenciaEnSuOctava = himno || window.CADENCIA_EN_SU_OCTAVA !== false;
    const enSuOctava = (grado, referencia) => (cadenciaEnSuOctava ? grado + 7 * Math.round((referencia - grado) / 7) : grado);
    const quintaCercana = enSuOctava(4, ultimo.grado);
    const { llegaPorArriba, quinta, apice } = dominanteYApice({ puedeLlegarPorArriba: apuesta === 'arriba' && !himno && !delOyente && !fraseoSostenido,
      quintaCercana, gradoDeLlegada: ultimo.grado, gradosDelMotivo, subidaAlApice, himno });
    // Tras la cumbre, la cola del motivo BAJA POR GRADOS desde ella (con ritmo real no es la última nota): si no, saltaba al ápice y volvía a saltar.
    const compasApice = motivo.map((x, i) => (i === indiceDeLlegada ? { ...x, grado: apice } : { ...x, grado: i > indiceDeLlegada ? apice - (i - indiceDeLlegada) : x.grado + 1 }));
    const cumbreParaBajar = conRitmoReal ? [{ grado: apice }] : compasApice;   // apiceQueBaja lee la cumbre de la ÚLTIMA nota, y con ritmo real puede no serlo
    // Descenso hacia la dominante: dos o tres notas bajando desde el ápice hasta el 4º grado (en el himno, en carrera).
    // La carrera baja por grados sin saltar; su nota larga cae en el tiempo fuerte (paso 8), donde el período la
    // cuadra al acorde del compás: forzarla a la dominante daba saltos de 4 grados o una nota repetida.
    const carreraDeLaCancion = himno ? CARRERAS[elegir(Object.keys(CARRERAS), semilla, 10)](apice) : null;
    const ritmoDeLaCarrera = himno ? elegir(RITMOS_DE_CARRERA, semilla, 11) : null;
    const descenso = himno
      ? ritmoDeLaCarrera.map(([paso, dur], i) => ({ paso, dur, grado: carreraDeLaCancion[i] }))
      : [{ paso: 0, dur: 4, grado: apice - 1 }, { paso: 4, dur: 4, grado: apice - 3 }, { paso: 8, dur: 8, grado: Math.max(1, Math.min(apice - 4, 4)) }];
    // LA CADENCIA EN LA OCTAVA DEL MOTIVO (himno). Los grados 4 y 0 son absolutos: con el motivo en la octava
    // (gradoInicial 7) el tema caía de 13 a 4 en la semicadencia y a 0 en la cadencia — dos octavas de período
    // (trance#2: MIDI 71-95), imposible en ningún atril. En el himno, la 5ª y la tónica más cercanas a donde
    // canta. TODOS LOS GÉNEROS (tanda 4, mismo día): con el banco de frases cargado, 58 de 880 temas (22 géneros ×
    // 40 canciones) saltaban una octava o más hacia o dentro de la (semi)cadencia — reggae 8, house 7, synthwave 6,
    // jazz 5 — y la voz que canta (country, soul, pop, rock…) los canta tal cual.
    // Knob: window.CADENCIA_EN_SU_OCTAVA = false (los grados absolutos de antes, salvo en el himno).
    // (`cadenciaEnSuOctava`, `enSuOctava` y `quinta` se calculan arriba, antes del ápice: la llegada por arriba lo mueve.)
    const conForma = window.TEMA_CON_FORMA !== false;
    // La llegada de la (semi)cadencia con otro ritmo por canción: siempre 4+12 era la firma de la plantilla.
    const ritmoDeLlegada = conForma ? elegir(LLEGADAS, semilla, 7) : LLEGADAS[0];
    const maneraDeLlegar = himno ? elegir(MANERAS_DE_LLEGAR, semilla, 9) : 'baja';
    const semicadencia = himno
      ? (() => { const grados = gradosDeLaLlegada(quinta, ritmoDeLlegada.length, maneraDeLlegar); return ritmoDeLlegada.map(([paso, dur], i) => ({ paso, dur, grado: grados[i] })); })()
      : ritmoDeLlegada.map(([paso, dur], i, todas) => ({ paso, dur, grado: llegaPorArriba ? quinta - (todas.length - 1 - i) : (i === todas.length - 1 ? quinta : ultimo.grado + (todas.length - 2 - i)) }));   // la 5ª
    // La tónica que menos se aleja a la vez del final del descenso y del arranque del motivo: el período cierra
    // cerca de donde empezó (medido: con solo el descenso, country cerraba en 64 y el período siguiente volvía a
    // arrancar en 76 — el salto de octava pasaba de la cadencia a la vuelta).
    const finDelDescenso = descenso[descenso.length - 1].grado;
    const tonicaFinal = !cadenciaEnSuOctava ? 0 : [enSuOctava(0, finDelDescenso), enSuOctava(0, gradoInicial)]
      .sort((a, b) => Math.max(Math.abs(a - finDelDescenso), Math.abs(a - gradoInicial)) - Math.max(Math.abs(b - finDelDescenso), Math.abs(b - gradoInicial)))[0];
    const cadencia = himno
      ? (() => { const grados = gradosDeLaLlegada(tonicaFinal, ritmoDeLlegada.length, maneraDeLlegar); return ritmoDeLlegada.map(([paso, dur], i) => ({ paso, dur, grado: grados[i] })); })()
      : ritmoDeLlegada.map(([paso, dur], i, todas) => ({ paso, dur, grado: tonicaFinal + (todas.length - 1 - i) }));   // … 2 → 1: la tónica
    const forma = conForma ? elegirForma(familia, semilla) : 'periodo';
    const variacion = variar(elegir([1, -1, 2], semilla, 5));
    const compases = forma === 'sentencia' ? compasesDeSentencia({ motivo, variacion, contraste: secuencia(0), secuenciaArriba: secuencia(1), semicadencia, apiceBajando: apiceQueBaja(cumbreParaBajar, cadencia[0].grado, pasosPorCompas), cadencia, motivoParaTrocear: motivoSinApuesta }, conRitmoReal, pasosPorCompas)
      : forma === 'aab' ? [motivo, semicadencia, motivo, semicadencia, secuencia(1), compasApice, descenso, cadencia]
        : forma === 'abac' ? [motivo, variacion, secuencia(1), semicadencia, motivo, variacion, apiceQueBaja(cumbreParaBajar, cadencia[0].grado, pasosPorCompas), cadencia]
          : forma === 'seis' ? [motivo, variacion, secuencia(1), semicadencia, apiceQueBaja(cumbreParaBajar, cadencia[0].grado, pasosPorCompas), cadencia, ecoCadencial(tonicaFinal, pasosPorCompas), cadencia]
            : [motivo, variacion, secuencia(1), semicadencia, motivo, compasApice, descenso, cadencia];
    return {
      ...(llegaPorArriba ? { llegada: 'por arriba' } : {}),
      familia, forma, ritmo: ritmoDelCompas ? 'compás propio' : (himno ? 'himno' : (conRitmoReal ? 'real' : 'arquetipo')), motivoDe: conRitmoReal && /^(periodo|abac|seis)$/.test(forma) && seguidorDelMotivo(ritmo, semilla) ? 'dos compases' : 'un compás', gradoInicial, apice,
      origen: delOyente ? 'del oyente' : (delBanco ? 'banco de frases' : 'contorno propio'),
      compases: rematarCompases({ compases, semicadencia, cadencia, pasosPorCompas, semilla, fraseoSostenido, delOyente, conForma, cruzaLaBarra }),
    };
  }

  // EL ESTRIBILLO SE ABRE: DE CUATRO CANDIDATOS, EL QUE CANTA FRASES DEL ANCHO DE UNA FRASE DE VERDAD (2026-12-16, el
  // usuario: «melodías que se queden» → «punto 2», la calidad de la idea). `npm run perfil:real` (30 canciones de banda
  // contra 874 de pop): la voz de Ravero está dentro de lo real en notas por compás, contratiempo, largo de frase,
  // frases que vuelven (68 % frente a 76 %) y cumbre. Fuera solo en UNA cosa: el ÁMBITO DE FRASE —real p10 8 · p50 11 ·
  // p90 14 semitonos; Ravero 7, con el 57 % de las canciones por debajo del p10—. Por secciones del arreglo, la frase
  // del estribillo recorre 5-6 semitonos en soul y gospel y 7 en rock, funk y rnb: lo mismo o menos que el verso. El
  // estribillo no se abre; canta en una quinta.
  // Medido sobre el tema escrito (10 canciones × 6 semillas, soul y rock): la primera mitad del período sale en 7
  // semitonos de mediana, pero de una semilla a otra va de 3 a 14: no hace falta otra manera de componer, hace falta
  // ELEGIR. El verso ya elige el más estrecho de cuatro (VozQueCanta) y el puente el más lejano; el estribillo era el
  // único que se quedaba con lo primero que salía. Ahora compone cuatro y se queda con el que tiene sus dos mitades
  // dentro de 9-14 semitonos, mejor si la segunda (la de la cumbre) no es más estrecha que la primera. Si el de siempre
  // ya está dentro, gana él (a igualdad, el primero): las canciones que ya se abrían no cambian.
  // Solo los géneros donde la voz CANTA el tema en el estribillo (VozQueCanta); no blues ni jazz (su tema es el coro AAB
  // y el standard), ni el club (su gancho es otro: gancho-de-la-cancion.js), ni un tema del oyente o de fraseo sostenido.
  const GENEROS_CON_ESTRIBILLO_CANTADO = /^(country|soul|pop|rock|funkrock|grunge|funk|gospel|rnb)$/;
  const CANDIDATOS_DEL_ESTRIBILLO = 4;
  const FRASE_REAL_ESTRECHA = 9;
  const FRASE_REAL_ANCHA = 14;
  function ambitoEnSemitonos(compases) {
    const grados = compases.flat().map((nota) => Number(nota.grado)).filter(Number.isFinite);
    return grados.length ? Math.round((Math.max(...grados) - Math.min(...grados)) * 12 / 7) : 0;   // siete grados, una octava
  }
  // Pop entró el 12-17. Se había quedado fuera porque su pre-estribillo anticipa el tema por un camino que adorna cada
  // compás (TemaEscrito y PopMelodyGenerator) y con la octava salían arpegios de dos octavas (synthpop: 54 62 71 74 76
  // 74 71 66 57 66 74 76 78). El arreglo no fue enseñarle el salto a ese camino sino no dárselo: la subida anticipa el
  // tema SIN la apuesta (ver `compasesSinApuesta`) y el salto se estrena en el estribillo, que es donde tiene que pegar.
  const GENEROS_QUE_APUESTAN_LA_OCTAVA = /^(country|soul|pop|rock|funkrock|grunge|funk|gospel|rnb)$/;
  const CANCIONES_POR_TANDA = 5;
  function elEstribilloApuesta(cancion, genero) {
    const forzado = String(window.CARACTER_DEL_ESTRIBILLO_FORZAR || '').toLowerCase();
    if (forzado === 'octava' || forzado === 'de-siempre') return forzado === 'octava';
    const numero = Math.abs(Math.round(Number(cancion) || 0));
    const sal = window.Semillas && typeof window.Semillas.salDeLaSesion === 'function' ? window.Semillas.salDeLaSesion() : '';
    const azar = window.Semillas && typeof window.Semillas.azar === 'function' ? window.Semillas.azar(genero, Math.floor(numero / CANCIONES_POR_TANDA), `apuesta-del-estribillo${sal}`) : Math.random;
    return numero % CANCIONES_POR_TANDA === Math.floor(azar() * CANCIONES_POR_TANDA) % CANCIONES_POR_TANDA;
  }
  function temaQueSeAbre(cancion, genero) {
    const deSiempre = componerTema(cancion, genero);
    const delOyente = window.TemaDelOyente && typeof window.TemaDelOyente.motivoPara === 'function' ? window.TemaDelOyente.motivoPara(cancion, genero) : null;
    if (!GENEROS_CON_ESTRIBILLO_CANTADO.test(genero) || delOyente || caraDeFraseoSostenido(genero) || deSiempre.compases.length < 8) return deSiempre;
    const fueraDeLoReal = (ambito) => (ambito < FRASE_REAL_ESTRECHA ? FRASE_REAL_ESTRECHA - ambito : Math.max(0, ambito - FRASE_REAL_ANCHA));
    // ANCHO, PERO HACIA ARRIBA (2026-12-17): una primera mitad que gana su anchura bajando de su primera nota más de lo que
    // sube cumple los 9-14 semitonos y suena a verso. Cuenta como un semitono que falta: basta para probar otra llegada,
    // no para quedarse con un tema más estrecho.
    const seHundeAlEmpezar = (tema) => {
      const grados = tema.compases.slice(0, 4).flat().map((nota) => Number(nota.grado)).filter(Number.isFinite);
      return grados.length > 0 && grados[0] - Math.min(...grados) > Math.max(...grados) - grados[0];
    };
    const loQueLeFalta = (tema) => {
      const primeraMitad = ambitoEnSemitonos(tema.compases.slice(0, 4)), segundaMitad = ambitoEnSemitonos(tema.compases.slice(4, 8));
      return fueraDeLoReal(primeraMitad) + fueraDeLoReal(segundaMitad) + (segundaMitad < primeraMitad ? 1 : 0) + (seHundeAlEmpezar(tema) ? 1 : 0);
    };
    // UNA DE CADA CINCO CANCIONES APUESTA: EL SALTO DE OCTAVA (2026-12-16, el usuario: «correcta, pero no disruptiva… dale
    // con la apuesta de banda»). Todo este compositor se afinó para quitar saltos (porGrados, enlazarCompases, el juez de
    // SALTARINA), y lo de arriba elige el estribillo más parecido a la mediana del pop: suelo firme, pero la mediana no se
    // recuerda. Elegir el más ancho de los candidatos se probó y no vale (todos topan en 14-15 semitonos por
    // construcción). La apuesta tiene que estar en el MATERIAL: en una canción de cada tanda de cinco, barajada con la
    // sal de la sesión, el motivo del estribillo arranca abajo y salta una octava a su sitio —el salto grande que mejor
    // se canta, y que todo lo demás aquí evita—. Vuelve con el motivo, tres veces por estribillo. Las otras cuatro van
    // como siempre: si todas saltan, saltar es la fórmula (11-17). Va declarado en el tema (`caracter`).
    if (GENEROS_QUE_APUESTAN_LA_OCTAVA.test(genero) && elEstribilloApuesta(cancion, genero)) {
      const conOctava = componerTema(cancion, genero, 'octava');
      if (conOctava.compases.flat().some((nota) => nota.saltoBuscado)) return { ...conOctava, caracter: 'octava', compasesSinApuesta: deSiempre.compases };
    }
    // …PERO QUE NO SE ABRA A COSTA DE SU CUMBRE (2026-12-17, juez de la noche: CUMBRE-PLANA nueva en soul deep-soul y
    // neo-soul y en country honky-tonk). Medido en 18 canciones: 12 cambiaban de tema y 8 de los elegidos ganaban su
    // anchura bajando a la sensible grave (grado −3) mientras sus frases se quedaban a tres o cuatro grados de su propia
    // cumbre. La voz que canta coloca el estribillo con la cumbre bajo el techo del cantante: si la cumbre es un pico
    // suelto, las frases quedan a la altura del verso y el estribillo ya no sube. Un candidato cuyas frases quedan más
    // lejos de su cumbre que las del tema de siempre paga cada grado como una tercera de anchura que le faltara.
    const frasesBajoLaCumbre = (tema) => {
      const cumbres = tema.compases.slice(0, 8).map((compas) => Math.max(...compas.map((nota) => nota.grado))).sort((una, otra) => una - otra);
      return cumbres[cumbres.length - 1] - cumbres[Math.floor(cumbres.length / 2)];
    };
    // …NI CON SALTOS QUE NADIE RECOGE (mismo juez: SALTOS-SIN-COMPENSAR nuevo en funk rock groove-uno). El elegido traía
    // un motivo que salta una cuarta hacia abajo y sigue bajando, dicho seis veces por estribillo. Un salto de cuarta o
    // más dentro del compás tras el que la línea no se vuelve cuenta igual que un grado de cumbre suelta.
    const saltosSinRecoger = (tema) => tema.compases.slice(0, 8).reduce((cuenta, compas) => cuenta + compas.filter((nota, indice) => {
      const anterior = compas[indice - 1]; const siguiente = compas[indice + 1];
      if (!anterior || !siguiente || Math.abs(nota.grado - anterior.grado) < 3) return false;
      return Math.sign(siguiente.grado - nota.grado) !== -Math.sign(nota.grado - anterior.grado);
    }).length, 0);
    const PESO_DE_LA_CUMBRE_SUELTA = 2;
    const cumbreSueltaDeSiempre = frasesBajoLaCumbre(deSiempre);
    const saltosSinRecogerDeSiempre = saltosSinRecoger(deSiempre);
    let elegido = deSiempre, menorFalta = loQueLeFalta(deSiempre);
    // Cada candidato se prueba también con su pregunta acabando arriba (ver componerTema), y el de siempre el primero: si
    // el tema de la canción ya se abre cambiando solo a dónde llega, no hace falta cambiar de motivo.
    const semillasDelEstribillo = [cancion, ...Array.from({ length: CANDIDATOS_DEL_ESTRIBILLO - 1 }, (_, indice) => cancion * 41 + 4201 + (indice + 1) * 15485863)];
    const pruebas = semillasDelEstribillo.flatMap((semillaDelTema, indice) => (indice ? [[semillaDelTema, null], [semillaDelTema, 'arriba']] : [[semillaDelTema, 'arriba']]));
    for (const [semillaDelTema, apuesta] of pruebas) {
      if (menorFalta <= 0) break;
      const tema = componerTema(semillaDelTema, genero, apuesta);
      if (apuesta === 'arriba' && !tema.llegada) continue;   // no cabía: es el mismo tema otra vez
      const falta = tema.compases.length >= 8
        ? loQueLeFalta(tema) + PESO_DE_LA_CUMBRE_SUELTA * (Math.max(0, frasesBajoLaCumbre(tema) - cumbreSueltaDeSiempre) + Math.max(0, saltosSinRecoger(tema) - saltosSinRecogerDeSiempre)) : Infinity;
      if (falta < menorFalta) { elegido = tema; menorFalta = falta; }
    }
    return elegido;
  }

  // EN EL CLUB CON GANCHO, EL TEMA ES EL GANCHO (2026-12-16, gancho-de-la-cancion.js): un solo tema por canción. Si el
  // oyente dejó su motivo, manda él (lo desarrolla componerTema) y el gancho se aparta.
  function temaDelGanchoDeClub(cancion, genero) {
    const gancho = window.ElectronicaQuePulsa && window.ElectronicaQuePulsa.ganchoDeClub;
    if (!gancho || typeof gancho.temaParaLaPartitura !== 'function') return null;
    if (window.TemaDelOyente && typeof window.TemaDelOyente.motivoPara === 'function' && window.TemaDelOyente.motivoPara(cancion, genero)) return null;
    try { return gancho.temaParaLaPartitura(cancion, genero); } catch (e) { window.RedDeFallos?.avisar(e, 'temaDelGanchoDeClub'); return null; }
  }

  function actual() {
    const st = window.state || {};
    const cancion = Math.abs(Math.round(Number(st.autoComposerSongCounter) || 0));
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    // La cara entra en la clave: la receta puede cambiar con el mismo contador de canción (cara elegida a mano).
    const sostenido = caraDeFraseoSostenido(genero);
    // …y si el género tiene carta de gancho AHORA (en psytrance y tech house depende de la cara, que puede llegar después).
    const conGancho = Boolean(window.ElectronicaQuePulsa?.ganchoDeClub?.hayCarta?.());
    // El gancho se reescribe si la escala de la canción llega más tarde con otro número de notas: la partitura no se
    // queda con el viejo (el solista cantaría uno y el bajo y la apoteosis citarían otro).
    const ganchoCambiado = partitura && partitura.procedencia === 'gancho' && temaDelGanchoDeClub(cancion, genero) !== partitura.tema;
    if (!partitura || ganchoCambiado || partitura.cancion !== cancion || partitura.genero !== genero || partitura.sostenido !== sostenido || partitura.conGancho !== conGancho) {
      // `procedencia` dice de dónde viene el tema: el gancho de club se aparta ante el del autor y el heredado de un relevo.
      const delAutor = temaManual, heredado = delAutor ? null : temaHeredadoPara(cancion, genero);
      const delGancho = delAutor || heredado ? null : temaDelGanchoDeClub(cancion, genero);
      partitura = { cancion, genero, sostenido, conGancho, procedencia: delAutor ? 'autor' : (heredado ? 'heredado' : (delGancho ? 'gancho' : 'compuesto')),
        tema: delAutor || heredado || delGancho || temaQueSeAbre(cancion, genero) };
    }
    return partitura;
  }

  // EL TEMA CRUZA EL RELEVO DE MEZCLA (2026-11-17, el usuario: «conserva también el tema y la progresión en el relevo»).
  // Al pasar del 50 % la base cambia de género y eso es una canción nueva para el sorteo: tema nuevo. Pero el tema vive
  // en grados de escala, así que el que sonaba vale tal cual sobre la escala de la base nueva. Quien releva lo deja
  // aquí ANTES de cambiar el género; lo adopta la primera canción de OTRO género que se componga y muere con ella.
  let temaHeredado = null;   // { tema, deGenero, cancion, genero } — cancion y genero a null hasta que se adopta
  function heredarTema(tema, deGenero) {
    temaHeredado = (tema && Array.isArray(tema.compases) && tema.compases.length)
      ? { tema, deGenero: String(deGenero || '').toLowerCase(), cancion: null, genero: null } : null;
    partitura = null;
  }
  function temaHeredadoPara(cancion, genero) {
    if (!temaHeredado) return null;
    if (temaHeredado.cancion === null) {
      if (genero === temaHeredado.deGenero) return null;   // aún suena la base vieja: su tema es el suyo
      temaHeredado.cancion = cancion;
      temaHeredado.genero = genero;
    }
    if (temaHeredado.cancion === cancion && temaHeredado.genero === genero) return temaHeredado.tema;
    temaHeredado = null;   // otra canción: la herencia era de una sola
    return null;
  }

  /** Modo autor: fija un tema escrito a mano ({compases:[[{paso,grado,dur}]…]}); null lo suelta. */
  function fijarTema(tema) {
    temaManual = (tema && Array.isArray(tema.compases) && tema.compases.length) ? tema : null;
    partitura = null;
    return actual().tema;
  }

  // Convierte un grado de escala (0 = tónica, 7 = octava) en semitonos con la escala viva.
  function gradoASemitonos(grado, intervalos) {
    const esc = (Array.isArray(intervalos) && intervalos.length) ? intervalos.slice(0, 7) : [0, 2, 4, 5, 7, 9, 11];
    const n = esc.length;
    const octavas = Math.floor(grado / n);
    const idx = ((grado % n) + n) % n;
    return esc[idx] + 12 * octavas;
  }

  // Las notas del compás `posicion` (0..7 del período) como alturas MIDI, centradas en `centro`. Con `contra` (el acorde
  // del compás y del siguiente), el compás se escribe contra la progresión: ver escribirContraElAcorde.
  // `sinApuesta`: quien anticipa el tema antes del estribillo (la subida) lo pide sin el salto de octava, para que el
  // salto se oiga por primera vez en el estribillo. Mismo motivo, misma semilla y mismo registro: solo falta el salto.
  function notasDelCompas(posicion, centro, intervalos, contra, sinApuesta) {
    const tema = actual().tema;
    if (!tema || window.PARTITURA_TEMA === false) return null;
    const indice = ((posicion % 8) + 8) % 8;
    const compasesDelTema = sinApuesta && Array.isArray(tema.compasesSinApuesta) ? tema.compasesSinApuesta : tema.compases;
    const compas = compasesDelTema[indice];
    if (!Array.isArray(compas)) return null;
    const st = window.state || {};
    const tonica = (Number(st.autoComposerPhraseRoot) || 48) + (Number(st.autoComposerKeyShift) || 0);
    // Octava: la que deja la nota inicial del tema más cerca del centro del registro del solista.
    const base = tonica + gradoASemitonos(tema.gradoInicial, intervalos);
    let desplazamiento = 0;
    while (base + desplazamiento < centro - 6) desplazamiento += 12;
    while (base + desplazamiento > centro + 6) desplazamiento -= 12;
    const alturaDelGrado = (grado) => tonica + gradoASemitonos(grado, intervalos) + desplazamiento;
    if (!contra || !Number.isFinite(Number(contra.raiz))) return compas.map((x) => ({ paso: x.paso, dur: x.dur, pitch: alturaDelGrado(x.grado) }));
    const siguiente = (compasesDelTema[(indice + 1) % 8] || [])[0] || null;
    return escribirContraElAcorde(compas, siguiente, contra, alturaDelGrado, indice === 7);
  }

  // EL TEMA SE ESCRIBE CON LA PROGRESIÓN DELANTE (2026-11-03, PLAN-DIEZ F3.3). El tema se compone en grados, sin acordes,
  // y hasta hoy se le CORREGÍA dos veces al sonar: el período cuadraba al acorde las notas de los pasos 0 y 8 a la más
  // cercana en semitonos (sin mirar hacia dónde iba la línea), y FuerteEsAcorde movía después las de las partes 4 y 12 y
  // las tenidas a semitono. Un compositor no escribe la melodía y luego la arregla: en el tiempo fuerte elige, de las
  // notas del acorde, la que sigue el dibujo de la frase. Aquí se hace eso, compás a compás, con el acorde que va a sonar:
  //   · en el 1 y el 3 (pasos 0 y 8), nota de la TRÍADA; en el compás de la cadencia, la raíz (como el período hacía);
  //   · si el grado escrito no lo es, el grado vecino que sí lo es, primero por el lado hacia el que se mueve la línea
  //     (un grado, luego dos, luego tres): el contorno del motivo se conserva y el salto no crece;
  //   · el resto lo juzga la misma regla del solista que antes corregía (FuerteEsAcorde.juzgarNotasDelTema): la nota de
  //     la parte que no resuelve por paso y la tenida a semitono del acorde también buscan su grado vecino. La apoyatura
  //     que resuelve por paso a nota del acorde se queda: es figura, no error;
  //   · la nota de paso que porGrados puso delante de una fuerte que se ha movido no puede quedarse repetida: se acerca
  //     por el otro lado.
  // Así la pasada que corregía queda en comprobación: sobre este compás no encuentra nada que mover.
  const VECINOS = [1, 2, 3];
  /** En la línea de blancas que camina el fuerte es solo el 1 (ver OrchestralMelodyGenerator.lineaDeBlancasQueCamina). */
  function soloElUnoEsFuerteAqui() {
    return Boolean(window.OrchestralMelodyGenerator?.lineaDeBlancasQueCamina?.(String((window.state || {}).autoComposerGenre || '').toLowerCase()));
  }
  const contadores = { compasesContraElAcorde: 0, notasElegidasPorElAcorde: 0, sinVecinoQueCumpla: 0 };
  function escribirContraElAcorde(compas, siguienteDelTema, contra, alturaDelGrado, esCadencia) {
    const pasosPorCompas = Math.max(8, Math.round(Number(window.STEPS) || 16));
    const mitad = Math.floor(pasosPorCompas / 2);
    const cuadrar = typeof contra.cuadrar === 'function' ? contra.cuadrar : (altura) => altura;
    const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
    const raiz = clase(Number(contra.raiz));
    const acorde = window.FuerteEsAcorde && typeof window.FuerteEsAcorde.acordeReal === 'function' && typeof window.FuerteEsAcorde.escalaViva === 'function'
      ? (() => { const escalaDelAcorde = window.FuerteEsAcorde.escalaViva(); return escalaDelAcorde ? window.FuerteEsAcorde.acordeReal(Number(contra.raiz), escalaDelAcorde) : null; })() : null;
    // La tríada del acorde que suena: la raíz, su tercera (mayor o menor, la que tenga el acorde) y su quinta. La 7.ª del
    // apilado no va al 1 ni al 3 de una melodía cantada (la 7.ª mayor tenida muerde la raíz del bajo una octava arriba).
    const tercera = acorde && acorde.has((raiz + 3) % 12) && !acorde.has((raiz + 4) % 12) ? (raiz + 3) % 12 : (raiz + 4) % 12;
    const quinta = acorde ? ([7, 6, 8].map((salto) => (raiz + salto) % 12).find((nota) => acorde.has(nota)) ?? (raiz + 7) % 12) : (raiz + 7) % 12;
    const triada = new Set([raiz, tercera, quinta]);
    const valeEnElFuerte = (altura) => (esCadencia ? clase(altura) === raiz : triada.has(clase(altura)));
    const soloElUnoEsFuerte = soloElUnoEsFuerteAqui();
    const esPasoFuerte = (paso) => paso === 0 || (paso === mitad && !soloElUnoEsFuerte);
    const notas = compas.map((x) => ({ paso: x.paso, dur: x.dur, grado: x.grado, dePaso: !!x.dePaso, pitch: cuadrar(alturaDelGrado(x.grado)) }));
    // Contado en legato (el break del club presenta el tema desnudo, cada nota hasta la siguiente): se juzga con lo que
    // va a durar de verdad, que es lo que decide si una nota es tenida. El período alarga después, no aquí.
    const duracionQueSuena = (i) => (contra.legato ? Math.max(1, (i + 1 < notas.length ? notas[i + 1].paso : pasosPorCompas) - notas[i].paso) : notas[i].dur);
    // El grado vecino que cumple, por el lado del dibujo: hacia donde viene la línea (o, en la primera, hacia donde va).
    const sentidoDe = (i) => {
      const antes = notas[i - 1]; const despues = notas[i + 1];
      const sentido = antes ? Math.sign(notas[i].grado - antes.grado) : (despues ? Math.sign(despues.grado - notas[i].grado) : 0);
      return sentido || 1;
    };
    const vecinoQueCumple = (i, cumple) => {
      const sentido = sentidoDe(i);
      // LA VOZ CANTADA ELIGE EL VECINO MÁS CERCANO A LA NOTA ANTERIOR (2026-11-05, F2 tanda 5). Por el lado del dibujo,
      // un paso que subía se convertía en tercera (la vecina de arriba) y la voz se volvía saltarina (melodia: pop 44 %,
      // country 43 → 35 % de pasos). Con `contra.suave`, entre los grados vecinos que cumplen —a un grado, y si no a
      // dos—, el que deja el intervalo más pequeño con la nota anterior, sin repetirla si hay otro; empate: el dibujo.
      const previa = notas[i - 1];
      if (contra.suave && previa) {
        for (const distancia of VECINOS) {
          const candidatos = [sentido, -sentido].map((lado) => {
            const grado = notas[i].grado + lado * distancia;
            return { grado, altura: cuadrar(alturaDelGrado(grado)) };
          }).filter((candidato) => cumple(candidato.altura, candidato.grado));
          if (!candidatos.length) continue;
          const coste = (candidato) => { const salto = Math.abs(candidato.altura - previa.pitch); return salto === 0 ? 3 : salto; };
          return candidatos.reduce((mejor, candidato) => (coste(candidato) < coste(mejor) ? candidato : mejor));
        }
        return null;
      }
      for (const distancia of VECINOS) {
        for (const lado of [sentido, -sentido]) {
          const grado = notas[i].grado + lado * distancia;
          const altura = cuadrar(alturaDelGrado(grado));
          if (cumple(altura, grado)) return { grado, altura };
        }
      }
      return null;
    };
    const ponerEn = (i, elegido) => {
      const previa = notas[i - 1];
      notas[i].grado = elegido.grado; notas[i].pitch = elegido.altura;
      if (previa && previa.dePaso && previa.pitch === elegido.altura) {
        // Se acerca por el lado del que venía la línea: si subía, desde un grado por debajo.
        const desdeAbajo = (notas[i - 2] ? notas[i - 2].grado : previa.grado - 1) <= elegido.grado;
        previa.grado = elegido.grado + (desdeAbajo ? -1 : 1);
        previa.pitch = cuadrar(alturaDelGrado(previa.grado));
      }
    };
    notas.forEach((nota, i) => {
      if (!esPasoFuerte(nota.paso) || valeEnElFuerte(nota.pitch)) return;
      const elegido = vecinoQueCumple(i, valeEnElFuerte);
      if (elegido) ponerEn(i, elegido);
    });
    // La regla del solista, la misma que comprobará la pasada. Con la primera nota del compás siguiente detrás, para que
    // la apoyatura que resuelve en la barra cuente como resuelta.
    if (window.FuerteEsAcorde && typeof window.FuerteEsAcorde.juzgarNotasDelTema === 'function') {
      const raices = [Number(contra.raiz), Number.isFinite(Number(contra.raizSiguiente)) ? Number(contra.raizSiguiente) : Number(contra.raiz)];
      const detras = siguienteDelTema ? { startStep: pasosPorCompas + siguienteDelTema.paso, pitch: cuadrar(alturaDelGrado(siguienteDelTema.grado)), durationSteps: siguienteDelTema.dur } : null;
      const comoNotas = () => notas.map((nota, i) => ({ startStep: nota.paso, pitch: nota.pitch, durationSteps: duracionQueSuena(i), __nota: nota })).concat(detras ? [detras] : []);
      const pendientesCon = (i, altura) => {
        const prueba = comoNotas();
        prueba[i].pitch = altura;
        return window.FuerteEsAcorde.juzgarNotasDelTema(contra.pista, prueba, raices).filter((pendiente) => pendiente.nota.__nota);
      };
      for (let vuelta = 0; vuelta < 3; vuelta += 1) {
        const pendientes = window.FuerteEsAcorde.juzgarNotasDelTema(contra.pista, comoNotas(), raices).filter((pendiente) => pendiente.nota.__nota);
        if (!pendientes.length) break;
        for (const pendiente of pendientes) {
          const i = notas.indexOf(pendiente.nota.__nota);
          const esFuerte = esPasoFuerte(notas[i].paso);
          const laReglaYaEligio = soloElUnoEsFuerte && !esFuerte;   // trae adónde ir sin romper el paso (FuerteEsAcorde.vecinaQueNoMuerde)
          const elegido = laReglaYaEligio ? null : vecinoQueCumple(i, (altura) => (!esFuerte || valeEnElFuerte(altura)) && !pendientesCon(i, altura).some((otro) => otro.nota.__nota === notas[i]));
          if (!elegido && !laReglaYaEligio) contadores.sinVecinoQueCumpla += 1;
          ponerEn(i, elegido || { grado: notas[i].grado, altura: pendiente.altura });
        }
      }
    }
    contadores.compasesContraElAcorde += 1;
    notas.forEach((nota, i) => { if (nota.pitch !== cuadrar(alturaDelGrado(compas[i].grado))) contadores.notasElegidasPorElAcorde += 1; });
    return notas.map((nota) => ({ paso: nota.paso, dur: nota.dur, pitch: nota.pitch }));
  }

  /** Diagnóstico de la escritura contra el acorde: compases escritos así, notas que el acorde hizo cambiar de grado y
   *  las que no encontraron grado vecino y se quedaron con la nota que daba la regla. */
  function stats() { return Object.assign({}, contadores); }

  window.PartituraDeCancion = { actual, fijarTema, heredarTema, notasDelCompas, componerTema, familiaDe, porGrados, stats, escribirContraElAcorde };
})();
