#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai;
mod config;

use config::{Config, HistoryEntry, Settings};
use std::sync::Mutex;
use tauri::{Emitter, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::GlobalShortcutExt;
use tauri_plugin_global_shortcut::{Code, Modifiers, ShortcutState};

struct AppState {
    config: Mutex<Config>,
}

fn crash_log_path() -> Option<std::path::PathBuf> {
    let base = std::env::var_os("APPDATA")
        .map(std::path::PathBuf::from)
        .or_else(|| dirs_home_fallback())?;
    let dir = base.join("com.shaorou459.quickai");
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join("quickai.log"))
}

fn dirs_home_fallback() -> Option<std::path::PathBuf> {
    std::env::var_os("HOME").map(std::path::PathBuf::from)
}

fn append_crash_log(msg: &str) {
    if let Some(path) = crash_log_path() {
        use std::io::Write;
        if let Ok(mut f) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(path)
        {
            let time = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let _ = writeln!(f, "[{time}] {msg}");
        }
    }
}

fn provider_config(provider: &str) -> Option<ai::ProviderConfig> {
    match provider {
        "openai" => Some(ai::ProviderConfig {
            name: "OpenAI",
            default_base_url: "https://api.openai.com/v1",
            default_model: "gpt-4o",
        }),
        "anthropic" => Some(ai::ProviderConfig {
            name: "Anthropic Claude",
            default_base_url: "https://api.anthropic.com/v1",
            default_model: "claude-3-5-sonnet-20241022",
        }),
        "google" => Some(ai::ProviderConfig {
            name: "Google Gemini",
            default_base_url: "https://generativelanguage.googleapis.com/v1beta",
            default_model: "gemini-1.5-pro",
        }),
        _ => None,
    }
}

#[tauri::command]
fn get_settings(state: tauri::State<AppState>) -> Settings {
    log::info!("get_settings called");
    state.config.lock().unwrap().load_settings()
}

#[tauri::command]
fn save_settings(state: tauri::State<AppState>, settings: Settings) -> Result<(), String> {
    log::info!(
        "save_settings called: provider={} model={:?} key_len={} custom_prompts={}",
        settings.provider,
        settings.model,
        settings.api_key.len(),
        settings.custom_prompts.len()
    );
    let result = state.config.lock().unwrap().save_settings(&settings);
    match &result {
        Ok(_) => log::info!("save_settings: written to disk"),
        Err(e) => log::error!("save_settings failed: {e}"),
    }
    result
}

#[tauri::command]
fn frontend_log(level: String, message: String) {
    match level.as_str() {
        "error" => log::error!("[frontend] {message}"),
        "warn" => log::warn!("[frontend] {message}"),
        _ => log::info!("[frontend] {message}"),
    }
    append_crash_log(&format!("[frontend:{level}] {message}"));
}

#[tauri::command]
fn get_history(state: tauri::State<AppState>) -> Vec<HistoryEntry> {
    state.config.lock().unwrap().load_history()
}

#[tauri::command]
fn clear_history(state: tauri::State<AppState>) {
    state.config.lock().unwrap().clear_history();
}

#[tauri::command]
async fn run_command(
    state: tauri::State<'_, AppState>,
    command_id: String,
    text: String,
    custom_instructions: Option<String>,
) -> Result<String, String> {
    log::info!("run_command: command={command_id} text_len={}", text.len());
    let settings = state.config.lock().unwrap().load_settings();
    log::info!("run_command: provider={}", settings.provider);

    let provider_cfg = match provider_config(&settings.provider) {
        Some(c) => c,
        None => {
            return Err("❌ Invalid Provider\n\nUnknown AI provider selected.\n→ Go to Settings and choose a valid provider".into())
        }
    };

    let selected_text = text.clone();
    let req = ai::AiRequest {
        provider: settings.provider.clone(),
        base_url: settings
            .base_url
            .clone()
            .unwrap_or_else(|| provider_cfg.default_base_url.into()),
        api_key: settings.api_key.clone(),
        model: settings
            .model
            .clone()
            .unwrap_or_else(|| provider_cfg.default_model.into()),
        command_id: command_id.clone(),
        text,
        custom_instructions,
        custom_prompts: settings.custom_prompts.clone(),
    };

    let model = req.model.clone();
    let (result, command_title, provider_name) = ai::run_command(req).await?;

    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let entry = HistoryEntry {
        id: timestamp.to_string(),
        command: command_id,
        command_title,
        input: selected_text,
        output: result.clone(),
        model,
        provider: provider_name,
        timestamp,
    };

    state.config.lock().unwrap().add_history(entry);

    Ok(result)
}

#[tauri::command]
async fn test_connection(
    provider: String,
    base_url: Option<String>,
    api_key: String,
    model: Option<String>,
) -> Result<String, String> {
    let cfg = match provider_config(&provider) {
        Some(c) => c,
        None => return Err("Unknown provider".into()),
    };
    ai::test_connection(
        provider,
        base_url.unwrap_or_else(|| cfg.default_base_url.into()),
        api_key,
        model.unwrap_or_else(|| cfg.default_model.into()),
    )
    .await
}

#[tauri::command]
fn write_clipboard(app: tauri::AppHandle, text: String) -> Result<(), String> {
    app.clipboard().write_text(&text).map_err(|e| e.to_string())
}

fn capture_selection(app: &tauri::AppHandle) -> Option<String> {
    use enigo::{Direction, Key, Keyboard};

    log::info!("capture_selection: start");
    let saved = app.clipboard().read_text().ok().unwrap_or_default();
    log::info!("capture_selection: saved_clipboard_len={}", saved.len());

    let mut enigo = match enigo::Enigo::new(&enigo::Settings::default()) {
        Ok(e) => e,
        Err(e) => {
            log::error!("capture_selection: enigo init failed: {e}");
            return None;
        }
    };
    if let Err(e) = enigo.key(Key::Control, Direction::Press) {
        log::error!("capture_selection: ctrl press failed: {e}");
        return None;
    }
    if let Err(e) = enigo.key(Key::Unicode('c'), Direction::Click) {
        log::error!("capture_selection: c click failed: {e}");
        return None;
    }
    if let Err(e) = enigo.key(Key::Control, Direction::Release) {
        log::error!("capture_selection: ctrl release failed: {e}");
        return None;
    }
    log::info!("capture_selection: sent ctrl+c");

    std::thread::sleep(std::time::Duration::from_millis(120));
    let selected = app.clipboard().read_text().ok().unwrap_or_default();

    if !saved.is_empty() {
        let _ = app.clipboard().write_text(&saved);
    }
    log::info!("capture_selection: captured_len={}", selected.len());
    Some(selected)
}

fn main() {
    std::panic::set_hook(Box::new(|info| {
        let msg = format!("PANIC: {info}");
        append_crash_log(&msg);
        log::error!("{msg}");
    }));
    append_crash_log("QuickAI starting");

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            log::info!("second instance launched; focusing existing window");
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_log::Builder::new()
            .level(log::LevelFilter::Info)
            .targets([
                tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
                tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Folder {
                    path: crash_log_path()
                        .map(|p| p.parent().map(|d| d.to_path_buf()).unwrap_or_default())
                        .unwrap_or_default(),
                    file_name: Some("quickai".into()),
                }),
            ])
            .build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            let config_dir = app
                .path()
                .app_config_dir()
                .expect("failed to resolve app config dir");
            log::info!("setup: config_dir={}", config_dir.display());
            app.manage(AppState {
                config: Mutex::new(Config::new(config_dir)),
            });

            let shortcut = tauri_plugin_global_shortcut::Shortcut::new(
                Some(Modifiers::CONTROL | Modifiers::SHIFT),
                Code::Space,
            );
            if let Err(e) =
                app.handle().plugin(tauri_plugin_global_shortcut::Builder::new().build())
            {
                log::error!("global shortcut plugin init failed: {e}");
                append_crash_log(&format!("global shortcut plugin init failed: {e}"));
            } else {
                let gs = app.global_shortcut();
                let register = |gs: &tauri_plugin_global_shortcut::GlobalShortcut<tauri::Wry>| -> Result<(), String> {
                    gs.on_shortcut(shortcut, |app, _shortcut, event| {
                        if event.state == ShortcutState::Pressed {
                            log::info!("hotkey pressed");
                            if let Some(window) = app.get_webview_window("main") {
                                let selected = capture_selection(app).unwrap_or_default();
                                let _ = window.show();
                                let _ = window.set_focus();
                                if let Err(e) = window.emit("quickai-activated", &selected) {
                                    log::error!("emit quickai-activated failed: {e}");
                                }
                            } else {
                                log::error!("hotkey: main window not found");
                            }
                        }
                    })
                    .map_err(|e| e.to_string())
                };
                match register(&gs) {
                    Ok(_) => log::info!("global shortcut Ctrl+Shift+Space registered"),
                    Err(e) => {
                        log::error!("global shortcut registration failed: {e}");
                        append_crash_log(&format!("global shortcut registration failed: {e}"));
                        if let Err(e) = gs.unregister_all() {
                            log::error!("unregister_all failed: {e}");
                        } else {
                            match register(&gs) {
                                Ok(_) => log::info!("global shortcut registered after cleanup"),
                                Err(e2) => {
                                    log::error!("global shortcut retry failed: {e2}");
                                    append_crash_log(&format!("global shortcut retry failed: {e2}"));
                                }
                            }
                        }
                    }
                }
            }

            log::info!("setup complete");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            get_history,
            clear_history,
            run_command,
            test_connection,
            write_clipboard,
            frontend_log
        ])
        .run(tauri::generate_context!())
        .expect("error while running QuickAI");
}
