# QuickAI Desktop ⚡️

**The lightning-fast, privacy-first AI assistant for your desktop** — the Windows (including **Windows on ARM64**) port of the QuickAI browser extension, rebuilt with [Tauri 2](https://tauri.app).

## ✨ What it does

Select text in **any application**, press **`Ctrl+Shift+Space`**, and QuickAI pops up with your selection ready to run through an AI command:

*   **Improve Writing**
*   **Continue Writing**
*   **Suggest Rewrites**
*   **Explain**
*   **Custom prompt** (type anything)

Results render as Markdown with LaTeX math (KaTeX), one click to copy back to the clipboard. Full history of the last 100 results.

## 🔐 Privacy first (BYOK)

Same as the extension: bring your own API key, which is stored locally in `%APPDATA%\com.shaorou459.quickai\settings.json`. Requests go directly from your machine to the provider — no middleman servers, no tracking.

Supported providers: **OpenAI**, **Anthropic (Claude)**, **Google (Gemini)**.

> **Note:** Unlike the extension, the desktop app cannot read page context around your selection (it lives outside the browser). It captures the current selection via the clipboard instead.

## 🛠️ Build

Requirements: [Rust](https://rustup.rs) (with the `aarch64-pc-windows-msvc` target for ARM64), Node.js ≥ 18 not required — the frontend is plain static HTML/JS.

```powershell
cd desktop/src-tauri

# x64
cargo tauri build
# or, if you have the Tauri CLI:
# npx @tauri-apps/cli build

# Windows ARM64
rustup target add aarch64-pc-windows-msvc
cargo build --release --target aarch64-pc-windows-msvc
```

For development:

```powershell
cd desktop/src-tauri
cargo run
```

Binaries are ~5–10 MB (Tauri uses the system WebView2, which ships natively on Windows ARM64).

## 🏗️ Architecture

```
desktop/
├── frontend/            # Plain HTML/CSS/JS, ported from the extension popup/options
│   ├── index.html       # Command palette overlay
│   ├── settings.html    # Settings window
│   ├── app.js, settings.js
│   └── marked.min.js, katex.min.*  # reused from the extension
└── src-tauri/
    ├── src/main.rs      # App shell: global shortcut, clipboard capture, commands
    ├── src/ai.rs        # Provider configs, prompts, error messages (ported from background.js)
    └── src/config.rs    # Local settings.json + history.json storage
```

The provider abstraction, prompt templates, and error messages are direct ports of the extension's `background.js`.

## ⌨️ How selection capture works

On `Ctrl+Shift+Space`, the app saves the clipboard, simulates `Ctrl+C` to copy the current selection, reads the clipboard, and restores the previous content. This works in nearly all Windows apps. (Apps that block clipboard copy won't be captured — the UI lets you paste text manually in that case.)
