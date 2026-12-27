#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! RAVERO COMPOSER DE ESCRITORIO: la página del Composer (sin red, con el motor y sus datos dentro)
//! en una ventana, y una salida MIDI de verdad para el DAW. Ver src/midi.rs.
//!
//! `ravero-composer --prueba-midi` abre el puerto virtual y toca una escala a 120 BPM, sin ventana:
//! así se comprueba la salida con `aseqdump -p "Ravero Composer"` o en un DAW.

mod midi;

use midi::{SalidaMidi, DESTINO_VIRTUAL};
use tauri::State;

#[tauri::command]
fn midi_destinos() -> Result<Vec<String>, String> {
    SalidaMidi::destinos()
}

#[tauri::command]
fn midi_abrir(salida: State<SalidaMidi>, destino: String) -> Result<String, String> {
    salida.abrir(&destino)
}

#[tauri::command]
fn midi_enviar(salida: State<SalidaMidi>, eventos: Vec<(Vec<u8>, Option<f64>)>, enviado_en: Option<f64>) -> Result<(), String> {
    salida.enviar(eventos, enviado_en)
}

#[tauri::command]
fn midi_panico(salida: State<SalidaMidi>) -> Result<(), String> {
    salida.panico()
}

fn prueba_midi() {
    let salida = SalidaMidi::nueva();
    match salida.abrir(DESTINO_VIRTUAL) {
        Ok(nombre) => println!("Puerto abierto: {nombre}. Tocando una escala en 3 s…"),
        Err(error) => {
            eprintln!("No se pudo abrir el puerto virtual: {error}");
            std::process::exit(1);
        }
    }
    // Tiempo para que quien escucha (aseqdump, un DAW) se conecte al puerto recién creado.
    std::thread::sleep(std::time::Duration::from_secs(3));
    let escala = [60u8, 62, 64, 65, 67, 69, 71, 72];
    let negra_ms = 500.0;
    let mut eventos = Vec::new();
    for (indice, altura) in escala.iter().enumerate() {
        let inicio = indice as f64 * negra_ms;
        eventos.push((vec![0x90, *altura, 100], Some(inicio)));
        eventos.push((vec![0x80, *altura, 0], Some(inicio + negra_ms * 0.9)));
    }
    salida.enviar(eventos, None).expect("el hilo MIDI sigue vivo");
    std::thread::sleep(std::time::Duration::from_millis((escala.len() as u64) * 500 + 500));
    println!("Escala enviada.");
}

fn main() {
    if std::env::args().any(|argumento| argumento == "--prueba-midi") {
        prueba_midi();
        return;
    }
    tauri::Builder::default()
        .manage(SalidaMidi::nueva())
        .invoke_handler(tauri::generate_handler![midi_destinos, midi_abrir, midi_enviar, midi_panico])
        .run(tauri::generate_context!())
        .expect("error al arrancar Ravero Composer");
}
