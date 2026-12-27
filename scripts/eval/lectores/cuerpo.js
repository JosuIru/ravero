/**
 * LECTOR "cuerpo" — ¿cuántas voces sostienen la canción, y dónde se queda sola? (2026-09-18)
 *
 * NACE DE UN DICTAMEN DE OÍDO: "¿por qué las bandas suenan tan vacías?". Las varas que había
 * contestan otras preguntas y por eso salían limpias: `hambruna` acusa al gobernador cuando le
 * niega el turno a una voz que sí tiene notas, `compone-y-no-suena` caza el fader a 0 y
 * `silencio-pegado` el 0 que nadie levantó. Ninguna mide lo que se oye como vacío, que no es
 * una pista muda sino POCAS VOCES A LA VEZ: una banda con el bajo y la batería solos no tiene
 * ninguna pista mala — tiene un arreglo flaco, y eso no aparece en ningún recuento de fallos.
 *
 * Cuenta, compás a compás, las voces MELÓDICAS que de verdad están sonando (con notas, con
 * fader y con el turno del gobernador) y reporta la media, el suelo y dónde está ese suelo.
 * MELÓDICAS incluye el bajo y NO incluye la batería: el arnés la graba aparte (fila.bateria)
 * porque es rejilla, no clips. Se informa de ella en su propia columna en vez de sumarla, que
 * mezclaría dos unidades — pero el umbral se lee sabiéndolo: DESNUDO es ≤2 melódicas, o sea
 * bajo y una capa más sobre la batería. Hay pulso, pero encima casi no hay música, que es
 * exactamente la sensación de la que se queja el oído.
 *
 * NO juzga: un pasaje desnudo puede ser dramaturgia buena (el momento antes del último
 * estribillo). Por eso informa del reparto por sección en vez de dar un veredicto —la línea
 * entre "respira" y "está vacío" es del oído, no de un umbral.
 *
 * ⚠ LA COLUMNA DE VOCES NO ES FIABLE EN LA INTRO (2026-09-18). Medido contra el motor real
 * —arrancando la app y contando los clips vivos compás a compás con un espía— la intro de
 * house tiene 3-4 voces desde el compás 1 (bass, chords, pad y luego instrument, todas con
 * fader y con el turno del gobernador concedido), y aquí sale 1,0 con "8/8 desnudos". El
 * artefacto es del ARNÉS, no del motor: en los primeros compases la traza de los clips aún no
 * está donde esta cuenta la busca. La columna de GOLPES sí vale en la intro —sale de la
 * rejilla y del fader, no de los clips, y se movió cuando se tocó la rejilla de reggae—.
 * Para juzgar voces al arrancar, espía el motor de verdad (`oido:sonda --preludio`); antes de
 * creerse un "1,0" en intro u outro, contrastarlo.
 */
'use strict';

const { suenaEnElCompas } = require('../../lib/nota-sonando');
const VOCES_DESNUDO = 2;
// CALIBRADO (2026-09-23) con los dictámenes de oído de las bandas (memoria bandas-vacias-09-18):
// funk 3,68 voces / 21 % desnudo y blues 3,19 / 21 % sonaban vacíos; tras el arreglo, 4,38 / 13 %
// y 3,76 / 13 % dejaron de sonar así. Hasta hoy el lector emitía CUERPO en TODAS las canciones
// (classical con 4,94 y 1 % incluido): un aviso que sale siempre no avisa. Ahora es hallazgo solo
// por debajo de estos cortes; el reparto por sección se sigue dando, como dato informativo.
const MEDIA_FLACA = 3.8;
// Sin batería (atmósferas, ingravidez, clásica) los cortes de banda no valen: ahí no hay "bajo y una
// capa sobre el pulso", y un colchón con voz y cuerda es un arreglo entero. Provisional, sin oído aún:
// ingravidez con 3,1 voces no ha sonado nunca vacía; clásica tiene 4,9.
const MEDIA_FLACA_SIN_BATERIA = 2.8;
const PORCIENTO_DESNUDO_FLACO = 15;
// La intro y el outro NO cuentan para el veredicto: el arnés no ve bien las voces al arrancar
// (ver la advertencia de arriba) y un final que se apaga es dramaturgia, no hueco.
const SECCIONES_SIN_VEREDICTO = /^(intro|outro)$/;

module.exports = {
  nombre: 'cuerpo',
  pregunta: '¿cuántas voces suenan a la vez y dónde se queda desnuda?',
  leer(grabacion) {
    const hallazgos = [];
    const porSeccion = {};
    const vivasPorCompas = [];
    const paraVeredicto = [];
    let golpesTotales = 0;

    grabacion.porCompas.forEach((fila, compas) => {
      let vivas = 0;
      let golpes = 0;
      for (const cuenta of Object.values(fila.bateria || {})) golpes += cuenta;
      for (const [pista, datos] of Object.entries(fila.pistas)) {
        // Suena = tiene algo escrito, el fader la deja y el gobernador no le quita el turno.
        // `permiso` es undefined en las pistas que no pasan por el reparto (la batería de
        // patrón): esas cuentan si tienen notas y fader, que es justamente lo que se oye.
        // "Tiene algo escrito" incluye la nota que viene sonando de un compás anterior
        // (2026-09-23): el colchón ligado ataca una vez y sostiene, y contando solo ataques
        // se daba por desnudo el compás en que más cuerpo había (scripts/lib/nota-sonando.js).
        const suena = suenaEnElCompas(grabacion.porCompas, compas, pista);
        if (suena && datos.volumen > 0.01 && !datos.muted && datos.permiso !== false) vivas += 1;
      }
      vivasPorCompas.push(vivas);
      golpesTotales += golpes;
      const seccion = fila.seccion || fila.fase || '?';
      const ficha = porSeccion[seccion] || (porSeccion[seccion] = { compases: 0, suma: 0, desnudos: 0, golpes: 0 });
      ficha.compases += 1;
      ficha.suma += vivas;
      ficha.golpes += golpes;
      // Sin batería debajo (clásica, atmósferas), dos voces NO son "bajo y una capa sobre el
      // pulso": son un dúo. Ahí desnudo es una voz sola.
      const umbralDesnudo = golpes > 0 ? VOCES_DESNUDO : VOCES_DESNUDO - 1;
      const desnudo = vivas <= umbralDesnudo;
      if (desnudo) ficha.desnudos += 1;
      if (!SECCIONES_SIN_VEREDICTO.test(seccion)) paraVeredicto.push({ vivas, desnudo });
    });

    if (!vivasPorCompas.length) return hallazgos;
    const media = vivasPorCompas.reduce((a, b) => a + b, 0) / vivasPorCompas.length;
    const desnudos = vivasPorCompas.filter((v) => v <= VOCES_DESNUDO).length;
    const porcientoDesnudo = Math.round(100 * desnudos / vivasPorCompas.length);

    // El reparto por sección va SIEMPRE (es el dato que se pidió), ordenado de más vacía a
    // más llena: la primera línea es donde el oído va a notar el hueco.
    const secciones = Object.entries(porSeccion)
      .map(([nombre, f]) => ({ nombre, media: f.suma / f.compases, desnudos: f.desnudos, compases: f.compases,
        golpes: f.golpes / f.compases }))
      .sort((a, b) => a.media - b.media);

    const base = paraVeredicto.length ? paraVeredicto : vivasPorCompas.map((vivas) => ({ vivas, desnudo: vivas <= VOCES_DESNUDO }));
    const mediaCuerpo = base.reduce((suma, compas) => suma + compas.vivas, 0) / base.length;
    const porcientoCuerpo = 100 * base.filter((compas) => compas.desnudo).length / base.length;
    const sinBateria = golpesTotales < vivasPorCompas.length;   // menos de un golpe por compás de media
    const flaca = mediaCuerpo < (sinBateria ? MEDIA_FLACA_SIN_BATERIA : MEDIA_FLACA) || porcientoCuerpo > PORCIENTO_DESNUDO_FLACO;

    hallazgos.push({
      clase: 'CUERPO',
      // Por encima de los cortes el reparto se guarda, pero no cuenta como hallazgo (censo.js).
      informativo: !flaca,
      pista: '(canción)',
      detalle: `${media.toFixed(2)} melódicas de media · ${porcientoDesnudo} % de compases con ≤${VOCES_DESNUDO} · `
        + secciones.map((s) => `${s.nombre} ${s.media.toFixed(1)}+${Math.round(s.golpes)}golpes`
          + `${s.desnudos ? `(${s.desnudos}/${s.compases} desnudos)` : ''}`).join(' · '),
    });
    return hallazgos;
  },
};

// Control de la propia vara: siembra el defecto y un caso limpio; tiene que separarlos.
const { grabacionSintetica } = require('./resumen-por-pista');
module.exports.autoprueba = function autoprueba() {
  // Una canción de una voz tiene que ser hallazgo; una de cuatro, solo informativa.
  const leerCon = (pistasDelCompas) => module.exports.leer(grabacionSintetica({ pistasDelCompas }))[0];
  const flaca = leerCon(() => ({ bass: {} }));
  const llena = leerCon(() => ({ bass: {}, pad: {}, lead: {}, keys: {} }));
  return { ok: !flaca.informativo && llena.informativo === true,
    detalle: `una voz → ${flaca.informativo ? 'informativo' : 'hallazgo'} · cuatro voces → ${llena.informativo ? 'informativo' : 'hallazgo'}` };
};
