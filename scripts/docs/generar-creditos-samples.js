#!/usr/bin/env node
/**
 * CRÉDITOS DE LOS SAMPLES → docs/usuario/creditos-samples.md (GENERADO).
 *
 * Por qué existe: tres de los bancos que suenan (los pianos eléctricos de Greg
 * Sullivan) son CC BY 3.0, y la atribución es OBLIGATORIA, no cortesía. Hasta el
 * 2026-09-16 no había ninguna página de créditos: la app incumplía la licencia del
 * material que servía. Y una lista escrita a mano se queda vieja al siguiente banco.
 *
 * Fuente de verdad: el campo `license` de cada manifest, y la lista de manifests que
 * el motor CARGA de verdad (los `assets/multisamples/*-manifest.json` citados desde
 * src/ o app.js). Un manifest muerto no se acredita: no se publica.
 *
 * Uso:  node scripts/docs/generar-creditos-samples.js [--check]
 *       --check no escribe: falla si el archivo en disco no coincide (para npm run check).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIR_MANIFESTS = path.join(RAIZ, 'assets', 'multisamples');
const SALIDA = path.join(RAIZ, 'docs', 'usuario', 'creditos-samples.md');

// Los manifests que ALGUIEN carga. Un manifest huérfano en el repo no llega al
// hosting, así que no se redistribuye y no hay nada que acreditar (lección del
// Rickenbacker: un manifest muerto protegía de la poda a 482 MB que nadie servía).
function manifestsQueSuenan() {
  const salida = execSync(
    `grep -rho "assets/multisamples/[a-z0-9-]*-manifest\\.json" src app.js index.html 2>/dev/null | sort -u`,
    { cwd: RAIZ, encoding: 'utf8', shell: '/bin/bash' },
  );
  return salida.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => path.basename(l));
}

// Agrupar por FAMILIA de licencia, no por banco: el usuario quiere saber a quién debe
// qué, no leer 87 filas iguales. La clave es el texto de licencia normalizado.
const FAMILIAS = [
  { id: 'cc-by', prueba: /CC BY (?!-NC)/i, titulo: 'Atribución obligatoria (CC BY)',
    nota: 'La licencia de este material EXIGE nombrar al autor. Esta lista es esa atribución.' },
  { id: 'cc0', prueba: /CC0|dominio p[uú]blico|public domain/i, titulo: 'Dominio público y CC0',
    nota: 'Sin condiciones de uso. Se acreditan igual porque es de justicia: sin este trabajo no habría instrumentos.' },
  { id: 'mit', prueba: /\bMIT\b/, titulo: 'Licencia MIT',
    nota: 'Uso libre conservando el aviso de licencia del original.' },
  { id: 'otras', prueba: /.*/, titulo: 'Otras licencias libres de regalías',
    nota: 'Material que puede reproducirse dentro de la aplicación.' },
];

function familiaDe(licencia) {
  return FAMILIAS.find((f) => f.prueba.test(licencia)) || FAMILIAS[FAMILIAS.length - 1];
}

function construir() {
  const porFamilia = new Map(FAMILIAS.map((f) => [f.id, new Map()]));
  const sinCampo = [];

  for (const archivo of manifestsQueSuenan()) {
    const ruta = path.join(DIR_MANIFESTS, archivo);
    if (!fs.existsSync(ruta)) continue;
    const manifest = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    const banco = archivo.replace(/-manifest\.json$/, '');
    const licencia = (manifest.license || '').trim();
    if (!licencia) { sinCampo.push(banco); continue; }
    const familia = familiaDe(licencia);
    const agrupadosPorLicencia = porFamilia.get(familia.id);
    if (!agrupadosPorLicencia.has(licencia)) agrupadosPorLicencia.set(licencia, []);
    agrupadosPorLicencia.get(licencia).push({ banco, nombre: manifest.name || banco });
  }

  if (sinCampo.length) {
    console.error(`✗ ${sinCampo.length} banco(s) que SUENAN no declaran licencia: ${sinCampo.join(', ')}`);
    console.error('  Un banco sin licencia no puede publicarse. Rellena `license` en su manifest.');
    process.exit(1);
  }

  const lineas = [
    '# Créditos de los instrumentos',
    '',
    'Ravero no graba sus propios instrumentos: los toma de bibliotecas que otras personas',
    'grabaron y publicaron con licencias libres. Esta página existe porque parte de ese',
    'material **exige** que se nombre a quien lo hizo, y porque el resto se lo merece igual.',
    '',
    '> Esta lista se genera desde los propios bancos de sonido',
    '> (`node scripts/docs/generar-creditos-samples.js`). Si suena un instrumento, está aquí.',
    '',
  ];

  for (const familia of FAMILIAS) {
    const agrupadosPorLicencia = porFamilia.get(familia.id);
    if (!agrupadosPorLicencia.size) continue;
    lineas.push(`## ${familia.titulo}`, '', familia.nota, '');
    const licenciasOrdenadas = [...agrupadosPorLicencia.keys()].sort();
    for (const licencia of licenciasOrdenadas) {
      const bancos = agrupadosPorLicencia.get(licencia).sort((a, b) => a.banco.localeCompare(b.banco));
      lineas.push(`**${licencia}**`, '');
      for (const { banco, nombre } of bancos) lineas.push(`- \`${banco}\` — ${nombre}`);
      lineas.push('');
    }
  }

  lineas.push(
    '## Si eres autor de alguno de estos sonidos',
    '',
    'Si algo de aquí está mal atribuido, o no querías que se usara así, escríbenos y se',
    'retira. La procedencia completa de cada banco, con enlaces al original, está en el',
    'archivo `PROVENANCE.md` del proyecto.',
    '',
  );
  return lineas.join('\n');
}

const contenido = construir();
if (process.argv.includes('--check')) {
  const enDisco = fs.existsSync(SALIDA) ? fs.readFileSync(SALIDA, 'utf8') : '';
  if (enDisco !== contenido) {
    console.error('✗ docs/usuario/creditos-samples.md está desactualizado.');
    console.error('  Corre: node scripts/docs/generar-creditos-samples.js');
    process.exit(1);
  }
  console.log('✓ Créditos de samples al día.');
} else {
  fs.writeFileSync(SALIDA, contenido);
  console.log(`✓ ${path.relative(RAIZ, SALIDA)} regenerado.`);
}
