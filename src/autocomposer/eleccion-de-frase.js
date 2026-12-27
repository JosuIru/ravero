/**
 * ELECCIÓN DE FRASE — qué frase del banco le toca a cada canción, y con qué ritmo y qué dibujo (2026-11-11).
 * ============================================================================
 * phrase-bank.js guarda las frases escritas a mano (los datos); aquí se decide cuál suena. Sale de aquel archivo por
 * tamaño (check:tamano) y porque son dos cosas distintas: el repertorio y cómo se reparte.
 *
 * Tres piezas, cada una con su porqué más abajo:
 *   · el orden de las frases, barajado por vuelta;
 *   · las frases cruzadas (el ritmo de una con el dibujo de otra) y el ritmo que varía — piloto en country y house;
 *   · `pickPhrase(género, nº de canción, { temaB })`, la única puerta.
 * Cuelga de window.PhraseBank (pickPhrase, cruzarFrases): mismo namespace, sin global nuevo.
 */
(function () {
  'use strict';

  const banco = window.PhraseBank;
  if (!banco) return;
  const PHRASES = banco.PHRASES;
  const resolverClave = banco.resolverClave;

  // EL ORDEN DE LAS FRASES, BARAJADO POR VUELTA (2026-11-11, el usuario: «quiero que Ravero siempre suene fresco, no que
  // dentro de dos meses me conozca todas las melodías»). La frase de la canción era `contador % nº de frases`: con 7-9
  // frases por género, la misma vuelta en el mismo orden para siempre, y además el puente (contador + 1) cantaba la
  // frase que iba a ser el tema de la canción SIGUIENTE. Medido el 11-10/11 en 12 canciones por género: las notas no
  // se repiten entre dos canciones con la misma frase (0-4 % de figuras), el ritmo sí (21-40 % frente a 7-18 %).
  //   · Cada vuelta por la lista sale en un orden distinto, y la primera frase de una vuelta nunca es la última de la
  //     anterior. Sigue siendo determinista por (género, nº de canción): el enlace de una canción la reproduce igual.
  //   · El tema B (el puente) es la frase que queda MÁS LEJOS en la vuelta, no la vecina.
  function barajarLaVuelta(clave, numero, cuantas) {
    const orden = Array.from({ length: cuantas }, (_, indice) => indice);
    const dado = window.Semillas && typeof window.Semillas.azar === 'function' ? window.Semillas.azar('orden-de-frases', clave, numero) : null;
    for (let indice = orden.length - 1; dado && indice > 0; indice -= 1) {
      const otro = Math.floor(dado() * (indice + 1));
      [orden[indice], orden[otro]] = [orden[otro], orden[indice]];
    }
    return orden;
  }
  // CADA VUELTA SE CALCULA SOLA (2026-12-25, parón de 20 s medido en rock al cambiar de canción). Se barajaban y se
  // guardaban todas las vueltas desde la primera, y los candidatos del estribillo (partitura-de-cancion.js) piden la
  // frase con números de canción de decenas de millones: millones de listas de golpe, con el hilo parado y la memoria
  // llena. Solo hace falta la de antes, por la costura: que no caiga la misma frase dos canciones seguidas.
  function ordenDeLaVuelta(clave, vuelta, cuantas) {
    if (cuantas === 2) return barajarLaVuelta(clave, 0, cuantas);   // con dos frases, no repetir es alternar
    const orden = barajarLaVuelta(clave, vuelta, cuantas);
    const ultimaDeAntes = vuelta > 0 ? barajarLaVuelta(clave, vuelta - 1, cuantas)[cuantas - 1] : -1;
    if (cuantas > 1 && orden[0] === ultimaDeAntes) [orden[0], orden[1]] = [orden[1], orden[0]];
    return orden;
  }

  // FRASES CRUZADAS — el ritmo de una frase con el dibujo de otra (2026-11-11, piloto en country y house).
  // El usuario: «un generador de melodías para frases más aleatorio pero que funcione bien en cada género». El dilema
  // medido: los generadores libres suenan correctos y sin carácter; el banco suena al género, pero son 7-14 frases, y lo
  // que se repite entre dos canciones que comparten frase no son las notas (0-4 %) sino el RITMO (21-40 %).
  // Cada frase escrita lleva dos mitades pegadas: su ritmo (las duraciones) y su dibujo (por dónde sube, baja y salta,
  // con las alturas que su autor eligió para ese género). Aquí se separan y se cruzan: con 7 frases salen 49
  // combinaciones y con 9, 81; las 7 o 9 originales siguen saliendo, como una combinación más.
  //   · El dibujo se estira o se encoge al número de notas del ritmo conservando su principio, su cima y su final.
  //   · Una combinación tiene que valer: que cante (ni un salto de más de una sexta mayor, que es el mayor que ya hay
  //     en el banco de estos géneros; ni más de la mitad de las notas repitiendo la anterior) y que no se quede en una
  //     sola altura. La que no vale prueba con el dibujo siguiente; si ninguna vale, suena la frase original.
  //   · Determinista por (género, nº de canción), como todo el banco: el enlace de una canción la reproduce igual.
  // Sin knob (decisión 2026-10-25): se oye en Ravero.
  // QUÉ SE LE HACE A CADA GÉNERO. Dos modos, y la regla salió de los controles del piloto (12 canciones con y sin, mismo
  // código):
  //   · 'ritmo-y-dibujo'  country: cruzar no estropea nada (saltos sin compensar 7 → 4 canciones, el resto ±2).
  //   · 'solo-ritmo'      house: con el cruce la voz salía saltarina en 5 de 12 (2 sin él) y el gancho chocaba con la
  //                       armonía en 8 (5 sin él) — sus frases son ganchos largos con las notas de apoyo puestas a
  //                       propósito sobre el compás; un filtro de «notas de apoyo del género» no lo arregló (los mismos
  //                       8 y 5). Conservando el dibujo y variando solo el ritmo, todos los lectores a ±1.
  // El resto del banco entra en 'solo-ritmo', que es el modo que no toca el dibujo; pasa a 'ritmo-y-dibujo' el que
  // tenga su control hecho. Control de la extensión (pop, hiphop, trance y rock, 12 canciones con y sin): todos los
  // lectores de la voz a ±2 canciones, ninguno peor de forma clara.
  // LO QUE NO SE HA CONSEGUIDO MEDIR: que baje el ritmo en común entre dos canciones del mismo origen (hiphop 17 → 18 %,
  // rock 22 → 22 %; tampoco encadenando dos variaciones, que se probó y se retiró). Casi todo ese parecido es del
  // idioma del género —dos canciones cualesquiera ya comparten el 12-15 %—, no de la frase. Lo que esto da es más
  // frases escritas distintas por género (de 7-9 a 20-30); si se nota, lo dirá el oído. FUERA, a propósito: los géneros cuya frase es una línea que se toca entera o un ostinato
  // que ES la canción (goa, psytrance, techno, minimal, dark) — ahí variar el ritmo es romper el loop.
  const SIN_FRASES_CRUZADAS = ['goa', 'psytrance', 'techno', 'minimal', 'dark'];
  const FRASES_CRUZADAS_POR_GENERO = { country: 'ritmo-y-dibujo' };
  for (const generoDelBanco of Object.keys(PHRASES)) {
    if (!SIN_FRASES_CRUZADAS.includes(generoDelBanco) && !FRASES_CRUZADAS_POR_GENERO[generoDelBanco]) FRASES_CRUZADAS_POR_GENERO[generoDelBanco] = 'solo-ritmo';
  }
  const GENEROS_CON_FRASES_CRUZADAS = Object.keys(FRASES_CRUZADAS_POR_GENERO);
  const SALTO_MAYOR_QUE_CANTA = 9;
  const frasesCruzadas = {};

  function dibujoAlLargoDelRitmo(alturasDelDibujo, cuantasNotas) {
    if (cuantasNotas <= 1 || alturasDelDibujo.length <= 1) return Array.from({ length: cuantasNotas }, () => alturasDelDibujo[0]);
    return Array.from({ length: cuantasNotas }, (_, indice) => alturasDelDibujo[Math.round(indice * (alturasDelDibujo.length - 1) / (cuantasNotas - 1))]);
  }

  function laFraseCanta(notas) {
    const alturas = notas.filter((nota) => nota && nota[0] !== null).map((nota) => Number(nota[0]));
    if (alturas.length < 3 || new Set(alturas).size < 2) return false;
    let repetidas = 0;
    for (let indice = 1; indice < alturas.length; indice += 1) {
      const salto = Math.abs(alturas[indice] - alturas[indice - 1]);
      if (salto > SALTO_MAYOR_QUE_CANTA) return false;
      if (salto === 0) repetidas += 1;
    }
    return repetidas <= (alturas.length - 1) / 2;
  }

  // Qué parte de la frase va por grados (segundas o nota repetida): lo que la hace cantable en vez de saltarina.
  function parteQueVaPorGrados(notas) {
    const alturas = notas.filter((nota) => nota && nota[0] !== null).map((nota) => Number(nota[0]));
    if (alturas.length < 2) return 1;
    let porGrados = 0;
    for (let indice = 1; indice < alturas.length; indice += 1) if (Math.abs(alturas[indice] - alturas[indice - 1]) <= 2) porGrados += 1;
    return porGrados / (alturas.length - 1);
  }

  // EL RITMO TAMBIÉN VARÍA (mismo día, medido con el cruce solo: dos canciones con el ritmo de la misma frase seguían
  // compartiendo el 21-27 % de sus figuras rítmicas, igual que antes: cruzar cambia la pareja, no el ritmo). Tres
  // maneras de decir el mismo ritmo sin cambiarle el largo ni la última nota, que es la que cierra:
  //   1 · trocada   las dos primeras duraciones vecinas distintas cambian de sitio (larga-corta ↔ corta-larga);
  //   2 · partida   la nota más larga del cuerpo se parte en dos mitades;
  //   3 · unida     las dos primeras notas vecinas más cortas se funden en una.
  // 0 es el ritmo tal cual. La que no se puede aplicar (o trae silencios escritos) deja el ritmo como está.
  const MANERAS_DEL_RITMO = 4;
  function variarElRitmo(duraciones, manera) {
    const cuerpo = duraciones.length - 1;                       // la última no se toca
    if (!manera || cuerpo < 2 || duraciones.some((duracion) => !(Number(duracion) > 0))) return duraciones;
    if (manera === 1) {
      for (let indice = 0; indice + 1 < cuerpo; indice += 1) {
        if (duraciones[indice] !== duraciones[indice + 1]) {
          const trocado = duraciones.slice();
          [trocado[indice], trocado[indice + 1]] = [trocado[indice + 1], trocado[indice]];
          return trocado;
        }
      }
      return duraciones;
    }
    if (manera === 2) {
      let masLarga = 0;
      for (let indice = 1; indice < cuerpo; indice += 1) if (duraciones[indice] > duraciones[masLarga]) masLarga = indice;
      if (duraciones[masLarga] < 1) return duraciones;          // una semicorchea no se parte más
      const mitad = duraciones[masLarga] / 2;
      return duraciones.slice(0, masLarga).concat([mitad, mitad], duraciones.slice(masLarga + 1));
    }
    const masCorta = Math.min(...duraciones.slice(0, cuerpo));
    for (let indice = 0; indice + 1 < cuerpo; indice += 1) {
      if (duraciones[indice] === masCorta && duraciones[indice + 1] === masCorta) {
        return duraciones.slice(0, indice).concat([masCorta * 2], duraciones.slice(indice + 2));
      }
    }
    return duraciones;
  }

  // LA CARA ELIGE CÓMO SE DICE EL RITMO (2026-11-11, «que funcione bien en cada género y cara»). Las maneras no pesan
  // igual en todas: una cara viva (energía alta, o intención visceral, festiva o épica) tira a PARTIR la nota larga
  // —más notas, más empuje—; una calmada (energía baja, o íntima o hipnótica), a UNIR dos cortas —menos notas, más
  // aire—. Las demás, a partes iguales. Pesos en el orden tal cual · trocada · partida · unida.
  const PESOS_DE_CARA_VIVA = [2, 3, 4, 1];
  const PESOS_DE_CARA_CALMADA = [3, 2, 1, 4];
  function maneraSegunLaCara(tirada) {
    const receta = (window.state && window.state.autoComposerSongRecipe) || {};
    const energia = Number(receta.energy);
    const intencion = String(receta.intencion || '').toLowerCase();
    const viva = (Number.isFinite(energia) && energia >= 1.08) || /^(visceral|festiva|epica)$/.test(intencion);
    const calmada = (Number.isFinite(energia) && energia <= 0.92) || /^(intima|hipnotica)$/.test(intencion);
    // Si la cara dice las dos cosas (íntima pero enérgica), ninguna manda.
    const pesos = viva === calmada ? [1, 1, 1, 1] : (viva ? PESOS_DE_CARA_VIVA : PESOS_DE_CARA_CALMADA);
    let resto = tirada * pesos.reduce((suma, peso) => suma + peso, 0);
    for (let manera = 0; manera < MANERAS_DEL_RITMO; manera += 1) { resto -= pesos[manera]; if (resto < 0) return manera; }
    return 0;
  }

  /** La frase con el ritmo de `fraseDelRitmo` (dicho de una `manera`) y el dibujo de `fraseDelDibujo`, o null si no canta. */
  function cruzarFrases(fraseDelRitmo, fraseDelDibujo, clave, manera) {
    const alturasDelDibujo = fraseDelDibujo.notes.filter((nota) => nota && nota[0] !== null && Number.isFinite(Number(nota[0]))).map((nota) => Number(nota[0]));
    const conSilencios = fraseDelRitmo.notes.some((nota) => !nota || nota[0] === null);
    const duracionesEscritas = fraseDelRitmo.notes.map((nota) => Number(nota && nota[1]));
    const duraciones = conSilencios ? duracionesEscritas : variarElRitmo(duracionesEscritas, manera || 0);
    const ritmoVariado = duraciones !== duracionesEscritas;
    const sonoras = conSilencios ? fraseDelRitmo.notes.filter((nota) => nota && nota[0] !== null).length : duraciones.length;
    if (!alturasDelDibujo.length || !sonoras) return null;
    const alturas = dibujoAlLargoDelRitmo(alturasDelDibujo, sonoras);
    let siguiente = 0;
    const notas = conSilencios
      ? fraseDelRitmo.notes.map((nota) => ((nota && nota[0] !== null) ? [alturas[siguiente++], nota[1]] : nota))
      : duraciones.map((duracion, indice) => [alturas[indice], duracion]);
    if (!laFraseCanta(notas)) return null;
    // NI MÁS SALTARINA QUE SUS PADRES (medido en el piloto: al encoger un dibujo largo a un ritmo de pocas notas se
    // pierden las notas de paso, y en house las canciones con la voz «saltarina» pasaban de 1 a 5 de 12). Cada
    // género tiene su medida —el country va por terceras, el house por grados—: la da la menos cantable de las dos.
    if (parteQueVaPorGrados(notas) < Math.min(parteQueVaPorGrados(fraseDelRitmo.notes), parteQueVaPorGrados(fraseDelDibujo.notes)) - 0.05) return null;
    const sinGenero = (nombre) => String(nombre).replace(new RegExp(`^${clave}-`), '');
    const apellido = (fraseDelDibujo === fraseDelRitmo ? '' : `×${sinGenero(fraseDelDibujo.name)}`) + (ritmoVariado ? `~${manera}` : '');
    return { name: fraseDelRitmo.name + apellido, notes: notas, cruzada: true };
  }

  function fraseCruzadaDelSitio(clave, lista, vuelta, sitio, indiceDelRitmo) {
    const soloRitmo = FRASES_CRUZADAS_POR_GENERO[clave] === 'solo-ritmo';
    const ordenDeDibujos = soloRitmo ? lista.map(() => indiceDelRitmo) : ordenDeLaVuelta(`${clave}·dibujo`, vuelta, lista.length);
    const dado = window.Semillas && typeof window.Semillas.azar === 'function' ? window.Semillas.azar('manera-del-ritmo', clave, vuelta, sitio) : null;
    const maneraSorteada = dado ? maneraSegunLaCara(dado()) : 0;
    // Primero con la manera sorteada; si ningún dibujo canta con ella, con el ritmo tal cual.
    for (const manera of (maneraSorteada ? [maneraSorteada, 0] : [0])) {
      for (let intento = 0; intento < lista.length; intento += 1) {
        const indiceDelDibujo = ordenDeDibujos[(sitio + intento) % lista.length];
        if (indiceDelDibujo === indiceDelRitmo && manera === 0) return lista[indiceDelRitmo];          // le tocó la original
        const llave = `${clave}|${indiceDelRitmo}×${indiceDelDibujo}~${manera}`;
        if (!(llave in frasesCruzadas)) frasesCruzadas[llave] = cruzarFrases(lista[indiceDelRitmo], lista[indiceDelDibujo], clave, manera);
        if (frasesCruzadas[llave]) return frasesCruzadas[llave];
      }
    }
    return lista[indiceDelRitmo];
  }

  // FRASES NUEVAS DEL IDIOMA (2026-11-14). Medido ese día con pickPhrase en 60 canciones por género: con la baraja y
  // las frases cruzadas ninguna frase de base pasa del 15 %, pero los géneros que viven SOLO del banco —no tienen
  // generador detrás que se reparta las canciones, como el rock o el house— daban 16-23 frases distintas en 60
  // canciones: cada una vuelve cada tres o cuatro. Con Ravero sonando a diario eso es justo lo que se aprende de
  // memoria («no quiero que dentro de dos meses me conozca todas las melodías»).
  // El dilema de siempre: un generador libre suena correcto y sin carácter; el banco suena al género. Aquí el
  // generador NO es libre: todo lo que usa sale de las frases escritas de ESE género, que son su gramática:
  //   · las alturas que usan (su modo y su registro) y, aparte, las que sostienen notas largas o cierran: los APOYOS.
  //     Una nota larga cae en un apoyo, como en el banco, que es lo que hace que la frase no choque con la armonía
  //     (la lección del house: el cruce chocaba porque movía las notas de apoyo de sitio);
  //   · cómo se encadenan sus duraciones (qué figura sigue a cuál), cuánto mide la frase y cuánto la nota final;
  //   · por dónde empiezan y dónde cierran, y cuánto saltan (en pasos por su propio vocabulario de alturas).
  // Luego cada frase nueva pasa los mismos filtros que una cruzada —que cante, ni más saltarina ni más ancha que el
  // banco del género— y no puede ser una del banco. Determinista por (género, nº de canción): el enlace la reproduce.
  // Las escritas siguen sonando (con sus cruces y su ritmo variado) en el resto de canciones.
  // Solo los géneros cuya única fuente de lead es el banco; los demás ya reparten con su generador.
  // 'drill-melodic' es la cara melódica del drill con banco propio (phrase-bank.js): sin ella en la lista, sus canciones
  // perdían las frases nuevas que el resto del drill sí tiene.
  const GENEROS_CON_FRASES_NUEVAS = ['gospel', 'hiphop', 'rnb', 'trap', 'drill', 'drill-melodic', 'reggaeton', 'afrobeats'];
  const PARTE_DE_CANCIONES_CON_FRASE_NUEVA = 0.6;
  const INTENTOS_DE_FRASE_NUEVA = 40;
  const gramaticasPorGenero = {};

  const notasRepetidas = (alturas) => alturas.reduce((cuenta, altura, indice) => cuenta + (indice > 0 && altura === alturas[indice - 1] ? 1 : 0), 0);

  // LA FRASE ACABA EN REPOSO: la última nota dura una negra o más y no menos que ninguna del cuerpo. Medido en el A/B del
  // 11-14 (12 canciones × hiphop, trap y gospel, con y sin): con las frases nuevas el lector `melodia` veía menos frases
  // con reposo (hiphop 52 % frente a 63 %, trap 81 % frente a 93 %), y es lo único que iba en la misma dirección en todos.
  // En el banco cierran así todas las de gospel, hiphop, rnb, trap, reggaetón y afrobeats; en drill, 4 de 7 (sus
  // frases acaban a menudo en una nota corta que cuelga), así que la regla se aplica al género que la cumple en el banco.
  const cierraConReposo = (duraciones) => {
    const ultima = duraciones[duraciones.length - 1];
    return ultima >= 2 && duraciones.slice(0, -1).every((duracion) => duracion <= ultima);
  };

  function gramaticaDelGenero(clave, lista) {
    if (gramaticasPorGenero[clave]) return gramaticasPorGenero[clave];
    const sonorasDe = (frase) => frase.notes.filter((nota) => nota && nota[0] !== null && Number(nota[1]) > 0);
    const frases = lista.map(sonorasDe).filter((notas) => notas.length >= 3);
    const alturas = [...new Set(frases.flat().map((nota) => Number(nota[0])))].sort((una, otra) => una - otra);
    // APOYO = altura que sostiene o cierra en DOS frases del género o más. Con una sola bastaba para que el 2 de hiphop
    // (que la frase lofi sostiene entre dos terceras) cayera largo sobre el acorde menor: roce tenido de semitono con su
    // tercera en el 20 % de los compases (medido en la primera grabación del 11-14).
    const vecesDeApoyo = {};
    const apoyos = new Set();
    const transiciones = {};
    const pasos = [];
    const gramatica = {
      alturas, apoyos, transiciones, pasos,
      primerasDuraciones: [], largos: [], finales: [], primerasAlturas: [], ultimasAlturas: [],
      notasMin: Infinity, notasMax: 0, anchoMin: Infinity, anchoMax: 0, saltoMax: 0, porGradosMin: 1, repetidasMax: 0, cierraConReposo: false,
    };
    let frasesConReposo = 0;
    for (const notas of frases) {
      const duraciones = notas.map((nota) => Number(nota[1]));
      if (cierraConReposo(duraciones)) frasesConReposo += 1;
      const alturasDeLaFrase = notas.map((nota) => Number(nota[0]));
      new Set(notas.filter((nota, indice) => duraciones[indice] >= 2 || indice === notas.length - 1).map((nota) => Number(nota[0])))
        .forEach((altura) => { vecesDeApoyo[altura] = (vecesDeApoyo[altura] || 0) + 1; });
      gramatica.primerasDuraciones.push(duraciones[0]);
      for (let indice = 1; indice < duraciones.length - 1; indice += 1) (transiciones[duraciones[indice - 1]] || (transiciones[duraciones[indice - 1]] = [])).push(duraciones[indice]);
      gramatica.largos.push(duraciones.reduce((suma, duracion) => suma + duracion, 0));
      gramatica.finales.push(duraciones[duraciones.length - 1]);
      gramatica.primerasAlturas.push(alturasDeLaFrase[0]);
      gramatica.ultimasAlturas.push(alturasDeLaFrase[alturasDeLaFrase.length - 1]);
      for (let indice = 1; indice < alturasDeLaFrase.length; indice += 1) {
        pasos.push(alturas.indexOf(alturasDeLaFrase[indice]) - alturas.indexOf(alturasDeLaFrase[indice - 1]));
        gramatica.saltoMax = Math.max(gramatica.saltoMax, Math.abs(alturasDeLaFrase[indice] - alturasDeLaFrase[indice - 1]));
      }
      gramatica.notasMin = Math.min(gramatica.notasMin, notas.length);
      gramatica.notasMax = Math.max(gramatica.notasMax, notas.length);
      const ancho = Math.max(...alturasDeLaFrase) - Math.min(...alturasDeLaFrase);
      gramatica.anchoMax = Math.max(gramatica.anchoMax, ancho);
      gramatica.anchoMin = Math.min(gramatica.anchoMin, ancho);
      gramatica.repetidasMax = Math.max(gramatica.repetidasMax, notasRepetidas(alturasDeLaFrase));
      gramatica.porGradosMin = Math.min(gramatica.porGradosMin, parteQueVaPorGrados(notas));
    }
    gramatica.cierraConReposo = frasesConReposo >= 0.8 * frases.length;
    Object.keys(vecesDeApoyo).filter((altura) => vecesDeApoyo[altura] >= 2).forEach((altura) => apoyos.add(Number(altura)));
    gramaticasPorGenero[clave] = gramatica;
    return gramatica;
  }

  // El ritmo: figuras encadenadas como se encadenan en el banco, hasta el largo de una frase del género, y la última
  // nota con el largo de un final del género (si no cuadra, la tirada no vale).
  function ritmoDelIdioma(gramatica, dado) {
    const elegir = (opciones) => opciones[Math.floor(dado() * opciones.length)];
    const largo = elegir(gramatica.largos);
    const duraciones = [elegir(gramatica.primerasDuraciones)];
    let llevado = duraciones[0];
    while (duraciones.length < gramatica.notasMax) {
      const resto = largo - llevado;
      if (resto <= 0) return null;
      if (gramatica.finales.includes(resto) && duraciones.length + 1 >= gramatica.notasMin && dado() < 0.6) { duraciones.push(resto); return duraciones; }
      const siguientes = (gramatica.transiciones[duraciones[duraciones.length - 1]] || []).filter((duracion) => duracion < resto);
      if (!siguientes.length) {
        if (gramatica.finales.includes(resto) && duraciones.length + 1 >= gramatica.notasMin) { duraciones.push(resto); return duraciones; }
        return null;
      }
      const siguiente = elegir(siguientes);
      duraciones.push(siguiente);
      llevado += siguiente;
    }
    return null;
  }

  // El dibujo: arranca donde arranca el banco, anda con los pasos del banco por su vocabulario de alturas y, en las
  // dos últimas notas, se encamina a un cierre del banco. Cada nota larga (y la última) cae en un apoyo.
  function dibujoDelIdioma(gramatica, duraciones, dado) {
    const elegir = (opciones) => opciones[Math.floor(dado() * opciones.length)];
    const { alturas, apoyos } = gramatica;
    const ultimoSitio = alturas.length - 1;
    const cierre = alturas.indexOf(elegir(gramatica.ultimasAlturas));
    const alApoyoMasCercano = (sitio) => {
      let mejor = -1;
      for (let candidato = 0; candidato <= ultimoSitio; candidato += 1) {
        if (apoyos.has(alturas[candidato]) && (mejor < 0 || Math.abs(candidato - sitio) < Math.abs(mejor - sitio))) mejor = candidato;
      }
      return mejor < 0 ? sitio : mejor;
    };
    let sitio = alturas.indexOf(elegir(gramatica.primerasAlturas));
    const sitios = [duraciones[0] >= 2 ? alApoyoMasCercano(sitio) : sitio];
    sitio = sitios[0];
    for (let indice = 1; indice < duraciones.length; indice += 1) {
      const quedan = duraciones.length - 1 - indice;
      if (quedan === 0) { sitios.push(cierre); break; }
      let paso = elegir(gramatica.pasos);
      // Encaminarse al cierre: con dos notas por delante, el paso no puede dejar el cierre fuera de alcance.
      const pasoMayor = Math.max(...gramatica.pasos.map(Math.abs));
      if (Math.abs(cierre - (sitio + paso)) > pasoMayor * quedan) paso = Math.sign(cierre - sitio) * Math.min(pasoMayor, Math.abs(cierre - sitio));
      let nuevo = Math.max(0, Math.min(ultimoSitio, sitio + paso));
      if (duraciones[indice] >= 2) nuevo = alApoyoMasCercano(nuevo);
      sitios.push(nuevo);
      sitio = nuevo;
    }
    return sitios.map((sitioDeLaNota) => alturas[sitioDeLaNota]);
  }

  function fraseNuevaDelIdioma(clave, lista, ...partesDeLaSemilla) {
    const dado = window.Semillas && typeof window.Semillas.azar === 'function' ? window.Semillas.azar('frase-nueva', clave, ...partesDeLaSemilla) : null;
    if (!dado) return null;
    const gramatica = gramaticaDelGenero(clave, lista);
    if (gramatica.alturas.length < 3 || !gramatica.pasos.length) return null;
    const escritas = new Set(lista.map((frase) => JSON.stringify(frase.notes)));
    for (let intento = 0; intento < INTENTOS_DE_FRASE_NUEVA; intento += 1) {
      const duraciones = ritmoDelIdioma(gramatica, dado);
      if (!duraciones) continue;
      const alturasDeLaFrase = dibujoDelIdioma(gramatica, duraciones, dado);
      const notas = duraciones.map((duracion, indice) => [alturasDeLaFrase[indice], duracion]);
      if (!laFraseCanta(notas) || escritas.has(JSON.stringify(notas))) continue;
      // Ni más ancha que la más ancha del banco ni más plana que la más estrecha; ni más notas repetidas que la que
      // más repite (laFraseCanta deja hasta la mitad: «0-0-0-2-0» pasaba, y en el banco urbano nadie repite más de una).
      const ancho = Math.max(...alturasDeLaFrase) - Math.min(...alturasDeLaFrase);
      if (ancho > gramatica.anchoMax || ancho < gramatica.anchoMin || notasRepetidas(alturasDeLaFrase) > gramatica.repetidasMax) continue;
      if (alturasDeLaFrase.some((altura, indice) => indice > 0 && Math.abs(altura - alturasDeLaFrase[indice - 1]) > gramatica.saltoMax)) continue;
      if (parteQueVaPorGrados(notas) < gramatica.porGradosMin - 0.05) continue;
      if (gramatica.cierraConReposo && !cierraConReposo(duraciones)) continue;
      return { name: `${clave}-nueva-${partesDeLaSemilla.join('-')}`, notes: notas, nueva: true };
    }
    return null;
  }

  // Selección determinista por (género, canción) → una frase "es" la de la canción, estable
  // durante el tema (como pickTune de celta). `temaB`: la otra frase de la canción, para el puente.
  function pickPhrase(genre, songCounter, opciones) {
    const bancoDeLaCara = ((typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {}).bancoDeFrases;
    const key = Array.isArray(PHRASES[bancoDeLaCara]) ? bancoDeLaCara : resolverClave(genre);   // 12-27: la balada de reggaeton
    const lista = PHRASES[key];
    if (!Array.isArray(lista) || !lista.length) return null;
    const contador = Math.abs(Math.round(Number(songCounter) || 0));
    // Los géneros que ya componen su frase como un período, con pregunta y respuesta (12-27): frases-de-periodo.js.
    const deEstaCancion = window.FrasesDePeriodo?.componer({ clave: key, frases: lista, cancion: contador, tema: opciones && opciones.temaB ? 'b' : 'a' });
    if (deEstaCancion) return deEstaCancion;
    // Atribución, no A/B: `FRASES_NUEVAS_DEL_IDIOMA = false` (arnés --knobs) deja solo las escritas, para medir.
    if (window.FRASES_NUEVAS_DEL_IDIOMA !== false && GENEROS_CON_FRASES_NUEVAS.includes(key) && window.Semillas && typeof window.Semillas.azar === 'function'
      && window.Semillas.azar('cancion-con-frase-nueva', key, contador)() < PARTE_DE_CANCIONES_CON_FRASE_NUEVA) {
      const nueva = fraseNuevaDelIdioma(key, lista, contador, opciones && opciones.temaB ? 'b' : 'a');
      if (nueva) return nueva;
    }
    const vuelta = Math.floor(contador / lista.length);
    const orden = ordenDeLaVuelta(key, vuelta, lista.length);
    const sitio = contador % lista.length;
    const sitioPedido = sitioQueLaCaraAdmite(lista, orden, opciones && opciones.temaB ? (sitio + Math.max(1, Math.floor(lista.length / 2))) % lista.length : sitio);
    if (GENEROS_CON_FRASES_CRUZADAS.includes(key) && lista.length > 2) return fraseCruzadaDelSitio(key, lista, vuelta, sitioPedido, orden[sitioPedido]);
    return lista[orden[sitioPedido]];
  }

  // LAS FRASES QUE NO SON DE LA CARA (2026-11-18, juez de electrónicos). El banco es del GÉNERO y la cara no podía decir
  // nada: en psytrance twilight y progressive salía psy-octave-chase —el chase de semicorcheas del full-on, 15 notas por
  // compás— y era el lead entero de la canción, cuando su carta pide secuencia corta (≤8) o pluck de 6-12. La receta
  // lista en `frasesFuera` las frases que no le van; si el sitio cae en una, pasa a la siguiente de la misma vuelta (sigue
  // siendo determinista por canción). Si las vetara todas, manda el sitio original.
  function sitioQueLaCaraAdmite(lista, orden, sitioPedido) {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const fuera = Array.isArray(receta.frasesFuera) ? receta.frasesFuera : null;
    if (!fuera || !fuera.length) return sitioPedido;
    for (let salto = 0; salto < lista.length; salto += 1) {
      const sitio = (sitioPedido + salto) % lista.length;
      if (!fuera.includes(lista[orden[sitio]].name)) return sitio;
    }
    return sitioPedido;
  }

  banco.pickPhrase = pickPhrase;
  banco.cruzarFrases = cruzarFrases;
})();
