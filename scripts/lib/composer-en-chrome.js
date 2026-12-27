/**
 * COMPOSER EN CHROME, COMO UN USUARIO: rellenar el formulario de Ravero Composer, pulsar Componer y
 * esperar a la canción nueva. Lo comparten las varas que miden la promesa «misma semilla, misma
 * canción» (check-semilla-composer.js) y el Composer sin red para Max for Live
 * (check-composer-sin-red.js).
 */
'use strict';

const esperar = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));

// Espera a una canción NUEVA, venga de una página recargada o de la misma: la vara no da por
// hecho cómo la consigue Composer (así el control negativo, con el Composer que componía en la
// misma página, falla por la canción distinta y no por un tiempo de espera).
async function esperarCancionNueva(pagina) {
  const limite = Date.now() + 180000;
  while (Date.now() < limite) {
    try {
      const resultado = await pagina.evaluate(() => {
        const cancion = window.ComposerUI && window.ComposerUI.cancionActual();
        if (!cancion || !cancion.huella || cancion === window.__cancionAntesDeLaVara) return null;
        return { huella: cancion.huella.hash, notas: cancion.huella.notas, cara: cancion.cara, tempo: cancion.tempo };
      });
      if (resultado) return resultado;
    } catch (errorDeRecarga) {
      // La página se está recargando: su contexto desaparece un momento. Se vuelve a mirar.
    }
    await esperar(500);
  }
  throw new Error('Composer no terminó la canción en 3 minutos');
}

// Lo que hace el usuario: elegir en el formulario y pulsar Componer.
async function componerComoElUsuario(pagina, peticion, compases) {
  await pagina.evaluate(() => { window.__cancionAntesDeLaVara = window.ComposerUI && window.ComposerUI.cancionActual(); });
  await pagina.evaluate(({ genero, semilla, compasesPedidos }) => {
    const selectorGenero = document.getElementById('rcGenero');
    selectorGenero.value = genero;
    selectorGenero.dispatchEvent(new Event('change'));
    document.getElementById('rcCara').value = '';
    document.getElementById('rcSemilla').value = String(semilla);
    document.getElementById('rcCompases').value = String(compasesPedidos);
  }, { ...peticion, compasesPedidos: compases });
  await pagina.click('#rcComponer');
  return esperarCancionNueva(pagina);
}

function describir(peticion, resultado) {
  return `${peticion.genero}:${peticion.semilla} → ${resultado.huella} · ${resultado.notas} notas · cara ${resultado.cara} · ${resultado.tempo} BPM`;
}
function mismaCancion(primera, segunda) {
  return primera.huella === segunda.huella && primera.notas === segunda.notas;
}

module.exports = { esperar, esperarCancionNueva, componerComoElUsuario, describir, mismaCancion };
