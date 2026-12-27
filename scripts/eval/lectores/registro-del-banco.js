/**
 * LECTOR "registro del banco" — ¿lo que se escribe cabe en el instrumento que lo va a tocar? (2026-11-09)
 * ================================================================================================
 * La clase de fallo más repetida al clasificar los fixes de sep-nov (~76 arreglos de registro y octava) y la
 * única sin vara que la mirase a diario: el atril, la franja o un pliegue dejan a una pista escribiendo donde su
 * banco no tiene muestras. Entonces o la muestra del borde se ESTIRA (el ney, el acordeón y la gaita «estirados»,
 * el strum de country a 3 st) o el pliegue de reproducción parte la frase de octava («el lead del clímax salta»).
 * Cada vez se cazó de oído y género a género; la huella es la misma en todos: notas escritas fuera de
 * [nota más grave, nota más aguda] del manifest del banco que resuelve la pista.
 *
 *   FUERA-DEL-BANCO   ≥ 8 notas y ≥ 10 % de las de la pista a más de 2 st de los bordes del banco.
 *   NOTA-IMPOSIBLE    duración o velocidad ≤ 0, velocidad > 127, altura fuera de 12-120 o paso negativo:
 *                     no hay idioma que lo pida, es un escritor roto.
 *
 * Qué pasa al sonar (trigger-one-shot.js, «Nota fuera del rango del banco»): cada nota se PLIEGA por octavas ella
 * sola. Si en un compás unas notas se pliegan y otras no (o se pliegan distinto), el contorno escrito ya no es el que
 * suena: el detalle cuenta esos compases como «frase partida». Con todas plegadas igual, la frase suena entera pero
 * en otra octava que la que el arreglo le dio (y encima de quien viviera allí).
 *
 * No juzga sintes (no tienen bordes) ni bancos de percusión (cada nota es otro golpe: eso es zonas-de-banco).
 *   npm run censo -- --lectores=registro-del-banco --genres=celtic,country --canciones=2
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..', '..');
// Hasta 2 st fuera el sampler transpone la muestra del borde sin que cante (una tercera menor ya se oía en country).
const SEMITONOS_DE_GRACIA = 2;
const NOTAS_MINIMAS = 8;
const PARTE_MINIMA = 0.10;

const bordesPorManifest = new Map();
function bordesDelBanco(url) {
  if (!bordesPorManifest.has(url)) {
    let bordes = null;
    try {
      const { files } = JSON.parse(fs.readFileSync(path.join(RAIZ, url), 'utf8'));
      const graves = files.map((zona) => zona.midiLow ?? zona.midi).filter(Number.isFinite);
      const agudas = files.map((zona) => zona.midiHigh ?? zona.midi).filter(Number.isFinite);
      if (graves.length) bordes = { grave: Math.min(...graves), aguda: Math.max(...agudas) };
    } catch (error) { bordes = null; }   // sin manifest legible no se juzga
    bordesPorManifest.set(url, bordes);
  }
  return bordesPorManifest.get(url);
}

function leerConBordes(grabacion, bordesDe) {
  const percusiones = new Set(Object.values(grabacion.percusionConBanco || {}).map((entrada) => entrada.pista));
  const porPistaYBanco = {};
  const imposibles = {};
  for (const [indiceDeCompas, compas] of (grabacion.porCompas || []).entries()) {
    for (const [pista, notas] of Object.entries(compas.notas || {})) {
      for (const [paso, altura, duracion, velocidad] of notas) {
        const motivo = !(duracion > 0) ? `duración ${duracion}`
          : (!(velocidad > 0) || velocidad > 127) ? `velocidad ${velocidad}`
            : (altura < 12 || altura > 120) ? `altura ${altura}`
              : paso < 0 ? `paso ${paso}` : null;
        if (motivo) {
          const lista = imposibles[pista] || (imposibles[pista] = []);
          lista.push(`c${indiceDeCompas} ${motivo}`);
        }
      }
      const ficha = (compas.pistas || {})[pista];
      const resuelto = ficha && ficha.resuelto;
      if (!resuelto || resuelto.kind !== 'real-bank' || percusiones.has(pista)) continue;
      const bordes = bordesDe(resuelto.destino);
      if (!bordes) continue;
      const clave = `${pista}@${resuelto.destino}`;
      const cuenta = porPistaYBanco[clave] || (porPistaYBanco[clave] = { pista, banco: resuelto.destino, bordes, notas: 0, fuera: 0, peor: 0, alturaPeor: null, compases: new Set(), generadores: new Set(), compasesPartidos: 0 });
      // Octavas que la reproducción le moverá a cada nota para meterla en el banco: si no coinciden, parte la frase.
      const octavasDePliegue = new Set(notas.map(([, altura]) => (altura < bordes.grave ? Math.ceil((bordes.grave - altura) / 12) : (altura > bordes.aguda ? -Math.ceil((altura - bordes.aguda) / 12) : 0))));
      if (octavasDePliegue.size > 1) cuenta.compasesPartidos += 1;
      for (const [, altura] of notas) {
        cuenta.notas += 1;
        const exceso = Math.max(bordes.grave - altura, altura - bordes.aguda, 0);
        if (exceso <= SEMITONOS_DE_GRACIA) continue;
        cuenta.fuera += 1;
        cuenta.compases.add(indiceDeCompas);
        if ((compas.generadores || {})[pista]) cuenta.generadores.add(compas.generadores[pista]);
        if (exceso > cuenta.peor) { cuenta.peor = exceso; cuenta.alturaPeor = altura; }
      }
    }
  }
  const hallazgos = [];
  for (const cuenta of Object.values(porPistaYBanco)) {
    if (cuenta.fuera < NOTAS_MINIMAS || cuenta.fuera < cuenta.notas * PARTE_MINIMA) continue;
    const lado = cuenta.alturaPeor < cuenta.bordes.grave ? 'por debajo' : 'por encima';
    hallazgos.push({
      clase: 'FUERA-DEL-BANCO', pista: cuenta.pista,
      detalle: `${cuenta.fuera}/${cuenta.notas} notas fuera de "${cuenta.banco}" [${cuenta.bordes.grave}-${cuenta.bordes.aguda}], hasta ${cuenta.peor} st ${lado} (nota ${cuenta.alturaPeor}) en ${cuenta.compases.size} compases · frase partida por el pliegue en ${cuenta.compasesPartidos} · escribe ${[...cuenta.generadores].join(', ') || '?'}`,
    });
  }
  for (const [pista, lista] of Object.entries(imposibles)) {
    hallazgos.push({ clase: 'NOTA-IMPOSIBLE', pista, detalle: `${lista.length} notas: ${lista.slice(0, 4).join(' · ')}` });
  }
  return hallazgos;
}

module.exports = {
  nombre: 'registro-del-banco',
  pregunta: '¿las notas escritas caben en el banco de muestras que las toca, o se estiran y parten la frase?',
  leer(grabacion) {
    const manifests = grabacion.manifests || {};
    return leerConBordes(grabacion, (banco) => (manifests[banco] ? bordesDelBanco(manifests[banco]) : null));
  },
};

module.exports.autoprueba = function autoprueba() {
  const bordesDePrueba = () => ({ grave: 55, aguda: 88 });
  const cancionCon = (alturas, duracion = 2) => ({
    porCompas: Array.from({ length: 8 }, () => ({
      notas: { lead: alturas.map((altura, indice) => [indice * 4, altura, duracion, 90]) },
      pistas: { lead: { resuelto: { kind: 'real-bank', destino: 'violin' } } },
      generadores: { lead: 'Sintetico' },
    })),
  });
  const clases = (grabacion) => leerConBordes(grabacion, bordesDePrueba).map((hallazgo) => hallazgo.clase).join('+') || 'limpia';
  const sotano = clases(cancionCon([43, 45, 60, 62]));
  const enElBorde = clases(cancionCon([53, 55, 88, 90]));
  const rota = clases(cancionCon([60, 62], 0));
  return {
    ok: sotano === 'FUERA-DEL-BANCO' && enElBorde === 'limpia' && rota === 'NOTA-IMPOSIBLE',
    detalle: `una octava bajo el banco → ${sotano} · a 2 st del borde → ${enElBorde} · duración 0 → ${rota}`,
  };
};
