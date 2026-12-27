/**
 * TIMBRES HERMANOS — cada canción de una cara puede sonar con otros timbres de la misma familia (2026-10-29).
 * ================================================================================================
 * El usuario: «no quiero que todas las caras suenen con los mismos timbres… aunque sea una cara del mismo género,
 * puede sonar de distintas maneras». Medido con scripts/eval/auditoria-de-caras.js (3 canciones por cara, cara
 * fijada, 70 caras de club): en 58 de 59 caras las canciones apenas variaban, y en trance, deephouse, techhouse,
 * minimal y psytrance la variedad de TIMBRE era 0,00 — cada cara declara un banco fijo por pista
 * (`receta.bancos`) y el resolvedor lo devolvía igual en todas sus canciones.
 *
 * Aquí, para las pistas de ACOMPAÑAMIENTO (pad, acordes, stab, arpegio, teclas), el banco declarado puede cambiar
 * por un HERMANO de su misma familia y de su misma mitad (suave/dura, clara/oscura: una cara blanda no recibe un stab
 * de hard techno). Dado sembrado por (canción, pista): la misma canción —el mismo enlace ?n=— suena igual; dos
 * canciones de la cara, no. Lo que define la cara no se toca: el lead (tiene su leadPool), el bajo, la voz del
 * proceso de techno, la textura. Nunca un banco de muestras que no esté ya precargado (callaría hasta cargarse): las
 * mitades son de sinte, y las muestras solo llegan desde las otras caras del género, que la precarga ya calienta. No
 * elige un banco que la cara ya use en otra pista (la regla del unísono, 10-27).
 *
 * …Y FUERA DE LA ELECTRÓNICA (2026-10-29, misma vara sobre las otras 432 caras): variedad de timbre 0,00 en 34 géneros
 * (acústico, afrobeats, ambient, blues, bossa, flamenco, funk, jazz, salsa, soul, trap, hip hop, clásica…). Allí los
 * timbres son MUESTRAS y el sorteo de acompañamiento por canción (accomp-reroll, 07-02) los deja fuera a propósito («ese
 * timbre es identidad»). El hermano sale entonces de los bancos que las OTRAS caras del mismo género declaran para esa
 * misma pista: timbres que el propio género ya eligió como suyos, y que la precarga ya calienta (genre-transition:
 * «los bancos que fija cada cara», 10-14). En electrónica se suman a las mitades de sinte, sin cruzar de mitad.
 *
 *   window.TimbresHermanos.variar(genero, pista, bancoDeclarado, receta) → banco para esta canción
 */
(function () {
  'use strict';

  // Familias por mitades. Un banco que no esté aquí no varía. juno-stab es MUESTRA: puede ser el declarado (su mitad
  // es la suave) pero nunca se elige como hermano.
  const MITADES = [
    { familia: 'stab', suena: 'suave', bancos: ['juno-stab', 'wt-stab-synthwave', 'pluck'] },
    { familia: 'stab', suena: 'dura', bancos: ['hard-electro-stab', 'wt-stab-digital', 'acid-stab'] },
    // EL ACORDE DEL DEEP NO ES UN STAB DURO (2026-10-30, carta de house deep: «stab cálido, nada de supersaw», medido
    // dark-chord → hard-electro-stab en 1 de 3 canciones). dark-chord es el acorde del deep house de Nueva Jersey; hard electro no.
    { familia: 'stab', suena: 'profunda', bancos: ['dark-chord'] },
    // LAS TECLAS CÁLIDAS (mismo día, soulful: rhodes → supersaw). Un Rhodes sin familia tomaba prestado CUALQUIER
    // banco de las caras hermanas. Un pianista cambia de piano a Rhodes o a órgano, no a una sierra. Son muestras:
    // solo llegan de las hermanas (ya precargadas), nunca del lado de sinte.
    { familia: 'teclas', suena: 'calida', soloDeHermanas: true, bancos: ['rhodes', 'epiano-pianet', 'fm-epiano', 'piano-acoustic', 'organ', 'epiano'] },
    { familia: 'pad', suena: 'clara', bancos: ['pad', 'wt-pad-vocal', 'wt-pad-pulso'] },
    { familia: 'pad', suena: 'oscura', bancos: ['darkpad', 'wt-pad-oscuro'] },
    { familia: 'pulsada', suena: 'pulsada', bancos: ['pluck', 'wt-pluck', 'electro-arp'] },
    // LA SEGUNDA VOZ Y EL RASGUEO DEL FOLK (2026-10-30, celtic: timbre entre canciones 0,17 con la paleta por cara). Un
    // reel lleva de segunda voz flauta, whistle o violín, y detrás guitarra o banjo: eso cambia de una sesión a otra.
    // La caña no está (clarinete-alboka, zurna-bombarde, gaita-uilleann): es la firma de la tradición y no varía.
    // Solo valen en las pistas de PISTAS_DE_TRADICION: fuera de ellas un violín de `strings` sigue sin mitad, como antes.
    { familia: 'segunda-voz', suena: 'sesion', soloDeHermanas: true, pistas: /^flute$/, bancos: ['flute', 'transverse-flute', 'violin'] },
    // El banjo es de baile: un lamento (`calma`: caoineadh, alala) no lo hereda; si lo declara, es suyo.
    { familia: 'rasgueo', suena: 'cuerda-pulsada', soloDeHermanas: true, pistas: /^instrument$/, bancos: ['guitar-acoustic-steel', 'guitar-classical', 'banjo'], noEnCalma: ['banjo'] },
    // EL CONTRACANTO DE LA BOSSA (2026-10-30, bossanova medida: timbre 0,00-0,21 con sus caras ya con paleta). Detrás de la
    // melodía, en `instrument`, contesta la flauta de la bossa clásica, el vibráfono del latin jazz o el clarinete del choro: eso cambia
    // de un disco a otro. El saxo tenor no está: es `brass`, y el sonido del género.
    { familia: 'contracanto', suena: 'bossa', soloDeHermanas: true, pistas: /^instrument$/, bancos: ['transverse-flute', 'vibraphone', 'clarinet'] },
  ];
  const SOLO_DECLARADO = new Set(['juno-stab']);
  // Acompañamiento. Guitarras, metales, lead, bajo y batería no: en banda suelen ser la identidad de la cara.
  const PISTAS_QUE_VARIAN = /^(pad|synth_pad|chords|synth_stab|arp|keys|organ|strings)$/;
  // …SALVO EN EL FOLK SIN BANDA (2026-10-30): en celtic, después del lead lo que más se oye es la segunda melodía (`flute`)
  // y el rasgueo (`instrument`); sin acompañamiento de teclas no había nada más que variar. Por género, y con tres reglas
  // más estrictas que el acompañamiento: solo varía un banco con mitad (la caña no la tiene), solo hereda de caras de su
  // MISMA tradición (`subgenre`: un banjo de sesión irlandesa no va a una muiñeira vasca) y el unísono se mira contra lo
  // que suena —los bancos y el lead de la cara—, no contra el mapa: su lead `violin` nunca suena en una cara que declara
  // el suyo, y vetaba el violín de segunda voz en todas. La firma de una cara (la gaita de pipe-march, la bombarde de
  // an-dro, la alboka de eresia) ya no se mueve: el lead no varía nunca y la caña no tiene mitad. Se probó `timbresFijos`
  // en las tres y MIDIÓ PEOR: timbre 0,16/0,08/0,23 → 0,00, porque congela también su pad y su cuerda grave, y dejan de
  // prestar su guitarra a strathspey, gavotte, plinn y hanter-dro. Otro género de folk que lo pida por carta va AQUÍ.
  // La bossa entra por lo mismo (2026-10-30): su acompañamiento de teclas tiene una o dos opciones por cara, y lo que más
  // cambia entre sus discos es quién contesta a la melodía. Con las tres reglas estrictas: el contracanto tiene mitad (el
  // rasgueo no se toca) y `subgenre` separa la bossa clásica (bossa) de la que la rodea (choro, tropicália: bossanova).
  const PISTAS_DE_TRADICION = { celtic: /^(flute|instrument)$/, bossanova: /^instrument$/ };
  // Cuántas canciones de cada cuatro se quedan con el banco declarado: la cara sigue sonando a sí misma a menudo.
  const PARTE_DECLARADA = 0.4;
  // LA ORQUESTA DE ÉPOCA (2026-10-30, auditoría de caras: philadelphia, salsoul y funk-chic, timbre 0,00 en sus tres
  // canciones). `timbresFijos` las congelaba para que no les llegara el Juno de la cósmica; pero una sesión de Sigma
  // Sound no suena igual de un disco a otro: los metales cambian de trompetas a saxos, el colchón de cuerdas a trompas
  // o a chelos, la línea alta de violines a violas, el Rhodes a piano. La cara que declara `timbresDeEpoca` varía SOLO
  // dentro de estos grupos (por pista, del mismo papel), ni presta ni recibe de las caras de sinte de su género. Son
  // muestras: la precarga las pide (genre-transition, `bancosDeEpoca`). Otro género con orquesta de época va AQUÍ.
  const ORQUESTA_DE_EPOCA = {
    disco: {
      chords: [['trumpet-stab-phil', 'trumpet-stac', 'sax-stac'], ['rhodes', 'piano-acoustic', 'epiano-pianet']],
      pad: [['strings-ensemble', 'french-horn', 'cello']],
      strings: [['violin', 'viola', 'strings-ensemble']],
    },
  };
  const esDeEpoca = (receta) => Boolean(receta && receta.timbresDeEpoca === true);
  function grupoDeEpoca(genero, pista, banco) {
    const grupos = ((ORQUESTA_DE_EPOCA[String(genero || '').toLowerCase()] || {})[pista]) || [];
    return grupos.find((grupo) => grupo.includes(banco)) || null;
  }
  function bancosDeEpoca(genero) {
    const porPista = ORQUESTA_DE_EPOCA[String(genero || '').toLowerCase()] || {};
    return [...new Set(Object.values(porPista).flat(2))];
  }

  function mitadDe(banco, pista) {
    // `pluck` está en dos mitades: en una pista de acordes es un stab suave; en arpegio, un pulsado.
    const candidatas = MITADES.filter((mitad) => mitad.bancos.includes(banco) && (!mitad.pistas || mitad.pistas.test(pista)));
    if (candidatas.length < 2) return candidatas[0] || null;
    return candidatas.find((mitad) => (/^(arp)$/.test(pista) ? mitad.familia === 'pulsada' : mitad.familia !== 'pulsada')) || candidatas[0];
  }

  // Los bancos que las OTRAS caras del género declaran para esta pista (la misma fuente que la precarga). TODOS, también
  // la «firma» de una sola cara: se probó prestar solo lo que usan dos o más caras (2026-10-29) y MIDIÓ PEOR en las dos
  // cosas —variedad de timbre trance 0,54→0,46, soul 0,42→0,24, salsa 0,35→0,07, y distancia a la cara vecina soul
  // 0,155→0,142, salsa 0,195→0,173—: con solo el vocabulario común todas las caras convergen en los mismos bancos. Lo que
  // esta vara no mide es la IDENTIDAD (que una cara se lleve la guitarra de balearic): eso lo dirán las cartas de idioma.
  function bancosDeLasHermanas(genero, pista, nombreDeLaCara, tradicion) {
    const recetas = window.RecetasYPaletas;
    const familia = recetas && recetas.RECIPE_FAMILIES && recetas.RECIPE_FAMILIES[recetas.GENRE_RECIPE_FAMILY?.[String(genero || '').toLowerCase()]];
    const bancos = new Set();
    for (const cara of (Array.isArray(familia) ? familia : [])) {
      // …NI LOS PRESTA (2026-10-29, vara de cartas): la trompa de philadelphia acababa en el pad de la disco cósmica, el
      // Rhodes de funk-chic en eurodisco y el piano de happy-hardcore en los stabs de makina. Un timbre de época es de su cara.
      if (cara && (cara.timbresFijos === true || esDeEpoca(cara))) continue;
      if (tradicion !== undefined && (cara && cara.subgenre) !== tradicion) continue;
      const banco = cara && cara.name !== nombreDeLaCara && cara.bancos && cara.bancos[pista];
      // …Y LA FIRMA DE UNA CARA TAMPOCO (2026-10-30, bossa medida: el órgano de tropicália salía en el comping de la
      // clásica, de samba-jazz, de la moderna y del choro —6 de 12 canciones con piano o nylon declarado—). `timbresPropios`
      // es la lista de bancos que SON esa cara: no se prestan, pero ella sigue variando. `timbresFijos` congela la cara entera.
      if (Array.isArray(cara && cara.timbresPropios) && cara.timbresPropios.includes(banco)) continue;
      if (typeof banco === 'string' && banco) bancos.add(banco);
    }
    return [...bancos];
  }

  // UNA CUERDA TENDIDA NO HEREDA UN GOLPE (2026-12-26, sorteo de 40 canciones por cara). El colchón de `strings-ensemble` de
  // la salsa romántica salía con la trompeta picada de una hermana en 13 de 40 —acordes escritos a 15 pasos con una muestra
  // que se apaga en dos: el colchón no sonaba—, y el adagio orquestal, cuya carta pide `violin-sord`, con pizzicato en 26.
  // El arco que sostiene varía a otro que sostenga. El medieval queda fuera: allí el pizzicato hace de cuerda pulsada de
  // época. Quien quiera el picado lo declara en `bancos` o en `hermanos`.
  const esDeArcoTendido = (banco, genero) => /^(strings-ensemble|violin|violin-sord|viola|cello)$/.test(String(banco)) && String(genero || '').toLowerCase() !== 'medieval';
  const esPicado = (banco) => /-(stac|pizz|spic)$/.test(String(banco || ''));

  // EL UNÍSONO ES DE INSTRUMENTO, NO DE NOMBRE (2026-10-30, celtic medido: el lead `accordion` de fandango y gavotte
  // recibía `accordion-real` de hermano en el pad = dos acordeones). Contra el lead y los bancos de la cara se compara la
  // RAÍZ del banco (accordion-real → accordion, violin-sord → violin, si la raíz es un banco); contra el mapa, el nombre:
  // celtic declara `chords: accordion` sin tener esa pista. No por familia de FichasDeInstrumento: allí piano y Rhodes
  // son el mismo «teclado», y un piano solista con un Rhodes comping es legítimo.
  // La versión de tabla de ondas de un sinte es el mismo instrumento (2026-12-18, barrido: el arpegio de campana de trance
  // vocal heredaba `wt-pluck` con la cara y el mapa en `pluck`, y sonaba 131 compases al unísono con `instrument`).
  function instrumentoDe(banco) {
    const bancosReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const sinTabla = String(banco).replace(/^wt-/, '');
    const raiz = sinTabla.split('-')[0];
    return Object.prototype.hasOwnProperty.call(bancosReales, raiz) ? raiz : sinTabla;
  }

  // El banco de esta canción cuando la cara cierra la lista de esa pista (`hermanos`).
  function bancoDeSuLista(genero, pistaNormal, bancoDeclarado, receta, listaDeLaCara) {
    const propios = listaDeLaCara.filter((banco) => banco !== bancoDeclarado);
    // Para MEDIR un hermano contra el declarado en la misma canción (vara de balance, --knobs): 'declarado' o el nombre
    // de un hermano de la lista. No es una palanca de escucha.
    const hermanoForzado = window.TIMBRE_HERMANO_FORZAR;
    if (hermanoForzado === 'declarado') return bancoDeclarado;
    if (typeof hermanoForzado === 'string' && propios.includes(hermanoForzado)) return hermanoForzado;
    const cancionPropia = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    // EN ROTACIÓN, NO A SORTEO (2026-12-26, jungle: con el dado de abajo raggajungle sacó el órgano en tres canciones
    // seguidas). La cara que declara `hermanosEnRotacion` pasa por su lista entera antes de repetir; cada pista empieza en
    // un sitio propio, para que no cambien todas a la vez en el mismo orden.
    if (receta.hermanosEnRotacion === true && propios.length) {
      const enRueda = [bancoDeclarado, ...propios];
      const salida = window.Semillas ? window.Semillas.indiceEstable(`${genero}|${receta.name}|${pistaNormal}|salida`, enRueda.length) : 0;
      return enRueda[(salida + cancionPropia) % enRueda.length];
    }
    const indicePropio = window.Semillas ? window.Semillas.indiceEstable(`${genero}|${receta.name}|${pistaNormal}|${cancionPropia}`, 1000) : 0;
    return (!propios.length || indicePropio < PARTE_DECLARADA * 1000) ? bancoDeclarado : propios[indicePropio % propios.length];
  }

  function variar(genero, pista, bancoDeclarado, receta) {
    const pistaNormal = String(pista || '').toLowerCase();
    const deTradicion = (PISTAS_DE_TRADICION[String(genero || '').toLowerCase()] || /(?!)/).test(pistaNormal);
    // LA LISTA QUE DECLARA LA CARA VALE EN CUALQUIER PISTA (2026-11-17): las cinco caras de hard techno declaran desde el
    // 11-12 `hermanos: { instrument: [...] }` y eran letra muerta —`instrument` no está entre las pistas que varían—, así
    // que cada cara sonaba siempre con el mismo golpe. Sin lista propia, la pista sigue sin variar.
    const declaraSuLista = Boolean(receta && receta.hermanos && Array.isArray(receta.hermanos[pistaNormal]));
    if ((!PISTAS_QUE_VARIAN.test(pistaNormal) && !deTradicion && !declaraSuLista) || typeof bancoDeclarado !== 'string') return bancoDeclarado;
    // LA CARA DE ÉPOCA NO PRESTA SUS TIMBRES (2026-10-29, disco medido): philadelphia sacaba el stab de Juno y el pad vocal
    // de la cara cósmica —sintes de los 80 sobre una orquesta de 1976—. La cara cuyo sonido ES su plantilla lo declara con
    // `timbresFijos` y suena con lo suyo; sus hermanas pueden seguir variando.
    if (receta && receta.timbresFijos === true) return bancoDeclarado;
    // …O SOLO EN UNA PISTA (10-30, carta de techno deep-dub: «chords ∈ {wt-stab-digital, dark-chord}», medido acid-stab
    // en las tres canciones). `hermanos: { pista: [...] }` cierra la lista de esa pista; vacía, el banco no se mueve. El
    // resto de pistas de la cara sigue variando, que es lo que `timbresFijos` no deja.
    const listaDeLaCara = receta && receta.hermanos && receta.hermanos[pistaNormal];
    if (Array.isArray(listaDeLaCara)) return bancoDeSuLista(genero, pistaNormal, bancoDeclarado, receta, listaDeLaCara);
    const epoca = esDeEpoca(receta);
    const grupo = epoca ? grupoDeEpoca(genero, pistaNormal, bancoDeclarado) : null;
    if (epoca && !grupo) return bancoDeclarado;
    const mitad = epoca ? null : mitadDe(bancoDeclarado, pistaNormal);
    if (deTradicion && !mitad) return bancoDeclarado;
    const deSinte = (mitad && !mitad.soloDeHermanas) ? mitad.bancos.filter((banco) => !SOLO_DECLARADO.has(banco)) : [];
    // De las hermanas: si el banco declarado tiene mitad, solo de ESA mitad (una cara blanda no hereda un stab duro, un
    // Rhodes no hereda un supersaw: cartas de idioma 10-30). Si no la tiene, cualquiera que no sea de otra mitad conocida.
    // La cara de época no hereda de sus hermanas: su vocabulario es su grupo de la orquesta.
    // UNA SIERRA NO HEREDA UN PIANO (2026-11-03, trance medido en directo): el stab `supersaw` de anthem no tiene mitad y
    // tomaba el `rhodes` de balearic; la muestra no estaba precargada y el stab sonaba a dos senos (`mic-sample` en la ruta
    // de sinte) canciones enteras. Un banco de SINTE sin mitad solo hereda sintes de sus hermanas.
    const bancosDeMuestras = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const sinteSinMitad = !mitad && !Object.prototype.hasOwnProperty.call(bancosDeMuestras, bancoDeclarado);
    const deHermanas = epoca ? grupo : bancosDeLasHermanas(genero, pistaNormal, receta && receta.name, deTradicion ? (receta && receta.subgenre) : undefined).filter((banco) => {
      const suMitad = mitadDe(banco, pistaNormal);
      if (!mitad && sinteSinMitad && Object.prototype.hasOwnProperty.call(bancosDeMuestras, banco)) return false;
      return mitad ? suMitad === mitad && !(receta && receta.calma === true && (mitad.noEnCalma || []).includes(banco)) : true;
    });
    // Usados por OTRA pista de la canción: los bancos de la cara, su lead y el mapa del género (medido en salsa: keys tomó
    // piano-acoustic de una hermana y sonó 53 compases al unísono con guitar_lead, que ya era piano-acoustic).
    const usadosPorLaCara = new Set([
      ...Object.entries((receta && receta.bancos) || {}).filter(([otraPista]) => otraPista !== pistaNormal).map(([, banco]) => banco),
      ...(deTradicion ? [] : Object.entries(((window.GENRE_TRACK_INSTRUMENTS || {})[String(genero || '').toLowerCase()]) || {}).filter(([otraPista]) => otraPista !== pistaNormal).map(([, banco]) => banco)),
      receta && receta.lead,
    ].filter((banco) => typeof banco === 'string' && banco));
    // El unísono es de instrumento, no de nombre: ver instrumentoDe.
    const instrumentosDeLaCara = new Set([
      ...Object.entries((receta && receta.bancos) || {}).filter(([otraPista]) => otraPista !== pistaNormal).map(([, banco]) => banco),
      receta && receta.lead,
    ].filter((banco) => typeof banco === 'string' && banco).map(instrumentoDe));
    // UN CONTRABAJO NO ES HERMANO DE UNA VIOLA (2026-11-10, celta banjo-jig medido: la cara declara `strings: 'viola'`
    // y heredaba el `double-bass` de pipe-march y gavotte; la pista pasaba a tocar una línea de bajo —dos bajos a la
    // vez— y medía −19,5 LUFS con el banjo solista en −24,0). El timbre varía dentro del papel: un banco de bajo solo se
    // presta a otro banco de bajo.
    const esBancoDeBajo = (banco) => /(^|-)bass(-|$)|contrabass/.test(String(banco || '').toLowerCase());
    // UNA CAMPANA SOLO SUSTITUYE A OTRA CAMPANA (2026-11-17, sorteo cruzado con las cartas): un sinte sin mitad heredaba
    // cualquier sinte de sus hermanas, y los acordes `distorted` de hard-acid salían con la `bell` de braindance en 24 de
    // 40 canciones; también los arpegios de hard-trance, tech-trance y la rave de edm. La campana brillante es la feria que
    // se echó del baile el 08-01: suena donde la cara la declara, no se presta a un timbre que no lo es.
    const esDeCampana = (banco) => /^(bell|fm-bell|fm-marimba|glass|kalimba|music-box)$/.test(String(banco || '').toLowerCase());
    // …Y AL REVÉS (2026-12-16, auditoría de synthwave y sonda de las 33 campanas declaradas × 40 canciones): la campana
    // no tiene mitad, así que heredaba CUALQUIER sinte de sus hermanas: el arpegio de campana de trance vocal y dream
    // sonaba con la 303 (acid) o el hoover; el de vhs-ballad y el de las caras de edm, con un stab duro; la kalimba de
    // afro-dancehall, con supersaw, armonio o clavinet. Una campana varía a otra campana o a un pulsado de su mismo papel.
    const sustitutoDeCampana = (banco) => esDeCampana(banco) || /^(pluck|wt-pluck|electro-arp|harp|orbita-glass|fm-metal)$/.test(String(banco || '').toLowerCase());
    const hermanos = [...new Set([...deSinte, ...deHermanas])].filter((banco) => banco.replace(/^wt-/, '') !== String(bancoDeclarado).replace(/^wt-/, '') && !usadosPorLaCara.has(banco) && !usadosPorLaCara.has(banco.replace(/^wt-/, ''))
      && !(esDeArcoTendido(bancoDeclarado, genero) && esPicado(banco))
      && !instrumentosDeLaCara.has(instrumentoDe(banco)) && esBancoDeBajo(banco) === esBancoDeBajo(bancoDeclarado)
      && (!esDeCampana(banco) || esDeCampana(bancoDeclarado)) && (!esDeCampana(bancoDeclarado) || sustitutoDeCampana(banco)));
    if (!hermanos.length) return bancoDeclarado;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    // La orquesta de época, en BOLSA: el declarado y sus hermanos salen todos antes de repetir (medido: con el dado de abajo
    // funk-chic sacaba el mismo trío en sus tres canciones). Barajada por (cara, pista, vuelta), como la batería de la cara.
    if (epoca && window.Semillas) {
      const bolsa = [bancoDeclarado, ...hermanos];
      const azar = window.Semillas.azar(genero, receta && receta.name, pistaNormal, Math.floor(cancion / bolsa.length));
      for (let i = bolsa.length - 1; i > 0; i -= 1) {
        const j = Math.floor(azar() * (i + 1));
        const enMano = bolsa[i]; bolsa[i] = bolsa[j]; bolsa[j] = enMano;
      }
      return bolsa[cancion % bolsa.length];
    }
    const clave = `${genero}|${receta && receta.name}|${pistaNormal}|${cancion}`;
    const indice = window.Semillas ? window.Semillas.indiceEstable(clave, 1000) : 0;
    if (indice < PARTE_DECLARADA * 1000) return bancoDeclarado;
    return hermanos[indice % hermanos.length];
  }

  window.TimbresHermanos = { variar, bancosDeEpoca };
})();
