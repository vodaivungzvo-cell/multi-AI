#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EngineOperation {
    GetStatus,
    InspectDevice,
    ListModels,
    RunInference,
    CancelTask,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EngineRequest {
    pub request_id: u64,
    pub operation: EngineOperation,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum EngineStatus {
    FoundationOnly,
    Ready,
    Busy,
    Degraded,
    Unavailable,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EngineResponse {
    pub request_id: u64,
    pub status: EngineStatus,
    pub message: &'static str,
}
