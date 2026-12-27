#!/usr/bin/env node
/**
 * build-web-bundle.js — Genera web-deploy/ agrupando los ~850 <script src> en ~20
 * CHUNKS (no 1 solo). Motivo doble:
 *
 *  1) El hosting (gailu.net) devuelve 202 text/html a ~1/3 de los archivos cuando se
 *     piden los 847 a la vez (límite anti-flood) → la app cargaba a medias (faltaba la
 *     cadena de mastering → audio saturado). ~20 chunks = ~20 peticiones, bajo el umbral.
 *
 *  2) Un ÚNICO bundle rompe por TDZ: con 847 <script> separados, una `const` global
 *     declarada en un archivo tardío (p.ej. DEBUG_LOGGING en app.js:240) no existe aún
 *     cuando corre un archivo temprano → `typeof DEBUG_LOGGING` da "undefined". Al
 *     concatenar TODO en un scope, esa const entra en TDZ desde el inicio → el primer
 *     `typeof` lanza ReferenceError y detiene el resto. Cada chunk es un <script>
 *     separado → se preserva el aislamiento por-script y el TDZ no aparece.
 *     app.js (que declara DEBUG_LOGGING y otras globales léxicas) va en su PROPIO chunk
 *     final para que ningún otro archivo comparta scope con esas declaraciones.
 *
 * El index.html FUENTE no se toca (localhost carga los archivos sueltos, fáciles de
 * depurar). Solo regenera web-deploy/{bundle-NNN.js, index.html}.
 *
 * Uso: node scripts/build-web-bundle.js
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "web-deploy");
const CHUNK_SIZE = 40; // 847/40 ≈ 22 chunks + app.js → ~23 peticiones
const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
// Sello de build para la copia servida (ver el reemplazo más abajo).
let selloDeBuild = null;
try {
  selloDeBuild = require("child_process")
    .execSync("node scripts/build/stamp-build.js --sello-solo", { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] })
    .toString().trim() || null;
} catch (e) { selloDeBuild = null; }

const scriptRe = /<script\s+src="((?:src\/|app\.js)[^"]*)"\s*><\/script>/g;
const srcs = [];
let m;
while ((m = scriptRe.exec(indexHtml)) !== null) srcs.push(m[1]);
if (srcs.length === 0) { console.error("No se encontraron <script src> globales."); process.exit(1); }

// RED ANTI-PÉRDIDA (2026-09-04). El regex de arriba solo reconoce UNA forma exacta de
// <script>: `<script src="...">`, sin más atributos. Cualquier otra —empezando por el
// `type="module"` que el plan antifrágil quiere introducir— NO CASA, y entonces el archivo
// no entra en ningún chunk y DESAPARECE DEL DEPLOY EN SILENCIO. El motor publicado corre
// con un trozo menos y nadie se entera hasta que un usuario dice "suena raro".
//
// Esto compara la cuenta del regex contra TODOS los <script src> locales del documento. Si
// bailan, el build FALLA en vez de publicar un paquete incompleto: es justo la clase de
// fallo silencioso que este proyecto ya ha pagado dos veces.
const moduleRe = /<script\s+type="module"\s+src="((?:src\/|app\.js)[^"]*)"\s*><\/script>/g;
const modulos = [...indexHtml.matchAll(moduleRe)].map((x) => x[1]);
const clasicos = srcs.filter((s) => !modulos.includes(s));

// Scripts que el index carga a propósito FUERA del bundle y que este script copia tal
// cual más abajo. Están aquí para que la red no los denuncie, pero SIN silenciar la
// comprobación: si aparece cualquier otro, el build falla.
// menu-ravero.js: el menú común del sitio (2026-10-28), que también viaja en SHELL_FILES.
// idioma-ravero.js: inglés y euskera (2026-12-27); sus tablas las pide él mismo, por eso van en SHELL_FILES.
const COPIADOS_APARTE = ["scripts/audit/runtime-coverage.js", "menu-ravero.js", "idioma-ravero.js"];

const todosLosScripts = [...indexHtml.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)]
  .map((x) => x[1])
  .filter((ruta) => !/^(https?:)?\/\//.test(ruta));   // los externos no se bundlean
const noReconocidos = todosLosScripts.filter((ruta) => !srcs.includes(ruta) && !modulos.includes(ruta) && !COPIADOS_APARTE.includes(ruta));
if (noReconocidos.length) {
  console.error("\n✗ HAY <script> QUE EL BUNDLER NO RECONOCE Y SE PERDERÍAN EN EL DEPLOY:\n");
  for (const ruta of noReconocidos.slice(0, 10)) console.error("    " + ruta);
  if (noReconocidos.length > 10) console.error(`    … y ${noReconocidos.length - 10} más.`);
  console.error("\n  El bundler solo entiende `<script src=\"...\"></script>` a secas. Si has añadido");
  console.error("  un type=\"module\" u otro atributo, hay que enseñárselo ANTES de subir nada.\n");
  process.exit(1);
}

// MÓDULOS ES (2026-09-04): NO se concatenan. Meter un `import`/`export` dentro de un chunk
// clásico es error de sintaxis directo, y además un módulo tiene su propio ámbito: la
// concatenación, que aquí funciona precisamente porque todo comparte el ámbito global, no
// vale para ellos. Cada módulo se empaqueta con esbuild (bundle:true) en un archivo propio
// que se carga con <script type="module">, respetando su semántica *deferred*.
//
// Hoy la lista está VACÍA a propósito: esto es el paso 1 del plan antifrágil —enseñar a las
// herramientas— no la migración. Cuando se migre el primer archivo hoja, aquí ya no hay que
// tocar nada: basta con el prefijo `module:` en scripts/script-manifest.json.
// Separar app.js (declara globales léxicas como DEBUG_LOGGING) para aislarlo en su chunk.
const appEntries = clasicos.filter((s) => s === "app.js");
const others = clasicos.filter((s) => s !== "app.js");

// Agrupar `others` en chunks contiguos (preserva orden); app.js como último chunk propio.
const groups = [];
for (let i = 0; i < others.length; i += CHUNK_SIZE) groups.push(others.slice(i, i + CHUNK_SIZE));
appEntries.forEach((a) => groups.push([a]));

fs.mkdirSync(OUT, { recursive: true });
const stamp = String(Date.now());
const chunkNames = [];
let missing = 0;

// MINIFICADO (−parse en móvil): whitespace+sintaxis SOLAMENTE. NUNCA identificadores —
// este código es una sopa de globals compartidos entre chunks (bare refs cross-file);
// renombrar cualquier top-level rompería la app entera. Los comentarios-ensayo del
// fuente son la mayor parte del peso: quitarlos reduce ~40% lo que el móvil parsea.
// Opt-out para depurar en producción: node scripts/build-web-bundle.js --no-minify
const MINIFY = !process.argv.includes("--no-minify");
let esbuild = null;
if (MINIFY) {
  try { esbuild = require("esbuild"); } catch (e) {
    console.warn("esbuild no disponible — bundles sin minificar (npm install para tenerlo).");
  }
}
function minifyChunk(code, name) {
  if (!esbuild) return code;
  try {
    const out = esbuild.transformSync(code, {
      minifyWhitespace: true,
      minifySyntax: true,
      minifyIdentifiers: false, // ¡CRÍTICO! ver comentario de arriba
      target: "es2018",
    });
    return out.code;
  } catch (e) {
    console.warn(`  minify falló en ${name} (${e.message.split("\n")[0]}) — chunk sin minificar`);
    return code;
  }
}

// Cada trozo va firmado y la página comprueba que llegaron todos enteros: ver scripts/build/guardian-de-trozos.js.
const { firmarTrozo, scriptDelGuardian } = require("./build/guardian-de-trozos.js");
const firmasDeTrozos = {};
groups.forEach((group, idx) => {
  let chunk = `/* BUNDLE chunk ${idx} — generado por build-web-bundle.js, NO editar */\n`;
  for (const rel of group) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) { console.warn("  FALTA:", rel); missing += 1; continue; }
    // ';' antes evita ASI entre `})()` y el `(` del IIFE siguiente.
    let fuente = fs.readFileSync(file, "utf8");
    // SELLO DE BUILD en la copia servida, no en el fuente: así web-deploy siempre lleva la
    // versión real (rNN del commit + hash del árbol) sin dejar el árbol de trabajo sucio
    // después de cada build. El sello es lo primero que se mira cuando algo "no cambia
    // después de arreglarlo", y estuvo clavado en r256 durante 22 revisiones.
    if (rel.endsWith("core/logger.js") && selloDeBuild) {
      fuente = fuente.replace(/window\.__BUILD__ = '[^']*';/, `window.__BUILD__ = '${selloDeBuild}';`);
    }
    chunk += `\n;/* ===== ${rel} ===== */\n` + fuente + "\n";
  }
  const name = `bundle-${String(idx).padStart(3, "0")}.js`;
  const trozo = firmarTrozo(name, minifyChunk(chunk, name));   // la firma, después de minificar: es lo que se sirve
  firmasDeTrozos[name] = trozo.firma;
  fs.writeFileSync(path.join(OUT, name), trozo.codigo);
  chunkNames.push(name);
});

// index.html: reemplazar el bloque de <script src> globales por los chunks en orden.
// PRUEBA A/B: ?desktopmode=1 hace que un móvil se detecte como escritorio (IS_MOBILE_DEVICE
// = false), desactivando TODAS las ramas/optimizaciones de móvil. Se inyecta ANTES de los
// chunks para que app.js evalúe isLikelyMobileDevice() ya parcheado. Diagnóstico puro.
const desktopModeShim = '<script>(function(){try{var p=new URLSearchParams(location.search);'
  // ?lite=1 debe fijarse ANTES de ejecutar los chunks: audio-engine-lite.js lee el
  // flag en el momento de cargar (el snippet del final del body llegaría tarde).
  + "if(p.get('lite')==='1'){window.AUDIO_ENGINE_LITE=true;}"
  // ?drumworklet=1: batería por worklet TAMBIÉN en móvil (los triggers la limitan a
  // desktop; en el Redmi el modo desktop suena más limpio — posible causa: el path
  // nativo móvil crea nodos por golpe y el worklet no). A/B por oído.
  + "if(p.get('drumworklet')==='1'){window.FORCE_DRUM_WORKLET=true;}"
  // ?meterloop=0: apaga el lazo de loudness por medidor (empuja trim hacia el target
  // LUFS; sospechoso de machacar el limitador en el altavoz del móvil).
  + "if(p.get('meterloop')==='0'){window.AUTODJ_METER_LOUDNESS=false;}"
  // ?sr=24000: frecuencia de muestreo del contexto — a 24 kHz el DSP entero cuesta
  // la mitad (la palanca más potente para hardware débil). Debe fijarse ANTES de
  // crear el AudioContext, por eso va en el shim de cabecera.
  + "var sr=parseFloat(p.get('sr'));if(isFinite(sr)){window.AUDIO_FORCE_SAMPLE_RATE=sr;window.__AUDIO_SR_EXPLICITO=true;}"
  // ?radiosr=N: tasa SOLO del render de la radio (RadioEstado.sampleRate). Va aparte de ?sr=
  // porque la radio renderiza offline con 30 s de colchón y no comparte el presupuesto del
  // directo: 32000 es el suelo con aire hasta 16 kHz, 44100 la transparencia completa.
  + "var radiosr=parseFloat(p.get('radiosr'));if(isFinite(radiosr)){window.RADIO_SAMPLE_RATE=radiosr;}"
  // ?radiolat=playback|balanced|segundos: búfer de salida de la radio en el móvil (prueba del petardeo con la
  // pantalla apagada, 2026-10-24; ver iniciarRadio en render-ahead-probe.js).
  + "var radiolat=p.get('radiolat');if(radiolat){window.RADIO_LATENCIA=radiolat;}"
  // ?tier=N: fija/resetea el nivel del gobernador adaptativo (0=motor completo,
  // 1=lite, 2=lite+24kHz, 3=ultralite: cap voces 4 + supersaw/PWM fuera).
  // ?tier=0 borra la calibración guardada del dispositivo.
  + "var tier=p.get('tier');if(tier!==null){try{if(tier==='0'){localStorage.removeItem('NGM_AUDIO_TIER');}else{localStorage.setItem('NGM_AUDIO_TIER',tier);}}catch(e){}}"
  // ?dbg=1 — DIAGNÓSTICO EN PANTALLA (móvil sin devtools): crea el elemento
  // runtimeDebugInline como banda fija arriba; el monitor de rendimiento
  // (refresh-runtime-debug.js) lo rellena solo cada tick: salud de audio, lag del
  // hilo principal, fps y voces vs caps. Para leer números REALES del dispositivo.
  // Colgado de documentElement (no body: la fachada móvil poda/transforma el body
  // y el div desaparecía — "no se ve la línea") + texto inicial visible + latido
  // que lo re-engancha si una poda lo quita.
  // Contenedor fijo con DOS líneas: la del monitor (id runtimeDebugInline, la
  // sobreescribe refresh-runtime-debug con textContent) y la de ERRORES debajo
  // (mini-consola remota: sin devtools en el móvil, esto ES la consola).
  + "if(p.get('dbg')==='1'){var dbgBox=document.createElement('div');dbgBox.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147483647;background:rgba(0,0,0,.82);font:11px/1.4 monospace;padding:3px 6px;pointer-events:none;white-space:pre-wrap;';"
  // ADOPTAR el #runtimeDebugInline del propio index si existe (el pintor escribe
  // en el PRIMERO por orden de documento; crear un gemelo dejaba el overlay
  // congelado en 'esperando monitor' mientras el real se pintaba oculto).
  // Moverlo dentro de la caja conserva la referencia cacheada del pintor.
  + "var dbgDiv=document.createElement('div');dbgDiv.textContent='Dbg: esperando monitor\\u2026';dbgDiv.style.color='#7CFC00';dbgBox.appendChild(dbgDiv);"
  + "var adopta=function(){var real=document.getElementById('runtimeDebugInline');if(real&&real!==dbgDiv){try{real.style.cssText='color:#7CFC00;display:block;';dbgBox.replaceChild(real,dbgDiv);dbgDiv=real;}catch(e){}}else if(!real){dbgDiv.id='runtimeDebugInline';}};"
  + "var dbgErr=document.createElement('div');dbgErr.style.color='#ff6b6b';dbgBox.appendChild(dbgErr);var dbgErrs=[];var pintaErr=function(m){dbgErrs.push(String(m).slice(0,200));if(dbgErrs.length>3)dbgErrs.shift();dbgErr.textContent=dbgErrs.join('\\n');};"
  + "window.addEventListener('error',function(e){pintaErr((e.message||'error')+' @'+String(e.filename||'').split('/').pop()+':'+e.lineno);});"
  + "window.addEventListener('unhandledrejection',function(e){pintaErr('promesa: '+(e.reason&&e.reason.message||e.reason));});"
  // Tercera línea: LATIDO desde el propio shim cada 2s — playing/ctx/tasa/tier
  // y si el timer "performance" está armado en TimerRegistry. Independiente del
  // monitor: si esta línea vive y la verde no, el timer no se armó.
  + "var dbgHb=document.createElement('div');dbgHb.style.color='#6cb8ff';dbgBox.appendChild(dbgHb);"
  + "var engancha=function(){try{if(!dbgBox.isConnected)document.documentElement.appendChild(dbgBox);adopta();}catch(e){}"
  + "try{var st=window.state||{};var ctx=window.audioCtx;var tm=window.TimerRegistry&&window.TimerRegistry._timers;var nPerf=0,nTot=0;if(tm&&tm.forEach){tm.forEach(function(t){nTot++;if(t.category==='performance')nPerf++;});}"
  + "dbgHb.textContent='hb: playing='+(st.playing?'SI':'no')+' dj='+(st.autoComposerEnabled?'on':'off')+' ctx='+(ctx?ctx.state+'@'+ctx.sampleRate:'null')+' ultra='+(window.AUDIO_ENGINE_ULTRALITE===true?'SI':'no')+' honesto='+(window.HONEST_MOBILE_MODE===true?'SI':'no')+' tPerf='+nPerf+'/'+nTot;}catch(e){dbgHb.textContent='hb err: '+e.message;}};"
  + "engancha();setInterval(engancha,2000);}"
  // MOTOR DE ESCRITORIO POR DEFECTO EN MÓVIL (2026-07-04): bisección en un Redmi 8
  // real — con detección de móvil el audio salía "sucio/saturado" y NINGUNA rama
  // individual lo explicaba (lite/lufs/voices/hpf/drumworklet/meterloop probados);
  // con detección de escritorio el mismo teléfono suena "limpio y fluido". La fachada
  // móvil y la poda del DOM van por VIEWPORT, así que sobreviven al parche (verificado
  // headless: fachada+poda+mobile-fast+sonando con IS_MOBILE=false). Se aplica el
  // mismo parche que ?desktopmode=1 a todo dispositivo móvil. Opt-out: ?audiomovil=1.
  // pointer:coarse SOLO ya no basta: un PORTÁTIL TÁCTIL lo cumple y recibía el modo honesto
  // completo (24 kHz + ULTRALITE + blocklist de géneros) sin necesidad → "suena machacado" en
  // desktop táctil. Ahora coarse cuenta como móvil solo con PANTALLA PEQUEÑA (<820px de lado menor).
  + "var esMovil=/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent)||(window.matchMedia&&window.matchMedia('(pointer: coarse)').matches&&Math.min(screen.width,screen.height)<820);"
  // Señal del dispositivo REAL para políticas de RAM/CPU (p.ej. carga perezosa de
  // modelos): el disfraz de abajo hace que IS_MOBILE_DEVICE salga false en móvil,
  // y eso es lo correcto para el AUDIO — pero la memoria/red del teléfono siguen
  // siendo de teléfono. model-load-policy.js lee esta variable con prioridad.
  + "window.__NGM_REAL_MOBILE=esMovil;"
  // RADIO-PRIMERO EN MÓVIL (07-17, "me carga la interfaz autodj"): el panel de radio
  // se monta en DOMContentLoaded, pero en un teléfono los bundles tardan y el usuario
  // VE construirse el laboratorio AutoDJ hasta entonces. Desde el frame 0: ocultar
  // #main-content y poner un splash "Cargando la radio" que mountRenderProbeUI retira
  // al montarse. Seguridad: si en 25s el panel no montó (error de arranque), el splash
  // se quita solo y la app vuelve a verse. Escape: ?renderprobe=0.
  // …salvo con ?seguir= (06-10): el móvil entra en la red de Raveros (mando-seguidor.js) y la radio no se
  // monta (render-ahead-probe.js); el splash taparía 25 s el panel del seguidor.
  + "if(esMovil&&p.get('renderprobe')!=='0'&&!p.get('seguir')){"
  + "var stRadio=document.createElement('style');stRadio.id='radioSplashStyle';stRadio.textContent='#main-content{display:none !important}';document.documentElement.appendChild(stRadio);"
  + "var spRadio=document.createElement('div');spRadio.id='radioSplash';spRadio.style.cssText='position:fixed;inset:0;z-index:2147483645;background:#0d0f1a;color:#e8ecff;display:flex;align-items:center;justify-content:center;font:17px system-ui;';"
  + "spRadio.textContent='\\ud83d\\udcfb Cargando la radio\\u2026';document.documentElement.appendChild(spRadio);"
  + "setTimeout(function(){if(!document.getElementById('renderAheadPanel')){var s=document.getElementById('radioSplash');if(s)s.remove();var e=document.getElementById('radioSplashStyle');if(e)e.remove();}},25000);"
  + "}"
  // MODO MÓVIL HONESTO — F0 (esqueleto). Flag ESTÁTICO desde el frame 0, DESACOPLADO
  // del gobernador adaptativo: no lee ni escribe NGM_AUDIO_TIER (a diferencia de
  // AUDIO_ENGINE_LITE, que el gobernador reescribe en vivo). Se enciende con ?lite=1
  // explícito o AUTOMÁTICAMENTE en móvil REAL (mismo criterio que el suelo de tier 1
  // en frío: opt-out window.FORCE_FULL_QUALITY para teléfonos potentes). Usa esMovil
  // (UA real) porque va ANTES del disfraz de escritorio de abajo. En F0 NINGÚN módulo
  // del motor lo lee todavía: solo lo muestra el overlay ?dbg=1 y el badge — las fases
  // siguientes colgarán de este flag synth-only, cap de voces y máster mínima.
  // CLASE DE TELÉFONO (2026-09-17, "en móvil se oye denso, no nítido ni brillante"): hasta hoy
  // TODO móvil recibía el paquete entero de recortes calibrado contra un Redmi 8 — 24 kHz
  // (Nyquist 12 kHz: el aire de charles y platos no existe), ULTRALITE (supersaw/PWM fuera,
  // 4 voces sostenidas) y lite (reverb/delay/auto-pan fuera → todo apilado en el centro y seco).
  // Eso son exactamente los tres síntomas. Un teléfono de hoy no es aquel Redmi, así que la
  // degradación pasa a ir por CAPACIDAD MEDIDA y no por "es un móvil". La red de seguridad
  // sigue puesta: el gobernador adaptativo (audio-adaptive-governor.js) mide el hilo de audio
  // en vivo y degrada a lite/24 kHz/ultralite si este teléfono concreto no llega.
  + "var nucleosMovil=Number(navigator.hardwareConcurrency)||0;"
  // deviceMemory no existe en Safari/iOS (queda en 0): ahí manda el número de núcleos.
  + "var memoriaMovilGb=Number(navigator.deviceMemory)||0;"
  + "var esIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent);"
  // ALTA: gama alta actual (8+ núcleos y 6+ GB, o cualquier iPhone de 6+ núcleos) → calidad
  // COMPLETA de salida: 48 kHz, espacio y síntesis enteros. Si se ahoga, el gobernador baja.
  + "var movilPotente=esMovil&&((nucleosMovil>=8&&(memoriaMovilGb>=6||memoriaMovilGb===0))||(esIOS&&nucleosMovil>=6));"
  // MEDIA: gama media (6+ núcleos y 4+ GB) → se mantiene el presupuesto de voces del modo
  // honesto (es lo que evita el petardeo en géneros densos) pero NO a 12 kHz de techo: 32 kHz
  // devuelve el brillo hasta 16 kHz costando un tercio más de DSP, no el doble.
  + "var movilMedio=esMovil&&!movilPotente&&nucleosMovil>=6&&(memoriaMovilGb>=4||memoriaMovilGb===0);"
  // Escape manual por URL para juzgar de oído sin adivinar la clase: ?calidad=alta|media|baja.
  + "var calidadPedida=p.get('calidad');"
  + "if(calidadPedida==='alta'){movilPotente=esMovil;movilMedio=false;}"
  + "else if(calidadPedida==='media'){movilPotente=false;movilMedio=esMovil;}"
  + "else if(calidadPedida==='baja'){movilPotente=false;movilMedio=false;}"
  + "if(movilPotente&&p.get('lite')!=='1'){window.FORCE_FULL_QUALITY=true;}"
  + "window.HONEST_MOBILE_MODE=(p.get('lite')==='1')||(esMovil&&window.FORCE_FULL_QUALITY!==true);"
  // La gama media es honesta en presupuesto de voces, pero NO ultralite: el ultralite apaga el
  // espacio para TODOS los géneros y deja muerta la ruta proporcional de apply-genre-immediate
  // (que ya devuelve reverb/delay/auto-pan a los géneros ligeros — nodos compartidos, coste O(1)).
  // Sin esto, "denso" era inevitable en cualquier teléfono.
  + "if(window.HONEST_MOBILE_MODE===true&&movilMedio){window.NGM_MOVIL_GAMA_MEDIA=true;}"
  // MODO MÓVIL HONESTO — 24 kHz DESDE EL FRAME 0. Medido en dispositivo (ax:445 con t:3,
  // ultra:si, lt:0): el hilo de AUDIO se ahoga aunque el principal esté sano → el DSP del
  // grafo no cabe a 48 kHz. A 24 kHz TODO el DSP cuesta la MITAD (la palanca más potente
  // para hardware débil; audio-context.js lo lee antes de crear el AudioContext). Aquí,
  // explícito y desde el frame 0, es AUTÓNOMO: no depende del gobernador (tier≥2 necesita
  // recarga) ni del disfraz (la ruta por tier exige esMovil por viewport). Respeta ?sr=.
  + "if(window.HONEST_MOBILE_MODE===true&&!isFinite(window.AUDIO_FORCE_SAMPLE_RATE)){window.AUDIO_FORCE_SAMPLE_RATE=(movilMedio?32000:24000);}"
  + "if(p.get('desktopmode')==='1'||(esMovil&&p.get('audiomovil')!=='1')){"
  + "Object.defineProperty(navigator,'userAgent',{get:function(){return 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';},configurable:true});"
  + 'var mm=window.matchMedia?window.matchMedia.bind(window):null;'
  + 'window.matchMedia=function(q){if(/coarse/.test(String(q)))return{matches:false,media:q,onchange:null,addListener:function(){},removeListener:function(){},addEventListener:function(){},removeEventListener:function(){},dispatchEvent:function(){return false;}};return mm?mm(q):{matches:false,media:q,addListener:function(){},removeListener:function(){},addEventListener:function(){},removeEventListener:function(){}};};'
  + '}}catch(e){}})();</script>';
// defer: el HTML termina de parsear y pinta ANTES de ejecutar los 5.4MB de JS
// (móvil: primer render mucho antes); el orden de ejecución se conserva (spec) y
// DOMContentLoaded espera a los defer, así que los inits no cambian. Los inline
// del HTML solo definen/escriben (verificado 2026-07-05) — no leen globals de chunks.
// Cada módulo ES, empaquetado APARTE con esbuild (bundle:true, format:esm). Sus imports se
// resuelven dentro del archivo, así que el paquete no depende del orden de carga para ellos
// —que es justo el punto de migrar a módulos—. Van al final del bloque: son deferred de
// todos modos, y así el orden del legacy no cambia ni un ápice.
const nombresDeModulo = [];
// Barrer los bundles de módulos de builds anteriores. Sin esto, retirar un módulo del
// manifest dejaba su `modulo-*.js` huérfano en el paquete para siempre: nadie lo carga,
// pero se sube al hosting y ensucia el deploy build tras build. (Los bundle-*.js clásicos
// se reescriben siempre con el mismo nombre, así que solo pasa con estos.)
if (fs.existsSync(OUT)) {
  for (const archivo of fs.readdirSync(OUT)) {
    if (/^modulo-.*\.js$/.test(archivo)) fs.unlinkSync(path.join(OUT, archivo));
  }
}
for (const relativo of modulos) {
  const origen = path.join(ROOT, relativo);
  if (!fs.existsSync(origen)) { console.warn("  FALTA (módulo):", relativo); missing += 1; continue; }
  const salida = "modulo-" + path.basename(relativo).replace(/\.js$/, "") + ".js";
  if (!esbuild) {
    // Sin esbuild no se puede resolver un import: copiar el archivo tal cual publicaría un
    // módulo con imports rotos. Mejor parar que subir algo que no arranca.
    console.error("\n✗ Hay módulos ES declarados y esbuild no está disponible: " + relativo);
    console.error("  Un módulo no se puede copiar sin resolver sus imports. npm install esbuild.\n");
    process.exit(1);
  }
  const resultado = esbuild.buildSync({
    entryPoints: [origen], bundle: true, format: "esm", write: false,
    minify: MINIFY, legalComments: "none", target: "es2020",
  });
  fs.writeFileSync(path.join(OUT, salida), resultado.outputFiles[0].text);
  nombresDeModulo.push(salida);
}

const tags = desktopModeShim + "\n    " + scriptDelGuardian(firmasDeTrozos, stamp) + "\n    "
  + chunkNames.map((n) => `<script defer src="${n}?v=${stamp}"></script>`).join("\n    ")
  + (nombresDeModulo.length ? "\n    " + nombresDeModulo.map((n) => `<script type="module" src="${n}?v=${stamp}"></script>`).join("\n    ") : "");
let first = true;
let outHtml = indexHtml.replace(scriptRe, () => (first ? ((first = false), tags) : ""));
// Los <script type="module"> del fuente también se quitan del index publicado: su contenido
// ya viaja empaquetado arriba. Sin esto quedarían DUPLICADOS —el módulo suelto y su bundle—
// y se ejecutarían dos veces.
outHtml = outHtml.replace(moduleRe, "");

// ── ESTUDIO BAJO DEMANDA: el markup pesado no se construye en el camino de la radio ──
// MEDIDO (07-28, deploy real, CPU ×4, UA de Android): el panel de radio tardaba 3.050 ms
// en estar en pantalla. De ese tiempo, la evaluación de TODO el JS son ~500 ms: el grueso
// era PARSEAR Y MAQUETAR el estudio — 297 KB de HTML y 4.953 nodos, de los que 4.044 (82%)
// cuelgan de #main-content, que en la radio se OCULTA con display:none pero se construye
// igual, y cuya inicialización costaba otros 247 ms (un bundle entero que desaparece del
// perfil al podar). Sin ese markup: 1.583 ms, la MITAD, con los mismos 29 bundles y los
// mismos 5,9 MB de JS. No era "cargar menos código", era no construir lo que no se ve.
//
// Cómo: el interior de #main-content va a un <template> (el navegador lo parsea a un
// fragmento inerte, sin render tree ni maquetación) y un script INLINE —que corre durante
// el parseo, antes que cualquier bundle `defer`— lo instancia salvo en el camino radio.
// En escritorio el DOM queda EXACTAMENTE igual que hoy, y con ?renderprobe=0 en el móvil
// también: el estudio se monta antes de que ningún init busque sus elementos.
//
// TRAMPA (caída en la primera versión): los <script> del index viven DENTRO de <main>, así
// que cortar en `</main>` metía el shim de arriba —y con él el disfraz de escritorio, el
// splash y el modo honesto— dentro del <template>, donde queda INERTE y no se ejecuta.
// El template debe terminar en el primer <script> del main, no en su cierre.
//
// Por lo mismo, la condición NO puede leer __NGM_REAL_MOBILE: el shim que la define corre
// DESPUÉS de este punto. Se calcula aquí con el user agent, que todavía es el real (el
// disfraz llega más tarde), y se prefiere la bandera solo si ya existiera.
//
// Verificado con la radio sonando sin el markup: 14 trozos, pico 0,745, 0 cortes y las
// mismas pistas que con el estudio completo.
{
  const marcaMain = outHtml.indexOf('id="main-content"');
  const abreMain = marcaMain >= 0 ? outHtml.indexOf('>', marcaMain) : -1;
  const cierreMain = outHtml.lastIndexOf('</main>');
  const primerScript = abreMain > 0 ? outHtml.indexOf('<script', abreMain) : -1;
  const finMain = (primerScript > 0 && primerScript < cierreMain) ? primerScript : cierreMain;
  if (abreMain > 0 && finMain > abreMain) {
    const instanciador = '<script>(function(){try{'
      + 'var p=new URLSearchParams(location.search);'
      + 'var esMovil=(window.__NGM_REAL_MOBILE!==undefined)?(window.__NGM_REAL_MOBILE===true)'
      + ':(/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent)||(window.matchMedia&&window.matchMedia("(pointer: coarse)").matches&&Math.min(screen.width,screen.height)<820));'
      + 'var radioPrimero=esMovil&&p.get("renderprobe")!=="0"&&!p.get("seguir");'
      // Expuesto para el futuro "ir al estudio" sin recargar. OJO: montarlo TARDE no basta
      // por sí solo — los inits de la UI ya habrán buscado sus elementos —, así que hoy el
      // paso al estudio sigue siendo recargar con ?renderprobe=0.
      + 'window.__montarEstudio=function(){'
      + 'var t=document.getElementById("estudioMarkup");'
      + 'if(!t||t.__montado)return false;'
      + 't.__montado=true;'
      + 'var main=document.getElementById("main-content");'
      + 'if(!main)return false;'
      + 'main.insertBefore(t.content.cloneNode(true),t);'
      + 'return true;};'
      + 'if(!radioPrimero)window.__montarEstudio();'
      + '}catch(e){}})();<\/script>';
    outHtml = outHtml.slice(0, abreMain + 1)
      + '<template id="estudioMarkup">'
      + outHtml.slice(abreMain + 1, finMain)
      + '</template>'
      + instanciador
      + outHtml.slice(finMain);
    console.log('estudio bajo demanda: markup de #main-content en <template> (no se construye en el camino de la radio)');
  } else {
    // Sin marcadores no se toca nada: mejor un arranque lento que un index roto.
    console.warn('⚠ no se encontró #main-content …</main>: el estudio se construirá siempre (arranque de radio más lento)');
  }
}

// Neutralizar el registro del Service Worker (con chunks ya no aporta y fue fuente de
// "código viejo"/HTML servido como JS): desregistrar cualquiera en lugar de registrar.
// DESREGISTRAR NO BASTA (07-26, "me pone en la radio r256" con r279 servido): unregister()
// deja intactas las CACHÉS del Service Worker, y mientras existan el navegador puede seguir
// sirviendo bundles viejos. Peor: si el SW viejo intercepta la petición del propio
// index.html, el código que lo desregistra NO LLEGA A EJECUTARSE NUNCA — un círculo que se
// autoperpetúa y que solo se rompe con hard-reload. Ahora, además de desregistrar, se
// BORRAN las cachés y se recarga UNA vez (marca en sessionStorage: sin ella sería un bucle
// de recargas) para que la página quede servida de red limpia.
outHtml = outHtml.replace(
  /navigator\.serviceWorker\.register\("\.\/sw\.js"\)\.catch\(function \(\) \{\}\);/,
  '(function(){var hadSW=false;'
  + 'navigator.serviceWorker.getRegistrations().then(function(rs){hadSW=rs.length>0;rs.forEach(function(r){r.unregister();});})'
  + '.then(function(){return (window.caches&&caches.keys)?caches.keys():[];})'
  + '.then(function(ks){if(!ks||!ks.length)return [];return Promise.all(ks.map(function(k){return caches.delete(k);}));})'
  + '.then(function(borradas){'
  + 'var limpiamos=hadSW||(borradas&&borradas.length);'
  + 'if(limpiamos&&!sessionStorage.getItem("ngmSwLimpio")){sessionStorage.setItem("ngmSwLimpio","1");location.reload();}'
  + '}).catch(function(){});})();',
);

// Refuerzo de desbloqueo de audio en móvil + badge de diagnóstico del estado del
// AudioContext (Android suele dejar el contexto 'suspended' = "progresa pero no suena").
// El badge se oculta con ?audiodebug=0. Quitar cuando el audio esté confirmado.
const audioUnlockSnippet = `
    <script>
    (function(){
      window.__NGM_BUILD_STAMP='${stamp}'; // sello del build para verificar qué versión sirve el hosting/caché
      // Palancas por URL para afinar el nivel desde el MÓVIL sin consola:
      //   ?lufs=-16    → objetivo de loudness (más negativo = más bajo/limpio; def móvil -12.5)
      //   ?drumtrim=0.5→ nivel de percusión (lo lee update-bus-pregains)
      try {
        var qs = new URLSearchParams(location.search);
        var lufs = qs.get('lufs');
        if (lufs !== null && isFinite(parseFloat(lufs))) window.AUTODJ_METER_LUFS_TARGET = parseFloat(lufs);
        // ?hpf=N: frecuencia del high-pass del master en movil (90 def, 20 = sin filtro).
        // Para confirmar/afinar el recorte de sub-grave que satura el altavoz del movil.
        // ?prune=0: NO podar el DOM de escritorio en móvil (A/B de la poda).
        if (qs.get('prune') === '0') window.MOBILE_PRUNE_DOM = false;
        // ?honestpool=0: desactivar el filtro de géneros del modo honesto (A/B:
        // volver a dejar entrar classical/ambient/… en la rotación del móvil).
        if (qs.get('honestpool') === '0') window.HONEST_GENRE_POOL_FILTER = false;
        // ?satguard=0: desactivar la guardia anti-saturación por medidor.
        if (qs.get('satguard') === '0') window.AUTODJ_SATURATION_GUARD = false;
        // ?carmode=0: desactivar el modo coche (MediaSession/<audio> en background).
        if (qs.get('carmode') === '0') window.BACKGROUND_PLAYBACK = false;
        // (?lite=1 se procesa en el shim de CABECERA, antes de los chunks.)
        // ?voices=N: cap de voces sostenidas en móvil (def 6; 4 = valor antiguo).
        // Para calibrar el "suena mal" (robo de voz) desde el propio móvil sin consola.
        var voices = qs.get('voices');
        if (voices !== null && isFinite(parseFloat(voices))) window.MOBILE_MAX_SUSTAINED_VOICES = parseFloat(voices);
        var hpf = qs.get('hpf');
        if (hpf !== null && isFinite(parseFloat(hpf))) {
          window.__mobileHpf = parseFloat(hpf);
          setInterval(function(){ try{ if(window.masterHighpassNode) window.masterHighpassNode.frequency.value = window.__mobileHpf; }catch(e){} }, 1000);
        }
      } catch(e){}
      function resumeAudio(){ try{ if(window.audioCtx && window.audioCtx.state==='suspended') window.audioCtx.resume(); }catch(e){} }
      ['touchstart','touchend','pointerdown','click'].forEach(function(ev){
        document.addEventListener(ev, resumeAudio, {capture:true, passive:true});
      });
      // OPT-IN (2026-09-05, a petición del usuario: "un panel con texto verde en la esquina
      // inferior izquierda"). Nació como opt-out —salía SIEMPRE salvo ?audiodebug=0— porque
      // se hizo para depurar en el móvil, sin cable ni consola, y allí es imprescindible.
      // Pero sólo se inyecta en el build, así que el usuario nunca lo veía en local y se lo
      // encontraba en cada escucha desde el servidor. Sigue a un parámetro de distancia.
      var show = ['1', 'true', 'si'].indexOf(String(new URLSearchParams(location.search).get('audiodebug'))) >= 0;
      if (!show) return;
      var b=document.createElement('div');
      // bottom:84px para no chocar con la botonera de la fachada móvil.
      b.style.cssText='position:fixed;bottom:84px;left:6px;z-index:2147483647;background:rgba(0,0,0,.85);color:#0f0;font:12px monospace;padding:4px 7px;border-radius:5px;pointer-events:none';
      // La fachada móvil oculta TODOS los hijos de <body> salvo ella misma
      // (body.mdj-active>*:not(#mobileDj){visibility:hidden!important}) — el inline
      // !important del propio badge gana a esa regla.
      b.style.setProperty('visibility','visible','important');
      b.textContent='audio: init';
      function mount(){ if(document.body){document.body.appendChild(b);} else {setTimeout(mount,200);} }
      mount();
      // Contador de long-tasks (bloqueos >50 ms del hilo) para MEDIR el jank en el
      // dispositivo real sin cable: 'lt' = bloqueos en los últimos 5 s.
      var longTasks=[];
      try { new PerformanceObserver(function(l){ l.getEntries().forEach(function(en){ longTasks.push(en.startTime+en.duration); }); }).observe({entryTypes:['longtask']}); } catch(e){}
      // Detector de AHOGO del hilo de audio (underruns = "chisporroteo/saturación" que
      // ningún parámetro de mezcla arregla): si el reloj de audio (currentTime) avanza
      // menos que el reloj de pared, el motor no rellena el buffer a tiempo.
      // ax = ms que el audio se quedó atrás en los últimos 5 s (sano: 0-2; ahogo: 20+).
      var refPerf=0, refCtx=0, atraso=0;
      setInterval(function(){
        var c=window.audioCtx;
        if(c&&c.state==='running'){
          var p=performance.now();
          if(refPerf){
            var esperado=(p-refPerf)/1000, real=c.currentTime-refCtx;
            atraso=Math.max(0,Math.round((esperado-real)*1000));
          }
          refPerf=p; refCtx=c.currentTime;
        } else { refPerf=0; atraso=0; }
      },5000);
      setInterval(function(){
        // La fachada móvil (#mobileDj) se monta DESPUÉS y a igual z-index tapa al badge:
        // recolocarlo como último hijo de <body> para que siempre pinte encima.
        try { if(document.body && b.parentNode===document.body && b.nextSibling) document.body.appendChild(b); } catch(e){}
        var c=window.audioCtx;
        var ahora=performance.now();
        longTasks=longTasks.filter(function(t){ return ahora-t<5000; });
        b.textContent='audio:'+(c?c.state:'no-ctx')+' play:'+(window.state&&window.state.playing?1:0)
          +' v:'+String(window.__NGM_BUILD_STAMP||'?').slice(-5)
          +' n:'+document.getElementsByTagName('*').length
          +(window.__desktopDomPruned?'✂':'')
          +' lt:'+longTasks.length
          +' ax:'+atraso
          // axg = misma métrica de ahogo pero la del gobernador (ventanas con warmup);
          // si divergen mucho de ax, el gobernador aún no mide (warmup/parado).
          +(typeof window.__NGM_AUDIO_STARVE_MS==='number'?' axg:'+window.__NGM_AUDIO_STARVE_MS:'')
          // sat = % de muestras pegadas al techo del limiter (SaturationMonitor post-limiter,
          // el detector FIABLE de "suena saturado"); ⚠ cuando el monitor lo declara.
          +(function(){try{var s=window.SaturationMonitor&&window.SaturationMonitor.getStats();return s?' sat:'+s.nearCeilingPct+(s.saturating?'⚠':''):'';}catch(e){return '';}})()
          // g = género que suena AHORA (para saber QUÉ estaba sonando en una captura de "suena mal").
          +(function(){try{var g=window.state&&window.state.autoComposerGenre;var g2=window.state&&window.state.autoComposerSecondaryGenre;return g?' g:'+g+(g2&&g2!=='none'?'+'+g2:''):'';}catch(e){return '';}})()
          +' t:'+(function(){try{return localStorage.getItem('NGM_AUDIO_TIER')||'0';}catch(e){return '?';}})()
          +(window.HONEST_MOBILE_MODE===true?' H':''); // H = MODO MÓVIL HONESTO activo (flag estático, desacoplado del tier)
      },800);
    })();
    </script>`;
outHtml = outHtml.replace("</body>", audioUnlockSnippet + "\n  </body>");
// El menú común se sirve con caché de un año como cualquier .js: sin ?v= el index lo pediría rancio.
outHtml = outHtml.replace('src="menu-ravero.js"', `src="menu-ravero.js?v=${stamp}"`)
  .replace('src="idioma-ravero.js"', `src="idioma-ravero.js?v=${stamp}"`);

// El dominio de las etiquetas para compartir se sustituye aquí (scripts/build/url-publica.js).
const { conUrlPublica } = require("./build/url-publica.js");
const PaginasPorIdioma = require("./build/paginas-por-idioma.js"); // en/landing.html, eu/apps.html…
const Buscadores = require("./build/buscadores.js"); // canonical, robots.txt, sitemap.xml y www → sin www
fs.writeFileSync(path.join(OUT, "index.html"), conVersionEnHojasDeEstilo(Buscadores.conCanonical(conUrlPublica(outHtml), "index.html")));

// CARCASA ESTÁTICA: antes se copiaba A MANO (y quedaba rancia — pasó con styles/
// tras la modularización CSS de 2026-07-05). Ahora el bundler deja web-deploy/
// completo salvo assets/ (pesados: rsync manual, ver docs de deploy).
// ayuda.html la genera build-user-docs.js desde docs/usuario/*.md (fuente única). Se
// regenera aquí para que el deploy nunca sirva una ayuda más vieja que los documentos.
//
// FUERA DEL ÁRBOL (2026-11-03): antes se regeneraban docs/INVENTARIO-MOTOR.md, ayuda.html y
// arquitectura.html EN SU SITIO, dentro del árbol compartido: otra sesión que commiteaba por
// rutas se llevaba esos cambios en su commit. Y los dos pasos iban en UN try que solo avisaba:
// si fallaba el inventario, ayuda.html tampoco se regeneraba y se publicaba la vieja con un ⚠
// y código 0. Ahora todo se genera en una carpeta temporal, cada paso por separado, y un paso
// que falla para el build. Regenerar los archivos versionados es un acto explícito:
// `npm run docs:inventario` y `node scripts/build-user-docs.js`.
const DIR_DOCS_GENERADOS = fs.mkdtempSync(path.join(require("os").tmpdir(), "ravero-docs-deploy-"));
const INVENTARIO_GENERADO = path.join(DIR_DOCS_GENERADOS, "INVENTARIO-MOTOR.md");
const PAGINAS_GENERADAS = new Set(["ayuda.html", "en/ayuda.html", "eu/ayuda.html"]);
function generarPasoDeDocs(nombreDelPaso, rutaDelScript, argumentos) {
  try {
    require("child_process").execFileSync(process.execPath, [rutaDelScript, ...argumentos], { stdio: "inherit" });
  } catch (err) {
    console.error(`  ✗ falló «${nombreDelPaso}»: ${err && err.message}`);
    console.error("    El deploy no sale con páginas de ayuda viejas: arréglalo y vuelve a preparar.");
    fs.rmSync(DIR_DOCS_GENERADOS, { recursive: true, force: true });
    process.exit(1);
  }
}
// El inventario del motor se genera desde el código antes de convertir los docs: así
// arquitectura.html nunca va por detrás de las tablas.
generarPasoDeDocs("inventario del motor", path.join(__dirname, "docs", "generar-inventario-motor.js"),
  [`--salida=${INVENTARIO_GENERADO}`]);
generarPasoDeDocs("ayuda.html y arquitectura.html", path.join(__dirname, "build-user-docs.js"),
  [`--salida-dir=${DIR_DOCS_GENERADOS}`, `--inventario=${INVENTARIO_GENERADO}`]);
for (const pagina of PAGINAS_GENERADAS) {
  if (!fs.existsSync(path.join(DIR_DOCS_GENERADOS, pagina))) {
    console.error(`  ✗ build-user-docs no dejó ${pagina}: el deploy no sale sin ella.`);
    process.exit(1);
  }
}
const SHELL_FILES = ["styles.css", "manifest.webmanifest", "favicon.svg",
  "landing.html", "legal.html", "apoyar.html",
  // Contador de conectados del pie de Ravero Simple (2026-12-25): lo llama src/ui/contador-de-conectados.js.
  "conectados.php",
  // El menú común de todas las páginas de la carcasa (2026-10-28): el mapa del sitio vive solo ahí.
  "menu-ravero.js", "idioma-ravero.js", "idiomas/textos-web.js", "idiomas/textos-app.js",
  "idiomas/textos-estudio.js", "idiomas/textos-aprender.js", "idiomas/textos-legal.js", "idiomas/textos-juegos.js",
  // Directorio de apps (2026-09-24): apps.html + la puerta de instalación de la radio con su
  // propio manifiesto. Son carcasa: abren index.html con parámetros, no copian el motor.
  "apps.html", "radio.html", "manifest-radio.webmanifest", "tu-cancion.html", "hilo-musical.html",
  // tu-cancion.html carga SUELTO src/ui/cancion-de-frase.js (2026-10-08: la receta frase → canción,
  // compartida con las quedadas del index). El bundle no publica src/: este archivo viaja aparte.
  "src/ui/cancion-de-frase.js",
  // Educación (2026-09-25): tres páginas + su vocabulario común + la librería del QR (MIT, en el
  // propio servidor: muchas redes de centros bloquean los CDN). El material va en assets/educacion.
  "anatomia.html", "oido.html", "clase.html", "educacion-comun.js", "vendor/qrcode-generator.js", "ayuda.html", "en/ayuda.html", "eu/ayuda.html", "explorador-instrumentos.html", "explorador-generos.html",
  // Monitor del motor (2026-10-11): la segunda pantalla, también en otro aparato por el relé del mando.
  "monitor.html", "monitor/monitor-familias.js", "monitor/monitor-datos.js", "monitor/monitor-diagnostico.js",
  "monitor/monitor-frecuencias.js", "monitor/monitor-rio.js", "monitor/monitor-taller.js", "monitor/monitor-demo.js", "monitor/monitor-arranque.js",
  // Licencia y autoría (2026-09-11): la AGPL y su atribución viajan con cada copia publicada.
  "LICENSE", "NOTICE.md", "TRADEMARKS.md", "THIRD_PARTY_NOTICES.md"];
// Los avisos legales NO pueden faltar en silencio (2026-09-14): el `existsSync` de abajo está
// para las páginas opcionales del shell, pero aplicado a la licencia significaba publicar un
// bundle AGPL SIN licencia y sin una línea de aviso. Aquí se grita; deploy-web.sh además para.
const LEGALES_OBLIGATORIOS = new Set(["LICENSE", "NOTICE.md", "TRADEMARKS.md", "THIRD_PARTY_NOTICES.md"]);
// VERSIÓN EN LOS SCRIPTS DE LAS PÁGINAS SUELTAS (2026-10-11, monitor del motor). El .htaccess sirve
// .js con caché de UN AÑO («immutable»): index.html lo esquiva con ?v= en cada chunk, pero las
// páginas de la carcasa cargaban sus scripts locales sin versión, y tras publicar una mejora el
// móvil seguía con el código viejo (lo mismo que mordió a los juegos el 30-09). Cada build cambia la URL.
// Las hojas de estilo locales también son «immutable» un año: sin ?v= el que ya entró se quedaba con el CSS
// viejo tras un deploy. En el index solo esto (sus paquetes ya llevan ?v= propio).
function conVersionEnHojasDeEstilo(html) {
  return html.replace(/<link([^>]*?)\shref="(?!https?:|\/\/)([^"?#]+\.css)"/g, (_completo, antes, ruta) => `<link${antes} href="${ruta}?v=${stamp}"`);
}
function conVersionEnScripts(html) {
  return conVersionEnHojasDeEstilo(html
    .replace(/<script([^>]*?)\ssrc="(?!https?:|\/\/)([^"?#]+\.js)"/g, (_completo, antes, ruta) => `<script${antes} src="${ruta}?v=${stamp}"`));
}
for (const f of SHELL_FILES) {
  // Las páginas de docs salen de la generación temporal de arriba, no de la copia versionada.
  const from = PAGINAS_GENERADAS.has(f) ? path.join(DIR_DOCS_GENERADOS, f) : path.join(ROOT, f);
  if (fs.existsSync(from)) {
    fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true });   // vendor/…
    if (f.endsWith(".html")) {
      const paginaLista = PaginasPorIdioma.conEnlacesEntreIdiomas(
        conVersionEnScripts(Buscadores.conCanonical(conUrlPublica(fs.readFileSync(from, "utf8")), f)), f.replace(/^(en|eu)\//, ""));
      fs.writeFileSync(path.join(OUT, f), paginaLista);
      if (PaginasPorIdioma.PAGINAS_TRADUCIDAS.includes(f)) {
        for (const idioma of PaginasPorIdioma.OTROS_IDIOMAS) {
          fs.mkdirSync(path.join(OUT, idioma), { recursive: true });
          const paginaTraducida = PaginasPorIdioma.paginaEn(idioma, paginaLista, f);
          fs.writeFileSync(path.join(OUT, idioma, f), paginaTraducida);
          // raverostudio.app/en/ a secas enseña la presentación (su canonical ya apunta a en/landing.html).
          if (f === "landing.html") fs.writeFileSync(path.join(OUT, idioma, "index.html"), paginaTraducida);
        }
      }
    }
    else fs.copyFileSync(from, path.join(OUT, f));
  }
  else if (LEGALES_OBLIGATORIOS.has(f)) console.warn(`  ⚠ FALTA ${f}: el bundle sale SIN licencia/atribución (¿archivo sin añadir a git?)`);
}
fs.rmSync(DIR_DOCS_GENERADOS, { recursive: true, force: true });
// index.html carga scripts/audit/runtime-coverage.js FUERA del bloque generado (es la
// auditoría de código muerto, inerte salvo con ?audit en la URL). Al no ser un script del
// bundle, nadie lo copiaba y el deploy servía un 404 en cada carga. Inocuo pero ruidoso —
// y engañoso: parece que falta media app cuando se abre la consola.
// La lista es la MISMA que usa la red anti-pérdida de arriba: así no pueden
// desincronizarse (una ruta que se copie pero no esté declarada rompería el build, y una
// declarada que no se copie daría un 404 en producción).
for (const relativo of COPIADOS_APARTE) {
  const origen = path.join(ROOT, relativo);
  if (!fs.existsSync(origen)) continue;
  const destino = path.join(OUT, relativo);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.copyFileSync(origen, destino);
}
// AUDIO-WORKLET: el procesador de percusión (2026-07-31). app.js pide
// `audio-worklet/drum-synth-processor.js` por addModule, y ese directorio NO se copiaba: en el
// deploy el addModule daba 404, initDrumSynthWorklet caía al catch y TODA la percusión se
// sintetizaba por la ruta nativa. Suena —el fallback funciona— pero no es lo mismo: la ruta
// nativa crea nodos por golpe en el hilo principal y, a diferencia de la del worklet, PASA POR
// EL CUPO DE VOCES (`activeDrumVoiceCount >= runtimeMaxDrumVoices → return`, en los seis
// triggers). En un electrónico denso, con charles a semicorcheas, eso descarta golpes en
// silencio. O sea: el deploy corría un motor de percusión distinto del que se prueba en local,
// y encima el que puede quedarse sin voces. Aquí no se decide nada de diseño — solo se copia
// lo que el código pide.
const dirWorklets = path.join(ROOT, "audio-worklet");
if (fs.existsSync(dirWorklets)) {
  fs.mkdirSync(path.join(OUT, "audio-worklet"), { recursive: true });
  let nWorklets = 0;
  for (const f of fs.readdirSync(dirWorklets)) {
    if (!f.endsWith(".js")) continue;
    fs.copyFileSync(path.join(dirWorklets, f), path.join(OUT, "audio-worklet", f));
    nWorklets += 1;
  }
  console.log(`audio-worklet copiado: ${nWorklets} procesador(es)`);
} else {
  console.warn("  ⚠ no existe audio-worklet/ en el repo: el deploy irá con síntesis nativa");
}

// PÁGINAS DE TRABAJO: fuera de la web, y se borran si una versión anterior las dejó (la subida es un espejo: lo que
// falta aquí se quita del servidor). La lista y el porqué, en scripts/build/solo-para-casa.js.
for (const ruta of require("./build/solo-para-casa.js").SOLO_PARA_CASA) fs.rmSync(path.join(OUT, ruta), { recursive: true, force: true });
const brandDir = path.join(ROOT, "assets", "brand");
if (fs.existsSync(brandDir)) {
  fs.mkdirSync(path.join(OUT, "assets", "brand"), { recursive: true });
  for (const entry of fs.readdirSync(brandDir)) {
    const from = path.join(brandDir, entry);
    if (fs.statSync(from).isFile()) {
      fs.copyFileSync(from, path.join(OUT, "assets", "brand", entry));
    }
  }
}
// DEMOS DE LA LANDING: pequeños (unos cientos de KB) y son lo ÚNICO que hace que la
// landing suene a Ravero y no a osciladores. Se copian aquí, como los de marca, porque
// este script NO toca assets/: de eso se encarga el primer paso de `npm run deploy:preparar`
// (el rsync a web-deploy/assets/, que tarda). No es un paso manual pendiente — cuando
// `deploy:preparar` termina, web-deploy/ está completo: los ~760 MB de assets dentro.
const demosDir = path.join(ROOT, "assets", "demos");
if (fs.existsSync(demosDir)) {
  fs.mkdirSync(path.join(OUT, "assets", "demos"), { recursive: true });
  let copiados = 0;
  for (const entry of fs.readdirSync(demosDir)) {
    const from = path.join(demosDir, entry);
    if (fs.statSync(from).isFile()) {
      fs.copyFileSync(from, path.join(OUT, "assets", "demos", entry));
      copiados += 1;
    }
  }
  console.log(`demos de la landing copiados: ${copiados} archivo(s)`);
} else {
  console.log("demos de la landing: NO hay assets/demos — la landing caerá al click sintético "
    + "(corre scripts/build/render-demos-landing.js con el directo parado)");
}
// sw.js NEUTRALIZADO Y AUTO-DESTRUCTIVO (07-24, "subo y aparece r191"): el build copiaba el sw.js de
// CACHÉ (neon-grid, cachea index.html+app.js) → los visitantes con el SW viejo registrado servían el
// index CACHEADO de una versión antigua (r191) e IGNORABAN los archivos nuevos subidos = atascados para
// siempre (el index nuevo se auto-desregistra, pero el SW viejo nunca dejaba que se cargara). Ahora
// desplegamos un SW que al ACTIVARSE borra TODAS las cachés, se desregistra y recarga la ventana → el
// navegador siempre pide sw.js por red (spec), así que el próximo deploy PURGA la caché vieja solo.
fs.writeFileSync(path.join(OUT, "sw.js"), [
  "// Service Worker NEUTRALIZADO — se autodestruye y purga cualquier caché de versiones anteriores.",
  "self.addEventListener('install', function () { self.skipWaiting(); });",
  "self.addEventListener('activate', function (event) {",
  "  event.waitUntil((async function () {",
  "    try { var ks = await caches.keys(); await Promise.all(ks.map(function (k) { return caches.delete(k); })); } catch (e) {}",
  "    try { await self.registration.unregister(); } catch (e) {}",
  "    try { var cs = await self.clients.matchAll({ type: 'window' }); cs.forEach(function (c) { c.navigate(c.url); }); } catch (e) {}",
  "  })());",
  "});",
  "",
].join("\n"));
// .htaccess: el hosting servía index.html SIN Cache-Control → el navegador lo cachea
// por heurística y sirve el index VIEJO (con sus bundles viejos) aunque se suba una
// versión nueva — "subo y sigue sonando igual/raro" (07-17: el usuario escuchaba r58
// con index cacheado tras subir r59). El index NO se cachea; los bundles sí (llevan
// ?v=timestamp, cambian de URL en cada build). Si el hosting no es Apache, es inerte.
const POLITICA_CSP = [
  "default-src 'self'",
  "script-src 'self' https://gc.zgo.at https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  "connect-src * data: blob:",
  "worker-src 'self' blob:",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://www.paypal.com",
].join('; ');
fs.writeFileSync(path.join(OUT, "robots.txt"), Buscadores.robots());
fs.writeFileSync(path.join(OUT, "sitemap.xml"), Buscadores.mapaDelSitio([...SHELL_FILES,
  ...PaginasPorIdioma.OTROS_IDIOMAS.flatMap((idioma) => PaginasPorIdioma.PAGINAS_TRADUCIDAS.map((pagina) => `${idioma}/${pagina}`))]));
fs.writeFileSync(path.join(OUT, ".htaccess"), [
  ...Buscadores.lineasDeHtaccess(),
  '<IfModule mod_headers.c>',
  // TODAS las páginas sin caché (2026-10-11), no solo el index: monitor.html y las de la carcasa
  // llevan ahora sus scripts con ?v= (conVersionEnScripts), y eso solo sirve si la PÁGINA llega nueva.
  '  <FilesMatch "\\.html$">',
  '    Header set Cache-Control "no-cache, must-revalidate"',
  '  </FilesMatch>',
  '  <FilesMatch "\\.(js|css)$">',
  '    Header set Cache-Control "public, max-age=31536000, immutable"',
  '  </FilesMatch>',
  // sw.js NUNCA immutable (07-24): es .js → la regla de arriba lo cachearía 1 año y el navegador podría
  // no coger el SW nuevo → el auto-destructivo no llega y el usuario queda atascado. Va DESPUÉS del
  // FilesMatch para que este Header gane. no-store: ni disco ni memoria.
  // Los procesadores de audio-worklet se piden con URL fija desde el código (addModule): «immutable» dejaba el
  // procesador viejo un año con los paquetes nuevos (piezas que el worklet cacheado no conoce = golpes mudos).
  // Revalidar cuesta un 304.
  '  <FilesMatch "-processor\\.js$">',
  '    Header set Cache-Control "no-cache, must-revalidate"',
  '  </FilesMatch>',
  '  <Files "sw.js">',
  '    Header set Cache-Control "no-store, no-cache, must-revalidate"',
  '  </Files>',
  // CSP EN REPORT-ONLY (2026-10-19, PLAN-DIEZ F9.9). No bloquea nada: el navegador avisa en la consola de
  // lo que una CSP estricta rompería, y `npm run eval:csp` carga las páginas con esta misma cabecera y lo
  // cuenta. connect-src queda abierto a propósito: el relé de casa vive en la IP de la wifi, los LLM locales
  // en localhost y las APIs las elige el usuario; una lista cerrada los mataría en silencio. Lo que la
  // estricta debe cerrar es script-src (scripts en línea y manejadores on* de index.html).
  '  <FilesMatch "\\.html$">',
  `    Header set Content-Security-Policy-Report-Only "${POLITICA_CSP}"`,
  '  </FilesMatch>',
  '</IfModule>',
  '',
  // COMPRESIÓN (2026-09-04). Medido sobre el paquete real: los 29 bundles pesan 6,54 MB
  // y con gzip -9 son 1,53 MB — un 77% menos EN CADA primera visita. El .htaccess llevaba
  // meses gestionando la caché sin pedir compresión, así que el JS viajaba entero. Es la
  // mejora de rendimiento más grande del proyecto y no toca ni una línea del motor.
  //
  // Va TODO dentro de <IfModule>: una directiva desconocida fuera de él tumba el sitio
  // con un 500, y aquí no se sabe qué módulos tiene el hosting. Si no están, esto es
  // inerte — exactamente igual que las cabeceras de arriba.
  //
  // brotli primero (comprime ~15% mejor que gzip y lo soporta cualquier navegador
  // actual); deflate como red para el resto. Los dos módulos pueden convivir: Apache
  // elige según el Accept-Encoding del navegador.
  '<IfModule mod_brotli.c>',
  '  AddOutputFilterByType BROTLI_COMPRESS text/html text/plain text/css text/xml',
  '  AddOutputFilterByType BROTLI_COMPRESS application/javascript text/javascript application/json',
  '  AddOutputFilterByType BROTLI_COMPRESS image/svg+xml application/manifest+json',
  '</IfModule>',
  '<IfModule mod_deflate.c>',
  '  AddOutputFilterByType DEFLATE text/html text/plain text/css text/xml',
  '  AddOutputFilterByType DEFLATE application/javascript text/javascript application/json',
  '  AddOutputFilterByType DEFLATE image/svg+xml application/manifest+json',
  // El audio NO hace falta excluirlo a mano: AddOutputFilterByType comprime SOLO los
  // tipos listados, y flac/wav/mp3/ogg no están en la lista. La primera versión añadía
  // un `SetEnv no-gzip` "por si acaso" y TUMBABA EL SITIO CON UN 500: SetEnv es de
  // mod_env, que no está en ningún <IfModule> de aquí, así que Apache abortaba la
  // petición entera. Lo cazó un Apache de verdad, no la documentación.
  '</IfModule>',
  // Sin esto, un proxy intermedio puede servir la versión comprimida a un cliente que
  // no la admite (o al revés). Barato y evita un fallo rarísimo de diagnosticar.
  '<IfModule mod_headers.c>',
  '  <FilesMatch "\\.(js|css|html|json)$">',
  '    Header append Vary Accept-Encoding',
  '  </FilesMatch>',
  '</IfModule>',
  '',
].join('\n'));
const stylesDir = path.join(ROOT, "styles");
if (fs.existsSync(stylesDir)) {
  fs.mkdirSync(path.join(OUT, "styles"), { recursive: true });
  for (const f of fs.readdirSync(stylesDir)) {
    if (f.endsWith(".css")) fs.copyFileSync(path.join(stylesDir, f), path.join(OUT, "styles", f));
  }
}

console.log(`${chunkNames.length} chunks (${srcs.length} archivos, ${missing} faltantes), app.js aislado`);
// UN ARCHIVO QUE FALTA ES UN DEPLOY ROTO (2026-11-03): solo avisaba con «FALTA» y salía en verde, así que un commit con el
// registro en index.html pero sin el archivo (otro worktree, otro clon) subía por FTP una app con un módulo menos.
if (missing > 0) {
  console.error(`✗ ${missing} archivo(s) del index.html no existen: el paquete saldría sin ellos. Revisa los «FALTA» de arriba.`);
  process.exit(1);
}
console.log(`carcasa copiada: ${SHELL_FILES.join(", ")} + styles/ (${fs.existsSync(stylesDir) ? fs.readdirSync(stylesDir).length : 0} css)`);
// El mensaje decía "assets/ va por rsync aparte" y se leía como si quedara un paso a mano
// (2026-09-14: me lo creí y lo repetí tres veces). Los assets YA están dentro: los pone el
// primer paso de `deploy:preparar`. Aquí solo se dice qué queda por hacer, y es una orden.
const pesoAssets = (() => {
  const dir = path.join(OUT, "assets");
  if (!fs.existsSync(dir)) return null;
  let bytes = 0;
  const recorrer = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = path.join(d, e.name);
      if (e.isDirectory()) recorrer(r); else bytes += fs.statSync(r).size;
    }
  };
  recorrer(dir);
  return Math.round(bytes / 1024 / 1024);
})();
console.log(`index.html: ${chunkNames.length} <script> + SW neutralizado.`);
console.log(`web-deploy/ está COMPLETO${pesoAssets ? ` (assets/ incluidos: ${pesoAssets} MB)` : ""}. Para publicarlo: npm run deploy:ftp (espejo incremental; el grueso solo viaja entero la primera vez).`);
