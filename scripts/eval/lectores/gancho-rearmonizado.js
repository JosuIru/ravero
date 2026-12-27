/**
 * LECTOR "gancho-rearmonizado" — cuando el gancho vuelve, ¿es la MISMA melodía con OTROS acordes debajo? (2026-11-03)
 * ================================================================================================
 * PLAN-DIEZ F3.7: en la vuelta del estribillo o en el último, la melodía se queda quieta y la armonía cambia debajo
 * (sustituto relativo, IV en vez de I, ii-V, pedal). Hasta hoy el gancho volvía igual o transpuesto: con los mismos
 * acordes, o arrastrado por la raíz del acorde nuevo, que es otra melodía. Se mide sobre lo que SUENA, no sobre quién lo
 * escribió (el gancho de pop lo canta la partitura, el de jazz song-theme, el de la balada la voz):
 *   gancho          la ventana de dos compases de la voz que canta que más veces vuelve entera (paso y clase de altura
 *                   respecto a la tónica; la octava no cuenta). Su primera aparición es la exposición;
 *   armonía         la raíz de cada compás de la vuelta (la que cree el bajo, si no los acordes) frente a la exposición;
 *   fuera en fuerte las notas de la melodía en las negras que no son de la tríada del acorde que suena debajo.
 * Hallazgo: GANCHO-QUE-CHOCA — una vuelta re-armonizada con más de un tercio de sus negras fuera del acorde (re-armonizar
 * no es dejar la melodía colgando). Siempre un `informativo` con los números; la CLI agrega por género.
 *
 * Uso:
 *   npm run censo -- --lectores=gancho-rearmonizado --genres=pop,rock,jazz --canciones=3 --out=reportes/eval/gancho.json
 *   node scripts/eval/lectores/gancho-rearmonizado.js reportes/eval/gancho.json   # por género
 *   node scripts/eval/lectores/gancho-rearmonizado.js                             # autoprueba de la vara
 * Síntomas: «el estribillo vuelve siempre igual», «el gancho se transpone», «re-armonizar el último estribillo».
 */
'use strict';

const CANTORAS = ['lead', 'vocal', 'guitar_lead', 'melody', 'instrument', 'keys', 'brass'];
const MISMA_MELODIA = 0.85;          // de las notas del gancho, cuántas tienen que estar (paso y clase de altura)
const NOTAS_MINIMAS = 4;
const ANCHO = 2;                      // compases del gancho
const CHOQUE_MAXIMO = 1 / 3;
const PISTAS_DE_RAIZ = ['bass', 'chords', 'pad', 'keys'];
const FUERA = /intro|outro/i;

const claseRelativa = (altura, tonica) => ((((Math.round(altura) - tonica) % 12) + 12) % 12);
function tonicaDe(fila) { const clases = fila && fila.armonia && fila.armonia.clases; return Array.isArray(clases) && Number.isFinite(clases[0]) ? clases[0] : 0; }
function raizDe(fila) {
  for (const pista of PISTAS_DE_RAIZ) if (Number.isFinite((fila.raices || {})[pista])) return fila.raices[pista];
  if (fila.armonia && Number.isFinite(fila.armonia.raizQueSuena)) return fila.armonia.raizQueSuena;   // arnés v43
  return fila.armonia && Number.isFinite(fila.armonia.raizAcorde) ? fila.armonia.raizAcorde : null;
}
// La tríada sobre la raíz en la escala del compás; si la raíz no es de la escala, las dos terceras y la quinta.
function triadaDe(fila, raiz) {
  const clases = (fila.armonia && fila.armonia.clases) || [];
  const indice = clases.indexOf(raiz);
  if (indice < 0 || clases.length < 5) return new Set([raiz, (raiz + 3) % 12, (raiz + 4) % 12, (raiz + 7) % 12]);
  return new Set([clases[indice], clases[(indice + 2) % clases.length], clases[(indice + 4) % clases.length]]);
}

// La ventana de dos compases desde `desde`: la melodía (paso, clase relativa a la tónica; la octava no cuenta), la raíz
// relativa de cada compás y las negras de la melodía que no son del acorde de debajo.
function ventana(grabacion, pista, desde) {
  const golpes = []; const raices = []; let fuera = 0; let negras = 0;
  for (let compas = 0; compas < ANCHO; compas += 1) {
    const fila = grabacion.porCompas[desde + compas];
    if (!fila || FUERA.test(String(fila.seccion || fila.fase || ''))) return null;
    const tonica = tonicaDe(fila);
    const raiz = raizDe(fila);
    raices.push(Number.isFinite(raiz) ? claseRelativa(raiz, tonica) : null);
    const triada = Number.isFinite(raiz) ? triadaDe(fila, ((raiz % 12) + 12) % 12) : null;
    for (const [paso, altura] of (fila.notas || {})[pista] || []) {
      golpes.push(`${compas * 16 + paso}:${claseRelativa(altura, tonica)}`);
      if (paso % 4 === 0 && triada) { negras += 1; if (!triada.has(((Math.round(altura) % 12) + 12) % 12)) fuera += 1; }
    }
  }
  return { golpes: new Set(golpes), raices, fuera, negras };
}
const contiene = (gancho, vuelta) => [...gancho].filter((golpe) => vuelta.has(golpe)).length / Math.max(1, gancho.size);

// EL GANCHO ES LO QUE MÁS VUELVE: de las ventanas de dos compases de la voz que canta, la que más veces reaparece entera
// (sin solaparse) en el resto de la canción. Su primera aparición es la exposición; las demás, sus vueltas.
function ganchoDeLaPista(grabacion, pista) {
  const ventanas = grabacion.porCompas.map((fila, compas) => ventana(grabacion, pista, compas));
  let mejor = null;
  ventanas.forEach((referencia, desde) => {
    if (!referencia || referencia.golpes.size < NOTAS_MINIMAS) return;
    const vueltas = [];
    let libreDesde = desde + ANCHO;
    for (let compas = libreDesde; compas < ventanas.length; compas += 1) {
      const candidata = ventanas[compas];
      if (compas < libreDesde || !candidata || contiene(referencia.golpes, candidata.golpes) < MISMA_MELODIA) continue;
      vueltas.push({ bar: compas, ...candidata });
      libreDesde = compas + ANCHO;
    }
    if (vueltas.length && (!mejor || vueltas.length > mejor.vueltas.length)) mejor = { exposicion: desde, referencia, vueltas };
  });
  return mejor;
}

function medir(grabacion) {
  let elegido = null;
  for (const pista of CANTORAS) {
    const gancho = ganchoDeLaPista(grabacion, pista);
    if (gancho && (!elegido || gancho.vueltas.length > elegido.vueltas.length)) elegido = { pista, ...gancho };
  }
  if (!elegido) return null;
  const otraArmonia = (vuelta) => vuelta.raices.some((raiz, compas) => raiz !== null && elegido.referencia.raices[compas] !== null && raiz !== elegido.referencia.raices[compas]);
  const detalle = elegido.vueltas.map((vuelta) => ({ bar: vuelta.bar, otraArmonia: otraArmonia(vuelta), fuera: vuelta.fuera, negras: vuelta.negras, raices: vuelta.raices }));
  const rearmonizadas = detalle.filter((vuelta) => vuelta.otraArmonia);
  const negras = rearmonizadas.reduce((suma, vuelta) => suma + vuelta.negras, 0);
  const todas = detalle.reduce((suma, vuelta) => suma + vuelta.negras, 0);
  // EL ÚLTIMO ESTRIBILLO: el último bloque seguido de compases en peak/final. Sus vueltas son las que esta tarea re-armoniza.
  const esCulminante = (fila) => /^(peak|final)$/i.test(String(fila && fila.fase || ''));
  let finDelTramo = grabacion.porCompas.length - 1;
  while (finDelTramo >= 0 && !esCulminante(grabacion.porCompas[finDelTramo])) finDelTramo -= 1;
  let inicioDelTramo = finDelTramo;
  while (inicioDelTramo > 0 && esCulminante(grabacion.porCompas[inicioDelTramo - 1])) inicioDelTramo -= 1;
  const delUltimoTramo = finDelTramo >= 0 ? detalle.filter((vuelta) => vuelta.bar >= inicioDelTramo && vuelta.bar <= finDelTramo) : [];
  return {
    ultimoTramo: finDelTramo >= 0 ? [inicioDelTramo, finDelTramo] : null,
    enElUltimoTramo: delUltimoTramo.length, rearmonizadasEnElUltimoTramo: delUltimoTramo.filter((vuelta) => vuelta.otraArmonia).length,
    pista: elegido.pista, exposicion: elegido.exposicion, raicesDeLaExposicion: elegido.referencia.raices,
    vueltas: detalle.length, rearmonizadas: rearmonizadas.length,
    fueraEnFuerte: negras ? rearmonizadas.reduce((suma, vuelta) => suma + vuelta.fuera, 0) / negras : null,
    fueraEnFuerteTodas: todas ? detalle.reduce((suma, vuelta) => suma + vuelta.fuera, 0) / todas : null,
    detalle,
  };
}

module.exports = {
  nombre: 'gancho-rearmonizado',
  pregunta: 'cuando el gancho vuelve, ¿es la MISMA melodía con OTROS acordes debajo?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (!medida) return [];
    const hallazgos = [{ clase: 'GANCHO', pista: medida.pista, informativo: true, medida,
      detalle: `gancho en el compás ${medida.exposicion} · ${medida.vueltas} vueltas con la misma melodía · ${medida.rearmonizadas} con otra armonía`
        + (medida.fueraEnFuerte === null ? '' : ` · fuera del acorde en negra ${Math.round(medida.fueraEnFuerte * 100)} %`) }];
    for (const vuelta of medida.detalle) {
      if (vuelta.otraArmonia && vuelta.negras && vuelta.fuera / vuelta.negras > CHOQUE_MAXIMO) {
        hallazgos.push({ clase: 'GANCHO-QUE-CHOCA', pista: medida.pista, detalle: `compás ${vuelta.bar}: ${vuelta.fuera} de ${vuelta.negras} negras fuera del acorde` });
      }
    }
    return hallazgos;
  },
};

// Por género: de las vueltas con la misma melodía, cuántas llevan otra armonía; y las negras fuera del acorde.
function porGenero(informe) {
  const salida = {};
  for (const entrada of informe) {
    const hallazgo = (entrada.hallazgos || []).find((h) => h.lector === 'gancho-rearmonizado' && h.clase === 'GANCHO');
    const fila = salida[entrada.genero] || (salida[entrada.genero] = { canciones: 0, vueltas: 0, rearmonizadas: 0, fuera: 0, negras: 0, fueraTodas: [], caras: [], ultimo: [] });
    fila.canciones += 1;
    fila.caras.push(entrada.cara);
    if (!hallazgo) continue;
    const medida = hallazgo.medida;
    fila.vueltas += medida.vueltas; fila.rearmonizadas += medida.rearmonizadas;
    for (const vuelta of medida.detalle) if (vuelta.otraArmonia) { fila.fuera += vuelta.fuera; fila.negras += vuelta.negras; }
    if (medida.fueraEnFuerteTodas !== null) fila.fueraTodas.push(medida.fueraEnFuerteTodas);
    // Por canción, en el último estribillo: vueltas del gancho con otra armonía / vueltas del gancho.
    fila.ultimo.push(`${medida.rearmonizadasEnElUltimoTramo}/${medida.enElUltimoTramo}`);
  }
  return salida;
}
module.exports.porGenero = porGenero;

// CONTROL DE LA PROPIA VARA: un gancho de dos compases que vuelve dos veces, una con su armonía y otra con otra raíz
// que lo sostiene (re-armonizada); la misma canción con el gancho transpuesto con el acorde (no es la misma melodía);
// y la vuelta re-armonizada colgando fuera del acorde (choca).
module.exports.autoprueba = function autoprueba() {
  const ESCALA = [0, 2, 4, 5, 7, 9, 11];
  const fila = (raiz, notas) => ({ seccion: 'chorus', armonia: { clases: ESCALA, raizAcorde: raiz }, raices: { bass: raiz }, notas: { lead: notas } });
  const compasA = [[0, 64], [4, 67], [8, 72], [12, 67]];            // mi-sol-do-sol
  const compasB = [[0, 65], [6, 62], [8, 60]];                       // fa-re-do
  const relleno = (compas) => [[2, 60 + (compas % 5)], [10, 62 + (compas % 3)]];
  const cancionDe = (vueltaRaiz, vueltaA, vueltaB) => ({ porCompas: [
    fila(0, compasA), fila(5, compasB), fila(9, relleno(2)), fila(7, relleno(3)),
    fila(0, compasA), fila(5, compasB), fila(9, relleno(6)), fila(7, relleno(7)),
    fila(vueltaRaiz[0], vueltaA), fila(vueltaRaiz[1], vueltaB), fila(9, relleno(10)), fila(7, relleno(11)),
  ] });
  const subir = (notas, semitonos) => notas.map(([paso, altura]) => [paso, altura + semitonos]);
  const rearmonizada = medir(cancionDe([4, 2], compasA, compasB));   // Mi menor y Re menor debajo
  const transpuesta = medir(cancionDe([7, 0], subir(compasA, 7), subir(compasB, 7)));
  const colgando = cancionDe([2, 11], compasA, compasB);
  const clases = (grabacion) => module.exports.leer(grabacion).filter((h) => !h.informativo).map((h) => h.clase);
  const ok = rearmonizada.vueltas === 2 && rearmonizada.rearmonizadas === 1 && transpuesta.vueltas === 1 && transpuesta.rearmonizadas === 0
    && clases(colgando).includes('GANCHO-QUE-CHOCA') && !clases(cancionDe([4, 2], compasA, compasB)).includes('GANCHO-QUE-CHOCA');
  return { ok, detalle: `re-armonizada ${rearmonizada.rearmonizadas}/${rearmonizada.vueltas} · transpuesta ${transpuesta.rearmonizadas}/${transpuesta.vueltas} · colgando ${Math.round((medir(colgando).fueraEnFuerte || 0) * 100)} % fuera` };
};

if (require.main === module) {
  const archivo = process.argv[2];
  if (!archivo) {
    const resultado = module.exports.autoprueba();
    console.log(`control: ${resultado.detalle}`);
    console.log(resultado.ok ? '✓ la vara separa los casos' : '✗ LA VARA NO SEPARA: no te fíes de sus números');
    process.exit(resultado.ok ? 0 : 1);
  }
  const informe = JSON.parse(require('fs').readFileSync(archivo, 'utf8')).informe || [];
  for (const [genero, fila] of Object.entries(porGenero(informe))) {
    const fueraTodas = fila.fueraTodas.length ? Math.round(100 * fila.fueraTodas.reduce((a, b) => a + b, 0) / fila.fueraTodas.length) : '—';
    console.log(`${genero.padEnd(11)} ${fila.canciones} canc. · ${fila.vueltas} vueltas del gancho con la misma melodía · ${fila.rearmonizadas} con otra armonía`
      + ` (${fila.vueltas ? Math.round(100 * fila.rearmonizadas / fila.vueltas) : 0} %) · último estribillo [${fila.ultimo.join(' ')}] · fuera en negra: re-armonizadas ${fila.negras ? Math.round(100 * fila.fuera / fila.negras) : '—'} %, todas ${fueraTodas} % · ${fila.caras.join(', ')}`);
  }
}
