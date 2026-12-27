/**
 * EDUCACIÓN — lo común a anatomia.html, oido.html y clase.html (2026-09-25).
 * ============================================================================
 * El material lo genera scripts/build/render-anatomia.js (canciones por grupos con lo que el motor
 * sabe de ellas) y scripts/build/render-previas-apps.js (previas con tempo y escala). Aquí vive el
 * VOCABULARIO: el motor habla en claves internas (phrygian, peak, bass-electric) y un alumno tiene
 * que leer "frigio", "clímax", "bajo eléctrico".
 *
 * Namespace de estas páginas: window.EducacionComun.
 */
(function () {
  'use strict';

  const NOMBRES_DE_ESCALA = {
    major: 'mayor', minor: 'menor', aeolian: 'menor (eólico)', dorian: 'dórico', phrygian: 'frigio',
    lydian: 'lidio', mixolydian: 'mixolidio', locrian: 'locrio', harmonicMinor: 'menor armónica',
    melodicMinor: 'menor melódica', phrygianDominant: 'frigio dominante (andaluz)', blues: 'blues',
    pentatonic: 'pentatónica', majorPentatonic: 'pentatónica mayor', minorPentatonic: 'pentatónica menor',
  };
  // Carácter para el oído: lo que un principiante puede reconocer sin nombrar el modo.
  const CARACTER_DE_ESCALA = {
    major: 'mayor', lydian: 'mayor', mixolydian: 'mayor', majorPentatonic: 'mayor', pentatonic: 'mayor',
    minor: 'menor', aeolian: 'menor', dorian: 'menor', phrygian: 'menor', locrian: 'menor',
    harmonicMinor: 'menor', melodicMinor: 'menor', phrygianDominant: 'menor', minorPentatonic: 'menor', blues: 'menor',
  };
  const NOMBRES_DE_FASE = {
    intro: 'Intro', groove: 'Desarrollo', build: 'Subida', peak: 'Clímax', drop: 'Clímax', break: 'Respiro',
    breakdown: 'Respiro', outro: 'Final', verse: 'Estrofa', chorus: 'Estribillo', bridge: 'Puente', solo: 'Solo',
  };
  const NOMBRES_DE_NOTA = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
  const NOMBRES_DE_INSTRUMENTO = {
    'bass-electric': 'bajo eléctrico', 'upright-bass': 'contrabajo', sub: 'bajo sintetizado', 'bass-808': 'bajo 808',
    'guitar-electric': 'guitarra eléctrica', 'guitar-electric-clean': 'guitarra eléctrica limpia',
    'guitar-electric-jazz': 'guitarra de jazz', 'guitar-flamenca': 'guitarra flamenca', 'guitar-spanish': 'guitarra española',
    'guitar-classical': 'guitarra clásica', 'guitar-kar-steel': 'guitarra acústica', rhodes: 'piano Rhodes',
    'fm-piano': 'piano eléctrico FM', 'fm-epiano': 'piano eléctrico FM', organ: 'órgano', 'piano-acoustic': 'piano',
    'piano-iowa': 'piano', sax: 'saxofón', trumpet: 'trompeta', flute: 'flauta', 'transverse-flute': 'flauta travesera',
    'strings-ensemble': 'cuerdas', violin: 'violín', cello: 'violonchelo', accordion: 'acordeón', pad: 'pad sintetizado',
    pluck: 'sinte pulsado', 'wt-pluck': 'sinte pulsado', supersaw: 'supersaw', acid: 'sinte ácido', lead: 'sinte solista',
    vibraphone: 'vibráfono', clarinet: 'clarinete', kalimba: 'kalimba', 'drums-acoustic': 'batería acústica',
  };

  const NOMBRES_DE_ESTILO = {
    house: 'House', deephouse: 'Deep house', techno: 'Techno', trance: 'Trance', synthwave: 'Synthwave',
    drumandbass: 'Drum and bass', dubstep: 'Dubstep', hiphop: 'Hip hop', trap: 'Trap', reggaeton: 'Reguetón',
    rock: 'Rock', punk: 'Punk', metal: 'Metal', pop: 'Pop', jazz: 'Jazz', blues: 'Blues', soul: 'Soul', funk: 'Funk',
    bossanova: 'Bossa nova', salsa: 'Salsa', reggae: 'Reggae', flamenco: 'Flamenco', celtic: 'Atlántica', balkan: 'Balcánica',
    arabic: 'Árabe', indian: 'India', classical: 'Clásica', orchestral: 'Orquestal', cinematic: 'Banda sonora',
    ambient: 'Ambient', chillout: 'Chill out', lofi: 'Lo-fi', ingravidez: 'Ambient para dormir', sueno: 'Ambient para dormir',
  };
  function nombreDeEstilo(clave) { return NOMBRES_DE_ESTILO[clave] || String(clave || ''); }

  function nombreDeEscala(clave) { return NOMBRES_DE_ESCALA[clave] || String(clave || '—'); }
  function caracterDeEscala(clave) { return CARACTER_DE_ESCALA[clave] || null; }
  function nombreDeFase(compas) {
    if (!compas) return '';
    return NOMBRES_DE_FASE[compas.seccion] || NOMBRES_DE_FASE[compas.fase] || String(compas.seccion || compas.fase || '');
  }
  function nombreDeNota(midi) {
    return Number.isFinite(midi) ? NOMBRES_DE_NOTA[((Math.round(midi) % 12) + 12) % 12] : '—';
  }
  function nombreDeInstrumento(clave) {
    return NOMBRES_DE_INSTRUMENTO[clave] || String(clave || '').replace(/-/g, ' ');
  }
  function ritmoDelTempo(bpm) {
    if (!bpm) return null;
    if (bpm < 90) return 'lento';
    if (bpm <= 125) return 'medio';
    return 'rápido';
  }

  /** Tramos de la canción: compases seguidos con el mismo nombre de sección, con sus segundos. */
  function tramosDeLaCancion(ficha) {
    const tramos = [];
    (ficha.compases || []).forEach((compas, indice) => {
      const nombre = nombreDeFase(compas);
      const final = (ficha.compases[indice + 1] && ficha.compases[indice + 1].segundo) || ficha.segundos;
      const ultimo = tramos[tramos.length - 1];
      if (ultimo && ultimo.nombre === nombre) { ultimo.hasta = final; ultimo.ultimoCompas = compas.numero; }
      else tramos.push({ nombre, desde: compas.segundo, hasta: final, primerCompas: compas.numero, ultimoCompas: compas.numero });
    });
    return tramos;
  }

  function cargarJson(ruta) {
    return fetch(ruta, { cache: 'no-cache' }).then((respuesta) => {
      if (!respuesta.ok) throw new Error(ruta + ': ' + respuesta.status);
      return respuesta.json();
    });
  }
  /** Previas del directorio (20 s por estilo, con tempo y escala si se generaron con ellos). */
  function cargarPrevias() {
    return cargarJson('assets/previas/index.json').then((indice) => (indice.previas || []));
  }
  function cargarCanciones() {
    return cargarJson('assets/educacion/index.json').then((indice) => Promise.all(
      (indice.canciones || []).map((cancion) => cargarJson(`assets/educacion/${cancion.clave}/cancion.json`)),
    ));
  }

  function formatoDeTiempo(segundos) {
    const total = Math.max(0, Math.floor(segundos));
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
  }

  window.EducacionComun = {
    nombreDeEstilo, cargarPrevias, nombreDeEscala, caracterDeEscala, nombreDeFase, nombreDeNota, nombreDeInstrumento, ritmoDelTempo,
    tramosDeLaCancion, cargarJson, cargarCanciones, formatoDeTiempo,
  };
})();
