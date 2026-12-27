#!/usr/bin/env node
/**
 * GUARDIÁN: UN SOLO GESTO POR COMPÁS.
 *
 * Origen (oído del usuario, 07-30): "se añaden espacios y sonidos sin mucho sentido; hay
 * MÁS variedad pero MENOS ordenada". Medido con eval:dramaturgia, en los electrónicos la
 * densidad no sigue la forma (correlación −0,11 en techno frente a +0,39 en rock) y el
 * contraste del clímax es 0,10.
 *
 * Una de las causas es de arbitraje: el director de FX reparte UN gesto por compás, pero
 * las capas DECORATIVAS (cyber-fx, sirena, airhorn, zap) no le preguntaban nada y apuntaban
 * a los mismos compases llamativos que los estructurales. Este guardián simula la forma
 * compás a compás y comprueba dos cosas:
 *
 *   1) que el director no reparta dos gestos en el mismo compás,
 *   2) que en los compases con dueño los decorativos CEDAN (fxDirectorCompasOcupado),
 *
 * y de paso deja el número a la vista: cuántos compases de 64 quedan lisos. Un tema sin
 * compases lisos es un tema donde ningún gesto significa nada.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..', '..');

let fallos = 0;
function esperar(nombre, condicion, detalle) {
  if (condicion) console.log('  ✓ ' + nombre);
  else { console.error('  ✗ ' + nombre + (detalle ? ' — ' + detalle : '')); fallos += 1; }
}

function cargarDirector() {
  const sandbox = { console: { log: () => {} } };
  sandbox.window = sandbox;
  sandbox.state = { autoComposerEnabled: true, autoComposerMacroPhase: 'groove' };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src/audio/fx-director.js'), 'utf8'),
    sandbox, { filename: 'fx-director.js' });
  return sandbox;
}

// Forma típica de 64 compases de un electrónico: intro → build → drop → groove → build →
// drop → break → final. Es la que usa el plan de canción del AutoDJ.
const FORMA = [
  ...Array(8).fill('intro'), ...Array(8).fill('build'), ...Array(8).fill('drop'),
  ...Array(8).fill('groove'), ...Array(8).fill('build'), ...Array(8).fill('drop'),
  ...Array(8).fill('break'), ...Array(8).fill('final'),
];

const sandbox = cargarDirector();
const porCompas = [];
for (let compas = 0; compas < FORMA.length; compas += 1) {
  sandbox.state.autoComposerMacroPhase = FORMA[compas];
  sandbox.ensureFxDirector(compas);
  const plan = sandbox.__fxPlan || {};
  porCompas.push({
    compas,
    fase: FORMA[compas],
    gesto: plan.gesto || null,
    ocupado: sandbox.fxDirectorCompasOcupado(),
  });
}

console.log('DIRECTOR DE FX sobre 64 compases de forma típica:\n');
const conGesto = porCompas.filter((c) => c.gesto);
const ocupados = porCompas.filter((c) => c.ocupado);
const lisos = porCompas.filter((c) => !c.ocupado);
const cuenta = {};
for (const c of conGesto) cuenta[c.gesto] = (cuenta[c.gesto] || 0) + 1;
console.log('  gestos repartidos: ' + (Object.entries(cuenta).map(([g, n]) => `${g}×${n}`).join(' · ') || '(ninguno)'));
console.log(`  compases con gesto: ${conGesto.length}/64 · con dueño (gesto o cambio de fase): ${ocupados.length}/64 · LISOS: ${lisos.length}/64`);

// 1) EL DIRECTOR CORRE ANTES QUE LAS CAPAS QUE LE PREGUNTAN. Su cabecera lo exige ("debe
//    correr ANTES que los módulos de efectos") y solo recalcula el plan cuando cambia el
//    compás, así que una capa llamada antes arbitra contra el plan del compás ANTERIOR.
//    Pasó de verdad (07-30): ensureGenreSignatureFx corría primero y a la sirena/airhorn/zap
//    se les callaba por gestos del compás previo. La versión anterior de este guardián solo
//    hacía grep del identificador y pasaba en VERDE con el bug vivo: no basta con que se
//    consulten, tienen que consultarse EN ORDEN.
{
  // Sin comentarios: la nota que explica el bug NOMBRA a las capas justo encima de la llamada
  // al director, y el guardián se engancharía a su propia documentación (misma trampa que en
  // check:emocion).
  const mantenimiento = fs.readFileSync(path.join(RAIZ, 'src/autodj/run-bar-maintenance.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
  const posDirector = mantenimiento.indexOf('ensureFxDirector');
  const tardios = ['ensureGenreSignatureFx', 'ensureProductionFx'].filter((nombre) => {
    const pos = mantenimiento.indexOf(nombre);
    return pos !== -1 && pos < posDirector;
  });
  esperar('ensureFxDirector se llama ANTES que las capas que consultan su plan',
    posDirector !== -1 && tardios.length === 0,
    tardios.length ? `${tardios.join(', ')} corre(n) antes → arbitran con el plan del compás anterior`
      : 'no se encontró ensureFxDirector en el mantenimiento');
}

// 2) Quedan compases LISOS: si el director ocupara los 64, los gestos no significarían nada.
esperar(`quedan compases lisos (${lisos.length} de 64, ≥ 40%)`,
  lisos.length >= 26, `solo ${lisos.length} lisos: el tema va saturado de gestos`);

// 3) Los gestos estructurales caen donde deben: sweep al entrar en build, kill al final del build.
const sweeps = porCompas.filter((c) => c.gesto === 'sweep');
esperar('el barrido (sweep) cae al ENTRAR en un build',
  sweeps.length > 0 && sweeps.every((c) => c.fase === 'build'),
  sweeps.map((c) => `${c.compas}:${c.fase}`).join(' ') || 'ningún sweep');
const kills = porCompas.filter((c) => c.gesto === 'kill');
esperar('el kill de graves cae en el ÚLTIMO compás del build',
  kills.length > 0 && kills.every((c) => c.fase === 'build' && c.compas % 8 === 7),
  kills.map((c) => `${c.compas}:${c.fase}`).join(' ') || 'ningún kill');

// 4) Del "ocupado" no hay que comprobar que incluya los gestos —eso es tautológico
//    (`if (p.gesto) return true`)— sino que incluya TAMBIÉN el cambio de fase hacia arriba,
//    que reclaman gestos de OTROS módulos (el reverse crash de genre-signature-fx) y que este
//    director no reparte. `final` no entra: el reverse tampoco lo cubre.
{
  const cambiosHaciaArriba = porCompas.filter((c, i) =>
    i > 0 && c.fase !== porCompas[i - 1].fase && /build|drop|peak|chorus/.test(c.fase));
  esperar('el cambio de fase hacia arriba cuenta como OCUPADO (lo reclama el reverse crash)',
    cambiosHaciaArriba.length > 0 && cambiosHaciaArriba.every((c) => c.ocupado),
    cambiosHaciaArriba.length ? 'hay cambios de fase que los decorativos creen libres'
      : 'la forma de prueba no tiene cambios de fase hacia arriba');
}

// 5) Con el director apagado, nadie cede (vía de reversión intacta).
{
  const sb = cargarDirector();
  sb.FX_DIRECTOR = false;
  sb.state.autoComposerMacroPhase = 'build';
  sb.ensureFxDirector(7);
  esperar('FX_DIRECTOR=false → ningún compás está ocupado (cada capa a su dado)',
    sb.fxDirectorCompasOcupado() === false && sb.fxDirectorPermite('sweep') === true);
}

// 6) Los decorativos que ya consultan al árbitro siguen consultándolo (evita que un
//    refactor los desconecte en silencio, que es como llegó el problema).
const DEBEN_CONSULTAR = [
  'src/audio/cyber-fx-layer.js',
  'src/audio/genre-signature-fx.js',
  'src/audio/production-fx.js',
  'src/audio/dj-palancas.js',
];
const sinConsultar = DEBEN_CONSULTAR.filter((rel) => {
  const src = fs.readFileSync(path.join(RAIZ, rel), 'utf8');
  return !/fxDirectorCompasOcupado|fxDirectorPermite/.test(src);
});
esperar(`las ${DEBEN_CONSULTAR.length} capas de gestos consultan al director`,
  sinConsultar.length === 0, 'sin consultar: ' + sinConsultar.join(', '));

if (fallos) {
  console.error(`\n✗ Un gesto por compás: ${fallos} fallo(s).`);
  process.exit(1);
}
console.log('\n✓ El reparto de gestos está gobernado (un gesto por compás y compases lisos de sobra).');
