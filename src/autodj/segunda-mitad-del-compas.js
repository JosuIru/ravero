/**
 * LA SEGUNDA MITAD DEL COMPÁS — cuando la armonía cambia a mitad de compás, la banda entera cambia con ella (2026-11-22).
 * ================================================================================================
 * Medido contra 878 canciones de pop reales (POP909, acordes anotados): el 46 % de sus compases (mediana; p10 9 %) lleva
 * DOS acordes. En Ravero, 0 % en 44 de los 45 géneros de la caché: solo jazz, cuyo piano (comping-de-clip) y cuyo bajo
 * que camina (bass-line-generator) leen la raíz de la segunda mitad. La gramática ya sabe colgar ese acorde de la
 * progresión (`segundaMitad`) y refresh-managed-clip-midi ya lo reparte a todos los clips de banda
 * (`__chordRootSegundaMitad`); lo que faltaba era quién lo tocara fuera de jazz. En vez de enseñar a cada escritor
 * (skank, chank, rasgueo, piano a dos manos, colchones, veinte bajos…), UNA pasada en la cadena de acabado:
 *
 *   En cada compás con segundo acorde, lo que la pista toca desde el paso 8 se TRANSPORTA AL ACORDE NUEVO POR SU FUNCIÓN
 *   (raíz a raíz, quinta a quinta, tercera a la tercera que la escala le da al acorde nuevo): el dibujo y el ritmo de la
 *   pista no cambian y el unísono de bajo y guitarra se conserva. La nota tenida que cruza la mitad se parte ahí y su
 *   segunda parte cambia igual: es el cambio de acorde del colchón.
 *
 * Solo pistas de armonía y bajo; la voz no se toca (canta sobre el cambio, como en cualquier canción). Jazz queda fuera:
 * sus escritores ya lo hacen. Cada nota movida lleva `__segundaMitad` para no moverla dos veces si el clip se conserva.
 * `SegundaMitadDelCompas.apagado = true` lo quita (para medir A/B en el arnés; no es una preferencia de usuario).
 */
(function () {
  'use strict';

  const PASOS_POR_COMPAS = 16;
  const MITAD = 8;
  const PISTAS = /^(chords|keys|guitar_rhythm|guitar_rhythm2|pad|synth_pad|strings|brass|organ|arp|synth_stab|bass|bass_synth)$/;
  const GENEROS_QUE_YA_LO_TOCAN = /^(jazz)$/;

  const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;

  // La escala heptatónica en la que viven los acordes, como clases de altura absolutas y en orden desde la tónica.
  function escalaDeLosAcordes() {
    const st = window.state || {};
    let intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    // Blues y pentatónicas son la escala con la que se canta; los acordes viven en su heptatónica madre.
    if (!Array.isArray(intervalos) || intervalos.length < 7) {
      const vivos = typeof window.getLiveScaleDegrees === 'function' ? window.getLiveScaleDegrees() : null;
      const semitonos = vivos && Array.isArray(vivos.semis) ? vivos.semis : (intervalos || []);
      const esMenor = semitonos.includes(3) && !semitonos.includes(4);
      intervalos = esMenor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    }
    // La tónica de los acordes es la de la frase MÁS el desplazamiento de tono de la canción (como refresh-managed-clip-midi).
    const tonica = clase((Number(st.autoComposerPhraseRoot) || 60) + (Number(st.autoComposerKeyShift) || 0));
    return [...new Set(intervalos.map((intervalo) => clase(tonica + Number(intervalo))))].slice(0, 7);
  }

  // Lleva una nota del acorde A a su equivalente en el acorde B POR SU FUNCIÓN, no por grados de la escala (primera
  // versión, medida en pop 3: La mixolidio con el Mi tocado MAYOR; su Sol# no está en la escala y el transporte por grados lo
  // movía en cromático: Mi·Fa# salía Fa# MAYOR). La raíz va a la raíz y la quinta a la quinta; la tercera, a la tercera
  // que la escala le da al acorde nuevo (mayor si la tiene, menor si no); la séptima, igual. Lo demás (novenas, notas de
  // paso) no se mueve: ya es de la escala y la nota de aproximación del bajo apunta al compás siguiente, no a este acorde.
  function transportar(altura, raizA, raizB, escala) {
    const enEscala = (nota) => escala.includes(clase(nota));
    let distancia = ((clase(raizB) - clase(raizA)) % 12 + 12) % 12;
    if (distancia > 6) distancia -= 12;
    const funcion = ((clase(altura) - clase(raizA)) % 12 + 12) % 12;
    if (funcion === 0 || funcion === 7) return altura + distancia;
    const laQueTieneLaEscala = (opciones) => opciones.find((intervalo) => enEscala(raizB + intervalo));
    if (funcion === 3 || funcion === 4) { const tercera = laQueTieneLaEscala([4, 3]); return altura + distancia + ((tercera === undefined ? funcion : tercera) - funcion); }
    if (funcion === 10 || funcion === 11) { const septima = laQueTieneLaEscala([10, 11]); return altura + distancia + ((septima === undefined ? funcion : septima) - funcion); }
    // Lo que no es nota del acorde (la nota de paso del bajo hacia el compás siguiente, una novena) se queda donde está.
    return altura;
  }

  function aplicar(clip) {
    if (SegundaMitadDelCompas.apagado === true || !clip) return false;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!PISTAS.test(pista)) return false;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (GENEROS_QUE_YA_LO_TOCAN.test(genero)) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    const segundas = midiClip.__chordRootSegundaMitad;
    const primeras = midiClip.__chordRootPerBar || clip.__chordRootPerBar;
    if (!Array.isArray(segundas) || !Array.isArray(primeras) || !segundas.some((raiz) => raiz !== null && raiz !== undefined && Number.isFinite(Number(raiz)))) return false;
    const escala = escalaDeLosAcordes();
    const crearNota = (altura, paso, duracion, fuerza) => (typeof window.createMidiNote === 'function'
      ? window.createMidiNote(altura, paso, duracion, fuerza) : { pitch: altura, startStep: paso, durationSteps: duracion, velocity: fuerza });
    let movidas = 0;
    const nuevas = [];
    for (const nota of midiClip.notes) {
      if (!nota || nota.__segundaMitad || !Number.isFinite(Number(nota.pitch))) continue;
      const inicio = Math.round(Number(nota.startStep) || 0);
      const compas = Math.floor(inicio / PASOS_POR_COMPAS);
      // OJO: el compás sin segundo acorde trae null, y Number(null) es 0 —un Do—: se mira el valor crudo.
      const crudaB = segundas[compas];
      const crudaA = primeras[Math.min(compas, primeras.length - 1)];
      if (crudaB === null || crudaB === undefined || crudaA === null || crudaA === undefined) continue;
      const raizB = Number(crudaB);
      const raizA = Number(crudaA);
      if (!Number.isFinite(raizB) || !Number.isFinite(raizA) || clase(raizA) === clase(raizB)) continue;
      const pasoEnElCompas = inicio - compas * PASOS_POR_COMPAS;
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      if (pasoEnElCompas >= MITAD) {
        nota.pitch = transportar(Number(nota.pitch), raizA, raizB, escala);
        nota.__segundaMitad = true;
        movidas += 1;
      } else if (pasoEnElCompas + duracion > MITAD + 1) {
        // La tenida que cruza la mitad se parte: la segunda parte es el acorde nuevo (si ya es nota común, se queda entera).
        const destino = transportar(Number(nota.pitch), raizA, raizB, escala);
        if (destino === Number(nota.pitch)) continue;
        const resto = Math.min(duracion - (MITAD - pasoEnElCompas), PASOS_POR_COMPAS - MITAD);
        nota.durationSteps = MITAD - pasoEnElCompas;
        const segunda = crearNota(destino, compas * PASOS_POR_COMPAS + MITAD, Math.max(1, resto), Math.max(1, Math.round((Number(nota.velocity) || 80) * 0.92)));
        segunda.__segundaMitad = true;
        nuevas.push(segunda);
        // La tenida de varios compases sigue con su nota al empezar el compás siguiente (medido: un La de 32 pasos se quedaba en 16).
        const sobrante = duracion - (PASOS_POR_COMPAS - pasoEnElCompas);
        if (sobrante > 0) {
          const vuelta = crearNota(Number(nota.pitch), (compas + 1) * PASOS_POR_COMPAS, sobrante, Math.max(1, Math.round((Number(nota.velocity) || 80) * 0.92)));
          vuelta.__segundaMitad = true;   // ya está partida: no se vuelve a mirar
          nuevas.push(vuelta);
        }
        movidas += 1;
      }
    }
    if (!movidas) return false;
    if (nuevas.length) midiClip.notes.push(...nuevas);
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // cambia la marca sin leer el reloj (el compositor no lo toca)
    return true;
  }

  const SegundaMitadDelCompas = { aplicar, apagado: false };
  window.SegundaMitadDelCompas = SegundaMitadDelCompas;
})();
