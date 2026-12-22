//! Shared application domain types being migrated out of the legacy UI layer.
//! These types contain no browser, Android, provider SDK, or network dependencies.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MessageRole {
    System,
    User,
    Assistant,
    Tool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MessageState {
    Queued,
    Streaming,
    Complete,
    Failed,
    Cancelled,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChatMessage {
    pub id: u64,
    pub role: MessageRole,
    pub content: String,
    pub created_at_ms: u64,
    pub state: MessageState,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProviderKind {
    Local,
    OpenAiCompatible,
    Gemini,
    Groq,
    CloudflareWorkersAi,
    NvidiaNim,
    EdenAi,
    Custom,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Connectivity {
    Online,
    Offline,
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AppCommand {
    SendMessage {
        conversation_id: u64,
        message_id: u64,
        provider: ProviderKind,
    },
    CancelTask {
        task_id: u64,
    },
    SwitchProvider {
        provider: ProviderKind,
    },
    ClearConversation {
        conversation_id: u64,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ConversationError {
    InvalidConversationId,
    InvalidMessageId,
    DuplicateMessageId,
    MessageTooLarge,
    HistoryFull,
    ZeroHistoryLimit,
    ZeroMessageLimit,
}

/// A bounded conversation container. The caller chooses limits from the
/// device profile; this type never grows the history beyond those limits.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Conversation {
    pub id: u64,
    pub title: String,
    messages: Vec<ChatMessage>,
    max_messages: usize,
    max_message_bytes: usize,
}

impl Conversation {
    pub fn new(
        id: u64,
        title: String,
        max_messages: usize,
        max_message_bytes: usize,
    ) -> Result<Self, ConversationError> {
        if id == 0 {
            return Err(ConversationError::InvalidConversationId);
        }
        if max_messages == 0 {
            return Err(ConversationError::ZeroHistoryLimit);
        }
        if max_message_bytes == 0 {
            return Err(ConversationError::ZeroMessageLimit);
        }
        Ok(Self {
            id,
            title,
            messages: Vec::with_capacity(max_messages.min(64)),
            max_messages,
            max_message_bytes,
        })
    }

    pub fn append(&mut self, message: ChatMessage) -> Result<(), ConversationError> {
        if message.id == 0 {
            return Err(ConversationError::InvalidMessageId);
        }
        if self
            .messages
            .iter()
            .any(|existing| existing.id == message.id)
        {
            return Err(ConversationError::DuplicateMessageId);
        }
        if message.content.len() > self.max_message_bytes {
            return Err(ConversationError::MessageTooLarge);
        }
        if self.messages.len() >= self.max_messages {
            return Err(ConversationError::HistoryFull);
        }
        self.messages.push(message);
        Ok(())
    }

    pub fn messages(&self) -> &[ChatMessage] {
        &self.messages
    }

    pub fn remaining_slots(&self) -> usize {
        self.max_messages.saturating_sub(self.messages.len())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn message(id: u64, content: &str) -> ChatMessage {
        ChatMessage {
            id,
            role: MessageRole::User,
            content: content.to_owned(),
            created_at_ms: 1,
            state: MessageState::Complete,
        }
    }

    #[test]
    fn conversation_enforces_history_and_message_limits() {
        let mut chat = Conversation::new(1, "test".into(), 1, 4).unwrap();
        chat.append(message(1, "okay")).unwrap();
        assert_eq!(chat.remaining_slots(), 0);
        assert_eq!(
            chat.append(message(2, "next")),
            Err(ConversationError::HistoryFull)
        );
    }

    #[test]
    fn conversation_rejects_duplicate_and_oversized_messages() {
        let mut chat = Conversation::new(1, "test".into(), 4, 4).unwrap();
        chat.append(message(1, "one")).unwrap();
        assert_eq!(
            chat.append(message(1, "two")),
            Err(ConversationError::DuplicateMessageId)
        );
        assert_eq!(
            chat.append(message(2, "longer")),
            Err(ConversationError::MessageTooLarge)
        );
    }

    #[test]
    fn zero_history_is_rejected() {
        assert_eq!(
            Conversation::new(1, "test".into(), 0, 10).unwrap_err(),
            ConversationError::ZeroHistoryLimit
        );
    }
}
