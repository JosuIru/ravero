# Herramientas, utilidades y menús

Esta página es el mapa operativo de la app: qué hay en cada menú, qué hace el centro de
control y qué partes son de uso diario, de directo, de estudio o de mantenimiento.

Si solo quieres escuchar música, no necesitas nada de aquí: te basta con `Play`,
`Auto DJ` y el selector de género.

## Barra superior

**Sesión:**

- `Play`: arranca la reproducción global.
- `Stop`: detiene el transporte y las colas principales.
- `Auto DJ`: activa o desactiva la generación automática por género.
- Deshacer / rehacer: `Ctrl+Z` y `Ctrl+Y`.
- **BPM**: tempo de la sesión. Con el AutoDJ activo, cada género impone el suyo salvo
  que actives el bloqueo de BPM.
- **Volumen máster**.

**Sistema:**

- `Tutorial`: recorrido guiado paso a paso por la interfaz.
- `Manual`: esta guía.
- `Instalar`: instala la app (PWA). Solo aparece si el navegador lo admite.
- 🎧 `Calidad sonora`: auditor del máster y comparador A/B.
- 🎵 `Canciones`: biblioteca de canciones guardadas. Ver
  [Guardar y compartir](guardar-compartir.md).
- ❤ Donar: apoyar el proyecto.
- **Audio: …**: indicador de salud del audio; al pulsarlo abre Rendimiento.
- `Dev`: controles técnicos ocultos. Solo con el modo desarrollo activo.

## Centro de control

El botón `Centro de control` abre el panel operativo grande, con buscador de acciones,
resumen de escena y las secciones que siguen.

### Escena

**Perfiles** — el contexto general, antes de tocar nada fino:

- `Directo`: latencia baja y CPU moderado.
- `Directo Pro`: directo con más efectos y visuales.
- `Estudio`: máxima calidad; más efectos y más latencia.
- `Móvil`: bajo consumo.

**Escenas rápidas:**

- `Directo mínimo`: reduce la superficie visible para actuar.
- `Foco estudio`: concentra la app en producción y mezcla.
- `Diseño sonoro`: expone las herramientas de timbre, laboratorio y modulación.

### Vista y UI

- `Completa` / `Compacta` / `Solo Steps`: cuánta interfaz se ve.
- `Crear` / `Configurar` / `Mixto`: el flujo de trabajo.
- `Producción` / `Directo` / `Edición`: el modo del espacio de trabajo.
- `Modo Pro`: aumenta el detalle de los controles.
- `UI`: Esencial, Avanzado (por defecto) o Pro.
- `Ayuda visible` y `Tips` (Básica / Pro): tooltips y su nivel de detalle.
- `Idioma`: Español, English o Euskara.
- `Enfoque guiado`: reduce el ruido visual.
- `Ayuda al pasar` y `Hover` (Suave / Media / Fuerte / Max): asistencia al pasar el
  ratón.
- `Contraste alto` y `Tema` (Default / Hi-Contrast / Studio Dim): accesibilidad y
  lectura.

### Sesión y edición

- `Compás`: 4/4, 3/4, 2/4, 5/4, 6/4, 7/4, 6/8, 9/8, 12/8, 7/8, 5/8 y 11/8.
- `Snap`: fija la edición a la rejilla. Con `Alt` se salta temporalmente.
- **Valor de snap**: 1 compás, 1/2, 1/4, 1/8, 1/16, 1/32, tresillos (T) y valores con
  puntillo (D).
- `Ir a MIDI`: salta al panel de mapeos, reloj y MIDI Learn.

### Navegación y paneles

- `Ir a Master`, `Ir a Rendimiento`, `Ir a Instrumento`, `Ir a Lab`.
- `Master visible`, `Instrumento visible`, `Lab visible`: ocultan o muestran los bloques
  grandes.

### Rendimiento

- `Monitor`: panel de rendimiento.
- `HUD`: superposición rápida de estado.
- `Auto-Ajuste`: deja que la app ajuste la carga según la presión del sistema.
- `Calidad` / `CPU`: prioriza el audio o alivia equipos justos.
- `Recalibrar Audio`: reevalúa latencia y sincronía.
- `Guardia Visual`: limita los visuales si están afectando al audio.
- `Auto Snapshot`: protege el estado antes de acciones arriesgadas.
- `Sesión Larga`: favorece la estabilidad sostenida.
- `Perfil Perf`: Ultra, Balanced o Eco.
- `Modo Audio`: Auto, Live, Studio o Eco.

### Layout

- `Reset Layout`: devuelve la distribución base.
- `Layout Slot L1/L2/L3`: tres huecos de guardado visual.
- `Guardar Inicio` / `Aplicar Inicio`: define con qué escena visual arranca la app.
- `Save Layout`, `Load Layout`, `Clear Layout`.

### Integridad y reparación

Esta sección es de mantenimiento: no cambia nada estético, sanea el estado interno.

- `Run All Safe Repairs`: ejecuta todas las reparaciones seguras.
- `Export Snapshot`: exporta un diagnóstico del estado crítico.
- `Arrangement Diagnose/Repair`: clips inválidos, índices y caché.
- `MIDI Diagnose/Repair`: referencias rotas, huérfanos y clips regenerables.
- `Pattern Bank Diag/Repair`: banco de patrones roto o desalineado.
- `Pattern Workspace Diag/Repair`: estado visual de los patrones frente al banco.
- `Routing Inspect/Repair`: buses, envíos y almacenamiento de rutas.
- `Compact` y `Clear Log`: vista compacta y limpieza del registro.

Antes de dar por roto algo musical, si ves comportamiento raro de clips, patrones o
rutas, pasa el diagnóstico específico y exporta el snapshot.

## Herramientas avanzadas

Abren paneles especializados:

- `Comping`: gestión de tomas y carriles.
- `Step Seq Pro`: secuenciación avanzada, swing y patrones euclidianos.
- `Score Editor`: edición por notación.
- `Spectral`: edición espectral.
- `Spatial 3D`: posicionamiento espacial.
- `Drum Kit`: diseño de kits.
- `Modular`: enrutamiento modular.
- `Video Sync`: sincronización con vídeo.
- `Tempo Detect`: detección de tempo.
- `Freeze/Bounce`: congelar pistas o exportar audio.
- `Samples`: explorador de samples.
- `Session`: clips lanzables.
- `Templates`: plantillas de proyecto.
- `Stem AI`: separación de stems.

Algunas de estas herramientas son superficie de estudio o de prototipo. Para trabajo
estable, prioriza `Auto DJ`, `Arrangement`, `Mixer`, `Master FX`, `Samples` y
`Freeze/Bounce`.

## Paneles del espacio de trabajo

- `Gestor de Pistas`: pistas, pasos, mute/solo, patrones y variaciones.
- `Master FX`: buses, mezcla global, sidechain, rendimiento y recuperación.
- `Auto DJ`: género, intención, arreglo, evolución y depuración del motor generativo.
- `Live Control`: control externo, medición, diagnóstico, escenas rápidas y atajos.
- `Guia de Estilos`: guías, objetivos, examen y aplicación de estilo.
- `Instrumento`: síntesis, sampler de micrófono, teclado y clip.
- `Theremin`: superficie expresiva continua.
- `Sierra Musical`: instrumento expresivo friccionado.
- `Visualizador`: escena reactiva, medios y pantalla completa.
- `Markov`: generación probabilística de patrones.
- `Lab Sonico`: mapeos abstractos, drone y exploración tímbrica.
- `MIDI`: mapeos, reloj, learn y control externo.
- `Armonia`: acordes, escala, teoría y ayudas armónicas.
- `AI Agent` / `AI Chat`: asistencia creativa y técnica dentro de la sesión.
- `Freeverb`, `Automatizacion`, `Metering`, `Multiband`: efectos, automatización y
  medición.
- `Export`, `Pro MIDI`, `Arrangement`, `Piano Roll`, `Recording`, `Loops`: producción y
  salida.
- `Smart Instrument`, `Drummer AI`, `Amp`, `Pedalboard`: instrumentos y procesamiento
  especializado.

## Menús de flujo

- `Mezcla`: mixer, pistas y máster.
- `Crear`: arrangement, piano roll y AutoDJ.
- `Sonido`: instrumento, theremin, sierra, laboratorio y visuales.
- `Directo`: MIDI, rendimiento, exportación, medición y utilidades.

La regla práctica: si quieres **escuchar** música, entra por `Crear` y `Auto DJ`; si
quieres **corregir** el sonido, por `Mezcla` y `Calidad sonora`; si algo **no
responde**, por `Centro de control` > `Integridad`.

## Atajos de teclado

Los básicos:

| Atajo | Acción |
| --- | --- |
| `Space` | Play / Stop |
| `Ctrl/Cmd+Z` | Deshacer |
| `Ctrl/Cmd+Y` o `Ctrl+Shift+Z` | Rehacer |
| `Shift+P` | Pánico: corta el sonido residual |
| `1` … `5` | Silencia bombo, caja, hi-hat, bajo y palmas |
| `Esc` | Suelta las notas del teclado que se hayan quedado enganchadas |

Escenas y macros:

| Atajo | Acción |
| --- | --- |
| `Shift+A` / `Shift+B` / `Shift+C` | Cargar escena A, B o C |
| `Shift+V` / `Shift+N` | Cargar macro A o B |
| `Shift+Q` / `Shift+W` | Armar macro / reproducir macro |
| `Shift+Z` / `Shift+X` | Macro humanizar / invertir |
| `Shift+T` | Grabación |

Patrones y generación:

| Atajo | Acción |
| --- | --- |
| `Shift+F` | Cambia la forma de canción del AutoDJ |
| `Shift+M` | Mutar patrones |
| `Shift+R` | Reiniciar patrones |
| `Shift+E` | Activar o desactivar la evolución |
| `Shift+G` | Siguiente guía de estilo |
| `Shift+D` | Aplicar drone ritual |
| `Shift+L` / `Shift+H` | Latch del reactor / golpe del reactor |

Navegación:

| Atajo | Acción |
| --- | --- |
| `Alt+1` … `Alt+6` | Enfocar Mixer, Master, Instrumento, Lab, Theremin, Visualizador |
| `Alt+D` | Mostrar u ocultar el centro de control |
| `Alt+P` | Sacar el panel enfocado a una ventana aparte |
| `Alt+Shift+↑` / `Alt+Shift+↓` | Desplegar o plegar las secciones del panel enfocado |
| `Shift+O` / `Shift+I` | Theremin: activar / pantalla completa |
| `Shift+U` | Visualizador a pantalla completa |
| `Ctrl+Shift+D` | Modo depuración |

Cuando tocas con el teclado del ordenador, las teclas de nota tienen prioridad sobre los
atajos, y `Z` y `X` bajan y suben la octava (con el mapa clásico).

Todos estos atajos son **editables** en `Live Control` > `Atajos y ayuda`: se captura
una tecla, se asigna a una acción, y el perfil se puede exportar e importar.
