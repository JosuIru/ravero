/**
 * CAJÓN DE LA PORTADA: 🎻 LA BANDA (2026-11-18)
 * ============================================================================
 * La cara de DirigirLaBanda (dirigir-la-banda.js) en el ordenador: Ravero tiene que poder hacerlo todo SIN el mando.
 * Una fila por músico de la canción que suena, con una luz que late cuando toca y dos botones:
 *   · «ahora tú»  le da la palabra (los que compiten con él se apartan unos compases y vuelven solos); si descansaba,
 *                 primero entra;
 *   · «calla» / «vuelve».
 * Las órdenes caen en el 1 del compás siguiente; la línea de abajo dice lo que va a pasar.
 *
 * Las filas se ACTUALIZAN en su sitio, no se repintan: la luz de «suena» cambia varias veces por compás, y rehacer la
 * fila entre que el dedo baja y sube se comería el clic.
 * Solo vive con el cajón abierto: al cerrarlo deja de mirar y DirigirLaBanda se duerme sola a los pocos segundos.
 * Sin global propio: window.DirigirLaBanda.cajon = { montar, desmontar }.
 */
(function () {
  'use strict';

  const banda = window.DirigirLaBanda;
  if (!banda) return;

  // Cada cuánto se mira aunque no llegue aviso: mantiene despierta la escucha y pone al día la cuenta atrás de la palabra.
  const CADA_CUANTO_SE_MIRA_MS = 1000;
  const SEGUNDOS_DEL_ECO = 6;

  const ESTILO = `
    .cb-dato{font-size:11.5px;opacity:.75;margin:6px 0;}
    .cb-banda{list-style:none;margin:6px 0;padding:0;display:flex;flex-direction:column;gap:5px;}
    .cb-musico{display:grid;grid-template-columns:10px 1fr auto auto;align-items:center;gap:8px;border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:6px 9px;}
    .cb-luz{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.18);transition:background .15s,box-shadow .15s;}
    .cb-musico.cb-suena .cb-luz{background:var(--sm-menta,#9affe4);box-shadow:0 0 6px var(--sm-menta,#9affe4);}
    .cb-musico.cb-callado,.cb-musico.cb-apartado{opacity:.55;}
    .cb-musico.cb-palabra{border-color:var(--sm-menta,#9affe4);background:rgba(154,255,228,.1);}
    .cb-nombre{font-size:13px;font-weight:600;text-transform:capitalize;}
    .cb-papel{display:block;font-size:11px;font-weight:400;opacity:.7;text-transform:none;}
    .cb-banda button,.cb-pie button{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);color:inherit;border-radius:8px;padding:5px 9px;font-size:12px;cursor:pointer;white-space:nowrap;}
    .cb-banda button:hover:not(:disabled),.cb-pie button:hover{border-color:var(--sm-menta,#9affe4);}
    .cb-banda button:disabled{opacity:.35;cursor:default;}
    .cb-pie{display:flex;align-items:center;gap:8px;min-height:28px;font-size:12px;}
    .cb-eco{flex:1;opacity:.85;}
  `;

  let hueco = null;
  let lista = null;
  let eco = null;
  let botonDeTodos = null;
  let temporizador = null;
  let borrarElEco = null;
  const filas = new Map();   // id de músico → { fila, nombre, papel, botonDePalabra, botonDeCallar }

  function crear(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    if (clase) elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  }

  function asegurarEstilo() {
    if (document.getElementById('cb-estilo')) return;
    const estilo = crear('style');
    estilo.id = 'cb-estilo';
    estilo.textContent = ESTILO;
    document.head.appendChild(estilo);
  }

  function decir(texto) {
    if (!eco) return;
    eco.textContent = texto;
    clearTimeout(borrarElEco);
    borrarElEco = setTimeout(() => { if (eco) eco.textContent = ''; }, SEGUNDOS_DEL_ECO * 1000);
  }

  function alPulsar(evento) {
    const boton = evento.target && evento.target.closest ? evento.target.closest('button[data-orden]') : null;
    if (!boton || boton.disabled) return;
    const fila = boton.closest('[data-musico]');
    const respuesta = banda.ordenar(fila ? fila.dataset.musico : '', boton.dataset.orden);
    decir(respuesta.dicho);
    pintar();
  }

  function crearFila(musico) {
    const fila = crear('li', 'cb-musico');
    fila.dataset.musico = musico.id;
    const nombre = crear('span', 'cb-nombre');
    const papel = crear('span', 'cb-papel');
    const rotulo = crear('span');
    rotulo.appendChild(nombre);
    rotulo.appendChild(papel);
    const botonDePalabra = crear('button');
    botonDePalabra.type = 'button';
    const botonDeCallar = crear('button');
    botonDeCallar.type = 'button';
    fila.appendChild(crear('span', 'cb-luz'));
    fila.appendChild(rotulo);
    fila.appendChild(botonDePalabra);
    fila.appendChild(botonDeCallar);
    return { fila, nombre, papel, botonDePalabra, botonDeCallar };
  }

  function queHace(musico, palabra) {
    // El papel se dice siempre: con dos guitarras o dos pianos, «se aparta» a secas no dice cuál es cuál.
    const conPapel = (texto) => (musico.papel ? `${musico.papel} · ${texto}` : texto);
    if (musico.entrando) return conPapel('entra en un par de compases…');
    if (musico.palabra) return conPapel(`tiene la palabra${palabra ? ` · ${palabra.compasesQueQuedan} compases` : ''}`);
    if (musico.callado) return conPapel('callado');
    if (musico.apartado) return conPapel('se aparta');
    if (musico.descansa) return conPapel('descansa');
    return musico.papel;
  }

  function pintar() {
    if (!lista) return;
    const estado = banda.estado();
    banda.musicos();   // mirar: mantiene despierta la escucha mientras el cajón está abierto
    const vivos = new Set();
    let anterior = null;
    for (const musico of estado.musicos) {
      vivos.add(musico.id);
      let piezas = filas.get(musico.id);
      if (!piezas) { piezas = crearFila(musico); filas.set(musico.id, piezas); }
      // En su sitio y en el orden de la banda (batería, bajo, armonía, melodía).
      const lugar = anterior ? anterior.nextSibling : lista.firstChild;
      if (piezas.fila !== lugar) lista.insertBefore(piezas.fila, lugar);
      anterior = piezas.fila;
      piezas.fila.classList.toggle('cb-suena', musico.suena);
      piezas.fila.classList.toggle('cb-callado', musico.callado);
      piezas.fila.classList.toggle('cb-apartado', musico.apartado);
      piezas.fila.classList.toggle('cb-palabra', musico.palabra);
      const titulo = `${musico.emoji} ${musico.nombre}`;
      if (piezas.nombre.textContent !== titulo) piezas.nombre.textContent = titulo;
      const haciendo = queHace(musico, estado.palabra);
      if (piezas.papel.textContent !== haciendo) piezas.papel.textContent = haciendo;
      piezas.botonDePalabra.textContent = musico.palabra ? 'ya está' : 'ahora tú';
      piezas.botonDePalabra.dataset.orden = musico.palabra ? 'suelta' : 'palabra';
      // A quien descansa también: entra, y cuando suena los demás le hacen sitio. Al callado, primero «vuelve».
      piezas.botonDePalabra.disabled = !musico.palabra && musico.callado;
      piezas.botonDeCallar.textContent = musico.callado ? 'vuelve' : 'calla';
      piezas.botonDeCallar.dataset.orden = musico.callado ? 'vuelve' : 'calla';
    }
    for (const [id, piezas] of filas) {
      if (vivos.has(id)) continue;
      piezas.fila.remove();
      filas.delete(id);
    }
    if (botonDeTodos) botonDeTodos.hidden = !(estado.palabra || estado.callados.length);
    if (estado.aviso && eco && eco.textContent !== estado.aviso) decir(estado.aviso);
    if (!estado.musicos.length && eco && !eco.textContent) eco.textContent = 'Dale al play: aquí aparecerá la banda de la canción.';
  }

  function montar(idDelHueco) {
    const destino = document.getElementById(idDelHueco);
    if (!destino) return;
    desmontar();
    asegurarEstilo();
    hueco = destino;
    hueco.textContent = '';
    hueco.appendChild(crear('div', 'cb-dato', 'Señala a un músico. «Ahora tú» le da la palabra unos compases y los demás se apartan (si descansaba, entra); «calla» lo deja fuera hasta que digas. Todo cae en el compás siguiente.'));
    lista = crear('ul', 'cb-banda');
    lista.addEventListener('click', alPulsar);
    hueco.appendChild(lista);
    const pie = crear('div', 'cb-pie');
    eco = crear('span', 'cb-eco');
    eco.setAttribute('aria-live', 'polite');
    botonDeTodos = crear('button', '', 'que vuelvan todos');
    botonDeTodos.type = 'button';
    botonDeTodos.dataset.orden = 'todos';
    botonDeTodos.hidden = true;
    pie.appendChild(eco);
    pie.appendChild(botonDeTodos);
    pie.addEventListener('click', alPulsar);
    hueco.appendChild(pie);
    document.addEventListener('ravero:banda', pintar);
    temporizador = setInterval(pintar, CADA_CUANTO_SE_MIRA_MS);
    pintar();
  }

  function desmontar() {
    if (temporizador) { clearInterval(temporizador); temporizador = null; }
    clearTimeout(borrarElEco);
    document.removeEventListener('ravero:banda', pintar);
    filas.clear();
    if (hueco) hueco.textContent = '';
    hueco = null; lista = null; eco = null; botonDeTodos = null;
  }

  banda.cajon = { montar, desmontar };
})();
