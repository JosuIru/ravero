## RAVERO ADAPTATIVO PARA GODOT 4 — música que sigue lo que pasa en el juego.
##
## Lo mismo que `sdk/juego/ravero-adaptativo.js` (el de los juegos web), con los MISMOS ficheros:
## las capas .ogg y el estados.json que escribe `scripts/motor/build-juego.js`. Cada capa suena en
## su AudioStreamPlayer, todas a la vez y en fase, por un bus propio con un filtro de paso bajo y
## un eco. El juego no corta la música: cambia qué capas suenan y cuánto se abre el filtro, dispara
## efectos a tiempo con el pulso, y lee el reloj de la canción para mover cosas con ella.
##
##   var musica := RaveroAdaptativo.new()
##   add_child(musica)
##   musica.cargar("res://musica/1-synthwave/estados.json")
##   musica.empezar("calma")
##   musica.estado("combate")              # capas y filtro, en el compás siguiente
##   musica.efecto("barrido")              # barrido | subida | corte | eco, en el pulso siguiente
##   musica.fijar_capa("melodia", 0.0)     # una capa fija por encima del estado (null la suelta)
##   var reloj := musica.tiempo_en_bucle() # { segundos, paso, vuelta, compas }
##   musica.compas_nuevo.connect(func(compas): print("compás ", compas))
##
## Probado solo por lectura contra la documentación de Godot 4.3 (la sesión que lo escribió no tenía
## Godot): antes de apoyarse en él, abrir el proyecto de ejemplo del README y oírlo.
class_name RaveroAdaptativo
extends Node

signal compas_nuevo(compas: int)
signal pulso_nuevo(pulso: int)

const FILTRO_ABIERTO := 18000.0
const NOMBRE_DEL_BUS := "RaveroMusica"
const EFECTOS := ["barrido", "subida", "corte", "eco"]

var manifiesto: Dictionary = {}
var partitura: Dictionary = {}
var estado_actual: String = ""
var tempo: float = 120.0
var segundos_por_pulso: float = 0.5
var segundos_por_compas: float = 2.0
var segundos_del_bucle: float = 32.0

var _capas: Dictionary = {}            # nombre → AudioStreamPlayer
var _capas_fijas: Dictionary = {}      # nombre → nivel (0..1), por encima del estado
var _bus: int = -1
var _filtro: AudioEffectLowPassFilter
var _eco: AudioEffectDelay
var _sonando := false
var _ultimo_compas := -1
var _ultimo_pulso := -1


## Lee el manifiesto y sus capas. Las rutas de las capas son relativas al manifiesto.
func cargar(ruta_del_manifiesto: String) -> bool:
	var texto := FileAccess.get_file_as_string(ruta_del_manifiesto)
	var datos = JSON.parse_string(texto)
	if typeof(datos) != TYPE_DICTIONARY:
		push_error("Ravero: no se pudo leer %s" % ruta_del_manifiesto)
		return false
	manifiesto = datos
	tempo = float(manifiesto.get("tempo", 120))
	segundos_por_pulso = 60.0 / tempo
	segundos_por_compas = segundos_por_pulso * 4.0
	segundos_del_bucle = float(manifiesto.get("compasesDelBucle", 16)) * segundos_por_compas
	var carpeta := ruta_del_manifiesto.get_base_dir()
	if manifiesto.has("partitura"):
		var partitura_leida = JSON.parse_string(FileAccess.get_file_as_string(carpeta.path_join(manifiesto["partitura"])))
		if typeof(partitura_leida) == TYPE_DICTIONARY:
			partitura = partitura_leida
	_montar_bus()
	for nombre in manifiesto["capas"].keys():
		var flujo := _cargar_ogg(carpeta.path_join(manifiesto["capas"][nombre]))
		if flujo == null:
			push_error("Ravero: no se pudo cargar la capa %s" % nombre)
			return false
		flujo.loop = true
		var reproductor := AudioStreamPlayer.new()
		reproductor.stream = flujo
		reproductor.bus = NOMBRE_DEL_BUS
		reproductor.volume_db = -80.0
		add_child(reproductor)
		_capas[nombre] = reproductor
	return true


## Un .ogg importado (res://) se carga como recurso; uno suelto (user:// o ruta del disco), leyéndolo.
func _cargar_ogg(ruta: String) -> AudioStreamOggVorbis:
	if ruta.begins_with("res://"):
		return load(ruta) as AudioStreamOggVorbis
	return AudioStreamOggVorbis.load_from_file(ruta)


func _montar_bus() -> void:
	_bus = AudioServer.get_bus_index(NOMBRE_DEL_BUS)
	if _bus == -1:
		AudioServer.add_bus()
		_bus = AudioServer.get_bus_count() - 1
		AudioServer.set_bus_name(_bus, NOMBRE_DEL_BUS)
		AudioServer.set_bus_send(_bus, "Master")
		_filtro = AudioEffectLowPassFilter.new()
		_filtro.cutoff_hz = FILTRO_ABIERTO
		AudioServer.add_bus_effect(_bus, _filtro)
		_eco = AudioEffectDelay.new()
		_eco.dry = 1.0
		_eco.tap1_active = true
		_eco.tap1_delay_ms = segundos_por_pulso * 750.0     # corchea con puntillo: el eco de pista
		_eco.tap1_level_db = -80.0
		_eco.tap2_active = false
		_eco.feedback_active = true
		_eco.feedback_delay_ms = segundos_por_pulso * 750.0
		_eco.feedback_level_db = -80.0
		AudioServer.add_bus_effect(_bus, _eco)
	else:
		_filtro = AudioServer.get_bus_effect(_bus, 0) as AudioEffectLowPassFilter
		_eco = AudioServer.get_bus_effect(_bus, 1) as AudioEffectDelay


## Todas las capas a la vez, en el mismo fotograma: suenan en fase porque duran lo mismo.
func empezar(estado_inicial: String = "") -> void:
	if _sonando:
		return
	for reproductor in _capas.values():
		reproductor.play()
	_sonando = true
	var inicial: String = estado_inicial if estado_inicial != "" else str(manifiesto["estados"].keys()[0])
	_aplicar_estado(inicial, 0.0, 0.4)


func parar() -> void:
	for reproductor in _capas.values():
		reproductor.stop()
	_sonando = false
	estado_actual = ""


func esta_sonando() -> bool:
	return _sonando


## Dónde está la música, en segundos del bucle, contando lo que tarda en OÍRSE (salida del sistema).
func tiempo_en_bucle() -> Dictionary:
	if not _sonando or _capas.is_empty():
		return {"segundos": 0.0, "paso": 0, "vuelta": 0, "compas": 0}
	var reproductor: AudioStreamPlayer = _capas.values()[0]
	var posicion := reproductor.get_playback_position() + AudioServer.get_time_since_last_mix() - AudioServer.get_output_latency()
	posicion = fposmod(posicion, segundos_del_bucle)
	var paso := int(posicion / (segundos_por_pulso / 4.0))
	return {"segundos": posicion, "paso": paso, "vuelta": 0, "compas": int(paso / 16)}


## Cuánto falta para el siguiente compás (o pulso): los cambios caen a tiempo.
func _hasta_el_siguiente(unidad: float) -> float:
	var segundos: float = tiempo_en_bucle()["segundos"]
	var resto := fposmod(segundos, unidad)
	return 0.0 if resto < 0.001 else unidad - resto


## Otro estado: capas y filtro, empezando en el compás siguiente y fundiendo durante `compases`.
func estado(nombre: String, compases: float = 1.0) -> void:
	if not _sonando or nombre == estado_actual:
		return
	_aplicar_estado(nombre, _hasta_el_siguiente(segundos_por_compas), compases * segundos_por_compas)


func _nivel_de_capa(nombre: String, capas_del_estado: Dictionary) -> float:
	if _capas_fijas.has(nombre):
		return _capas_fijas[nombre]
	return float(capas_del_estado.get(nombre, 0.0))


func _datos_del_estado(nombre: String) -> Dictionary:
	var estado_leido: Dictionary = manifiesto["estados"].get(nombre, {})
	if estado_leido.has("capas"):
		return estado_leido
	return {"capas": estado_leido, "filtro": FILTRO_ABIERTO}   # formato viejo: solo capas


func _aplicar_estado(nombre: String, espera: float, fundido: float) -> void:
	var datos := _datos_del_estado(nombre)
	var tween := create_tween().set_parallel(true)
	for capa in _capas.keys():
		var destino := linear_to_db(maxf(0.0001, _nivel_de_capa(capa, datos["capas"])))
		tween.tween_property(_capas[capa], "volume_db", destino, maxf(0.01, fundido)).set_delay(espera)
	tween.tween_method(_poner_corte, _filtro.cutoff_hz, float(datos.get("filtro", FILTRO_ABIERTO)), maxf(0.01, fundido)).set_delay(espera).set_trans(Tween.TRANS_EXPO)
	estado_actual = nombre


func _poner_corte(hercios: float) -> void:
	_filtro.cutoff_hz = hercios


func _poner_eco(entrada_db: float, realimentacion_db: float) -> void:
	_eco.tap1_level_db = entrada_db
	_eco.feedback_level_db = realimentacion_db


## Una capa fija por encima del estado (0..1); con null vuelve a mandar el estado.
func fijar_capa(nombre: String, nivel = null) -> void:
	if nivel == null:
		_capas_fijas.erase(nombre)
	else:
		_capas_fijas[nombre] = clampf(float(nivel), 0.0, 1.0)
	if not _capas.has(nombre) or estado_actual == "":
		return
	var datos := _datos_del_estado(estado_actual)
	create_tween().tween_property(_capas[nombre], "volume_db", linear_to_db(maxf(0.0001, _nivel_de_capa(nombre, datos["capas"]))), 0.08)


## Un efecto que entra en el pulso siguiente y dura un compás; al acabar, todo vuelve al estado.
func efecto(nombre: String) -> void:
	if not _sonando:
		return
	var espera := _hasta_el_siguiente(segundos_por_pulso)
	var datos := _datos_del_estado(estado_actual)
	var corte_del_estado := float(datos.get("filtro", FILTRO_ABIERTO))
	var tween := create_tween()
	tween.tween_interval(espera)
	match nombre:
		"barrido":
			# Cierra hasta el fondo y abre del todo en un compás: el «whoosh» de pista.
			tween.tween_method(_poner_corte, _filtro.cutoff_hz, 250.0, segundos_por_pulso).set_trans(Tween.TRANS_EXPO)
			tween.tween_method(_poner_corte, 250.0, FILTRO_ABIERTO, segundos_por_compas - segundos_por_pulso * 1.5).set_trans(Tween.TRANS_EXPO)
			tween.tween_method(_poner_corte, FILTRO_ABIERTO, corte_del_estado, segundos_por_pulso * 1.5).set_trans(Tween.TRANS_EXPO)
		"subida":
			# Todas las capas y el filtro abierto durante un compás, y vuelta al estado. Cada capa en
			# su propio tween (en un tween, `parallel()` solo junta el paso siguiente, no todos).
			for capa in _capas.keys():
				var de_la_capa := create_tween()
				de_la_capa.tween_interval(espera)
				de_la_capa.tween_property(_capas[capa], "volume_db", 0.0, segundos_por_pulso)
				de_la_capa.tween_interval(segundos_por_compas - segundos_por_pulso * 1.5)
				de_la_capa.tween_property(_capas[capa], "volume_db", linear_to_db(maxf(0.0001, _nivel_de_capa(capa, datos["capas"]))), segundos_por_pulso * 1.5)
			tween.tween_method(_poner_corte, _filtro.cutoff_hz, FILTRO_ABIERTO, segundos_por_pulso).set_trans(Tween.TRANS_EXPO)
			tween.tween_interval(segundos_por_compas - segundos_por_pulso * 1.5)
			tween.tween_method(_poner_corte, FILTRO_ABIERTO, corte_del_estado, segundos_por_pulso * 1.5).set_trans(Tween.TRANS_EXPO)
		"corte":
			# Semicorcheas encendido/apagado durante un compás: la música se entrecorta a tiempo.
			var semicorchea := segundos_por_pulso / 4.0
			for paso in range(16):
				tween.tween_callback(AudioServer.set_bus_mute.bind(_bus, paso % 2 == 1))
				tween.tween_interval(semicorchea)
			tween.tween_callback(AudioServer.set_bus_mute.bind(_bus, false))
		"eco":
			# Lanza un pulso al eco y deja que se repita.
			tween.tween_callback(_poner_eco.bind(-3.0, -7.0))
			tween.tween_interval(segundos_por_pulso)
			tween.tween_callback(_poner_eco.bind(-80.0, -7.0))
			tween.tween_interval(segundos_por_compas * 2.0)
			tween.tween_callback(_poner_eco.bind(-80.0, -80.0))
		_:
			push_error("Ravero: efecto desconocido %s (hay: %s)" % [nombre, ", ".join(EFECTOS)])


## Emite `compas_nuevo` y `pulso_nuevo`: para mover el juego con la música sin preguntar cada fotograma.
func _process(_delta: float) -> void:
	if not _sonando:
		return
	var reloj := tiempo_en_bucle()
	var pulso := int(reloj["segundos"] / segundos_por_pulso)
	if pulso != _ultimo_pulso:
		_ultimo_pulso = pulso
		pulso_nuevo.emit(pulso)
	if reloj["compas"] != _ultimo_compas:
		_ultimo_compas = reloj["compas"]
		compas_nuevo.emit(_ultimo_compas)


## Otra canción sin silencio: la nueva entra en el compás siguiente y se funden durante un compás.
static func cruzar(actual: RaveroAdaptativo, siguiente: RaveroAdaptativo, estado_inicial: String = "") -> void:
	var espera := actual._hasta_el_siguiente(actual.segundos_por_compas) if actual.esta_sonando() else 0.0
	var fundido := actual.segundos_por_compas
	var tween := actual.create_tween()
	tween.tween_interval(espera)
	tween.tween_callback(func():
		siguiente.empezar(estado_inicial if estado_inicial != "" else actual.estado_actual)
		for reproductor in actual._capas.values():
			actual.create_tween().tween_property(reproductor, "volume_db", -80.0, fundido)
	)
	tween.tween_interval(fundido)
	tween.tween_callback(actual.parar)
