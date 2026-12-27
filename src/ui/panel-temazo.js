/**
 * PanelTemazo — la nota 0-100 de la canción que está sonando.
 *
 * Vive fuera de `panel-diagnostico.js` porque aquel ya rozaba el tope de tamaño, y el
 * patrón monolito se reproduce en cuanto nadie lo frena (AUDITORIA-MONOLITO-app-js.md).
 *
 * Casi no mide nada por su cuenta: el panel le PASA sus medidores ya probados (`ayudas`),
 * que son los mismos que alimentan la pestaña DEFECTOS y que la pestaña PRUEBAS
 * autocomprueba. Duplicar aquí el detector de racimos habría creado dos verdades que se
 * separan con el tiempo — el vicio que este repo ya conoce ([[cuerpos-gemelos]]).
 * La única excepción es pistasDePatron(), que nació aquí porque no existía en ninguna
 * parte y porque panel-diagnostico.js está en su tope de tamaño; si alguna vez hace falta
 * en otro sitio, el destino es aquel fichero, no una copia.
 *
 * Un solo global, como pide el plan antifrágil: window.PanelTemazo.
 */
(function () {
  'use strict';

// ── TEMAZO: puntuación de lo que está sonando ─────────────────────────────
/**
 * Una nota 0-100 de la canción VIVA. No confundir con `npm run report:excelencia`:
 * aquel puntúa COBERTURA DECLARADA (cuántas tablas por género tiene el motor) y su
 * media es casi suma-cero por construcción. Esto mide lo que suena AHORA.
 *
 * Qué mide de verdad: OFICIO —afinación, voicings limpios, cuerpo, movimiento, gancho,
 * contraste entre fases—. No mide belleza, y no puede: una canción correcta en los siete
 * ejes puede seguir sin emocionar. Por eso nunca se enseña el número solo, sino el
 * desglose y el eje que más resta: el número sirve para VER SI ALGO EMPEORA, y el
 * desglose para saber dónde mirar.
 */
const historialDeFases = new Map();

/**
 * Cuánto de llena está cada fase. Se guarda la MEDIA, no el máximo.
 *
 * Con el máximo, el eje de dramaturgia salía siempre entre 0 y 25 —"1 capa de diferencia
 * entre la fase más llena y la más vacía"— aunque la canción SÍ respirara: toda fase
 * alcanza su pico en algún momento, así que comparar picos aplana el contraste. En los
 * informes se veía la contradicción: los faders bajaban a 0,00 en el break (la mezcla sí
 * se abre y se cierra) y el eje seguía diciendo que todas las fases pesaban igual.
 * La media dice cuánto pesa la fase EN CONJUNTO, que es lo que el oído llama contraste.
 */
function anotarFase(fase, pistasVivas, notasPorCompas, pesosPorPista) {
  if (!fase || fase === '—') return;
  const previo = historialDeFases.get(fase) || { sumaPistas: 0, sumaDensidad: 0, muestras: 0, porPista: new Map() };
  // QUIÉN suena en cada fase (2026-09-06): el eje decía "0,1 capas de diferencia" y no había
  // forma de saber si el plan de capas por sección se aplicaba; con la media de peso por pista
  // y fase, el informe enseña si el lead calla en la intro o si el pad sigue en el pico.
  // CADA PISTA SE PROMEDIA CON SUS PROPIAS MUESTRAS (2026-09-09). Antes se acumulaba el peso
  // solo cuando la pista aparecía, pero la media dividía por TODAS las muestras de la fase: una
  // pista a tope que solo se ve en la mitad de las tomas salía como "0,5", y el informe lo leía
  // como "suena a media capa". Medido en el fusion del usuario: `peak [... bass 0.5 · perc 0.5]`
  // con el fader del bajo a 0,60 en todas las muestras —peso 1,0, porque pesoDeCapa satura en
  // 0,40—. No sonaba a la mitad: se le veía la mitad de las veces, porque el panel mira clips
  // que se están reescribiendo (el mismo parpadeo por el que una flauta que sonaba desaparecía
  // de la lista). Ahora cada pista guarda su suma Y sus muestras, y se promedia con las suyas:
  // el peso dice cuánto pesa CUANDO SUENA, y la presencia ya la cuenta el número de capas.
  const porPista = new Map();
  for (const [pista, dato] of (previo.porPista || [])) porPista.set(pista, { suma: dato.suma, muestras: dato.muestras });
  if (pesosPorPista) {
    for (const [pista, peso] of pesosPorPista) {
      const dato = porPista.get(pista) || { suma: 0, muestras: 0 };
      porPista.set(pista, { suma: dato.suma + peso, muestras: dato.muestras + 1 });
    }
  }
  const acumulado = {
    sumaPistas: previo.sumaPistas + pistasVivas,
    sumaDensidad: previo.sumaDensidad + (Number.isFinite(notasPorCompas) ? notasPorCompas : 0),
    muestras: previo.muestras + 1,
    porPista,
  };
  acumulado.pistas = acumulado.sumaPistas / acumulado.muestras;
  acumulado.densidad = acumulado.sumaDensidad / acumulado.muestras;
  historialDeFases.set(fase, acumulado);
}

/**
 * Las pistas de PATRÓN que están sonando. Batería y percusión no viven en midiClips sino
 * en `state.patterns` como pasos encendidos, así que clipsPorPista() no las ve: por eso el
 * eje "cuerpo" contaba 3 pistas en un flamenco que además tenía cajón y palmas, y salía
 * como "lo que más resta" en un arreglo que no estaba vacío (2026-09-05).
 *
 * Vive aquí y no con los demás medidores del panel por una razón mecánica: panel-diagnostico.js
 * está en su tope de tamaño (800 líneas) y el guardián lo bloquea. Es la misma razón por la
 * que este fichero existe. No duplica nada — no había medidor de percusión en ninguna parte.
 *
 * Mínimo dos pasos encendidos: una pista con un golpe suelto no es una capa del arreglo.
 */
function pistasDePatron(faderDe) {
  const patrones = ((typeof window !== 'undefined' && window.state) || {}).patterns || {};
  const vivas = [];
  for (const pista of Object.keys(patrones)) {
    const pasos = patrones[pista];
    if (!Array.isArray(pasos)) continue;
    if (pasos.filter(Boolean).length < 2) continue;
    const fader = faderDe(pista);
    if (fader !== null && fader <= 0.02) continue;
    vivas.push(pista);
  }
  return vivas;
}

/** Interpola a 0-100 entre un valor "malo" y uno "bueno" (funciona en ambos sentidos). */
function escalar(valor, malo, bueno) {
  if (!Number.isFinite(valor)) return null;
  const t = (valor - malo) / (bueno - malo);
  return Math.max(0, Math.min(100, Math.round(t * 100)));
}

// 9. NOVEDAD — la otra mitad de la memorabilidad (2026-09-07 noche, el usuario: "con tanta
// repetición ¿no perdemos frescura?"). Memorabilidad premia que vuelva lo que importa; esto
// premia que PASE ALGO NUEVO. Por pista y compás se toma una célula: el perfil de intervalos
// (altura relativa a la primera nota) más el ritmo (pasos). Novedad = fracción de las células
// de la ventana que no habían sonado antes en la canción. Bucle puro → 0; material sin
// relación → 100 (y entonces castiga memorabilidad y gancho: los tres se equilibran). Un
// gesto de sorpresa registrado en la ventana (bombo fuera, redoble, tartamudeo) suma. Las
// células vistas se olvidan al cambiar de canción (reiniciarFases).
const celulasVistas = new Map();   // firma → primer compás en que sonó
function ejeNovedad(vivas, barActual, ventana) {
  const desde = barActual > ventana ? barActual - ventana : 0;
  const porCompas = new Map();
  for (const f of vivas) {
    if (!/^(lead|instrument|guitar_lead|melody|arp|synth_stab|chords|keys|pad|bass|flute|violin|sax|brass|strings)$/.test(String(f.pista))) continue;
    for (const n of f.notasCrudas || []) {
      const c = Number(n.compas); if (!Number.isFinite(c) || c < desde) continue;
      const k = f.pista + '@' + c;
      if (!porCompas.has(k)) porCompas.set(k, []);
      porCompas.get(k).push(n);
    }
  }
  if (!porCompas.size) return { nombre: 'novedad', peso: 10, nota: null, porque: 'sin material en la ventana' };
  let nuevas = 0; let total = 0;
  for (const [k, notas] of porCompas) {
    const pista = k.split('@')[0]; const compas = Number(k.split('@')[1]);
    const orden = notas.slice().sort((a, b) => (a.paso - b.paso) || (a.pitch - b.pitch));
    const base = Number(orden[0].pitch) || 0;
    const firma = pista + ':' + orden.map((n) => (Number(n.paso) || 0) + '/' + ((Number(n.pitch) || 0) - base)).join(',');
    total += 1;
    const primera = celulasVistas.get(firma);
    if (primera === undefined) { celulasVistas.set(firma, compas); nuevas += 1; }
    else if (primera >= desde) nuevas += 0;   // nació en esta misma ventana: ya contada
  }
  let nota = escalar(nuevas / Math.max(1, total), 0, 0.5);   // la mitad de células nuevas ya es frescura plena
  let porque = nuevas + ' de ' + total + ' células (pista×compás) no habían sonado antes en la canción';
  const gesto = (window.state || {}).__gestoHipnotico;
  if (gesto && Number.isFinite(Number(gesto.bar)) && Number(gesto.bar) >= desde) { nota = Math.min(100, nota + 20); porque += ' · gesto de sorpresa: ' + gesto.tipo; }
  return { nombre: 'novedad', peso: 10, nota, porque };
}

function ejeMemorabilidad(barActual) {
  // 7. MEMORABILIDAD: el motor de tema publica sus apariciones (captura sombra, reexposición,
  // retorno literal, recuerdo). Cuenta las AUDIBLES y en cuántas fases distintas. Antes de la
  // captura (primeros compases) no se mide; con tema y cero retornos audibles es lo peor.
  let notaMemoria = null; let porqueMemoria = 'aún sin tema capturado';
  try {
    const info = (typeof window.songThemeInfo === 'function') ? window.songThemeInfo() : null;
    if (info && info.tema) {
      const audibles = (info.apariciones || []).filter((a) => a && a.modo === 'audible');
      const fasesConTema = new Set(audibles.map((a) => String(a.fase || '')));
      const enClimax = audibles.some((a) => /^(peak|drop|final|chorus)$/.test(String(a.fase || '')));
      if (barActual - Number(info.tema.capturadoEnBar || info.tema.bar || 0) < 8 && !audibles.length) {
        porqueMemoria = 'tema capturado, aún sin tiempo de volver';
      } else {
        notaMemoria = audibles.length === 0 ? 10
          : audibles.length === 1 ? 50
          : fasesConTema.size >= 2 ? 85 : 70;
        if (enClimax && notaMemoria >= 50) notaMemoria = Math.min(100, notaMemoria + 15);
        porqueMemoria = audibles.length + ' retornos audibles del tema en ' + fasesConTema.size + ' fase(s)' + (enClimax ? ', uno en el clímax' : ', ninguno en el clímax');
      }
    }
  } catch (e) { notaMemoria = null; porqueMemoria = 'motor de tema no disponible'; }
  return { nombre: 'memorabilidad', peso: 12, nota: notaMemoria, porque: porqueMemoria };
}

function ejeFluidez(vivas, enVentana, ayudas) {
  // 8. FLUIDEZ de las frases: en las voces que cantan (lead, instrumento, solista, vientos),
  // dentro de la ventana, el % de saltos ≥7 st entre notas seguidas y el % de huecos de más de
  // medio compás. Una frase fluida anda por grados con algún salto expresivo y respira sin
  // pararse. Umbrales: saltos 40 % es a trompicones, 8 % es cantable; huecos 60 % es picoteo,
  // 15 % es fraseo. Se promedia por pista para que una voz no tape a otra.
  let notaFluidez = null; let porqueFluidez = 'pocas notas melódicas para medirla';
  if (typeof ayudas.medirFluidez === 'function') {
    const cantantes = vivas.filter((f) => /^(lead|instrument|guitar_lead|melody|flute|violin|sax|brass|winds|strings)$/.test(String(f.pista)));
    const medidas = cantantes.map((f) => ayudas.medirFluidez(enVentana(f))).filter((m) => m && Number.isFinite(m.saltos) && Number.isFinite(m.huecos));
    if (medidas.length) {
      const notas = medidas.map((m) => Math.round((escalar(m.saltos, 40, 8) + escalar(m.huecos, 60, 15)) / 2));
      notaFluidez = Math.round(notas.reduce((a, b) => a + b, 0) / notas.length);
      const saltosMed = Math.round(medidas.reduce((a, m) => a + m.saltos, 0) / medidas.length);
      const huecosMed = Math.round(medidas.reduce((a, m) => a + m.huecos, 0) / medidas.length);
      porqueFluidez = medidas.length + ' voz(ces): saltos ≥7 st en el ' + saltosMed + '% de los pasos, huecos > medio compás en el ' + huecosMed + '%';
    }
  }
  return { nombre: 'fluidez', peso: 10, nota: notaFluidez, porque: porqueFluidez };
}

function puntuarTemazo(ayudas) {
  const { clipsPorPista, gradosVivos, tonicaViva, salud, faseYSeccion, faderDe,
    detectarRacimos, detectarFuraDeEscala, medirRepeticion, compasActual, num } = ayudas;
  const filas = clipsPorPista();
  const grados = gradosVivos();
  const tonica = tonicaViva();
  const s = salud();
  const { fase } = faseYSeccion();
  const ejes = [];

  // Sólo cuentan las pistas que SE OYEN. Puntuar notas de una pista con el fader a 0 fue
  // el error que hizo que el panel diera un 67 % falso: el papel lo aguanta todo.
  const vivas = filas.filter((f) => f.notas > 0 && faderDe(f.pista) > 0.02);
  const notasVivas = vivas.reduce((total, f) => total + f.notas, 0);

  // ── LA VENTANA (2026-09-05) ──────────────────────────────────────────────────
  // clipsPorPista() devuelve TODO el arreglo acumulado, no lo que suena ahora. Tres
  // ejes se medían sobre esa pila y por eso medían LONGITUD, no música: alturas
  // distintas / notas totales y el recuento de racimos sólo pueden empeorar según
  // crece la canción, y la repetición por compás sólo puede caer. Medida con la MISMA
  // falseta a distintos largos, sin cambiar una nota:
  //     4 compases → movimiento 80, gancho 0
  //    16 compases → movimiento  4, gancho 100
  //    46 compases → movimiento  0, gancho 50
  // Es el 30 % del peso del TEMAZO puntuando el reloj. Desde aquí los tres ejes se
  // miden sobre las últimas VENTANA_COMPASES barras: una ventana musical, del tamaño
  // de una frase larga, igual de grande al principio que al final de la canción.
  const VENTANA_COMPASES = 8;
  const barActual = Number(compasActual()) || 0;
  const desdeCompas = barActual > VENTANA_COMPASES ? barActual - VENTANA_COMPASES : -Infinity;
  const enVentana = (fila) => (desdeCompas === -Infinity
    ? fila.notasCrudas
    : fila.notasCrudas.filter((n) => Number(n.compas) >= desdeCompas));

  // 1. AFINACIÓN. Si no hay escala fiable no se inventa: el eje se declara sin medir.
  if (Array.isArray(grados) && notasVivas) {
    const fuera = vivas.reduce((total, f) => total + detectarFuraDeEscala(f.notasCrudas, grados, tonica).length, 0);
    const pct = (fuera / notasVivas) * 100;
    ejes.push({ nombre: 'afinación', peso: 13, nota: escalar(pct, 20, 0), porque: Math.round(pct) + '% de las notas que suenan cae fuera' });
  } else {
    ejes.push({ nombre: 'afinación', peso: 13, nota: null, porque: 'sin escala fiable: no se mide' });
  }

  // 2. LIMPIEZA: acordes que se muerden. Doce racimos ya son un timbre sucio constante.
  // Es un RECUENTO, así que va por ventana: doce racimos en ocho compases es un timbre
  // sucio constante; doce repartidos en toda la canción es un accidente cada tanto.
  const racimos = vivas.reduce((total, f) => total + detectarRacimos(enVentana(f)).length, 0);
  ejes.push({ nombre: 'limpieza', peso: 8, nota: escalar(racimos, 12, 0), porque: racimos + ' racimos en ' + VENTANA_COMPASES + ' compases (semitono dentro del mismo acorde)' });

  // 3. CUERPO. La queja literal del usuario fue "las canciones son vacías, con pocas
  // pistas; antes eran más completas". Dos pistas es un esqueleto; seis, un arreglo.
  // Cuenta las DOS familias: las melódicas (midiClips) y las de patrón (batería y
  // percusión, que viven en state.patterns). Contar solo las primeras hacía que un
  // flamenco con falseta, rasgueo, bajo, cajón y palmas se declarase "3 pistas" y que
  // cuerpo fuese el eje que más restaba en un arreglo que no estaba vacío (2026-09-05).
  const percusivas = pistasDePatron(faderDe);
  // LAS QUE EL PLAN CALLA NO SON CAPAS (2026-09-16, informe de techno: "dramaturgia 20 — break 8,2 capas
  // contra build 7,4", con chords 0,7 e instrument 0,3 en el break). `vivas` mira notas escritas y fader,
  // pero el plan de capas por sección CALLA esas notas en el gate (techno es `fiel`): medido con la sonda
  // en la misma canción, en el break solo disparaba el pad. El fader a 0,28 de unos acordes que no pueden
  // sonar no es una capa.
  const generoDelPanel = String((window.state || {}).autoComposerGenre || '').toLowerCase();
  const faseDelPlan = String((window.state || {}).autoComposerMacroPhase || fase || '').toLowerCase();
  const callaElPlan = (pista) => (typeof window.sectionLayerPlanSaysRest === 'function')
    && window.sectionLayerPlanSaysRest(generoDelPanel, faseDelPlan, String(pista || '').toLowerCase());
  const vivasQueSuenan = vivas.filter((f) => !callaElPlan(f.pista));
  const capasTotales = vivasQueSuenan.length + percusivas.length;
  ejes.push({ nombre: 'cuerpo', peso: 8, nota: escalar(capasTotales, 2, 6),
    porque: capasTotales + ' capas se oyen de verdad (' + vivasQueSuenan.length + ' melódicas + ' + percusivas.length + ' de percusión)' });

  // 4. MOVIMIENTO: lo contrario de "plano". Se cuentan ALTURAS DISTINTAS en la ventana,
  // no alturas por nota: la proporción castigaba a quien toca muchas notas (una falseta
  // de semicorcheas sobre siete grados salía "más plana" que un pad de dos notas, que es
  // justo al revés). Dos alturas en ocho compases es un pedal; ocho es una melodía que
  // recorre su escala. Promediado entre pistas para que una rica no tape a cinco clavadas.
  const movimientos = vivas.map((f) => enVentana(f)).filter((notas) => notas.length >= 8)
    .map((notas) => new Set(notas.map((n) => n.pitch)).size);
  const movimiento = movimientos.length ? movimientos.reduce((a, b) => a + b, 0) / movimientos.length : null;
  ejes.push({ nombre: 'movimiento', peso: 8, nota: movimiento === null ? null : escalar(movimiento, 2, 8),
    porque: movimiento === null ? 'pocas notas para medirlo' : movimiento.toFixed(1) + ' alturas distintas por pista en ' + VENTANA_COMPASES + ' compases' });

  // 5. GANCHO: la repetición tiene una ventana buena. 0,95 es un bucle que aburre; 0,05 es
  // material que no vuelve nunca y "no se te queda" — las dos quejas del usuario, opuestas.
  const repeticiones = vivas.map((f) => enVentana(f)).filter((notas) => notas.length >= 8).map(medirRepeticion);
  const rep = repeticiones.length ? repeticiones.reduce((a, b) => a + b, 0) / repeticiones.length : null;
  let notaGancho = null;
  if (rep !== null) {
    // Meseta entre 0,30 y 0,70; fuera de ahí cae hacia los extremos.
    // Más duro por arriba (2026-09-07 noche, synthwave con cinco pistas a 0,83-1,0 y nota 76):
    // desde 0,65 empieza a caer y a 0,90 ya es cero. Un bucle bien afinado no es un tema.
    notaGancho = rep < 0.30 ? escalar(rep, 0.02, 0.30) : rep > 0.65 ? escalar(rep, 0.90, 0.65) : 100;
  }
  ejes.push({ nombre: 'gancho', peso: 10, nota: notaGancho,
    porque: rep === null ? 'pocas notas para medirlo' : 'repetición media ' + rep.toFixed(2) + ' (ventana buena: 0,30–0,70)' });

  // 6. DRAMATURGIA: que la canción CAMBIE de una fase a otra. Necesita haber visto al
  // menos dos fases, así que al principio se declara "aún sin datos" en vez de puntuar.
  // Con las capas de percusión incluidas: el contraste entre fases de este motor se hace
  // en buena parte con la batería (el tacet, el break, el plan de capas por sección), y
  // contando solo las melódicas ese contraste era invisible.
  // CAPAS PONDERADAS POR FADER (2026-09-06, informe de synthwave: dramaturgia 4/100 con
  // "0,1 capas de diferencia" mientras el lead iba de 0,03 a 0,89 y el stab de 0,14 a 0,59).
  // Contar capa entera desde fader 0,02 hace invisible la mezcla que se abre y se cierra,
  // que es justo lo que el oído llama contraste. Una pista pesa 0 hasta 0,02, sube lineal
  // hasta 0,4 y desde ahí cuenta como capa entera.
  const pesoDeCapa = (fader) => {
    if (!Number.isFinite(fader) || fader <= 0.02) return 0;
    return Math.min(1, (fader - 0.02) / 0.38);
  };
  // LA PERCUSIÓN ES UN BLOQUE, NO 16 CAPAS (2026-09-06, informe de acid: "intro 19,0 · groove
  // 19,1 · build 19,1 → dramaturgia 3"). Se contaban 16 pistas de patrón con el mismo peso que
  // cada melódica; la intro de acid (303 + bombo, pad fuera) era correcta y el eje no la veía
  // porque quitar el pad son 1/19. La percusión cuenta como bloque: media capa por pista, tope
  // de 4. Así las entradas y salidas melódicas —lo que el oído llama contraste— pesan.
  const bloquePercusivo = Math.min(4, percusivas.length * 0.5);
  const capasPonderadas = vivasQueSuenan.reduce((total, f) => total + pesoDeCapa(faderDe(f.pista)), 0) + bloquePercusivo;
  const pesosPorPista = new Map(vivasQueSuenan.map((f) => [f.pista, pesoDeCapa(faderDe(f.pista))]));
  anotarFase(fase, capasPonderadas, notasVivas / Math.max(1, compasActual() || 1), pesosPorPista);
  let notaDrama = null; let porqueDrama = 'aún no se han visto dos fases';
  if (historialDeFases.size >= 2) {
    const pistasPorFase = [...historialDeFases.values()].map((v) => v.pistas);
    const rango = Math.max(...pistasPorFase) - Math.min(...pistasPorFase);
    notaDrama = escalar(rango, 0, 4);
    porqueDrama = historialDeFases.size + ' fases vistas, ' + rango.toFixed(1) + ' capas de diferencia DE MEDIA entre la fase más llena y la más vacía';
  }
  ejes.push({ nombre: 'dramaturgia', peso: 20, nota: notaDrama, porque: porqueDrama });

  // ── REPONDERACIÓN (2026-09-07 noche, el usuario: house TEMAZO 92 "plano, se repite, no dice
  // nada"). La vara premiaba lo que no duele (movimiento y gancho al 100) y perdonaba lo que
  // duele (dramaturgia 54 con peso 15). Ahora: dramaturgia 20, y dos ejes nuevos que miden
  // lo que el oído llama "decir algo": MEMORABILIDAD (el tema vuelve, y vuelve en más de una
  // fase) y FLUIDEZ (las frases andan, no saltan ni se paran). Afinación/limpieza/cuerpo/
  // movimiento/gancho bajan de peso: son higiene, no excelencia. Suma: 13+8+8+8+10+20+12+10+10+4 = 103 ≈ (se normaliza por peso medido).

  ejes.push(ejeMemorabilidad(barActual));
  ejes.push(ejeFluidez(vivas, enVentana, ayudas));
  ejes.push(ejeNovedad(vivas, barActual, VENTANA_COMPASES));

  // El sonido roto se lleva la canción por delante, por buena que sea la escritura.
  ejes.push({ nombre: 'salud', peso: 4, nota: escalar(num(s.cortes, 0), 6, 0), porque: num(s.cortes, 0) + ' cortes de audio' });

  // Los ejes que no se han podido medir NO puntúan y NO restan: se reparte su peso.
  const medidos = ejes.filter((e) => e.nota !== null);
  const pesoTotal = medidos.reduce((total, e) => total + e.peso, 0);
  const nota = pesoTotal ? Math.round(medidos.reduce((total, e) => total + e.nota * e.peso, 0) / pesoTotal) : null;

  const veredicto = nota === null ? '—'
    : nota >= 85 ? 'TEMAZO' : nota >= 70 ? 'BUENA' : nota >= 55 ? 'CORRECTA' : nota >= 40 ? 'FLOJA' : 'ROTA';
  // Lo que más resta = peso × lo que le falta. Es la única parte accionable del invento.
  const loQueMasResta = medidos.slice().sort((a, b) => (b.peso * (100 - b.nota)) - (a.peso * (100 - a.nota)))[0] || null;
  return { nota, veredicto, ejes, loQueMasResta, sinMedir: ejes.length - medidos.length };
}

function pintarTemazo(ayudas) {
  const { esc, fila } = ayudas;
  const t = puntuarTemazo(ayudas);
  const color = t.nota === null ? 'gris' : t.nota >= 70 ? 'bien' : t.nota >= 55 ? '' : t.nota >= 40 ? 'aviso' : 'mal';
  let html = `<p class="temazo"><span class="${color}">${t.nota === null ? '—' : t.nota}</span>`
    + `<span class="temazoVer">/100 · ${esc(t.veredicto)}</span></p>`;
  html += '<table>' + fila(['eje', 'nota', 'peso', 'por qué'], true);
  for (const e of t.ejes) {
    const c = e.nota === null ? 'gris' : e.nota >= 70 ? 'bien' : e.nota >= 45 ? 'aviso' : 'mal';
    html += fila([esc(e.nombre), `<span class="${c}">${e.nota === null ? '—' : e.nota}</span>`, e.peso + '%', `<span class="gris">${esc(e.porque)}</span>`]);
  }
  html += '</table>';
  if (t.loQueMasResta) html += `<p class="ctx">Lo que más resta ahora: <b>${esc(t.loQueMasResta.nombre)}</b> — ${esc(t.loQueMasResta.porque)}.</p>`;
  html += '<p class="nota">Mide OFICIO, no belleza: una canción correcta en los siete ejes puede seguir sin '
    + 'emocionar, y ninguna nota sustituye al oído. Sirve para ver si algo EMPEORA y para saber dónde mirar. '
    + 'Los ejes que no se pueden medir salen con guion y reparten su peso, en vez de inventar un número.</p>';
  return html;
}

  /**
   * Las pruebas viven junto a lo que prueban. Se comprueban las DOS direcciones y los topes:
   * un eje que puntuara al revés —más racimos, mejor nota— pasaría desapercibido para siempre.
   */
  function pruebas() {
    return [
      { nombre: 'temazo: mejor es más nota', ok: escalar(0, 12, 0) === 100 && escalar(12, 12, 0) === 0,
        detalle: '0 racimos → 100; 12 → 0' },
      // 50 racimos es PEOR que los 12 del extremo malo: la nota se topa en 0, no en 100.
      // Esta aserción nació escrita al revés y la autocomprobación la cazó en el navegador.
      { nombre: 'temazo: no se sale de 0-100', ok: escalar(50, 12, 0) === 0 && escalar(-5, 20, 0) === 100 && escalar(99, 20, 0) === 0,
        detalle: 'peor que el extremo malo → 0; mejor que el bueno → 100' },
      { nombre: 'temazo: el eje sin datos no puntúa', ok: escalar(NaN, 0, 4) === null,
        detalle: 'NaN → guion, no 0' },
      // La prueba que faltaba el 2026-09-05: los ejes medían LONGITUD. La misma música,
      // más rato sonando, daba otra nota. Aquí se comprueba lo contrario sobre la propia
      // ventana: dos tramos idénticos de ocho compases deben puntuar igual, vengan del
      // compás 8 o del 46. Y un pedal de dos alturas debe seguir siendo 0 de movimiento.
      ...(function () {
        const tramo = (desde) => {
          const notas = [];
          for (let compas = desde; compas < desde + 8; compas++) {
            for (let i = 0; i < 6; i++) notas.push({ pitch: 52 + ((compas * 3 + i * 2) % 7), paso: i * 2, compas });
          }
          return notas;
        };
        const alturasDe = (notas) => new Set(notas.map((n) => n.pitch)).size;
        return [
          { nombre: 'temazo: la ventana no depende de cuánto lleve sonando',
            ok: escalar(alturasDe(tramo(0)), 2, 8) === escalar(alturasDe(tramo(38)), 2, 8),
            detalle: 'el mismo tramo de 8 compases puntúa igual en el compás 8 y en el 46' },
          { nombre: 'temazo: un pedal no tiene movimiento',
            ok: escalar(alturasDe([{ pitch: 52 }, { pitch: 59 }, { pitch: 52 }]), 2, 8) === 0,
            detalle: 'dos alturas distintas → 0 (control negativo)' },
        ];
      }()),
    ];
  }

  /** Media de peso por pista y fase: 'intro 2,1 [pad 1,0 · bass 1,0 · lead 0,1]'. */
  function capasPorFase() {
    const orden = ['intro', 'groove', 'build', 'peak', 'break', 'final', 'outro'];
    return [...historialDeFases.entries()]
      .sort((a, b) => orden.indexOf(a[0]) - orden.indexOf(b[0]))
      .map(([fase, v]) => {
        const pistas = [...(v.porPista || new Map()).entries()]
          .map(([pista, dato]) => [pista, dato.suma / Math.max(1, dato.muestras)])
          .filter(([, media]) => media >= 0.05)
          .sort((a, b) => b[1] - a[1])
          .map(([pista, media]) => pista + ' ' + media.toFixed(1));
        return fase + ' ' + (v.pistas || 0).toFixed(1) + ' [' + pistas.join(' · ') + ']';
      });
  }
  function reiniciarFases() {
    celulasVistas.clear();
    historialDeFases.clear();
  }
  window.PanelTemazo = { puntuar: puntuarTemazo, pintar: pintarTemazo, escalar, pruebas, capasPorFase, reiniciarFases };
}());
