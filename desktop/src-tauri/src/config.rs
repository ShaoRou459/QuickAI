use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    pub provider: String,
    pub base_url: Option<String>,
    pub api_key: String,
    pub model: Option<String>,
    pub theme: String,
    pub save_history: bool,
    pub always_on_top: bool,
    pub debug_mode: bool,
    pub custom_prompts: std::collections::HashMap<String, String>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            provider: "openai".into(),
            base_url: None,
            api_key: String::new(),
            model: None,
            theme: "light".into(),
            save_history: true,
            always_on_top: false,
            debug_mode: false,
            custom_prompts: std::collections::HashMap::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub id: String,
    pub command: String,
    pub command_title: String,
    pub input: String,
    pub output: String,
    pub model: String,
    pub provider: String,
    pub timestamp: u64,
}

pub struct Config {
    dir: PathBuf,
}

impl Config {
    pub fn new(dir: PathBuf) -> Self {
        fs::create_dir_all(&dir).ok();
        Self { dir }
    }

    fn settings_path(&self) -> PathBuf {
        self.dir.join("settings.json")
    }

    fn history_path(&self) -> PathBuf {
        self.dir.join("history.json")
    }

    pub fn load_settings(&self) -> Settings {
        fs::read_to_string(self.settings_path())
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    }

    pub fn save_settings(&self, settings: &Settings) -> Result<(), String> {
        let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
        fs::write(self.settings_path(), json).map_err(|e| e.to_string())
    }

    pub fn load_history(&self) -> Vec<HistoryEntry> {
        fs::read_to_string(self.history_path())
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    }

    pub fn add_history(&self, entry: HistoryEntry) {
        if !self.load_settings().save_history {
            return;
        }
        let mut history = self.load_history();
        history.insert(0, entry);
        history.truncate(100);
        if let Ok(json) = serde_json::to_string_pretty(&history) {
            let _ = fs::write(self.history_path(), json);
        }
    }

    pub fn clear_history(&self) {
        let _ = fs::write(self.history_path(), "[]");
    }
}
