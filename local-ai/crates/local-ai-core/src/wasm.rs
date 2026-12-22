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
