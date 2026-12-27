# Guardar y compartir

El AutoDJ no se repite: cuando termina una canción, escribe otra. Si una te gusta,
guárdala antes de que se vaya.

## La biblioteca de canciones

El botón 🎵 de la barra superior abre **Canciones**. Desde ahí:

- **`Guardar la actual`**: guarda la canción que está sonando. Si dejas el nombre vacío,
  usa el género y la fecha.
- **`WAV`**: renderiza a audio lo que hay cargado en ese momento.
- **`Importar`**: carga una canción desde un archivo `.json`.
- En cada fila: ⭐ marcarla como favorita, cargarla, descargarla como `.json` o
  borrarla.

Lo que se guarda es la canción **materializada**: los clips, las notas y la mezcla. No
es una semilla que se vuelva a generar, así que suena igual cada vez que la cargues.

> Al cargar una canción, el AutoDJ se apaga. Es a propósito: si siguiera encendido,
> reescribiría encima en pocos compases. Vuelve a activarlo cuando quieras que evolucione
> desde ahí.

Las canciones viven en tu navegador (IndexedDB), no en un servidor. Si borras los datos
del sitio, se van con ellos: descarga el `.json` de lo que no quieras perder.

## Comparar dos versiones

Guarda una canción, cambia lo que quieras, guárdala otra vez y compáralas con el panel
🎧 `Calidad sonora`, que tiene comparador A/B. Es la forma honesta de saber si un cambio
ha mejorado algo o solo lo ha hecho más fuerte.

## Exportar audio

- **`WAV`** desde la biblioteca: la salida rápida de lo que está cargado.
- **`Freeze/Bounce`**: congela pistas concretas. Útil para cerrar una parte que ya
  funciona, y de paso alivia la CPU.
- **`Export`**: el panel de salida final, con más opciones.

Antes de exportar, pasa por `Master FX` y deja margen antes del limitador: ver
[Máster, mezcla y calidad](master-mezcla-calidad.md).

## Snapshots

Los snapshots son puntos de recuperación del **estado de la sesión**, no canciones. Están
en `Master FX` y en `Centro de control` > `Integridad`. Guarda uno antes de cualquier
cambio destructivo, y activa `Auto Snapshot` si vas a tocar en directo.

## Instalar la app

Si el navegador lo admite, aparece el botón `Instalar` en la barra superior: deja Ravero
como una aplicación, con su icono y sin barra de direcciones. Sigue siendo la misma app
y tus canciones guardadas siguen ahí.
