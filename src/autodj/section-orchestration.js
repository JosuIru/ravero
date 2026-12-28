/**
 * SectionOrchestration — FUENTE ÚNICA de la orquestación por sección del AutoDJ
 * para los géneros de banda (rock, metal, punk, blues, funkrock, grunge, pop,
 * hardrock, reggae, ska).
 *
 * ── Por qué existe ──────────────────────────────────────────────────────────
 * Antes, "qué instrumento suena y con qué melodía en cada sección" se decidía en
 * TRES sitios descoordinados, con vocabularios distintos:
 *
 *   1) band-composer.js  → hardcode ['chorus','solo','bridge'] para generar la
 *                          melodía desarrollada del lead.
 *   2) band-composer.js SONG_STRUCTURES[genre][].instruments → presencia por
 *                          sección, con nombres de instrumento de banda
 *                          ('guitar-lead', 'guitar-rhythm', 'keys', 'horns'...).
 *   3) run-bar.js        → un mapa parcial trackToBandInstrument (track IDs ↔
 *                          nombres de banda) + setChannelVolume(0) para silenciar
 *                          lo que no estaba en la lista de la sección.
 *
 * Cuando esas tres listas no coincidían (y no coincidían), el lead se generaba
 * pero se silenciaba (volumen 0), o sonaba sin melodía desarrollada. Resultado:
 * "no se aplican melodías en estilos de banda".
 *
 * Este módulo concentra la DECISIÓN en un solo lugar:
 *   - ROLE_TO_TRACK_ID:       único mapa rol(banda) → track del arrangement.
 *   - resolveLeadMode():      única regla off/riff/melody del lead.
 *   - resolveTrackVolumes():  único cálculo de volumen por sección.
 *
 * SONG_STRUCTURES (band-composer.js) sigue siendo la TABLA DE DATOS de la línea
 * de tiempo (qué secciones, cuántos compases, energía y qué roles están
 * presentes). Este módulo no la duplica: la consume.
 *
 * Vocabulario canónico de ROL = el que ya usa SONG_STRUCTURES.instruments:
 *   'drums', 'bass', 'guitar-rhythm', 'guitar-rhythm2', 'guitar-lead',
 *   'keys', 'horns'.
 */
(function() {
  'use strict';

  // ── Mapa ÚNICO rol(banda) → track del arrangement ──────────────────────────
  // Sustituye al trackToBandInstrument disperso de run-bar.js. Los track IDs son
  // los que crea getAutoDjComposerTrackBlueprints (composer-track-blueprints.js).
  const ROLE_TO_TRACK_ID = {
    'drums': 'drums',
    'bass': 'bass',
    'guitar-rhythm': 'guitar_rhythm',
    'guitar-rhythm2': 'guitar_rhythm2',
    'guitar-lead': 'guitar_lead',
    'keys': 'keys',
    'horns': 'brass',
    'strings': 'strings',   // cuerda de sección (soul Motown: colchón de violines)
    'pad': 'synth_pad',
    'chords': 'chords',
    'organ': 'organ',   // bubble organ de reggae/ska (2026-08-24): gobernable si una sección lo nombra
    // COUNTRY / GOSPEL / RNB (2026-09-07): sus blueprints usan `lead`, `instrument` y `pad` (no
    // guitar_lead/synth_pad). Sin rol, la estructura no podía nombrarlos y la orquestación los
    // dejaba a 0: la acústica de acero y el fiddle de country, el piano y los metales de gospel
    // "componían y no sonaban". Roles con su nombre de pista.
    'lead': 'lead',
    'instrument': 'instrument',
    'organ-pad': 'pad',
  };

  // El rol que canta la melodía solista. Si no está en la sección, no hay lead.
  const LEAD_ROLE = 'guitar-lead';

  // Secciones donde el lead toca MELODÍA DESARROLLADA (modelo aprendido /
  // generateLeadMelody) en vez de doblar el riff. Es la frase protagonista:
  // estribillo, solo, puente y clímax. En el resto de secciones donde el lead
  // está presente (verse, prechorus) toca el RIFF/tema, más ligero, para dejar
  // dinámica de canción (verso < estribillo). Tunable en UN solo sitio.
  const LEAD_FORWARD_SECTIONS = new Set(['chorus', 'solo', 'bridge', 'final']);

  // El lead en modo 'riff' suena algo por debajo del de 'melody' para preservar
  // el contraste dinámico verso/estribillo que daba la orquestación por sección.
  const LEAD_RIFF_VOLUME_SCALE = 0.8;

  // PRESENCIA DEL LEAD EN LA MEZCLA: el lead melódico debe ser la voz FOCAL. Medido
  // en vivo, la melodía quedaba ~7 dB por debajo de la batería y competía de tú a tú
  // con la rítmica (28 notas) → se "perdía". En vez de subir el nivel global (el
  // máster ya clippeaba), se baja un poco el ACOMPAÑAMIENTO armónico para que el lead
  // destaque sin añadir clipping. La sección rítmica (bass/drums) NO se toca (es la
  // base). Tunable aquí.
  const ACCOMPANIMENT_VOLUME_SCALE = 0.82;
  // En las secciones FORWARD (chorus/solo/final) el colchón armónico se contiene un
  // punto MÁS: medido con auditSectionContrast, el chorus subía +5.7 dB pero la
  // densidad de ataques caía a 0.12× la del verso — un MURO sostenido que empuja el
  // limiter y aplasta los transitorios ("el estribillo no emociona"). El lift debe
  // venir de la PEGADA (drums plenos + lead focal + capas que ENTRAN), no del
  // colchón hinchado. Tunable: window.CHORUS_PAD_DUCK (def 0.86).
  const FORWARD_ACCOMPANIMENT_EXTRA_SCALE = () => {
    const v = Number(window.CHORUS_PAD_DUCK);
    return Number.isFinite(v) && v > 0 ? v : 0.86;
  };
  // La GUITARRA RÍTMICA estaba exenta de toda atenuación ("columna del sonido") →
  // sonaba PLENA también en el verso ("las guitarras muy altas en rock"), el verso
  // quedaba casi al nivel del chorus y el estribillo no tenía a dónde crecer. En
  // secciones NO-forward (verse/intro/outro) se contiene un punto; en chorus/solo
  // vuelve plena → el muro de power chords se convierte en el LIFT del estribillo.
  // Tunable: window.VERSE_RHYTHM_DUCK (def 0.84).
  const VERSE_RHYTHM_GUITAR_SCALE = () => {
    const v = Number(window.VERSE_RHYTHM_DUCK);
    return Number.isFinite(v) && v > 0 ? v : 0.84;
  };
  // Roles de acompañamiento ARMÓNICO que van por debajo del lead (teclas/pad/coros).
  // OJO: la guitarra rítmica NO entra aquí — es la columna del sonido de banda (power
  // chords) y debe sonar PLENA; bajarla volvía las guitarras "flojas". bass/drums
  // también plenos (fundamento rítmico). Solo se atenúa el relleno armónico.
  const ACCOMPANIMENT_ROLES = new Set([
    'keys', 'horns', 'strings', 'pad', 'chords',
  ]);

  // Nombre de sección normalizado (verse/chorus/solo/...).
  function normalizeSectionName(sectionInfo) {
    const sectionName = typeof sectionInfo === 'string'
      ? sectionInfo
      : (sectionInfo && sectionInfo.section);
    return String(sectionName || 'verse').toLowerCase();
  }

  // ── VERSE_THIN (opt-in, def OFF): adelgaza el VERSO ─────────────────────────
  // El "lift" clásico de una canción de banda: que el lead/melodía ENTRE en el
  // estribillo. En muchas tablas SONG_STRUCTURES el verso y el chorus tienen
  // instrumentación idéntica (p.ej. rock: ambos con 'guitar-lead') → en el
  // estribillo no entra nada nuevo y se pierde el contraste.
  //
  // Con window.VERSE_THIN === true: en las secciones de tipo VERSO se ELIMINA el
  // rol 'guitar-lead' de los roles presentes ANTES de evaluar presencia/volumen →
  // resolveLeadMode devuelve 'off' (lead descansa en el verso) y resolveTrackVolumes
  // le da 0; el lead sigue ENTRANDO como 'melody'/'riff' en chorus/solo/bridge.
  // Efecto: verso despojado (drums+bass+rítmica), estribillo donde ENTRA el lead.
  //
  // Por qué AQUÍ (rolesPresentInSection): es el único normalizador que comparten
  // resolveLeadMode y resolveTrackVolumes → un solo punto garantiza coherencia
  // (lead ausente ⇒ modo 'off' Y volumen 0, sin tocar la lógica de ninguno de los
  // dos). SectionOrchestration es BANDA-only por construcción: sus tres llamadores
  // (band-composer, run-bar, refresh-managed-clip-midi) ya filtran isBandGenre /
  // AUTO_COMPOSER_REAL_BAND_GENRES antes de entrar, así que no afecta a electrónicos.
  //
  // NO se mutan las tablas SONG_STRUCTURES (compartidas): se filtra una COPIA del
  // Set en runtime. Default OFF (flag undefined/false) ⇒ comportamiento EXACTO actual.
  const VERSE_SECTION_NAMES = new Set(['verse', 'verso']);

  // ACTIVADO POR DEFECTO 2026-08-25 (a petición del usuario, tras la auditoría de código
  // que nunca se ejecuta: este flag llevaba escrito desde su creación sin que NADIE lo
  // pusiera nunca a true — la cura del contraste verso/estribillo existía y estaba muerta).
  // Opt-out: window.VERSE_THIN = false.
  //
  // DOS SALVAGUARDAS, porque ahora corre siempre:
  //  a) NO se adelgaza si el verso no tiene con qué sostenerse: hacen falta al menos dos
  //     capas que no sean el lead (rítmica/teclas/acordes/colchón). Un verso de solo
  //     drums+bass no es contraste, es un agujero.
  //  b) NO se acumula con VERSE_LIFT (que ya saca strings/pad del verso por defecto): si
  //     los dos actuaran, el verso perdería el protagonista Y el colchón a la vez. Manda
  //     THIN —quitar el lead se oye más— y el lift se retira en ese verso (ver liftedVerseRole).
  function isThinnedVerse(sectionInfo) {
    if (window.VERSE_THIN === false) return false;
    // El tema que vuelve en el clímax (band-composer, TEMA_QUE_VUELVE_ORQUESTADO) es verso de nombre, no de papel.
    if (sectionInfo && sectionInfo.__temaQueVuelve) return false;
    // CUARTA SALVAGUARDA (2026-09-14): NO adelgazar el verso en los géneros que reparten el
    // solo POR TURNOS. Este mecanismo viene de la dramaturgia de rock/pop —"que el lead ENTRE
    // en el estribillo"— y da por hecho que existe un estribillo al que entrar. En un combo de
    // jazz no lo hay: la forma es tema · solos · tema, el "verse" ES donde alguien solea, y la
    // estructura del género declara `guitar-lead` en todos sus versos a propósito (lo explica
    // la nota del hard bop en SONG_STRUCTURES.jazz). Medido con eval:quiencompone: el viento
    // tocaba 6 de 17 clips — 6 callado por cortesía al piano y 5 más borrados aquí.
    // Y sobre todo es DOBLE GOBIERNO, que es de donde salen los bugs silenciosos de esta casa:
    // en esos géneros el protagonismo ya lo reparte ComboSoloTurns, que es la única autoridad
    // que sabe a quién le toca. Dos autoridades sobre la misma decisión no se coordinan solas.
    if (typeof window.ComboSoloTurns?.generoTieneTurnos === 'function'
        && window.ComboSoloTurns.generoTieneTurnos(String((window.state || {}).autoComposerGenre || ''))) {
      return false;
    }
    // SEXTA SALVAGUARDA (2026-10-27, lector `compone-y-no-suena` en rock «powerpop»: guitar_lead 16 compases mudos
    // seguidos, todo el primer verso, con la voz que canta escribiendo sus notas a fader 0). Este adelgazamiento nació
    // para el lead INSTRUMENTAL —que entre en el estribillo—; desde el 10-10 en rock, pop, soul, country… el solista
    // del verso ES el cantante (voz-que-canta.js), y una canción no se salta a su cantante en el primer verso. Es la
    // misma clase de fallo que el 10-11 arregló para country («la voz cantaba un verso que no sonaba»), por otra puerta.
    if (window.VozQueCanta && typeof window.VozQueCanta.cantaEnSeccion === 'function'
        && window.VozQueCanta.cantaEnSeccion(String((window.state || {}).autoComposerGenre || ''), 'verse')) {
      return false;
    }
    // TERCERA SALVAGUARDA (2026-08-25): `normalizeSectionName` cae a 'verse' cuando el
    // llamador no trae `section`. Con el flag en opt-in eso daba igual; ahora que corre
    // SIEMPRE, una sección sin nombre se quedaría sin lead por accidente. Aquí exigimos
    // que el verso esté DECLARADO: sin nombre explícito, no se toca nada.
    const nombreDeclarado = (typeof sectionInfo === 'string')
      ? sectionInfo
      : (sectionInfo && sectionInfo.section);
    if (!nombreDeclarado) return false;
    if (!VERSE_SECTION_NAMES.has(String(nombreDeclarado).toLowerCase())) return false;
    const rawRoles = sectionInfo && Array.isArray(sectionInfo.instruments) ? sectionInfo.instruments : [];
    const present = new Set(rawRoles.map((role) => String(role || '').toLowerCase()));
    if (!present.has(LEAD_ROLE)) return false;   // no hay lead que quitar
    const sostienen = ['keys', 'chords', 'guitar-rhythm', 'guitar-rhythm2', 'pad', 'strings', 'brass']
      .filter((r) => present.has(r)).length;
    if (sostienen < 2) return false;
    // QUINTA SALVAGUARDA (2026-09-18, dictamen de oído: "¿por qué las bandas suenan tan
    // vacías?"). El contraste se ESTABLECE en la primera vuelta —primer verso despojado,
    // primer estribillo donde entra el lead— y a partir de ahí el oyente ya lo ha entendido:
    // repetirlo en todos los versos no añade dramaturgia, solo quita música. Medido con el
    // lector `cuerpo`, el verso de banda caía a 2,7-3,3 voces melódicas contra los 3,6-4,7 del
    // groove electrónico, y apagando esta regla el verso de funk, pop y soul recuperaba UNA
    // VOZ ENTERA (funk 2,7 → 3,9, y sus compases desnudos 11 de 32 → 0).
    //
    // La salvaguarda (a) de arriba pretendía cubrir esto, pero cuenta los roles DECLARADOS en
    // la tabla, no las voces que acaban sonando: el verso de funk declara cinco y cumple el
    // mínimo de sobra, y aun así un tercio de sus compases se quedaba en dos melódicas cuando
    // el gobernador y los faders ya habían hecho lo suyo. Ese dato no existe todavía aquí, así
    // que en vez de adivinarlo se limita el ALCANCE: el gesto se gasta una vez, que es como
    // funciona en las canciones de verdad —el segundo verso lleva más que el primero, no lo
    // mismo—. El segundo verso conserva su lead y el estribillo sigue sumando sus capas
    // propias (strings/pad/horns), que es de donde sale su lift.
    const aparicion = Number(sectionInfo && sectionInfo.__aparicionDeLaSeccion);
      // Sin el sello (llamadores que arman el sectionInfo a mano) se mantiene el comportamiento
      // de siempre: esta salvaguarda recorta, nunca inventa.
      if (Number.isFinite(aparicion) && aparicion > 1) return false;
    return true;
  }

  // ── VERSE_LIFT (def ON): la capa LUSH descansa en el verso y ENTRA en el chorus ──
  // El contraste verso/estribillo existía solo por trims de volumen (~2-4 dB): sutil,
  // "el estribillo no llega a nada nuevo". El lift que SE OYE es una CAPA que ENTRA. Aquí
  // sacamos la capa de relleno más lush (strings; si no, pad) en las secciones de VERSO
  // → vuelve en chorus/solo/bridge ("se abre el estribillo"). Más suave que VERSE_THIN
  // (que quita el LEAD): el protagonista sigue, lo que entra/sale es el colchón. Mismo
  // mecanismo (filtra una COPIA del Set, no muta SONG_STRUCTURES). Opt-out: VERSE_LIFT=false.
  const VERSE_LIFT_CANDIDATE_ROLES = ['strings', 'pad'];

  function liftedVerseRole(sectionInfo) {
    if (sectionInfo && sectionInfo.__temaQueVuelve) return null;   // el clímax no adelgaza (ver isThinnedVerse)
    if (!VERSE_SECTION_NAMES.has(normalizeSectionName(sectionInfo))) return null;
    // NO ACUMULAR CON VERSE_THIN (2026-08-25): si el lead ya descansa en este verso, sacar
    // ADEMÁS el colchón lo deja en drums+bass+rítmica. Un gesto por verso, no dos.
    if (isThinnedVerse(sectionInfo)) return null;
    const rawRoles = sectionInfo && Array.isArray(sectionInfo.instruments) ? sectionInfo.instruments : [];
    const present = new Set(rawRoles.map((role) => String(role || '').toLowerCase()));
    // Solo si quedan otras capas armónicas (keys/chords/guitar-rhythm): no vaciar el verso.
    const harmonicLayers = ['keys', 'chords', 'guitar-rhythm', 'guitar-rhythm2', 'pad', 'strings']
      .filter((r) => present.has(r));
    if (harmonicLayers.length < 2) return null;
    // Las ENTRADAS PROGRESIVAS selladas por band-composer ("strings entra en el 2º
    // verso") no se levantan: el lift es para versos clónicos, no para deshacer el
    // arco curado del género (cazado en soul: el 2º verso declaraba strings y este
    // lift lo dejaba a 0 — la promesa Motown era código muerto).
    const progresivas = new Set(((sectionInfo && sectionInfo.__entradaProgresiva) || []).map((r) => String(r).toLowerCase()));
    // EL FIDDLE NO ES CAPA LUSH (2026-10-27, revisión del plan de capas): en country `strings` es el fiddle que
    // responde a la voz (FiddleDeCountry, dos notas por compás), no un colchón de violines, y este lift lo sacaba
    // de TODOS los versos de todas las canciones (arnés: «m.m.m» en cada compás de verso). Lo que el colchón por
    // excepción ya reconoce como solista del género no se levanta; si queda un colchón de verdad, se levanta ese.
    const generoDelLift = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    const esLineaDelGenero = (role) => role === 'strings'
      && typeof window.ColchonPorExcepcion?.esSolistaDelGenero === 'function'
      && window.ColchonPorExcepcion.esSolistaDelGenero(generoDelLift, 'strings');
    for (const role of VERSE_LIFT_CANDIDATE_ROLES) {
      if (present.has(role) && !progresivas.has(role) && !esLineaDelGenero(role)) return role;
    }
    return null;
  }

  // EL PASAJE INSTRUMENTAL (2026-11-21, pasaje-instrumental.js): en su sección la voz sale y entra quien toma la palabra.
  // Primero sale la voz y después entra el solista: en una sola pasada, quitar el rol `lead` de la voz se llevaría también
  // el `guitar-lead` que se le acaba de dar al solista.
  function cederLaSeccionDelPasaje(roles, sectionInfo) {
    const pasajes = window.PasajeInstrumental;
    if (!pasajes || typeof pasajes.esElPasaje !== 'function' || !pasajes.esElPasaje(sectionInfo)) return;
    const pasaje = pasajes.plan();
    if (!pasaje) return;
    for (const [rol, pista] of Object.entries(ROLE_TO_TRACK_ID)) {
      if (pista !== pasaje.voz) continue;
      roles.delete(rol);
      if (rol === LEAD_ROLE || rol === 'lead') { roles.delete(LEAD_ROLE); roles.delete('lead'); }
    }
    for (const [rol, pista] of Object.entries(ROLE_TO_TRACK_ID)) if (pista === pasaje.solista) roles.add(rol);
  }

  // LA CARA QUE ES LA CUERDA TENIDA LA LLEVA TAMBIÉN EN EL VERSO (2026-12-28, lector `silencio-pegado`, censo de 6
  // canciones: bossanova slow-bossa, 24 compases de `strings` escritos a fader 0 en el primer verso; en la grabación, 32
  // compases de verso tras 8 de intro: 40 compases —minuto y medio a su tempo— sin la cuerda). Dos dueños se contradecían:
  // la carta de la cara tiene por FIRMA «cuerdas tenidas: samba-canção/bossa balada» y mide «strings con notas ≥8 pasos en
  // ≥50 % de compases» (la receta lo declara con `cuerdasTenidas` y por eso las escribe ColchonTenido en todos los
  // compases), y la estructura del género solo nombra la cuerda en estribillo y puente (más el levantamiento del verso,
  // VERSE_LIFT): sonaba en el 48 % de los compases. Callar las notas dejaba la cara sin su seña más de media canción, así
  // que manda la carta: en la cara que declara `cuerdasTenidas` la cuerda está en el verso, tenida y con el tope del
  // colchón (ColchonPorExcepcion la ve nombrada y la acota). Intro y outro siguen siendo de la estructura. Mismo caso
  // en salsa-romantica («colchón sostenido», 16 compases de verso mudos) y philly («cuerdas sinfónicas»).
  function laCuerdaTenidaDeLaCaraSuenaEnElVerso(sectionInfo) {
    if (!VERSE_SECTION_NAMES.has(normalizeSectionName(sectionInfo))) return false;
    const recetaDeLaCara = typeof window.UtilesDeClipMidi?.recetaVivaDeCancion === 'function' ? window.UtilesDeClipMidi.recetaVivaDeCancion() : null;
    return Boolean(recetaDeLaCara && recetaDeLaCara.cuerdasTenidas === true) && rolesNombradosEnLaEstructura().has('strings');
  }

  // Normaliza la lista de roles presentes en una sección a un Set en minúsculas.
  function rolesPresentInSection(sectionInfo) {
    const rawRoles = sectionInfo && Array.isArray(sectionInfo.instruments)
      ? sectionInfo.instruments
      : [];
    const roles = new Set(rawRoles.map((role) => String(role || '').toLowerCase()));
    // 'lead' ES el guitar-lead (2026-09-07, oído: "el country no suena a country"): las
    // estructuras de country, gospel y rnb declaran el solista como "lead" y esta función
    // solo reconocía 'guitar-lead' → resolveLeadMode devolvía 'off' en TODAS las secciones y
    // el solista (Telecaster, fiddle) no entraba nunca. Medido con la sonda: lead = SectionGate
    // ×10 en una canción entera de country.
    if (roles.has('lead')) roles.add(LEAD_ROLE);
    // LA VOZ QUE CANTA (2026-10-10): en los géneros donde el solista canta el tema (voz-que-canta.js),
    // el verso es SUYO — la estructura de banda lo apagaba porque ese sitio era del cantante.
    if (window.VozQueCanta && typeof window.VozQueCanta.cantaEnSeccion === 'function'
        && window.VozQueCanta.cantaEnSeccion(String((window.state || {}).autoComposerGenre || ''), normalizeSectionName(sectionInfo))) {
      roles.add(LEAD_ROLE);
      // …Y EL ROL `lead` TAMBIÉN (2026-10-11). En country el solista vive en la pista `lead`, que se gobierna por el
      // rol `lead`, no por `guitar-lead`: solo con el de arriba, la pista seguía a volumen 0 en el verso y el
      // gobernador, que no cuenta voces mudas, le negaba el permiso. La voz de country cantaba un verso que no sonaba.
      roles.add('lead');
    }
    // LA INTRO DE ROCK ARRANCA CON EL RIFF (2026-10-22, el usuario: «cuando empieza el motor a andar siempre suena
    // super mal» y, visto el lector `arranque`, «sí, mejora el arranque en rock»). La estructura deja la intro a
    // batería y bajo —ocho compases de base a pelo, lo primero que oye quien pulsa ▶—, pero la rítmica YA compone su
    // riff ahí (4 notas por compás a fader 0). Una banda de rock arranca con la guitarra: el riff presenta la canción
    // y el verso la desarrolla. Solo la rítmica, al nivel contenido del verso; teclas y solista siguen esperando.
    // Knob: ROCK_INTRO_CON_RIFF = false → la intro de solo base.
    if (window.ROCK_INTRO_CON_RIFF !== false
        && String((window.state || {}).autoComposerGenre || '').toLowerCase() === 'rock'
        && /^intro$/.test(String(normalizeSectionName(sectionInfo) || '').toLowerCase())) {
      roles.add('guitar-rhythm');
    }
    // VERSE_THIN opt-in: el lead descansa en el verso (entra en el estribillo). En un breakdown de bluegrass no:
    // el fiddle toca la tonada de principio a fin (fiddle-de-bluegrass.js, 2026-10-11).
    if (isThinnedVerse(sectionInfo) && !(window.FiddleDeBluegrass?.activo?.())) { roles.delete(LEAD_ROLE); roles.delete('lead'); }
    // VERSE_LIFT (def ON): la capa lush (strings/pad) descansa en el verso → entra en chorus.
    const lifted = liftedVerseRole(sectionInfo);
    if (lifted) roles.delete(lifted);
    if (laCuerdaTenidaDeLaCaraSuenaEnElVerso(sectionInfo)) roles.add('strings');
    cederLaSeccionDelPasaje(roles, sectionInfo);
    // EL OYENTE LE HA DADO LA PALABRA (2026-11-18, dirigir-la-banda.js): el músico invitado está en la sección aunque la
    // estructura lo tenga descansando. Al final, para que ni el verso adelgazado ni el lift lo vuelvan a quitar.
    const banda = window.DirigirLaBanda;
    if (banda && typeof banda.estaInvitado === 'function') {
      for (const [rol, pista] of Object.entries(ROLE_TO_TRACK_ID)) {
        if (!banda.estaInvitado(pista)) continue;
        roles.add(rol);
        if (rol === 'lead') roles.add(LEAD_ROLE);
      }
    }
    return roles;
  }

  // ── Regla ÚNICA del lead: 'off' | 'riff' | 'melody' ─────────────────────────
  // Reemplaza el hardcode ['chorus','solo','bridge'] de band-composer.js:2638.
  //   - 'off'    → el lead no toca en esta sección (se silencia).
  //   - 'riff'   → el lead dobla el riff/tema (verso, prechorus): presente pero
  //                no protagonista.
  //   - 'melody' → el lead toca melodía desarrollada (estribillo, solo, puente).
  function resolveLeadMode(sectionInfo) {
    const rolesPresent = rolesPresentInSection(sectionInfo);
    if (!rolesPresent.has(LEAD_ROLE)) return 'off';
    // EL OYENTE LE HA DADO LA PALABRA (2026-11-18, dirigir-la-banda.js): con la palabra el solista SOLEA —la melodía
    // desarrollada del estribillo y del solo—, esté en la sección que esté; doblar el riff del verso no es tener la palabra.
    const banda = window.DirigirLaBanda;
    if (banda && typeof banda.estaInvitado === 'function' && (banda.estaInvitado(ROLE_TO_TRACK_ID[LEAD_ROLE]) || banda.estaInvitado('lead'))) return 'melody';
    const sectionName = normalizeSectionName(sectionInfo);
    return LEAD_FORWARD_SECTIONS.has(sectionName) ? 'melody' : 'riff';
  }

  // ¿El lead debe generar melodía desarrollada en esta sección?
  function leadPlaysDevelopedMelody(sectionInfo) {
    return resolveLeadMode(sectionInfo) === 'melody';
  }

  // ── Cálculo ÚNICO de volúmenes por sección ──────────────────────────────────
  // Reemplaza el bloque de silenciado de run-bar.js:121-143. Devuelve un objeto
  // { trackId: targetVolume } SOLO para los tracks orquestables (los que tienen
  // rol en ROLE_TO_TRACK_ID). El llamador decide aplicarlos (respetando el mute
  // manual del usuario). Conserva la fórmula de energía previa para no alterar
  // el balance ya logrado: energyScale = 0.55 + energy*0.45.
  const cacheRolesEstructura = new Map();
  function rolesNombradosEnLaEstructura() {
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (cacheRolesEstructura.has(genero)) return cacheRolesEstructura.get(genero);
    const roles = new Set();
    try {
      const bc = window.BandComposer || window._autoDjBandComposer;
      const estructura = (bc && typeof bc.getSongStructure === 'function') ? bc.getSongStructure(genero) : null;
      for (const seccion of (Array.isArray(estructura) ? estructura : [])) {
        for (const rol of (Array.isArray(seccion.instruments) ? seccion.instruments : [])) roles.add(String(rol || '').toLowerCase());
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'rolesNombradosEnLaEstructura: leer la estructura del género'); }
    cacheRolesEstructura.set(genero, roles);
    return roles;
  }

  function resolveTrackVolumes(sectionInfo, energy) {
    const rolesPresent = rolesPresentInSection(sectionInfo);
    const energyValue = Number.isFinite(Number(energy)) ? Number(energy) : 0.6;
    const energyScale = 0.55 + energyValue * 0.45;
    const leadMode = resolveLeadMode(sectionInfo);

    const trackVolumes = {};
    // ROLES OPCIONALES (2026-09-07): 'lead', 'instrument' y 'organ-pad' entraron en el mapa
    // para country/gospel/rnb, pero el bucle pone a CERO todo rol del mapa que la sección
    // no nombre — y ninguna otra estructura los nombra: pop se quedó con el lead a 0 en el
    // estribillo (ficha de la tanda de 66 géneros). Estos roles solo se gobiernan si la
    // estructura del género los nombra en alguna sección; si no, la pista ni se toca.
    const nombradosEnLaEstructura = rolesNombradosEnLaEstructura();
    // LA REGLA PASA A SER UNIVERSAL (2026-09-08). La excepción de tres roles curó a pop el
    // lead, pero la ficha fresca de siete géneros dio lo mismo con los demás roles: pop
    // strings (35 notas a 0), blues brass, bossanova strings+brass (104 notas), classical
    // instrument+winds, asiandub instrument. Un rol que la estructura del género no nombra
    // en NINGUNA sección no está "arreglado fuera": está olvidado, y silenciarlo es tirar
    // una pista compuesta. Lo que la estructura nombra en unas secciones y no en otras
    // sigue siendo arreglo (el verso de grunge sin teclas). (El knob que volvía a la regla de tres roles se inlinó el
    // 2026-10-17: un mes sin queja.)
    for (const [role, trackId] of Object.entries(ROLE_TO_TRACK_ID)) {
      if (!nombradosEnLaEstructura.has(role)) continue;
      const isPresent = rolesPresent.has(role);
      let targetVolume = isPresent ? energyScale : 0;
      if (isPresent) {
        if (role === LEAD_ROLE) {
          // Lead FOCAL: pleno en 'melody' con un trim suave ("bájale el volumen un
          // poco": con rítmica y colchón contenidos, el lead a tope dominaba y
          // reventaba); algo más por debajo en 'riff'. Tunable: window.LEAD_VOL_TRIM.
          // OJO (auditoría 2026-07-08): este trim COMPITE con el lazo de loudness
          // por medidor y el presence-guard — su efecto neto depende de que esos
          // lazos no lo re-compensen. Para cambios grandes de balance, la palanca
          // fiable es la mezcla por rol (apply-volume-balance/perfiles de tono).
          const leadTrim = Number.isFinite(Number(window.LEAD_VOL_TRIM)) ? Number(window.LEAD_VOL_TRIM) : 0.9;
          targetVolume = leadMode === 'riff'
            ? energyScale * LEAD_RIFF_VOLUME_SCALE * leadTrim
            : energyScale * leadTrim;
        } else if (role === 'guitar-rhythm' || role === 'guitar-rhythm2') {
          // Rítmica contenida fuera del chorus/solo (ver VERSE_RHYTHM_GUITAR_SCALE).
          targetVolume = leadMode === 'melody' ? energyScale : energyScale * VERSE_RHYTHM_GUITAR_SCALE();
        } else if (ACCOMPANIMENT_ROLES.has(role)) {
          // Acompañamiento armónico ligeramente por debajo para que el lead destaque.
          targetVolume = energyScale * ACCOMPANIMENT_VOLUME_SCALE;
          // En chorus/solo/final, un punto más contenido: el lift lo da la pegada,
          // no el muro (ver FORWARD_ACCOMPANIMENT_EXTRA_SCALE arriba).
          if (leadMode === 'melody') targetVolume *= FORWARD_ACCOMPANIMENT_EXTRA_SCALE();
        }
        // bass/drums: energyScale pleno (base rítmica).
      }
      // COLCHÓN POR EXCEPCIÓN (09-08): synth_pad/strings de banda solo donde el referente los tiene.
      if (window.ColchonPorExcepcion) {
        try {
          targetVolume = window.ColchonPorExcepcion.acotar(
            String((window.state || {}).autoComposerGenre || ''), sectionInfo && sectionInfo.section, trackId, targetVolume, rolesPresent);
        } catch (e) { window.RedDeFallos?.avisar(e, 'ColchonPorExcepcion.acotar (banda)'); }
      }
      trackVolumes[trackId] = targetVolume;
    }
    aplicarSueloDelBreak(trackVolumes, sectionInfo, energyScale);
    return trackVolumes;
  }

  // EL BREAK NO SE VACÍA ENTERO (2026-09-23, el usuario: "el break es como que para, vacía todo
  // demasiado en algunos géneros"). Medido con el arnés (break contra groove, una canción por género):
  // ska dejaba el break en 0,6 voces melódicas —la lista de la sección se dejaba fuera la rítmica, el
  // órgano y el teclado: el SKANK, la seña del género, a volumen 0 los ocho compases— y grunge se
  // quedaba sin bajo. Un break respira, no se apaga. Solo en secciones de tipo break (los versos
  // escasos son arreglo y se quedan como están):
  //   · el bajo no se va nunca: si la sección lo deja a 0, vuelve contenido (70 %);
  //   · quedan al menos DOS voces melódicas: se rescata primero la rítmica (el pulso de la banda),
  //     luego teclado, órgano y acordes, contenidos (60 %). El solista no se rescata: el break es
  //     justo donde descansa.
  const SECCIONES_DE_BREAK = /break|bridge|puente|interlude|interludio|breakdown/i;
  const RESCATE_DEL_BREAK = ['guitar_rhythm', 'keys', 'organ', 'chords', 'guitar_rhythm2', 'synth_pad', 'pad', 'strings'];
  const NO_MELODICAS = /^(drums|bass)$/;
  function aplicarSueloDelBreak(trackVolumes, sectionInfo, energyScale) {
    const seccion = String((sectionInfo && (sectionInfo.section || sectionInfo.name)) || '');
    if (!SECCIONES_DE_BREAK.test(seccion)) return;
    const canales = (window.state && window.state.channels) || {};
    const existe = (trackId) => Boolean(canales[trackId]);
    if (existe('bass') && Object.prototype.hasOwnProperty.call(trackVolumes, 'bass') && !(Number(trackVolumes.bass) > 0.001)) {
      trackVolumes.bass = energyScale * 0.7;
    }
    const melodicasVivas = Object.entries(trackVolumes)
      .filter(([trackId, volumen]) => !NO_MELODICAS.test(trackId) && existe(trackId) && Number(volumen) > 0.001).length;
    let faltan = 2 - melodicasVivas;
    for (const trackId of RESCATE_DEL_BREAK) {
      if (faltan <= 0) break;
      if (!existe(trackId) || !Object.prototype.hasOwnProperty.call(trackVolumes, trackId)) continue;
      if (Number(trackVolumes[trackId]) > 0.001) continue;
      trackVolumes[trackId] = energyScale * 0.6;
      faltan -= 1;
    }
  }

  function getTrackForRole(role) {
    return ROLE_TO_TRACK_ID[String(role || '').toLowerCase()] || null;
  }

  // ¿EN QUÉ COMPASES DEL CLIP ESTA PISTA VA A ESTAR A CERO? (2026-10-06, censo de metal: keys «MUDA»,
  // 50 % de sus compases escritos con el canal a cero). La estructura de banda solo deja el teclado en el
  // estribillo y resolveTrackVolumes lo pone a cero en el resto, pero el compositor lo escribía igual: notas
  // que nadie oye. Misma autoridad, misma pregunta: el compositor la hace antes de escribir. Devuelve los
  // índices (0 = primer compás del clip) o null si no hay estructura de banda que consultar.
  function compasesCalladosDePista(genero, trackId, compasInicial, compases) {
    const banda = window.BandComposer || window._autoDjBandComposer;
    if (!banda || typeof banda.getCurrentSection !== 'function') return null;
    const callados = new Set();
    for (let indice = 0; indice < compases; indice += 1) {
      const seccion = banda.getCurrentSection(genero, Math.max(0, Math.round(Number(compasInicial) || 0)) + indice);
      if (!seccion || !Array.isArray(seccion.instruments)) continue;
      const volumenes = resolveTrackVolumes(seccion, seccion.energy);
      if (Object.prototype.hasOwnProperty.call(volumenes, trackId) && volumenes[trackId] === 0) callados.add(indice);
    }
    return callados;
  }

  /** Quita de `notas` (en sitio) las de los compases que la orquestación deja a cero; devuelve cuántas quedan. */
  function quitarNotasCalladas(notas, genero, trackId, compasInicial, compases, pasosPorCompas) {
    const callados = compasesCalladosDePista(genero, trackId, compasInicial, compases);
    if (!callados || !callados.size || !Array.isArray(notas)) return Array.isArray(notas) ? notas.length : 0;
    for (let indice = notas.length - 1; indice >= 0; indice -= 1) {
      if (callados.has(Math.floor(Math.max(0, Number(notas[indice].startStep) || 0) / pasosPorCompas))) notas.splice(indice, 1);
    }
    return notas.length;
  }

  window.SectionOrchestration = {
    ROLE_TO_TRACK_ID,
    LEAD_ROLE,
    LEAD_FORWARD_SECTIONS,
    rolesPresentInSection,
    resolveLeadMode,
    leadPlaysDevelopedMelody,
    resolveTrackVolumes,
    getTrackForRole,
    compasesCalladosDePista,
    quitarNotasCalladas,
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[SectionOrchestration] Fuente única de orquestación por sección cargada');
  }
})();
