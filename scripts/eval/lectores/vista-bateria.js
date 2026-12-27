/**
 * LECTOR "vista-bateria" — qué rejilla toca cada pieza de batería, de verdad, en el cuerpo de la canción (2026-12-13)
 * ================================================================================================
 * El usuario, sobre dark: «revisa también la percusión, no lleva ritmo de terror; suena a música alegre». Las varas de
 * batería que hay comparan contra la carta o cuentan golpes; esta solo ENSEÑA: por pieza, las rejillas de 16 pasos más
 * tocadas en groove, build y peak (lo que el arnés grabó como sonando), y el swing. Informativo: no marca nada.
 *   npm run censo -- --lectores=vista-bateria --genres=dark --canciones=6
 * Síntomas: «qué toca la batería», «la percusión suena alegre», «el charles a contratiempo», rejilla real de batería.
 */
'use strict';

function leer(grabacion) {
  const porPieza = {};
  const swings = [];
  for (const fila of grabacion.porCompas || []) {
    if (!/groove|build|peak|final/.test(String(fila.fase || ''))) continue;
    if (Number.isFinite(Number(fila.swing))) swings.push(Number(fila.swing));
    for (const [pieza, rejilla] of Object.entries(fila.rejillaBateria || {})) {
      if (!/X/.test(String(rejilla))) continue;
      const cuenta = porPieza[pieza] = porPieza[pieza] || {};
      cuenta[rejilla] = (cuenta[rejilla] || 0) + 1;
    }
  }
  const swing = swings.length ? Number((swings.reduce((a, b) => a + b, 0) / swings.length).toFixed(2)) : null;
  return [{ lector: 'vista-bateria', clase: 'BATERIA', pista: '(todas)', informativo: true, porPieza, swing,
    detalle: Object.entries(porPieza).map(([pieza, cuenta]) => `${pieza} ${Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0][0]}`).join(' · ') }];
}

module.exports = {
  nombre: 'vista-bateria',
  pregunta: '¿qué rejilla toca de verdad cada pieza de batería en el cuerpo de la canción?',
  leer,
  autoprueba() {
    const grabacion = { porCompas: Array.from({ length: 8 }, () => ({ fase: 'groove', swing: 0.1, rejillaBateria: { kick: 'X...X...X...X...', hihat: '..X...X...X...X.' } })) };
    const [hallazgo] = leer(grabacion);
    const ok = hallazgo.porPieza.kick['X...X...X...X...'] === 8 && hallazgo.porPieza.hihat['..X...X...X...X.'] === 8 && hallazgo.swing === 0.1;
    return { ok, detalle: `kick y charles leídos en sus 8 compases; swing ${hallazgo.swing}` };
  },
};
if (require.main === module) { const resultado = module.exports.autoprueba(); console.log(`${resultado.ok ? '✓' : '✗'} vista-bateria: ${resultado.detalle}`); process.exit(resultado.ok ? 0 : 1); }
