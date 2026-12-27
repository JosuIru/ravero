/**
 * DESCONTROL — la cara de hardtechno que se vuelve loca sin perder el pulso (2026-11-21).
 * ============================================================================
 * El usuario: «canciones como más kaos y descontrol, duras y agresivas… una locura controlada». Hardtechno
 * tenía seis caras duras pero ORDENADAS: un groove que se mantiene y crece. El caos solo existía como un
 * MOMENTO (la ruptura salvaje de plan-de-cancion.js: dos compases en el último pico). Aquí el caos es la
 * canción entera.
 *
 * QUÉ ES «CONTROLADA». Lo que hace que una locura se oiga como música y no como avería:
 *   · el pulso no se pierde nunca: el bombo vuelve SIEMPRE en el uno del compás siguiente al golpe;
 *   · los golpes caen en frontera de frase (cada 4 compases desde el inicio de la sección): rompen la
 *     frase, no el compás;
 *   · el descontrol CRECE: en la primera mitad de la canción un golpe cada 12 compases, en la segunda y en el
 *     último pico cada 8 — la canción se va de las manos poco a poco, no de entrada (medido 11-21: con 16 al
 *     principio, 56 compases de groove y build con un solo golpe: no era descontrol, era schranz);
 *   · nunca en los 16 primeros compases (primero hay que plantar el machaque contra el que romper), ni en
 *     los dos últimos de una sección (ahí viven las llegadas y el acorde-momento), ni en intro, break u outro
 *     (groove, build y picos sí);
 *   · uno de cada seis huecos se deja vacío: si rompiera con regularidad de metrónomo, el caos sería otra rejilla.
 *
 * QUÉ GOLPES. Una baraja de cinco, barajada por canción y recorrida sin repetir el anterior: cada canción
 * trae los suyos en otro orden y el oído no se aprende la secuencia (FB 11-10, «Ravero siempre fresco»).
 *   estallido     ruptura + corte: tritono y ametralladora, luego bII y tres tiempos de silencio (ya existía)
 *   apagón        el bombo se va dos compases y lo demás sigue (el «bombo fuera» de gestos-hipnoticos)
 *   tartamudeo    la percusión repite su primer tiempo cuatro veces (ya existía)
 *   medio-tiempo  dos compases con la batería a mitad de velocidad: el suelo se hunde y vuelve (NUEVO;
 *                 lo toca schedule-note leyendo el paso step/2 en los pares)
 *   embestida     el bombo a semicorcheas en la segunda mitad del compás (el «redoble» de gestos-hipnoticos)
 * Como mucho tres estallidos por canción: cada uno salta al tritono y con más la armonía deja de tener casa.
 *
 * Los ejecuta gestos-hipnoticos.js (publica el evento del compás) → schedule-note / track-step-trigger /
 * chord-moment, el mismo camino que la ruptura salvaje: vale igual en directo y en el render.
 * Sustituye en esta cara a los gestos de pico de plan-de-cancion (bombo fuera, tartamudeo, ruptura); el
 * redoble de LLEGADA se queda, porque avisa de la entrada al pico y no es caos.
 *
 * Namespace único: window.Descontrol. Diagnóstico: window.Descontrol.stats (golpes de la última canción).
 */
(function () {
  'use strict';

  const GENERO_DE_LA_CARA = 'hardtechno';
  const NOMBRE_DE_LA_CARA = 'descontrol';

  const GOLPES = {
    estallido: ['ruptura', 'ruptura-corte'],
    apagon: ['bombo', 'bombo'],
    tartamudeo: ['tartamudeo'],
    'medio-tiempo': ['medio-tiempo', 'medio-tiempo'],
    embestida: ['redoble'],
  };
  const MAXIMO_DE_ESTALLIDOS = 3;
  // Los gestos de pico que la cara sustituye (el redoble no: el de llegada es aviso, no caos).
  const GESTOS_SUSTITUIDOS = /^(bombo|tartamudeo|ruptura|ruptura-corte|medio-tiempo)$/;
  // El build también: es donde la tensión sube, y un golpe ahí hace que la llegada al pico parezca a punto de descarrilar.
  const SECCIONES_CON_CAOS = /^(groove|build|peak|drop|final)$/;
  const SECCIONES_DE_PICO = /^(peak|drop|final)$/;
  const COMPASES_DE_ASIENTO = 16;
  const COMPASES_LIBRES_AL_FINAL = 2;
  const HUECO_VACIO_UNO_DE = 6;

  const stats = { cancion: null, golpes: [] };

  // Con mezcla final (la de murmur3): el producto solo era lineal en la canción y el módulo salía PERIÓDICO —medido 11-22:
  // «una de cada cuatro» caía en las canciones 3, 7, 11, 15… y siempre en el mismo compás—, otra fórmula.
  function hashEntero(a, b) {
    let mezcla = (((Math.abs(a) + 1) * 2654435761) ^ ((Math.abs(b) + 7) * 40503)) >>> 0;
    mezcla = Math.imul(mezcla ^ (mezcla >>> 16), 0x85ebca6b) >>> 0;
    mezcla = Math.imul(mezcla ^ (mezcla >>> 13), 0xc2b2ae35) >>> 0;
    return (mezcla ^ (mezcla >>> 16)) >>> 0;
  }

  function esLaCara(genero, receta) {
    return String(genero || '').toLowerCase() === GENERO_DE_LA_CARA
      && String((receta && receta.name) || '').toLowerCase() === NOMBRE_DE_LA_CARA;
  }

  // La baraja de la canción: los cinco golpes en un orden propio (Fisher-Yates con el número de canción).
  function barajaDeLaCancion(cancion) {
    const nombres = Object.keys(GOLPES);
    for (let posicion = nombres.length - 1; posicion > 0; posicion -= 1) {
      const otra = hashEntero(cancion * 31 + posicion, 977) % (posicion + 1);
      [nombres[posicion], nombres[otra]] = [nombres[otra], nombres[posicion]];
    }
    return nombres;
  }

  /**
   * Lo llama plan-de-cancion.js al construir el plan, después de los gestos de pico. Cambia `eventos` en sitio
   * y devuelve cuántos golpes ha puesto (0 si la canción no es de esta cara).
   */
  function apuntar(eventos, { genero, receta, cancion, segmentos }) {
    if (!esLaCara(genero, receta) || !Array.isArray(segmentos) || !segmentos.length) return 0;
    for (let indice = eventos.length - 1; indice >= 0; indice -= 1) {
      if (GESTOS_SUSTITUIDOS.test(String(eventos[indice].tipo))) eventos.splice(indice, 1);
    }
    const ocupados = new Set(eventos.map((evento) => evento.bar));
    const inicioDeLaCancion = segmentos[0].desde;
    const finDeLaCancion = segmentos[segmentos.length - 1].hasta;
    const picos = segmentos.filter((segmento) => SECCIONES_DE_PICO.test(segmento.key));
    const ultimoPico = picos[picos.length - 1] || null;
    const baraja = barajaDeLaCancion(cancion);
    let posicionEnLaBaraja = 0;
    let anterior = null;
    let estallidos = 0;
    let hueco = 0;
    stats.cancion = cancion;
    stats.golpes = [];

    function siguienteGolpe() {
      for (let intento = 0; intento < baraja.length; intento += 1) {
        const nombre = baraja[posicionEnLaBaraja % baraja.length];
        posicionEnLaBaraja += 1;
        if (nombre === anterior) continue;
        if (nombre === 'estallido' && estallidos >= MAXIMO_DE_ESTALLIDOS) continue;
        return nombre;
      }
      return null;
    }

    segmentos.forEach((segmento) => {
      if (!SECCIONES_CON_CAOS.test(segmento.key) || segmento.hasta - segmento.desde + 1 < 8) return;
      const esElUltimoPico = segmento === ultimoPico;
      let compas = segmento.desde + (esElUltimoPico ? 4 : 8);
      while (compas <= segmento.hasta - COMPASES_LIBRES_AL_FINAL) {
        const progreso = (compas - inicioDeLaCancion) / Math.max(1, finDeLaCancion - inicioDeLaCancion);
        const separacion = (esElUltimoPico || progreso >= 0.5) ? 8 : 12;
        hueco += 1;
        const dejarVacio = hashEntero(cancion * 7 + hueco, 313) % HUECO_VACIO_UNO_DE === 0;
        const nombre = (compas - inicioDeLaCancion >= COMPASES_DE_ASIENTO && !dejarVacio) ? siguienteGolpe() : null;
        const tipos = nombre ? GOLPES[nombre] : [];
        const cabe = tipos.length > 0
          && compas + tipos.length - 1 <= segmento.hasta - COMPASES_LIBRES_AL_FINAL
          && tipos.every((_tipo, desplazamiento) => !ocupados.has(compas + desplazamiento));
        if (cabe) {
          tipos.forEach((tipo, desplazamiento) => {
            eventos.push({ bar: compas + desplazamiento, tipo, fase: segmento.key, descontrol: nombre });
            ocupados.add(compas + desplazamiento);
          });
          if (nombre === 'estallido') estallidos += 1;
          anterior = nombre;
          stats.golpes.push({ compas, golpe: nombre, fase: segmento.key });
        }
        compas += separacion;
      }
    });
    return stats.golpes.length;
  }

  // EL CHARLES CRUZADO (2026-11-22, lo prometido en la propuesta: «percusión metálica cruzada, grupos de 3 contra el 4»).
  // En la segunda mitad de cada bloque de 16 compases del pico, el charles —cadenas en esta cara— deja su patrón y golpea
  // cada tres semicorcheas, contado desde el inicio de ese tramo: contra el bombo a negras se desfasa, parece que se
  // escapa, y vuelve a cuadrar con el uno cada tres compases. Es la otra mitad de «locura controlada»: el pulso sigue
  // entero debajo y lo que se descontrola es lo de encima. Uno de cada cuatro golpes, más fuerte: el acento cae cada 12
  // semicorcheas, otra rueda más que no cuadra con el compás.
  // Lo pregunta schedule-note por cada golpe (mismo contrato que BarajaDeBuilds.golpe): false calla, { fuerza } suena,
  // null deja el patrón. Un gesto planificado en el compás manda sobre esto.
  const COMPASES_DEL_BLOQUE_CRUZADO = 16;
  const GOLPE_CRUZADO_CADA = 3;
  function golpe(pista, paso, pasoAbsoluto) {
    const estado = window.state || {};
    if (!/^(hihat|hat)/.test(String(pista || '').toLowerCase())) return null;
    if (!esLaCara(estado.autoComposerGenre, estado.autoComposerSongRecipe) || estado.__gestoHipnotico) return null;
    const pasosPorCompas = window.STEPS || 16;
    const compas = Math.floor(Number(pasoAbsoluto) / pasosPorCompas);
    const pico = window.BarajaDeBuilds?.limitesDelPico?.(compas);
    if (!pico || pico.largo < COMPASES_DEL_BLOQUE_CRUZADO) return null;
    const enElBloque = pico.dentro % COMPASES_DEL_BLOQUE_CRUZADO;
    if (enElBloque < COMPASES_DEL_BLOQUE_CRUZADO / 2 || pico.quedan <= COMPASES_LIBRES_AL_FINAL) return null;
    const pasoEnElTramo = (enElBloque - COMPASES_DEL_BLOQUE_CRUZADO / 2) * pasosPorCompas + Math.round(Number(paso) || 0);
    if (pasoEnElTramo % GOLPE_CRUZADO_CADA !== 0) return false;
    return { fuerza: (pasoEnElTramo / GOLPE_CRUZADO_CADA) % 4 === 0 ? 0.95 : 0.7 };
  }

  window.Descontrol = { apuntar, esLaCara, golpe, GOLPES, stats };
})();
