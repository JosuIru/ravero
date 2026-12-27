#!/usr/bin/env node
/**
 * GUARDIÁN del orden de carga de scripts (Fase 1 de docs/historico/planes-cumplidos/DISENO-CARGA-SCRIPTS.md).
 *
 * index.html carga ~1.011 módulos clásicos cuyo ORDEN es un contrato implícito:
 * una lectura *bare* en tiempo de carga cuyo proveedor aún no cargó = ReferenceError
 * que tumba el resto del script (clase de bug real: DEBUG_LOGGING, puentes léxicos).
 * Este guardián lo convierte en contrato VALIDADO, sin tocar el runtime:
 *
 *   1. EXISTENCIA: todo <script src> apunta a un archivo real.
 *   2. DUPLICADOS: ningún archivo cargado dos veces.
 *   3. HUÉRFANOS: todo src/⋆⋆/⋆.js está cargado o excluido explícitamente.
 *   4. ORDEN: las lecturas bare en TIEMPO DE CARGA de cada script (top-level +
 *      cuerpo inmediato de IIFEs; `typeof X` NO cuenta — es el guard seguro)
 *      deben proveerlas scripts ANTERIORES (window.X= en carga, function/var/
 *      let/const top-level). Depender de app.js en carga = error (carga el último).
 *
 * Mismo patrón que los otros guardianes: baseline de conocidas
 * (script-load-order-baseline.json) y exit 1 solo ante violaciones NUEVAS.
 *   --update  regenera el baseline.
 */
const fs = require("fs");
const path = require("path");
const acorn = require("acorn");

const ROOT = path.join(__dirname, "..", "..");
const BASELINE_PATH = path.join(__dirname, "script-load-order-baseline.json");

// src/ no cargado en index.html a propósito (workers, sólo-Node, etc.).
const ORPHAN_EXCLUSIONS = [
  // Banco de DATOS consumido en RUNTIME (window.CelticTuneBank leído dentro de una
  // función en refresh-managed-clip-midi, no en carga) → huérfano de carga legítimo.
  "src/autocomposer/celtic-tune-bank.js",
];

// Globals del entorno (navegador + JS) que nunca son "proveedores" de la app.
const ENV_GLOBALS = new Set([
  "window", "document", "navigator", "location", "localStorage", "sessionStorage",
  "console", "performance", "screen", "history", "indexedDB", "crypto", "fetch",
  "alert", "confirm", "prompt", "globalThis", "self",
  "setTimeout", "clearTimeout", "setInterval", "clearInterval",
  "requestAnimationFrame", "cancelAnimationFrame", "queueMicrotask",
  "addEventListener", "removeEventListener", "dispatchEvent",
  "AudioContext", "webkitAudioContext", "OfflineAudioContext", "AudioWorkletNode",
  "MediaRecorder", "AnalyserNode", "GainNode", "DynamicsCompressorNode",
  "WaveShaperNode", "BiquadFilterNode", "AudioBuffer", "MutationObserver",
  "ResizeObserver", "IntersectionObserver", "AbortController", "URLSearchParams",
  "URL", "Blob", "File", "FileReader", "FormData", "Audio", "Image", "Worker",
  "XMLHttpRequest", "WebSocket", "CustomEvent", "Event", "KeyboardEvent",
  "MouseEvent", "TouchEvent", "DOMParser", "Node", "Element", "HTMLElement",
  "getComputedStyle", "matchMedia", "requestIdleCallback", "cancelIdleCallback",
  "structuredClone", "btoa", "atob", "TextEncoder", "TextDecoder",
  "Object", "Array", "String", "Number", "Boolean", "Math", "JSON", "Date",
  "RegExp", "Error", "TypeError", "RangeError", "SyntaxError", "Promise",
  "Set", "Map", "WeakSet", "WeakMap", "WeakRef", "Symbol", "Proxy", "Reflect",
  "Infinity", "NaN", "undefined", "isNaN", "isFinite", "parseInt", "parseFloat",
  "encodeURIComponent", "decodeURIComponent", "encodeURI", "decodeURI",
  "Float32Array", "Float64Array", "Uint8Array", "Int16Array", "Uint16Array",
  "Int32Array", "Uint32Array", "ArrayBuffer", "DataView", "BigInt",
  "module", "require", "process", "arguments", "eval",
]);

function parseArgs() {
  return { update: process.argv.includes("--update") };
}

// ---------------------------------------------------------------------------
// 1) Lista ordenada de scripts desde index.html (la fuente de verdad).
// ---------------------------------------------------------------------------
function readScriptList() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  // Reconoce las dos formas: el <script> clásico y el `type="module"` (2026-09-04). El
  // regex anterior solo veía la primera, así que un módulo ES quedaba FUERA de este
  // guardián — sin comprobación de existencia ni de orden— igual que quedaba fuera del
  // bundler. Aquí se listan los dos para que al menos EXISTENCIA se valide siempre.
  const re = /<script\s+(?:type="module"\s+)?src="((?:src\/|app\.js)[^"]*)"\s*><\/script>/g;
  const list = [];
  let m;
  while ((m = re.exec(html))) list.push(m[1]);
  return list;
}

/**
 * Los módulos ES declarados en index.html. Son *deferred*: se ejecutan DESPUÉS de todos
 * los scripts clásicos, así que su posición en la lista NO es su orden de ejecución. El
 * análisis de orden de abajo asume ejecución secuencial y mentiría sobre ellos.
 */
function readModuleList() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const re = /<script\s+type="module"\s+src="((?:src\/|app\.js)[^"]*)"\s*><\/script>/g;
  const list = [];
  let m;
  while ((m = re.exec(html))) list.push(m[1]);
  return list;
}

// ---------------------------------------------------------------------------
// 2) Análisis por archivo con acorn: qué PROVEE en carga y qué LEE en carga.
//    "En carga" = top-level del script + cuerpos de IIFEs invocadas al evaluarse.
//    Los cuerpos de funciones NO invocadas en carga se ignoran (runtime).
// ---------------------------------------------------------------------------
function isFunctionNode(node) {
  return node.type === "FunctionDeclaration" || node.type === "FunctionExpression"
    || node.type === "ArrowFunctionExpression";
}

function analyzeFile(code) {
  const provides = new Set(); // nombres que este archivo deja disponibles al terminar de cargar
  const loadReads = new Set(); // identificadores bare LEÍDOS durante la carga
  let ast;
  try {
    ast = acorn.parse(code, { ecmaVersion: 2022 });
  } catch (e) {
    return { provides, loadReads, parseError: e.message };
  }

  // Ámbitos léxicos apilados para saber si un identificador es local.
  const scopeStack = [new Set()];
  const inScope = (name) => scopeStack.some((s) => s.has(name));
  const declare = (name) => scopeStack[scopeStack.length - 1].add(name);

  function declarePattern(p) {
    if (!p) return;
    switch (p.type) {
      case "Identifier": declare(p.name); break;
      case "ObjectPattern": p.properties.forEach((x) => declarePattern(x.value || x.argument)); break;
      case "ArrayPattern": p.elements.forEach(declarePattern); break;
      case "AssignmentPattern": declarePattern(p.left); break;
      case "RestElement": declarePattern(p.argument); break;
    }
  }

  // Pre-declarar hoisting del scope actual (function decls + var/let/const + funciones nombradas)
  function hoistScope(body) {
    for (const st of body || []) {
      if (!st || typeof st.type !== "string") continue;
      if (st.type === "FunctionDeclaration" && st.id) declare(st.id.name);
      if (st.type === "VariableDeclaration") st.declarations.forEach((d) => declarePattern(d.id));
    }
  }

  // Nombres "garantizados" por un guard typeof activo (typeof X !== 'undefined' && X…).
  const guardedStack = [];
  const isGuarded = (name) => guardedStack.some((s) => s.has(name));

  // Extrae los nombres que un test tipo `typeof X !== "undefined"` (o === "function"/
  // "object") garantiza como definidos dentro de la rama verdadera.
  function guardNamesFrom(test) {
    const out = new Set();
    (function walk(n) {
      if (!n || typeof n.type !== "string") return;
      if (n.type === "BinaryExpression"
          && n.left && n.left.type === "UnaryExpression" && n.left.operator === "typeof"
          && n.left.argument.type === "Identifier"
          && n.right && n.right.type === "Literal") {
        const val = String(n.right.value);
        const op = n.operator;
        const guarantees = (op === "!==" || op === "!=") ? val === "undefined"
          : (op === "===" || op === "==") ? val !== "undefined"
          : false;
        if (guarantees) out.add(n.left.argument.name);
      }
      if (n.type === "LogicalExpression" && n.operator === "&&") { walk(n.left); walk(n.right); }
    })(test);
    return out;
  }

  // atTopLevel: el código de este nivel se EJECUTA durante la carga del script.
  function visit(node, atLoad) {
    if (!node || typeof node.type !== "string") return;

    switch (node.type) {
      case "Program": {
        hoistScope(node.body);
        // top-level de un script clásico = proveedores para scripts posteriores
        for (const st of node.body) {
          if (st.type === "FunctionDeclaration" && st.id) provides.add(st.id.name);
          if (st.type === "VariableDeclaration") st.declarations.forEach((d) => collectProvidedPattern(d.id));
        }
        node.body.forEach((st) => visit(st, atLoad));
        return;
      }
      case "FunctionDeclaration":
      case "FunctionExpression":
      case "ArrowFunctionExpression": {
        // cuerpo = runtime salvo que sea el callee de una IIFE (lo maneja CallExpression)
        return;
      }
      case "CallExpression": {
        const callee = node.callee;
        const isIife = isFunctionNode(callee)
          || (callee.type === "SequenceExpression" && callee.expressions.some(isFunctionNode));
        if (isIife && atLoad) {
          // El cuerpo de la IIFE se ejecuta en carga: nuevo scope con sus params/decls.
          const fn = isFunctionNode(callee) ? callee : callee.expressions.find(isFunctionNode);
          scopeStack.push(new Set());
          fn.params.forEach(declarePattern);
          if (fn.body && fn.body.type === "BlockStatement") {
            hoistScope(fn.body.body);
            // window.X = dentro del cuerpo inmediato de la IIFE = export en carga
            fn.body.body.forEach((st) => visit(st, true));
          } else if (fn.body) {
            visit(fn.body, true);
          }
          scopeStack.pop();
          node.arguments.forEach((a) => visit(a, atLoad));
          return;
        }
        visit(node.callee, atLoad);
        node.arguments.forEach((a) => visit(a, atLoad));
        return;
      }
      case "AssignmentExpression": {
        // window.X = … en carga → provee X
        const l = node.left;
        if (atLoad && l.type === "MemberExpression" && !l.computed
            && l.object.type === "Identifier" && (l.object.name === "window" || l.object.name === "globalThis")
            && l.property.type === "Identifier") {
          provides.add(l.property.name);
        }
        // asignación bare X = … NO es lectura (y si el binding no existe ya lo
        // habría cazado el navegador; fuera de alcance de este guardián)
        if (l.type === "Identifier") { visit(node.right, atLoad); return; }
        visit(l, atLoad);
        visit(node.right, atLoad);
        return;
      }
      case "LogicalExpression": {
        if (node.operator === "&&") {
          visit(node.left, atLoad);
          guardedStack.push(guardNamesFrom(node.left));
          visit(node.right, atLoad);
          guardedStack.pop();
          return;
        }
        visit(node.left, atLoad);
        visit(node.right, atLoad);
        return;
      }
      case "IfStatement": {
        visit(node.test, atLoad);
        guardedStack.push(guardNamesFrom(node.test));
        visit(node.consequent, atLoad);
        guardedStack.pop();
        if (node.alternate) visit(node.alternate, atLoad);
        return;
      }
      case "ConditionalExpression": {
        visit(node.test, atLoad);
        guardedStack.push(guardNamesFrom(node.test));
        visit(node.consequent, atLoad);
        guardedStack.pop();
        visit(node.alternate, atLoad);
        return;
      }
      case "UnaryExpression": {
        if (node.operator === "typeof" && node.argument.type === "Identifier") return; // guard seguro
        visit(node.argument, atLoad);
        return;
      }
      case "MemberExpression": {
        visit(node.object, atLoad);
        if (node.computed) visit(node.property, atLoad);
        return;
      }
      case "Property": {
        if (node.computed) visit(node.key, atLoad);
        visit(node.value, atLoad);
        return;
      }
      case "VariableDeclaration": {
        node.declarations.forEach((d) => { declarePattern(d.id); if (d.init) visit(d.init, atLoad); });
        return;
      }
      case "Identifier": {
        if (atLoad && !inScope(node.name) && !ENV_GLOBALS.has(node.name) && !isGuarded(node.name)) loadReads.add(node.name);
        return;
      }
      case "CatchClause": {
        scopeStack.push(new Set());
        if (node.param) declarePattern(node.param);
        visit(node.body, atLoad);
        scopeStack.pop();
        return;
      }
      case "ClassDeclaration": {
        if (node.id) { declare(node.id.name); if (atLoad) provides.add(node.id.name); }
        // los cuerpos de métodos son runtime; extends/computed keys sí evalúan en carga
        if (node.superClass) visit(node.superClass, atLoad);
        return;
      }
      case "ClassExpression": {
        if (node.superClass) visit(node.superClass, atLoad);
        return;
      }
      default: {
        for (const k of Object.keys(node)) {
          if (k === "type" || k === "start" || k === "end") continue;
          const v = node[k];
          if (Array.isArray(v)) v.forEach((x) => visit(x, atLoad));
          else if (v && typeof v.type === "string") visit(v, atLoad);
        }
      }
    }
  }

  function collectProvidedPattern(p) {
    if (!p) return;
    if (p.type === "Identifier") provides.add(p.name);
    else if (p.type === "ObjectPattern") p.properties.forEach((x) => collectProvidedPattern(x.value || x.argument));
    else if (p.type === "ArrayPattern") p.elements.forEach(collectProvidedPattern);
    else if (p.type === "AssignmentPattern") collectProvidedPattern(p.left);
    else if (p.type === "RestElement") collectProvidedPattern(p.argument);
  }

  visit(ast, true);
  // lo que el archivo provee no cuenta como lectura insatisfecha propia
  for (const name of provides) loadReads.delete(name);
  return { provides, loadReads };
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
function listSrcFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) listSrcFiles(p, out);
    else if (entry.name.endsWith(".js")) out.push(path.relative(ROOT, p));
  }
  return out;
}

function main() {
  const { update } = parseArgs();
  const scripts = readScriptList();
  const problems = []; // strings estables (van al baseline)

  // 1) existencia + 2) duplicados
  const seen = new Set();
  for (const s of scripts) {
    if (!fs.existsSync(path.join(ROOT, s))) problems.push(`missing-file: ${s}`);
    if (seen.has(s)) problems.push(`duplicate: ${s}`);
    seen.add(s);
  }

  // 3) huérfanos
  const allSrc = listSrcFiles(path.join(ROOT, "src"));
  for (const f of allSrc) {
    const rel = f.split(path.sep).join("/");
    if (!seen.has(rel) && !ORPHAN_EXCLUSIONS.includes(rel)) problems.push(`orphan: ${rel}`);
  }

  // 4) orden: proveedores acumulados vs lecturas de carga.
  //
  // Los módulos ES quedan FUERA de este análisis (2026-09-04). No es pereza: un módulo es
  // *deferred*, se ejecuta después de TODOS los scripts clásicos, así que su posición en
  // index.html no es su orden de ejecución. Tratarlos como secuenciales daría dos mentiras
  // a la vez: "lee X sin proveedor previo" cuando sí lo tendrá, y peor, darlos por
  // proveedores de símbolos que aún no existen cuando el legacy los busca. La existencia y
  // los duplicados sí se les comprueban arriba, junto a todos los demás.
  const modulos = new Set(readModuleList());
  const provided = new Set();
  for (const s of scripts) {
    if (modulos.has(s)) continue;
    const full = path.join(ROOT, s);
    if (!fs.existsSync(full)) continue;
    const { provides, loadReads, parseError } = analyzeFile(fs.readFileSync(full, "utf8"));
    if (parseError) { problems.push(`parse-error: ${s}: ${parseError}`); continue; }
    for (const name of loadReads) {
      if (!provided.has(name)) problems.push(`load-order: ${s} lee "${name}" en carga sin proveedor previo`);
    }
    for (const name of provides) provided.add(name);
  }

  problems.sort();

  if (update) {
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(problems, null, 2) + "\n");
    console.log(`Baseline actualizado: ${problems.length} caso(s) conocido(s) → ${path.relative(ROOT, BASELINE_PATH)}`);
    return;
  }

  const baseline = fs.existsSync(BASELINE_PATH)
    ? new Set(JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8")))
    : new Set();
  const nuevos = problems.filter((p) => !baseline.has(p));
  const resueltos = [...baseline].filter((p) => !problems.includes(p));

  if (resueltos.length) {
    console.log(`✓ ${resueltos.length} caso(s) RESUELTO(s):`);
    resueltos.slice(0, 10).forEach((r) => console.log(`    ${r}`));
    console.log("  Baja el baseline para fijar el progreso: node scripts/audit/check-script-load-order.js --update");
  }
  if (nuevos.length) {
    console.error(`✗ ${nuevos.length} problema(s) NUEVO(s) de carga de scripts:`);
    nuevos.forEach((p) => console.error(`    ${p}`));
    console.error("\n  Regla: un módulo con lecturas bare EN CARGA debe ir DESPUÉS de su proveedor");
    console.error("  (o proteger la lectura con typeof). Ver docs/historico/planes-cumplidos/DISENO-CARGA-SCRIPTS.md.");
    process.exit(1);
  }
  console.log(`✓ Carga de scripts sana (${scripts.length} scripts; ${baseline.size} caso(s) conocido(s) en baseline).`);
}

main();
