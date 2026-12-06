#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai;
mod config;

use config::{Config, HistoryEntry, Settings};
use std::sync::Mutex;
use tauri::{Emitter, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, Modifiers, ShortcutState};

struct AppState {
    config: Mutex<Config>,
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
    state.config.lock().unwrap().load_settings()
}

#[tauri::command]
fn save_settings(state: tauri::State<AppState>, settings: Settings) -> Result<(), String> {
    state.config.lock().unwrap().save_settings(&settings)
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
    let settings = state.config.lock().unwrap().load_settings();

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

    let saved = app.clipboard().read_text().ok().unwrap_or_default();

    let mut enigo = enigo::Enigo::new(&enigo::Settings::default()).ok()?;
    enigo.key(Key::Control, Direction::Press).ok()?;
    enigo.key(Key::Unicode('c'), Direction::Click).ok()?;
    enigo.key(Key::Control, Direction::Release).ok()?;

    std::thread::sleep(std::time::Duration::from_millis(120));
    let selected = app.clipboard().read_text().ok().unwrap_or_default();

    if !saved.is_empty() {
        let _ = app.clipboard().write_text(&saved);
    }
    Some(selected)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            let config_dir = app
                .path()
                .app_config_dir()
                .expect("failed to resolve app config dir");
            app.manage(AppState {
                config: Mutex::new(Config::new(config_dir)),
            });

            let shortcut = tauri_plugin_global_shortcut::Shortcut::new(
                Some(Modifiers::CONTROL | Modifiers::SHIFT),
                Code::Space,
            );
            app.handle().plugin(
                tauri_plugin_global_shortcut::Builder::new()
                    .with_shortcuts(vec![shortcut])?
                    .with_handler(move |app, _shortcut, event| {
                        if event.state == ShortcutState::Pressed {
                            if let Some(window) = app.get_webview_window("main") {
                                let selected = capture_selection(app).unwrap_or_default();
                                let _ = window.show();
                                let _ = window.set_focus();
                                let _ = window.emit("quickai-activated", &selected);
                            }
                        }
                    })
                    .build(),
            )?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            get_history,
            clear_history,
            run_command,
            test_connection,
            write_clipboard
        ])
        .run(tauri::generate_context!())
        .expect("error while running QuickAI");
}
