//! Finds mpv: where the person said it is, else in the usual places, else on the PATH.

use std::path::{Path, PathBuf};

use super::configuration::EngineConfiguration;

const VARIABLE_MARK: char = '%';

pub fn find(chosen: Option<&Path>, configuration: &EngineConfiguration) -> Option<PathBuf> {
    let chosen = chosen.map(Path::to_path_buf).filter(|chosen| chosen.is_file());
    chosen.or_else(|| program(&configuration.executable_name, configuration))
}

/// Another program that lies where mpv does, such as a package manager.
pub fn program(name: &str, configuration: &EngineConfiguration) -> Option<PathBuf> {
    folders(configuration).map(|folder| folder.join(name)).find(|candidate| candidate.is_file())
}

/// The usual places, and then those on the PATH.
pub fn folders(configuration: &EngineConfiguration) -> impl Iterator<Item = PathBuf> + '_ {
    let usual = configuration.search_folders.iter().map(|folder| PathBuf::from(expand(folder)));
    let on_path = std::env::var_os("PATH").unwrap_or_default();
    usual.chain(std::env::split_paths(&on_path).collect::<Vec<_>>())
}

/// The one that is liked best of those that are there.
#[cfg(target_os = "macos")]
pub fn website_reader(configuration: &EngineConfiguration) -> Option<PathBuf> {
    configuration.website_readers.iter().find_map(|reader| program(reader, configuration))
}

/// mpv looks beside itself and in the folders of PATH.
pub fn reads_websites(engine: Option<&Path>, configuration: &EngineConfiguration) -> bool {
    let beside = engine.and_then(Path::parent).map(Path::to_path_buf);
    let known = std::env::var_os("PATH").unwrap_or_default();
    let mut folders = beside.into_iter().chain(std::env::split_paths(&known));
    folders.any(|folder| {
        configuration.website_readers.iter().any(|reader| folder.join(reader).is_file())
    })
}

/// `%ProgramFiles%\mpv` with the variable's value in its place.
fn expand(folder: &str) -> String {
    let parts = folder.split(VARIABLE_MARK).enumerate();
    parts
        .map(|(position, part)| match position % 2 {
            1 => std::env::var(part).unwrap_or_default(),
            _ => part.to_string(),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_variable_is_replaced_by_its_value() {
        std::env::set_var("LONGTAKE_TEST_FOLDER", "C:\\Programs");
        assert_eq!(expand("%LONGTAKE_TEST_FOLDER%\\mpv"), "C:\\Programs\\mpv");
        assert_eq!(expand("D:\\mpv"), "D:\\mpv");
    }
}
