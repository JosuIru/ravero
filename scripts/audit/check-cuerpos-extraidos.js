#!/usr/bin/env node
/**
 * GUARDIÁN: lo extraído del monolito debe ser IDÉNTICO a lo que salió de él.
 *
 * Nace el 2026-09-14, del segundo fallo del troceo de `refresh-managed-clip-midi.js`.
 * Sacar una familia a su propio archivo es mecánico salvo por un detalle: los ayudantes
 * que se quedan atrás hay que reescribirlos como `window.UtilesDeClipMidi.x`. Ahí se
 * cuelan errores que NO son de sintaxis y que nadie ve leyendo:
 *
 *   · guardas `typeof ayudante === 'function'` que no llevan paréntesis, se escapan del
 *     reemplazo, y en el módulo dan "undefined" → la rama alternativa, en silencio
 *     (reggae, ska y acústico compusieron distinto);
 *   · dobles prefijos `window.UtilesDeClipMidi.window.UtilesDeClipMidi.x` por aplicar el
 *     mismo reemplazo dos veces (el boom bap del hiphop).
 *
 * Los dos los cazó `clip-midi-fingerprint`, que es la vara de verdad — pero cuesta
 * minutos y un Chrome. Esta es la vara BARATA y estática: compara el cuerpo de cada
 * función extraída con el del monolito ANTES del troceo (commit de referencia), tras
 * normalizar los prefijos del namespace. Corre en un segundo y dice el nombre exacto.
 *
 * No sustituye a la huella: esto prueba que el TEXTO es el mismo, no que el
 * comportamiento lo sea. Para un troceo mecánico, las dos cosas juntas bastan.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const MONOLITO = 'src/autodj/refresh-managed-clip-midi.js';
// Último commit con el monolito entero, antes de que saliera la primera familia.
const REFERENCIA = '296313a9';
const MODULOS = [
  'bajo-de-clip.js', 'balkan-de-clip.js', 'celta-de-clip.js', 'comping-de-clip.js',
  'electronica-que-pulsa.js', 'electronica-que-sostiene.js', 'flamenco-de-clip.js',
  'guitarras-de-clip.js', 'ingravidez-frase-fantasmal.js', 'ingravidez-sostenidos.js',
  'percusion-de-genero.js', 'ritmicas-de-genero.js', 'seccion-orquestal-de-clip.js',
  'idiomas-de-mundo.js', 'acabado-saneo-y-registro.js', 'acabado-fraseo-y-dinamica.js',
  'acabado-tema-y-gancho.js', 'clip-notes-generico.js', 'melodico-secundario.js',
  'lead-con-modelo.js', 'frase-real-y-tema.js', 'ritmica-desde-patron.js',
].map((n) => path.join('src/autodj', n));

// YA EDITADAS A PROPÓSITO. Sacar una familia del monolito sirve justamente para poder
// tocarla, así que en cuanto alguien la edita su cuerpo deja de ser el original — y eso es
// un éxito, no un fallo. Se anotan aquí una a una, con el motivo, en vez de excluir el
// archivo entero: las otras funciones del mismo archivo siguen vigiladas.
const EDITADAS_A_PROPOSITO = {
  'src/autodj/lead-con-modelo.js::anclarSostenidasAlAcordeDelCompas':
    'el umbral de «nota tenida» sale de una tabla por género (trance: medio compás) en vez del 4 fijo (9d1e6574e, 2026-11-16)',
  'src/autodj/ingravidez-sostenidos.js::aplicarFantasmaIngravidezAlLead':
    'solo un comentario: fuera el nombre de un artista (norma: los referentes nunca en el código, 2026-11-10)',
  'src/autodj/percusion-de-genero.js::generarPercIndustrial':
    'las chapas las elige la canción (juegoDeChapa): las notas de antes solo tocaban 4 de los 14 golpes del banco (2026-10-31)',
  'src/autodj/comping-de-clip.js::generarAcompClasico':
    'el bucle de 8 compases solo si la armonía se repite (BucleDeClip.compasesAEscribir), huella idéntica en 30 géneros (2026-10-24)',
  'src/autodj/guitarras-de-clip.js::generarFingerpickingAcustico':
    'la cara romance lleva su arpegio de tres en tres con el pulgar solo en el 1, y el director no se lo ralea (juez de caras, 2026-12-07)',
  'src/autodj/guitarras-de-clip.js::generarPompeGypsy':
    'el bucle de 8 compases solo si la armonía se repite (BucleDeClip.compasesAEscribir), huella idéntica en 30 géneros (2026-10-24)',
  'src/autodj/ritmicas-de-genero.js::generarRitmicaCountry':
    'el bucle de 8 compases solo si la armonía se repite (BucleDeClip.compasesAEscribir), huella idéntica en 30 géneros (2026-10-24)',
  'src/autodj/bajo-de-clip.js::aplicarFirmaOrbitaAlBajo':
    'la firma de la órbita se sigue afinando aquí (7999477d2: el ♭2 frigio de la oscura y el sitio que deja el bajo de groove)',
  'src/autodj/bajo-de-clip.js::existeLaPistaQueRecibeElGrave':
    'catch con solo un comentario → RedDeFallos.avisar con ese comentario como motivo (PLAN-DIEZ F9.5, 2026-10-16)',
  'src/autodj/percusion-de-genero.js::generarLoopBoomBap':
    'catch con solo un comentario → RedDeFallos.avisar con ese comentario como motivo (PLAN-DIEZ F9.5, 2026-10-16)',
  'src/autodj/guitarras-de-clip.js::generarChankFunk':
    'cabecera: knob inlineado anotado como siempre activo (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/bajo-de-clip.js::generarRiffDeBajoBanda':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/balkan-de-clip.js::generarRespuestaBrassBalkan':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/celta-de-clip.js::secuenciaDeTonadaCelta':
    'el aire (metro libre) toca la tonada con cada valor al doble: su carta pide notas de ≥4 pasos (juez de caras, 2026-11-30)',
  'src/autodj/celta-de-clip.js::generarTonadaCeltaReal':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/guitarras-de-clip.js::generarSkank':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/acabado-saneo-y-registro.js::apartarseDelProtagonista':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/acabado-saneo-y-registro.js::quitarUnisonosExactos':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/acabado-fraseo-y-dinamica.js::alternarRitmicaConElArp':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/acabado-fraseo-y-dinamica.js::resolverLaSuspensionDelClip':
    'los metales esperan a la tercera en los compases con retardo 4-3 (roce brass+pad de gospel, barrido 2026-12-16)',
  'src/autodj/acabado-fraseo-y-dinamica.js::aplicarRespiracionOrquestal':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/acabado-fraseo-y-dinamica.js::aplicarLlamadaRespuestaInvitado':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/acabado-tema-y-gancho.js::aplicarTemaEnPortadora':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/clip-notes-generico.js::generarDesdeClipNotes':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica 27a6e099 en 8 géneros (PLAN-DIEZ F9.1, 2026-10-16)',
  'src/autodj/electronica-que-pulsa.js::generarStabHipnotico':
    'la respiración y el «roto» del stab van con azar sembrado por compás, no Math.random: la canción del enlace se repite (PLAN-DIEZ F5.2, 2026-10-16)',
  'src/autodj/bajo-de-clip.js::generarLineaDeBajo':
    'el bajo de órbita sigue a la sección: blancas, galope, sostenido (ORBITA_BAJO_POR_SECCION, 2026-10-15)',
  'src/autodj/acabado-fraseo-y-dinamica.js::aplicarDinamicaDeSeccion':
    'en el pico, los acordes de las caras con fraseo en onda pegan igual pero no se parten (FRASEO_EN_ONDA, 8172f9af, 2026-10-11)',
  'src/autodj/ritmicas-de-genero.js::generarAcompanamientoFusion':
    'los acordes tenidos suman la séptima en los géneros que la piden: deephouse (SEPTIMA_EN_HOUSE, 2026-10-10)',
  'src/autodj/idiomas-de-mundo.js::generarHeterofoniaNey':
    'la heterofonía del ney dobla la pista de voz que le pase el contexto (segunda voz del alma, capas-del-alma.js, 9d2497bb) (2026-10-07)',
  'src/export/exciter-de-radio.js::montarExciterDeGravesEnRender':
    'el exciter se engancha al nodo de fader del canal melódico cuando existe (fader al instante, 00c184bd) (2026-10-06)',
  'src/export/puerta-de-calidad-de-radio.js::aplicarNivelCalidadRadio':
    'el móvil sube a 32 kHz con 1,7× y vuelve a 24 k por debajo de 1,2× y nunca con el colchón lleno (2026-10-07)',
  'src/autodj/electronica-que-pulsa.js::velocidadDeArpConForma':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/ingravidez-frase-fantasmal.js::generarFraseFantasmalIngravidez':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/ritmicas-de-genero.js::generarRitmicaPop':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/seccion-orquestal-de-clip.js::figuraDeCuerdaPara':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/seccion-orquestal-de-clip.js::figuraDeMetalesPara':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/seccion-orquestal-de-clip.js::figuraDeFuellePara':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/acabado-fraseo-y-dinamica.js::aplicarAireDeFinDeFrase':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/acabado-fraseo-y-dinamica.js::aplicarCadenciaDePeriodo':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/acabado-tema-y-gancho.js::aplicarStutterPreDrop':
    'la subida de octava del redoble pre-drop cabe bajo el techo del sinte; si no, sube desde abajo (FRASE_BAJO_EL_TECHO, 2026-10-15)',
  'src/autodj/acabado-tema-y-gancho.js::aplicarFinalDeBanda':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/autodj/lead-con-modelo.js::generarLeadConModelo':
    'knobs MADUROS inlineados con knobs:inlinear, huella idéntica (2b0bf24f) (2026-10-06)',
  'src/export/puerta-de-calidad-de-radio.js::puertaDeCalidad':
    'knob MADURO RADIO_GANANCIA_POR_CANCION inlineado con inlinear-knobs.js (2026-10-20)',
  'src/export/exciter-de-radio.js::envolverSalidaConExciterRadio':
    'knob MADURO RADIO_EXCITER_EN_RENDER inlineado con inlinear-knobs.js: el exciter de salida ya no existe, solo el del render (2026-10-20)',
  'src/export/exciter-de-radio.js::forzarSalidaDirectaRadio':
    'catch mudos anotados con RedDeFallos.anotar (anotar-catch-mudos.js), sin cambio de lógica (2026-10-17)',
  'src/export/exciter-de-radio.js::refrescarExciterDeRadio':
    'catch mudos anotados con RedDeFallos.anotar (anotar-catch-mudos.js), sin cambio de lógica (2026-10-17)',
  'src/export/exciter-de-radio.js::asegurarBaseRadioElectronica':
    'catch mudos anotados con RedDeFallos.anotar (anotar-catch-mudos.js), sin cambio de lógica (2026-10-17)',
  'src/autodj/bajo-de-clip.js::aplicarJerarquiaBajoSecundario':
    'knobs MADUROS inlineados con inlinear-knobs.js --literal, huella 534a91a8 idéntica (2026-10-17)',
  'src/autodj/balkan-de-clip.js::sanearAcordeonBalkanFinal':
    'el aksak dura medio compás (REJILLA_AKSAK de balkan-idiom): el pah que manda es el 1 de cada ciclo y dura ≤2 pasos (PLAN-CICLOS-NO-16, 2026-10-29)',
  'src/autodj/balkan-de-clip.js::generarAcordesBalkan':
    'knobs MADUROS inlineados con inlinear-knobs.js --literal, huella 534a91a8 idéntica (2026-10-17)',
  'src/autodj/electronica-que-sostiene.js::generarPadLiquido':
    'knobs MADUROS inlineados con inlinear-knobs.js --literal, huella 534a91a8 idéntica (2026-10-17)',
  'src/autodj/flamenco-de-clip.js::generarRasgueoFlamenco':
    'knobs MADUROS inlineados con inlinear-knobs.js (ramas con let/const sin choque de nombres), huella 534a91a8 idéntica (2026-10-17)',
  'src/autodj/frase-real-y-tema.js::aplicarTemaDeCancionAlLead':
    'knobs MADUROS inlineados con inlinear-knobs.js (ramas con let/const sin choque de nombres), huella 534a91a8 idéntica (2026-10-17)',
  'src/autodj/comping-de-clip.js::generarMontuno':
    'Math.random → tiradaDelCompas (el dado del compás de la canción, PLAN-DIEZ F5.2 AZAR_SEMBRADO, 2026-10-19)',
  'src/autodj/comping-de-clip.js::generarBatidaBossa':
    'Math.random → tiradaDelCompas (el dado del compás de la canción, PLAN-DIEZ F5.2 AZAR_SEMBRADO, 2026-10-19)',
  'src/autodj/comping-de-clip.js::generarCompingJazzGuitarra':
    'la 7ª de respaldo de la guitarra, la del piano: sobre la raíz prestada pedía 7ª mayor contra la 7ª menor del piano (JAZZ_GUITARRA_SEPTIMA_DEL_PIANO, 2026-10-17)',
  'src/autodj/comping-de-clip.js::generarCompingJazz':
    'voicing sin raíz 3ª-5ª-7ª-9ª en vez de raíz-3ª-7ª (voicingDeJazz, JAZZ_VOICING_SIN_RAIZ, 2026-10-06)',
  'src/autodj/celta-de-clip.js::generarConjuntoCelta':
    'el zortziko en 5/8: rasgueo en sus 5 corcheas (PATRONES_ZORTZIKO) y bordón partido en el 2º apoyo del 2+3 (ZORTZIKO_58, 2026-10-03)',
  'src/autodj/acabado-saneo-y-registro.js::rellenarClipHastaSuDuracion':
    'la copia del bloque se transporta a la raíz registrada del compás de destino, nunca en batería ni efectos (F2 tanda 7, 2026-11-05)',
  'src/autodj/acabado-saneo-y-registro.js::plegarRegistroDeCapasAgudas':
    'el golpe que no cabe en la ventana se queda en la octava que menos se sale, en vez de caer una octava bajo el suelo (PLIEGUE_MENOR_DESBORDE, 2026-10-01)',
  'src/autodj/acabado-saneo-y-registro.js::aplicarDirectorDeFrasePorPapel':
    'el raleo de los clips de papel rítmico conserva la figura: tope por ataques, decidido por sección (RALEO_CONSERVA_LA_FIGURA, 2026-10-01)',
  'src/autodj/frase-real-y-tema.js::desplegarTemaReprise':
    "'climax' (el pico del arco étnico) cuenta como sección fuerte: el tema vuelve también ahí (2026-10-01)",
  'src/autodj/ritmica-desde-patron.js::generarRitmicaDesdePatron':
    "'climax' (el pico del arco étnico) toca el sabor 'lleno', no el de verso (2026-10-01)",
  'src/autodj/electronica-que-pulsa.js::generarArpTrance':
    'ARP_POR_RECETA vive dentro; se le añadió la firma de la cara techno·bunker (2026-09-14)',
  'src/autodj/electronica-que-sostiene.js::generarPadTrance':
    'el colchón alto se pliega a la tesitura del banco real que lo toca (58c351bd, 2026-09-16)',
  'src/autodj/electronica-que-pulsa.js::generarStabHouse':
    'el acorde que se revela por sección y pan por voz (forma-del-material.js, 2026-09-16)',
  'src/autodj/electronica-que-pulsa.js::generarAcordeDeTechnoConCola':
    'el golpe del acorde de techno dura dos pasos, no tres (carta de deep-dub, 2026-10-30)',
  'src/autodj/electronica-que-pulsa.js::generarLinea303':
    'la 303 muta un paso por bloque y vuelve al original en el drop (forma-del-material.js, 2026-09-16)',
  'src/autodj/ingravidez-sostenidos.js::generarSostenidosIngravidez':
    'deriva estéreo lentísima de las capas en modo sueño (SUENO_DERIVA_ESTEREO, 2026-09-18)',
  'src/autodj/acabado-fraseo-y-dinamica.js::aplicarAnticiposDeFrase':
    'la última nota antes de un silencio se sostiene (NOTA_FINAL_SE_SOSTIENE, 2ff82bfb, 2026-09-23)',
  'src/autodj/acabado-fraseo-y-dinamica.js::aplicarFraseoAlSalir':
    'la última nota antes de un silencio se sostiene (NOTA_FINAL_SE_SOSTIENE, 2ff82bfb, 2026-09-23)',
  'src/autodj/frase-real-y-tema.js::generarFraseRealDeBanco':
    'la nota movida por la variación del hook vuelve a la escala (2026-09-24)',
  'src/autodj/acabado-saneo-y-registro.js::sostenerElColchon':
    'el acorde no es una línea: las voces de un ataque comparten final y solo se alarga (2026-09-23)',
  'src/autodj/melodico-secundario.js::generarMelodicoSecundario':
    'los strings de gypsyswing llevan notas guía con conducción de voces (COLCHON_GITANO_GUIAS, 2026-09-29)',
};

let original;
try {
  original = execFileSync('git', ['show', `${REFERENCIA}:${MONOLITO}`], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n');
} catch (e) {
  console.error(`  No se pudo leer ${MONOLITO} en ${REFERENCIA} (${e.message}). Guardián ABORTADO — no apruebo sin comparar.`);
  process.exit(1);
}

function cuerpoDeFuncion(lineas, nombre) {
  const inicio = lineas.findIndex((l) => l.startsWith(`  function ${nombre}(`));
  if (inicio < 0) return null;
  const fin = lineas.findIndex((l, i) => i > inicio && l === '  }');
  return fin < 0 ? null : lineas.slice(inicio, fin + 1).join('\n');
}

// El único cambio legítimo del troceo: lo que se quedó en el monolito se llama por el
// namespace de utilidades, y lo que salió a otra familia, por el suyo. Se deshace aquí
// para comparar contra el original. Los renombrados son pocos y se listan uno a uno: si
// un día hay muchos, es señal de que el troceo dejó de ser mecánico.
const RENOMBRADOS = [
  ['window.UtilesDeClipMidi.semillaEstableDeVariante', 'stableClipVariantSeed'],
  ['window.SeccionOrquestalDeClip.aplicarSueloDeCuerdas', 'aplicarSueloDeCuerdasOrquestales'],
  ['window.SostenidosIngravidez.aplicarFantasmaAlLead', 'aplicarFantasmaIngravidezAlLead'],
  ['window.FlamencoDeClip.sanearClipFinal', 'sanearClipFlamencoFinal'],
  ['window.CeltaDeClip.generarTonadaReal', 'generarTonadaCeltaReal'],
];
const NAMESPACES = /window\.(?:UtilesDeClipMidi|SeccionOrquestalDeClip|IdiomasDeMundo|GuitarrasDeClip|CeltaDeClip|FlamencoDeClip|SostenidosIngravidez|FraseRealYTema)\./g;
function sinPrefijoDeNamespace(texto) {
  let t = texto;
  for (const [antes, despues] of RENOMBRADOS) t = t.split(antes).join(despues);
  return t.replace(NAMESPACES, '');
}

const divergentes = [];
const editadas = [];
let comparadas = 0;
for (const rel of MODULOS) {
  const ruta = path.join(RAIZ, rel);
  if (!fs.existsSync(ruta)) continue;
  const lineas = fs.readFileSync(ruta, 'utf8').split('\n');
  for (const linea of lineas) {
    const m = linea.match(/^ {2}function ([A-Za-z_$][\w$]*)\(/);
    if (!m) continue;
    const enOriginal = cuerpoDeFuncion(original, m[1]);
    if (enOriginal === null) continue; // función nacida después del troceo: nada que comparar
    comparadas += 1;
    const clave = `${rel}::${m[1]}`;
    if (EDITADAS_A_PROPOSITO[clave]) { editadas.push(clave); continue; }
    if (sinPrefijoDeNamespace(enOriginal) !== sinPrefijoDeNamespace(cuerpoDeFuncion(lineas, m[1]))) {
      divergentes.push(clave);
    }
  }
}

// ── SEGUNDA COMPROBACIÓN: que el namespace al que se apunta EXISTA ────────────
// Nace del tercer fallo de portado (2026-09-14) y de un punto ciego de la comprobación de
// arriba: al normalizar los prefijos para comparar, un prefijo EQUIVOCADO se ve idéntico
// al original. `window.UtilesDeClipMidi.capMelodicClipDensity` pasaba el test de cuerpo y
// en runtime era `undefined(...)` — un TypeError que el try/catch de turno se tragaba, sin
// una línea en consola y con la música compuesta de otra manera. Aquí se comprueba que
// cada `window.<Namespace>.<clave>` que usan los módulos extraídos esté realmente definida.
const NS_DE_ESTE_TROCEO = /^(UtilesDeClipMidi|[A-Z][\w$]*DeClip|[A-Z][\w$]*DeGenero|Electronica[\w$]*|Acabado[\w$]*|FraseFantasmalIngravidez|SostenidosIngravidez|IdiomasDeMundo|RitmicasDeGenero|SeccionOrquestalDeClip|PercusionDeGenero|ClipNotesGenerico|MelodicoSecundario|LeadConModelo|FraseRealYTema|GuitarrasDeClip)$/;
const clavesPorNs = {};
// + los ayudantes que nacieron FUERA del monolito y que los módulos extraídos llaman (2026-10-24: BucleDeClip).
const AYUDANTES_NUEVOS = ['src/autodj/bucle-de-clip.js'];
const fuentes = [path.join(RAIZ, MONOLITO), ...AYUDANTES_NUEVOS.map((m) => path.join(RAIZ, m)), ...MODULOS.map((m) => path.join(RAIZ, m))].filter((f) => fs.existsSync(f));
for (const ruta of fuentes) {
  const texto = fs.readFileSync(ruta, 'utf8');
  // Por LÍNEAS y no con una regex de bloque: un `window.__loQueSea = {` anterior en el
  // archivo se tragaba el bloque del namespace y dejaba sus claves sin registrar.
  const filas = texto.split('\n');
  for (let i = 0; i < filas.length; i += 1) {
    const abre = filas[i].match(/^ {2}window\.([A-Za-z_$][\w$]*) = \{\s*$/);
    if (!abre || !NS_DE_ESTE_TROCEO.test(abre[1])) continue;
    clavesPorNs[abre[1]] = clavesPorNs[abre[1]] || new Set();
    for (let j = i + 1; j < filas.length && !/^ {2}\};?$/.test(filas[j]); j += 1) {
      const k = filas[j].match(/^\s*([A-Za-z_$][\w$]*)\s*[,:]/);
      if (k) clavesPorNs[abre[1]].add(k[1]);
    }
  }
  for (const m of texto.matchAll(/window\.([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) {
    if (!NS_DE_ESTE_TROCEO.test(m[1])) continue;
    clavesPorNs[m[1]] = clavesPorNs[m[1]] || new Set();
    clavesPorNs[m[1]].add(m[2]);
  }
}
// Un módulo de FUERA del troceo puede colgar claves con Object.assign(window.Ns, { … }) (cede-ante-el-tema.js, 12-23):
// sin mirarlo, la llamada buena salía como «apunta a nada» (2026-12-24).
for (const nombre of fs.readdirSync(path.join(RAIZ, 'src/autodj')).filter((archivo) => archivo.endsWith('.js'))) {
  const texto = fs.readFileSync(path.join(RAIZ, 'src/autodj', nombre), 'utf8');
  for (const m of texto.matchAll(/Object\.assign\(window\.([A-Za-z_$][\w$]*), \{([^{}]*)\}\)/g)) {
    if (!NS_DE_ESTE_TROCEO.test(m[1])) continue;
    clavesPorNs[m[1]] = clavesPorNs[m[1]] || new Set();
    for (const clave of m[2].matchAll(/([A-Za-z_$][\w$]*)\s*(?:[,:]|$)/g)) clavesPorNs[m[1]].add(clave[1]);
  }
}
const apuntanANada = [];
for (const rel of MODULOS) {
  const ruta = path.join(RAIZ, rel);
  if (!fs.existsSync(ruta)) continue;
  const texto = fs.readFileSync(ruta, 'utf8');
  for (const m of texto.matchAll(/window\.([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)/g)) {
    if (!NS_DE_ESTE_TROCEO.test(m[1])) continue;
    const claves = clavesPorNs[m[1]];
    if (!claves || !claves.has(m[2])) apuntanANada.push(`${rel}: window.${m[1]}.${m[2]}`);
  }
}
// ── OTROS MONOLITOS TROCEADOS (2026-09-29) ─────────────────────────────────────
// Las mismas dos comprobaciones para cada troceo posterior: cuerpo idéntico al original de su
// commit de referencia, y que cada `window.<Namespace>.<clave>` que usan sus módulos exista.
const TROCEOS_ADICIONALES = [
  {
    // El motor de la radio: el color de la salida (exciter) y la puerta de calidad salen a su archivo.
    monolito: 'src/export/render-ahead-probe.js',
    referencia: '76e40c4e',
    modulos: ['src/export/exciter-de-radio.js', 'src/export/puerta-de-calidad-de-radio.js'],
    prefijos: /window\.(?:UtilesDeRadio|ExciterDeRadio|PuertaDeCalidadDeRadio)\./g,
    namespaces: /^(UtilesDeRadio|ExciterDeRadio|PuertaDeCalidadDeRadio)$/,
  },
];
for (const troceo of TROCEOS_ADICIONALES) {
  let originalDelTroceo;
  try {
    originalDelTroceo = execFileSync('git', ['show', `${troceo.referencia}:${troceo.monolito}`], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n');
  } catch (e) {
    console.error(`  No se pudo leer ${troceo.monolito} en ${troceo.referencia} (${e.message}). Guardián ABORTADO.`);
    process.exit(1);
  }
  const quitarPrefijos = (texto) => texto.replace(troceo.prefijos, '');
  for (const rel of troceo.modulos) {
    const ruta = path.join(RAIZ, rel);
    if (!fs.existsSync(ruta)) continue;
    const lineas = fs.readFileSync(ruta, 'utf8').split('\n');
    for (const linea of lineas) {
      const m = linea.match(/^ {2}function ([A-Za-z_$][\w$]*)\(/);
      if (!m) continue;
      const enOriginal = cuerpoDeFuncion(originalDelTroceo, m[1]);
      if (enOriginal === null) continue;
      comparadas += 1;
      const clave = `${rel}::${m[1]}`;
      if (EDITADAS_A_PROPOSITO[clave]) { editadas.push(clave); continue; }
      if (quitarPrefijos(enOriginal) !== quitarPrefijos(cuerpoDeFuncion(lineas, m[1]))) divergentes.push(clave);
    }
  }
  const clavesDelTroceo = {};
  for (const ruta of [troceo.monolito, ...troceo.modulos].map((rel) => path.join(RAIZ, rel)).filter((f) => fs.existsSync(f))) {
    const filas = fs.readFileSync(ruta, 'utf8').split('\n');
    for (let i = 0; i < filas.length; i += 1) {
      const abre = filas[i].match(/^ {2}window\.([A-Za-z_$][\w$]*) = \{\s*$/);
      if (!abre || !troceo.namespaces.test(abre[1])) continue;
      clavesDelTroceo[abre[1]] = clavesDelTroceo[abre[1]] || new Set();
      for (let j = i + 1; j < filas.length && !/^ {2}\};?$/.test(filas[j]); j += 1) {
        const k = filas[j].match(/^\s*([A-Za-z_$][\w$]*)\s*[,:]/);
        if (k) clavesDelTroceo[abre[1]].add(k[1]);
      }
    }
  }
  for (const rel of troceo.modulos) {
    const ruta = path.join(RAIZ, rel);
    if (!fs.existsSync(ruta)) continue;
    for (const m of fs.readFileSync(ruta, 'utf8').matchAll(/window\.([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)/g)) {
      if (!troceo.namespaces.test(m[1])) continue;
      if (!clavesDelTroceo[m[1]] || !clavesDelTroceo[m[1]].has(m[2])) apuntanANada.push(`${rel}: window.${m[1]}.${m[2]}`);
    }
  }
}

if (apuntanANada.length) {
  const unicos = [...new Set(apuntanANada)];
  console.error(`\n  ✗ ${unicos.length} referencia(s) a un namespace que NO define eso:`);
  for (const u of unicos) console.error(`      ${u}`);
  console.error(`\n  En runtime eso es \`undefined(...)\`: un TypeError que se traga el try/catch de turno,`);
  console.error(`  sin rastro en consola y con la música compuesta de otra manera. Apunta al namespace`);
  console.error(`  correcto, o llama a la función directamente si vive en el mismo archivo.`);
  process.exit(1);
}

if (divergentes.length) {
  console.error(`\n  ✗ ${divergentes.length} función(es) extraída(s) YA NO son el original:`);
  for (const d of divergentes) console.error(`      ${d}`);
  console.error(`\n  Si el troceo debía ser mecánico, aquí hay un error de portado (typeof sin portar,`);
  console.error(`  doble prefijo del namespace, líneas de más o de menos). Compara y arregla.`);
  console.error(`  Si el cambio es DELIBERADO —ya se está editando esa familia, que es el objetivo`);
  console.error(`  de haberla sacado—, saca su archivo de MODULOS en este guardián y dilo en el commit.`);
  process.exit(1);
}
const yaEditadas = editadas.length ? `; ${editadas.length} editada(s) a propósito y anotada(s)` : '';
console.log(`  ✓ Las ${comparadas - editadas.length} funciones extraídas del monolito siguen siendo idénticas al original (${REFERENCIA})${yaEditadas}.`);
