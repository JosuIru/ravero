/**
 * BajoOrigenYModo — el sello de ORIGEN de cada nota del bajo y su ajuste al modo.
 * ============================================================================
 * Nació el 2026-09-07 dentro de bass-line-generator.js (pedido del usuario tras el bajo de
 * asiandub al 23-28 % fuera) y salió a módulo propio por el guardián de tamaño. Qué hace:
 *   · `sellar`: firma cada nota del compás con su origen (raiz / quinta / tercera / pedal /
 *     aprox / otra) usando lo que el bucle del generador ya sabe: la raíz del acorde, la raíz
 *     con pedal y la siguiente. La ficha lo imprime como `44~quinta` y el panel como
 *     `46~aprox@214`: fue lo que destapó, en cuatro pasadas, que las notas fuera eran la
 *     quinta fija (raíz+7 sobre el ii disminuido), la b7 del dub, las dead notes y las
 *     aproximaciones cromáticas — cada una a su turno.
 *   · En escalas con SEMITONOS PROPIOS (árabe, frigio, menor armónica, hijaz…) ajusta esas
 *     alturas al grado más cercano, firmando '-diatonica'. En mayor y menor natural NO toca
 *     nada: la b7 del funk y la blue note son idioma (el golden del bajo cambiaba 18/48 casos)…
 *   · …salvo la nota LARGA de fuera en los géneros de armonía diatónica (notaLargaEnLaEscala, 11-10).
 * Knob: window.BAJO_QUINTA_DIATONICA — true = todos los géneros, false = apagado.
 */
(function () {
  'use strict';

  /**
   * ¿Vive la canción en una escala con semitonos característicos (árabe, frigio, menor armónica,
   * hijaz…)? Ahí la tercera, la quinta o la séptima "de idioma" (b7 del dub, blue note del funk)
   * chocan con el semitono de la escala; en mayor y menor natural son color y se respetan.
   */
  function escalaConSemitonosPropios() {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const escala = String((window.state || {}).autoComposerScale || '').toLowerCase();
    return /^(asiandub|arabic|indian|flamenco|balkan|balkanbeats|gypsyswing)$/.test(genero)
      || /(phrygian|harmonicminor|arabic|hijaz|maqam|doubleharmonic|hungarian)/.test(escala);
  }

  /**
   * Firma el ORIGEN de cada nota del compás (raiz / quinta / tercera / pedal / aprox / otra) y
   * ajusta a la escala viva las alturas del acorde o del idioma que se salgan de ella.
   * Extraído del bucle principal (2026-09-07): el guardián de tamaño de función lo pidió.
   */
  function sellar(delCompas, raizDelAcorde, raizCompas, raizSiguiente, plegar) {
  // ORIGEN SELLADO POR NOTA (2026-09-07, pedido del usuario tras el bajo de asiandub al
  // 23-28 % fuera): la ficha decía CUÁNTAS notas salían fuera y frente a qué raíz, pero no
  // QUÉ ERAN. Aquí el bucle sabe la raíz del acorde, la raíz con pedal y la siguiente, así
  // que cada nota queda firmada: raiz / quinta / tercera / octava (=raíz) / pedal /
  // aprox (a un semitono de la raíz actual o de la siguiente) / otra. Las que añaden
  // después las variaciones (dead notes, empuje del uno) quedan como 'post'.
  const pc = (v) => (((Math.round(Number(v)) % 12) + 12) % 12);
  const pcAcorde = pc(raizDelAcorde); const pcPedal = pc(raizCompas); const pcQuinta = pc(raizDelAcorde + 7);
  const pcSig = Number.isFinite(raizSiguiente) ? pc(raizSiguiente) : null;
  const distPc = (a, b) => Math.min(Math.abs(a - b), 12 - Math.abs(a - b));
  for (const n of delCompas) {
    if (!n || n.__origen) continue;
    const p = pc(n.pitch);
    if (raizCompas !== raizDelAcorde && p === pcPedal) n.__origen = 'pedal';
    else if (p === pcAcorde) n.__origen = 'raiz';
    else if (p === pcQuinta) n.__origen = 'quinta';
    else if (distPc(p, pcAcorde) === 3 || distPc(p, pcAcorde) === 4) n.__origen = 'tercera';
    else if (distPc(p, pcAcorde) === 1 || (pcSig !== null && distPc(p, pcSig) === 1)) n.__origen = 'aprox';
    else n.__origen = 'otra';
  }
  // LA QUINTA ES DIATÓNICA (2026-09-07, primer hallazgo del sello: en asiandub, Sol menor
  // armónica, TODAS las notas fuera del bajo —31 de 177— eran '~quinta': sobre el ii,
  // La-Do-Mi♭ (disminuido), `raiz + QUINTA` ponía Mi natural. Siete semitonos fijos no
  // son una quinta en escalas con grados disminuidos; la quinta del acorde es la nota de
  // la escala más cercana: 7, si no 6, si no 8). Knob: BAJO_QUINTA_DIATONICA=false.
  // Solo en escalas con semitonos propios (el golden del bajo de funk/rock cambiaba 18 de 48
  // casos: allí la b7 y la blue note sobre mayor son idioma). BAJO_QUINTA_DIATONICA=true
  // lo extiende a todos; =false lo apaga.
  if (window.BAJO_QUINTA_DIATONICA === true || (window.BAJO_QUINTA_DIATONICA !== false && escalaConSemitonosPropios())) {
    const escalaQ = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const tonicaQ = Number((window.state || {}).autoComposerPhraseRoot) + (Number((window.state || {}).autoComposerKeyShift) || 0);
    if (Array.isArray(escalaQ) && escalaQ.length >= 5 && Number.isFinite(tonicaQ)) {
      const clasesQ = new Set(escalaQ.map((i) => pc(tonicaQ + i)));
      // …Y LA TERCERA, Y LA SÉPTIMA (segunda pasada del sello, 09-07): con la quinta
      // corregida, las notas fuera pasaron a ser '~otra' — la b7 del idioma de reggae/dub
      // (raíz+10) sobre La menor armónica, cuya séptima es Sol♯. Cualquier nota del acorde
      // o del idioma (tercera, quinta, otra) que no esté en la escala viva se ajusta al
      // grado más cercano (primero hacia abajo). Las aproximaciones y el pedal se respetan:
      // son gesto, no altura del acorde. Knob: BAJO_QUINTA_DIATONICA=false apaga todo esto.
      for (const n of delCompas) {
        // …y las aproximaciones también (tercera pasada del sello: con todo lo demás dentro, las
            // 3-5 % restantes eran '~aprox' cromáticas — Si natural hacia Do en Re frigio). El cromatismo
            // como expresión lo eligió el usuario en el club; en hijaz/frigio choca con el semitono propio.
            if (!n || !/^(quinta|tercera|otra|post|aprox)$/.test(String(n.__origen)) || clasesQ.has(pc(n.pitch))) continue;
        // EL RIFF DE LA CANCIÓN NO SE CUADRA (2026-11-09, lector roce: metal doom, bajo a un semitono de la guitarra en
        // 19 de 78 compases). El riff es composición y la guitarra lo dobla tal cual (GuitarraDelRiff); aquí, en frigio,
        // al bajo se le bajaba el tritono del riff a la cuarta (La♭→Sol) y la ♭2 de paso a la escala: el unísono de la
        // banda acababa en 2.ª menor. Es la misma firma (__delRiff) que ya respeta FuerteEsAcorde desde el 11-05.
        if (n.__delRiff) continue;
        const ajuste = [-1, 1, -2, 2].find((d) => clasesQ.has(pc(n.pitch + d)));
        if (ajuste === undefined) continue;
        n.pitch = plegar(n.pitch + ajuste);
        n.__origen = n.__origen + '-diatonica';
      }
    }
  }
  notaLargaEnLaEscala(delCompas, plegar);
  quintaDiatonicaDelBajoQueCamina(delCompas, plegar);
  }

  // LA NOTA LARGA DEL BAJO, EN LA ESCALA (2026-11-10, barrido de la caché del arnés: compases donde el bajo sostiene una
  // nota de fuera de la escala a un semitono de lo que suena encima). En mayor, lidio o mixolidio el ajuste de arriba
  // está apagado porque la ♭7 y la blue note son idioma en funk, rock y blues; pero fuera de esas familias el mismo
  // gesto es una nota falsa tenida contra un colchón diatónico:
  //   deephouse/lounge (mayor): la «séptima de color» del sub, Si♭ contra el Si del pad y los acordes en 41 de 96 compases;
  //   newage/eter (lidio): un Si♭ de 10-15 pasos bajo el Si del arpa; world/seda (mixolidio): la sensible de 6 pasos
  //   que anticipa la raíz siguiente, contra el Fa del erhu (28 de 96).
  // Solo notas de un tiempo o más (una nota de paso corta es gesto), solo en escalas de siete notas y solo en los
  // géneros de armonía diatónica donde se midió o sus vecinos; raíz, pedal y riff de la canción no se tocan.
  const GENEROS_DE_BAJO_DIATONICO = /^(deephouse|house|techhouse|newage|world|chillout|ambient|ingravidez|acustico|cinematic|classical|orchestral|celtic|medieval|nativeamerican)$/;
  function notaLargaEnLaEscala(delCompas, plegar) {
    if (escalaConSemitonosPropios()) return;   // allí manda el ajuste de arriba, que cubre todas las duraciones
    if (!GENEROS_DE_BAJO_DIATONICO.test(String((window.state || {}).autoComposerGenre || '').toLowerCase())) return;
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const tonica = Number((window.state || {}).autoComposerPhraseRoot) + (Number((window.state || {}).autoComposerKeyShift) || 0);
    if (!Array.isArray(escala) || escala.length < 7 || !Number.isFinite(tonica)) return;
    const clase = (valor) => (((Math.round(Number(valor)) % 12) + 12) % 12);
    const clasesDeLaEscala = new Set(escala.map((intervalo) => clase(tonica + intervalo)));
    for (const nota of delCompas) {
      if (!nota || nota.__delRiff || !/^(quinta|tercera|otra|post|aprox)$/.test(String(nota.__origen))) continue;
      if ((Number(nota.durationSteps) || 1) < 4 || clasesDeLaEscala.has(clase(nota.pitch))) continue;
      const ajuste = [-1, 1, -2, 2].find((distancia) => clasesDeLaEscala.has(clase(nota.pitch + distancia)));
      if (ajuste === undefined) continue;
      nota.pitch = plegar(nota.pitch + ajuste);
      nota.__origen = nota.__origen + '-diatonica';
    }
  }

  // LA QUINTA DEL BAJO QUE CAMINA, TAMBIÉN DIATÓNICA (2026-11-07). Fuera de las escalas con semitonos propios la quinta
  // diatónica de arriba está apagada (en funk y rock la ♭7 y la blue note son idioma). En ska, soul y country el bajo
  // camina libre fuera del 1 (FuerteEsAcorde ya no lo pliega: decisión del usuario, «como el walking»), y sin esto la
  // 5.ª justa sobre el acorde disminuido (vii°, ii° del menor) se quedaba sonando contra el ♭5 del comping: 71-80 notas
  // por canción que el corrector arreglaba antes. Solo la quinta: la 3.ª y la ♭7 del idioma se quedan como vienen.
  const GENEROS_DONDE_EL_BAJO_CAMINA = /^(ska|soul|country)$/;
  function quintaDiatonicaDelBajoQueCamina(delCompas, plegar) {
    if (window.BAJO_QUINTA_DIATONICA === false || !GENEROS_DONDE_EL_BAJO_CAMINA.test(String((window.state || {}).autoComposerGenre || '').toLowerCase())) return;
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const tonica = Number((window.state || {}).autoComposerPhraseRoot) + (Number((window.state || {}).autoComposerKeyShift) || 0);
    if (!Array.isArray(escala) || escala.length < 5 || !Number.isFinite(tonica)) return;
    const clase = (valor) => (((Math.round(Number(valor)) % 12) + 12) % 12);
    const clasesDeLaEscala = new Set(escala.map((intervalo) => clase(tonica + intervalo)));
    for (const nota of delCompas) {
      if (!nota || nota.__origen !== 'quinta' || clasesDeLaEscala.has(clase(nota.pitch))) continue;
      const ajuste = [-1, 1].find((distancia) => clasesDeLaEscala.has(clase(nota.pitch + distancia)));
      if (ajuste === undefined) continue;
      nota.pitch = plegar(nota.pitch + ajuste);
      nota.__origen = 'quinta-diatonica';
    }
  }

  /** Ajusta a la escala viva las notas 'post' (dead notes, empuje del uno), que nacen tras el ajuste por compás. */
  function ajustarPost(resultado, plegar) {
  // Las notas 'post' (dead notes, empuje del uno) nacen después del ajuste por compás: en
  // escalas con semitonos propios se ajustan aquí igual (una dead note es percusiva, su
  // altura no aporta nada estando fuera de la escala).
  if (window.BAJO_QUINTA_DIATONICA === true || (window.BAJO_QUINTA_DIATONICA !== false && escalaConSemitonosPropios())) {
    const escalaP = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const tonicaP = Number((window.state || {}).autoComposerPhraseRoot) + (Number((window.state || {}).autoComposerKeyShift) || 0);
    if (Array.isArray(escalaP) && escalaP.length >= 5 && Number.isFinite(tonicaP)) {
      const pcP = (v) => (((Math.round(Number(v)) % 12) + 12) % 12);
      const clasesP = new Set(escalaP.map((i) => pcP(tonicaP + i)));
      for (const n of resultado) {
        if (!n || n.__origen !== 'post' || clasesP.has(pcP(n.pitch))) continue;
        const ajuste = [-1, 1, -2, 2].find((d) => clasesP.has(pcP(n.pitch + d)));
        if (ajuste !== undefined) { n.pitch = plegar(n.pitch + ajuste); n.__origen = 'post-diatonica'; }
      }
    }
  }
  }

  window.BajoOrigenYModo = { sellar, ajustarPost, escalaConSemitonosPropios };
})();
