//! The library of the person's own mpv: the few calls of it that are needed here. What each one
//! does stands in `client.h` and `render.h` of mpv.

use std::ffi::{c_double, c_int, c_void, CStr, CString};
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use super::{addresses, texts};

const NAMES: [&str; 2] = ["libmpv.2.dylib", "libmpv.dylib"];
const FOLDER: &str = "lib";
pub const SHUTDOWN: c_int = 1;
pub const FOREVER: f64 = -1.0;

/// One mpv. It may be used from every thread, until it is ended.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Handle(pub *mut c_void);

// SAFETY: `client.h` says that its calls are safe from every thread.
unsafe impl Send for Handle {}
unsafe impl Sync for Handle {}

#[repr(C)]
pub struct Parameter {
    pub kind: c_int,
    pub data: *mut c_void,
}

/// A text that ends with zero, as C writes it.
type Text = std::ffi::c_char;
type Update = Option<unsafe extern "C" fn(*mut c_void)>;

pub struct Library {
    create: unsafe extern "C" fn() -> *mut c_void,
    initialize: unsafe extern "C" fn(*mut c_void) -> c_int,
    terminate_destroy: unsafe extern "C" fn(*mut c_void),
    load_config_file: unsafe extern "C" fn(*mut c_void, *const Text) -> c_int,
    command: unsafe extern "C" fn(*mut c_void, *const *const Text) -> c_int,
    wait_event: unsafe extern "C" fn(*mut c_void, c_double) -> *const c_int,
    error_string: unsafe extern "C" fn(c_int) -> *const Text,
    pub render_create: unsafe extern "C" fn(*mut *mut c_void, *mut c_void, *mut Parameter) -> c_int,
    pub render_set_update: unsafe extern "C" fn(*mut c_void, Update, *mut c_void),
    pub render_update: unsafe extern "C" fn(*mut c_void) -> u64,
    pub render: unsafe extern "C" fn(*mut c_void, *mut Parameter) -> c_int,
    pub render_report_swap: unsafe extern "C" fn(*mut c_void),
    pub render_free: unsafe extern "C" fn(*mut c_void),
}

impl Library {
    /// None for an mpv that brings no library, as the one in an app of its own. What was opened
    /// once stays open.
    pub fn beside(program: &Path) -> Option<&'static Self> {
        static KNOWN: Mutex<Vec<(PathBuf, &'static Library)>> = Mutex::new(Vec::new());
        // Homebrew shows only a link in the folder where mpv is found.
        let program = program.canonicalize().ok()?;
        let folder = program.parent()?.parent()?.join(FOLDER);
        let file = NAMES.iter().map(|name| folder.join(name)).find(|file| file.is_file())?;
        let mut known = KNOWN.lock().unwrap();
        if let Some((_, library)) = known.iter().find(|(place, _)| *place == file) {
            return Some(library);
        }
        let opened = Self::open(&file).inspect_err(|problem| eprintln!("{problem}")).ok()?;
        let library: &'static Self = Box::leak(Box::new(opened));
        known.push((file, library));
        Some(library)
    }

    fn open(file: &Path) -> Result<Self, String> {
        let name = CString::new(file.as_os_str().as_bytes()).map_err(|each| each.to_string())?;
        // SAFETY: the person's own mpv is trusted as much as when it is started as a program.
        let place = unsafe { libc::dlopen(name.as_ptr(), libc::RTLD_NOW | libc::RTLD_LOCAL) };
        if place.is_null() {
            return Err(last_problem());
        }
        // SAFETY: the calls have been the same since the second version of the library, whose
        // number is in the name of the file, and the types above are those of its headers.
        unsafe {
            Ok(Self {
                create: find(place, c"mpv_create")?,
                initialize: find(place, c"mpv_initialize")?,
                terminate_destroy: find(place, c"mpv_terminate_destroy")?,
                load_config_file: find(place, c"mpv_load_config_file")?,
                command: find(place, c"mpv_command")?,
                wait_event: find(place, c"mpv_wait_event")?,
                error_string: find(place, c"mpv_error_string")?,
                render_create: find(place, c"mpv_render_context_create")?,
                render_set_update: find(place, c"mpv_render_context_set_update_callback")?,
                render_update: find(place, c"mpv_render_context_update")?,
                render: find(place, c"mpv_render_context_render")?,
                render_report_swap: find(place, c"mpv_render_context_report_swap")?,
                render_free: find(place, c"mpv_render_context_free")?,
            })
        }
    }

    pub fn create(&self) -> Option<Handle> {
        // SAFETY: a call without conditions.
        let handle = unsafe { (self.create)() };
        (!handle.is_null()).then_some(Handle(handle))
    }

    pub fn begin(&self, handle: Handle) -> Result<(), String> {
        // SAFETY: the handle is one that `create` gave and that was not ended.
        self.proven(unsafe { (self.initialize)(handle.0) })
    }

    pub fn load(&self, handle: Handle, file: &Path) -> Result<(), String> {
        let name = CString::new(file.as_os_str().as_bytes()).map_err(|each| each.to_string())?;
        // SAFETY: as above, and the text outlives the call.
        self.proven(unsafe { (self.load_config_file)(handle.0, name.as_ptr()) })
    }

    pub fn command(&self, handle: Handle, words: &[&str]) -> Result<(), String> {
        let texts = texts(words)?;
        // SAFETY: as above, and the list ends with null.
        self.proven(unsafe { (self.command)(handle.0, addresses(&texts).as_ptr()) })
    }

    /// The number of what happened, which is the first thing in every event.
    pub fn next_event(&self, handle: Handle, seconds: f64) -> c_int {
        // SAFETY: as above; the event is there until the next call, and it is never null.
        unsafe { *(self.wait_event)(handle.0, seconds) }
    }

    pub fn end(&self, handle: Handle) {
        // SAFETY: as above, and nobody uses the handle after this.
        unsafe { (self.terminate_destroy)(handle.0) }
    }

    pub fn proven(&self, answer: c_int) -> Result<(), String> {
        if answer >= 0 {
            return Ok(());
        }
        // SAFETY: mpv has a text that stays for every number.
        let text = unsafe { CStr::from_ptr((self.error_string)(answer)) };
        Err(text.to_string_lossy().into_owned())
    }
}

/// # Safety
/// `Call` is the type of the call with this name.
unsafe fn find<Call: Copy>(library: *mut c_void, name: &CStr) -> Result<Call, String> {
    let place = unsafe { libc::dlsym(library, name.as_ptr()) };
    if place.is_null() {
        return Err(last_problem());
    }
    assert_eq!(size_of::<Call>(), size_of::<*mut c_void>());
    Ok(unsafe { std::mem::transmute_copy(&place) })
}

fn last_problem() -> String {
    // SAFETY: the text is there until the next call.
    let text = unsafe { libc::dlerror() };
    if text.is_null() {
        return "the library of mpv cannot be read".to_string();
    }
    unsafe { CStr::from_ptr(text) }.to_string_lossy().into_owned()
}
