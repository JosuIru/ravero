/**
 * PanelPruebas — la autocomprobación de los detectores del panel.
 *
 * Vive aparte porque `panel-diagnostico.js` roza su tope de tamaño y el patrón monolito se
 * reproduce en cuanto nadie lo frena. Y porque conceptualmente es otra cosa: el panel MIDE,
 * esto comprueba que los medidores no mienten.
 *
 * Cada detector se prueba en las DOS direcciones —que cace el defecto Y que NO grite con
 * material limpio—, porque un detector que dice "sí" siempre acertaría la mitad de las veces
 * sin medir nada. En esta sesión esa regla ya se ganó el sueldo dos veces: cazó una aserción
 * escrita al revés y un detector que contaba séptimas mayores como semitonos.
 *
 * Un solo global: window.PanelPruebas.
 */
(function () {
  'use strict';

// ── AUTOCOMPROBACIÓN ──────────────────────────────────────────────────────
/**
 * Prueba cada detector contra un caso FABRICADO del que se sabe la respuesta, y también
 * contra un caso limpio que NO debe disparar. Lo segundo importa tanto como lo primero:
 * un detector que dice "sí" siempre pasaría la mitad de las pruebas y no valdría nada.
 */
function autocomprobar(ayudas) {
  const { detectarRacimos, detectarFuraDeEscala, medirRepeticion, medirRegistro, ventana,
    clipsPorPista, detectarCapadas, faderDe } = ayudas;
  const pruebas = [];
  const anota = (nombre, ok, detalle) => pruebas.push({ nombre, ok, detalle });

  const conRacimo = [
    { pitch: 60, paso: 0, compas: 0 }, { pitch: 61, paso: 0, compas: 0 }, { pitch: 67, paso: 0, compas: 0 },
  ];
  const sinRacimo = [
    { pitch: 60, paso: 0, compas: 0 }, { pitch: 64, paso: 0, compas: 0 }, { pitch: 67, paso: 0, compas: 0 },
  ];
  for (const p of (ventana().PanelTemazo ? ventana().PanelTemazo.pruebas() : [])) anota(p.nombre, p.ok, p.detalle);
  for (const p of (ventana().PanelSenal ? ventana().PanelSenal.pruebas() : [])) anota(p.nombre, p.ok, p.detalle);
  // Un ADORNO no es un racimo: mismo paso, distinto desplazamiento fino → suenan seguidas.
  const conMordente = [
    { pitch: 60, paso: 0, compas: 0 }, { pitch: 61, paso: 0, compas: 0, micro: 0.5 },
  ];
  anota('racimos: caza el semitono', detectarRacimos(conRacimo).length === 1, '60+61 en el mismo golpe');
  anota('racimos: NO acusa a un mordente', detectarRacimos(conMordente).length === 0,
    'mismo paso pero microShift distinto = suenan una detrás de otra');
  anota('racimos: NO grita con un acorde limpio', detectarRacimos(sinRacimo).length === 0, 'do-mi-sol');
  // Semitono en golpes DISTINTOS no es racimo: es melodía.
  anota('racimos: ignora notas sucesivas',
    detectarRacimos([{ pitch: 60, paso: 0, compas: 0 }, { pitch: 61, paso: 4, compas: 0 }]).length === 0, '60 y 61 en pasos distintos');

  const mayor = [0, 2, 4, 5, 7, 9, 11];
  anota('fuera de escala: caza la nota ajena',
    detectarFuraDeEscala([{ pitch: 61, paso: 0, compas: 0 }], mayor, 0).length === 1, 'do# en do mayor');
  anota('fuera de escala: NO grita con nota de la escala',
    detectarFuraDeEscala([{ pitch: 64, paso: 0, compas: 0 }], mayor, 0).length === 0, 'mi en do mayor');
  anota('fuera de escala: respeta la transposición',
    detectarFuraDeEscala([{ pitch: 61, paso: 0, compas: 0 }], mayor, 1).length === 0, 'do# en do# mayor');

  const bucle = [
    { pitch: 60, paso: 0, compas: 0 }, { pitch: 60, paso: 0, compas: 1 }, { pitch: 60, paso: 0, compas: 2 },
  ];
  const variado = [
    { pitch: 60, paso: 0, compas: 0 }, { pitch: 62, paso: 0, compas: 1 }, { pitch: 64, paso: 0, compas: 2 },
  ];
  // Y el caso que motivó medir PARECIDO en vez de igualdad: un compás que repite la mayoría
  // de sus notas y cambia una. El oído dice que eso vuelve; la versión antigua lo puntuaba 0.
  const casiIgual = [
    { pitch: 60, paso: 0, compas: 0 }, { pitch: 64, paso: 4, compas: 0 }, { pitch: 67, paso: 8, compas: 0 },
    { pitch: 60, paso: 0, compas: 1 }, { pitch: 64, paso: 4, compas: 1 }, { pitch: 69, paso: 8, compas: 1 },
  ];
  anota('repetición: 1 cuando todo se repite', medirRepeticion(bucle) === 1, 'la misma figura tres compases');
  anota('repetición: 0 cuando nada se repite', medirRepeticion(variado) === 0, 'tres figuras distintas');
  anota('repetición: reconoce el parecido, no sólo lo idéntico',
    medirRepeticion(casiIgual) > 0.5 && medirRepeticion(casiIgual) < 1,
    'dos de tres notas iguales → ' + medirRepeticion(casiIgual));

  // El detector de capadas depende del motor vivo; se prueba con un umbral imposible y otro nulo.
  const filas = clipsPorPista();
  anota('capadas: con umbral 0 no señala a nadie', detectarCapadas(filas, 0).length === 0, 'nada está por debajo de 0');
  anota('capadas: con umbral 1,01 señala a todas las que tienen fader',
    detectarCapadas(filas, 1.01).length === filas.filter((f) => faderDe(f.pista) !== null && f.notas).length,
    filas.length + ' pistas con notas');

  return pruebas;
}

  window.PanelPruebas = { correr: autocomprobar };
}());
