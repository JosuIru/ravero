# Ravero adaptativo para Godot 4

Música que sigue lo que pasa en el juego, con las canciones del motor de Ravero. Es el mismo
reproductor que usan los juegos web (`sdk/juego/ravero-adaptativo.js`), en GDScript, y lee **los
mismos ficheros**: las capas `.ogg` y el `estados.json` de cada canción.

> **Aviso:** este script se escribió sin Godot a mano y **no se ha ejecutado nunca**. Está hecho
> contra la documentación de Godot 4.3. Antes de apoyarse en él, móntalo con el ejemplo de abajo y
> escúchalo.

## Qué necesitas

1. **Godot 4.2 o posterior** (usa `AudioStreamOggVorbis.load_from_file` para los `.ogg` sueltos).
2. **Una canción en capas.** Las de los juegos están en la web, en `juego/musica/<n>-<género>/`
   (`estados.json`, `partitura.json` y la carpeta `capas/`). Para hacer otras:
   `node scripts/motor/build-juego.js --niveles=house::7` en el repositorio del motor.
3. Copia esa carpeta dentro de tu proyecto, por ejemplo en `res://musica/house/`, y copia
   `ravero_adaptativo.gd` a `res://addons/ravero/`.

## Ejemplo

```gdscript
extends Node2D

var musica := RaveroAdaptativo.new()

func _ready() -> void:
	add_child(musica)
	musica.cargar("res://musica/house/estados.json")
	musica.compas_nuevo.connect(_al_compas)

func _unhandled_input(evento: InputEvent) -> void:
	if evento.is_action_pressed("ui_accept") and not musica.esta_sonando():
		musica.empezar("calma")          # en web, el audio necesita un gesto del jugador
	if evento.is_action_pressed("ui_right"):
		musica.estado("combate")         # capas y filtro, en el compás siguiente
	if evento.is_action_pressed("ui_left"):
		musica.efecto("barrido")         # en el pulso siguiente

func _al_compas(compas: int) -> void:
	$Etiqueta.text = "compás %d" % (compas + 1)
```

## Lo que hay

| Llamada | Qué hace |
|---|---|
| `cargar(ruta)` | Lee el manifiesto, la partitura y las capas. Devuelve `false` si falta algo. |
| `empezar(estado)` / `parar()` | Arranca todas las capas a la vez (en fase) o las para. |
| `estado(nombre, compases = 1)` | Cambia la mezcla de capas y el filtro en el compás siguiente. |
| `efecto(nombre)` | `barrido`, `subida`, `corte` o `eco`, en el pulso siguiente, durante un compás. |
| `fijar_capa(nombre, nivel)` | Una capa fija (0 a 1) por encima del estado; `null` la suelta. |
| `tiempo_en_bucle()` | `{ segundos, paso, compas }`, descontando la latencia de salida. |
| señales `compas_nuevo`, `pulso_nuevo` | Para mover el juego con la música. |
| `RaveroAdaptativo.cruzar(actual, siguiente, estado)` | Otra canción, sin silencio, en el compás siguiente. |
| `partitura` | Qué pista toca en qué paso del bucle, y por compás la raíz del acorde y la energía. |

## Lo que aún no tiene (y sí tiene la versión web)

- Los efectos `subidon`, `impacto`, `sumergido`, `radio` y `cueva`.
- Notas y golpes propios (`tocarNota`, `tocarGolpe`): en Godot lo natural es un `AudioStreamPlayer`
  con tus propios sonidos, afinados con la `partitura`.
- La cuenta de vueltas del bucle (`vuelta` siempre es 0).
