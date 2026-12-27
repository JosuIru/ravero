//! SALIDA MIDI DE RAVERO COMPOSER DE ESCRITORIO.
//!
//! La página compone y manda los eventos por lotes, cada uno con su retardo en milisegundos. Aquí
//! un hilo con su propio reloj los guarda en una cola ordenada y los dispara en su instante: los
//! temporizadores de JavaScript bailan varios milisegundos y el viaje de la página a Rust también,
//! así que el pulso no puede depender de ellos.
//!
//! En Linux y macOS se abre un puerto VIRTUAL llamado «Ravero Composer» que cualquier DAW ve como un
//! teclado más. Windows no tiene puertos virtuales propios: se conecta a uno existente (loopMIDI).

use std::cmp::Reverse;
use std::collections::BinaryHeap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use midir::{MidiOutput, MidiOutputConnection};

pub const NOMBRE_DEL_PUERTO: &str = "Ravero Composer";
pub const DESTINO_VIRTUAL: &str = "virtual";

enum Orden {
    Conectar(MidiOutputConnection),
    Enviar(Vec<(Instant, Vec<u8>)>),
    Panico,
}

/// Un evento pendiente. El número de orden desempata dos eventos en el mismo instante, para que
/// salgan en el orden en que llegaron (un note off antes que el note on siguiente).
type Pendiente = Reverse<(Instant, u64, Vec<u8>)>;

/// El viaje de un lote de la página a Rust tarda lo que tarde (serializar, el puente, un tirón del
/// WebView): se descuenta de los retardos para que el lote caiga donde la página lo pidió. Con tope,
/// por si los dos relojes no coinciden (un ajuste de hora a media canción).
const VIAJE_MAXIMO_MS: f64 = 250.0;

pub struct SalidaMidi {
    ordenes: Sender<Orden>,
    /// El destino con conexión viva: pedir otra vez el mismo NO recrea el puerto (ver `abrir`).
    destino_abierto: Mutex<Option<String>>,
    /// El hilo lo levanta cuando un envío falla: el puerto ya no está.
    envio_fallido: Arc<AtomicBool>,
}

impl SalidaMidi {
    pub fn nueva() -> Self {
        let (ordenes, recibidas) = channel::<Orden>();
        let envio_fallido = Arc::new(AtomicBool::new(false));
        let envio_fallido_en_el_hilo = Arc::clone(&envio_fallido);
        thread::spawn(move || {
            let mut conexion: Option<MidiOutputConnection> = None;
            let mut cola: BinaryHeap<Pendiente> = BinaryHeap::new();
            let mut numero_de_orden: u64 = 0;
            loop {
                let espera = cola
                    .peek()
                    .map(|Reverse((cuando, _, _))| cuando.saturating_duration_since(Instant::now()))
                    .unwrap_or(Duration::from_secs(3600));
                match recibidas.recv_timeout(espera) {
                    Ok(Orden::Conectar(nueva)) => {
                        if let Some(mut anterior) = conexion.take() {
                            silenciar(&mut anterior);
                        }
                        cola.clear();
                        conexion = Some(nueva);
                    }
                    Ok(Orden::Enviar(eventos)) => {
                        for (cuando, datos) in eventos {
                            numero_de_orden += 1;
                            cola.push(Reverse((cuando, numero_de_orden, datos)));
                        }
                    }
                    Ok(Orden::Panico) => {
                        cola.clear();
                        if let Some(activa) = conexion.as_mut() {
                            silenciar(activa);
                        }
                    }
                    Err(RecvTimeoutError::Timeout) => {}
                    Err(RecvTimeoutError::Disconnected) => break,
                }
                let ahora = Instant::now();
                while let Some(Reverse((cuando, _, _))) = cola.peek() {
                    if *cuando > ahora {
                        break;
                    }
                    let Reverse((_, _, datos)) = cola.pop().expect("la cola tenía un evento");
                    if let Some(activa) = conexion.as_mut() {
                        // Un puerto que desaparece (se cierra el DAW, loopMIDI, se desenchufa la
                        // interfaz) se nota aquí: sin esto la página seguía diciendo «Enviado entero».
                        if activa.send(&datos).is_err() {
                            envio_fallido_en_el_hilo.store(true, Ordering::Relaxed);
                        }
                    }
                }
            }
        });
        SalidaMidi { ordenes, destino_abierto: Mutex::new(None), envio_fallido }
    }

    /// Los destinos posibles: el puerto virtual (fuera de Windows) y los puertos que ya existen.
    pub fn destinos() -> Result<Vec<String>, String> {
        let salida = MidiOutput::new(NOMBRE_DEL_PUERTO).map_err(|error| error.to_string())?;
        let mut destinos = Vec::new();
        if cfg!(unix) {
            destinos.push(DESTINO_VIRTUAL.to_string());
        }
        for puerto in salida.ports() {
            if let Ok(nombre) = salida.port_name(&puerto) {
                if !nombre.contains(NOMBRE_DEL_PUERTO) {
                    destinos.push(nombre);
                }
            }
        }
        Ok(destinos)
    }

    pub fn abrir(&self, destino: &str) -> Result<String, String> {
        let nombre_visible = if destino == DESTINO_VIRTUAL { NOMBRE_DEL_PUERTO.to_string() } else { destino.to_string() };
        let salida = MidiOutput::new(NOMBRE_DEL_PUERTO).map_err(|error| error.to_string())?;
        // EL MISMO DESTINO NO SE VUELVE A ABRIR. La página se recarga con cada canción y vuelve a
        // pedir su puerto: recrear el virtual le cambia el número de cliente en ALSA y el DAW pierde
        // la conexión hasta reconectar a mano. Basta con vaciar la cola y callar lo que sonara.
        let mut destino_abierto = self.destino_abierto.lock().map_err(|error| error.to_string())?;
        let sigue_ahi = destino == DESTINO_VIRTUAL
            || salida.ports().iter().any(|puerto| salida.port_name(puerto).map(|nombre| nombre == destino).unwrap_or(false));
        if destino_abierto.as_deref() == Some(destino) && sigue_ahi && !self.envio_fallido.load(Ordering::Relaxed) {
            self.ordenes.send(Orden::Panico).map_err(|error| error.to_string())?;
            return Ok(nombre_visible);
        }
        *destino_abierto = None;
        let conexion = if destino == DESTINO_VIRTUAL {
            abrir_virtual(salida)?
        } else {
            let puerto = salida
                .ports()
                .into_iter()
                .find(|puerto| salida.port_name(puerto).map(|nombre| nombre == destino).unwrap_or(false))
                .ok_or_else(|| format!("No hay ningún puerto MIDI llamado «{destino}»"))?;
            salida.connect(&puerto, NOMBRE_DEL_PUERTO).map_err(|error| error.to_string())?
        };
        self.ordenes.send(Orden::Conectar(conexion)).map_err(|error| error.to_string())?;
        self.envio_fallido.store(false, Ordering::Relaxed);
        *destino_abierto = Some(destino.to_string());
        Ok(nombre_visible)
    }

    /// Cada evento llega con su retardo en milisegundos desde que la página armó el lote
    /// (`enviado_en_ms`, reloj de pared). Sin esa marca, desde ahora.
    pub fn enviar(&self, eventos: Vec<(Vec<u8>, Option<f64>)>, enviado_en_ms: Option<f64>) -> Result<(), String> {
        if self.envio_fallido.load(Ordering::Relaxed) {
            if let Ok(mut destino_abierto) = self.destino_abierto.lock() {
                *destino_abierto = None; // el siguiente `abrir` lo intenta de nuevo
            }
            return Err("el puerto MIDI ha dejado de responder: vuelve a elegirlo".to_string());
        }
        let ahora = Instant::now();
        let viaje_ms = viaje_del_lote_ms(enviado_en_ms);
        let programados = eventos
            .into_iter()
            .filter(|(datos, _)| mensaje_valido(datos))
            .map(|(datos, retardo_ms)| {
                let retardo = retardo_ms.filter(|ms| ms.is_finite()).unwrap_or(0.0);
                (ahora + Duration::from_micros(((retardo - viaje_ms).max(0.0) * 1000.0) as u64), datos)
            })
            .collect();
        self.ordenes.send(Orden::Enviar(programados)).map_err(|error| error.to_string())
    }

    pub fn panico(&self) -> Result<(), String> {
        self.ordenes.send(Orden::Panico).map_err(|error| error.to_string())
    }
}

/// Cuánto tardó el lote en llegar desde la página, acotado a [0, VIAJE_MAXIMO_MS].
fn viaje_del_lote_ms(enviado_en_ms: Option<f64>) -> f64 {
    let Some(enviado_en) = enviado_en_ms.filter(|ms| ms.is_finite()) else { return 0.0 };
    let Ok(desde_la_epoca) = SystemTime::now().duration_since(UNIX_EPOCH) else { return 0.0 };
    (desde_la_epoca.as_secs_f64() * 1000.0 - enviado_en).clamp(0.0, VIAJE_MAXIMO_MS)
}

/// Mensajes de canal de uno a tres bytes que empiezan por un byte de estado: lo que manda el
/// Composer. Lo demás (vacío, sin estado, kilométrico) no llega al puerto.
fn mensaje_valido(datos: &[u8]) -> bool {
    matches!(datos.len(), 1..=3) && datos[0] >= 0x80 && datos[1..].iter().all(|byte| *byte < 0x80)
}

/// All notes off y all sound off en los 16 canales: nada se queda colgado al parar o cambiar de puerto.
fn silenciar(conexion: &mut MidiOutputConnection) {
    for canal in 0u8..16 {
        let _ = conexion.send(&[0xB0 | canal, 123, 0]);
        let _ = conexion.send(&[0xB0 | canal, 120, 0]);
    }
}

#[cfg(unix)]
fn abrir_virtual(salida: MidiOutput) -> Result<MidiOutputConnection, String> {
    use midir::os::unix::VirtualOutput;
    salida.create_virtual(NOMBRE_DEL_PUERTO).map_err(|error| error.to_string())
}

#[cfg(not(unix))]
fn abrir_virtual(_salida: MidiOutput) -> Result<MidiOutputConnection, String> {
    Err("Windows no tiene puertos MIDI virtuales propios: instala loopMIDI y elige su puerto.".to_string())
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn solo_pasan_mensajes_de_canal_bien_formados() {
        assert!(mensaje_valido(&[0x90, 60, 100]));
        assert!(mensaje_valido(&[0xC0, 5]));
        assert!(!mensaje_valido(&[]));
        assert!(!mensaje_valido(&[60, 100]));
        assert!(!mensaje_valido(&[0x90, 200, 100]));
        assert!(!mensaje_valido(&[0x90, 60, 100, 0]));
    }

    #[test]
    fn el_viaje_del_lote_se_acota() {
        let ahora_ms = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs_f64() * 1000.0;
        assert_eq!(viaje_del_lote_ms(None), 0.0);
        assert_eq!(viaje_del_lote_ms(Some(f64::NAN)), 0.0);
        assert_eq!(viaje_del_lote_ms(Some(ahora_ms + 5000.0)), 0.0);
        assert_eq!(viaje_del_lote_ms(Some(ahora_ms - 5000.0)), VIAJE_MAXIMO_MS);
        let viaje = viaje_del_lote_ms(Some(ahora_ms - 40.0));
        assert!((40.0..60.0).contains(&viaje), "viaje {viaje}");
    }

    /// El puerto virtual tal como lo ve otro cliente de ALSA: su nombre lleva «cliente:puerto».
    #[cfg(target_os = "linux")]
    fn puerto_virtual_visto_desde_fuera() -> Option<String> {
        let entrada = midir::MidiInput::new("prueba de Ravero Composer").ok()?;
        entrada.ports().iter().filter_map(|puerto| entrada.port_name(puerto).ok()).find(|nombre| nombre.contains(NOMBRE_DEL_PUERTO))
    }

    #[test]
    #[cfg(target_os = "linux")]
    fn pedir_otra_vez_el_mismo_destino_no_recrea_el_puerto() {
        let salida = SalidaMidi::nueva();
        if salida.abrir(DESTINO_VIRTUAL).is_err() {
            return; // sin secuenciador ALSA (un contenedor): no hay nada que probar
        }
        thread::sleep(Duration::from_millis(200));
        let antes = puerto_virtual_visto_desde_fuera().expect("el puerto virtual existe");
        salida.abrir(DESTINO_VIRTUAL).expect("se puede pedir otra vez");
        thread::sleep(Duration::from_millis(200));
        let despues = puerto_virtual_visto_desde_fuera().expect("el puerto virtual sigue ahí");
        assert_eq!(antes, despues, "el DAW perdería la conexión si cambiara el número de cliente");
        salida.enviar(vec![(vec![0x90, 60, 100], Some(0.0)), (vec![], None), (vec![0x80, 60, 0], Some(f64::NAN))], None).expect("el lote entra aunque traiga basura");
    }
}
