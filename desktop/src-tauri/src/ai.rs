use serde_json::{json, Value};

pub struct ProviderConfig {
    pub name: &'static str,
    pub default_base_url: &'static str,
    pub default_model: &'static str,
}

pub const AI_COMMANDS: &[(&str, &str)] = &[
    ("fix-spelling", "Improve Writing"),
    ("continue-writing", "Continue Writing"),
    ("suggest-rewrites", "Suggest Rewrites"),
    ("explain", "Explain"),
    ("custom", "Custom"),
];

pub const DEFAULT_PROMPTS: &[(&str, &str)] = &[
    (
        "fix-spelling",
        "Correct any spelling and grammar errors in the following text. Maintain the original tone and meaning. Do not change the formatting. Return strictly the corrected text, with no introductory or concluding remarks:\n\n{text}",
    ),
    (
        "continue-writing",
        "Continue the following text, maintaining the exact same style, tone, and perspective. Add 2-3 concise, relevant sentences that flow naturally from the end. Do not repeat the input text. Provide only the continuation:\n\n{text}",
    ),
    (
        "suggest-rewrites",
        "Rewrite the following text in 3 different ways to improve clarity and flow. Keep the same meaning. Output a numbered list (1-3) containing only the rewritten versions, with no introductions:\n\n{text}",
    ),
    (
        "explain",
        "Explain the following text in simple, clear terms. Be concise and to the point. Write in paragraph form without using bullet points or numbered lists. Use bold for emphasis if helpful. For math, use LaTeX notation with $ for inline and $$ for display math. Do not add any preamble like \"Here's an explanation\" - just provide the explanation directly:\n\n{text}",
    ),
    ("custom", "{instructions}\n\n{text}"),
];

fn provider_config(provider: &str) -> Option<ProviderConfig> {
    match provider {
        "openai" => Some(ProviderConfig {
            name: "OpenAI",
            default_base_url: "https://api.openai.com/v1",
            default_model: "gpt-6-luna",
        }),
        "anthropic" => Some(ProviderConfig {
            name: "Anthropic Claude",
            default_base_url: "https://api.anthropic.com/v1",
            default_model: "claude-sonnet-5-5",
        }),
        "google" => Some(ProviderConfig {
            name: "Google Gemini",
            default_base_url: "https://generativelanguage.googleapis.com/v1beta",
            default_model: "gemini-4-carbon",
        }),
        _ => None,
    }
}

fn parse_api_error(status: u16, error_data: &Value, provider: &str) -> String {
    let error_obj = error_data.get("error").unwrap_or(error_data);
    let message = error_obj
        .get("message")
        .and_then(|m| m.as_str())
        .unwrap_or("");
    let code = error_obj.get("code").and_then(|c| c.as_str()).unwrap_or("");

    match status {
        401 => "❌ Invalid API Key\n\nYour API key is incorrect or expired.\n→ Open Settings to update your key".into(),
        403 => "❌ Access Denied\n\nYour API key doesn't have permission to access this model.\n→ Check your account permissions or try a different model".into(),
        429 => "❌ Rate Limit Exceeded\n\nYou've hit your API rate limit.\n→ Wait a few moments and try again\n→ Consider upgrading your API plan".into(),
        400 => {
            if message.to_lowercase().contains("model") || code == "model_not_found" {
                "❌ Invalid Model\n\nThe selected model doesn't exist or isn't available.\n→ Go to Settings and choose a different model".into()
            } else if message.to_lowercase().contains("token")
                || code == "context_length_exceeded"
            {
                "❌ Text Too Long\n\nYour selection exceeds the model's token limit.\n→ Try using less text\n→ Consider using a model with a larger context window".into()
            } else if message.to_lowercase().contains("api key")
                || message.to_lowercase().contains("authentication")
            {
                "❌ API Key Error\n\nThere's a problem with your API key format.\n→ Go to Settings and verify your API key is correct".into()
            } else {
                format!("❌ Invalid Request\n\n{}\n→ Try again or check the app settings", if message.is_empty() { "The request format was invalid" } else { message })
            }
        }
        404 => "❌ Endpoint Not Found\n\nThe API endpoint doesn't exist.\n→ Check that your Base URL is correct in Settings".into(),
        500 | 502 | 503 => {
            let status_page = match provider {
                "openai" => "status.openai.com",
                "anthropic" => "status.anthropic.com",
                _ => "the provider status page",
            };
            format!("❌ Server Error\n\nThe AI provider's server is experiencing issues.\n→ Wait a few moments and try again\n→ Check {}", status_page)
        }
        504 => "❌ Request Timeout\n\nThe request took too long to complete.\n→ Try with less text\n→ Check your internet connection".into(),
        _ => {
            if !message.is_empty() {
                format!("❌ Error\n\n{}\n→ Check the app settings\n→ Try again in a moment", message)
            } else {
                format!("❌ Unknown Error ({})\n\nSomething went wrong with the API request.\n→ Check the app settings\n→ Verify your API key and configuration", status)
            }
        }
    }
}

pub struct AiRequest {
    pub provider: String,
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    pub command_id: String,
    pub text: String,
    pub custom_instructions: Option<String>,
    pub custom_prompts: std::collections::HashMap<String, String>,
}

pub async fn run_command(req: AiRequest) -> Result<(String, String, String), String> {
    let config = provider_config(&req.provider)
        .ok_or_else(|| "❌ Invalid Provider\n\nUnknown AI provider selected.\n→ Go to Settings and choose a valid provider".to_string())?;

    if req.api_key.is_empty() {
        return Err(
            "❌ Missing API Key\n\nNo API key configured.\n→ Open Settings and paste your API key"
                .into(),
        );
    }

    let prompt_template = req
        .custom_prompts
        .get(&req.command_id)
        .cloned()
        .or_else(|| {
            DEFAULT_PROMPTS
                .iter()
                .find(|(id, _)| *id == req.command_id)
                .map(|(_, p)| p.to_string())
        })
        .ok_or_else(|| format!("Unknown command: {}", req.command_id))?;

    let mut final_prompt = prompt_template.replace("{text}", &req.text);
    if req.command_id == "custom" {
        if let Some(instructions) = &req.custom_instructions {
            final_prompt = final_prompt.replace("{instructions}", instructions);
        }
    }

    let messages = vec![json!({ "role": "user", "content": final_prompt })];

    let (endpoint, body) = match req.provider.as_str() {
        "google" => {
            let contents: Vec<Value> = messages
                .iter()
                .map(|m| {
                    json!({
                        "role": if m["role"] == "assistant" { "model" } else { "user" },
                        "parts": [{ "text": m["content"] }]
                    })
                })
                .collect();
            (
                format!("{}/models/{}:generateContent", req.base_url, req.model),
                json!({
                    "contents": contents,
                    "generationConfig": { "temperature": 0.7, "maxOutputTokens": 500 }
                }),
            )
        }
        "anthropic" => (
            format!("{}/messages", req.base_url),
            json!({
                "model": req.model,
                "max_tokens": 500,
                "messages": messages
            }),
        ),
        _ => (
            format!("{}/chat/completions", req.base_url),
            json!({
                "model": req.model,
                "messages": messages,
                "temperature": 0.7,
                "max_tokens": 500
            }),
        ),
    };

    log::info!("API request: endpoint={} model={}", endpoint, req.model);
    let client = reqwest::Client::new();
    let mut request = client
        .post(&endpoint)
        .header("Content-Type", "application/json")
        .header("Authorization", format!("Bearer {}", req.api_key));
    if req.provider == "anthropic" {
        request = request.header("anthropic-version", "2023-06-01");
    }
    let response = request
        .json(&body)
        .send()
        .await
        .map_err(|_| "❌ Network Error\n\nCouldn't connect to the AI service.\n→ Check your internet connection\n→ Verify the Base URL in Settings".to_string())?;

    let status = response.status().as_u16();
    let data: Value = response.json().await.unwrap_or(Value::Null);

    if !(200..300).contains(&status) {
        log::error!(
            "API error {status}: {}",
            serde_json::to_string(&data).unwrap_or_default()
        );
        let mut message = parse_api_error(status, &data, &req.provider);
        let raw = data
            .get("error")
            .and_then(|e| e.get("message"))
            .and_then(|m| m.as_str())
            .or_else(|| data.get("message").and_then(|m| m.as_str()))
            .unwrap_or("");
        if !raw.is_empty() && !message.contains(raw) {
            message.push_str(&format!("\n\nDetails: {raw}"));
        }
        return Err(message);
    }

    let result = match req.provider.as_str() {
        "google" => data
            .pointer("/candidates/0/content/parts/0/text")
            .and_then(|t| t.as_str())
            .map(|t| t.trim().to_string()),
        "anthropic" => data
            .pointer("/content/0/text")
            .and_then(|t| t.as_str())
            .map(|t| t.trim().to_string()),
        _ => data
            .pointer("/choices/0/message/content")
            .and_then(|t| t.as_str())
            .map(|t| t.trim().to_string()),
    }
    .ok_or_else(|| "❌ Parse Error\n\nThe AI response was empty or in an unexpected format.\n→ Try again or check the model name".to_string())?;

    let command_title = AI_COMMANDS
        .iter()
        .find(|(id, _)| *id == req.command_id)
        .map(|(_, title)| title.to_string())
        .unwrap_or_else(|| req.command_id.clone());

    Ok((result, command_title, config.name.to_string()))
}

pub async fn test_connection(
    provider: String,
    base_url: String,
    api_key: String,
    model: String,
) -> Result<String, String> {
    let req = AiRequest {
        provider,
        base_url,
        api_key,
        model,
        command_id: "custom".into(),
        text: "Hi".into(),
        custom_instructions: Some("Reply with exactly: OK".into()),
        custom_prompts: std::collections::HashMap::new(),
    };
    run_command(req)
        .await
        .map(|_| "Connection successful".into())
}
