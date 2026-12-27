/**
 * LECTOR "carta" — ¿qué IDEAS lleva esta canción, y son las mismas en todas? (2026-10-15)
 * ================================================================================================
 * Fase I1 de docs/PLAN-IDEA-POR-CANCION-2026-10-15.md. Lo que hace memorable una canción es lo que pasa en
 * ELLA y no en las demás: el vacío donde se esperaba el golpe, el escalofrío en la cumbre, el viaje a otra
 * tonalidad, el riff que tropieza. El motor tiene esos gestos, pero cada uno decide solo; si todos suenan en
 * todas las canciones, no son ideas: son la fórmula. Este lector lo hace visible.
 *
 * Lee `ideasDeLaCancion` del arnés: lo que la canción DECLARÓ (eventos del plan, premisa, evento único,
 * transgresión, carta del escalofrío, cruce de idiomas) y lo que DISPARÓ (TrazaDeGestos). Por canción:
 *
 *   IDEA           informativo, uno por idea presente («evento:redoble», «escalofrio:suspiro», «premisa:austera»…).
 *                  El censo los ordena por nº de canciones: una IDEA en [3/3] canciones de un género es FÓRMULA.
 *   IDEAS-DE-MAS   más de 4 ideas en la canción: ninguna destaca (el plan pide 2 + premisa).
 *   SIN-IDEA       ninguna: la canción va recta (bien de vez en cuando; mal si es la norma).
 *   IDEA-MUDA      la carta repartió una idea del cuerpo (fase I2) y la canción no la lleva.
 *   CUERPO         informativo: la idea del cuerpo que repartió la carta.
 *   IDEA-REPETIDA  (I3) la idea del cuerpo suena en más de un pico: dentro de la canción vuelve a ser fórmula.
 *   IDEAS-PISADAS  (I3) la idea del cuerpo cae a menos de una frase (8 compases) del evento de primera llegada.
 *
 * Los gestos de EFECTO (riser, impacto, sirena, gate, filtro…) no son ideas de canción: son vestuario de la
 * transición y se cuentan aparte en `npm run censo -- --lectores=…` de efectos. Aquí solo lo que cuenta la historia.
 * Grabaciones antiguas sin `ideasDeLaCancion`: repetir con --sin-cache.
 */
'use strict';

const MAXIMO_DE_IDEAS = 4;
// Eventos del plan que son IDEA (lo que se recuerda), frente a los que son mecánica de la forma.
const EVENTOS_QUE_SON_IDEA = /^(ruptura|bombo|tartamudeo|tropiezo|modulacion|voz-invitada|redoble)$/;
// Lo que dispara y es idea (no efecto): los cruces de idiomas y los gestos hipnóticos con nombre.
// (`hipnotico:*` es la EJECUCIÓN de un evento del plan —ya contado— y `pieza-drop:*` el vestuario de la
// transición: riser, reverse crash, fundido. Ninguno es una idea aparte.)
const DISPARADOS_QUE_SON_IDEA = /^(cruce:|deriva:)/;

// Las cartas de llegada que son un EVENTO en la primera llegada (las demás reparten su gesto por todos los drops).
const EVENTOS_DE_PRIMERA_LLEGADA = /^(vacio|voz|parada|falso-drop)$/;
const COMPASES_ENTRE_IDEAS = 8;   // una frase de club

// Dónde suena la idea del cuerpo, en compases relativos a la canción.
function posicionesDeLaIdea(idea, ideas, datos) {
  const compasesDe = (patron) => [...ideas].filter(([nombre]) => patron.test(nombre)).flatMap(([, compases]) => compases);
  // La ruptura salvaje (techno, hardtechno, industrial) SUSTITUYE al golpe de su pico (plan-de-cancion.js): también lo cumple.
  if (idea === 'golpe') return compasesDe(/^evento:(bombo|tartamudeo|ruptura|ruptura-corte)$/);
  if (idea === 'tropiezo') return compasesDe(/^evento:tropiezo$/);
  if (idea === 'viaje') return compasesDe(/^evento:modulacion$/);
  if (idea === 'voz') return compasesDe(/^voz:/);
  if (idea === 'cruce') return compasesDe(/^cruce:/);
  if (idea === 'timbre') return compasesDe(/^timbre:/);
  if (idea === 'escalofrio') {
    const donde = Number.isFinite(datos.ideaEnBar) ? datos.ideaEnBar : datos.climaxEnBar;
    return Number.isFinite(donde) ? [donde] : [];
  }
  return [];
}

function ideasDe(grabacion) {
  const datos = grabacion.ideasDeLaCancion;
  if (!datos) return null;
  const ideas = new Map();   // nombre → compases
  const anotar = (nombre, compas) => {
    if (!ideas.has(nombre)) ideas.set(nombre, []);
    if (Number.isFinite(compas)) ideas.get(nombre).push(compas);
  };
  for (const evento of datos.eventosDelPlan || []) {
    if (EVENTOS_QUE_SON_IDEA.test(String(evento.tipo))) anotar(`evento:${evento.tipo}`, evento.bar);
  }
  if (datos.cartaDeLlegada && datos.cartaDeLlegada !== 'sin-gesto') anotar(`llegada:${datos.cartaDeLlegada}`);
  // La idea del cuerpo NO se anota: se anota lo que de verdad programó (el evento, el escalofrío, el cruce…).
  if (datos.premisa) anotar(`premisa:${datos.premisa}`);
  // I4 · el arco de espacio, si de verdad movió el nodo; el timbre de una vez, en los compases donde el lead
  // sonó con ese banco (si suena con él fuera de su frase, ya no es «de una vez»).
  // El viaje es UNA idea: la subida del 2.º pico deja evento:modulacion Y plan tonal; se cuenta una vez.
  if (datos.viajeTonal && datos.viajeTonal.viaje) ideas.delete('evento:modulacion');
  if (datos.viajeTonal && datos.viajeTonal.viaje) anotar(`viaje:${datos.viajeTonal.viaje}${datos.viajeTonal.semitonos > 0 ? '+' : ''}${datos.viajeTonal.semitonos}`);
  if (datos.arco && datos.arco.compases > 0) anotar(`arco:${datos.arco.minimo.toFixed(2)}→${datos.arco.maximo.toFixed(2)}`);
  // Un invitado del plan (el timbre de una vez, la voz invitada) cuenta donde SUENA con su banco, no donde se programa.
  // Contra el invitado VIVO en cada compás (fila.invitados), si la grabación lo trae: el plan se reconstruye cuando la
  // forma se reajusta y la ventana del final no es la que sonó.
  const dondeSuena = (invitado, prefijo) => {
    if (!invitado) return;
    const pistasDelInvitado = Array.isArray(invitado.tracks) && invitado.tracks.length ? invitado.tracks : [invitado.track];
    (grabacion.porCompas || []).forEach((fila, compas) => {
      for (const nombreDePista of pistasDelInvitado) {
        const vivo = typeof fila.invitados === 'string'
          ? fila.invitados.split(',').find((par) => par.startsWith(`${nombreDePista}:`)) : `${nombreDePista}:${invitado.banco}`;
        if (!vivo) continue;
        const banco = vivo.split(':')[1];
        const pista = (fila.pistas || {})[nombreDePista];
        const destino = pista && ((pista.resuelto && pista.resuelto.destino) || pista.instrumento);
        if (destino === banco && pista.notas > 0) { anotar(`${prefijo}:${banco}`, compas); return; }
      }
    });
  };
  dondeSuena(datos.timbreUnico, 'timbre');
  dondeSuena(datos.vozInvitada, 'voz');
  // La voz invitada es UNA idea: si suena (voz:<banco>), su evento del plan no se cuenta aparte.
  if ([...ideas.keys()].some((nombre) => nombre.startsWith('voz:'))) ideas.delete('evento:voz-invitada');
  // El evento único que reparte la carta de llegada (vacío, voz, parada) es la MISMA idea: se cuenta una vez.
  const unico = datos.eventoUnico ? String(datos.eventoUnico).replace(/"/g, '') : null;
  if (unico && unico !== datos.cartaDeLlegada) anotar(`unico:${unico}`);
  if (datos.transgresion) anotar(`transgresion:${datos.transgresion}`);
  if (datos.escalofrio && datos.escalofrio.carta && datos.escalofrio.carta !== 'reposo') anotar(`escalofrio:${datos.escalofrio.forma || datos.escalofrio.carta}`);
  for (const disparado of datos.disparados || []) {
    if (DISPARADOS_QUE_SON_IDEA.test(String(disparado.nombre))) anotar(String(disparado.nombre), disparado.bar);
  }
  return ideas;
}

module.exports = {
  nombre: 'carta',
  pregunta: '¿qué ideas lleva cada canción y son las mismas en todas (fórmula)?',
  medir: ideasDe,
  leer(grabacion) {
    const ideas = ideasDe(grabacion);
    if (!ideas) return [{ clase: 'SIN-DATOS', pista: '(canción)', informativo: true, detalle: 'grabación sin ideasDeLaCancion: repite con --sin-cache' }];
    const hallazgos = [...ideas].map(([nombre, compases]) => ({
      clase: 'IDEA', pista: nombre, informativo: true,
      detalle: compases.length ? `en ${[...new Set(compases)].slice(0, 6).join(', ')}` : 'declarada',
    }));
    // LA CARTA SE CUMPLE: la idea que la carta repartió tiene que estar entre lo que la canción lleva.
    const pedida = grabacion.ideasDeLaCancion.ideaDelCuerpo;
    const LO_QUE_LA_CUMPLE = { golpe: /^evento:(bombo|tartamudeo|ruptura|ruptura-corte)$/, tropiezo: /^evento:tropiezo$/, viaje: /^(evento:modulacion|viaje:)/, unico: /^(unico|llegada):/,
      voz: /^voz:/, escalofrio: /^escalofrio:/, cruce: /^cruce:/, arco: /^arco:/, timbre: /^timbre:/ };
    // LA VENTANA NO ES LA CANCIÓN (2026-11-08): el censo graba N compases y la última canción queda cortada. Con 96, 220 y
    // 360 compases salían «mudas» distintas cada vez (9, 3 y 2), y todas con el pico de la idea DESPUÉS del corte (edm: pico
    // en 244-275 con 220 grabados). Si el pico no cabe en lo grabado, la idea no se juzga.
    const datosDeLaIdea = grabacion.ideasDeLaCancion;
    const compasesGrabados = Array.isArray(grabacion.porCompas) ? grabacion.porCompas.length : Number(grabacion.compases) || Infinity;
    const finDelPico = datosDeLaIdea.ideaPico && Number.isFinite(datosDeLaIdea.inicioDeLaCancion)
      ? datosDeLaIdea.inicioDeLaCancion + datosDeLaIdea.ideaPico.hasta : null;
    if (pedida && finDelPico !== null && finDelPico >= compasesGrabados) {
      hallazgos.push({ clase: 'IDEA-PENDIENTE', pista: pedida, informativo: true, detalle: `su pico (hasta el compás ${finDelPico}) cae después de lo grabado (${compasesGrabados})` });
    } else if (pedida && grabacion.cancionPartida) {
      // Una idea grande por canción: la que se parte en dos (cancion-partida.js, 2026-12-22) aparta los demás gestos.
      hallazgos.push({ clase: 'CUERPO', pista: 'partida', informativo: true, detalle: `la canción se parte en dos (${grabacion.cancionPartida.mundo}); la carta pedía ${pedida}` });
    } else if (pedida) {
      const cumple = !LO_QUE_LA_CUMPLE[pedida] || [...ideas.keys()].some((nombre) => LO_QUE_LA_CUMPLE[pedida].test(nombre));
      hallazgos.push(cumple
        ? { clase: 'CUERPO', pista: pedida, informativo: true, detalle: 'la idea del cuerpo que repartió la carta' }
        : { clase: 'IDEA-MUDA', pista: pedida, detalle: 'la carta la repartió y la canción no la lleva' });
    }
    // I3 · DÓNDE CAE (2026-10-15). Una idea que suena en todos los picos vuelve a ser fórmula, solo que dentro de la
    // canción; y dos ideas a menos de una frase se tapan la una a la otra.
    const datos = grabacion.ideasDeLaCancion;
    const picos = (datos.segmentos || []).filter((s) => /^(peak|drop|final)$/.test(s.key));
    if (pedida && picos.length) {
      const posiciones = posicionesDeLaIdea(pedida, ideas, datos);
      const picoDe = (compas) => picos.findIndex((pico) => compas >= pico.desde && compas <= pico.hasta);
      const picosConLaIdea = new Set(posiciones.map(picoDe).filter((indice) => indice >= 0));
      if (picosConLaIdea.size > 1) {
        hallazgos.push({ clase: 'IDEA-REPETIDA', pista: pedida, detalle: `suena en ${picosConLaIdea.size} picos (compases ${[...new Set(posiciones)].slice(0, 6).join(', ')}): en todos, deja de ser un momento` });
      }
      const llegadaEnBar = EVENTOS_DE_PRIMERA_LLEGADA.test(String(datos.cartaDeLlegada || '')) ? picos[0].desde : null;
      if (llegadaEnBar !== null && posiciones.length) {
        const distancia = Math.min(...posiciones.map((compas) => Math.abs(compas - llegadaEnBar)));
        if (distancia < COMPASES_ENTRE_IDEAS) {
          hallazgos.push({ clase: 'IDEAS-PISADAS', pista: `${datos.cartaDeLlegada}+${pedida}`, detalle: `la idea del cuerpo cae a ${distancia} compases del evento de llegada (${llegadaEnBar}): una tapa a la otra` });
        }
      }
    }
    if (ideas.size > MAXIMO_DE_IDEAS) hallazgos.push({ clase: 'IDEAS-DE-MAS', pista: '(canción)', detalle: `${ideas.size} ideas: ${[...ideas.keys()].join(' · ')}` });
    if (!ideas.size) hallazgos.push({ clase: 'SIN-IDEA', pista: '(canción)', informativo: true, detalle: 'la canción va recta' });
    return hallazgos;
  },
  autoprueba() {
    const cargada = module.exports.leer({ ideasDeLaCancion: {
      eventosDelPlan: [{ tipo: 'redoble', bar: 31 }, { tipo: 'bombo', bar: 40 }, { tipo: 'tropiezo', bar: 20 }, { tipo: 'modulacion', bar: 64 }],
      premisa: 'austera', eventoUnico: 'vacio', transgresion: null, escalofrio: { carta: 'suspiro', forma: 'suspiro' }, cruce: null, disparados: [],
    } });
    const recta = module.exports.leer({ ideasDeLaCancion: { eventosDelPlan: [], disparados: [] } });
    // I3: el golpe en los dos picos y pegado a la llegada del vacío → REPETIDA y PISADAS; en el último pico solo → limpia.
    const segmentos = [{ key: 'groove', desde: 0, hasta: 31 }, { key: 'peak', desde: 32, hasta: 47 }, { key: 'break', desde: 48, hasta: 63 }, { key: 'peak', desde: 64, hasta: 95 }];
    const conGolpe = (compases) => module.exports.leer({ ideasDeLaCancion: { ideaDelCuerpo: 'golpe', cartaDeLlegada: 'vacio', segmentos,
      eventosDelPlan: compases.map((bar) => ({ tipo: 'bombo', bar })), disparados: [] } });
    const enTodos = conGolpe([36, 72]);
    const enSuSitio = conGolpe([72]);
    const claseDe = (lista) => lista.filter((h) => !h.informativo).map((h) => h.clase).join(' ') || 'limpia';
    const ok = cargada.some((h) => h.clase === 'IDEAS-DE-MAS') && recta.some((h) => h.clase === 'SIN-IDEA') && !recta.some((h) => h.clase === 'IDEAS-DE-MAS')
      && enTodos.some((h) => h.clase === 'IDEA-REPETIDA') && enTodos.some((h) => h.clase === 'IDEAS-PISADAS') && claseDe(enSuSitio) === 'limpia';
    return { ok, detalle: `7 ideas → ${claseDe(cargada)} · recta → ${recta.map((h) => h.clase).join(' ')} · golpe en los dos picos → ${claseDe(enTodos)} · solo en el último → ${claseDe(enSuSitio)}` };
  },
};
