//! Unicode-safe editing primitives shared by the built-in chat keyboard.
pub fn apply_key(prefix: &str, selected: &str, suffix: &str, key: &str) -> String {
    let mut left = prefix.to_owned();
    match key {
        "BACKSPACE" if selected.is_empty() => {
            left.pop();
        }
        "BACKSPACE" => {}
        "ENTER" => left.push('\n'),
        "SPACE" => left.push(' '),
        "SHIFT" => {}
        value => left.push_str(value),
    }
    left.push_str(suffix);
    left
}

#[cfg(test)]
mod tests {
    use super::apply_key;

    #[test]
    fn inserts_vietnamese_characters_without_corrupting_utf8() {
        assert_eq!(apply_key("Xin ", "", "bạn", "đ"), "Xin đbạn");
    }

    #[test]
    fn backspace_removes_one_unicode_character() {
        assert_eq!(apply_key("chàođ", "", "!", "BACKSPACE"), "chào!");
    }

    #[test]
    fn replaces_selected_text() {
        assert_eq!(apply_key("xin ", "bạn", " nhé", "mình"), "xin mình nhé");
    }

    #[test]
    fn enter_inserts_newline() {
        assert_eq!(apply_key("a", "", "b", "ENTER"), "a\nb");
    }
}

// End of the shared keyboard editing module.
