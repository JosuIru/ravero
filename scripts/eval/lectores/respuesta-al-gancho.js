/**
 * LECTOR "respuesta-al-gancho" — ¿la voz que responde entra en el HUECO del gancho o le pisa encima? (2026-11-03,
 * PLAN-DIEZ F6.3)
 * ================================================================================================
 * La llamada y respuesta de una banda: el gancho canta, deja aire, y los metales (o la guitarra, o el violín) contestan
 * ahí. Si la respuesta ataca mientras el gancho todavía suena, no es diálogo: son dos voces hablando a la vez, y la
 * que tapa suele ser la sección, que va en bloque y más fuerte.
 *
 * Por compás en que suenan las dos: de los ataques de la respondedora, cuántos caen DENTRO de una nota del gancho
 * (entre su ataque y su final). La respondedora es `brass` donde la hay; si no, la que hace ese papel en el género.
 *
 *   RESPUESTA-ENCIMA  > 50 % de los ataques de la respondedora caen sobre el gancho (con ≥ 16 compases juntas)
 *   RESPUESTA         informativo: % de ataques encima, compases juntas, notas de la respondedora
 * Umbral PROVISIONAL (2026-11-03): la mitad; una sección que responde de verdad debería quedar muy por debajo.
 */
'use strict';

// Quién canta el gancho: la primera de estas pistas que suene (funk `lead`, soul `guitar_lead` —el saxo—, ska `keys`
// —la trompeta—, pop `lead`, rock `guitar_lead`). Quién responde: los metales donde los hay; si no, la voz que hace ese
// papel (la segunda melodía de las cuerdas en pop, la segunda guitarra en rock, el violín en celta).
const PISTAS_DEL_GANCHO = ['lead', 'guitar_lead', 'keys'];
const RESPONDEDORA_POR_GENERO = { pop: 'strings', rock: 'instrument', hardrock: 'instrument', celtic: 'fiddle' };
const COMPASES_MINIMOS = 16;
const PROPORCION_ENCIMA = 0.5;

function pistas(grabacion) {
  const genero = String(grabacion.generoMotor || grabacion.genero || '').toLowerCase();
  const filas = grabacion.porCompas || [];
  const suena = (pista) => filas.some((fila) => ((fila.notas || {})[pista] || []).length > 0);
  const gancho = PISTAS_DEL_GANCHO.find(suena) || null;
  const respondedora = suena('brass') ? 'brass' : RESPONDEDORA_POR_GENERO[genero] || null;
  return { gancho, respondedora: respondedora === gancho ? null : respondedora };
}

// Sin ficha de pista (grabación sintética) se da por sonando.
const suena = (datos) => !datos || (datos.notas > 0 && datos.volumen > 0.01 && !datos.muted && datos.permiso !== false);

function medir(grabacion) {
  const { gancho, respondedora } = pistas(grabacion);
  let juntas = 0; let ataques = 0; let encima = 0;
  if (!respondedora || !gancho) return { gancho, respondedora, juntas, ataques, encima: 0 };
  for (const fila of grabacion.porCompas || []) {
    // Solo lo que SUENA (notas, fader abierto, turno del gobernador): una sección con el fader a cero no pisa a nadie.
    const notasDelGancho = suena((fila.pistas || {})[gancho]) ? (fila.notas || {})[gancho] || [] : [];
    const notasQueResponden = suena((fila.pistas || {})[respondedora]) ? (fila.notas || {})[respondedora] || [] : [];
    if (!notasDelGancho.length || !notasQueResponden.length) continue;
    juntas += 1;
    const pasosDeAtaque = new Set(notasQueResponden.map(([paso]) => Math.round(paso)));
    for (const paso of pasosDeAtaque) {
      ataques += 1;
      if (notasDelGancho.some(([inicio, , duracion]) => paso >= inicio && paso < inicio + Math.max(1, duracion))) encima += 1;
    }
  }
  return { gancho, respondedora, juntas, ataques, encima: ataques ? encima / ataques : 0 };
}

module.exports = {
  nombre: 'respuesta-al-gancho',
  pregunta: '¿la voz que responde entra en el hueco del gancho o le pisa encima?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (!medida.respondedora || medida.juntas < 1) return [];
    const detalle = `${medida.respondedora} sobre ${medida.gancho}: ${Math.round(100 * medida.encima)} % de sus ataques encima del gancho · ${medida.juntas} compases juntas · ${medida.ataques} ataques`;
    const hallazgos = [];
    if (medida.juntas >= COMPASES_MINIMOS && medida.encima > PROPORCION_ENCIMA) hallazgos.push({ clase: 'RESPUESTA-ENCIMA', pista: medida.respondedora, detalle });
    hallazgos.push({ clase: 'RESPUESTA', pista: medida.respondedora, informativo: true, detalle });
    return hallazgos;
  },
  // Control: el gancho canta la primera mitad del compás; los metales contestan en la segunda (limpio) o golpean en
  // la primera, sobre él (encima).
  autoprueba() {
    const grabacion = (metales) => ({ genero: 'funk', leadDeLaCara: 'lead', porCompas: Array.from({ length: 20 }, () => ({ notas: { lead: [[0, 72, 3, 90], [4, 74, 3, 90]], brass: metales } })) });
    const clases = (metales) => module.exports.leer(grabacion(metales)).filter((h) => !h.informativo).map((h) => h.clase).join('+') || 'limpia';
    const enElHueco = clases([[8, 67, 2, 80], [8, 64, 2, 70], [11, 67, 3, 80]]);
    const encima = clases([[0, 67, 2, 80], [4, 67, 2, 80], [12, 67, 2, 80]]);
    const ok = enElHueco === 'limpia' && encima === 'RESPUESTA-ENCIMA';
    return { ok, detalle: `respuesta en el hueco → ${enElHueco} · golpes sobre el gancho → ${encima}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} respuesta-al-gancho: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }
