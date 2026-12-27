# Flujos de trabajo

Esta guía responde a «qué hago ahora» según el objetivo. La app tiene muchas
superficies, pero la mayoría de las sesiones caen en siete flujos.

## Escuchar un género

1. Abre la app y pulsa `Play`.
2. Activa `Auto DJ`.
3. Elige género, mood e intensidad.
4. Espera a que pase la intro si el género tiene entrada lenta.
5. Abre `Calidad sonora` (🎧) si quieres comparar balance y máster.

Si algo parece mudo, revisa primero lo barato: mute/solo, volumen de bus, fase de intro
y si el género acaba de cambiar y aún está cargando sus instrumentos.

## Encadenar varios géneros

1. En el panel `Auto DJ`, busca **Lista de reproducción**.
2. Añade estilos con `➕ Añadir estilo…`. Suena **un tema por entrada**.
3. Elige orden (`Secuencial` o `Aleatorio`) y transición (`Suave`, `Corte seco` o
   `Fusión`).
4. Pulsa `▶ Reproducir lista`. Con `🔁 Bucle`, al terminar vuelve a empezar.

Sin lista, el AutoDJ rota géneros por su cuenta.

## Crear una canción

1. Usa `Centro de control` > `Foco estudio`.
2. Entra en `Crear`.
3. Activa `Auto DJ` para levantar la estructura inicial.
4. Usa `Arrangement` para ordenar bloques.
5. Corrige frases en `Piano Roll`.
6. Congela o exporta con `Freeze/Bounce` cuando una parte ya funciona.
7. Guárdala en la biblioteca 🎵 antes de seguir tocando: ver
   [Guardar y compartir](guardar-compartir.md).

La regla práctica: primero forma, después detalle. Si ajustas el timbre antes de tener
recorrido, es fácil acabar con un loop bonito pero sin canción.

## Tocar en directo

1. Usa el perfil `Directo` o `Directo Pro`.
2. Activa `Guardia Visual`, `Auto-Ajuste` y `Auto Snapshot`.
3. Usa `Live Control` para macros, MIDI, escenas y medición.
4. Ten localizado el `Panic` (`Shift+P`).
5. Evita abrir herramientas pesadas durante una reproducción crítica.

En directo, la estabilidad gana a la exquisitez. Los cambios artísticos grandes se
preparan como escenas (`Shift+A`, `Shift+B`, `Shift+C`).

## Diseñar sonido

1. Usa la escena `Diseño sonoro`.
2. Trabaja con `Instrumento`, `Theremin`, `Sierra Musical`, `Lab Sonico` y los efectos.
3. Usa `Samples` si buscas textura real.
4. Graba o congela cuando encuentres un gesto útil.

El objetivo aquí no es terminar una canción, sino generar material con personalidad.

## Diagnosticar audio

1. Mira la consola del navegador: `404`, `bank_without_valid_zones`, errores del sampler
   o avisos del planificador.
2. Usa `Calidad sonora` para máster y balance.
3. En `Centro de control` > `Integridad`, diagnostica arrangement, MIDI, patrones y
   rutas.
4. Exporta un snapshot antes de dar nada por roto.

No confundas diseño con fallo: sueño, ambient e ingravidez pueden no tener batería ni
bajo evidente **a propósito**.

## Exportar o compartir

1. Usa `Master` para dejar un margen razonable antes del limitador.
2. Usa `Freeze/Bounce` para las partes ya cerradas.
3. Usa `Export`, o el botón `WAV` de la biblioteca 🎵, para la salida final.
4. Guarda un snapshot antes de cualquier cambio destructivo.

El detalle está en [Guardar y compartir](guardar-compartir.md).

## Preparar un cambio de código

Solo si trabajas sobre el repositorio, no sobre la app publicada:

1. Localiza el módulo por responsabilidad en `docs/desarrollo/arquitectura.md`.
2. Lee la página de usuario afectada.
3. Haz un cambio pequeño.
4. Ejecuta `npm run check` y después `npm test`.
5. Si toca audio o géneros, ejecuta además el validador específico.
6. Escúchalo en local antes de darlo por bueno.
