const translations = {
  en: {
    // Header
    appName: "QuickAI",
    settingsTitle: "QuickAI | Settings",
    subtitle: "Lightning-fast AI text assistant with smart context awareness",
    optionsSubtitle: "Configure your OpenAI API settings",

    // Tabs
    tabAI: "AI",
    tabHistory: "History",
    tabAdvanced: "Advanced",

    // API Settings
    apiSettingsTitle: "API Settings",
    labelProvider: "AI Provider",
    helpProvider: "Select your AI provider",
    labelBaseUrl: "Base URL",
    helpBaseUrl: "API endpoint URL (auto-filled based on provider)",
    labelApiKey: "API Key",
    helpApiKey: "Your API key (required)",
    labelModel: "Model",
    helpModel: "Enter the model name manually (e.g., gpt-4, claude-3-5-sonnet-20241022)",
    btnTestConnection: "Test Connection",
    msgSettingsAutoSaved: "✓ Settings save automatically",

    // History
    historyTitle: "History",
    btnClearAll: "Clear All",
    placeholderSearchHistory: "Search history...",
    emptyHistory: "No history yet. Start using AI commands to see them here!",
    groupToday: "Today",
    groupYesterday: "Yesterday",
    groupThisWeek: "This Week",
    groupOlder: "Older",
    labelInput: "Input:",
    labelOutput: "Output:",
    labelPage: "Page:",
    labelModelMeta: "Model:",
    btnCopyOutput: "Copy Output",
    btnCopied: "Copied!",
    btnViewPrompt: "View Prompt",
    msgClearHistoryConfirm: "Are you sure you want to clear all history?",

    // Advanced
    advancedGeneralTitle: "General Settings",
    toggleSaveHistory: "Save command history",
    toggleShowContextMenu: "Show in right-click context menu",
    toggleEnablePopupWorkflow: "Enable popup workflow (for Google Docs)",
    helpPopupWorkflow: "When enabled, clicking the extension icon shows AI commands for selected text. Useful for sites where context menu doesn't work (Google Docs, etc.).",
    labelQuickMenuShortcut: "Quick Menu Keyboard Shortcut",
    helpQuickMenuShortcut: "Click to record a new shortcut. Press Esc to cancel.",

    advancedContextTitle: "Context Settings",
    toggleIncludePageTitle: "Include page title in context",
    toggleIncludeTextContext: "Include surrounding text (±200 chars)",
    toggleDebugMode: "Debug mode (show prompts in console)",

    advancedPromptsTitle: "Custom Prompts",
    helpCustomPrompts: "Customize the AI prompts for each command. Use {text} as placeholder for selected text.",
    labelFixSpelling: "Improve Writing",
    labelContinueWriting: "Continue Writing",
    labelSuggestRewrites: "Suggest Rewrites",
    labelExplain: "Explain",
    btnResetDefault: "Reset to default",
    msgAdvancedAutoSaved: "✓ Advanced settings save automatically",

    // Command Interface
    cmdTitle: "QuickAI Commands",
    cmdSelected: "Selected:",
    cmdFixSpellingDesc: "Fix spelling & grammar",
    cmdContinueWritingDesc: "Continue in same style",
    cmdSuggestRewritesDesc: "Get alternatives",
    cmdExplainDesc: "Get explanation",
    cmdCustom: "Custom",
    cmdCustomDesc: "Add custom instruction",
    btnGoToSettings: "Go to Settings",

    // Custom Instruction Modal
    modalCustomTitle: "Custom Instruction",
    modalCustomSubtitle: "Enter your custom instruction for the AI",
    placeholderCustomInput: "e.g., Translate to Spanish, Summarize in 3 bullet points...",
    btnCancel: "Cancel",
    btnSubmit: "Submit",
    alertEnterInstruction: "Please enter a custom instruction",

    // Status Messages
    msgTestConnection: "Testing...",
    msgTestingConnection: "Testing connection...",
    msgConnectionSuccess: "✓ Connection successful!",
    msgConnectionFailed: "Connection failed: ",
    msgEnterApiKey: "Please enter an API key first",
    msgAutoSaved: "Auto-saved ✓",
    msgShortcutSaved: "Shortcut saved! Reload pages to apply.",

    // Options Footer
    footerCompatible: "Compatible with OpenAI, Anthropic Claude, Google Gemini, and custom OpenAI-compatible endpoints",
    btnSaveSettings: "Save Settings",
    msgSettingsSaved: "Settings saved successfully!",
    msgSettingsSaveFailed: "Failed to save settings: "
  },
  zh: {
    // Header
    appName: "QuickAI",
    settingsTitle: "QuickAI | 设置",
    subtitle: "极速 AI 文本助手，具备智能上下文感知功能",
    optionsSubtitle: "配置您的 OpenAI API 设置",

    // Tabs
    tabAI: "AI",
    tabHistory: "历史记录",
    tabAdvanced: "高级",

    // API Settings
    apiSettingsTitle: "API 设置",
    labelProvider: "AI 提供商",
    helpProvider: "选择您的 AI 提供商",
    labelBaseUrl: "基础 URL",
    helpBaseUrl: "API 端点 URL（根据提供商自动填写）",
    labelApiKey: "API 密钥",
    helpApiKey: "您的 API 密钥（必填）",
    labelModel: "模型",
    helpModel: "手动输入模型名称（例如：gpt-4, claude-3-5-sonnet-20241022）",
    btnTestConnection: "测试连接",
    msgSettingsAutoSaved: "✓ 设置已自动保存",

    // History
    historyTitle: "历史记录",
    btnClearAll: "清除所有",
    placeholderSearchHistory: "搜索历史记录...",
    emptyHistory: "暂无历史记录。开始使用 AI 命令即可在此查看！",
    groupToday: "今天",
    groupYesterday: "昨天",
    groupThisWeek: "本周",
    groupOlder: "更早",
    labelInput: "输入：",
    labelOutput: "输出：",
    labelPage: "页面：",
    labelModelMeta: "模型：",
    btnCopyOutput: "复制输出",
    btnCopied: "已复制！",
    btnViewPrompt: "查看提示词",
    msgClearHistoryConfirm: "您确定要清除所有历史记录吗？",

    // Advanced
    advancedGeneralTitle: "通用设置",
    toggleSaveHistory: "保存命令历史",
    toggleShowContextMenu: "在右键菜单中显示",
    toggleEnablePopupWorkflow: "启用弹窗工作流（适用于 Google Docs）",
    helpPopupWorkflow: "启用后，点击扩展图标将显示所选文本的 AI 命令。适用于右键菜单无效的网站（如 Google Docs 等）。",
    labelQuickMenuShortcut: "快捷菜单快捷键",
    helpQuickMenuShortcut: "点击录制新快捷键。按 Esc 取消。",

    advancedContextTitle: "上下文设置",
    toggleIncludePageTitle: "在上下文中包含页面标题",
    toggleIncludeTextContext: "包含周围文本（±200 字符）",
    toggleDebugMode: "调试模式（在控制台显示提示词）",

    advancedPromptsTitle: "自定义提示词",
    helpCustomPrompts: "自定义每个命令的 AI 提示词。使用 {text} 作为所选文本的占位符。",
    labelFixSpelling: "改进写作",
    labelContinueWriting: "继续写作",
    labelSuggestRewrites: "建议重写",
    labelExplain: "解释",
    btnResetDefault: "重置为默认",
    msgAdvancedAutoSaved: "✓ 高级设置已自动保存",

    // Command Interface
    cmdTitle: "QuickAI 命令",
    cmdSelected: "已选：",
    cmdFixSpellingDesc: "修复拼写和语法",
    cmdContinueWritingDesc: "保持相同风格继续",
    cmdSuggestRewritesDesc: "获取替代方案",
    cmdExplainDesc: "获取解释",
    cmdCustom: "自定义",
    cmdCustomDesc: "添加自定义指令",
    btnGoToSettings: "转到设置",

    // Custom Instruction Modal
    modalCustomTitle: "自定义指令",
    modalCustomSubtitle: "输入您的自定义 AI 指令",
    placeholderCustomInput: "例如：翻译成西班牙语，总结为3个要点...",
    btnCancel: "取消",
    btnSubmit: "提交",
    alertEnterInstruction: "请输入自定义指令",

    // Status Messages
    msgTestConnection: "测试中...",
    msgTestingConnection: "正在测试连接...",
    msgConnectionSuccess: "✓ 连接成功！",
    msgConnectionFailed: "连接失败：",
    msgEnterApiKey: "请先输入 API 密钥",
    msgAutoSaved: "已自动保存 ✓",
    msgShortcutSaved: "快捷键已保存！刷新页面后生效。",

    // Options Footer
    footerCompatible: "兼容 OpenAI, Anthropic Claude, Google Gemini 以及自定义 OpenAI 兼容端点",
    btnSaveSettings: "保存设置",
    msgSettingsSaved: "设置保存成功！",
    msgSettingsSaveFailed: "设置保存失败："
  }
};

window.translations = translations;
