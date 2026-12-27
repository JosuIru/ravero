#!/usr/bin/env node
/**
 * VARA: ¿LA BANDA SE QUEDA ENCAJADA CON EL TEMA QUE ESCUCHA? (2026-10-08, «tocar encima» sin «el 1»)
 * ============================================================================
 * Mide la escucha continua de src/ui/tocar-encima.js en la app de verdad (Chrome sin ventana, play + AutoDJ):
 * el «tema» entra por un MediaStream, igual que una pestaña compartida (el diálogo de compartir no se puede
 * pulsar sin ventana), y se mira cada 3 s cómo va la banda.
 *
 *   · SINTÉTICO (con verdad): clics con el 1 acentuado y Lam · Fa · Do · Sol (un compás cada uno), a un tempo
 *     conocido. Cuenta: el tempo de la banda contra el del tema, el desfase de cada negra, si el 1 de la banda cae
 *     en el clic acentuado y —fase 3, los acordes— si la banda prevé el acorde de los 8 compases que vienen y si
 *     su bajo ya los tiene escritos en esas raíces (control 08-10 con TOCAR_ENCIMA_ACORDES=false: 0/8).
 *   · REAL (sin verdad de golpes): un tema de verdad (--tema=archivo). No se sabe dónde caen sus golpes, pero
 *     sí si la banda se QUEDA QUIETA: un tempo que baila o un desfase que da tumbos es seguir mal, se oiga o no.
 *
 * Primera medida (08-10): 123,4 y 96,5 BPM clavados durante 35 s, desfase estable de −15 a −29 ms (el retraso
 * de la propia captura: lo que calibra «el 1»), el 1 siempre en el clic acentuado. Una versión anterior que
 * sacaba el tempo de la deriva de fase oscilaba entre 122,1 y 124,5 — para eso sirve esta vara.
 *
 * Pesada (Chrome sonando ~1 min por caso): con el candado.
 *   · MODULA (--modula, 09-10): Lam·Fa·Do·Sol 24 compases y luego un tono arriba (Sim·Sol·Re·La). La banda tiene que
 *     cambiar de tono a la vez que el tema (en ≤ 30 s) y, con TOCAR_ENCIMA_MODULA=false (el control), quedarse en el viejo.
 *     El caso sintético normal cuenta además los cambios de tono: sin modulación tienen que ser 0 (falsos positivos).
 *
 *   · RELEVO (--relevo[=ruta], 10-23, «lo que falta»): un tema real con breaks (por defecto fisher-losing-it de
 *     referencias/: break a los 29-43 s y desde los 76). Cada segundo: ¿suena el bombo de la banda? CHOQUES = segundos
 *     con el tema trayendo graves (este segundo y el anterior) y el bombo de la banda abierto: tienen que ser ~0.
 *     RELLENO = segundos de break (≥ 5 s sin graves: 3 de espera más un compás) con el bombo de la banda sonando: ≥ 80 %.
 *     Control con TOCAR_ENCIMA_RELEVO=false: relleno 0.
 *
 *   · BALANCEO (--swing=0.667, 10-28): el mismo sintético con un charles en shuffle; la banda tiene que tocar con su 2.ª
 *     corchea donde la del tema (TocarEncima.groove, ±0,03), y en el recto de siempre seguir recta (el control).
 *
 *   flock /run/user/1000/mesa-medida.lock nice -n 19 taskset -c 0-1 node scripts/oido/vara-encaje.js [--bpm=123.4] [--genero=techno] [--tema=ruta.mp3] [--secciones] [--modula] [--relevo] [--swing=0.667]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { levantarServidor, RUTA_DE_CHROME } = require('../lib/sonda-en-vivo');

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
const BPM_DEL_TEMA = Number(valorDeArgumento('bpm', '123.4'));
const GENERO = valorDeArgumento('genero', 'techno');
const TEMA_REAL = valorDeArgumento('tema', '');
const MEDIDAS = 12;
const esperar = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));
const DESFASE_TOLERADO_MS = 40;   // estable dentro de esto = encajado (el oído empieza a notar ~30-50 ms)

async function caso(navegador, puerto, etiqueta, preparar) {
  const pagina = await navegador.newPage();
  pagina.on('pageerror', (error) => console.log('  [página]', error.message));
  try {
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html?g=${GENERO}`, { waitUntil: 'networkidle2', timeout: 90000 });
    await esperar(4000);
    await pagina.evaluate(() => { document.getElementById('playBtn')?.click(); window.setAutoComposerEnabled?.(true); });
    await esperar(4000);
    await pagina.evaluate(preparar.codigo, preparar.argumento);
    // EL ARRANQUE (10-28, «le ha costado pillar el ritmo»): cada cuarto de segundo desde que empieza a escuchar, dónde va la
    // banda (con verdad en el sintético; contra la última rejilla en un tema real). «Encajada desde» = el primer instante a
    // partir del cual se queda 10 s seguidos a menos de 25 ms.
    await pagina.evaluate(() => {
      const inicio = window.audioCtx.currentTime;
      window.__arranqueDeLaVara = [];
      window.__sondaDelArranque = setInterval(() => {
        const st = window.state; const contexto = window.audioCtx; const tema = window.__temaDeLaVara;
        const siguiendo = window.TocarEncima.estado().siguiendo; const paso = Number(window.stepDuration());
        let desfase = null;
        if (siguiendo && tema && tema.negra) {
          const golpe = Math.floor((contexto.currentTime - 0.2 - tema.inicio) / tema.negra);
          const enNegras = (Number(st.playbackStepCounter) + (tema.inicio + golpe * tema.negra - Number(st.nextNoteTime)) / paso) / 4;
          desfase = (enNegras - Math.round(enNegras)) * 4 * paso * 1000;
        } else if (siguiendo && siguiendo.ultimaRejilla) {
          const enNegras = (Number(st.playbackStepCounter) + (siguiendo.ultimaRejilla.uno - Number(st.nextNoteTime)) / paso) / 4;
          desfase = (enNegras - Math.round(enNegras)) * 4 * paso * 1000;
        }
        window.__arranqueDeLaVara.push({ segundos: contexto.currentTime - inicio, desfase });
      }, 250);
    });
    const medidas = [];
    for (let indice = 0; indice < MEDIDAS; indice += 1) {
      await esperar(indice === 0 ? 15000 : 3000);
      medidas.push(await pagina.evaluate(() => {
        const st = window.state;
        const contexto = window.audioCtx;
        const tema = window.__temaDeLaVara;
        const paso = Number(window.stepDuration());
        const siguiendo = window.TocarEncima.estado().siguiendo;
        const medida = { bpm: Number(st.bpm), siguiendo: Boolean(siguiendo), descartadas: (siguiendo && siguiendo.medidasDescartadas) || 0, sinPulso: (siguiendo && siguiendo.medidasSinPulso) || 0, tempoFijo: siguiendo && siguiendo.tempoFijo ? Math.round(siguiendo.tempoFijo * 100) / 100 : null, groove: window.TocarEncima.groove ? window.TocarEncima.groove.estado() : null, cambiosDeTono: (siguiendo && siguiendo.cambiosDeTono) || 0,
          historiaDelTono: (siguiendo && siguiendo.historiaDelTono) || [], tono: siguiendo && siguiendo.tono ? `${siguiendo.tono.tonica}${siguiendo.tono.menor ? 'm' : ''}` : null };
        if (tema && tema.negra) {
          // El último clic que ya sonó y dónde estaba la banda entonces (en negras).
          const golpe = Math.floor((contexto.currentTime - 0.2 - tema.inicio) / tema.negra);
          const instante = tema.inicio + golpe * tema.negra;
          const enNegras = (Number(st.playbackStepCounter) + (instante - Number(st.nextNoteTime)) / paso) / 4;
          medida.desfaseMs = Math.round((enNegras - Math.round(enNegras)) * 4 * paso * 1000);
          medida.unoEnSuSitio = (((Math.round(enNegras) % 4) + 4) % 4) === (((golpe % 4) + 4) % 4);
          // LOS ACORDES (fase 3): el del tema en cada uno de los 8 compases que vienen, contra lo que la banda prevé y
          // contra las raíces por compás de lo que su bajo YA tiene escrito.
          const pasos = Number(window.STEPS) || 16;
          const ahora = Math.floor(Number(st.playbackStepCounter) / pasos);
          const delTema = (compas) => {
            const centro = Number(st.nextNoteTime) + (compas * pasos + pasos / 2 - Number(st.playbackStepCounter)) * paso;
            const indice = Math.floor((centro - tema.inicio) / (4 * tema.negra));
            return tema.raices[((indice % 4) + 4) % 4];
          };
          medida.previstos = 0; medida.previstosBien = 0; medida.bajo = 0; medida.bajoBien = 0;
          for (let compas = ahora + 1; compas <= ahora + 8; compas += 1) {
            const acorde = window.TocarEncima.acordePrevisto(compas);
            if (acorde) { medida.previstos += 1; if (acorde.raiz === delTema(compas)) medida.previstosBien += 1; }
          }
          for (const clip of (window.arrangementState && window.arrangementState.clips) || []) {
            if (!/(bass|sub|808)/i.test(String(clip.trackId || ''))) continue;
            const raices = window.midiClips && window.midiClips[clip.midiClipId] && window.midiClips[clip.midiClipId].__chordRootPerBar;
            if (!Array.isArray(raices)) continue;
            raices.forEach((raiz, indice) => {
              const compas = (Number(clip.startBar) || 0) + indice;
              if (compas <= ahora || compas > ahora + 8 || !Number.isFinite(Number(raiz))) return;
              medida.bajo += 1;
              if (((Math.round(raiz) % 12) + 12) % 12 === delTema(compas)) medida.bajoBien += 1;
            });
          }
        } else if (siguiendo && siguiendo.ultimaRejilla) {
          // Sin verdad: dónde cae la banda respecto a la última rejilla que la escucha ha medido.
          const rejilla = siguiendo.ultimaRejilla;
          const enNegras = (Number(st.playbackStepCounter) + (rejilla.uno - Number(st.nextNoteTime)) / paso) / 4;
          medida.desfaseMs = Math.round((enNegras - Math.round(enNegras)) * 4 * paso * 1000);
        }
        return medida;
      }));
    }
    const arranque = await pagina.evaluate(() => { clearInterval(window.__sondaDelArranque); return window.__arranqueDeLaVara; });
    let encajadaDesde = null;
    for (let indice = 0; indice < arranque.length && encajadaDesde === null; indice += 1) {
      const desde = arranque[indice].segundos;
      const tramo = arranque.filter((muestra) => muestra.segundos >= desde && muestra.segundos <= desde + 10);
      if (tramo.length > 30 && arranque[arranque.length - 1].segundos >= desde + 10 && tramo.every((muestra) => muestra.desfase !== null && Math.abs(muestra.desfase) < 25)) encajadaDesde = desde;
    }
    const conTempo = medidas.filter((medida) => medida.siguiendo);
    const bpms = conTempo.map((medida) => medida.bpm);
    const desfases = conTempo.map((medida) => medida.desfaseMs).filter(Number.isFinite);
    const media = (lista) => lista.reduce((suma, valor) => suma + valor, 0) / Math.max(1, lista.length);
    const vaiven = (lista) => (lista.length ? Math.max(...lista) - Math.min(...lista) : NaN);
    const resumen = {
      bpmMedio: Math.round(media(bpms) * 100) / 100,
      vaivenBpm: Math.round(vaiven(bpms) * 100) / 100,
      desfaseMedioMs: Math.round(media(desfases)),
      vaivenDesfaseMs: vaiven(desfases),
      serieDeDesfases: desfases.join(" "),
      unoEnSuSitio: medidas.filter((medida) => medida.unoEnSuSitio === true).length,
      medidas: conTempo.length,
      cambiosDeTono: Math.max(0, ...medidas.map((medida) => medida.cambiosDeTono || 0)),
      historiaDelTono: medidas.reduce((larga, medida) => (medida.historiaDelTono.length > larga.length ? medida.historiaDelTono : larga), []),
      // De la segunda mitad (ya hay ciclo): cuántos compases previstos y cuántos del bajo caen en el acorde del tema.
      acordes: medidas.slice(MEDIDAS / 2).reduce((suma, medida) => ({
        previstos: suma.previstos + (medida.previstos || 0), previstosBien: suma.previstosBien + (medida.previstosBien || 0),
        bajo: suma.bajo + (medida.bajo || 0), bajoBien: suma.bajoBien + (medida.bajoBien || 0),
      }), { previstos: 0, previstosBien: 0, bajo: 0, bajoBien: 0 }),
    };
    console.log(`\n  ${etiqueta}`);
    console.log(`    encajada desde: ${encajadaDesde === null ? 'nunca (10 s seguidos a < 25 ms)' : `${Math.round(encajadaDesde * 10) / 10} s de empezar a escuchar`}`);
    resumen.encajadaDesde = encajadaDesde;
    const ultimoGroove = medidas.length ? medidas[medidas.length - 1].groove : null;
    resumen.groove = ultimoGroove;
    if (medidas.length) console.log(`    medidas de fase descartadas por sospechosas: ${medidas[medidas.length - 1].descartadas} · sin pulso: ${medidas[medidas.length - 1].sinPulso} · tempo fijado: ${medidas.map((medida) => medida.tempoFijo || "—").join(" ")}`);
    if (ultimoGroove) console.log(`    balanceo: ${ultimoGroove.pasos ? `corchea ${ultimoGroove.corchea} · semicorcheas ${ultimoGroove.pasos.join(' ')}` : 'sin imponer'} tras ${ultimoGroove.medidas} medidas · hueco ${ultimoGroove.hueco ? `${ultimoGroove.hueco.db} dB a ${ultimoGroove.hueco.hz} Hz` : 'ninguno'}`);
    console.log(`    tempo de la banda: ${resumen.bpmMedio} (vaivén ${resumen.vaivenBpm}) · desfase ${resumen.desfaseMedioMs} ms (vaivén ${resumen.vaivenDesfaseMs} ms: ${resumen.serieDeDesfases})${preparar.verdad ? ` · el 1 en su sitio ${resumen.unoEnSuSitio}/${resumen.medidas}` : ''}`);
    console.log(`    cambios de tono${preparar.verdad ? ' (sin modulación tienen que ser 0)' : ''}: ${resumen.cambiosDeTono}${resumen.historiaDelTono.length ? ` (${resumen.historiaDelTono.join(' · ')})` : ''}`);
    if (preparar.verdad) console.log(`    acordes: previstos bien ${resumen.acordes.previstosBien}/${resumen.acordes.previstos} · bajo de la banda en la raíz del tema ${resumen.acordes.bajoBien}/${resumen.acordes.bajo}`);
    return resumen;
  } finally { await pagina.close(); }
}

// El «tema» sintético: clics (el 1 acentuado) y un bajo en La, por un MediaStream.
function temaSintetico(argumento) {
  // `argumento`: el tempo, o { bpm, swing } (10-28): con swing, un charles en la 2.ª corchea de cada pulso, a esa fracción.
  const bpm = typeof argumento === 'object' ? argumento.bpm : argumento;
  const swing = typeof argumento === 'object' ? argumento.swing : null;
  const contexto = window.audioCtx;
  const frecuencia = contexto.sampleRate;
  const buffer = contexto.createBuffer(1, frecuencia * 90, frecuencia);
  const datos = buffer.getChannelData(0);
  const negra = 60 / bpm;
  for (let golpe = 0; ; golpe += 1) {
    const instante = 0.2 + golpe * negra;
    if (instante * frecuencia >= datos.length - 3000) break;
    const fuerza = golpe % 4 === 0 ? 0.9 : 0.4;
    for (let i = 0; i < 1500; i += 1) datos[Math.round(instante * frecuencia) + i] += fuerza * Math.exp(-i / 250) * Math.sin(i * 0.35);
    if (swing) for (let i = 0; i < 800; i += 1) datos[Math.round((instante + swing * negra) * frecuencia) + i] += 0.3 * Math.exp(-i / 120) * (Math.random() * 2 - 1);
  }
  // Lam · Fa · Do · Sol, un compás cada uno (tríadas con armónicos y su bajo): la verdad de los acordes.
  const progresion = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const hercios = (nota) => 440 * Math.pow(2, (nota - 69) / 12);
  for (let compas = 0; ; compas += 1) {
    const desde = 0.2 + compas * 4 * negra;
    if ((desde + 4 * negra) * frecuencia >= datos.length) break;
    const notas = progresion[compas % 4];
    for (let i = Math.round(desde * frecuencia); i < Math.round((desde + 4 * negra) * frecuencia); i += 1) {
      let valor = 0.09 * Math.sin((2 * Math.PI * hercios(notas[0] - 12) * i) / frecuencia);
      for (const nota of notas) for (let armonico = 1; armonico <= 3; armonico += 1) valor += (0.05 / armonico) * Math.sin((2 * Math.PI * hercios(nota) * armonico * i) / frecuencia);
      datos[i] += valor;
    }
  }
  const destino = contexto.createMediaStreamDestination();
  const fuente = contexto.createBufferSource();
  fuente.buffer = buffer;
  fuente.connect(destino);
  const arranque = contexto.currentTime + 0.3;
  fuente.start(arranque);
  window.__temaDeLaVara = { inicio: arranque + 0.2, negra, raices: [9, 5, 0, 7] };
  window.TocarEncima.escucharFlujo(destino.stream);
}

// SECCIONES (--secciones): calma · subida · TODO · calma, 8 compases cada una a 120, dos vueltas. La fase de la banda
// tiene que ir detrás: break en la calma, build en la subida, peak en lo fuerte. En la pestaña solo hay lo oído, así
// que se compara con la sección de hace 4 compases (lo que tarda en oírse una frase). Control 08-10, apagado: la
// banda iba en break con el tema a tope.
const FASE_DE_LA_SECCION = { calma: ['break'], subida: ['build', 'groove'], todo: ['peak'] };
async function casoSecciones(navegador, puerto) {
  const pagina = await navegador.newPage();
  try {
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html?g=${GENERO}`, { waitUntil: 'networkidle2', timeout: 90000 });
    await esperar(4000);
    await pagina.evaluate(() => { document.getElementById('playBtn')?.click(); window.setAutoComposerEnabled?.(true); });
    await esperar(4000);
    await pagina.evaluate(() => {
      const contexto = window.audioCtx;
      const frecuencia = contexto.sampleRate;
      const compas = 2;
      const inicio = 0.3;
      const total = 64;
      const buffer = contexto.createBuffer(1, Math.ceil(frecuencia * (inicio + compas * total + 1)), frecuencia);
      const datos = buffer.getChannelData(0);
      const golpe = (instante, fuerza, giro, largo) => {
        for (let i = 0; i < largo; i += 1) { const indice = Math.round(instante * frecuencia) + i; if (indice < datos.length) datos[indice] += fuerza * Math.exp(-i / (largo / 5)) * Math.sin(i * giro); }
      };
      for (let numero = 0; numero < total; numero += 1) {
        const desde = inicio + numero * compas;
        const seccion = Math.floor(numero / 8) % 4;
        for (let i = Math.round(desde * frecuencia); i < Math.round((desde + compas) * frecuencia); i += 1) datos[i] += 0.05 * Math.sin((2 * Math.PI * 220 * i) / frecuencia);
        for (let negra = 0; negra < 4; negra += 1) {
          const instante = desde + negra * 0.5;
          if ((seccion === 0 || seccion === 3) && negra === 0) golpe(instante, 0.15, 0.3, 1500);
          if (seccion === 1) golpe(instante, 0.2 + 0.6 * ((numero % 8) / 8), 0.25, 2000);
          if (seccion === 2) { golpe(instante, 0.9, 0.25, 2000); if (negra % 2) golpe(instante, 0.5, 1.7, 1200); golpe(instante, 0.25, 2.5, 400); golpe(instante + 0.25, 0.25, 2.5, 400); }
        }
      }
      const destino = contexto.createMediaStreamDestination();
      const fuente = contexto.createBufferSource();
      fuente.buffer = buffer;
      fuente.connect(destino);
      const arranque = contexto.currentTime + 0.3;
      fuente.start(arranque);
      window.__seccionesDeLaVara = { inicio: arranque + inicio, compas, nombres: ['calma', 'subida', 'todo', 'calma'] };
      window.TocarEncima.escucharFlujo(destino.stream);
    });
    // CON CADA RETRASO (10-28): antes se comparaba solo con la sección de hace 4 compases (lo que tardaba la pestaña); desde
    // que la banda reacciona al golpe de energía y se adelanta a la frontera, eso castigaba llegar a tiempo. Se puntúa con
    // retrasos de 0 a 4 compases y se da el mejor: cuanto MENOR el retraso que gana, antes llega la banda.
    const RETRASOS = [0, 1, 2, 3, 4];
    const bienPorRetraso = RETRASOS.map(() => 0);
    let contadas = 0;
    for (let indice = 0; indice < 52; indice += 1) {
      await esperar(indice === 0 ? 16000 : 2000);
      const medida = await pagina.evaluate(() => {
        const tema = window.__seccionesDeLaVara;
        return { compas: Math.floor((window.audioCtx.currentTime - tema.inicio) / tema.compas), fase: window.state.autoComposerMacroPhase, nombres: tema.nombres };
      });
      if (medida.compas < 4 || indice < 12) continue;   // la primera vuelta aún llena el rango del tema
      contadas += 1;
      RETRASOS.forEach((retraso, posicion) => {
        const seccion = medida.nombres[Math.floor((medida.compas - retraso) / 8) % 4];
        if (FASE_DE_LA_SECCION[seccion].includes(medida.fase)) bienPorRetraso[posicion] += 1;
      });
    }
    const bien = Math.max(...bienPorRetraso);
    console.log(`\n  secciones (pestaña, ${GENERO})\n    la fase de la banda sigue la sección del tema: ${RETRASOS.map((retraso, posicion) => `${retraso} compases de retraso ${bienPorRetraso[posicion]}/${contadas}`).join(' · ')}`);
    return contadas ? bien / contadas : 0;
  } finally { await pagina.close(); }
}

// MODULA: el sintético con un tono arriba desde el compás 24. Cada 4 s, la tonalidad de la banda (tónica + transporte, y
// si su escala es menor) contra la del tema en ese momento. La casa de las notas (la mayor relativa) es lo que cuenta.
async function casoModula(navegador, puerto, apagado) {
  const pagina = await navegador.newPage();
  try {
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html?g=${GENERO}`, { waitUntil: 'networkidle2', timeout: 90000 });
    await esperar(4000);
    await pagina.evaluate((sinModular) => {
      if (sinModular) window.TOCAR_ENCIMA_MODULA = false;
      document.getElementById('playBtn')?.click(); window.setAutoComposerEnabled?.(true);
    }, apagado);
    await esperar(4000);
    await pagina.evaluate((bpm) => {
      const contexto = window.audioCtx;
      const frecuencia = contexto.sampleRate;
      const negra = 60 / bpm;
      const compasDelCambio = 24;
      const compases = 52;
      const buffer = contexto.createBuffer(1, Math.ceil(frecuencia * (0.3 + compases * 4 * negra)), frecuencia);
      const datos = buffer.getChannelData(0);
      const hercios = (nota) => 440 * Math.pow(2, (nota - 69) / 12);
      const progresion = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
      for (let compas = 0; compas < compases; compas += 1) {
        const desde = 0.2 + compas * 4 * negra;
        const salto = compas >= compasDelCambio ? 2 : 0;
        for (let golpe = 0; golpe < 4; golpe += 1) {
          const inicio = Math.round((desde + golpe * negra) * frecuencia);
          for (let i = 0; i < 1500 && inicio + i < datos.length; i += 1) datos[inicio + i] += (golpe ? 0.4 : 0.9) * Math.exp(-i / 250) * Math.sin(i * 0.35);
        }
        const notas = progresion[compas % 4].map((nota) => nota + salto);
        for (let i = Math.round(desde * frecuencia); i < Math.min(datos.length, Math.round((desde + 4 * negra) * frecuencia)); i += 1) {
          let valor = 0.09 * Math.sin((2 * Math.PI * hercios(notas[0] - 12) * i) / frecuencia);
          for (const nota of notas) for (let armonico = 1; armonico <= 3; armonico += 1) valor += (0.05 / armonico) * Math.sin((2 * Math.PI * hercios(nota) * armonico * i) / frecuencia);
          datos[i] += valor;
        }
      }
      const destino = contexto.createMediaStreamDestination();
      const fuente = contexto.createBufferSource();
      fuente.buffer = buffer;
      fuente.connect(destino);
      const arranque = contexto.currentTime + 0.3;
      fuente.start(arranque);
      window.__modulaDeLaVara = { cambio: arranque + 0.2 + compasDelCambio * 4 * negra };
      window.TocarEncima.escucharFlujo(destino.stream);
    }, BPM_DEL_TEMA);
    const medidas = [];
    for (let indice = 0; indice < 26; indice += 1) {
      await esperar(indice === 0 ? 16000 : 4000);
      medidas.push(await pagina.evaluate(() => {
        const st = window.state;
        const menor = /minor|aeolian|dorian|phrygian|harmonic|melodic|arabic|hijaz|blues|locrian/i.test(String(st.autoComposerScale || ''));
        const tonica = (((Math.round(Number(st.autoComposerPhraseRoot) + (Number(st.autoComposerKeyShift) || 0)) % 12) + 12) % 12);
        return { trasElCambio: window.audioCtx.currentTime - window.__modulaDeLaVara.cambio, casa: menor ? (tonica + 3) % 12 : tonica, escala: st.autoComposerScale };
      }));
    }
    // Antes: Lam = casa Do (0). Después: Sim = casa Re (2). Se mira antes del cambio y a partir de 30 s después.
    const antes = medidas.filter((medida) => medida.trasElCambio < -4);
    const despues = medidas.filter((medida) => medida.trasElCambio > 30);
    const antesBien = antes.filter((medida) => medida.casa === 0).length;
    const despuesNuevo = despues.filter((medida) => medida.casa === 2).length;
    const primeraVezNueva = medidas.find((medida) => medida.trasElCambio > 0 && medida.casa === 2);
    console.log(`
  modula (${apagado ? 'CONTROL, sin seguir el cambio' : 'sigue el cambio'}, ${GENERO})`);
    console.log(`    antes del cambio, en La menor: ${antesBien}/${antes.length} · 30 s después, en Si menor: ${despuesNuevo}/${despues.length}${primeraVezNueva ? ` · cambió a los ${Math.round(primeraVezNueva.trasElCambio)} s` : ''}`);
    return { antes: antes.length ? antesBien / antes.length : 0, despues: despues.length ? despuesNuevo / despues.length : 0 };
  } finally { await pagina.close(); }
}

// Un tema de verdad, descifrado en la página y por un MediaStream (sin verdad de golpes).
async function temaReal(ruta) {
  const contexto = window.audioCtx;
  const buffer = await contexto.decodeAudioData(await (await fetch(ruta)).arrayBuffer());
  const destino = contexto.createMediaStreamDestination();
  const fuente = contexto.createBufferSource();
  fuente.buffer = buffer;
  fuente.connect(destino);
  fuente.start(contexto.currentTime + 0.3);
  window.__temaDeLaVara = null;
  window.TocarEncima.escucharFlujo(destino.stream);
}

// RELEVO: el tema real por un MediaStream; la verdad (¿trae graves este segundo?) se mide en la página sobre el mismo
// buffer con OidoDelTema.gravesDe, con los umbrales de tocar-encima-acompana.js (−8 trae, −11 suelta).
async function casoRelevo(navegador, puerto, rutaServida, apagado) {
  const pagina = await navegador.newPage();
  pagina.on('pageerror', (error) => console.log('  [página]', error.message));
  try {
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html?g=${GENERO}`, { waitUntil: 'networkidle2', timeout: 90000 });
    await esperar(4000);
    await pagina.evaluate((sinRelevo) => {
      if (sinRelevo) window.TOCAR_ENCIMA_RELEVO = false;
      window.TocarEncima.acompanamiento.elegirModo('falta');
      document.getElementById('playBtn')?.click(); window.setAutoComposerEnabled?.(true);
    }, apagado);
    await esperar(4000);
    const duracion = await pagina.evaluate(async (ruta) => {
      const contexto = window.audioCtx;
      const buffer = await contexto.decodeAudioData(await (await fetch(ruta)).arrayBuffer());
      const destino = contexto.createMediaStreamDestination();
      const fuente = contexto.createBufferSource();
      fuente.buffer = buffer;
      fuente.connect(destino);
      const arranque = contexto.currentTime + 0.3;
      fuente.start(arranque);
      window.__relevoDeLaVara = { arranque, datos: buffer.getChannelData(0), frecuencia: buffer.sampleRate };
      window.TocarEncima.escucharFlujo(destino.stream);
      return buffer.duration;
    }, rutaServida);
    await esperar(14000);
    const filas = [];
    for (let segundo = 14; segundo < Math.min(duracion, 90) - 1; segundo += 1) {
      filas.push(await pagina.evaluate(() => {
        const tema = window.__relevoDeLaVara;
        const ahora = window.audioCtx.currentTime - tema.arranque;
        const proporcion = (desde) => {
          const inicio = Math.max(0, Math.round(desde * tema.frecuencia));
          const medida = window.OidoDelTema.gravesDe(tema.datos.subarray(inicio, inicio + tema.frecuencia), tema.frecuencia);
          return medida && medida.nivelDb > -55 ? medida.proporcionDb : -99;
        };
        const canal = window.state.channels && window.state.channels.kick;
        return { ahora, graves: proporcion(ahora - 1), gravesAntes: proporcion(ahora - 2), bomboDeLaBanda: Boolean(canal && !canal.muted) };
      }));
      await esperar(1000);
    }
    let choques = 0; let conGraves = 0; let relleno = 0; let enBreak = 0; let segundosSinGraves = 0;
    const linea = [];
    for (const fila of filas) {
      segundosSinGraves = fila.graves < -11 ? segundosSinGraves + 1 : 0;
      if (fila.graves >= -8 && fila.gravesAntes >= -8) { conGraves += 1; if (fila.bomboDeLaBanda) choques += 1; }
      if (segundosSinGraves >= 5) { enBreak += 1; if (fila.bomboDeLaBanda) relleno += 1; }
      linea.push(fila.bomboDeLaBanda ? (fila.graves >= -8 ? 'X' : 'B') : (fila.graves >= -8 ? '·' : '_'));
    }
    console.log(`\n  relevo (${apagado ? 'CONTROL, sin relevo' : 'lo que falta'}, ${GENERO})
    segundo a segundo (· tema con graves · _ tema sin graves · B la banda pone el bombo · X choque): ${linea.join('')}
    choques (el tema con graves y el bombo de la banda abierto): ${choques}/${conGraves}
    relleno (break de ≥ 5 s y el bombo de la banda sonando): ${relleno}/${enBreak}`);
    return { choques, conGraves, relleno, enBreak };
  } finally { await pagina.close(); }
}

(async () => {
  const servidor = await levantarServidor();
  const puerto = servidor.address().port;
  const navegador = await puppeteer.launch({ executablePath: RUTA_DE_CHROME, headless: 'new', protocolTimeout: 0,
    defaultViewport: { width: 1440, height: 900 }, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  let fallos = 0;
  try {
    console.log(`ENCAJE · banda en ${GENERO}`);
    const sintetico = await caso(navegador, puerto, `sintético a ${BPM_DEL_TEMA} BPM`, { codigo: temaSintetico, argumento: BPM_DEL_TEMA, verdad: true });
    // EL BALANCEO (--swing=0.667, 10-28): un tema en shuffle; la banda tiene que acabar con la 2.ª corchea donde la del tema
    // (±0,03), y el recto de arriba, recto (el control).
    if (sintetico.groove && sintetico.groove.pasos && Math.abs(sintetico.groove.corchea - 0.5) > 0.03) fallos += 1;
    const swingDelTema = Number(valorDeArgumento('swing', 'NaN'));
    if (Number.isFinite(swingDelTema)) {
      const conSwing = await caso(navegador, puerto, `sintético en shuffle (${swingDelTema}) a ${BPM_DEL_TEMA} BPM`, { codigo: temaSintetico, argumento: { bpm: BPM_DEL_TEMA, swing: swingDelTema }, verdad: true });
      if (!conSwing.groove || !conSwing.groove.pasos || Math.abs(conSwing.groove.corchea - swingDelTema) > 0.03 || Math.abs(conSwing.desfaseMedioMs) > DESFASE_TOLERADO_MS) fallos += 1;
    }
    if (Math.abs(sintetico.bpmMedio - BPM_DEL_TEMA) > 0.1 || sintetico.vaivenBpm > 0.2 || Math.abs(sintetico.desfaseMedioMs) > DESFASE_TOLERADO_MS
      || sintetico.vaivenDesfaseMs > DESFASE_TOLERADO_MS || sintetico.unoEnSuSitio < sintetico.medidas) fallos += 1;
    const { acordes } = sintetico;
    if (!acordes.previstos || acordes.previstosBien / acordes.previstos < 0.9 || !acordes.bajo || acordes.bajoBien / acordes.bajo < 0.8) fallos += 1;
    if (sintetico.cambiosDeTono > 0) fallos += 1;
    if (process.argv.includes('--secciones') && (await casoSecciones(navegador, puerto)) < 0.7) fallos += 1;
    if (process.argv.includes('--modula')) {
      const sigue = await casoModula(navegador, puerto, false);
      const control = await casoModula(navegador, puerto, true);
      if (sigue.antes < 0.8 || sigue.despues < 0.8) fallos += 1;
      if (control.despues > 0.2) { fallos += 1; console.log('    ✗ el control también cambió: la vara no mide el vigilante'); }
    }
    const argumentoDelRelevo = process.argv.find((argumento) => argumento === '--relevo' || argumento.startsWith('--relevo='));
    if (argumentoDelRelevo) {
      const original = argumentoDelRelevo.includes('=') ? argumentoDelRelevo.slice('--relevo='.length)
        : path.join(__dirname, '..', '..', 'referencias', 'techhouse', 'fisher-losing-it.wav');
      const copia = path.join(__dirname, '..', '..', 'reportes', 'oido', 'relevo-de-la-vara' + path.extname(original));
      fs.mkdirSync(path.dirname(copia), { recursive: true });
      fs.copyFileSync(original, copia);
      try {
        const sigue = await casoRelevo(navegador, puerto, '/reportes/oido/' + path.basename(copia), false);
        const control = await casoRelevo(navegador, puerto, '/reportes/oido/' + path.basename(copia), true);
        if (sigue.choques > Math.max(2, 0.05 * sigue.conGraves) || !sigue.enBreak || sigue.relleno / sigue.enBreak < 0.8) fallos += 1;
        if (control.relleno > 0) { fallos += 1; console.log('    ✗ el control también rellenó: la vara no mide el relevo'); }
      } finally { fs.unlinkSync(copia); }
    }
    if (TEMA_REAL) {
      // El servidor de la vara sirve el repo: el tema se copia a una ruta temporal bajo reportes/.
      const copia = path.join(__dirname, '..', '..', 'reportes', 'oido', 'tema-de-la-vara' + path.extname(TEMA_REAL));
      fs.mkdirSync(path.dirname(copia), { recursive: true });
      fs.copyFileSync(TEMA_REAL, copia);
      const real = await caso(navegador, puerto, `real: ${path.basename(TEMA_REAL)}`, { codigo: temaReal, argumento: '/reportes/oido/' + path.basename(copia), verdad: false });
      fs.unlinkSync(copia);
      if (real.vaivenBpm > 0.5 || real.vaivenDesfaseMs > 2 * DESFASE_TOLERADO_MS) fallos += 1;
    }
  } finally {
    await navegador.close();
    servidor.close();
  }
  console.log(fallos ? `\n  ✗ ${fallos} caso(s) sin encajar\n` : '\n  ✓ la banda se queda encajada\n');
  process.exit(fallos ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
