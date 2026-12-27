/**
 * PEDAL ARMÓNICO — el bajo se queda quieto mientras la armonía se mueve
 * ============================================================================
 * Auditoría de recursos compositivos (2026-08-30): el proyecto tiene apoyaturas,
 * notas de paso, desarrollo motívico, walking con aproximación cromática,
 * dominantes secundarias y anticipación. No tenía NADA de pedal: cero apariciones
 * de "pedal point" / "nota pedal" en todo `src/`.
 *
 * El pedal es el recurso más barato que existe para crear tensión larga: el bajo
 * SOSTIENE una nota (la tónica o la dominante) mientras los acordes de encima
 * siguen su camino. Todo lo que pasa por arriba se vuelve disonante contra esa
 * nota fija, y la resolución —cuando el bajo por fin se mueve— se oye como un
 * alivio. Es el pre-estribillo de medio repertorio pop, el pedal de dominante
 * antes de la reexposición en la clásica, el bordón del post-rock y el "pedal
 * tone" del riff de metal.
 *
 * Sin él, el bajo de este proyecto SIEMPRE sigue la raíz del acorde compás a
 * compás (`chordRootPerBar` en bass-line-generator): armónicamente correcto y
 * dramáticamente plano, porque nunca hay un tramo donde la armonía tire y el
 * grave no la siga.
 *
 * QUÉ HACE Y QUÉ NO: esto no escribe notas. Solo decide, para un compás dado,
 * QUÉ RAÍZ debe usar el generador de bajo. Toda la rítmica, la articulación y el
 * idioma de la familia (walking, tumbao, one-drop…) siguen intactos: el bajista
 * toca lo mismo que iba a tocar, pero sobre otra nota. Por eso cabe en una línea
 * del despachador y no puede desincronizar nada.
 *
 * CONDICIONES DURAS (si no se cumplen, no hay pedal):
 *  - la armonía tiene que MOVERSE en el clip (dos raíces distintas al menos): un
 *    pedal bajo una armonía quieta no es un pedal, es la misma nota repetida.
 *  - el género tiene que tenerlo en su idioma (tabla abajo, defecto 0 = nada).
 *  - los géneros con bajo propio (árabe/indio/nativo) ni pasan por aquí: el
 *    despachador los descarta antes, y su bordón YA es un pedal permanente.
 *
 * Determinista: mismo compás absoluto + misma canción = misma decisión. Nada de
 * Math.random (un pedal que aparece y desaparece al re-renderizar el clip sonaría
 * a fallo, no a intención).
 *
 * Lee la tónica de la canción de `state` (no lo escribe); no depende del AudioContext.
 *
 * Knobs:
 *   window.PEDAL_ARMONICO = false      → lo desactiva entero
 *   window.PEDAL_ARMONICO_DOSIS = 0..2 → multiplica la frecuencia con que aparece
 *   window.PEDAL_ARMONICO_COMPASES     → largo del tramo en compases (defecto 4)
 */
(function () {
  'use strict';

  // Cada cuántos compases se sortea un tramo. Cuatro es el largo con el que el
  // pedal se oye COMO pedal: con dos apenas da tiempo a notar que el bajo no
  // sigue, y con ocho se convierte en un drone y se pierde la resolución.
  const COMPASES_POR_TRAMO_DEFECTO = 4;

  // Probabilidad de que un tramo lleve pedal, por género. El defecto es CERO
  // (fallback conservador: un recurso que aparece donde no es idiomático suena a
  // error de armonía, no a decisión). Solo se puebla donde el pedal es parte del
  // idioma reconocible del estilo.
  const DOSIS_POR_GENERO = {
    // Clásica y derivados: el pedal de dominante antes de la reexposición y el
    // pedal de tónica de la coda son literalmente material de manual.
    classical: 0.35, orchestral: 0.35, cinematic: 0.4, medieval: 0.3,
    // Post-rock / ambiente / sueño: el grave inmóvil bajo armonía que cambia ES
    // el gesto central del estilo (el crescendo entero se construye así).
    postrock: 0.45, ambient: 0.4, drone: 0.5, shoegaze: 0.4,
    // Metal y hard rock: el "pedal tone" — la cuerda grave al aire repetida
    // mientras el riff se mueve por encima. Aquí es idioma, no adorno.
    metal: 0.4, hardrock: 0.3, doom: 0.4, progressive: 0.35,
    // Electrónica de tensión larga: el bajo clavado bajo el acorde que sube es
    // el build entero del trance y del progressive house.
    trance: 0.35, progressivehouse: 0.3, psytrance: 0.25, synthwave: 0.25,
    // Canción: el pre-estribillo con el bajo quieto y la armonía tirando.
    pop: 0.2, rock: 0.2, gospel: 0.3, soul: 0.2, celtic: 0.25,
  };

  // PEDAL PERMANENTE (2026-10-20). Goa frente a una psy grabada por el usuario: en la psy el bajo rueda
  // sobre UNA nota (Sol1, el 40 % del tiempo en ella; el espectrograma son rayas fijas) mientras arriba
  // todo se mueve; el nuestro seguía la raíz de cada acorde frigio (23-29 % en su nota más tocada, lector
  // pedal-del-bajo). En el rodante psy el pedal no es un tramo de tensión: es el idioma entero, siempre en
  // la tónica (nunca la dominante). Knob: window.GOA_BAJO_EN_PEDAL = false.
  const PEDAL_PERMANENTE_DE_TONICA = /^goa$/;
  // EL BAJO DE CLUB VIVE EN LA TÓNICA (2026-10-20, el usuario: «house, trance, acid, psytrance y goa componen
  // como si fueran bandas, no música club»). Medido contra las referencias igualadas a −14 LUFS: en el house
  // real el bajo es UNA raya a 60-70 Hz que respira con el bombo durante todo el tema; el nuestro seguía la raíz
  // de cada acorde (house/acid con dosis 0 de pedal, trance 0,35 por tramos) y en el espectrograma de graves
  // quedaba una niebla sin nota. En club la armonía se mueve ARRIBA (stab, pad) y el suelo no se mueve: el
  // bajo sostiene la tónica y solo en el último compás de cada frase de cuatro vuelve a la raíz del acorde,
  // que es el guiño que hace que la frase cierre. Knob: window.CLUB_BAJO_EN_LA_TONICA = false (como antes).
  const PEDAL_DE_CLUB_EN_LA_TONICA = /^(house|deephouse|techhouse|trance|acid|psytrance)$/;
  // EL BAJO DEL TRANCE SIGUE AL ACORDE (2026-10-23, demucs sobre las referencias: Children, Sun and Moon, Punk, The
  // Gift). El pedal de arriba era cierto para el house progresivo y el psy, pero en trance el bajo cambia de nota CON
  // el acorde, cada compás o cada dos, y a contratiempo: es la progresión la que empuja el himno. Con el pedal, el
  // nuestro se quedaba en Si-Fa# mientras arriba sonaban Re o Mi. Knob: TRANCE_BAJO_SIGUE_AL_ACORDE = false (pedal).
  const BAJO_QUE_SIGUE_AL_ACORDE = /^trance$/;
  // EL GUIÑO DEL PSY, CADA OCHO (2026-11-03). Referencias de psytrance (darkpsy, full-on, progressive): el bajo cambia de raíz
  // cada 4,5-5,7 compases; el nuestro, con el guiño cada cuatro, cada 2,1 (full-on) a 4 — la armonía se movía como en una
  // banda. Siete compases en la tónica y uno en la raíz del acorde: el rodante es una máquina que casi no se mueve.
  const FRASE_DEL_GUINO = { psytrance: 8 };

  // EL PEDAL DE LA ORQUESTA CEDE DONDE MUERDE (2026-12-04, lector `roce`: scherzo de orquestal, ROCE-TENIDO de bajo y
  // órgano en 14 de 84 compases; mismo defecto en el trovador medieval). El pedal de dominante bajo el IV menor deja el
  // Mi de la tuba un compás entero contra el Fa del órgano: una novena menor tenida entre dos instrumentos graves no se
  // oye como tensión que pide resolver, sino como nota equivocada. En los compases donde el pedal queda a un semitono de
  // una nota del acorde, el bajo vuelve a la raíz; el resto del tramo sigue quieto. Solo en la familia orquestal: en el
  // metal, la cuerda al aire bajo la ♭II es justo el idioma.
  // Y EN LA FAMILIA HOUSE (2026-12-22, roces entre todas las voces en cinco géneros de club: deephouse lounge 10,7 pasos por
  // compás donde lo normal es 1-3). En mayor, el bajo clavado en Do bajo un Sol7 roza con su Si el compás entero. En menor la
  // regla casi no salta y el suelo sigue quieto. Acid y psytrance no entran: su máquina no se mueve y ese roce es idioma.
  const PEDAL_QUE_CEDE_SI_MUERDE = /^(classical|orchestral|cinematic|medieval|house|deephouse|techhouse)$/;
  function elPedalMuerdeAlAcorde(pedal, raizDelAcorde, genero) {
    if (!PEDAL_QUE_CEDE_SI_MUERDE.test(String(genero || '').split('-')[0]) || typeof window.UtilesDeClipMidi?.acordeDiatonicoDesde !== 'function') return false;
    const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
    const calidad = window.UtilesDeClipMidi.acordeDiatonicoDesde(raizDelAcorde, 3, 10);
    const clasesDelAcorde = [0, calidad.tercera, calidad.quinta].map((intervalo) => clase(raizDelAcorde + intervalo));
    return clasesDelAcorde.some((claseDelAcorde) => { const distancia = (claseDelAcorde - clase(pedal) + 12) % 12; return distancia === 1 || distancia === 11; });
  }

  function dosisParaGenero(genero) {
    if (window.PEDAL_ARMONICO === false) return 0;
    const clave = String(genero || '').toLowerCase();
    // Sub-géneros con guion (celtic-jig, medieval-danza…) heredan de su familia,
    // igual que en apoyo-y-paso.
    const familia = clave.split('-')[0];
    const declarada = Number.isFinite(Number(DOSIS_POR_GENERO[clave]))
      ? DOSIS_POR_GENERO[clave]
      : DOSIS_POR_GENERO[familia];
    if (!Number.isFinite(Number(declarada))) return 0;
    const escala = Number.isFinite(Number(window.PEDAL_ARMONICO_DOSIS))
      ? Math.max(0, Math.min(2, Number(window.PEDAL_ARMONICO_DOSIS))) : 1;
    return Math.max(0, Math.min(1, Number(declarada) * escala));
  }

  // Hash entero determinista (mismo mezclador que usan las variaciones por compás
  // del resto del proyecto). Devuelve 0..1.
  function sorteoEstable(semilla) {
    let x = (semilla | 0) >>> 0;
    x = (Math.imul(x ^ (x >>> 15), 2246822507) + 3266489909) >>> 0;
    x = (Math.imul(x ^ (x >>> 13), 3266489909) + 2246822507) >>> 0;
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }

  /**
   * ¿Qué raíz debe tocar el bajo en este compás?
   *
   * @param {Object} opciones
   *        genero            {string}  clave del género
   *        raicesPorCompas   {Array}   raíces del acorde de cada compás del clip
   *        compasAbsoluto    {number}  índice de compás GLOBAL (no local al clip)
   *        raizOriginal      {number}  la que tocaría sin pedal (se devuelve si no hay)
   *        cancion           {number}  contador de canción (para que no salga igual siempre)
   *        energia           {number}  0..1 — decide tónica (calma) o dominante (tensión)
   * @returns {number} la raíz a usar. Sin pedal devuelve `raizOriginal` tal cual.
   */
  function raizPedalDelCompas(opciones) {
    const config = opciones || {};
    const raizOriginal = Number(config.raizOriginal);
    if (!Number.isFinite(raizOriginal)) return config.raizOriginal;

    // CONDICIÓN DURA: sin movimiento armónico no hay pedal que valga. Con una
    // sola raíz en el clip el "pedal" sería la nota que ya sonaba — un cambio
    // invisible que solo serviría para inflar una estadística.
    const raices = Array.isArray(config.raicesPorCompas) ? config.raicesPorCompas : null;
    if (!raices || raices.length < 2) return raizOriginal;

    // El pedal permanente va ANTES de la condición de armonía que se mueve: un clip entero sobre Sib (la
    // bVI) también es un clip en el que el rodante psy sigue en la tónica. Y la tónica es la de la canción
    // (raíz de frase + transporte, como en bass-line-generator), no la del primer acorde del clip: medido en
    // el render, los clips de una sola raíz dejaban 144 de 360 notas fuera del pedal.
    const generoDelPedal = String(config.genero || '').toLowerCase();
    const fraseDelGuino = FRASE_DEL_GUINO[generoDelPedal] || 4;
    const compasDeCierreDeFrase = (Math.max(0, Math.round(Number(config.compasAbsoluto) || 0)) % fraseDelGuino) === fraseDelGuino - 1;
    const sigueAlAcorde = window.TRANCE_BAJO_SIGUE_AL_ACORDE !== false && BAJO_QUE_SIGUE_AL_ACORDE.test(generoDelPedal);
    if (sigueAlAcorde) return raizOriginal;
    const pedalDeClub = window.CLUB_BAJO_EN_LA_TONICA !== false && PEDAL_DE_CLUB_EN_LA_TONICA.test(generoDelPedal) && !compasDeCierreDeFrase;
    if (pedalDeClub || (PEDAL_PERMANENTE_DE_TONICA.test(generoDelPedal) && window.GOA_BAJO_EN_PEDAL !== false)) {
      const estado = window.state || {};
      const raizDeFrase = Number(estado.autoComposerPhraseRoot);
      const tonica = Number.isFinite(raizDeFrase)
        ? raizDeFrase + (Number(estado.autoComposerKeyShift) || 0) : Number(raices[0]);
      if (!Number.isFinite(tonica)) return raizOriginal;
      const distancia = ((((tonica - raizOriginal) % 12) + 12) % 12);
      if (elPedalMuerdeAlAcorde(tonica, raizOriginal, generoDelPedal)) return raizOriginal;
      // La octava la pone el plegado del generador; aquí basta con la clase de altura, cerca de la original.
      return distancia === 0 ? raizOriginal : raizOriginal + (distancia > 6 ? distancia - 12 : distancia);
    }
    const distintas = new Set(raices.map((r) => ((Number(r) % 12) + 12) % 12));
    if (distintas.size < 2) return raizOriginal;

    const dosis = dosisParaGenero(config.genero);
    if (dosis <= 0) return raizOriginal;

    const compasesPorTramo = Math.max(2, Math.min(8,
      Number(window.PEDAL_ARMONICO_COMPASES) || COMPASES_POR_TRAMO_DEFECTO));
    const compasAbsoluto = Math.max(0, Math.round(Number(config.compasAbsoluto) || 0));
    const tramo = Math.floor(compasAbsoluto / compasesPorTramo);
    const cancion = Math.round(Number(config.cancion) || 0);

    // Qué tramos llevan pedal cambia de canción a canción: si dependiera solo del
    // número de compás, el pedal caería SIEMPRE en los mismos sitios de la forma
    // y se oiría como una rejilla, no como una decisión (el defecto que ya mordió
    // a otros generadores deterministas del proyecto).
    if (sorteoEstable(tramo * 2654435761 + cancion * 40503 + 17) >= dosis) return raizOriginal;

    // ANCLA DEL PEDAL: la primera raíz del clip es la nota a la que la progresión
    // se refiere (el bajo del compás 1 es la tónica del ciclo en la práctica
    // totalidad de las progresiones que escribe el proyecto).
    // LA TÓNICA DE LA CANCIÓN, NO LA DEL CLIP (2026-11-05, F2). El ancla era `raices[0]`, la primera raíz del CLIP, y
    // los clips del bajo duran 1-2 compases: cada uno anclaba en su propio primer acorde y el «pedal» cambiaba de nota
    // de clip en clip dentro del mismo tramo —no se quedaba quieto, que es lo único que lo hace pedal—. No se oía
    // porque FuerteEsAcorde lo deshacía nota a nota; ahora que la regla lo respeta, tiene que ser un pedal de verdad:
    // la tónica (o su dominante) de la canción, la misma en todo el tramo. Mismo cálculo que el pedal de club de arriba.
    const estadoDelAncla = window.state || {};
    const raizDeFraseDelAncla = Number(estadoDelAncla.autoComposerPhraseRoot);
    const tonicaDeLaCancion = Number.isFinite(raizDeFraseDelAncla)
      ? raizDeFraseDelAncla + (Number(estadoDelAncla.autoComposerKeyShift) || 0) : NaN;
    const ancla = Number.isFinite(tonicaDeLaCancion)
      ? raizOriginal + ((((tonicaDeLaCancion - raizOriginal) % 12) + 12) % 12)
      : Number(raices[0]);
    if (!Number.isFinite(ancla)) return raizOriginal;

    // TÓNICA O DOMINANTE. El pedal de dominante EMPUJA (pide resolución, es el
    // del build y el del pre-estribillo); el de tónica ANCLA (es el de la coda y
    // el del post-rock que no va a ninguna parte). Se elige por energía: cuanta
    // más, más sentido tiene el que tira hacia delante.
    const energia = Math.max(0, Math.min(1, Number(config.energia)));
    const esDominante = sorteoEstable(tramo * 97 + cancion * 31 + 5) < (0.25 + energia * 0.5);
    const pedal = esDominante ? ancla + 7 : ancla;

    // El pedal solo tiene sentido mientras SEA distinto del acorde: si el compás
    // ya está sobre esa nota, no hay tensión que crear y se deja lo que había
    // (así el tramo se oye como "el bajo se queda" y no como "el bajo se movió a
    // la misma nota por otro camino").
    if ((((pedal - raizOriginal) % 12) + 12) % 12 === 0) return raizOriginal;
    if (elPedalMuerdeAlAcorde(pedal, raizOriginal, generoDelPedal)) return raizOriginal;

    return pedal;
  }

  window.raizPedalDelCompas = raizPedalDelCompas;
  // Expuestos para medir el componente en Node, no el sistema.
  window.__pedalArmonicoInternals = { dosisParaGenero, sorteoEstable, DOSIS_POR_GENERO };
})();
