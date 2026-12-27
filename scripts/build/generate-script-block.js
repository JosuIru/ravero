#!/usr/bin/env node
/**
 * GENERADOR del bloque de <script> de index.html desde un manifest (idea 5 del
 * roadmap; Fase 2+ del diseño de carga — docs/historico/planes-cumplidos/DISENO-CARGA-SCRIPTS.md).
 *
 * FUENTE: scripts/script-manifest.json — lista ORDENADA de strings:
 *   "// texto"         → comentario de sección (<!-- texto -->)
 *   "src/x.js"         → <script src="src/x.js"></script>
 *   "app.js"           → idem (el último)
 *   "module:src/x.js"  → <script type="module" src="src/x.js"></script>
 *
 * MÓDULOS ES (2026-09-04): el prefijo `module:` es la única puerta de entrada, y existe
 * para que las TRES herramientas que leen index.html lo vean —este generador, el guardián
 * de orden y el bundler—. Antes, un `type="module"` escrito a mano no casaba con el regex
 * de ninguna: el bundler lo dejaba FUERA del paquete en silencio. Ojo al migrar: un módulo
 * es *deferred*, se ejecuta tras el parseo, así que ningún script clásico posterior puede
 * leer sus exports en tiempo de carga.
 *
 * index.html conserva el bloque generado entre marcadores; el resto del HTML no
 * se toca. El bundler de deploy y el guardián de carga siguen leyendo index.html
 * (los <script src> generados tienen el MISMO formato) — una sola verdad para el
 * runtime, y el manifest como superficie de edición sin HTML alrededor.
 *
 * Modos:
 *   --init    bootstrap: extrae el manifest DEL bloque actual y coloca los
 *             marcadores (round-trip verificado: el bloque no cambia ni un byte).
 *   (defecto) regenera el bloque de index.html desde el manifest.
 *   --check   exit 1 si index.html y manifest divergen (cableado en npm check).
 *
 * Flujo al añadir un módulo: editar scripts/script-manifest.json (en su sección)
 * → npm run scripts:gen → el guardián check:load-order valida el resto.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const INDEX = path.join(ROOT, "index.html");
const MANIFEST = path.join(ROOT, "scripts", "script-manifest.json");
const BEGIN = "    <!-- BEGIN SCRIPTS GENERADOS: editar scripts/script-manifest.json y correr `npm run scripts:gen` (no editar a mano) -->";
const END = "    <!-- END SCRIPTS GENERADOS -->";

const modo = process.argv.includes("--init") ? "init" : process.argv.includes("--check") ? "check" : "gen";

function leerIndex() { return fs.readFileSync(INDEX, "utf8"); }

function extraerRegionLegacy(html) {
  // Bloque legado: desde el comentario de cabecera de módulos hasta el tag de app.js.
  const inicio = html.indexOf("    <!-- Módulos (cargar antes de app.js) -->");
  const finTag = '    <script src="app.js"></script>';
  const fin = html.indexOf(finTag);
  if (inicio < 0 || fin < 0) throw new Error("no encuentro el bloque legado (¿ya hay marcadores?)");
  return { inicio, fin: fin + finTag.length };
}

function regionMarcada(html) {
  const a = html.indexOf(BEGIN);
  const b = html.indexOf(END);
  if (a < 0 || b < 0) return null;
  return { inicio: a, fin: b + END.length };
}

function bloqueDesdeManifest(items) {
  const lineas = [BEGIN];
  for (const item of items) {
    if (typeof item !== "string") continue;
    if (item === "") lineas.push("");                    // línea en blanco separadora
    else if (item.startsWith("//")) lineas.push(`    <!-- ${item.slice(2).trim()} -->`);
    // "module:src/x.js" → <script type="module">. El prefijo es la ÚNICA forma de
    // declarar un módulo ES: las tres herramientas (este generador, el guardián de orden y
    // el bundler) lo entienden, así que un módulo ya no puede colarse sin que lo vean.
    else if (item.startsWith("module:")) lineas.push(`    <script type="module" src="${item.slice(7).trim()}"></script>`);
    else lineas.push(`    <script src="${item.trim()}"></script>`);
  }
  lineas.push(END);
  return lineas.join("\n");
}

function manifestDesdeRegion(regionTexto) {
  const items = [];
  for (const linea of regionTexto.split("\n")) {
    const t = linea.trim();
    let m;
    if (!t) { items.push(""); continue; }              // conservar separadores
    if ((m = t.match(/^<!--\s*(.*?)\s*-->$/))) items.push("// " + m[1]);
    else if ((m = t.match(/^<script\s+type="module"\s+src="([^"]+)"\s*><\/script>$/))) items.push("module:" + m[1]);
    else if ((m = t.match(/^<script\s+src="([^"]+)"\s*><\/script>$/))) items.push(m[1]);
    else throw new Error(`línea no reconocida en el bloque: ${t.slice(0, 80)}`);
  }
  return items;
}

if (modo === "init") {
  const html = leerIndex();
  if (regionMarcada(html)) { console.log("Ya inicializado (marcadores presentes)."); process.exit(0); }
  const { inicio, fin } = extraerRegionLegacy(html);
  const region = html.slice(inicio, fin);
  const items = manifestDesdeRegion(region);
  fs.writeFileSync(MANIFEST, JSON.stringify(items, null, 2) + "\n");
  const bloque = bloqueDesdeManifest(items);
  fs.writeFileSync(INDEX, html.slice(0, inicio) + bloque + html.slice(fin));
  // ROUND-TRIP: el contenido entre marcadores debe ser EXACTAMENTE la región original.
  const regen = bloque.split("\n").slice(1, -1).join("\n");
  if (regen !== region) {
    console.error("✗ round-trip NO idéntico — revisa antes de commitear (diff región↔regenerado)");
    process.exit(1);
  }
  console.log(`Manifest creado: ${items.length} entradas (${items.filter((i) => !i.startsWith("//")).length} scripts) → scripts/script-manifest.json`);
  console.log("index.html: bloque envuelto en marcadores, contenido IDÉNTICO byte a byte.");
  process.exit(0);
}

const items = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const html = leerIndex();
const region = regionMarcada(html);
if (!region) { console.error("Sin marcadores en index.html — corre --init primero."); process.exit(2); }
const nuevoBloque = bloqueDesdeManifest(items);
const actual = html.slice(region.inicio, region.fin);

if (modo === "check") {
  if (actual === nuevoBloque) { console.log(`✓ script-manifest en sincronía (${items.filter((i) => !i.startsWith("//")).length} scripts).`); process.exit(0); }
  console.error("✗ index.html y scripts/script-manifest.json DIVERGEN.");
  console.error("  Si editaste el manifest: npm run scripts:gen. Si editaste index.html a mano:");
  console.error("  mueve el cambio al manifest (el bloque es generado) y regenera.");
  process.exit(1);
}

if (actual === nuevoBloque) { console.log("Sin cambios (ya en sincronía)."); process.exit(0); }
fs.writeFileSync(INDEX, html.slice(0, region.inicio) + nuevoBloque + html.slice(region.fin));
console.log(`Bloque regenerado: ${items.filter((i) => !i.startsWith("//")).length} scripts.`);
