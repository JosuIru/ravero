/**
 * EL BAJO DE METAL ES LA PARED GRAVE (2026-11-05, el usuario grabó la intro de una referencia de metal: «sus guitarras
 * suenan atronadoras… les faltan graves»). Separada con demucs, la referencia reparte así el grave: las guitarras casi
 * no tienen 62 Hz (−24 dB) y ponen el cuerpo en 125-250; el BAJO lleva casi toda su energía en la octava de 125 Hz
 * (−0,7 dB de su total) y nada por encima de 250. Lo que atruena es el bajo. El nuestro (bass-pick-kar en groove,
 * bass-electric en thrash) reparte su energía hasta 500-1.000 Hz —púa brillante— y solo tiene −8 dB en 125 Hz.
 *
 * Aquí, solo en metal, el bajo real pasa por un tono antes de su canal: un realce ancho en 110 Hz y un corte suave
 * por encima de 1,4 kHz (queda el chasquido de la púa, se va el brillo que pelea con las guitarras). Una cadena por
 * destino y contexto; fuera de metal la voz va directa, como siempre. Sin knobs: se oye en Ravero y, si sobra o
 * falta, es un número de TONO.
 */
(function () {
  'use strict';

  // corteHz 1000 → 300 (2026-11-06, la presencia del metal frente a 8 referencias separadas con demucs y SIN VOZ). Quitada la
  // voz de las referencias, lo que sobraba en la mezcla era 350-1400 Hz: +4,5 dB en thrash, +6 en doom. La mezcla es un lazo
  // (MIX_CONVERGE): quitar una pista reajusta las demás, así que el dueño se buscó probando el timbre en la mezcla entera.
  // El bajo, con su objetivo a +6 desde el 11-05, tenía tanta energía en medios como en graves; la referencia, nada por
  // encima de 250. Medido (mezcla 40 s, semilla 7): 350-1400 thrash −6,1 → −9,2 (refs −10,7, p75 −9), doom −4,7 → −7,0;
  // graves +0,4..0,8; presencia igual (ese hueco es de la batería). 450 Hz se quedaba a medias (−7,7).
  // corteHz 300 → 170 (2026-11-08, «mira lo de la guitarra, yo creo que son las acompañantes»). No eran: quitando teclado y
  // pad de thrash y groove, 180-350 Hz no se movía 0,4 dB. Separada la canción entera por tramos, ese exceso era el BAJO
  // (−8/−11 dB del total en esa banda, −4 en los tramos de 40-70 s; el bajo de las referencias, −20; las guitarras, −14/−24).
  // En la mezcla de 90 s, 180-350: thrash −6,3 → −9,3, groove −6,5 → −9,0 (refs −9,4); 220 Hz se quedaba a medias (−7,3).
  // 90-180 sube +0,9 (queda +1,2 sobre las refs) y la presencia +0,4. Doom no: es la cara oscura y las referencias no son doom.
  const TONO = { realceHz: 100, realceDb: 5, realceQ: 0.9, corteHz: 170, corteQ: 0.6, corteHzPorCara: { doom: 300 } };   // 11-05, segunda vuelta con la ficha: 125 Hz −7,1 (ref −5,9) y 250 sobrado
  const cadenasPorContexto = new WeakMap();   // ctx → Map(destino → entrada)

  function esMetal() { return String(window.state?.autoComposerGenre || '').toLowerCase() === 'metal'; }

  // El nodo al que conectar la voz del bajo: la cadena de metal (creada una vez por destino) o el destino tal cual.
  function entrada(ctx, destino) {
    if (!ctx || !destino || !esMetal()) return destino;
    let porDestino = cadenasPorContexto.get(ctx);
    if (!porDestino) { porDestino = new Map(); cadenasPorContexto.set(ctx, porDestino); }
    const corteDeLaCara = TONO.corteHzPorCara[String(window.state?.autoComposerSongRecipe?.name || '').toLowerCase()] || TONO.corteHz;
    const cadena = porDestino.get(destino);
    // La cadena dura todo el género: el corte se pone al día con la cara (de thrash a doom cambia sin rehacerla).
    if (cadena) { if (cadena.__corte && cadena.__corte.frequency.value !== corteDeLaCara) cadena.__corte.frequency.setValueAtTime(corteDeLaCara, ctx.currentTime); return cadena; }
    try {
      const realce = ctx.createBiquadFilter();
      realce.type = 'peaking'; realce.frequency.value = TONO.realceHz; realce.Q.value = TONO.realceQ; realce.gain.value = TONO.realceDb;
      const corte = ctx.createBiquadFilter();
      corte.type = 'lowpass'; corte.frequency.value = corteDeLaCara; corte.Q.value = TONO.corteQ;
      realce.connect(corte); corte.connect(destino);
      realce.__corte = corte;
      porDestino.set(destino, realce);
      return realce;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'el tono del bajo de metal es un extra: nunca debe impedir que suene el bajo');
      return destino;
    }
  }

  window.BajoDeMetal = { entrada, TONO };
})();
