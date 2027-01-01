//! Where things lie on the disk.

use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

use crate::engine::{configuration, locate};
use crate::extensions::{personal, registry};
use crate::settings::Settings;
use crate::shell::store_package;

/// A test gives a folder of its own here, so that it never meets the person's choices.
const DATA_FOLDER_VARIABLE: &str = "LONGTAKE_DATA_FOLDER";
const SHIPPED_EXTENSIONS: &str = "extensions";
const NEW_VERSIONS: &str = "new-version";
const PANEL_SHADER: &str = "shaders/frosted-panel.glsl";
const INSTALLED_EXTENSIONS: &str = "extensions";
const EXTENSION_STORAGE: &str = "extension-storage";
const OWN_ENGINE_CONFIGURATION: &str = "engine-configuration";

pub struct ProgramPlaces {
    pub data: PathBuf,
    resources: PathBuf,
}

impl ProgramPlaces {
    pub fn find(app: &AppHandle) -> tauri::Result<Self> {
        let data = match std::env::var_os(DATA_FOLDER_VARIABLE) {
            Some(folder) => PathBuf::from(folder),
            None => match store_package::data_folder() {
                Some(folder) => folder,
                None => app.path().app_data_dir()?,
            },
        };
        Ok(Self { data, resources: app.path().resource_dir()? })
    }

    pub fn engine(&self, settings: &Settings) -> Option<PathBuf> {
        let chosen = settings.text("enginePath").map(PathBuf::from);
        locate::find(chosen.as_deref(), configuration::shipped())
    }

    /// The folder with the person's mpv.conf, unless they want to do without it.
    pub fn personal_configuration(&self, settings: &Settings) -> Option<PathBuf> {
        let is_wanted = settings.is_on("usesPersonalConfiguration");
        let engine = self.engine(settings);
        is_wanted.then(|| personal::configuration_folder(engine.as_deref())).flatten()
    }

    pub fn own_engine_configuration(&self) -> PathBuf {
        self.data.join(OWN_ENGINE_CONFIGURATION)
    }

    pub fn extensions(&self, settings: &Settings) -> registry::Places {
        registry::Places {
            shipped: self.resources.join(SHIPPED_EXTENSIONS),
            installed: self.data.join(INSTALLED_EXTENSIONS),
            personal: self.personal_configuration(settings),
        }
    }

    pub fn new_versions(&self) -> PathBuf {
        self.data.join(NEW_VERSIONS)
    }

    /// Lets mpv blur the film behind an open panel.
    pub fn panel_shader(&self) -> PathBuf {
        self.resources.join(PANEL_SHADER)
    }

    pub fn extension_storage(&self) -> PathBuf {
        self.data.join(EXTENSION_STORAGE)
    }
}

/// Every file with one of these names in the person's mpv folder, for presets that need them.
pub fn holds_all(folder: &Path, files: &[String]) -> bool {
    files.iter().all(|file| folder.join(file).is_file())
}
