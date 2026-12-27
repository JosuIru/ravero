#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::{Arc, Mutex};
use std::thread;
use tauri::{AppHandle, Emitter};
use tiny_http::{Server, Response, Method};

const CONTROL_PORT: u16 = 19847;

// Estado compartido para respuestas
struct ControlState {
    last_response: Arc<Mutex<Option<String>>>,
}

// Comando Tauri para recibir respuestas del frontend
#[tauri::command]
fn control_response(state: tauri::State<ControlState>, response: String) {
    if let Ok(mut lock) = state.last_response.lock() {
        *lock = Some(response);
    }
}

// Comando para verificar que el control remoto está activo
#[tauri::command]
fn get_control_port() -> u16 {
    CONTROL_PORT
}

fn start_control_server(app_handle: AppHandle, state: Arc<Mutex<Option<String>>>) {
    thread::spawn(move || {
        let addr = format!("127.0.0.1:{}", CONTROL_PORT);
        let server = match Server::http(&addr) {
            Ok(s) => s,
            Err(e) => {
                eprintln!("[Control] Failed to start server on {}: {}", addr, e);
                return;
            }
        };

        println!("[Control] Server listening on http://{}", addr);
        println!("[Control] Endpoints:");
        println!("  POST /command  - Execute a command (JSON body: {{\"cmd\": \"play\"}})");
        println!("  GET  /status   - Get current status");
        println!("  GET  /help     - List available commands");

        for mut request in server.incoming_requests() {
            let response = match (request.method(), request.url()) {
                // Health check
                (Method::Get, "/") | (Method::Get, "/health") => {
                    Response::from_string(r#"{"status":"ok","app":"neon-grid-mixer"}"#)
                        .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap())
                }

                // Help
                (Method::Get, "/help") => {
                    // SECURITY NOTE: Server only listens on localhost (127.0.0.1)
                    // The "eval" command has been removed for security reasons
                    let help = r#"{
  "commands": [
    {"cmd": "play", "desc": "Start playback"},
    {"cmd": "stop", "desc": "Stop playback"},
    {"cmd": "pause", "desc": "Pause playback"},
    {"cmd": "bpm", "args": {"value": 120}, "desc": "Set BPM"},
    {"cmd": "genre", "args": {"value": "techno"}, "desc": "Set genre"},
    {"cmd": "autoDj", "args": {"enabled": true}, "desc": "Toggle Auto DJ"},
    {"cmd": "intensity", "args": {"value": 0.5}, "desc": "Set Auto DJ intensity (0-1)"},
    {"cmd": "chaos", "args": {"value": 0.3}, "desc": "Set chaos level (0-1)"},
    {"cmd": "mutate", "desc": "Mutate patterns"},
    {"cmd": "fill", "desc": "Add fill"},
    {"cmd": "randomize", "desc": "Randomize patterns"},
    {"cmd": "clear", "desc": "Clear patterns"},
    {"cmd": "mute", "args": {"track": "kick"}, "desc": "Mute a track"},
    {"cmd": "unmute", "args": {"track": "kick"}, "desc": "Unmute a track"},
    {"cmd": "solo", "args": {"track": "kick"}, "desc": "Solo a track"},
    {"cmd": "unsolo", "args": {"track": "kick"}, "desc": "Unsolo a track"},
    {"cmd": "volume", "args": {"value": 0.8}, "desc": "Set master volume (0-1)"},
    {"cmd": "preset", "args": {"name": "lead"}, "desc": "Set instrument preset"},
    {"cmd": "scale", "args": {"value": "minor"}, "desc": "Set scale"},
    {"cmd": "reverb", "args": {"value": 0.3}, "desc": "Set reverb level"},
    {"cmd": "delay", "args": {"value": 0.2}, "desc": "Set delay level"},
    {"cmd": "drive", "args": {"value": 10}, "desc": "Set drive amount"},
    {"cmd": "swing", "args": {"value": 0.1}, "desc": "Set swing (0-1)"},
    {"cmd": "getState", "desc": "Get current app state"},
    {"cmd": "setPattern", "args": {"track": "kick", "pattern": [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0]}, "desc": "Set track pattern"}
  ],
  "security": "This server only accepts connections from localhost (127.0.0.1)",
  "usage": "curl -X POST http://127.0.0.1:19847/command -H 'Content-Type: application/json' -d '{\"cmd\":\"play\"}'",
  "examples": [
    "curl http://127.0.0.1:19847/status",
    "curl -X POST http://127.0.0.1:19847/command -d '{\"cmd\":\"bpm\",\"args\":{\"value\":140}}'",
    "curl -X POST http://127.0.0.1:19847/command -d '{\"cmd\":\"genre\",\"args\":{\"value\":\"house\"}}'",
    "curl -X POST http://127.0.0.1:19847/command -d '{\"cmd\":\"autoDj\",\"args\":{\"enabled\":true}}'"
  ]
}"#;
                    Response::from_string(help)
                        .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap())
                }

                // Get status
                (Method::Get, "/status") => {
                    // Clear previous response
                    if let Ok(mut lock) = state.lock() {
                        *lock = None;
                    }

                    // Request status from frontend
                    let _ = app_handle.emit("control-command", serde_json::json!({
                        "cmd": "getState",
                        "id": "status"
                    }));

                    // Wait for response (max 2 seconds)
                    let mut response_text = r#"{"error":"timeout"}"#.to_string();
                    for _ in 0..40 {
                        thread::sleep(std::time::Duration::from_millis(50));
                        if let Ok(lock) = state.lock() {
                            if let Some(ref resp) = *lock {
                                response_text = resp.clone();
                                break;
                            }
                        }
                    }

                    Response::from_string(response_text)
                        .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap())
                }

                // Execute command
                (Method::Post, "/command") => {
                    let mut body = String::new();
                    if let Err(e) = request.as_reader().read_to_string(&mut body) {
                        Response::from_string(format!(r#"{{"error":"Failed to read body: {}"}}"#, e))
                            .with_status_code(400)
                            .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap())
                    } else {
                        // Parse JSON command
                        match serde_json::from_str::<serde_json::Value>(&body) {
                            Ok(cmd) => {
                                // Clear previous response
                                if let Ok(mut lock) = state.lock() {
                                    *lock = None;
                                }

                                // Send command to frontend
                                let _ = app_handle.emit("control-command", cmd.clone());

                                // Wait for response (max 2 seconds)
                                let mut response_text = r#"{"status":"ok"}"#.to_string();
                                for _ in 0..40 {
                                    thread::sleep(std::time::Duration::from_millis(50));
                                    if let Ok(lock) = state.lock() {
                                        if let Some(ref resp) = *lock {
                                            response_text = resp.clone();
                                            break;
                                        }
                                    }
                                }

                                Response::from_string(response_text)
                                    .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap())
                            }
                            Err(e) => {
                                Response::from_string(format!(r#"{{"error":"Invalid JSON: {}"}}"#, e))
                                    .with_status_code(400)
                                    .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap())
                            }
                        }
                    }
                }

                // 404 for everything else
                _ => {
                    Response::from_string(r#"{"error":"Not found. Try GET /help"}"#)
                        .with_status_code(404)
                        .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap())
                }
            };

            let _ = request.respond(response);
        }
    });
}

fn main() {
    let control_state = Arc::new(Mutex::new(None::<String>));
    let state_for_tauri = control_state.clone();

    tauri::Builder::default()
        .manage(ControlState {
            last_response: state_for_tauri,
        })
        .invoke_handler(tauri::generate_handler![control_response, get_control_port])
        .setup(move |app| {
            let app_handle = app.handle().clone();
            start_control_server(app_handle, control_state.clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
