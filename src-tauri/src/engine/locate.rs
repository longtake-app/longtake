//! Finds mpv: where the person said it is, else in the usual places, else on the PATH.

use std::path::{Path, PathBuf};

use super::configuration::EngineConfiguration;

const VARIABLE_MARK: char = '%';

pub fn find(chosen: Option<&Path>, configuration: &EngineConfiguration) -> Option<PathBuf> {
    let chosen = chosen.map(Path::to_path_buf).into_iter();
    let usual = configuration.search_folders.iter().map(|folder| PathBuf::from(expand(folder)));
    let on_path = std::env::var_os("PATH").unwrap_or_default();
    let candidates = usual
        .chain(std::env::split_paths(&on_path))
        .map(|folder| folder.join(&configuration.executable_name));
    chosen.chain(candidates).find(|candidate| candidate.is_file())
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
        std::env::set_var("REELIGHT_TEST_FOLDER", "C:\\Programs");
        assert_eq!(expand("%REELIGHT_TEST_FOLDER%\\mpv"), "C:\\Programs\\mpv");
        assert_eq!(expand("D:\\mpv"), "D:\\mpv");
    }
}
