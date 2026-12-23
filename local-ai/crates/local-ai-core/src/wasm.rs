use wasm_bindgen::prelude::*;

/// Protocol version shared by the web bridge and native adapters.
#[wasm_bindgen]
pub fn local_ai_protocol_version() -> u32 {
    1
}

/// Reports capabilities honestly: Phase 2 exposes the Rust core, not inference.
#[wasm_bindgen]
pub fn local_ai_status_json() -> String {
    String::from(
        r#"{"protocolVersion":1,"state":"rust-core-ready","inferenceAvailable":false,"runtime":"rust-wasm"}"#,
    )
}

/// Validates a model path using the same Rust rules on every platform.
#[wasm_bindgen]
pub fn local_ai_validate_model_path(path: &str) -> bool {
    crate::storage::validate_relative_model_path(path).is_ok()
}

/// Returns the engine's conservative accounting budget, not total device RAM.
#[wasm_bindgen]
pub fn local_ai_memory_budget_bytes() -> u32 {
    crate::config::EngineConfig::default().memory_budget_bytes as u32
}

/// Applies one in-app keyboard action using Rust Unicode-safe string operations.
/// Selection is passed as prefix/selected/suffix to avoid UTF-16 vs UTF-8 offsets.
#[wasm_bindgen]
pub fn local_ai_keyboard_edit(prefix: &str, selected: &str, suffix: &str, key: &str) -> String {
    crate::keyboard::apply_key(prefix, selected, suffix, key)
}

/// Returns a conservative device-aware resource profile as JSON.
#[wasm_bindgen]
pub fn local_ai_performance_profile_json(device_memory_gb: f64, hardware_threads: u32) -> String {
    let profile = crate::performance::PerformanceProfile::from_device_hints(
        device_memory_gb,
        hardware_threads,
    );
    format!(
        r#"{{"tier":"{}","contextWindow":{},"maxOutputTokens":{},"maxPromptChars":{},"historyMessages":{},"idleUnloadMs":{}}}"#,
        profile.tier_name(),
        profile.context_window,
        profile.max_output_tokens,
        profile.max_prompt_chars,
        profile.history_messages,
        profile.idle_unload_ms
    )
}
