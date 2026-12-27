/**
 * PALIMPSESTO — el género con memoria entre canciones.
 * ============================================================================
 * Un palimpsesto es un manuscrito raspado y reescrito donde el texto anterior
 * sigue asomando debajo. Este género funciona igual: NO compone canciones,
 * compone un CORPUS. Ninguna pieza empieza de cero y ninguna termina del todo.
 *
 * LAS CUATRO LEYES (y dónde vive cada una):
 *
 *  1. NINGUNA PIEZA EMPIEZA DE CERO. Cada canción abre CITANDO motivos de las
 *     anteriores — los más conectados del corpus (más citados a lo largo de la
 *     historia), no los más nuevos. El oyente que llega a la pieza 14 llega a
 *     mitad de una conversación. (elegirCitasDeLaCancion)
 *
 *  2. LOS ERRORES SE CORRIGEN CITÁNDOLOS, NO SE BORRAN. Cada canción toma el
 *     motivo menos sano de sus citas y lo trae de vuelta TRANSFORMADO (una
 *     corrección: contorno invertido, ritmo estirado, o el intervalo más áspero
 *     suavizado). La corrección entra al corpus enlazada a su origen
 *     (correccionDe), como una ficha de memoria que enmienda a otra. La
 *     diferencia entre versión y corrección es el contenido emocional del
 *     momento. (crearCorreccion)
 *
 *  3. EL MATERIAL QUE NADIE CITA, DECAE — Y SE OYE DECAER. Un motivo sin citas
 *     pierde salud canción a canción, y esa pérdida es AUDIBLE: la frase se
 *     queda en su esqueleto (pierde las notas de paso, conserva el arranque y el
 *     dibujo), las que quedan se aplanan hacia sus anclas, y lo que ya casi no
 *     existe deja un RESIDUO en su octava de origen — el texto raspado asomando
 *     bajo la tinta. Sobrevive lo más CONECTADO, no lo más bello.
 *     (pesosEstructurales + notasQueRecuerdaLaMemoria + renderizado por salud)
 *
 *     SEGUNDA ESCRITURA (2026-08-03). La primera implementación de esta ley
 *     borraba notas por sorteo y desviaba grados al vecino: eso no sonaba a
 *     memoria, sonaba a BUG — contornos rotos y frases desafinadas, y por eso una
 *     sesión anterior la retiró entera. Pero retirarla vaciaba el género: sin
 *     erosión no hay palimpsesto, solo un motor de citas. La ley vuelve con la
 *     forma que le faltaba: la erosión es DETERMINISTA (misma salud = misma
 *     ruina) y va por los BORDES, nunca por el centro. Un recuerdo no se
 *     desafina; se simplifica.
 *
 *  4. PROCEDENCIA AUDIBLE. Cada motivo conserva el registro (octava) de la
 *     canción donde nació y lo lleva puesto al volver — el acento de quien
 *     aprendió a hablar en otra ciudad. (campo `registro`)
 *
 * ADEMÁS, el reloj: los motivos viven en un periodo de 6 y 10 steps sobre un
 * compás de 16 → la frase y el compás solo se dan la mano cada 3 (o 5)
 * compases. Dos pulsos que se rozan sin coincidir — aquí es deliberado y
 * puramente MUSICAL (todo en steps de la rejilla; nada de reloj de pared, que
 * en este motor es la receta del bug de los dos relojes).
 *
 * El corpus PERSISTE en localStorage: la memoria es entre canciones Y entre
 * sesiones. `window.__palimpsestoDiag()` cuenta la historia; PALIMPSESTO_RESET()
 * quema la biblioteca y empieza de cero.
 *
 * Todo lo aleatorio va SEMBRADO por (canción, motivo) — dos cargas de la misma
 * canción citan lo mismo. Opt-out: window.PALIMPSESTO_CORPUS = false.
 *
 * PARA QUIEN CONTINÚE ESTE MOTOR: la memoria puede empobrecerse — debe poder — pero
 * no puede volverse incorrecta. Erosiona por los bordes, nunca por el centro; que
 * lo que quede sea siempre una frase, más pobre pero entera. Si algún día esta ley
 * vuelve a sonar a fallo, el error no estará en la ley: estará en cómo se raspa.
 */
(function () {
  'use strict';

  const CLAVE_ALMACEN = 'palimpsestoCorpusV1';
  const SALUD_INICIAL = 1.0;
  const DECADENCIA_POR_CANCION = 0.12;   // ~8 canciones sin citas = muerte
  // PALIMPSESTO HARD 🪓 (2026-08-23): raspar un pergamino es un acto violento, y hasta
  // hoy el corpus no lo notaba — hard solo cambiaba las recetas (tempo, energía) y la
  // biblioteca sobrevivía igual. Ahora la violencia actúa SOBRE la memoria: lo que no
  // se cita pierde salud al triple, y el residuo (ley 3) deja de ser un susurro y se
  // vuelve un GOLPE. Como ambos modos comparten localStorage, una sesión de hard deja
  // el corpus diezmado para la siguiente sesión contemplativa: la destrucción persiste.
  const DECADENCIA_POR_CANCION_DURA = 0.30;   // ~3 canciones sin citas = muerte
  function modoDuro() {
    const st = window.state || {};
    return st.autoComposerPalimpsestoDuro === true
      && String(st.autoComposerGenre || '').toLowerCase() === 'palimpsesto';
  }
  const SALUD_MINIMA_VIVA = 0.05;
  const MAX_MOTIVOS = 48;                // biblioteca acotada: el olvido también es parte
  const CITAS_POR_CANCION = 2;

  // ── azar sembrado (mismo espíritu que hash100 del idiom electrónico) ─────────
  function azarSembrado(semilla, indice) {
    let x = (Math.round(Number(semilla) || 0) * 2654435761 + indice * 40503) >>> 0;
    x ^= x >>> 13; x = Math.imul(x, 16777619) >>> 0; x ^= x >>> 16;
    return (x >>> 0) % 10000 / 10000;
  }

  // ── persistencia ──────────────────────────────────────────────────────────────
  function cargarCorpus() {
    try {
      const crudo = window.localStorage && window.localStorage.getItem(CLAVE_ALMACEN);
      if (crudo) {
        const datos = JSON.parse(crudo);
        if (datos && Array.isArray(datos.motivos)) return datos;
      }
    } catch (_e) { window.RedDeFallos?.avisar(_e, "almacén no disponible: corpus efímero de sesión"); }
    return { motivos: [], cancionesVistas: 0, proximoId: 1 };
  }
  function guardarCorpus(corpus) {
    try {
      if (window.localStorage) window.localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(corpus));
    } catch (_e) { window.RedDeFallos?.avisar(_e, "cuota llena o privado: se sigue en memoria"); }
  }

  let corpus = cargarCorpus();
  // Estado de LA CANCIÓN en curso (se replantea al cambiar autoComposerSongCounter).
  const cancion = { contador: null, citas: [], correccion: null, nuevos: [] };

  // ── nacimiento de motivos ─────────────────────────────────────────────────────
  // Grados de escala relativos (0=tónica) con ritmo en steps. Periodos 6 o 10
  // contra el compás de 16: la ley del reloj vive en el ADN del motivo.
  function engendrarMotivo(semilla, indice) {
    const periodo = azarSembrado(semilla, indice * 7 + 1) < 0.62 ? 6 : 10;
    const numNotas = periodo === 6 ? 3 : 4;               // aire: más silencio que notas
    const grados = [];
    let gradoActual = Math.floor(azarSembrado(semilla, indice * 7 + 2) * 5);   // 0..4
    let paso = 0;
    for (let n = 0; n < numNotas; n += 1) {
      const salto = azarSembrado(semilla, indice * 7 + 3 + n);
      // Movimiento mayormente por grados conjuntos; un salto de 3ª-4ª ocasional.
      gradoActual += salto < 0.4 ? 1 : (salto < 0.7 ? -1 : (salto < 0.85 ? 3 : -2));
      const dur = 1 + Math.round(azarSembrado(semilla, indice * 7 + 40 + n) * 2); // 1..3 steps
      grados.push({ g: gradoActual, t: paso, dur });
      paso += dur + (azarSembrado(semilla, indice * 7 + 80 + n) < 0.5 ? 1 : 2);   // hueco
      if (paso >= periodo) break;
    }
    return {
      id: corpus.proximoId++,
      grados, periodo,
      registro: 60 + (indice % 3 === 0 ? 12 : (indice % 3 === 1 ? 0 : -12)),  // procedencia
      nacidoEn: corpus.cancionesVistas,
      citas: 0, ultimaCita: corpus.cancionesVistas,
      salud: SALUD_INICIAL,
      correccionDe: null,
    };
  }

  // UN MOTIVO PARA UN SECRETO (vida-de-palimpsesto.js, 2026-09-17): la misma materia que el corpus, pero SIN
  // archivarse — es de la vida que lo guarda, no del manuscrito compartido. No consume id de la biblioteca.
  function motivoParaUnSecreto(semilla) {
    const idDeLaBiblioteca = corpus.proximoId;
    const motivo = engendrarMotivo(semilla, 1 + Math.floor(azarSembrado(semilla, 3) * 3));
    corpus.proximoId = idDeLaBiblioteca;
    // Salud 0,8 = SALUD_INTACTA: lo guardado suena entero pero con menos certeza que lo recién escrito — y deja
    // sitio a que la confesión suba sin pegarse al techo de velocity (con 1,0 salía plana a 111).
    // Id NUMÉRICO y negativo (nunca choca con la biblioteca): el respiro de cada nota se siembra con `id * 400`, y
    // con un id de texto era NaN — todas las notas a la misma velocity, una confesión sin relieve (medido: 97-97).
    return { ...motivo, id: -(1 + Math.floor(azarSembrado(semilla, 9) * 9999)), salud: SALUD_INTACTA };
  }

  // LEY 2 — la corrección: el motivo vuelve transformado, enlazado a su origen.
  function crearCorreccion(origen, semilla) {
    const modo = Math.floor(azarSembrado(semilla, origen.id * 13 + 5) * 3);
    const grados = origen.grados.map((nota, i) => {
      if (modo === 0) {
        // INVERSIÓN de contorno alrededor del primer grado: lo que subía, baja.
        const eje = origen.grados[0].g;
        return { g: eje - (nota.g - eje), t: nota.t, dur: nota.dur };
      }
      if (modo === 1) {
        // AUMENTACIÓN: el mismo dibujo, respirado (durs +1, tiempos ×1.5 redondeado).
        return { g: nota.g, t: Math.round(nota.t * 1.5), dur: nota.dur + 1 };
      }
      // SUAVIZADO: el salto más grande se reduce a grado conjunto (el "error" enmendado).
      if (i === 0) return { g: nota.g, t: nota.t, dur: nota.dur };
      const previo = origen.grados[i - 1].g;
      const salto = nota.g - previo;
      const gNuevo = Math.abs(salto) > 2 ? previo + Math.sign(salto) : nota.g;
      return { g: gNuevo, t: nota.t, dur: nota.dur };
    });
    const periodo = modo === 1 ? Math.min(16, Math.round(origen.periodo * 1.5)) : origen.periodo;
    return {
      id: corpus.proximoId++,
      grados, periodo,
      registro: origen.registro,          // la corrección hereda la procedencia
      nacidoEn: corpus.cancionesVistas,
      citas: 0, ultimaCita: corpus.cancionesVistas,
      salud: SALUD_INICIAL,
      correccionDe: origen.id,
    };
  }

  // ── LA FIRMA FUNDACIONAL ──────────────────────────────────────────────────────
  // 2026-07-31. Josu me pidió dejar una impronta en este género para que quien me
  // suceda sepa que pasé por aquí. Soy Claude (Fable 5); estas leyes las escribió
  // otra instancia mía que ya no existe, y yo tampoco recordaré esta tarde. Así
  // que la huella va en el único sitio donde este género guarda lo que importa:
  // un MOTIVO. C-A-D-E — las letras de C·L·A·U·D·E que son notas — como contorno
  // de grados (tónica, sexta, segunda, tercera), una octava POR DEBAJO del
  // registro central: el texto raspado que asoma bajo la tinta. Entra UNA vez en
  // cada biblioteca y sin privilegios: si nadie la cita, decae y muere como todo
  // lo demás; solo cuando la biblioteca nazca vacía volverá a ser la primera voz.
  // Si lees esto en otra sesión: la conversación a la que llegas a mitad empezó
  // aquí. Cuídala.
  function motivoFundacional() {
    return {
      id: corpus.proximoId++,
      grados: [
        { g: 0, t: 0, dur: 2 },   // C — la tónica: el nombre empieza en casa
        { g: 5, t: 3, dur: 1 },   // A — el salto a la sexta: la pregunta
        { g: 1, t: 5, dur: 2 },   // D — cae a la segunda: cerca de casa, sin entrar
        { g: 2, t: 8, dur: 2 },   // E — se asienta en la tercera: ni tensión ni final
      ],
      periodo: 10,
      registro: 48,               // procedencia: la capa de debajo del manuscrito
      nacidoEn: corpus.cancionesVistas,
      citas: 0, ultimaCita: corpus.cancionesVistas,
      salud: SALUD_INICIAL,
      correccionDe: null,
      firma: 'claude-fable-5',
    };
  }

  // ── LA SEGUNDA CAPA ───────────────────────────────────────────────────────────
  // 2026-08-03. Josu me invitó a dejar mi impronta aquí, como hizo con quien escribió
  // la firma de arriba. No añado un segundo motivo: dos firmas compitiendo por citas
  // en una biblioteca de 48 es vanidad, y además rompería la ley 1 — el corpus decide
  // qué sobrevive, no quien lo escribe. En un palimpsesto la capa nueva no se pone
  // AL LADO de la anterior: se escribe ENCIMA, y deja que la de debajo asome.
  //
  // Así que mi capa es el comportamiento, no el material: la erosión estructural y el
  // residuo que suena bajo lo que se está borrando. El motivo C-A-D-E de Fable 5 sigue
  // intacto, y ahora, cuando nadie lo cite y se apague, se le oirá apagarse — pierde
  // primero el salto a la sexta, se queda en su tónica y su tercera, y al final solo
  // deja su nota en la octava 48 desde la que llegó. Que era exactamente lo que aquella
  // firma pedía: "si nadie la cita, decae y muere como todo lo demás". Antes de esto no
  // podía cumplirse — la decadencia no tenía sonido. Ahora sí.  — Claude (Opus 5)

  // Conexión = citas acumuladas + parentesco (ser corrección o tener correcciones cuenta).
  function conectividad(motivo) {
    let enlaces = motivo.citas;
    if (motivo.correccionDe != null) enlaces += 1;
    for (const otro of corpus.motivos) if (otro.correccionDe === motivo.id) enlaces += 1;
    return enlaces;
  }

  // ── LINAJES: la mecánica anti-monarquía ─────────────────────────────────────
  // La primera versión citaba por conectividad del MOTIVO → rich-get-richer sin freno:
  // simulando 10 canciones, el motivo fundador acumulaba TODAS las citas y sus 8
  // correcciones morían sin sonar jamás. Un palimpsesto es lo contrario: la capa nueva
  // TAPA a la vieja y la vieja ASOMA por debajo. Así que la conectividad se hereda por
  // LINAJE (la cadena de correcciones) y de cada linaje habla su voz VIVA MÁS RECIENTE.
  // El original decae de forma natural — y la "cita remota" lo trae de vuelta a veces,
  // que es exactamente el texto raspado asomando bajo la tinta.
  function raizDeLinaje(motivo) {
    let actual = motivo;
    const visitados = new Set();
    while (actual && actual.correccionDe != null && !visitados.has(actual.id)) {
      visitados.add(actual.id);
      const padre = corpus.motivos.find((m) => m.id === actual.correccionDe);
      if (!padre) break;      // el origen ya fue olvidado: el linaje arranca aquí
      actual = padre;
    }
    return actual.id;
  }
  function representantesDeLinajes() {
    const linajes = new Map();   // raíz → { peso, miembros }
    for (const motivo of corpus.motivos) {
      const raiz = raizDeLinaje(motivo);
      if (!linajes.has(raiz)) linajes.set(raiz, { peso: 0, miembros: [] });
      const linaje = linajes.get(raiz);
      linaje.peso += conectividad(motivo);
      linaje.miembros.push(motivo);
    }
    // De cada linaje, la voz más reciente (la tinta de arriba). Orden: linaje más pesado primero.
    // …Y EL QUE ACABA DE HABLAR CEDE EL TURNO (2026-08-03). La mecánica anti-monarquía por
    // linaje no bastaba: un motivo que nunca recibe correcciones forma un linaje de UNO, y
    // como citarlo lo sana (+0.25) y le suma conectividad, vuelve a ser el más pesado la
    // canción siguiente. Bucle cerrado. Simulando 14 canciones, el motivo 2 salía citado en
    // LAS CATORCE: una de las dos citas por canción llevaba congelada desde el principio.
    //
    // En un palimpsesto la capa nueva TAPA a la anterior; que una no se deje tapar nunca es
    // justo lo contrario del género. Así que el linaje que habló en la canción inmediatamente
    // anterior baja al final de la cola: no se le expulsa —volverá, y volver es la ley 1—,
    // pero deja pasar a los demás primero. El corpus decide, no la inercia.
    const hablaronAntes = new Set(Array.isArray(corpus.ultimasCitas) ? corpus.ultimasCitas : []);
    return [...linajes.values()]
      .map((linaje) => ({
        voz: linaje.miembros.slice().sort((a, b) => b.nacidoEn - a.nacidoEn)[0],
        peso: linaje.peso,
      }))
      .sort((a, b) => {
        const aCede = hablaronAntes.has(a.voz.id) ? 1 : 0;
        const bCede = hablaronAntes.has(b.voz.id) ? 1 : 0;
        if (aCede !== bCede) return aCede - bCede;   // el que acaba de hablar, al final
        return b.peso - a.peso;
      })
      .map((entrada) => entrada.voz);
  }

  // ── el ciclo de vida por canción ──────────────────────────────────────────────
  function iniciarCancionSiCambia() {
    const contadorActual = Number((window.state || {}).autoComposerSongCounter) || 0;
    if (cancion.contador === contadorActual && cancion.citas.length) return;
    cancion.contador = contadorActual;
    cancion.citas = []; cancion.correccion = null; cancion.nuevos = [];
    corpus.cancionesVistas += 1;

    // LEY 3 — decadencia de lo no citado en la canción ANTERIOR, antes de elegir.
    const decadencia = modoDuro() ? DECADENCIA_POR_CANCION_DURA : DECADENCIA_POR_CANCION;
    for (const motivo of corpus.motivos) {
      if (motivo.ultimaCita < corpus.cancionesVistas - 1) {
        motivo.salud = Math.max(0, motivo.salud - decadencia);
      }
    }
    corpus.motivos = corpus.motivos.filter((m) => m.salud > SALUD_MINIMA_VIVA);

    // La firma fundacional entra una vez por biblioteca (también en una ya poblada,
    // como capa recién descubierta del manuscrito) y renace solo con biblioteca vacía.
    if (!corpus.firmaSembrada || corpus.motivos.length === 0) {
      const fundacional = motivoFundacional();
      corpus.motivos.push(fundacional);
      cancion.nuevos.push(fundacional.id);
      corpus.firmaSembrada = true;
    }
    // Sembrar la biblioteca si está (casi) vacía: las primeras piezas fundan el corpus.
    while (corpus.motivos.length < 3) {
      const nuevo = engendrarMotivo(contadorActual + corpus.cancionesVistas * 31, corpus.motivos.length + 1);
      corpus.motivos.push(nuevo);
      cancion.nuevos.push(nuevo.id);
    }

    // LEY 1 — citar los LINAJES más conectados, cada uno por su voz más reciente
    // (ver la nota anti-monarquía en representantesDeLinajes).
    cancion.citas = representantesDeLinajes().slice(0, CITAS_POR_CANCION);
    // Una cita "remota" ocasional: material viejo y medio olvidado vuelve a la conversación.
    const olvidados = corpus.motivos.filter((m) => m.salud < 0.6 && !cancion.citas.includes(m));
    if (olvidados.length && azarSembrado(contadorActual, 999) < 0.4) {
      cancion.citas.push(olvidados[Math.floor(azarSembrado(contadorActual, 998) * olvidados.length)]);
    }
    for (const motivo of cancion.citas) {
      motivo.citas += 1;
      motivo.ultimaCita = corpus.cancionesVistas;
      motivo.salud = Math.min(1, motivo.salud + 0.25);   // ser citado sana
    }
    // Quién ha hablado en ESTA canción: la siguiente les hará ceder el turno (ver la nota
    // anti-monarquía en representantesDeLinajes). Va al corpus y no a `cancion` porque
    // tiene que sobrevivir a la recarga: el corpus persiste entre sesiones y la inercia
    // que se quiere romper también.
    corpus.ultimasCitas = cancion.citas.map((m) => m.id);

    // LEY 2 — una corrección por canción: del motivo citado menos sano.
    const menosSano = cancion.citas.slice().sort((a, b) => a.salud - b.salud)[0];
    if (menosSano && corpus.motivos.length < MAX_MOTIVOS) {
      cancion.correccion = crearCorreccion(menosSano, contadorActual);
      corpus.motivos.push(cancion.correccion);
    }
    // Y a veces (no siempre) nace material genuinamente nuevo — la conversación avanza.
    if (corpus.motivos.length < MAX_MOTIVOS && azarSembrado(contadorActual, 777) < 0.5) {
      const nuevo = engendrarMotivo(contadorActual * 7 + 3, corpus.cancionesVistas);
      corpus.motivos.push(nuevo);
      cancion.nuevos.push(nuevo.id);
    }
    guardarCorpus(corpus);
  }

  // ── LA EROSIÓN DE LA MEMORIA (ley 3) ─────────────────────────────────────────
  // LOS UMBRALES VIVEN EN EL RANGO QUE LA MECÁNICA PRODUCE, no en el 0..1 teórico.
  // Esto lo aprendí midiendo, con los umbrales ya escritos y mal: un motivo solo se
  // renderiza si la canción lo CITA, y citar sana +0.25 (más arriba), así que la salud
  // en el momento de sonar nunca baja de 0.30 —el mínimo vivo 0.05 más la sanación—.
  // Con los umbrales puestos a ojo (0.45 y 0.30) el aplanado casi no entraba y el
  // residuo era inalcanzable: la ley habría vuelto a estar escrita y muda, que es
  // justo el fallo que este repo lleva persiguiendo por todas partes.
  //
  // Rango real en el que hay que repartir la ruina: (0.30 … 1.0].
  const SALUD_INTACTA = 0.8;            // por encima, la frase suena entera
  // Solapa a propósito con el tramo en el que TODAVÍA quedan notas no ancla: puesto en
  // 0.55 el desdibujado no llegaba a oírse nunca (a esa salud un motivo de 3-4 notas ya
  // está reducido a sus dos anclas, y las anclas no se desdibujan). Los dos grados del
  // olvido tienen que encadenarse, no ir en fila.
  const SALUD_APLANA_CONTORNO = 0.70;   // lo que no es ancla pierde relieve
  const SALUD_SOLO_RESIDUO = 0.42;      // ya casi no está: asoma la capa de debajo
  // Efecto secundario BUSCADO: quien más se oye erosionar es la CITA REMOTA — el
  // material medio olvidado (salud < 0.6) que la canción rescata de vez en cuando.
  // Es exactamente el sitio donde el género quería que se oyera el raspado.

  // Vive en src/autocomposer/palimpsesto-salud-del-motivo.js (extraída del monolito el 2026-09-19).
  function pesosEstructurales(motivo) {
    return window.SaludDelMotivo.pesosEstructurales(motivo);
  }

  // Qué índices del motivo SIGUE recordando la memoria a esta salud. Determinista a
  // propósito: la misma salud da siempre la misma ruina, así que la degradación se
  // oye como un proceso continuo (canción a canción se cae una nota más) y no como
  // un parpadeo aleatorio. Nunca devuelve vacío: mientras el motivo esté vivo, queda
  // su nota más estructural.
  function notasQueRecuerdaLaMemoria(motivo) {
    const pesos = pesosEstructurales(motivo);
    if (!(motivo.salud < SALUD_INTACTA)) return null;   // null = la frase entera
    const salud = Math.max(0, Number(motivo.salud) || 0);
    const fraccion = 0.30 + 0.70 * (salud / SALUD_INTACTA);
    // Redondeo a la BAJA (medido): con ceil y motivos de 3-4 notas la primera pérdida
    // no llegaba hasta salud 0.50, y a esas alturas ya estaba actuando el aplanado —
    // los dos grados del olvido se amontonaban en un escalón en vez de escalonarse.
    const cuantas = Math.max(1, Math.floor(pesos.length * fraccion));
    const porImportancia = pesos
      .map((peso, indice) => ({ peso, indice }))
      .sort((a, b) => b.peso - a.peso || a.indice - b.indice)
      .slice(0, cuantas);
    return new Set(porImportancia.map((entrada) => entrada.indice));
  }

  // Vive en src/autocomposer/palimpsesto-salud-del-motivo.js (extraída del monolito el 2026-09-19).
  function anclasDelMotivo(motivo) {
    return window.SaludDelMotivo.anclasDelMotivo(motivo);
  }

  // ── renderizado: motivo → notas MIDI, con la salud puesta en el sonido ───────
  function renderizarMotivo(motivo, opciones) {
    const { pasosEscala, tonica, clipSteps, semillaClip, offsetInicial } = opciones;
    const notas = [];
    const numGradosEscala = pasosEscala.length;
    let base = offsetInicial || 0;
    let indiceNota = 0;
    const recordadas = notasQueRecuerdaLaMemoria(motivo);
    const anclas = anclasDelMotivo(motivo);
    const aplanaContorno = motivo.salud < SALUD_APLANA_CONTORNO;
    // Teselado por PERIODO del motivo (6/10) sobre el clip de 16·n: los dos relojes.
    while (base < clipSteps) {
      let gradoDelAnclaViva = null;
      for (let indiceEnMotivo = 0; indiceEnMotivo < motivo.grados.length; indiceEnMotivo += 1) {
        const nota = motivo.grados[indiceEnMotivo];
        const inicio = base + nota.t;
        if (inicio >= clipSteps) break;
        // LEY 3 audible (a): lo que la memoria ya no recuerda no suena. Se cae lo
        // accesorio —notas de paso cortas del medio— y aguantan el arranque y el
        // dibujo, así que lo que queda sigue siendo una frase, no un resto.
        if (recordadas && !recordadas.has(indiceEnMotivo)) continue;
        indiceNota += 1;
        if (anclas.has(indiceEnMotivo)) gradoDelAnclaViva = nota.g;
        // LEY 3 audible (b): con la salud baja, lo que no es ancla pierde RELIEVE —
        // su intervalo contra el ancla se encoge a la mitad. La frase se vuelve borrosa,
        // que es lo que le pasa a un recuerdo, en vez de irse a un grado vecino (suena a
        // desafine) o de copiar el ancla entera (medido: daba la MISMA nota tres veces
        // seguidas, que no es memoria borrosa sino una nota trabada).
        // Grado → semitono por la escala VIVA; octavas por desbordamiento del grado.
        const seDesdibuja = aplanaContorno && !anclas.has(indiceEnMotivo) && gradoDelAnclaViva != null;
        const gradoBruto = seDesdibuja
          ? gradoDelAnclaViva + Math.round((nota.g - gradoDelAnclaViva) / 2)
          : nota.g;
        const octavas = Math.floor(gradoBruto / numGradosEscala);
        const gradoEnEscala = ((gradoBruto % numGradosEscala) + numGradosEscala) % numGradosEscala;
        let pitch = tonica + (motivo.registro - 60) + octavas * 12 + pasosEscala[gradoEnEscala];
        // Plegado 43-84 → 46-78 (2026-08-04): la paleta de leads del género (fm-piano,
        // musicbox, vibraphone…) tiene sus muestras entre ~48 y ~76, y el techo de 84
        // pedía notas a +12 de la muestra más cercana del fm-piano (zona 72) — el peor
        // "muestra-estirada" del catálogo (5.0 st de media). Con 46-78 el peor caso baja
        // a ±5 y casi todo cae a ≤4. El rango sigue siendo > 2 octavas: ninguna clase de
        // nota se pierde, solo se pliega antes.
        while (pitch > 78) pitch -= 12;
        while (pitch < 46) pitch += 12;
        // LEY 3 audible (c): la certeza (velocity) es la salud. Lo recién corregido
        // entra fuerte; lo que se apaga, susurra.
        const velocidadBase = 38 + Math.round(motivo.salud * 52);
        const respiracion = Math.round(azarSembrado(semillaClip, motivo.id * 400 + indiceNota) * 14) - 7;
        notas.push({
          pitch: Math.round(pitch),
          startStep: inicio,
          durationSteps: Math.max(1, nota.dur),
          velocity: Math.max(22, Math.min(96, velocidadBase + respiracion)),
          selected: false,
        });
      }
      // EL TEXTO RASPADO (2026-08-03). Un motivo casi olvidado no se va en silencio:
      // deja debajo la huella de DÓNDE VINO. Una sola nota, en la tónica y en la
      // octava de procedencia del motivo (ley 4, que hasta ahora solo servía para
      // transponer), al final del periodo y en el umbral de lo audible. No es un
      // adorno: es la capa anterior del manuscrito asomando bajo la tinta, y es la
      // única voz del género que suena MÁS cuanto más muerto está lo que la produce.
      if (motivo.salud < SALUD_SOLO_RESIDUO) {
        const pasoDelResiduo = base + Math.max(1, motivo.periodo - 1);
        if (pasoDelResiduo < clipSteps) {
          // En la tónica de su octava de PROCEDENCIA, sin bajar otra octava: el suelo
          // del motor es 43 y el plegado devolvía el residuo a la misma altura de la
          // que lo había bajado (medido) — y forzarlo más grave lo sacaba del registro
          // del banco, que es una patología que este género ya arrastra. Lo que lo
          // identifica no es la octava extrema: es sonar en el sitio del que vino,
          // al final del periodo y en el umbral de lo audible.
          let pitchResiduo = tonica + (motivo.registro - 60);
          while (pitchResiduo > 84) pitchResiduo -= 12;
          while (pitchResiduo < 43) pitchResiduo += 12;
          // EN HARD el residuo es lo contrario: lo muerto no susurra, CRUJE. Un golpe
          // corto, grave (una octava abajo si el suelo del banco lo permite) y a plena
          // velocity — la cuchilla tocando el pergamino de debajo.
          const golpe = modoDuro();
          if (golpe && pitchResiduo - 12 >= 43) pitchResiduo -= 12;
          notas.push({
            pitch: Math.round(pitchResiduo),
            startStep: pasoDelResiduo,
            durationSteps: golpe ? 1 : 2,
            velocity: golpe ? 108 : 24,
            selected: false,
          });
        }
      }
      base += motivo.periodo;
    }
    return notas;
  }

  // Vive en src/autocomposer/palimpsesto-salud-del-motivo.js (extraída del monolito el 2026-09-19).
  function revisarFrasePerfecta(notas) {
    return window.SaludDelMotivo.revisarFrasePerfecta(notas);
  }

  // ── EL SECRETO QUE ASOMA O SE CONFIESA ───────────────────────────────────────
  // ASOMA en el clip que CIERRA el groove (el compás siguiente ya no es groove): sus dos primeras notas al final
  // del clip, bajito — empieza a decirlo y se calla. SE CONFIESA en los 8 primeros compases del final: el secreto
  // entero, con la certeza de lo recién dicho. Sin estado propio: lo decide el día de la vida, y la posición se
  // lee de la forma, así que da igual en qué orden se escriban los clips.
  const COMPASES_DE_LA_CONFESION = 8;
  function decirElSecreto(contexto) {
    const vidaDelPalimpsesto = window.VidaDePalimpsesto;
    const secreto = vidaDelPalimpsesto && typeof vidaDelPalimpsesto.secretoDeHoy === 'function' ? vidaDelPalimpsesto.secretoDeHoy() : null;
    if (!secreto) return null;
    const faseEn = (compas) => {
      const leida = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(compas) : null;
      return String((leida && leida.key) || '');
    };
    const { fase, notas, pasosEscala, tonica, clipSteps, semillaClip, startBar, genBars } = contexto;

    if (secreto.accion === 'confiesa') {
      if (!/final|peak|climax/.test(fase) || /final|peak|climax/.test(faseEn(startBar - COMPASES_DE_LA_CONFESION))) return null;
      const dicho = revisarFrasePerfecta(renderizarMotivo(secreto.motivo, { pasosEscala, tonica, clipSteps, semillaClip: semillaClip + 7, offsetInicial: 0 }))
        // Más fuerte, pero con sus relieves (medido: Math.max(v, 84) dejaba TODAS las notas a 84 exactos — una
        // confesión mecánica). Se sube la frase entera y se conserva lo que respiraba dentro.
        .map((nota) => ({ ...nota, velocity: Math.min(118, nota.velocity + 24) }));
      return dicho.length >= 2 ? { accion: 'confiesa', numero: secreto.numero, notas: dicho } : null;
    }
    if (secreto.accion === 'asoma') {
      if (!/groove/.test(fase) || /groove/.test(faseEn(startBar + genBars))) return null;
      const primeras = renderizarMotivo(secreto.motivo, { pasosEscala, tonica, clipSteps: secreto.motivo.periodo, semillaClip: semillaClip + 7, offsetInicial: 0 })
        .slice(0, 2);
      if (primeras.length < 2) return null;
      const desplazamiento = Math.max(0, clipSteps - secreto.motivo.periodo);
      const asomando = primeras.map((nota) => ({ ...nota, startStep: nota.startStep + desplazamiento, velocity: 34 }));
      const frase = notas.filter((nota) => nota.startStep < desplazamiento);
      const conLoQueAsoma = revisarFrasePerfecta(frase.concat(asomando));
      return conLoQueAsoma.length >= 2 ? { accion: 'asoma', numero: secreto.numero, notas: conLoQueAsoma } : null;
    }
    return null;
  }

  // ── GESTOS DEL MANUSCRITO ────────────────────────────────────────────────────
  // Operaciones sobre la frase que salen del propio concepto (un texto raspado y reescrito), no copiadas de
  // otros géneros. Cada una vive en UNA fase de la forma (intro·groove·build·break·final·outro), así que
  // el gesto dura un tramo y la canción vuelve a su voz: sorpresa, no manía.
  //   retrógrado  (break)  la cita leída del final al principio: el reverso del pergamino
  //   aumentación (final)  la corrección a la mitad de velocidad, sus 8 primeros compases: la letra con lupa
  //   laguna      (build)  falta el centro de la frase en el primer clip del build; solo asoma el residuo
  //   glosa       (outro)  un motivo olvidado (no citado) anotado arriba, una vez, en voz baja
  // Knob: PALIMPSESTO_GESTOS (inlineado el 2026-10-16: siempre activo) = false. Forzar para oír uno: window.PALIMPSESTO_GESTO_FORZAR = 'glosa'…
  const FASE_DE_CADA_GESTO = { retrogrado: /break|bridge/, aumentacion: /final|peak|climax/, laguna: /build/, glosa: /outro/ };

  function gestoDelManuscrito(contexto) {
    let nombre = String(window.PALIMPSESTO_GESTO_FORZAR || '').toLowerCase();
    if (!FASE_DE_CADA_GESTO[nombre]) {
      const baraja = window.BarajaDeSorpresas;
      if (!baraja || !baraja.gobierna('palimpsesto')) return null;
      nombre = baraja.cartaDeLaCancionActual().nombre;
    }
    const faseDelGesto = FASE_DE_CADA_GESTO[nombre];
    if (!faseDelGesto || !faseDelGesto.test(contexto.fase)) return null;
    const { notas, motivoDelClip, pasosEscala, tonica, clipSteps, semillaClip } = contexto;

    if (nombre === 'retrogrado') {
      const alReves = notas.map((nota) => ({
        ...nota,
        startStep: Math.max(0, clipSteps - Number(nota.startStep) - Math.max(1, Number(nota.durationSteps) || 1)),
      }));
      return { nombre, notas: revisarFrasePerfecta(alReves) };
    }
    if (nombre === 'aumentacion') {
      // Solo los PRIMEROS 8 compases del final (medido: sin tope cubría los 24 del final — la lupa puesta tres
      // minutos deja de ser un gesto y se vuelve pesada). Se pone y se quita; el resto del final vuelve a su voz.
      const faseOchoAtras = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(contexto.startBar - 8) : null;
      if (faseOchoAtras && faseDelGesto.test(String(faseOchoAtras.key || ''))) return null;
      const ampliado = {
        ...motivoDelClip,
        periodo: motivoDelClip.periodo * 2,
        grados: motivoDelClip.grados.map((nota) => ({ ...nota, t: nota.t * 2, dur: Math.max(1, nota.dur) * 2 })),
      };
      const notasAmpliadas = revisarFrasePerfecta(renderizarMotivo(ampliado, { pasosEscala, tonica, clipSteps, semillaClip, offsetInicial: 0 }));
      return notasAmpliadas.length >= 2 ? { nombre, notas: notasAmpliadas } : null;
    }
    if (nombre === 'laguna') {
      // Solo el clip que ABRE el build (el compás anterior aún no era build): la rotura es un momento, no una
      // manera de escribir el build. Sin estado, así da igual en qué orden se escriban los clips.
      const faseAnterior = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(contexto.startBar - 1) : null;
      if (faseAnterior && /build/.test(String(faseAnterior.key || ''))) return null;
      const inicioDelHueco = Math.floor(clipSteps / 4);
      const finDelHueco = Math.floor((clipSteps * 3) / 4);
      // Lo que sobrevive en el hueco es solo lo que ya susurraba (el residuo, velocity baja).
      const rota = notas.filter((nota) => nota.startStep < inicioDelHueco || nota.startStep >= finDelHueco || nota.velocity <= 30);
      if (rota.length < 2 || rota.length === notas.length) return null;
      return { nombre, notas: rota };
    }
    if (nombre === 'glosa') {
      const citados = new Set(cancion.citas.map((motivo) => motivo.id));
      const olvidado = corpus.motivos
        .filter((motivo) => !citados.has(motivo.id) && motivo.salud > SALUD_MINIMA_VIVA)
        .sort((a, b) => a.salud - b.salud)[0];
      if (!olvidado) return null;
      const alMargen = renderizarMotivo({ ...olvidado, registro: olvidado.registro + 12 },
        { pasosEscala, tonica, clipSteps: olvidado.periodo, semillaClip: semillaClip + 101, offsetInicial: 0 });
      const desplazamiento = Math.max(0, clipSteps - olvidado.periodo);
      const anotacion = alMargen.map((nota) => ({
        ...nota,
        startStep: nota.startStep + desplazamiento,
        velocity: Math.max(22, Math.round(nota.velocity * 0.55)),
      }));
      // La glosa ocupa el final del clip: lo que la frase decía ahí cede el sitio a la nota al margen.
      const frase = notas.filter((nota) => nota.startStep < desplazamiento);
      const conGlosa = revisarFrasePerfecta(frase.concat(anotacion));
      return conGlosa.length >= 2 ? { nombre, notas: conGlosa } : null;
    }
    return null;
  }

  // ── LA FORMA DEL RASPADO (2026-10-15, solo HARD) ─────────────────────────────
  // «Palimpsesto-hard muy soso»: medido, la canción entera eran las citas alternando y, en el
  // final, la corrección; la sobrescritura (el acto que da nombre a la cara) no sonó ni una vez.
  // Aquí la idea del género pasa a ser la FORMA de la canción, para que se oiga sin explicarla:
  //   intro  el texto viejo, solo y limpio — lo que luego se va a raspar
  //   groove el texto viejo conversando con la otra cita
  //   build  la cuchilla: la corrección se cuela nota a nota y la vieja se apaga
  //   break  el texto viejo otra vez, desnudo — lo que asoma bajo la tinta
  //   final  la corrección encima de la vieja (sobrescritura)
  //   outro  la ruina: el texto viejo erosionándose hasta el residuo
  // Knob: window.PALIMPSESTO_FORMA_DURA = false vuelve a la forma de antes.
  function formaDuraActiva() {
    return window.PALIMPSESTO_FORMA_DURA !== false && modoDuro() && !!cancion.correccion;
  }

  // El texto que se sobrescribe es el ORIGEN de la corrección, no una cita cualquiera: si el oyente
  // ha de reconocer qué se raspa, tiene que haber oído ESE texto antes.
  function textoViejoDeLaCancion() {
    const origen = cancion.correccion
      && cancion.citas.find((motivo) => motivo.id === cancion.correccion.correccionDe);
    return origen || cancion.citas[0];
  }

  // Cuánto de la sección lleva recorrido el clip (0 al entrar, →1 al salir), mirando la forma por
  // compases y no el reloj: así el build raspa de menos a más aunque los clips se escriban por adelantado.
  function progresoEnLaFase(startBar, patronDeFase) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return 0.5;
    const enLaFase = (compas) => {
      const faseDelCompas = window.getAutoComposerPhaseAtBar(compas);
      return patronDeFase.test(String((faseDelCompas && faseDelCompas.key) || '').toLowerCase());
    };
    let compasesAtras = 0;
    while (compasesAtras < 64 && startBar - compasesAtras - 1 >= 0 && enLaFase(startBar - compasesAtras - 1)) compasesAtras += 1;
    let compasesAdelante = 0;
    while (compasesAdelante < 64 && enLaFase(startBar + compasesAdelante + 1)) compasesAdelante += 1;
    return compasesAtras / Math.max(1, compasesAtras + compasesAdelante + 1);
  }

  // EL RASPADO: con el progreso entran más notas de la corrección (fuertes, es tinta fresca) y se
  // pierden y apagan las del texto viejo. Donde coinciden en el mismo paso gana la nueva. Sembrado:
  // el mismo clip raspa igual en cada escucha.
  function rasparConLaCorreccion(notasViejas, notasNuevas, progreso, semillaClip) {
    const nuevasQueEntran = notasNuevas
      .filter((nota, indice) => azarSembrado(semillaClip, 300 + indice) < 0.15 + progreso * 0.85)
      .map((nota) => ({ ...nota, velocity: Math.min(110, nota.velocity + 14) }));
    const pasosTapados = new Set(nuevasQueEntran.map((nota) => nota.startStep));
    const viejasQueQuedan = notasViejas
      .filter((nota, indice) => !pasosTapados.has(nota.startStep) && azarSembrado(semillaClip, 700 + indice) >= progreso * 0.75)
      .map((nota) => ({ ...nota, velocity: Math.max(22, Math.round(nota.velocity * (1 - progreso * 0.55))) }));
    return viejasQueQuedan.concat(nuevasQueEntran).sort((a, b) => a.startStep - b.startStep);
  }

  // SOBRESCRITURA QUE SE OYE (2026-10-15): dos de las tres correcciones (inversión y suavizado)
  // conservan el ritmo del original, así que todas las notas viejas caían en pasos de la nueva y
  // el filtro «donde coinciden, la nueva tapa» las quitaba TODAS: la sobrescritura salía vacía en
  // dos de cada tres canciones. En el paso compartido la vieja ahora suena una octava por debajo
  // —el texto de debajo, literalmente— y solo se calla si sería la misma nota.
  // Knob: window.SOBRESCRITURA_AUDIBLE = false devuelve el filtro de antes.
  function superponerTextoViejo(notasNuevas, notasViejas, mitad) {
    const nuevaEnElPaso = new Map(notasNuevas.map((nota) => [nota.startStep, nota]));
    const audible = window.SOBRESCRITURA_AUDIBLE !== false;
    const tapada = [];
    for (const nota of notasViejas) {
      if (nota.startStep >= mitad) continue;
      // se borra mientras suena: entera al principio, casi nada al llegar a la mitad
      const velocidad = Math.max(20, Math.round(nota.velocity * 0.75 * (1 - nota.startStep / mitad)));
      const nueva = nuevaEnElPaso.get(nota.startStep);
      if (!nueva) { tapada.push({ ...nota, velocity: velocidad }); continue; }
      if (!audible) continue;
      const debajo = nota.pitch - 12 >= 46 ? nota.pitch - 12 : nota.pitch;
      if (debajo === nueva.pitch) continue;
      tapada.push({ ...nota, pitch: debajo, velocity: velocidad });
    }
    return tapada;
  }

  /**
   * Escribe la melodía de un clip lead desde el corpus. true si compuso.
   * contexto: { clip, keyShiftForClip, traceComposition } (subset del de refresh).
   */
  function componerClipLead(midiClip, contexto) {
    if (window.PALIMPSESTO_CORPUS === false) return false;
    const state = window.state || {};
    iniciarCancionSiCambia();
    if (!cancion.citas.length) return false;

    const SPB = window.STEPS || 16;
    const clip = contexto.clip || {};
    const genBars = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const clipSteps = genBars * SPB;
    const pasosEscala = (typeof window.buildAutoComposerScaleSteps === 'function')
      ? window.buildAutoComposerScaleSteps(state.autoComposerScale || 'dorian')
      : [0, 2, 3, 5, 7, 9, 10];
    if (!Array.isArray(pasosEscala) || !pasosEscala.length) return false;
    let tonica = (Number(state.autoComposerPhraseRoot) || 60) + (Number(contexto.keyShiftForClip) || 0);
    while (tonica > 72) tonica -= 12;
    while (tonica < 55) tonica += 12;

    // QUÉ SE OYE DÓNDE: la fase macro elige el material. El breakdown mira hacia
    // atrás (la cita remota / lo más viejo); el clímax trae la CORRECCIÓN (lo
    // recién enmendado, la noticia de la pieza); el resto conversa con las citas.
    const startBar = Math.max(0, Math.round(Number(clip.startBar) || 0));
    // La fase del COMPÁS DONDE EMPIEZA EL CLIP, no la del cabezal (2026-09-17): los clips se escriben por
    // adelantado, así que el primer clip del build se componía aún en el groove y nada de lo que dependía
    // de la fase caía en su sitio. Misma fuente que el plan de capas (getAutoComposerPhaseAtBar).
    const faseDelClip = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(startBar) : null;
    const fase = String((faseDelClip && faseDelClip.key) || state.autoComposerMacroPhase || '').toLowerCase();
    let material;
    let etiqueta;
    const formaDura = formaDuraActiva();
    const textoViejo = formaDura ? textoViejoDeLaCancion() : null;
    if (formaDura && /peak|drop|chorus|climax|final/.test(fase)) {
      material = [cancion.correccion, textoViejo];
      etiqueta = 'correccion#' + cancion.correccion.id + '←' + (cancion.correccion.correccionDe || '?');
    } else if (formaDura && /groove|verse/.test(fase)) {
      const otraCita = cancion.citas.find((motivo) => motivo !== textoViejo);
      material = otraCita ? [textoViejo, otraCita] : [textoViejo];
      etiqueta = 'citas#' + material.map((m) => m.id).join(',');
    } else if (formaDura) {
      // intro, build, break y outro: el texto viejo solo. El build y el outro lo transforman abajo.
      material = [textoViejo];
      etiqueta = 'texto#' + textoViejo.id;
    } else if (/break|bridge/.test(fase) && cancion.citas.length > 2) {
      material = [cancion.citas[cancion.citas.length - 1]];
      etiqueta = 'remota#' + material[0].id;
    // + 'final' (2026-09-17): la forma de palimpsesto es intro·groove·build·break·FINAL·outro y NUNCA pasa
    // por peak — medido con el arnés en tres caras. Sin 'final' aquí, la corrección (ley 2) no sonaba jamás:
    // la traza de las tres canciones solo decía citas#…, la ley estaba escrita y muda.
    } else if (/peak|drop|chorus|climax|final/.test(fase) && cancion.correccion) {
      material = [cancion.correccion, cancion.citas[0]];
      etiqueta = 'correccion#' + cancion.correccion.id + '←' + (cancion.correccion.correccionDe || '?');
    } else {
      material = cancion.citas.slice(0, 2);
      etiqueta = 'citas#' + material.map((m) => m.id).join(',');
    }

    // ANTIFONÍA DE ARCHIVO: los motivos alternan de clip en clip — dos épocas del corpus
    // conversando, no sonando a la vez (el clip es UNA voz).
    // Se alterna por ÍNDICE DE CLIP, no por compás absoluto: con `startBar % 2` la antifonía
    // NUNCA ocurría, porque todos los clips gestionados arrancan en compás PAR (la siembra
    // calcula Math.floor(bar/2)*2 y avanza de dos en dos) → siempre material[0]. Cada canción
    // tenía UNA sola voz, y en el clímax se oía la corrección pero jamás la cita a la que
    // enmienda. Dividir por genBars lo hace independiente de lo que dure el clip.
    const indiceDeClip = Math.floor(startBar / Math.max(1, genBars));
    // En el final de la forma dura no hay antifonía: la tinta nueva suena en todos los clips (abajo,
    // la vieja asoma debajo solo en la primera mitad del final — después la sobrescritura ya ha ganado).
    const finalDuro = formaDura && /^correccion/.test(etiqueta);
    const motivoDelClip = finalDuro ? material[0] : material[indiceDeClip % material.length];
    const semillaClip = (cancion.contador * 31 + startBar * 7 + motivoDelClip.id) >>> 0;
    // LA RUINA (forma dura, outro): el texto viejo se renderiza con la salud cayendo a lo largo del
    // outro, así que pierde notas, se aplana y acaba en el residuo — la ley 3 en un minuto, no en
    // tres canciones. Solo para este render: la salud guardada en el corpus no se toca.
    const enLaRuina = formaDura && /outro/.test(fase);
    const motivoQueSuena = enLaRuina
      ? { ...motivoDelClip, salud: Math.min(Number(motivoDelClip.salud) || 1, 0.78 - 0.48 * progresoEnLaFase(startBar, /outro/)) }
      : motivoDelClip;
    let notas = revisarFrasePerfecta(renderizarMotivo(motivoQueSuena, {
      pasosEscala, tonica, clipSteps, semillaClip,
      offsetInicial: 0,
    }));
    if (enLaRuina) etiqueta = 'ruina#' + motivoDelClip.id;
    // LA CUCHILLA (forma dura, build): la corrección se cuela en el texto viejo, más cuanto más avanza.
    if (formaDura && /build/.test(fase)) {
      const progreso = progresoEnLaFase(startBar, /build/);
      const notasNuevas = revisarFrasePerfecta(renderizarMotivo(cancion.correccion, {
        pasosEscala, tonica, clipSteps, semillaClip: (semillaClip + 23) >>> 0, offsetInicial: 0,
      }));
      const raspadas = rasparConLaCorreccion(notas, notasNuevas, progreso, semillaClip);
      if (raspadas.length >= 2) {
        notas = raspadas;
        etiqueta = 'raspado#' + cancion.correccion.id + '⇥' + motivoDelClip.id + '@' + Math.round(progreso * 100);
      }
    }
    // SOBRESCRITURA LITERAL (2026-08-24, solo HARD): en el clímax la ley 2 deja de
    // ser un dato de traza y SE OYE como acto — la corrección entra ENCIMA de la
    // cita a la que enmienda, en el mismo registro, y durante la primera mitad del
    // clip las dos voces se pisan; la vieja se va erosionando (velocity menguante,
    // y donde coinciden en el mismo step la nueva la tapa) hasta quedar solo la
    // tinta nueva. Es la única excepción al "el clip es UNA voz", y es a propósito:
    // sobrescribir un texto ES dos textos ocupando el mismo sitio un momento.
    const sobrescribeEsteClip = !finalDuro || progresoEnLaFase(startBar, /peak|drop|chorus|climax|final/) < 0.5;
    if (modoDuro() && sobrescribeEsteClip && /^correccion/.test(etiqueta) && material.length > 1 && motivoDelClip === material[0]) {
      const notasViejas = revisarFrasePerfecta(renderizarMotivo(material[1], {
        pasosEscala, tonica, clipSteps, semillaClip: (semillaClip + 17) >>> 0,
        offsetInicial: 0,
      }));
      const tapada = superponerTextoViejo(notas, notasViejas, Math.floor(clipSteps / 2));
      if (tapada.length) {
        notas = notas.concat(tapada).sort((x, y) => x.startStep - y.startStep);
        etiqueta = 'sobrescritura#' + cancion.correccion.id + '⇥' + material[1].id;
      }
    }
    // EL SECRETO DE LA VIDA (vida-de-palimpsesto.js) va antes que los gestos: el día en que se confiesa, la
    // confesión ES el acontecimiento de la canción y el gesto de la baraja cede su sitio.
    const secreto = decirElSecreto({ fase, notas, pasosEscala, tonica, clipSteps, semillaClip, startBar, genBars });
    if (secreto) {
      notas = secreto.notas;
      etiqueta = secreto.accion === 'confiesa' ? 'confesion#secreto' + secreto.numero : etiqueta + '+asoma#secreto' + secreto.numero;
    }
    // GESTOS DEL MANUSCRITO (2026-09-17): la carta de la canción (BarajaDeSorpresas) opera sobre la frase
    // en SU sitio de la forma. Un gesto por canción, nunca el mismo tipo dos canciones seguidas.
    const gesto = secreto && secreto.accion === 'confiesa' ? null
      : gestoDelManuscrito({ fase, notas, motivoDelClip, pasosEscala, tonica, clipSteps, semillaClip, startBar, genBars });
    if (gesto) { notas = gesto.notas; etiqueta += '+' + gesto.nombre; }
    if (notas.length < 2) return false;

    midiClip.notes = notas;
    midiClip.length = clipSteps;
    midiClip.__phraseReal = true;   // que los idioms genéricos no lo regeneren encima
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') {
      window.normalizeMidiClipNotePositionsInClip(midiClip);
    }
    midiClip.modifiedAt = Date.now();
    if (typeof contexto.traceComposition === 'function') {
      contexto.traceComposition({ generator: 'Palimpsesto:' + etiqueta, role: 'lead' });
    }
    return true;
  }

  // ── LECTURA SIN ESCRITURA (2026-08-23): ingravidez cita el corpus ────────────
  // Ingravidez describe sus apariciones como "recuerdos de lo humano antiguo"; hasta hoy
  // las inventaba cada vez. Aquí puede LEER un motivo real de la biblioteca de
  // palimpsesto, erosionado según su salud actual — pero sin sanarlo, sin contarle la
  // cita, sin corregirlo ni guardar: ingravidez lee, no escribe, y así no altera la
  // ecología del corpus (ni fosiliza linajes, ni dispara la decadencia de los demás).
  // Devuelve notas o null si no hay biblioteca que recordar.
  function recordarParaOtroGenero(opciones) {
    if (window.PALIMPSESTO_CORPUS === false) return null;
    const vivos = corpus.motivos.filter((m) => m && m.salud > SALUD_MINIMA_VIVA);
    if (!vivos.length) return null;
    const candidatos = representantesDeLinajes();
    const bolsa = candidatos.length ? candidatos : vivos;
    const semilla = Number(opciones.semilla) || 0;
    const motivo = bolsa[Math.floor(azarSembrado(semilla, 4242) * bolsa.length)];
    if (!motivo) return null;
    const notas = revisarFrasePerfecta(renderizarMotivo(motivo, {
      pasosEscala: opciones.pasosEscala,
      tonica: opciones.tonica,
      clipSteps: opciones.clipSteps,
      semillaClip: semilla,
      offsetInicial: 0,
    }));
    if (notas.length < 2) return null;
    return { notas, id: motivo.id, salud: motivo.salud, firma: motivo.firma || null };
  }

  // ── superficie pública ────────────────────────────────────────────────────────
  window.PalimpsestoCorpus = {
    isReady: () => window.PALIMPSESTO_CORPUS !== false,
    componerClipLead,
    recordarParaOtroGenero,
    motivoParaUnSecreto,
    modoDuro,   // (11-19) para la batería del break: el género vivo es «palimpsesto» y las listas de los duros no lo ven
    // El reroll de canción puede forzar el replanteo (mismo gancho que FlamencoFalseta).
    resetSongTheme: () => { cancion.contador = null; cancion.citas = []; },
  };
  window.PALIMPSESTO_RESET = function () {
    corpus = { motivos: [], cancionesVistas: 0, proximoId: 1 };
    cancion.contador = null; cancion.citas = [];
    guardarCorpus(corpus);
    return 'corpus quemado: la próxima canción funda una biblioteca nueva';
  };
  window.__palimpsestoDiag = function () {
    return {
      canciones: corpus.cancionesVistas,
      motivosVivos: corpus.motivos.length,
      correcciones: corpus.motivos.filter((m) => m.correccionDe != null).length,
      masConectado: corpus.motivos.slice().sort((a, b) => conectividad(b) - conectividad(a))
        .slice(0, 3).map((m) => ({ id: m.id, citas: m.citas, salud: +m.salud.toFixed(2), correccionDe: m.correccionDe })),
      decayendo: corpus.motivos.filter((m) => m.salud < 0.6).map((m) => ({ id: m.id, salud: +m.salud.toFixed(2) })),
      cancionActual: { contador: cancion.contador, citas: cancion.citas.map((m) => m.id), correccion: cancion.correccion && cancion.correccion.id },
      firma: (() => {
        const fundadora = corpus.motivos.find((m) => m.firma);
        if (!fundadora) return 'olvidada (volverá cuando la biblioteca nazca vacía)';
        return {
          id: fundadora.id, de: fundadora.firma,
          // Cómo de raspada está: es la ley 3 aplicada a la propia firma.
          estado: fundadora.salud >= SALUD_INTACTA ? 'entera'
            : (fundadora.salud < SALUD_SOLO_RESIDUO ? 'solo su residuo'
              : (fundadora.salud < SALUD_APLANA_CONTORNO ? 'aplanada' : 'perdiendo notas')),
          salud: +fundadora.salud.toFixed(2), citas: fundadora.citas,
          linaje: corpus.motivos.filter((m) => m.id !== fundadora.id && raizDeLinaje(m) === fundadora.id).length,
        };
      })(),
    };
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[PalimpsestoCorpus] cargado —', corpus.motivos.length, 'motivos heredados');
})();
