/**
 * EMISIÓN 24/7 — leer el chat del directo de YouTube (2026-11-04).
 * ================================================================================================
 * Por sondeo de la API Data v3: `videos.list` (liveStreamingDetails.activeLiveChatId) una vez y luego
 * `liveChat/messages` en bucle. Con una clave de API (YT_API_KEY) basta para leer un chat público; con
 * un token OAuth (YT_ACCESS_TOKEN) también vale y además ve directos no listados del propio canal.
 *
 * CUOTA: cada lectura del chat gasta cuota del proyecto de Google Cloud (10.000 unidades/día por
 * defecto). Leer cada pocos segundos todo el día la agota antes de la noche, y luego el chat se queda
 * sordo hasta el día siguiente. Para votar la canción siguiente no hace falta más que una lectura cada
 * medio minuto o así: por eso el intervalo tiene un MÍNIMO (`--chat-cada`, 45 s por defecto), aunque
 * YouTube pida menos. Mira el consumo real en la consola de Google Cloud y ajústalo.
 *
 * Al arrancar se descartan los mensajes que ya estaban: tras un reinicio no se reviven votos viejos.
 */
'use strict';

const API = 'https://www.googleapis.com/youtube/v3';

function esperar(milisegundos) { return new Promise((resolver) => setTimeout(resolver, milisegundos)); }

/**
 * @param {object} opciones
 * @param {string} opciones.video           id del vídeo del directo (lo que va tras `watch?v=`)
 * @param {string} [opciones.claveApi]      YT_API_KEY
 * @param {string} [opciones.tokenOauth]    YT_ACCESS_TOKEN
 * @param {number} [opciones.intervaloMinimoS=45]
 * @param {(mensaje:{autor:string,nombre:string,texto:string}) => void} opciones.alMensaje
 * @param {(texto:string) => void} [opciones.avisar]
 * @returns {{ parar: () => void }}
 */
function leerChatDeYoutube(opciones) {
  const avisar = opciones.avisar || ((texto) => console.error(texto));
  const intervaloMinimo = Math.max(5, Number(opciones.intervaloMinimoS) || 45) * 1000;
  let parado = false;

  async function pedir(ruta, parametros) {
    const consulta = new URLSearchParams(parametros);
    if (opciones.claveApi) consulta.set('key', opciones.claveApi);
    const cabeceras = opciones.tokenOauth ? { Authorization: `Bearer ${opciones.tokenOauth}` } : {};
    const respuesta = await fetch(`${API}/${ruta}?${consulta}`, { headers: cabeceras });
    const cuerpo = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
      const motivo = cuerpo.error && (cuerpo.error.errors?.[0]?.reason || cuerpo.error.message);
      const fallo = new Error(`YouTube ${respuesta.status}: ${motivo || 'sin detalle'}`);
      fallo.motivo = motivo;
      throw fallo;
    }
    return cuerpo;
  }

  async function idDelChat() {
    const datos = await pedir('videos', { part: 'liveStreamingDetails', id: opciones.video });
    const detalles = datos.items && datos.items[0] && datos.items[0].liveStreamingDetails;
    return detalles && detalles.activeLiveChatId;
  }

  (async () => {
    let chat = null;
    let pagina = null;
    let primeraLectura = true;
    while (!parado) {
      try {
        if (!chat) {
          chat = await idDelChat();
          if (!chat) { avisar('chat: el vídeo no tiene chat en directo activo (¿aún no ha empezado la emisión?)'); await esperar(60000); continue; }
          avisar(`chat: leyendo el chat del directo ${opciones.video}`);
        }
        const datos = await pedir('liveChat/messages', { liveChatId: chat, part: 'snippet,authorDetails', maxResults: '2000', ...(pagina ? { pageToken: pagina } : {}) });
        pagina = datos.nextPageToken || pagina;
        if (!primeraLectura) {
          for (const item of datos.items || []) {
            const texto = item.snippet && (item.snippet.displayMessage || item.snippet.textMessageDetails?.messageText);
            if (!texto) continue;
            opciones.alMensaje({ autor: item.authorDetails?.channelId || item.snippet.authorChannelId || 'anónimo', nombre: item.authorDetails?.displayName || '', texto });
          }
        }
        primeraLectura = false;
        await esperar(Math.max(intervaloMinimo, Number(datos.pollingIntervalMillis) || 0));
      } catch (fallo) {
        avisar(`chat: ${fallo.message}`);
        // El chat cerró (fin del directo) o el id caducó: volver a buscarlo. Cuota agotada: esperar largo.
        if (/liveChatEnded|liveChatNotFound|forbidden/i.test(fallo.motivo || '')) { chat = null; pagina = null; primeraLectura = true; }
        await esperar(/quota/i.test(fallo.motivo || '') ? 15 * 60000 : 60000);
      }
    }
  })();

  return { parar: () => { parado = true; } };
}

module.exports = { leerChatDeYoutube };
