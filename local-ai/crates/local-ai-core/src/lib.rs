//! Platform-neutral foundation for the Multi-AI Local AI Engine.
//!
//! This crate deliberately contains no model runtime and no network client yet.
//! It provides bounded resource primitives that can be shared by Android,
//! Linux, and the browser/WASM adapter.

pub mod config;
pub mod domain;
pub mod keyboard;
pub mod memory;
pub mod protocol;
pub mod performance;
pub mod scheduler;
pub mod storage;
pub mod system;

pub use config::{ConfigError, EngineConfig};
pub use domain::{
    AppCommand, ChatMessage, Connectivity, Conversation, ConversationError, MessageRole,
    MessageState, ProviderKind,
};
pub use memory::{MemoryBudget, MemoryBudgetError, MemoryReservation};
pub use protocol::{EngineOperation, EngineRequest, EngineResponse, EngineStatus};
pub use scheduler::{Priority, ScheduledTask, Scheduler, SchedulerError};
pub use storage::{ModelArtifact, ModelFormat, StorageError};
pub use system::{RuntimeCapabilities, TargetPlatform};

#[cfg(target_arch = "wasm32")]
mod wasm;
