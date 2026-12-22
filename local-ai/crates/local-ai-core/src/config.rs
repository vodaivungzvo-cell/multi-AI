use crate::memory::MEBIBYTE;

/// Conservative defaults for low-memory devices. These are engine-owned
/// budgets, not claims about the Android process limit or total device RAM.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EngineConfig {
    pub memory_budget_bytes: usize,
    pub reserved_headroom_bytes: usize,
    pub cache_budget_bytes: usize,
    pub max_concurrent_tasks: usize,
    pub max_queued_tasks: usize,
    pub max_context_tokens: usize,
}

impl Default for EngineConfig {
    fn default() -> Self {
        Self {
            memory_budget_bytes: 192 * MEBIBYTE,
            reserved_headroom_bytes: 48 * MEBIBYTE,
            cache_budget_bytes: 16 * MEBIBYTE,
            max_concurrent_tasks: 1,
            max_queued_tasks: 8,
            max_context_tokens: 512,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ConfigError {
    ZeroMemoryBudget,
    HeadroomExceedsBudget,
    CacheExceedsUsableBudget,
    ZeroConcurrency,
    ZeroQueueCapacity,
    ZeroContext,
}

impl EngineConfig {
    pub fn validate(&self) -> Result<(), ConfigError> {
        if self.memory_budget_bytes == 0 {
            return Err(ConfigError::ZeroMemoryBudget);
        }
        if self.reserved_headroom_bytes > self.memory_budget_bytes {
            return Err(ConfigError::HeadroomExceedsBudget);
        }
        let usable = self.memory_budget_bytes - self.reserved_headroom_bytes;
        if self.cache_budget_bytes > usable {
            return Err(ConfigError::CacheExceedsUsableBudget);
        }
        if self.max_concurrent_tasks == 0 {
            return Err(ConfigError::ZeroConcurrency);
        }
        if self.max_queued_tasks == 0 {
            return Err(ConfigError::ZeroQueueCapacity);
        }
        if self.max_context_tokens == 0 {
            return Err(ConfigError::ZeroContext);
        }
        Ok(())
    }

    pub fn usable_memory_bytes(&self) -> usize {
        self.memory_budget_bytes
            .saturating_sub(self.reserved_headroom_bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn low_memory_defaults_are_valid_and_serial() {
        let config = EngineConfig::default();
        assert!(config.validate().is_ok());
        assert_eq!(config.max_concurrent_tasks, 1);
        assert_eq!(config.max_context_tokens, 512);
    }

    #[test]
    fn rejects_invalid_headroom() {
        let mut config = EngineConfig::default();
        config.reserved_headroom_bytes = config.memory_budget_bytes + 1;
        assert_eq!(config.validate(), Err(ConfigError::HeadroomExceedsBudget));
    }
}
