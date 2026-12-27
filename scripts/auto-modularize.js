#!/usr/bin/env node
/**
 * Script para modularizar automáticamente app.js
 * Extrae constantes grandes a módulos separados
 * v2: Elimina completamente las constantes en lugar de reemplazar con comentarios
 */

const fs = require('fs');
const path = require('path');

// ─── SEGURO ─────────────────────────────────────────────────────────────────────
// Este script REESCRIBE app.js e index.html in-place, sin copia de respaldo. No tenía
// ninguna guarda: bastaba ejecutarlo —incluso con `--help`, buscando ayuda— para que
// se pusiera a modificar el repo. Pasó de verdad durante la auditoría del 2026-08-03:
// un `--help` exploratorio dejó app.js con 18 líneas menos, un `<script>` nuevo en
// index.html (saltándose script-manifest.json, que CLAUDE.md declara fuente única) y
// un archivo src/config/auto-composer-1.js recién inventado. Hubo que revertirlo a mano.
// Ahora exige intención explícita.
const argumentos = process.argv.slice(2);
if (argumentos.includes('--help') || argumentos.includes('-h') || !argumentos.includes('--ejecutar')) {
  console.log(`
auto-modularize.js — extrae constantes grandes de app.js a módulos de src/config/

  ⚠️  MODIFICA EL REPO IN-PLACE Y SIN RESPALDO:
      · reescribe app.js (borra las constantes extraídas)
      · crea archivos nuevos en src/config/
      · inserta <script> en index.html SIN pasar por scripts/script-manifest.json

  Uso:  node scripts/auto-modularize.js --ejecutar

  Sin --ejecutar no hace nada. Antes de usarlo: commitea o guarda tu trabajo, y
  después pasa 'npm run check' (el guardián de manifiesto avisará si index.html y
  script-manifest.json quedaron descuadrados).
`);
  process.exit(argumentos.includes('--help') || argumentos.includes('-h') ? 0 : 1);
}

const APP_JS = path.join(__dirname, '..', 'app.js');
const INDEX_HTML = path.join(__dirname, '..', 'index.html');
const CONFIG_DIR = path.join(__dirname, '..', 'src', 'config');

// Asegurar que existe el directorio
if (!fs.existsSync(CONFIG_DIR)) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
}

// Leer app.js
let appContent = fs.readFileSync(APP_JS, 'utf8');
const originalLines = appContent.split('\n').length;

console.log(`\n📂 app.js original: ${originalLines} líneas\n`);

// Función para encontrar el final de una constante de forma segura
function findConstantEnd(content, startIndex, openChar) {
  const closeChar = openChar === '{' ? '}' : ']';
  let depth = 0;
  let i = startIndex;

  // Avanzar hasta el primer openChar
  while (i < content.length && content[i] !== openChar) i++;

  let inString = false;
  let stringChar = null;
  let escaped = false;

  for (; i < content.length; i++) {
    const char = content[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === '\\' && inString) {
      escaped = true;
      continue;
    }

    // Manejar template literals
    if (char === '`' && !inString) {
      inString = true;
      stringChar = '`';
      continue;
    }
    if (char === '`' && inString && stringChar === '`') {
      inString = false;
      stringChar = null;
      continue;
    }

    // Manejar strings normales
    if ((char === '"' || char === "'") && !inString) {
      inString = true;
      stringChar = char;
      continue;
    }
    if (inString && char === stringChar && stringChar !== '`') {
      inString = false;
      stringChar = null;
      continue;
    }

    if (inString) continue;

    // Ignorar comentarios de línea
    if (char === '/' && content[i + 1] === '/') {
      while (i < content.length && content[i] !== '\n') i++;
      continue;
    }

    // Ignorar comentarios de bloque
    if (char === '/' && content[i + 1] === '*') {
      i += 2;
      while (i < content.length && !(content[i] === '*' && content[i + 1] === '/')) i++;
      i++;
      continue;
    }

    if (char === openChar) depth++;
    if (char === closeChar) {
      depth--;
      if (depth === 0) {
        // Buscar el punto y coma
        let j = i + 1;
        while (j < content.length && /[\s\n]/.test(content[j])) j++;
        if (content[j] === ';') {
          return j + 1;
        }
        return i + 1;
      }
    }
  }

  return -1; // No encontrado
}

// Regex para encontrar constantes
const constRegex = /^(const|var|let)\s+([A-Z][A-Z0-9_]+)\s*=\s*(\{|\[)/gm;

// Encontrar todas las constantes
const constants = [];
let match;

while ((match = constRegex.exec(appContent)) !== null) {
  const name = match[2];
  const startIndex = match.index;
  const isObject = match[3] === '{';

  const endIndex = findConstantEnd(appContent, startIndex, match[3]);

  if (endIndex === -1) continue;

  const content = appContent.substring(startIndex, endIndex);
  const lineCount = content.split('\n').length;

  // Solo considerar constantes de más de 15 líneas
  if (lineCount > 15) {
    // Verificar que no está ya en un módulo
    const moduleFiles = fs.readdirSync(CONFIG_DIR);
    const alreadyExtracted = moduleFiles.some(f => {
      const modContent = fs.readFileSync(path.join(CONFIG_DIR, f), 'utf8');
      return modContent.includes(`window.${name} = ${name}`);
    });

    if (!alreadyExtracted) {
      constants.push({
        name,
        lineCount,
        content,
        startIndex,
        endIndex
      });
    }
  }
}

// Ordenar por posición (de atrás hacia adelante para eliminar sin afectar índices)
constants.sort((a, b) => b.startIndex - a.startIndex);

console.log(`📊 Constantes grandes encontradas: ${constants.length}\n`);

if (constants.length === 0) {
  console.log('✅ No hay más constantes para extraer.\n');
  process.exit(0);
}

// Mostrar las primeras 30
for (const c of constants.slice(0, 30)) {
  console.log(`  ○ ${c.name.padEnd(50)} ${String(c.lineCount).padStart(5)} líneas`);
}
if (constants.length > 30) {
  console.log(`  ... y ${constants.length - 30} más`);
}

// Agrupar por prefijo
const groups = {};
for (const c of constants) {
  // Usar los primeros 2-3 segmentos como prefijo
  const parts = c.name.split('_');
  let prefix;
  if (parts.length >= 3 && parts[0] === 'AUTO' && parts[1] === 'COMPOSER') {
    prefix = 'AUTO_COMPOSER';
  } else if (parts.length >= 2) {
    prefix = parts.slice(0, 2).join('_');
  } else {
    prefix = parts[0];
  }

  if (!groups[prefix]) groups[prefix] = [];
  groups[prefix].push(c);
}

console.log(`\n📁 Grupos: ${Object.keys(groups).length}`);

// Crear módulos por grupo
const modulesCreated = [];
let totalExtracted = 0;

for (const [prefix, items] of Object.entries(groups)) {
  const moduleName = prefix.toLowerCase().replace(/_/g, '-');

  // Encontrar nombre de archivo único
  let counter = 0;
  let moduleFile;
  do {
    const suffix = counter === 0 ? '' : `-${counter}`;
    moduleFile = path.join(CONFIG_DIR, `${moduleName}${suffix}.js`);
    counter++;
  } while (fs.existsSync(moduleFile));

  // Generar módulo
  let moduleContent = `/**
 * Auto-generated module: ${prefix}
 * Extracted from app.js
 */
(function() {
  'use strict';

`;

  const itemsLines = items.reduce((sum, i) => sum + i.lineCount, 0);

  for (const item of items) {
    moduleContent += `  ${item.content}\n\n`;
  }

  moduleContent += `  // Exports\n`;
  for (const item of items) {
    moduleContent += `  window.${item.name} = ${item.name};\n`;
  }

  moduleContent += `
  console.log('[${prefix}] Módulo cargado (${itemsLines} líneas)');
})();
`;

  fs.writeFileSync(moduleFile, moduleContent);
  console.log(`   ✓ ${path.basename(moduleFile)} (${itemsLines} líneas, ${items.length} constantes)`);

  modulesCreated.push({
    file: moduleFile,
    relativePath: `src/config/${path.basename(moduleFile)}`
  });

  totalExtracted += itemsLines;

  // Eliminar de app.js (ya ordenados de atrás hacia adelante)
  for (const item of items) {
    const before = appContent.substring(0, item.startIndex);
    const after = appContent.substring(item.endIndex);

    // Eliminar también líneas en blanco antes si las hay
    let cleanBefore = before;
    while (cleanBefore.endsWith('\n\n')) {
      cleanBefore = cleanBefore.slice(0, -1);
    }

    appContent = cleanBefore + '\n' + after;
  }
}

// Validar sintaxis antes de guardar
const vm = require('vm');
try {
  new vm.Script(appContent, { filename: 'app.js' });
} catch (e) {
  console.error('\n❌ Error de sintaxis detectado, abortando:', e.message);
  process.exit(1);
}

// Guardar app.js
fs.writeFileSync(APP_JS, appContent);
const newLines = appContent.split('\n').length;

console.log(`\n✅ app.js: ${originalLines} → ${newLines} líneas (−${originalLines - newLines})`);

// Actualizar index.html
if (modulesCreated.length > 0) {
  let indexContent = fs.readFileSync(INDEX_HTML, 'utf8');

  // Buscar dónde insertar (antes de <!-- Core -->)
  const insertMarker = '<!-- Config -->';
  const coreMarker = '<!-- Core -->';

  let insertPoint = indexContent.indexOf(insertMarker);
  if (insertPoint === -1) {
    insertPoint = indexContent.indexOf(coreMarker);
  }

  if (insertPoint > -1) {
    // Buscar el final de la línea del marker
    let lineEnd = indexContent.indexOf('\n', insertPoint);

    let scriptsToAdd = '';
    for (const mod of modulesCreated) {
      if (!indexContent.includes(mod.relativePath)) {
        scriptsToAdd += `    <script src="${mod.relativePath}"></script>\n`;
      }
    }

    if (scriptsToAdd) {
      indexContent = indexContent.substring(0, lineEnd + 1) + scriptsToAdd + indexContent.substring(lineEnd + 1);
      fs.writeFileSync(INDEX_HTML, indexContent);
      console.log(`📄 index.html: +${modulesCreated.length} scripts`);
    }
  }
}

console.log('\n🎉 Completado!\n');
