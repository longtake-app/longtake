//! What the page may ask of the engine. mpv can start programs and load scripts when it is told
//! to, so only the commands a player needs go through.

use serde_json::Value;

use super::configuration::EngineConfiguration;

const LOADING: &str = "loadfile";
/// The command, the file and whether it replaces or follows; what may come after are options.
const LONGEST_LOADING: usize = 3;
const PROPERTY_COMMANDS: [&str; 3] = ["set_property", "add", "cycle"];

pub fn check(command: &[Value], configuration: &EngineConfiguration) -> Result<(), String> {
    let name = command.first().and_then(Value::as_str).unwrap_or_default();
    if !configuration.allowed_commands.iter().any(|allowed| allowed == name) {
        return Err(format!("the command \"{name}\" is not allowed"));
    }
    if name == LOADING && command.len() > LONGEST_LOADING {
        return Err("a file is loaded without options of its own".to_string());
    }
    let property = command.get(1).and_then(Value::as_str).unwrap_or_default();
    let is_protected = configuration
        .protected_properties
        .iter()
        .any(|protected| property.starts_with(protected.as_str()));
    if PROPERTY_COMMANDS.contains(&name) && is_protected {
        return Err(format!("the property \"{property}\" is protected"));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::configuration::shipped;
    use serde_json::json;

    fn is_allowed(command: Value) -> bool {
        check(command.as_array().unwrap(), shipped()).is_ok()
    }

    #[test]
    fn a_player_can_be_played() {
        assert!(is_allowed(json!(["seek", 10, "relative"])));
        assert!(is_allowed(json!(["set_property", "pause", true])));
    }

    #[test]
    fn nothing_can_be_started_through_the_page() {
        for command in ["run", "subprocess", "load-script", "load-config-file", ""] {
            assert!(!is_allowed(json!([command, "calc.exe"])), "{command}");
        }
        assert!(!is_allowed(json!(["set_property", "options/scripts", "a.lua"])));
        assert!(!is_allowed(json!(["loadfile", "a.mkv", "replace", -1, "scripts=a.lua"])));
        assert!(!is_allowed(json!([])));
    }
}
