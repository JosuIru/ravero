/**
 * BAJO SOBRE EL VAMP — el bajo sigue estrenando figuras cuando la armonía se queda quieta (2026-12-25)
 * ================================================================================================
 * Juez de caras, jungle techstep: al tocar por fin el único acorde de su carta (`esVamp`), el reese se quedó en 7 figuras
 * en 171 compases, sin nada nuevo desde el 30 (COLA-RECICLADA). El reese de dnb y dubstep y el 808 de hip hop y trap
 * rotan cuatro figuras y la cuarta «conduce al acorde siguiente»; sobre un vamp esa nota cae siempre en el mismo sitio,
 * y la variedad del bajo, que venía de transponerse con la progresión, desaparece. Lo mismo en el vamp de DOS acordes
 * (jungle rollers, i-VII: 15 figuras, nada nuevo desde el compás 117 de 159; trap bounce, I-IV).
 *
 * Lo que hace un bajista sobre un pedal es inclinarse cada frase hacia una VECINA distinta de la raíz —la séptima por
 * debajo, la segunda (la b2 en frigio, el color del techstep), la tercera, la cuarta, la quinta, la sexta—, entrar con
 * ella antes o después, y tenerla o soltarla para volver a la raíz antes de la barra. Aquí: una vecina, un sitio y una
 * manera por frase de ocho, en un orden que no se repite hasta agotar las combinaciones y que cambia con la canción.
 * La raíz no se mueve: la armonía que suena sigue siendo la del vamp. El lead tiene su gemelo en linea-sobre-el-vamp.js.
 *
 * Y LA PUÑALADA, DENTRO DEL MODO (industrial warehouse-dark, canción 3: DESAFINADO en los dos bajos, 20 % de las notas a
 * un semitono del acorde y fuera de la escala). El bajo que rueda de industrial, gabber y hardcore mete una b2 —la amenaza
 * frigia— en una semicorchea que rota. En frigio es su color; cuando a la canción le toca menor natural esa nota no existe
 * en el modo y suena a error. Ahí baja a la subtónica, que no roza con ninguna nota del acorde (la segunda sí rozaría con
 * la tercera menor).
 *
 *   window.BassIdiomasClub.conducirSobreElVamp(raiz, compas, notaSinVamp, sitioSinVamp, duracionMaxima?) → [{ altura, paso, duracion }]
 *   window.BassIdiomasClub.punaladaDelBajoEnLaEscala(raiz) → altura
 *   window.BassIdiomasClub.giroDeLaFiguraEnElVamp(compas) → giro de la rueda de figuras del 808, o null
 * (cuelgan del namespace de los bajistas de club: el censo de globals no admite uno más)
 */
(function () {
  'use strict';

  const SITIOS_DE_LA_VECINA = [10, 8, 12, 6];
  const claseDeAltura = (valor) => (((Math.round(Number(valor)) % 12) + 12) % 12);

  function clasesDeLaEscalaViva() {
    const estado = window.state || {};
    const escala = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (!Array.isArray(escala) || escala.length < 5 || !Number.isFinite(tonica)) return null;
    return new Set(escala.map((intervalo) => claseDeAltura(tonica + intervalo)));
  }

  /** La vecina, el sitio y la manera de la frase de ocho que contiene a `compas`; null si la cara no es un vamp. */
  function vecinaDeLaFrase(raiz, compas) {
    const estado = window.state || {};
    if ((estado.autoComposerSongRecipe || {}).esVamp !== true) return null;
    const clasesDeLaEscala = clasesDeLaEscalaViva();
    const primeraEnLaEscala = (candidatas) => candidatas.find((altura) => !clasesDeLaEscala || clasesDeLaEscala.has(claseDeAltura(altura)));
    // Cada vecina con su alternativa según el modo: la segunda es b2 en frigio y 2 en los demás; la tercera, menor o mayor.
    const vecinas = [
      raiz + 7,
      primeraEnLaEscala([raiz - 2, raiz - 1]),
      primeraEnLaEscala([raiz + 1, raiz + 2]),
      primeraEnLaEscala([raiz + 3, raiz + 4]),
      primeraEnLaEscala([raiz + 5, raiz + 6]),
      primeraEnLaEscala([raiz + 8, raiz + 9]),
    ].filter((altura) => Number.isFinite(altura));
    // Con vecina y sitio solos (medido en techstep, canción de 171 compases) los estrenos se acababan en el 127: la
    // tercera manera de variar es soltar la vecina a la mitad y VOLVER a la raíz.
    const combinaciones = vecinas.length * SITIOS_DE_LA_VECINA.length * 2;
    const frase = Math.floor(Math.max(0, Number(compas) || 0) / 8);
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    // Un paso primo que no divide al total recorre todas las combinaciones antes de repetir ninguna.
    const paso = [7, 5, 11, 13].find((candidato) => combinaciones % candidato !== 0) || 1;
    const combinacion = (frase * paso + cancion * 3) % combinaciones;
    const sinVuelta = combinacion % (combinaciones / 2);
    const altura = vecinas[sinVuelta % vecinas.length];
    return {
      altura,
      porLaSegundaMenor: altura !== raiz + 1 && Boolean(clasesDeLaEscala) && clasesDeLaEscala.has(claseDeAltura(raiz + 1)),
      sitio: SITIOS_DE_LA_VECINA[Math.floor(sinVuelta / vecinas.length)],
      vuelve: combinacion >= combinaciones / 2,
    };
  }

  /**
   * Las notas con las que el bajo cierra el compás. Fuera de un vamp, la de siempre (`notaSinVamp` en `sitioSinVamp`,
   * hasta la barra o `duracionMaxima`). En un vamp, la vecina de la frase, y la raíz detrás si la suelta.
   */
  function conducirSobreElVamp(raiz, compas, notaSinVamp, sitioSinVamp, duracionMaxima) {
    const vecina = vecinaDeLaFrase(raiz, compas);
    const sitio = vecina ? vecina.sitio : sitioSinVamp;
    const hastaElFinal = Math.min(16 - sitio, Number(duracionMaxima) || 16);
    if (!vecina) return [{ altura: notaSinVamp, paso: sitio, duracion: hastaElFinal }];
    if (!vecina.vuelve || hastaElFinal < 4) return [{ altura: vecina.altura, paso: sitio, duracion: hastaElFinal }];
    const duracionDeLaVecina = Math.floor(hastaElFinal / 2);
    // EN FRIGIO SE VUELVE POR LA b2 (2026-12-26, juez: jungle techstep, la b2 de su carta en el 68-70 % de las frases, pide
    // 75): es la cadencia del modo. La vecina la tenía de turno una de cada seis frases; soltando cualquier otra, la raíz
    // se alcanza rozándola una semicorchea.
    if (vecina.porLaSegundaMenor && hastaElFinal - duracionDeLaVecina >= 2) return [
      { altura: vecina.altura, paso: sitio, duracion: duracionDeLaVecina },
      { altura: raiz + 1, paso: sitio + duracionDeLaVecina, duracion: 1 },
      { altura: raiz, paso: sitio + duracionDeLaVecina + 1, duracion: hastaElFinal - duracionDeLaVecina - 1 },
    ];
    return [
      { altura: vecina.altura, paso: sitio, duracion: duracionDeLaVecina },
      { altura: raiz, paso: sitio + duracionDeLaVecina, duracion: hastaElFinal - duracionDeLaVecina },
    ];
  }

  /**
   * EL 808 TOCA SUS CUATRO FIGURAS TAMBIÉN EN EL VAMP DE DOS ACORDES (trap bounce, canción 3: 12 figuras, nada nuevo desde
   * el compás 55 de 95). Su figura sale de (compás + raíz % 5) % 4; con dos raíces que se alternan cada compás (I-IV) esa
   * suma solo da dos valores, y dos de las cuatro figuras —la de la octava y la del slide— no sonaban nunca. En un vamp
   * el giro lo da la frase: cada cuatro compases la rueda empieza una figura más allá. null si la cara no es un vamp.
   */
  function giroDeLaFiguraEnElVamp(compas) {
    if (((window.state || {}).autoComposerSongRecipe || {}).esVamp !== true) return null;
    return Math.floor(Math.abs(Number(compas) || 0) / 4);
  }

  function punaladaDelBajoEnLaEscala(raiz) {
    const clasesDeLaEscala = clasesDeLaEscalaViva();
    if (!clasesDeLaEscala) return raiz + 1;
    return clasesDeLaEscala.has(claseDeAltura(raiz + 1)) ? raiz + 1 : raiz - 2;
  }

  if (window.BassIdiomasClub) Object.assign(window.BassIdiomasClub, { conducirSobreElVamp, giroDeLaFiguraEnElVamp, punaladaDelBajoEnLaEscala });
})();
