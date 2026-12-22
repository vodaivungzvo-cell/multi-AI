use std::path::{Component, Path};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ModelFormat {
    Gguf,
    Onnx,
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ModelArtifact {
    pub id: String,
    pub relative_path: String,
    pub format: ModelFormat,
    pub size_bytes: u64,
    pub checksum: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum StorageError {
    EmptyPath,
    AbsolutePath,
    ParentTraversal,
    InvalidIdentifier,
}

pub fn validate_relative_model_path(raw: &str) -> Result<(), StorageError> {
    if raw.trim().is_empty() {
        return Err(StorageError::EmptyPath);
    }
    let path = Path::new(raw);
    if path.is_absolute() {
        return Err(StorageError::AbsolutePath);
    }
    for component in path.components() {
        match component {
            Component::Normal(_) | Component::CurDir => {}
            Component::ParentDir => return Err(StorageError::ParentTraversal),
            Component::RootDir | Component::Prefix(_) => return Err(StorageError::AbsolutePath),
        }
    }
    Ok(())
}

pub fn validate_model_id(id: &str) -> Result<(), StorageError> {
    if id.is_empty()
        || id.len() > 96
        || !id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || b"-_.".contains(&byte))
    {
        return Err(StorageError::InvalidIdentifier);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_path_traversal() {
        assert_eq!(
            validate_relative_model_path("../private/model.gguf"),
            Err(StorageError::ParentTraversal)
        );
        assert_eq!(
            validate_relative_model_path("/tmp/model.gguf"),
            Err(StorageError::AbsolutePath)
        );
    }

    #[test]
    fn accepts_normal_model_paths_and_ids() {
        assert!(validate_relative_model_path("models/tiny/model.gguf").is_ok());
        assert!(validate_model_id("tiny-model_v1.gguf").is_ok());
        assert!(validate_model_id("../bad").is_err());
    }
}
