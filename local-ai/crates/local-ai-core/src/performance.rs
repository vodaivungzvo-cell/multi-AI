//! Device-aware resource policy shared by WebAssembly and native adapters.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DeviceTier {
    Low,
    Balanced,
    High,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PerformanceProfile {
    pub tier: DeviceTier,
    pub context_window: u32,
    pub max_output_tokens: u32,
    pub max_prompt_chars: u32,
    pub history_messages: u32,
    pub idle_unload_ms: u32,
}

impl PerformanceProfile {
    /// Uses browser-reported memory/threads only as conservative hints.
    /// Zero or unavailable RAM is handled by the CPU-thread hint.
    pub fn from_device_hints(device_memory_gb: f64, hardware_threads: u32) -> Self {
        let threads = hardware_threads.max(1);
        let known_ram = device_memory_gb.is_finite() && device_memory_gb > 0.0;
        let low = (known_ram && device_memory_gb <= 4.0) || threads <= 4;
        let balanced = !low
            && ((known_ram && device_memory_gb <= 6.0) || threads <= 6);

        if low {
            Self {
                tier: DeviceTier::Low,
                context_window: 1024,
                max_output_tokens: 64,
                max_prompt_chars: 2800,
                history_messages: 4,
                idle_unload_ms: 30_000,
            }
        } else if balanced {
            Self {
                tier: DeviceTier::Balanced,
                context_window: 1536,
                max_output_tokens: 96,
                max_prompt_chars: 4200,
                history_messages: 6,
                idle_unload_ms: 60_000,
            }
        } else {
            Self {
                tier: DeviceTier::High,
                context_window: 2048,
                max_output_tokens: 128,
                max_prompt_chars: 7000,
                history_messages: 8,
                idle_unload_ms: 90_000,
            }
        }
    }

    pub fn tier_name(self) -> &'static str {
        match self.tier {
            DeviceTier::Low => "low",
            DeviceTier::Balanced => "balanced",
            DeviceTier::High => "high",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn low_memory_devices_get_small_bounded_profile() {
        let profile = PerformanceProfile::from_device_hints(4.0, 8);
        assert_eq!(profile.tier, DeviceTier::Low);
        assert_eq!(profile.context_window, 1024);
        assert_eq!(profile.max_output_tokens, 64);
    }

    #[test]
    fn missing_ram_uses_thread_count_hint() {
        let profile = PerformanceProfile::from_device_hints(0.0, 4);
        assert_eq!(profile.tier, DeviceTier::Low);
    }

    #[test]
    fn high_memory_profile_keeps_safe_single_request_limits() {
        let profile = PerformanceProfile::from_device_hints(8.0, 8);
        assert_eq!(profile.tier, DeviceTier::High);
        assert_eq!(profile.history_messages, 8);
        assert_eq!(profile.idle_unload_ms, 90_000);
    }
}
