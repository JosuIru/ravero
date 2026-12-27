// ¿Se recuperan los archivos que el servidor rechaza por ir deprisa? Servidor de mentira con el límite medido en la web
// (una ráfaga y luego un goteo), acelerado para que la prueba dure un segundo.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ACELERADO = 40;
const relojMs = () => performance.now() * ACELERADO;
function cargarModulo() {
  const ventana = { CargaDeFondo: {} };
  const codigo = fs.readFileSync(path.join(__dirname, '../../src/ui/descargas-al-ritmo-del-servidor.js'), 'utf8');
  new Function('window', 'setTimeout', codigo)(ventana, (funcion, ms) => setTimeout(funcion, ms / ACELERADO));
  return ventana.CargaDeFondo.alRitmo;
}
function servidorConLimite({ rafaga, porSegundo, estado = 429, tipo = 'text/html' }) {
  let fichas = rafaga; let antes = relojMs(); const visto = { peticiones: 0, orden: [] };
  const pedir = async (url) => {
    visto.peticiones += 1;
    fichas = Math.min(rafaga, fichas + (relojMs() - antes) / 1000 * porSegundo); antes = relojMs();
    if (/falta/.test(url)) return new Response('', { status: 404 });
    if (fichas < 1) return new Response('', { status: estado, headers: { 'content-type': tipo } });
    fichas -= 1; visto.orden.push(url);
    return new Response('ok', { status: 200, headers: { 'content-type': 'audio/flac' } });
  };
  return { pedir, visto };
}
const pedirMuchos = (descargas, cuantos) => Promise.all(Array.from({ length: cuantos }, (_, indice) => descargas.pedir(`assets/${indice}.flac`)));

test('sin rechazos, cada petición sale una vez y sin cola', async () => {
  const { pedir, visto } = servidorConLimite({ rafaga: 1000, porSegundo: 1000 });
  const descargas = cargarModulo().crear(pedir, relojMs);
  await pedirMuchos(descargas, 300);
  assert.strictEqual(visto.peticiones, 300);
  assert.deepStrictEqual([descargas.estado().enCalma, descargas.estado().rechazos], [false, 0]);
});

for (const [estado, tipo] of [[429, 'text/html'], [202, 'text/html; charset=utf-8'], [503, 'text/plain']]) {
  test(`con el límite puesto (${estado}) llegan todos y no se castiga al servidor`, async () => {
    const { pedir, visto } = servidorConLimite({ rafaga: 60, porSegundo: 2, estado, tipo });
    const descargas = cargarModulo().crear(pedir, relojMs);
    const respuestas = await pedirMuchos(descargas, 100);
    assert.ok(respuestas.every((respuesta) => respuesta.status === 200));
    assert.ok(visto.peticiones < 170, `${visto.peticiones} peticiones para 100 archivos`);
    assert.strictEqual(descargas.estado().enCola, 0);
  });
}

test('un 404 pasa tal cual y no pone la cola', async () => {
  const { pedir, visto } = servidorConLimite({ rafaga: 10, porSegundo: 1 });
  const descargas = cargarModulo().crear(pedir, relojMs);
  assert.strictEqual((await descargas.pedir('assets/falta.flac')).status, 404);
  assert.deepStrictEqual([visto.peticiones, descargas.estado().enCalma], [1, false]);
});

test('en la cola, lo de prioridad baja va detrás y lo abortado se va', async () => {
  const { pedir, visto } = servidorConLimite({ rafaga: 1, porSegundo: 2 });
  const descargas = cargarModulo().crear(pedir, relojMs);
  await descargas.pedir('assets/primera.flac');
  const rechazada = descargas.pedir('assets/rechazada.flac');
  await new Promise((resolver) => setImmediate(resolver));
  const aborto = new AbortController();
  const abortada = descargas.pedir('assets/abortada.flac', { signal: aborto.signal });
  const deFondo = descargas.pedir('assets/fondo.json', { priority: 'low' });
  const banco = descargas.pedir('assets/banco.flac');
  aborto.abort();
  await assert.rejects(abortada, { name: 'AbortError' });
  await Promise.all([rechazada, deFondo, banco]);
  assert.deepStrictEqual(visto.orden, ['primera.flac', 'rechazada.flac', 'banco.flac', 'fondo.json'].map((nombre) => `assets/${nombre}`));
});

test('cuando el servidor afloja, se vuelve a lo normal', async () => {
  let rechaza = true;
  const descargas = cargarModulo().crear(async () => { const estado = rechaza ? 429 : 200; rechaza = false; return new Response('', { status: estado }); }, relojMs);
  await descargas.pedir('assets/a.flac');
  assert.strictEqual(descargas.estado().enCalma, true);
  await pedirMuchos(descargas, 60);
  assert.strictEqual(descargas.estado().enCalma, false);
});

test('tras medio minuto sin pedir nada, la siguiente tanda no hace cola', async () => {
  let rechaza = true;
  const descargas = cargarModulo().crear(async () => { const estado = rechaza ? 429 : 200; rechaza = false; return new Response('', { status: estado }); }, relojMs);
  await descargas.pedir('assets/a.flac');
  await new Promise((resolver) => setTimeout(resolver, 32000 / ACELERADO));
  await descargas.pedir('assets/b.flac');
  assert.strictEqual(descargas.estado().enCalma, false);
});
