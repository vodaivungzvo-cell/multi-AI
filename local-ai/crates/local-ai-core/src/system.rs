#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TargetPlatform {
    Android,
    Linux,
    WebAssembly,
    Other,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RuntimeCapabilities {
    pub platform: TargetPlatform,
    pub architecture: &'static str,
    pub available_parallelism: usize,
    /// OS-level RAM detection is intentionally left to platform adapters.
    pub total_memory_bytes: Option<u64>,
    pub model_inference_available: bool,
}

impl RuntimeCapabilities {
    pub fn detect() -> Self {
        let platform = if cfg!(target_os = "android") {
            TargetPlatform::Android
        } else if cfg!(target_os = "linux") {
            TargetPlatform::Linux
        } else if cfg!(target_arch = "wasm32") {
            TargetPlatform::WebAssembly
        } else {
            TargetPlatform::Other
        };
        Self {
            platform,
            architecture: std::env::consts::ARCH,
            available_parallelism: std::thread::available_parallelism()
                .map(|count| count.get())
                .unwrap_or(1),
            total_memory_bytes: None,
            // Phase 1 contains no inference backend by design.
            model_inference_available: false,
        }
    }
}
