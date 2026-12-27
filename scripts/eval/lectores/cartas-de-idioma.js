#!/usr/bin/env node
/**
 * LECTOR "cartas-de-idioma" — ¿cada cara cumple lo que su carta de idioma dice que se puede medir? (2026-10-29)
 * ================================================================================================
 * docs/caras/cartas/<familia>.json describe 511 caras de 72 géneros con `rasgos medibles` (tempo, rejilla del bombo,
 * timbre por pista, escala, ataques del bajo, registro…), pero eran solo texto: nada comprobaba que el motor los
 * cumpla. scripts/lib/rasgos-de-las-cartas.js traduce cada rasgo a comprobaciones de tipo conocido (o lo deja NO
 * MEDIBLE con su razón) y este lector las mide sobre la grabación del arnés, en los compases de groove/peak:
 *   CARTA-NO-CUMPLE   la cifra del motor cae fuera de lo que pide la carta (la cuenta: cifra medida → pedida)
 *   CARTA-CUMPLE      informativo, con la cifra
 *   CARTA-NO-MEDIBLE  informativo: el rasgo no se traduce, o la pista que nombra no suena en la canción
 * El swing es APROXIMADO: % MPC ≈ 50 + 15·state.swing, sin la plantilla de groove (la misma fórmula que la carta).
 *
 * Uso:
 *   node scripts/eval/lectores/cartas-de-idioma.js --clasificar                     # sin navegador: qué es comprobable, por familia
 *   node scripts/eval/lectores/cartas-de-idioma.js --control                        # sin navegador: siembra un defecto por comprobación; falla si no lo caza
 *   node scripts/eval/lectores/cartas-de-idioma.js --genres=house,techno --canciones=3   # TODAS las caras del género, fijadas, con el arnés
 *   node scripts/eval/lectores/cartas-de-idioma.js --control --genres=house          # además siembra defectos en grabaciones REALES
 *   node scripts/eval/lectores/cartas-de-idioma.js --caras=metal:power,grunge:sludge --canciones=1   # solo esas caras (lo que señala audit:bateria)
 *   npm run censo -- --lectores=cartas-de-idioma --genres=reggae --canciones=4      # las caras que salgan en el censo
 * Salida (con arnés): reportes/eval/cartas-de-idioma.json.
 * Síntomas: «la cara no suena a su género», «la carta dice X y suena Y», «¿cumple el motor las cartas?», tempo de la cara
 * fuera del idioma, bombo que no va a negras, timbre que no es el de la carta, escala equivocada.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const rasgosDeLasCartas = require('../../lib/rasgos-de-las-cartas');

const PIEZAS = new Set(['kick', 'snare', 'hihat', 'clap', 'ride', 'crash', 'tom']);
// 'hihat|ride' (rasgos-de-las-cartas.js, CHARLES_O_RIDE): una pieza compuesta también es percusión.
const PERCUSION = { has: (sujeto) => String(sujeto || '').split('|').every((pieza) => PIEZAS.has(pieza)) };
const PISTAS_DE_ACORDES = ['chords', 'keys', 'synth_stab', 'pad', 'guitar_rhythm'];

// ---------- lectura de la grabación ----------
// Los compases donde el idioma está entero: groove y peak (sin intro, outro, break ni build). Sin ellos, todo menos intro/outro.
function compasesDelIdioma(grabacion) {
  const todas = grabacion.porCompas || [];
  // LA CANCIÓN QUE SE PARTE EN DOS (2026-12-22, cancion-partida.js): tras el corte cambia de tempo y de batería a propósito.
  // El idioma de la cara está en la primera parte, y solo esa se juzga con su carta.
  const primeraParte = todas.filter((fila) => !fila.trasElCorte);
  const filas = primeraParte.length ? primeraParte : todas;
  const plenos = filas.filter((fila) => /groove|peak|drop/i.test(String(fila.fase || '')));
  return plenos.length ? plenos : filas.filter((fila) => !/intro|outro/i.test(String(fila.fase || '')));
}
const suena = (datos) => Boolean(datos && datos.notas > 0 && datos.volumen > 0.01 && !datos.muted);
const notasDe = (fila, pista) => ((fila.notas || {})[pista] || []);
// `pistas: ['*']` (2026-12-18, armonía de las cartas: «menor natural ≥85 % de notas», «b2 presente»): todas las melódicas.
const pistasDeLaComprobacion = (comprobacion, fila) => (comprobacion.pistas.includes('*')
  ? Object.keys(fila.notas || {}).filter((pista) => !PERCUSION.has(pista) && (comprobacion.conBajo || !/^(bass|sub|bass_synth|bassline|sub_bass)$/.test(pista)))
  : comprobacion.pistas);
// LA VOZ DE LA CARTA ES LA QUE CANTA (2026-11-07, chachachá: «lead=flute» daba «lead no suena» con la flauta sonando).
// Las cartas llaman `lead` a la voz principal; varios géneros la llevan en `guitar_lead` (salsa, banda) o `melody`
// (urbano). En el compás en que `lead` calla, cuenta la pista que lleva la voz.
const VOCES_DE_LEAD = ['guitar_lead', 'melody'];
const pistasDeLaCarta = (fila, pistas) => (pistas.includes('lead') && !suena((fila.pistas || {}).lead)
  ? pistas.concat(VOCES_DE_LEAD.filter((voz) => !pistas.includes(voz))) : pistas);
// La línea melódica de un compás: la primera pista de la carta que suena, una altura por ataque (la de arriba).
const lineaDelCompas = (fila, pistas) => {
  const pista = pistasDeLaCarta(fila, pistas).find((candidata) => notasDe(fila, candidata).length);
  if (!pista) return [];
  const arribaPorPaso = new Map();
  for (const [paso, altura] of notasDe(fila, pista)) {
    if (Number.isFinite(altura) && (!arribaPorPaso.has(paso) || arribaPorPaso.get(paso) < altura)) arribaPorPaso.set(paso, Math.round(altura));
  }
  return [...arribaPorPaso.entries()].sort((uno, otro) => uno[0] - otro[0]).map(([, altura]) => altura);
};
const ataquesDe = (fila, pista) => new Set(notasDe(fila, pista).map(([paso]) => ((Math.round(paso) % 16) + 16) % 16));
const golpesDe = (fila, pieza) => {
  // Charles o ride: el que más suena en el compás (el batería lleva el tiempo en uno de los dos, no en la suma).
  if (String(pieza).includes('|')) return String(pieza).split('|').map((una) => golpesDe(fila, una)).sort((uno, otro) => otro.size - uno.size)[0];
  const rejilla = (fila.rejillaBateria || {})[pieza];
  return rejilla ? new Set([...rejilla].map((marca, paso) => (marca === 'X' ? paso : -1)).filter((paso) => paso >= 0)) : new Set();
};
const pasosQueSuenan = (fila, sujeto) => (PERCUSION.has(sujeto) ? golpesDe(fila, sujeto) : ataquesDe(fila, sujeto));
const dibujoDe = (pasos) => Array.from({ length: 16 }, (unused, paso) => (pasos.has(paso) ? 'X' : '.')).join('');
const mediana = (lista) => {
  if (!lista.length) return null;
  const ordenada = [...lista].sort((a, b) => a - b);
  return ordenada[Math.floor(ordenada.length / 2)];
};
const media = (lista) => (lista.length ? lista.reduce((suma, valor) => suma + valor, 0) / lista.length : null);
const dentro = (valor, min, max) => valor !== null && valor >= (min ?? -Infinity) - 1e-9 && valor <= (max ?? Infinity) + 1e-9;
const porcentaje = (fraccion) => `${Math.round(fraccion * 100)} %`;
// EL BORDE NO SE REDONDEA (2026-12-19, bossanova:classic-bossa: «✗ 70 % de compases (pide ≥70 %)»). La comparación siempre fue
// sin redondear (un 69,6 % no llega al 70 %), pero el texto lo redondeaba y el ✗ parecía un error de la vara. Junto al umbral
// —cuando la cifra redondeada coincide con la pedida— se enseña un decimal; lejos de él, como siempre.
const porcentajeFrenteA = (fraccion, umbral) => (Number.isFinite(umbral) && Math.round(fraccion * 100) === Math.round(umbral * 100) && Math.abs(fraccion - umbral) > 1e-9
  ? `${(Math.floor(fraccion * 1000) / 10).toFixed(1).replace('.', ',')} %` : porcentaje(fraccion));
const cota = (min, max) => {
  const minimo = min === null || min === undefined || min === -Infinity ? null : min;
  const maximo = max === null || max === undefined || max === Infinity ? null : max;
  if (minimo !== null && maximo !== null) return minimo === maximo ? `${minimo}` : `${minimo}-${maximo}`;
  return minimo !== null ? `≥${minimo}` : `≤${maximo}`;
};
const normalizarId = (texto) => String(texto || '').toLowerCase().replace(/[\s_-]/g, '');
// LOS ALIAS DE BANCO (2026-11-14, juez de caras: cumbia «suena accordion, pide accordion-real», y `accordion` ES
// accordion-real: REAL_INSTRUMENT_PRESET_ALIASES, src/config/instruments-real.js). Sin resolverlos, un nombre de la
// receta y el de la carta para el mismo banco no casaban. Si la tabla cambia de forma, sin alias (como antes).
const ALIAS_DE_BANCO = (() => {
  try {
    const fuente = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'src', 'config', 'instruments-real.js'), 'utf8');
    const inicio = fuente.indexOf('const REAL_INSTRUMENT_PRESET_ALIASES = {');
    const fin = fuente.indexOf('\n  };', inicio);
    if (inicio < 0 || fin < 0) return {};
    return require('vm').runInNewContext(`(${fuente.slice(fuente.indexOf('{', inicio), fin + 4)})`) || {};
  } catch (error) { return {}; }
})();
const sinAlias = (nombre) => (nombre && ALIAS_DE_BANCO[nombre]) || nombre;
// El mismo instrumento con otro nombre de banco (12-07): la carta de ambient orquestal pide «flauta» y suena la travesera
// (`transverse-flute`), que no empieza por «flute» y salía como timbre ajeno.
const MISMO_INSTRUMENTO = { flute: ['transverseflute'] };   // ya normalizado (sin guiones)
const timbreCoincide = (datos, permitido) => {
  const buscado = normalizarId(sinAlias(permitido));
  return [datos.resuelto && datos.resuelto.destino, datos.instrumento].some((nombre) => {
    const propio = normalizarId(sinAlias(nombre));
    return propio && (propio === buscado || propio.startsWith(buscado) || (MISMO_INSTRUMENTO[buscado] || []).includes(propio));
  });
};

// Veredicto: { estado: 'cumple'|'no-cumple'|'no-medible', cifra, pedido }
const veredicto = (cumple, cifra, pedido) => ({ estado: cumple ? 'cumple' : 'no-cumple', cifra, pedido });
const noMedible = (razon) => ({ estado: 'no-medible', cifra: razon, pedido: '' });
// Fracción de compases que cumplen una condición, sobre los compases donde el sujeto aplica.
function fraccionDeCompases(filas, aplica, cumple) {
  const candidatos = filas.filter(aplica);
  if (!candidatos.length) return null;
  return candidatos.filter(cumple).length / candidatos.length;
}

const MEDIDORES = {
  tempo(comprobacion, filas) {
    const bpm = mediana(filas.map((fila) => Number(fila.bpm)).filter((valor) => valor > 0));
    if (bpm === null) return noMedible('la grabación no trae bpm por compás');
    const rangos = comprobacion.alternativas || [{ min: comprobacion.min, max: comprobacion.max }];
    return veredicto(rangos.some((rango) => dentro(bpm, rango.min - 0.5, rango.max + 0.5)), `${bpm} BPM`, rangos.map((rango) => cota(rango.min, rango.max)).join(' o ') + ' BPM');
  },
  swing(comprobacion, filas) {
    // LA CARA CON TRESILLO PROPIO (2026-11-16): retrasa la 2.ª corchea ×0,66 de semicorchea → corcheas (2 + 0,66·t)/4,
    // es decir 50 + 16,5·t % exactos (1 = 66,5 %, el shuffle). Manda sobre el swing de la mezcla, como en el motor.
    const tresillo = mediana(filas.map((fila) => fila.tresillo).filter((valor) => typeof valor === 'number' && Number.isFinite(valor)));
    if (tresillo !== null) {
      const mpcTresillo = 50 + 16.5 * tresillo;
      return veredicto(dentro(mpcTresillo, comprobacion.min - 0.5, comprobacion.max + 0.5), `${mpcTresillo.toFixed(1)} % (tresillo de la cara ${tresillo.toFixed(2)})`, `${cota(comprobacion.min, comprobacion.max)} %`);
    }
    const swing = mediana(filas.map((fila) => fila.swing).filter((valor) => Number.isFinite(valor)));
    if (swing === null) return noMedible('la grabación no trae swing (arnés anterior a la versión 27)');
    const mpc = 50 + 15 * swing;
    return { ...veredicto(dentro(mpc, comprobacion.min - 0.5, comprobacion.max + 0.5), `≈${mpc.toFixed(1)} % (swing ${swing.toFixed(2)})`, `${cota(comprobacion.min, comprobacion.max)} %`), aproximado: true };
  },
  rejilla(comprobacion, filas) {
    const melodica = !PERCUSION.has(comprobacion.pieza);
    const fraccion = fraccionDeCompases(filas, (fila) => !melodica || notasDe(fila, comprobacion.pieza).length > 0,
      (fila) => comprobacion.patrones.includes(dibujoDe(pasosQueSuenan(fila, comprobacion.pieza))));
    if (fraccion === null) return noMedible(`${comprobacion.pieza} no suena en groove/peak`);
    const dibujos = {};
    for (const fila of filas) { const dibujo = dibujoDe(pasosQueSuenan(fila, comprobacion.pieza)); dibujos[dibujo] = (dibujos[dibujo] || 0) + 1; }
    const habitual = Object.entries(dibujos).sort((a, b) => b[1] - a[1])[0][0];
    return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de compases (habitual ${comprobacion.pieza} ${habitual})`, `${comprobacion.patrones.join(' o ')} en ≥${porcentaje(comprobacion.fraccion)}`);
  },
  pasos(comprobacion, filas) {
    const melodica = !PERCUSION.has(comprobacion.pieza);
    if (comprobacion.nunca) {
      const prohibidos = comprobacion.alternativas.flat();
      const limpia = fraccionDeCompases(filas, () => true, (fila) => !prohibidos.some((paso) => pasosQueSuenan(fila, comprobacion.pieza).has(paso)));
      if (limpia === null) return noMedible('sin compases de groove/peak');
      return veredicto(limpia >= comprobacion.fraccion, `${porcentaje(limpia)} de compases sin ${comprobacion.pieza} en ${prohibidos.join(',')}`, `${comprobacion.pieza} nunca en ${prohibidos.join(',')} en ≥${porcentaje(comprobacion.fraccion)}`);
    }
    // TECHO (rasgos-de-las-cartas, «≤60 % de compases o snare en 8»): cumple si el patrón sale como mucho esa fracción,
    // o si cumple la otra salida que da la carta.
    if (comprobacion.fraccionMax !== undefined) {
      const conPatron = fraccionDeCompases(filas, () => true, (fila) => comprobacion.alternativas.some((alternativa) => alternativa.every((paso) => pasosQueSuenan(fila, comprobacion.pieza).has(paso))));
      if (conPatron === null) return noMedible('sin compases de groove/peak');
      const otra = comprobacion.oTambien ? MEDIDORES.pasos(comprobacion.oTambien, filas) : null;
      const cifra = `${porcentaje(conPatron)} de compases con ${comprobacion.pieza} en ${comprobacion.alternativas[0].join(',')}${otra ? ` · otra salida: ${otra.cifra}` : ''}`;
      return veredicto(conPatron <= comprobacion.fraccionMax + 1e-9 || (otra && otra.estado === 'cumple'), cifra, `≤${porcentaje(comprobacion.fraccionMax)}${otra ? ` o ${otra.pedido}` : ''}`);
    }
    const necesarios = (alternativa) => comprobacion.minPasos || alternativa.length;
    const fraccion = fraccionDeCompases(filas, (fila) => !melodica || notasDe(fila, comprobacion.pieza).length > 0, (fila) => {
      const pasos = pasosQueSuenan(fila, comprobacion.pieza);
      return comprobacion.alternativas.some((alternativa) => alternativa.filter((paso) => pasos.has(paso)).length >= necesarios(alternativa));
    });
    if (fraccion === null) return noMedible(`${comprobacion.pieza} no suena en groove/peak`);
    return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de compases`, `${comprobacion.pieza} en ${comprobacion.alternativas.map((alternativa) => alternativa.join(',')).join(' o ')} en ≥${porcentaje(comprobacion.fraccion)}`);
  },
  golpes(comprobacion, filas) {
    if (!filas.length) return noMedible('sin compases de groove/peak');
    const porCompas = filas.map((fila) => comprobacion.piezas.reduce((suma, pieza) => suma + golpesDe(fila, pieza).size, 0));
    const pedido = `${comprobacion.piezas.length > 3 ? 'batería' : comprobacion.piezas.join('+')} ${cota(comprobacion.min, comprobacion.max)} golpes/compás`;
    if (comprobacion.fraccion) {
      const fraccion = porCompas.filter((golpes) => dentro(golpes, comprobacion.min, comprobacion.max)).length / porCompas.length;
      return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de compases (mediana ${mediana(porCompas)})`, `${pedido} en ≥${porcentaje(comprobacion.fraccion)}`);
    }
    const valor = mediana(porCompas);
    return veredicto(dentro(valor, comprobacion.min, comprobacion.max), `mediana ${valor}`, pedido);
  },
  ataques(comprobacion, filas) {
    const porCompas = filas.map((fila) => {
      const deCadaPista = comprobacion.pistas.map((pista) => ataquesDe(fila, pista).size);
      return comprobacion.media ? deCadaPista.reduce((suma, valor) => suma + valor, 0) : Math.max(0, ...deCadaPista);
    });
    const tocados = comprobacion.media ? porCompas : porCompas.filter((valor) => valor > 0);
    if (!tocados.length) return noMedible(`${comprobacion.pistas.join('/')} no suena en groove/peak`);
    // «≥1 sección con…» (rasgos-de-las-cartas.js): basta con que UNA sección lo cumpla; se enseña la mejor.
    if (comprobacion.algunaSeccion && filas.some((fila) => fila.seccion)) {
      const porSeccion = new Map();
      filas.forEach((fila, posicion) => {
        if (porCompas[posicion] <= 0) return;
        const seccion = String(fila.seccion || '?').toLowerCase();
        if (!porSeccion.has(seccion)) porSeccion.set(seccion, []);
        porSeccion.get(seccion).push(porCompas[posicion]);
      });
      const medianas = [...porSeccion].map(([seccion, valores]) => ({ seccion, valor: mediana(valores) }));
      const mejor = medianas.find(({ valor }) => dentro(valor, comprobacion.min, comprobacion.max))
        || medianas.sort((una, otra) => otra.valor - una.valor)[0];
      return veredicto(dentro(mejor.valor, comprobacion.min, comprobacion.max), `mediana ${mejor.valor} ataques/compás en ${mejor.seccion}`,
        `${comprobacion.pistas.join('/')} ${cota(comprobacion.min, comprobacion.max)} en una sección`);
    }
    const valor = comprobacion.media ? media(tocados) : mediana(tocados);
    return veredicto(dentro(valor, comprobacion.min, comprobacion.max), `${comprobacion.media ? 'media' : 'mediana'} ${Number(valor.toFixed(2))} ataques/compás`, `${comprobacion.pistas.join('/')} ${cota(comprobacion.min, comprobacion.max)}`);
  },
  timbre(comprobacion, filas, grabacion) {
    // EL SOLISTA DE LA VUELTA (2026-12-18, Aportaciones: retro-anthem, pursuit-theme y carpenter parcheadas carta a carta).
    // En electrónica el solista ROTA por canción a propósito (reroll-song-variation.js, aplicarSolistaDeLaVuelta: las voces
    // afines que declara la receta). La carta dice la voz de la CARA; la de la vuelta no es un incumplimiento. En las
    // comprobaciones que son solo del solista, si la canción rotó, su voz de la vuelta también vale (y se cuenta aparte).
    const solistaDeLaVuelta = grabacion && grabacion.solistaDeLaVuelta;
    const soloDelSolista = Boolean(solistaDeLaVuelta) && comprobacion.pistas.includes('lead')
      && comprobacion.pistas.every((pista) => pista === 'lead' || VOCES_DE_LEAD.includes(pista));
    let compasesDeLaVuelta = 0;
    const coincideEnLaPista = (fila, pista) => {
      const datos = (fila.pistas || {})[pista];
      if (!suena(datos)) return false;
      if (comprobacion.permitidos.some((permitido) => timbreCoincide(datos, permitido))) return true;
      return soloDelSolista && timbreCoincide(datos, solistaDeLaVuelta);
    };
    // «cello activo ≥80 % de compases» (deTodos): sobre todos los compases, suene o no la pista.
    const fraccion = fraccionDeCompases(filas,
      (fila) => comprobacion.deTodos || pistasDeLaCarta(fila, comprobacion.pistas).some((pista) => suena((fila.pistas || {})[pista])),
      (fila) => {
        const pistas = pistasDeLaCarta(fila, comprobacion.pistas);
        if (!pistas.some((pista) => coincideEnLaPista(fila, pista))) return false;
        if (soloDelSolista && !pistas.some((pista) => suena((fila.pistas || {})[pista]) && comprobacion.permitidos.some((permitido) => timbreCoincide(fila.pistas[pista], permitido)))) compasesDeLaVuelta += 1;
        return true;
      });
    if (fraccion === null) return noMedible(`${comprobacion.pistas.join('/')} no suena en groove/peak`);
    const usados = {};
    for (const fila of filas) {
      for (const pista of pistasDeLaCarta(fila, comprobacion.pistas)) {
        const datos = (fila.pistas || {})[pista];
        if (suena(datos)) { const nombre = (datos.resuelto && datos.resuelto.destino) || datos.instrumento || '?'; usados[nombre] = (usados[nombre] || 0) + 1; }
      }
    }
    const habitual = (Object.entries(usados).sort((a, b) => b[1] - a[1])[0] || ['nada'])[0];
    const deLaVuelta = compasesDeLaVuelta ? `; ${compasesDeLaVuelta} con el solista de la vuelta ${solistaDeLaVuelta}` : '';
    return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de ${comprobacion.deTodos ? 'todos los ' : ''}compases (suena ${habitual}${deLaVuelta})`, `${comprobacion.pistas.join('/')} ∈ {${comprobacion.permitidos.join(', ')}} en ≥${porcentaje(comprobacion.fraccion)}`);
  },
  // «strings activos ≥70 %», «bass silencioso» (max), «solo el lead en ≥80 %» (soloElla): fracción de TODOS los compases en
  // que suena alguna de las pistas (rasgos-de-las-cartas.js, extraerPresencia). Una pista que no existe en la canción no
  // suena: es un 0 %, no un «no medible».
  presencia(comprobacion, filasDelIdioma, grabacion) {
    // EL ÁMBITO DE LA CARTA (12-18): «≥70 % de compases» es de la canción ENTERA, no solo de groove/peak; «≥50 % de
    // secciones», de sus secciones. Un compás en que la pista calla A PROPÓSITO (silencioBuscado: el colchón por
    // excepción, el sello 'descansa') no cuenta en contra de que esté presente: se aparta del recuento.
    const todas = (grabacion && grabacion.porCompas && grabacion.porCompas.length) ? grabacion.porCompas : filasDelIdioma;
    const callaAPosta = (fila) => comprobacion.max >= 1 && comprobacion.pistas.some((pista) => ((fila.pistas || {})[pista] || {}).silencioBuscado === true)
      && !pistasDeLaCarta(fila, comprobacion.pistas).some((pista) => suena((fila.pistas || {})[pista]));
    const filas = (comprobacion.ambito ? todas : filasDelIdioma).filter((fila) => !callaAPosta(fila));
    if (!filas.length) return noMedible('sin compases que juzgar');
    // EL ACORDE LIGADO TAMBIÉN SUENA (2026-12-26, acid deep-acid: «pad ≥60 % de compases» daba 50 % con el pad sonando sin
    // hueco). Su acorde se ataca un compás y se sostiene dos: `notas` cuenta ataques y el segundo salía mudo. Vale lo que
    // viene del compás anterior si llega a este y el fader está abierto, como en `ausencias` y `cuerpo`. Solo cuando la
    // carta pide presencia: las que piden que una pista CALLE siguen midiendo ataques, como se calibraron.
    const pasosPorCompas = Number(grabacion && grabacion.pasosPorCompas) || 16;
    const anteriores = new Map(todas.map((fila, indice) => [fila, todas.slice(Math.max(0, indice - 3), indice).reverse()]));
    const vieneLigada = (fila, pista) => {
      const datos = (fila.pistas || {})[pista];
      if (!(comprobacion.max >= 1) || comprobacion.soloElla || !datos || datos.muted || !(datos.volumen > 0.01)) return false;
      const compasQueAtaca = (anteriores.get(fila) || []).findIndex((anterior) => notasDe(anterior, pista).length > 0);
      return compasQueAtaca >= 0 && notasDe(anteriores.get(fila)[compasQueAtaca], pista)
        .some(([paso, , duracion]) => Number(paso) + Number(duracion) > pasosPorCompas * (compasQueAtaca + 1));
    };
    const suenaAlguna = (fila) => pistasDeLaCarta(fila, comprobacion.pistas).some((pista) => suena((fila.pistas || {})[pista]) || vieneLigada(fila, pista));
    const otraSuena = (fila) => {
      const suyas = pistasDeLaCarta(fila, comprobacion.pistas);
      return Object.entries(fila.pistas || {}).some(([pista, datos]) => !suyas.includes(pista) && suena(datos));
    };
    const cumpleElCompas = comprobacion.soloElla ? (fila) => suenaAlguna(fila) && !otraSuena(fila) : suenaAlguna;
    if (comprobacion.ambito === 'secciones' && filas.some((fila) => fila.seccion)) {
      // Una sección = una racha seguida de compases con la misma sección; está presente si suena en la mitad de ellos.
      const rachas = [];
      for (const fila of filas) {
        const ultima = rachas[rachas.length - 1];
        if (ultima && ultima.seccion === fila.seccion) ultima.filas.push(fila); else rachas.push({ seccion: fila.seccion, filas: [fila] });
      }
      const conElla = rachas.filter((racha) => racha.filas.filter(cumpleElCompas).length >= racha.filas.length / 2).length;
      const fraccionDeSecciones = conElla / rachas.length;
      return veredicto(dentro(fraccionDeSecciones, comprobacion.min, comprobacion.max), `${conElla} de ${rachas.length} secciones con ${comprobacion.pistas.join('/')} sonando`, `${comprobacion.pistas.join('/')} en ≥${porcentaje(comprobacion.min)} de las secciones`);
    }
    const fraccion = filas.filter(cumpleElCompas).length / filas.length;
    const pedido = comprobacion.max < 1 ? `≤${porcentaje(comprobacion.max)}` : `≥${porcentaje(comprobacion.min)}`;
    return veredicto(dentro(fraccion, comprobacion.min, comprobacion.max), `${porcentaje(fraccion)} de compases${comprobacion.ambito === 'cancion' ? ' de la canción' : ''} con ${comprobacion.pistas.join('/')}${comprobacion.soloElla ? ' sola' : ' sonando'}`, `${comprobacion.pistas.join('/')}${comprobacion.soloElla ? ' sola' : ''} ${pedido} de compases`);
  },
  timbreProhibido(comprobacion, filas) {
    let compases = 0;
    for (const fila of filas) {
      if (Object.entries(fila.pistas || {}).some(([pista, datos]) => (!comprobacion.pistas || comprobacion.pistas.includes(pista)) && suena(datos)
        && comprobacion.prohibidos.some((prohibido) => timbreCoincide(datos, prohibido)))) compases += 1;
    }
    return veredicto(compases === 0, `${compases} compases`, `${comprobacion.prohibidos.join('/')} en 0 compases`);
  },
  escala(comprobacion, filas) {
    const cuenta = {};
    for (const fila of filas) { const escala = fila.armonia && fila.armonia.escala; if (escala) cuenta[escala] = (cuenta[escala] || 0) + 1; }
    const habitual = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0];
    if (!habitual) return noMedible('la grabación no trae escala');
    return veredicto(comprobacion.escalas.some((escala) => escala.toLowerCase() === habitual[0].toLowerCase()), habitual[0], comprobacion.escalas.join('/'));
  },
  registro(comprobacion, filas) {
    const alturas = filas.flatMap((fila) => pistasDeLaComprobacion(comprobacion, fila).flatMap((pista) => notasDe(fila, pista).map(([, altura]) => altura))).filter(Number.isFinite);
    if (!alturas.length) return noMedible(`${comprobacion.pistas.join('/')} no suena en groove/peak`);
    if (comprobacion.media) {
      const valor = media(alturas);
      return veredicto(dentro(valor, comprobacion.min, comprobacion.max), `altura media MIDI ${valor.toFixed(1)}`, `MIDI ${cota(comprobacion.min, comprobacion.max)}`);
    }
    const fraccion = alturas.filter((altura) => dentro(altura, comprobacion.min, comprobacion.max)).length / alturas.length;
    return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de notas dentro (MIDI ${Math.min(...alturas)}-${Math.max(...alturas)})`, `MIDI ${cota(comprobacion.min, comprobacion.max)} en ≥${porcentaje(comprobacion.fraccion)}`);
  },
  duracion(comprobacion, filas, grabacion) {
    const duraciones = filas.flatMap((fila) => comprobacion.pistas.flatMap((pista) => notasDe(fila, pista).map(([, , duracion]) => duracion))).filter(Number.isFinite);
    if (!duraciones.length) return noMedible(`${comprobacion.pistas.join('/')} no suena en groove/peak`);
    const cumpleUna = (duracion) => (comprobacion.sentido === '≥' ? duracion >= comprobacion.umbral : duracion <= comprobacion.umbral);
    if (comprobacion.porCompases) {
      // «notas ≥8 pasos en ≥30 % de compases» (2026-12-26): en cuántos compases suena de verdad (fader abierto) una nota así,
      // entre en él o venga tendida de antes. El ámbito es el de la presencia (12-18): la canción entera, y el compás en que
      // la pista calla a propósito (el colchón que se guarda para el coro) se aparta del recuento.
      const todas = (grabacion && Array.isArray(grabacion.porCompas) && grabacion.porCompas.length) ? grabacion.porCompas : filas;
      const cubiertos = new Set();
      todas.forEach((fila, indice) => comprobacion.pistas.forEach((pista) => {
        if (!suena((fila.pistas || {})[pista])) return;
        for (const [paso, , duracion] of notasDe(fila, pista)) {
          if (!cumpleUna(duracion)) continue;
          const ultimo = indice + Math.floor((Number(paso) + Math.max(1, Number(duracion)) - 1) / 16);
          for (let compas = indice; compas <= Math.min(ultimo, todas.length - 1); compas += 1) cubiertos.add(todas[compas]);
        }
      }));
      const callaAPosta = (fila) => comprobacion.pistas.some((pista) => ((fila.pistas || {})[pista] || {}).silencioBuscado === true)
        && !comprobacion.pistas.some((pista) => suena((fila.pistas || {})[pista]));
      const juzgados = todas.filter((fila) => cubiertos.has(fila) || !callaAPosta(fila));
      const fraccionDeLosCompases = cubiertos.size / juzgados.length;
      return veredicto(fraccionDeLosCompases >= comprobacion.fraccion, `${porcentajeFrenteA(fraccionDeLosCompases, comprobacion.fraccion)} de compases con alguna`, `notas ${comprobacion.sentido}${comprobacion.umbral} pasos en ≥${porcentaje(comprobacion.fraccion)} de compases`);
    }
    if (comprobacion.media) {
      const valor = media(duraciones);
      return veredicto(cumpleUna(valor), `duración media ${valor.toFixed(1)} pasos`, `${comprobacion.sentido}${comprobacion.umbral} pasos de media`);
    }
    const fraccion = duraciones.filter(cumpleUna).length / duraciones.length;
    return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de notas`, `notas ${comprobacion.sentido}${comprobacion.umbral} pasos en ≥${porcentaje(comprobacion.fraccion)}`);
  },
  // MELODÍA (2026-12-18). La voz es la primera pista de la comprobación que suena en el compás (lead, o la que canta si
  // lead calla); en un acorde del solista cuenta la nota de arriba, que es la que se oye como melodía.
  intervalos(comprobacion, filas) {
    const linea = filas.flatMap((fila) => lineaDelCompas(fila, comprobacion.pistas));
    const intervalos = linea.slice(1).map((altura, indice) => altura - linea[indice]).filter((salto) => !comprobacion.sinRepetidas || salto !== 0);
    if (intervalos.length < 8) return noMedible(`${comprobacion.pistas.join('/')} con menos de 8 intervalos en groove/peak`);
    const cuenta = (salto) => (Array.isArray(comprobacion.semitonos) ? comprobacion.semitonos.includes(Math.abs(salto)) : Math.abs(salto) >= comprobacion.semitonos.desde)
      && (!comprobacion.ascendentes || salto > 0);
    const fraccion = intervalos.filter(cuenta).length / intervalos.length;
    const cuales = Array.isArray(comprobacion.semitonos) ? comprobacion.semitonos.join('/') : `≥${comprobacion.semitonos.desde}`;
    const cumple = comprobacion.sentido === '≤' ? fraccion <= comprobacion.fraccion + 1e-9 : fraccion >= comprobacion.fraccion - 1e-9;
    return veredicto(cumple, `${porcentaje(fraccion)} de intervalos de ${cuales} st${comprobacion.ascendentes ? ' subiendo' : ''}`, `${comprobacion.sentido}${porcentaje(comprobacion.fraccion)}`);
  },
  alturasPorCompas(comprobacion, filas) {
    const porCompas = filas.map((fila) => new Set(lineaDelCompas(fila, comprobacion.pistas).map((altura) => ((altura % 12) + 12) % 12)).size).filter((cuantas) => cuantas > 0);
    if (!porCompas.length) return noMedible(`${comprobacion.pistas.join('/')} no suena en groove/peak`);
    const fraccion = porCompas.filter((cuantas) => dentro(cuantas, comprobacion.min, comprobacion.max)).length / porCompas.length;
    return veredicto(fraccion >= comprobacion.fraccion - 1e-9, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de compases (mediana ${mediana(porCompas)} alturas)`, `${cota(comprobacion.min, comprobacion.max)} alturas por compás en ≥${porcentaje(comprobacion.fraccion)}`);
  },
  ambito(comprobacion, filas) {
    const ambitos = [];
    for (let inicio = 0; inicio < filas.length; inicio += comprobacion.ventana) {
      const alturas = filas.slice(inicio, inicio + comprobacion.ventana).flatMap((fila) => lineaDelCompas(fila, comprobacion.pistas));
      if (alturas.length >= 2) ambitos.push(Math.max(...alturas) - Math.min(...alturas));
    }
    if (!ambitos.length) return noMedible(`${comprobacion.pistas.join('/')} no suena en groove/peak`);
    const valor = mediana(ambitos);
    return veredicto(dentro(valor, comprobacion.min, comprobacion.max), `ámbito mediano ${valor} st por ${comprobacion.ventana === 1 ? 'compás' : `${comprobacion.ventana} compases`}`, `${cota(comprobacion.min, comprobacion.max)} st`);
  },
  fueraDeTiempos(comprobacion, filas) {
    const ataques = filas.flatMap((fila) => comprobacion.pistas.flatMap((pista) => [...ataquesDe(fila, pista)]));
    if (!ataques.length) return noMedible(`${comprobacion.pistas.join('/')} no suena en groove/peak`);
    const fraccion = ataques.filter((paso) => !comprobacion.pasos.includes(paso)).length / ataques.length;
    return veredicto(dentro(fraccion, comprobacion.min, comprobacion.max), `${porcentaje(fraccion)} de ataques fuera de ${comprobacion.pasos.join(',')}`, `${porcentaje(comprobacion.min)}-${porcentaje(comprobacion.max)}`);
  },
  clasesPorAcorde(comprobacion, filas) {
    // EL ACORDE QUE SIGUE SONANDO CUENTA (2026-12-06, drumandbass:liquid: su colchón ataca cinco notas y sostiene tres de
    // ellas dos compases; en el segundo solo se contaban las dos que reatacan y salía «acorde pobre» el 53 % de las veces).
    // A las notas atacadas en el compás se suman las del compás anterior de la lista que duran más allá de su barra.
    const pasosPorCompas = 16;
    const anteriorDe = new Map(filas.map((fila, indice) => [fila, indice > 0 ? filas[indice - 1] : null]));
    const alturasQueSuenan = (fila, pista) => notasDe(fila, pista).map(([, altura]) => altura)
      .concat(anteriorDe.get(fila) ? notasDe(anteriorDe.get(fila), pista).filter(([paso, , duracion]) => Number(paso) + Number(duracion) > pasosPorCompas).map(([, altura]) => altura) : []);
    const clasesDelCompas = (fila) => Math.max(0, ...PISTAS_DE_ACORDES.filter((pista) => suena((fila.pistas || {})[pista]))
      .map((pista) => new Set(alturasQueSuenan(fila, pista).map((altura) => ((Math.round(altura) % 12) + 12) % 12)).size));
    const fraccion = fraccionDeCompases(filas, (fila) => clasesDelCompas(fila) > 0, (fila) => clasesDelCompas(fila) >= comprobacion.minClases);
    if (fraccion === null) return noMedible('ninguna pista de acordes suena en groove/peak');
    return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de compases`, `${comprobacion.minClases}+ clases en ≥${porcentaje(comprobacion.fraccion)}`);
  },
  raices(comprobacion, filas) {
    // RELATIVAS A LA TÓNICA DEL COMPÁS (2026-12-17, rock garage 7): I-IV-V con el último estribillo un tono arriba salía
    // como «6 raíces distintas». Subir de tono no añade acordes: son los mismos tres. Sin tónica grabada, la raíz tal cual.
    // LA RAÍZ QUE SONÓ, NO LA DE LA CANCIÓN (2026-12-18, house soulful: «1 raíz por 8 compases» con los acordes haciendo
    // Fa-Do-Sol-La). `armonia.raizAcorde` se quedaba fija toda la canción en varios géneros; la raíz sobre la que se escribió
    // cada clip, compás a compás, está en `fila.raices` (por pista). Primero la de las pistas de acordes; si no, la de
    // cualquier pista; si no hay, la de armonía, como antes.
    const raizDelCompas = (fila) => {
      if (Number.isFinite((fila.armonia || {}).raizQueSuena)) return fila.armonia.raizQueSuena;   // arnés v43
      const porPista = fila.raices || {};   // caché anterior a v43
      const deAcordes = PISTAS_DE_ACORDES.map((pista) => porPista[pista]).find(Number.isFinite);
      if (Number.isFinite(deAcordes)) return deAcordes;
      const cualquiera = Object.values(porPista).find(Number.isFinite);
      return Number.isFinite(cualquiera) ? cualquiera : (fila.armonia || {}).raizAcorde;
    };
    const raicesPorFila = filas.map((fila) => {
      const armonia = fila.armonia || {};
      const raiz = raizDelCompas(fila);
      if (!Number.isFinite(raiz)) return null;
      const tonica = Array.isArray(armonia.clases) && Number.isFinite(armonia.clases[0]) ? armonia.clases[0] : 0;
      return (((raiz - tonica) % 12) + 12) % 12;
    });
    // EL SOLISTA A SOLAS NO CAMBIA DE ACORDE (2026-12-26, ingravidez nocturno 3: «2 raíces por 8» con pad, acordes y cuerda en La
    // los ochenta compases). Sobre un vamp la voz se ancla en la quinta o la séptima del MISMO acorde (linea-sobre-el-vamp.js), y en
    // los compases donde solo ella ataca esa ancla se contaba como raíz. Si el último y el siguiente compás con base dicen el
    // mismo acorde, el del medio es ese; si dicen distinto, no se toca nada.
    const soloCantaElSolista = filas.map((fila) => { const pistas = Object.keys(fila.raices || {}); return pistas.length > 0 && pistas.every((pista) => /^(lead|instrument|melody)$/.test(pista)); });
    const raicesConBase = raicesPorFila.map((raiz, indice) => (soloCantaElSolista[indice] ? null : raiz));
    raicesPorFila.forEach((_raiz, indice) => {
      if (!soloCantaElSolista[indice]) return;
      const anterior = raicesConBase.slice(0, indice).reverse().find(Number.isFinite);
      const siguiente = raicesConBase.slice(indice + 1).find(Number.isFinite);
      if (Number.isFinite(anterior) && (anterior === siguiente || siguiente === undefined)) raicesPorFila[indice] = anterior;
    });
    const raices = raicesPorFila.filter(Number.isFinite);
    if (!raices.length) return noMedible('la grabación no trae raíz de acorde');
    const techo = Number.isFinite(comprobacion.max) ? comprobacion.max : Infinity;
    const suelo = Number.isFinite(comprobacion.min) ? comprobacion.min : 0;
    const cotaPedida = suelo && techo < Infinity ? (suelo === techo ? `${suelo}` : `${suelo}-${techo}`) : (suelo ? `≥${suelo}` : `≤${techo}`);
    // POR SECCIÓN (2026-12-18, «≤2 acordes por sección en ≥70 %»): rachas seguidas de la misma sección del arreglo.
    if (comprobacion.porSeccion) {
      const conRaiz = filas.map((fila, indice) => ({ seccion: fila.seccion || fila.fase, raiz: raicesPorFila[indice] }));
      const porSeccion = [];
      for (const { seccion, raiz } of conRaiz) {
        if (!porSeccion.length || porSeccion[porSeccion.length - 1].seccion !== seccion) porSeccion.push({ seccion, raices: new Set() });
        if (Number.isFinite(raiz)) porSeccion[porSeccion.length - 1].raices.add(raiz);
      }
      const conAcordes = porSeccion.filter((tramo) => tramo.raices.size);
      if (!conAcordes.length) return noMedible('ninguna sección con raíz de acorde');
      const dentroDeLaCota = conAcordes.filter((tramo) => tramo.raices.size >= suelo && tramo.raices.size <= techo).length / conAcordes.length;
      return veredicto(dentroDeLaCota >= (comprobacion.fraccion ?? 1) - 1e-9, `${porcentaje(dentroDeLaCota)} de secciones (${conAcordes.map((tramo) => tramo.raices.size).join(',')} raíces)`, `${cotaPedida} raíces por sección en ≥${porcentaje(comprobacion.fraccion ?? 1)}`);
    }
    if (!comprobacion.ventana) {
      const distintas = new Set(raices).size;
      return veredicto(distintas <= techo && distintas >= suelo, `${distintas} raíces distintas`, cotaPedida);
    }
    const porVentana = [];
    for (let inicio = 0; inicio + comprobacion.ventana <= raices.length; inicio += comprobacion.ventana) porVentana.push(new Set(raices.slice(inicio, inicio + comprobacion.ventana)).size);
    if (!porVentana.length) return noMedible(`menos de ${comprobacion.ventana} compases de groove/peak`);
    const valor = mediana(porVentana);
    return veredicto(valor <= techo && valor >= suelo, `mediana ${valor} raíces por ${comprobacion.ventana} compases`, `${cotaPedida} por ${comprobacion.ventana}`);
  },
  // Las notas de color de la escala (la 2.ª bemol y la 3.ª mayor del hijaz) suenan en la pista, relativas a la tónica.
  // Se cuentan sobre el total de sus compases con notas: una clase «presente» es la que aparece al menos una vez en
  // cada ventana de cuatro compases (una frase), no en cada compás suelto.
  clasesPresentes(comprobacion, filas) {
    const clasesPorCompas = filas.map((fila) => {
      const tonica = fila.armonia && Array.isArray(fila.armonia.clases) ? fila.armonia.clases[0] : null;
      if (!Number.isFinite(tonica)) return null;
      const alturas = pistasDeLaComprobacion(comprobacion, fila).flatMap((pista) => notasDe(fila, pista).map(([, altura]) => (((Math.round(altura) - tonica) % 12) + 12) % 12));
      return alturas.length ? new Set(alturas) : null;
    }).filter(Boolean);
    if (!clasesPorCompas.length) return noMedible(`${comprobacion.pistas.join('/')} no suena o no hay tónica`);
    let frasesConTodas = 0; let frases = 0;
    for (let inicio = 0; inicio < clasesPorCompas.length; inicio += 4) {
      const deLaFrase = new Set(clasesPorCompas.slice(inicio, inicio + 4).flatMap((clases) => [...clases]));
      frases += 1;
      if (comprobacion.clases.every((clase) => deLaFrase.has(clase))) frasesConTodas += 1;
    }
    const fraccion = frasesConTodas / frases;
    return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de frases`, `clases ${comprobacion.clases.join(' y ')} en ≥${porcentaje(comprobacion.fraccion)}`);
  },
  clasesDentro(comprobacion, filas) {
    const relativas = filas.flatMap((fila) => {
      const tonica = fila.armonia && Array.isArray(fila.armonia.clases) ? fila.armonia.clases[0] : null;
      if (!Number.isFinite(tonica)) return [];
      // `clases: 'escala'` = la escala que el motor dice tener en ESE compás («≥90 % de notas diatónicas»).
      const delCompas = comprobacion.clases === 'escala' ? fila.armonia.clases.map((clase) => (((clase - tonica) % 12) + 12) % 12) : comprobacion.clases;
      return pistasDeLaComprobacion(comprobacion, fila).flatMap((pista) => notasDe(fila, pista).map(([, altura]) => (((Math.round(altura) - tonica) % 12) + 12) % 12))
        .map((clase) => delCompas.includes(clase));
    });
    if (!relativas.length) return noMedible(`${comprobacion.pistas.join('/')} no suena o no hay tónica`);
    const fraccion = relativas.filter(Boolean).length / relativas.length;
    return veredicto(fraccion >= comprobacion.fraccion, `${porcentajeFrenteA(fraccion, comprobacion.fraccion)} de notas dentro`, `{${comprobacion.clases === 'escala' ? 'escala del compás' : comprobacion.clases.join(',')}} en ≥${porcentaje(comprobacion.fraccion)}`);
  },
};

// Los bombos rotos de la anomalía de órbita (src/audio/orbita-mode.js, KICKS[1] y KICKS[2] de applyOrbitaDrums).
const BOMBOS_DE_LA_AVERIA = [[0, 3, 8, 11], [0, 6, 8, 14]];
function medir(comprobacion, grabacion, filas = compasesDelIdioma(grabacion)) {
  const medidor = MEDIDORES[comprobacion.tipo];
  if (!medidor) return noMedible(`tipo sin medidor: ${comprobacion.tipo}`);
  // LA AVERÍA QUE SE BAILA (2026-12-18, órbita en el juez). En la fase ANOMALÍA de la misión el bombo se rompe a propósito
  // (applyOrbitaDrums: tresillo 0,3,8,11 o electro 0,6,8,14; oído 10-21). Una cara que en directo suena en la anomalía la
  // admite cuando la canción cae en ella; una que nunca suena ahí, grabada con la cara fijada en esa fase, no es juzgable
  // en el bombo (en directo no ocurre). Fuera de la anomalía se sigue pidiendo lo que dice la carta.
  const mision = grabacion && grabacion.misionDeOrbita;
  if (mision && mision.fase === 'anomalia' && comprobacion.tipo === 'pasos' && comprobacion.pieza === 'kick' && !comprobacion.nunca && comprobacion.fraccionMax === undefined) {
    if (!(mision.fasesDeLaCara || []).includes('anomalia')) return noMedible('cara fijada en la fase anomalía, que en directo no le toca (bombo roto a propósito)');
    const conLaAveria = { ...comprobacion, alternativas: [...comprobacion.alternativas, ...BOMBOS_DE_LA_AVERIA] };
    const juicio = medidor(conLaAveria, filas, grabacion);
    return { ...juicio, cifra: `${juicio.cifra} (fase anomalía: base rota admitida)` };
  }
  // «≥1 sección de 4-8 compases con este dibujo» (2026-12-05, metalcore: el breakdown): no es «la mitad de los compases»,
  // es UNA racha seguida, y puede caer en cualquier fase (el breakdown vive en el estribillo final). Se busca en toda la
  // canción. Las grabaciones sintéticas del control llevan el dibujo en todos los compases, así que también la tienen.
  if (comprobacion.racha) {
    // Una sección lleva su redoble de cierre: de cada `racha` compases seguidos puede fallar uno (el del relleno).
    const conElDibujo = (grabacion.porCompas || []).map((fila) => comprobacion.patrones.includes(dibujoDe(pasosQueSuenan(fila, comprobacion.pieza))));
    let mejorVentana = 0;
    for (let inicio = 0; inicio + comprobacion.racha <= conElDibujo.length; inicio += 1) {
      mejorVentana = Math.max(mejorVentana, conElDibujo.slice(inicio, inicio + comprobacion.racha).filter(Boolean).length);
    }
    return veredicto(mejorVentana >= comprobacion.racha - 1 && mejorVentana >= 2, `${mejorVentana} de ${comprobacion.racha} compases seguidos`, `${comprobacion.pieza} ${comprobacion.patrones.join(' o ')} en una sección de ≥${comprobacion.racha} compases (se admite uno de relleno)`);
  }
  // La regla de una sección («verso: …», rasgos-de-las-cartas.js): solo sus compases. Una grabación sin secciones (las
  // sintéticas del control, las del arnés antiguo) se mide entera, como antes.
  if (comprobacion.seccion && filas.some((fila) => fila.seccion)) {
    const deLaSeccion = filas.filter((fila) => (comprobacion.seccion === 'verse' ? /verse|verso/ : /chorus|estribillo|hook/).test(String(fila.seccion || '')));
    if (!deLaSeccion.length) return noMedible(`sin compases de ${comprobacion.seccion === 'verse' ? 'verso' : 'estribillo'} en groove/peak`);
    return medidor(comprobacion, deLaSeccion, grabacion);
  }
  // El club no tiene estribillos: lo que su carta pide «en el estribillo» lo pide en el pico (techno:peaktime, 2026-12-26).
  const delPico = comprobacion.seccion === 'chorus' ? filas.filter((fila) => /^(peak|final|drop)$/.test(String(fila.fase || ''))) : [];
  if (delPico.length && delPico.length < filas.length) return medidor(comprobacion, delPico, grabacion);
  return medidor(comprobacion, filas, grabacion);
}

// Todos los rasgos de la carta de la cara que sonó, juzgados. Un rasgo cumple si cumplen TODAS sus comprobaciones medibles.
function juzgar(grabacion, opciones = {}) {
  // EL GÉNERO PEDIDO PRIMERO (2026-12-18): palimpsesto-hard suena con el motor de palimpsesto (generoMotor) y sus caras
  // duras se juzgaban con la carta del palimpsesto de siempre —108-121 BPM a una cara que la franja dura pone a 148-152—.
  // Si el género pedido tiene carta para la cara, es la suya; si no, la del motor, como antes.
  const genero = [grabacion.genero, grabacion.generoMotor].find((nombre) => nombre && rasgosDeLasCartas.cartaDeLaCara(nombre, grabacion.cara, opciones.cartas));
  const carta = genero ? rasgosDeLasCartas.cartaDeLaCara(genero, grabacion.cara, opciones.cartas) : (opciones.carta || null);
  if (!carta) return { carta: null, rasgos: [] };
  const filas = compasesDelIdioma(grabacion);
  const rasgos = carta.rasgos.map((rasgo) => {
    if (!rasgo.comprobaciones.length) return { ...rasgo, estado: 'no-medible', medidas: [], razon: rasgo.noMedible };
    const medidas = rasgo.comprobaciones.map((comprobacion) => ({ comprobacion, ...medir(comprobacion, grabacion, filas) }));
    const estados = medidas.map((medida) => medida.estado);
    const estado = estados.includes('no-cumple') ? 'no-cumple' : (estados.includes('cumple') ? 'cumple' : 'no-medible');
    return { ...rasgo, estado, medidas };
  });
  return { carta, rasgos };
}

const CLASE = { cumple: 'CARTA-CUMPLE', 'no-cumple': 'CARTA-NO-CUMPLE', 'no-medible': 'CARTA-NO-MEDIBLE' };
function leer(grabacion) {
  const { carta, rasgos } = juzgar(grabacion);
  if (!carta) return [{ clase: 'CARTA-SIN-CARTA', pista: '(cara)', informativo: true, detalle: `${grabacion.generoMotor || grabacion.genero}/${grabacion.cara || '?'} no tiene carta en docs/caras/cartas` }];
  return rasgos.map((rasgo) => ({
    clase: CLASE[rasgo.estado], pista: rasgo.dimension, informativo: rasgo.estado !== 'no-cumple' || undefined,
    detalle: `${rasgo.regla.slice(0, 60)} → ${rasgo.medidas.length ? rasgo.medidas.map((medida) => `${medida.estado === 'no-medible' ? '¿?' : (medida.estado === 'cumple' ? '✓' : '✗')} ${medida.cifra}${medida.pedido ? ` (pide ${medida.pedido})` : ''}`).join(' · ') : rasgo.razon}`,
  }));
}

// ---------- grabaciones sintéticas: una que cumple UNA comprobación, y la misma con su defecto sembrado ----------
function grabacionVacia(compases = 32) {
  return {
    genero: 'sintetico', generoMotor: 'sintetico', cara: 'sintetica', porCompas: Array.from({ length: compases }, () => ({
      bpm: 120, swing: 0, fase: 'groove', bateria: {}, rejillaBateria: {}, notas: {}, pistas: {},
      armonia: { escala: 'minor', clases: [0, 2, 3, 5, 7, 8, 10], raizAcorde: 0 },
    })),
  };
}
const ponerGolpes = (fila, pieza, pasos) => { fila.rejillaBateria[pieza] = dibujoDe(new Set(pasos)); fila.bateria[pieza] = pasos.length; if (!pasos.length) { delete fila.rejillaBateria[pieza]; delete fila.bateria[pieza]; } };
const ponerNotas = (fila, pista, notas, instrumento = 'piano') => {
  fila.notas[pista] = notas;
  fila.pistas[pista] = { notas: notas.length, volumen: 0.8, muted: false, tieneMapa: true, instrumento, resuelto: { source: 'map', kind: 'synth', destino: instrumento }, permiso: true };
};
// La pieza compuesta (charles o ride) se siembra en el primer plato: es el que tocaría el batería.
const ponerPasos = (fila, sujeto, pasos, altura = 48, duracion = 1) => (PERCUSION.has(sujeto)
  ? ponerGolpes(fila, String(sujeto).split('|')[0], pasos) : ponerNotas(fila, sujeto, pasos.map((paso) => [paso, altura, duracion, 90])));
const pasosDeDibujo = (dibujo) => [...dibujo].map((marca, paso) => (marca === 'X' ? paso : -1)).filter((paso) => paso >= 0);
const finito = (valor, porDefecto) => (Number.isFinite(valor) ? valor : porDefecto);
const objetivoDentro = (min, max) => {
  const bajo = finito(min, 0); const alto = finito(max, bajo + 4);
  return Math.max(bajo, Math.min(alto, Math.round((bajo + alto) / 2)));
};
const objetivoFuera = (min, max, techo = 16) => (Number.isFinite(max) && max + 2 <= techo ? max + 2 : (Number.isFinite(min) && min >= 1 ? min - 1 : null));
const repartir = (cuantos) => Array.from({ length: Math.min(16, Math.max(0, cuantos)) }, (unused, indice) => Math.floor((indice * 16) / Math.max(1, cuantos)));

// Cada sembrador recibe una fila y deja en ella lo que cumple (defecto=false) o lo que la rompe (defecto=true).
// Devuelve false si el defecto no se puede sembrar para esa comprobación (p. ej. una cota que abarca todo).
const SEMBRADORES = {
  tempo(c, fila, defecto) { const rango = (c.alternativas || [c])[0]; fila.bpm = defecto ? Math.max(...(c.alternativas || [c]).map((r) => r.max)) + 30 : Math.round((rango.min + rango.max) / 2); },
  swing(c, fila, defecto) {
    const porSwing = (mpc) => (mpc - 50) / 15;
    if (!defecto) { fila.swing = porSwing((Math.max(c.min, 50) + Math.min(c.max, 100)) / 2); return true; }
    if (c.max < 100) { fila.swing = porSwing(c.max + 3); return true; }
    if (c.min > 50) { fila.swing = 0; return true; }
    return false;
  },
  rejilla(c, fila, defecto) {
    if (!defecto) return ponerPasos(fila, c.pieza, pasosDeDibujo(c.patrones[0]));
    // Un dibujo que la carta no admite (en una pista melódica, no vacío: un compás sin notas no se juzga).
    const candidatos = PERCUSION.has(c.pieza) ? ['................', 'X...............', '.X.X.X.X.X.X.X.X'] : ['X...............', '.X.X.X.X.X.X.X.X', 'XXXXXXXXXXXXXXXX'];
    const ajeno = candidatos.find((dibujo) => !c.patrones.includes(dibujo));
    return ponerPasos(fila, c.pieza, pasosDeDibujo(ajeno));
  },
  pasos(c, fila, defecto) {
    const pedidos = new Set(c.alternativas.flat());
    const libres = Array.from({ length: 16 }, (unused, paso) => paso).filter((paso) => !pedidos.has(paso));
    if (c.nunca) return ponerPasos(fila, c.pieza, defecto ? [c.alternativas[0][0]] : libres.slice(0, 1));
    if (c.fraccionMax !== undefined) return ponerPasos(fila, c.pieza, defecto ? c.alternativas[0] : libres.slice(0, 1));   // techo: el defecto es el patrón entero siempre
    return ponerPasos(fila, c.pieza, defecto ? libres.slice(0, 1) : c.alternativas[0]);
  },
  golpes(c, fila, defecto) {
    const total = defecto ? objetivoFuera(c.min, c.max, 16 * c.piezas.length) : objetivoDentro(c.min, c.max);
    if (total === null) return false;
    let quedan = total;
    for (const pieza of c.piezas) { const aqui = Math.min(16, quedan); ponerGolpes(fila, pieza, repartir(aqui)); quedan -= aqui; }
    return true;
  },
  ataques(c, fila, defecto) {
    const total = defecto ? objetivoFuera(c.min, c.max) : objetivoDentro(c.min, c.max);
    if (total === null || (c.media ? false : total === 0 && defecto)) return false;
    ponerPasos(fila, c.pistas[0], repartir(total));
    return true;
  },
  timbre(c, fila, defecto) { ponerNotas(fila, c.pistas[0], [[0, 60, 4, 90]], defecto ? 'instrumento-ajeno-xyz' : c.permitidos[0]); },
  presencia(c, fila, defecto) {
    const ausencia = c.max < 1;
    if (ausencia === defecto) ponerNotas(fila, c.pistas[0], [[0, 60, 4, 90]]);   // ausencia: el defecto es que suene; presencia: que suene es lo limpio
    if (c.soloElla && defecto) { ponerNotas(fila, c.pistas[0], [[0, 60, 4, 90]]); ponerNotas(fila, 'chords', [[0, 64, 4, 90]]); }   // sola: el defecto es acompañarla
    return true;
  },
  timbreProhibido(c, fila, defecto) { ponerNotas(fila, (c.pistas || ['lead'])[0], [[0, 60, 4, 90]], defecto ? c.prohibidos[0] : 'instrumento-ajeno-xyz'); },
  escala(c, fila, defecto) { fila.armonia.escala = defecto ? 'chromatic' : c.escalas[0]; },
  intervalos(c, fila, defecto) {
    // Limpio: una línea con TODOS los saltos de la clase pedida (o ninguno, si es un techo). Defecto: al revés.
    const deLaClase = Array.isArray(c.semitonos) ? c.semitonos.find((salto) => salto > 0) ?? c.semitonos[0] : c.semitonos.desde;
    const ajeno = Array.from({ length: 13 }, (unused, salto) => salto).find((salto) => (Array.isArray(c.semitonos) ? !c.semitonos.includes(salto) : salto < c.semitonos.desde) && salto > 0) ?? 0;
    const quiereLaClase = (c.sentido === '≤') === defecto;
    if (!quiereLaClase && c.sentido === '≥' && c.fraccion <= 0) return false;
    const salto = quiereLaClase ? deLaClase : ajeno;
    // Sube y baja alternando (los ascendentes son la mitad; si la carta pide subir, todo sube y se reinicia cada compás).
    const alturas = Array.from({ length: 8 }, (unused, indice) => (c.ascendentes ? 48 + indice * salto : 60 + (indice % 2) * salto));
    ponerNotas(fila, c.pistas[0], alturas.map((altura, indice) => [indice * 2, altura, 2, 90]));
    if (c.ascendentes && quiereLaClase && c.fraccion > 0.8) return false;   // el salto de vuelta entre compases baja
    return true;
  },
  alturasPorCompas(c, fila, defecto) {
    const cuantas = defecto ? (Number.isFinite(c.max) ? c.max + 2 : Math.max(1, c.min - 1)) : (Number.isFinite(c.max) ? Math.max(1, c.max) : c.min);
    if (defecto && !Number.isFinite(c.max) && c.min <= 1) return false;
    ponerNotas(fila, c.pistas[0], Array.from({ length: cuantas }, (unused, indice) => [indice * 2, 60 + indice, 2, 90]));
    return true;
  },
  ambito(c, fila, defecto) {
    const ancho = defecto ? (Number.isFinite(c.max) ? c.max + 5 : Math.max(0, c.min - 3)) : (Number.isFinite(c.max) ? Math.round((c.min + c.max) / 2) : c.min + 2);
    if (defecto && !Number.isFinite(c.max) && c.min <= 0) return false;
    ponerNotas(fila, c.pistas[0], [[0, 60, 2, 90], [8, 60 + ancho, 2, 90]]);
    return true;
  },
  registro(c, fila, defecto) {
    const altura = defecto ? (Number.isFinite(c.max) ? c.max + 12 : c.min - 12) : objetivoDentro(c.min, Number.isFinite(c.max) ? c.max : finito(c.min, 60) + 6);
    ponerNotas(fila, c.pistas[0], [[0, altura, 2, 90], [8, altura, 2, 90]]);
  },
  duracion(c, fila, defecto) {
    const buena = c.sentido === '≥' ? c.umbral + 2 : Math.max(1, c.umbral);
    const mala = c.sentido === '≥' ? Math.max(1, c.umbral - 1) : c.umbral + 4;
    if (defecto && c.sentido === '≥' && c.umbral <= 1) return false;
    ponerNotas(fila, c.pistas[0], [[0, 48, defecto ? mala : buena, 90]]);
    return true;
  },
  fueraDeTiempos(c, fila, defecto) {
    const fuera = Array.from({ length: 16 }, (unused, paso) => paso).filter((paso) => !c.pasos.includes(paso));
    const quiereFuera = defecto ? c.min === 0 : c.min > 0;
    if (defecto && c.min > 0 && c.max < 1) return ponerPasos(fila, c.pistas[0], [c.pasos[0]]);
    if (defecto && c.min === 0 && c.max === 1) return false;
    return ponerPasos(fila, c.pistas[0], quiereFuera ? fuera.slice(0, 4) : c.pasos.slice(0, 4));
  },
  clasesPorAcorde(c, fila, defecto) { ponerNotas(fila, 'chords', (defecto ? [0, 7] : [0, 3, 7, 10, 2, 5]).slice(0, defecto ? 2 : Math.max(c.minClases, 1)).map((clase) => [0, 60 + clase, 16, 80])); },
  raices(c, fila, defecto, indice) {
    // Limpio: tantas raíces como pide el suelo (una si no hay suelo), en ciclo. Defecto: con suelo, una sola raíz; sin
    // él, una raíz nueva cada compás (12 distintas), si eso rebasa el techo.
    const suelo = Math.max(1, Number(c.min) || 1);
    if (defecto && suelo > 1) { fila.armonia.raizAcorde = 0; return true; }
    if (defecto && !(c.max < Math.min(12, c.ventana || 12))) return false;
    fila.armonia.raizAcorde = defecto ? indice % 12 : (indice % suelo) * 2;
    return true;
  },
  clasesPresentes(c, fila, defecto) {
    ponerNotas(fila, c.pistas[0], defecto ? [[0, 60, 2, 90]] : c.clases.map((clase, indice) => [indice * 2, 60 + clase, 2, 90]));
    return true;
  },
  clasesDentro(c, fila, defecto) {
    const clases = c.clases === 'escala' ? fila.armonia.clases : c.clases;
    const ajena = Array.from({ length: 12 }, (unused, clase) => clase).find((clase) => !clases.includes(clase));
    if (defecto && ajena === undefined) return false;
    ponerNotas(fila, c.pistas[0], [[0, 60 + (defecto ? ajena : clases[0]), 2, 90]]);
    return true;
  },
};
function sembrar(comprobacion, defecto) {
  const grabacion = grabacionVacia();
  for (const [indice, fila] of grabacion.porCompas.entries()) {
    if (SEMBRADORES[comprobacion.tipo](comprobacion, fila, defecto, indice) === false) return null;
  }
  return grabacion;
}

// CONTROL SINTÉTICO: para CADA comprobación de las 511 cartas, una grabación que la cumple (la vara tiene que decir
// cumple) y la misma con su defecto (tiene que decir no cumple). Una comprobación que no separa los dos es un hueco de
// la vara: el lector no vería ese incumplimiento en el motor.
function controlSintetico(caras = rasgosDeLasCartas.leerTodas()) {
  const fallos = [];
  let probadas = 0; let sinDefecto = 0;
  for (const ficha of caras) {
    for (const rasgo of ficha.rasgos) {
      for (const comprobacion of rasgo.comprobaciones) {
        const limpia = sembrar(comprobacion, false);
        const rota = sembrar(comprobacion, true);
        if (!limpia) continue;
        probadas += 1;
        const enLimpia = medir(comprobacion, limpia);
        if (enLimpia.estado !== 'cumple') fallos.push(`${ficha.genero}/${ficha.cara} ${comprobacion.tipo} «${comprobacion.texto}»: la grabación que cumple sale ${enLimpia.estado} (${enLimpia.cifra})`);
        if (!rota) { sinDefecto += 1; continue; }
        const enRota = medir(comprobacion, rota);
        if (enRota.estado !== 'no-cumple') fallos.push(`${ficha.genero}/${ficha.cara} ${comprobacion.tipo} «${comprobacion.texto}»: el defecto sembrado sale ${enRota.estado} (${enRota.cifra})`);
      }
    }
  }
  // EL SOLISTA DE LA VUELTA (12-18): la carta pide la voz de la cara; la canción rotó a otra. Con la rotación grabada
  // cumple; la misma voz sin rotación grabada no; y una comprobación que no es solo del solista no se la traga.
  const delSolista = { tipo: 'timbre', pistas: ['lead'], permitidos: ['supersaw'], fraccion: 0.5, texto: 'lead ∈ {supersaw} (solista de la vuelta)' };
  const deCualquiera = { tipo: 'timbre', pistas: ['lead', 'chords'], permitidos: ['supersaw'], fraccion: 0.5, texto: 'supersaw en lead/chords (solista de la vuelta)' };
  const rotada = (conTraza) => {
    const grabacion = sembrar(delSolista, true);
    grabacion.porCompas.forEach((fila) => ponerNotas(fila, 'lead', [[0, 60, 4, 90]], 'pluck'));
    if (conTraza) grabacion.solistaDeLaVuelta = 'pluck';
    return grabacion;
  };
  for (const [comprobacion, conTraza, esperado] of [[delSolista, true, 'cumple'], [delSolista, false, 'no-cumple'], [deCualquiera, true, 'no-cumple']]) {
    probadas += 1;
    const estado = medir(comprobacion, rotada(conTraza)).estado;
    if (estado !== esperado) fallos.push(`solista de la vuelta: «${comprobacion.texto}» ${conTraza ? 'con' : 'sin'} rotación grabada sale ${estado}, debía ${esperado}`);
  }
  // La avería de órbita: el bombo roto se admite SOLO en la fase anomalía y en una cara que en directo suena en ella.
  const aNegras = { tipo: 'pasos', pieza: 'kick', alternativas: [[0, 4, 8, 12]], fraccion: 0.85, texto: 'kick en 0,4,8,12 (avería de órbita)' };
  const conBombo = (pasos, mision) => {
    const grabacion = sembrar({ ...aNegras, alternativas: [pasos] }, false);
    if (mision) grabacion.misionDeOrbita = mision;
    return grabacion;
  };
  for (const [pasos, mision, esperado, caso] of [
    [[0, 6, 8, 14], null, 'no-cumple', 'electro sin misión'],
    [[0, 6, 8, 14], { fase: 'anomalia', fasesDeLaCara: ['anomalia'] }, 'cumple', 'electro en la anomalía de una cara de la anomalía'],
    [[0, 6, 8, 14], { fase: 'crucero', fasesDeLaCara: ['crucero', 'anomalia'] }, 'no-cumple', 'electro fuera de la anomalía'],
    [[0, 6, 8, 14], { fase: 'anomalia', fasesDeLaCara: ['crucero'] }, 'no-medible', 'cara fijada en una anomalía que no le toca'],
    [[0, 8], { fase: 'anomalia', fasesDeLaCara: ['anomalia'] }, 'no-cumple', 'bombo que no es ni recto ni roto, en la anomalía'],
  ]) {
    probadas += 1;
    const estado = medir(aNegras, conBombo(pasos, mision)).estado;
    if (estado !== esperado) fallos.push(`avería de órbita: ${caso} sale ${estado}, debía ${esperado}`);
  }
  return { probadas, sinDefecto, fallos };
}

// DEFECTOS SOBRE UNA GRABACIÓN REAL (control con arnés): cada mutación rompe un tipo de rasgo; lo que cumplía de ese tipo
// en la grabación limpia tiene que pasar a no cumplir.
const MUTACIONES = {
  tempo: (grabacion) => grabacion.porCompas.forEach((fila) => { fila.bpm = (Number(fila.bpm) || 120) + 60; }),
  timbre: (grabacion) => grabacion.porCompas.forEach((fila) => Object.values(fila.pistas || {}).forEach((datos) => { datos.instrumento = 'instrumento-ajeno-xyz'; datos.resuelto = { source: 'control', kind: 'synth', destino: 'instrumento-ajeno-xyz' }; })),
  escala: (grabacion) => grabacion.porCompas.forEach((fila) => { if (fila.armonia) fila.armonia.escala = 'chromatic'; }),
  rejilla: (grabacion) => grabacion.porCompas.forEach((fila) => { fila.rejillaBateria = {}; fila.bateria = {}; Object.keys(fila.notas || {}).forEach((pista) => { fila.notas[pista] = fila.notas[pista].map(([paso, ...resto]) => [(paso + 1) % 16, ...resto]); }); }),
  registro: (grabacion) => grabacion.porCompas.forEach((fila) => Object.keys(fila.notas || {}).forEach((pista) => { fila.notas[pista] = fila.notas[pista].map(([paso, altura, ...resto]) => [paso, altura + 36, ...resto]); })),
  // Todo calla: la presencia pedida (no la ausencia, que callando se cumple más) tiene que caer.
  presencia: (grabacion) => grabacion.porCompas.forEach((fila) => Object.values(fila.pistas || {}).forEach((datos) => { datos.volumen = 0; })),
};
const MUTACION_APLICA = { presencia: (comprobacion) => comprobacion.max >= 1 };
function controlSobreGrabacion(grabacion) {
  const limpio = juzgar(grabacion);
  const fallos = [];
  let probadas = 0;
  for (const [tipo, mutar] of Object.entries(MUTACIONES)) {
    const copia = JSON.parse(JSON.stringify(grabacion));
    mutar(copia);
    const roto = juzgar(copia);
    limpio.rasgos.forEach((rasgo, indice) => rasgo.medidas.forEach((medida, cual) => {
      if (medida.estado !== 'cumple' || medida.comprobacion.tipo !== tipo) return;
      if (MUTACION_APLICA[tipo] && !MUTACION_APLICA[tipo](medida.comprobacion)) return;
      probadas += 1;
      const despues = roto.rasgos[indice].medidas[cual];
      if (despues.estado !== 'no-cumple') fallos.push(`${grabacion.cara} ${tipo} «${medida.comprobacion.texto}»: tras sembrar el defecto sigue ${despues.estado} (${despues.cifra})`);
    }));
  }
  // Control negativo: la misma grabación dos veces da el mismo juicio.
  const otraVez = juzgar(JSON.parse(JSON.stringify(grabacion)));
  if (JSON.stringify(otraVez.rasgos.map((r) => r.estado)) !== JSON.stringify(limpio.rasgos.map((r) => r.estado))) fallos.push(`${grabacion.cara}: la misma grabación juzgada dos veces da otro veredicto`);
  return { probadas, fallos };
}

function autoprueba() {
  const deep = rasgosDeLasCartas.cartaDeLaCara('house', 'deep');
  const { probadas, fallos } = controlSintetico(deep ? [deep] : []);
  // Una grabación de house/deep que cumple tempo y bombo, y la misma con el bombo roto.
  const grabacion = grabacionVacia();
  grabacion.genero = grabacion.generoMotor = 'house'; grabacion.cara = 'deep';
  grabacion.porCompas.forEach((fila) => { fila.bpm = 120; ponerGolpes(fila, 'kick', [0, 4, 8, 12]); });
  const bien = leer(grabacion);
  grabacion.porCompas.forEach((fila) => ponerGolpes(fila, 'kick', [0, 4, 8]));
  const mal = leer(grabacion);
  // «Sin huecos» pide pasos (que no falte ninguna negra), no el dibujo exacto (12-26): se busca por cualquiera de los dos textos.
  const esElBombo = (h) => h.pista === 'bateria' && /X\.\.\.X|kick en 0,4,8,12/.test(h.detalle);
  const bateriaBien = bien.find(esElBombo);
  const bateriaMal = mal.find(esElBombo);
  const ok = Boolean(deep) && probadas > 0 && !fallos.length && bateriaBien && bateriaBien.clase === 'CARTA-CUMPLE' && bateriaMal && bateriaMal.clase === 'CARTA-NO-CUMPLE';
  return { ok, detalle: `house/deep: ${probadas} comprobaciones sembradas${fallos.length ? `, ${fallos.length} sin separar (${fallos[0]})` : ' separan limpio/defecto'} · bombo a negras → ${bateriaBien ? bateriaBien.clase : '¿?'} · bombo sin el 12 → ${bateriaMal ? bateriaMal.clase : '¿?'}` };
}

module.exports = { nombre: 'cartas-de-idioma', pregunta: '¿cada cara cumple lo que su carta de idioma dice que se puede medir?', leer, juzgar, medir, controlSintetico, controlSobreGrabacion, autoprueba, timbreCoincide };

// ---------- uso directo ----------
if (require.main === module) {
  const argumento = (nombre, porDefecto) => {
    const encontrado = process.argv.find((arg) => arg.startsWith(`--${nombre}=`));
    return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
  };
  // `--caras=metal:power,grunge:sludge` (2026-11-21): solo esas caras, fijadas; para confirmar en el arnés lo que señala
  // `npm run audit:bateria` sin recorrer el género entero.
  const CARAS = String(argumento('caras', '')).split(',').map((caso) => caso.trim()).filter(Boolean).map((caso) => caso.split(':'));
  const GENEROS = [...new Set([...String(argumento('genres', '')).split(',').map((g) => g.trim()).filter(Boolean), ...CARAS.map(([genero]) => genero)])];
  const CANCIONES = Math.max(1, Number(argumento('canciones', 3)));
  const COMPASES = Math.max(32, Number(argumento('compases', 64)));

  if (process.argv.includes('--clasificar')) {
    const porFamilia = rasgosDeLasCartas.clasificar();
    let rasgos = 0; let comprobables = 0;
    console.log('familia             caras  rasgos  comprobables   tipos');
    for (const [familia, fila] of Object.entries(porFamilia)) {
      rasgos += fila.rasgos; comprobables += fila.comprobables;
      const tipos = Object.entries(fila.porTipo).sort((a, b) => b[1] - a[1]).map(([tipo, n]) => `${tipo} ${n}`).join(', ');
      console.log(`${familia.padEnd(18)} ${String(fila.caras).padStart(5)} ${String(fila.rasgos).padStart(7)} ${String(fila.comprobables).padStart(6)} (${porcentaje(fila.comprobables / fila.rasgos).padStart(4)})   ${tipos}`);
    }
    console.log(`\n${comprobables} de ${rasgos} rasgos (${porcentaje(comprobables / rasgos)}) tienen al menos una comprobación; el resto queda NO MEDIBLE con su razón.`);
    const porDimension = {};
    for (const fila of Object.values(porFamilia)) for (const [dimension, datos] of Object.entries(fila.porDimension)) {
      const total = porDimension[dimension] || (porDimension[dimension] = { rasgos: 0, comprobables: 0 });
      total.rasgos += datos.rasgos; total.comprobables += datos.comprobables;
    }
    console.log(`por dimensión: ${Object.entries(porDimension).map(([dimension, datos]) => `${dimension} ${datos.comprobables}/${datos.rasgos}`).join(' · ')}`);
    process.exit(0);
  }

  const controlOffline = () => {
    const { probadas, sinDefecto, fallos } = controlSintetico();
    console.log(`CONTROL sintético · ${probadas} comprobaciones de las cartas: cada una con una grabación que cumple y otra con su defecto (${sinDefecto} sin defecto sembrable: cota que lo abarca todo)`);
    for (const fallo of fallos.slice(0, 30)) console.log(`  ✗ ${fallo}`);
    if (fallos.length > 30) console.log(`  … y ${fallos.length - 30} más`);
    console.log(`  ${fallos.length ? `✗ ${fallos.length} comprobaciones NO separan limpio de defecto: la vara está ciega ahí` : '✓ la vara separa cada defecto sembrado de su caso limpio'}`);
    return fallos.length;
  };

  if (process.argv.includes('--control') && !GENEROS.length) process.exit(controlOffline() ? 1 : 0);
  if (!GENEROS.length) {
    console.error('uso: --clasificar | --control [--genres=…] | --genres=house,techno [--canciones=3] [--compases=64]');
    process.exit(2);
  }

  (async () => {
    const { abrir, RAIZ } = require('../../lib/arnes-cancion');
    const arnes = await abrir({ cache: true });
    const informe = { fecha: new Date().toISOString(), canciones: CANCIONES, compases: COMPASES, caras: {} };
    let fallosDeControl = process.argv.includes('--control') ? controlOffline() : 0;
    try {
      for (const genero of GENEROS) {
        const caras = rasgosDeLasCartas.leerTodas().filter((ficha) => ficha.genero === genero
          && (!CARAS.length || CARAS.some(([delCaso, cara]) => delCaso === genero && cara === ficha.cara)));
        if (!caras.length) console.log(`${genero}: sin cartas`);
        for (const ficha of caras) {
          const porRasgo = ficha.rasgos.map(() => ({ cumple: 0, 'no-cumple': 0, 'no-medible': 0, cifras: [] }));
          let caraQueSono = null;
          for (let numero = 1; numero <= CANCIONES; numero += 1) {
            // La cara se FIJA (como auditoria-de-caras): sin esto el censo solo mide las caras que el contador sortea.
            const espia = `window.forceSongRecipe && window.forceSongRecipe(${JSON.stringify(ficha.cara)});`;
            const grabacion = await arnes.grabar({ genero, numeroCancion: numero, compases: COMPASES, espia });
            caraQueSono = grabacion.cara;
            const { carta, rasgos } = juzgar({ ...grabacion, cara: grabacion.cara || ficha.cara });
            if (!carta || carta.cara !== ficha.cara) { console.log(`${genero}/${ficha.cara} #${numero}: sonó la cara «${grabacion.cara}», no se juzga`); continue; }
            rasgos.forEach((rasgo, indice) => {
              porRasgo[indice][rasgo.estado] += 1;
              porRasgo[indice].cifras.push(rasgo.medidas.map((medida) => medida.cifra).join(' · '));
            });
            if (process.argv.includes('--control')) {
              const { probadas, fallos } = controlSobreGrabacion({ ...grabacion, cara: ficha.cara });
              fallosDeControl += fallos.length;
              console.log(`  control ${genero}/${ficha.cara} #${numero}: ${probadas} comprobaciones que cumplían, sembradas rotas → ${fallos.length ? `✗ ${fallos.join(' | ')}` : '✓ todas cazadas'}`);
            }
          }
          informe.caras[`${genero}/${ficha.cara}`] = { familia: ficha.familia, caraQueSono, rasgos: ficha.rasgos.map((rasgo, indice) => ({ dimension: rasgo.dimension, regla: rasgo.regla, valor: rasgo.valor, ...porRasgo[indice] })) };
          const linea = ficha.rasgos.map((rasgo, indice) => {
            const cuenta = porRasgo[indice];
            if (cuenta['no-cumple']) return `✗${rasgo.dimension}(${cuenta['no-cumple']}/${CANCIONES}: ${cuenta.cifras[0]})`;
            return cuenta.cumple ? `✓${rasgo.dimension}` : `·${rasgo.dimension}`;
          });
          console.log(`${`${genero}/${ficha.cara}`.padEnd(30)} ${linea.join('  ')}`);
        }
      }
    } finally { await arnes.cerrar(); }
    const salida = path.join(RAIZ, 'reportes', 'eval', 'cartas-de-idioma.json');
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.writeFileSync(salida, JSON.stringify(informe, null, 2));
    const todos = Object.values(informe.caras).flatMap((cara) => cara.rasgos);
    const cuenta = (estado) => todos.filter((rasgo) => (estado === 'no-cumple' ? rasgo['no-cumple'] > 0 : (estado === 'cumple' ? !rasgo['no-cumple'] && rasgo.cumple > 0 : !rasgo['no-cumple'] && !rasgo.cumple))).length;
    console.log(`\nCARTAS DE IDIOMA · ${Object.keys(informe.caras).length} caras · ${todos.length} rasgos · cumple ${cuenta('cumple')} · NO CUMPLE ${cuenta('no-cumple')} · no medible ${cuenta('no-medible')}`);
    console.log(`→ ${path.relative(RAIZ, salida)}  (✓ cumple · ✗ no cumple en alguna canción · · no medible)`);
    if (process.argv.includes('--control')) console.log(fallosDeControl ? `✗ CONTROL: ${fallosDeControl} defectos sin cazar — no leer los veredictos` : '✓ CONTROL: la vara caza todos los defectos sembrados');
    process.exit(fallosDeControl ? 1 : 0);
  })();
}
