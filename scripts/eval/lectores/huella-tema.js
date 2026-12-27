/**
 * LECTOR "huella-tema" — la huella motívica de la canción, para comparar canciones ENTRE SÍ (2026-10-16)
 * ================================================================================================
 * Los lectores juzgan una canción. La pregunta «¿dos canciones del mismo género DICEN lo mismo?» necesita
 * dos: este lector no acusa, publica la HUELLA de la voz principal —el conjunto de celdas de contorno de tres
 * saltos (las de `tema`, que sobreviven a la transposición) y el ritmo de ataques de sus 8 primeros
 * compases— y `boletin.js` cruza las huellas de un mismo género (Jaccard) → indicador `tema.parecido`.
 * La auditoría del 10-16 vio que `song-variety` medía metadatos (kit, escala, cara): «VARÍA» no significaba
 * música distinta. Esto mide notas.
 *   HUELLA-TEMA  informativo: celdas=a,b,c|... ritmo=0101...
 */
'use strict';
const tema = require('./tema');

function medir(grabacion) {
  const voz = tema.vozPrincipal(grabacion);
  if (!voz) return null;
  const alturas = []; let ritmo = '';
  (grabacion.porCompas || []).forEach((fila, compas) => {
    const notas = ((fila.notas || {})[voz] || []).slice().sort((a, b) => a[0] - b[0]);
    for (const [, altura] of notas) if (Number.isFinite(altura)) alturas.push(altura);
    if (compas < 8) { const pasos = new Set(notas.map((n) => n[0])); for (let paso = 0; paso < 16; paso += 1) ritmo += pasos.has(paso) ? '1' : '0'; }
  });
  if (alturas.length < 16) return null;
  return { voz, celdas: [...new Set(tema.celdasDeContorno(alturas))].sort(), ritmo };
}
module.exports = {
  nombre: 'huella-tema',
  pregunta: '¿qué huella motívica deja la voz principal? (para cruzar canciones del mismo género en el boletín)',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    return medida ? [{ clase: 'HUELLA-TEMA', pista: medida.voz, informativo: true, detalle: `celdas=${medida.celdas.join('|')} ritmo=${medida.ritmo}` }] : [];
  },
  autoprueba() {
    const grabacion = (f) => ({ leadDeLaCara: null, porCompas: Array.from({ length: 8 }, (_, c) => ({ notas: { lead: f(c) } })) });
    const a = module.exports.leer(grabacion((c) => [[0, 60, 2, 90], [4, 64, 2, 90], [8, 67, 2, 90], [12, 65, 2, 90]]))[0];
    const b = module.exports.leer(grabacion((c) => [[0, 67, 2, 90], [4, 71, 2, 90], [8, 74, 2, 90], [12, 72, 2, 90]]))[0];   // la misma, transportada
    const c = module.exports.leer(grabacion((c) => [[0, 60 + (c * 5) % 12, 2, 90], [2, 72 - (c * 7) % 12, 2, 90], [9, 65, 2, 90], [12, 60, 1, 90]]))[0];
    const ok = a && b && c && a.detalle === b.detalle && a.detalle !== c.detalle;
    return { ok, detalle: `misma melodía transportada → ${a && b && a.detalle === b.detalle ? 'misma huella' : 'DISTINTA'} · otra melodía → ${a && c && a.detalle !== c.detalle ? 'otra huella' : 'IGUAL'}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} huella-tema: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }
