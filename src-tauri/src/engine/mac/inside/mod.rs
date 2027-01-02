//! mpv inside of this program. It reads the person's mpv.conf and is spoken to over its socket as
//! if it were a program of its own; only its picture comes here, and `canvas` shows it.

pub mod canvas;
pub mod choices;
pub mod library;
mod painter;

use std::ffi::CString;
use std::ptr::null;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex, PoisonError};

use tauri::AppHandle;
use tokio::sync::{oneshot, watch};

use canvas::Canvas;
use choices::Choices;
use library::{Handle, Library, FOREVER, SHUTDOWN};

/// None once mpv is gone, so that nobody speaks to it any more.
type Living = Arc<Mutex<Option<Handle>>>;

pub struct Inside {
    identifier: u32,
    library: &'static Library,
    living: Living,
    gone: watch::Receiver<bool>,
}

impl Inside {
    pub async fn start(
        app: &AppHandle,
        library: &'static Library,
        window: isize,
        arguments: &[String],
    ) -> Result<Self, String> {
        static STARTS: AtomicU32 = AtomicU32::new(1);
        let choices = Choices::read(arguments);
        let handle = prepare(library, &choices)?;
        let canvas = match open_canvas(app, library, handle, window).await {
            Ok(canvas) => canvas,
            Err(problem) => {
                library.end(handle);
                return Err(problem);
            }
        };
        let living = Living::new(Mutex::new(Some(handle)));
        let (tell_gone, gone) = watch::channel(false);
        let inside = Self {
            identifier: STARTS.fetch_add(1, Ordering::Relaxed),
            library,
            living: living.clone(),
            gone,
        };
        for (position, file) in choices.files.iter().enumerate() {
            let way = if position == 0 { "replace" } else { "append" };
            inside.ask(&["loadfile", file, way]);
        }
        let app = app.clone();
        std::thread::spawn(move || {
            while library.next_event(handle, FOREVER) != SHUTDOWN {}
            living.lock().unwrap_or_else(PoisonError::into_inner).take();
            // First its picture and then mpv itself, or it would wait for the picture for ever.
            canvas.close(&app);
            library.end(handle);
            let _ = tell_gone.send(true);
        });
        Ok(inside)
    }

    pub fn identifier(&self) -> u32 {
        self.identifier
    }

    pub async fn wait(&mut self) {
        let _ = self.gone.wait_for(|is_gone| *is_gone).await;
    }

    pub fn quit(&self) {
        self.ask(&["quit"]);
    }

    fn ask(&self, words: &[&str]) {
        let living = self.living.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some(problem) = living.and_then(|handle| self.library.command(handle, words).err()) {
            eprintln!("mpv: {problem}");
        }
    }
}

/// Nobody is left to speak to it.
impl Drop for Inside {
    fn drop(&mut self) {
        self.quit();
    }
}

fn prepare(library: &'static Library, choices: &Choices) -> Result<Handle, String> {
    let point = CString::new("C").expect("there is no zero in it");
    // SAFETY: only how numbers are written is changed, without which mpv does not begin.
    unsafe { libc::setlocale(libc::LC_NUMERIC, point.as_ptr()) };
    let handle = library.create().ok_or("mpv could not be made")?;
    let prepared = choices.give(library, handle).and_then(|()| library.begin(handle));
    prepared.map(|()| handle).inspect_err(|_| library.end(handle))
}

async fn open_canvas(
    app: &AppHandle,
    library: &'static Library,
    handle: Handle,
    window: isize,
) -> Result<Canvas, String> {
    let (answer, answered) = oneshot::channel();
    let open = move || {
        let _ = answer.send(Canvas::open(library, handle, window));
    };
    app.run_on_main_thread(open).map_err(|problem| problem.to_string())?;
    answered.await.map_err(|problem| problem.to_string())?
}

/// For a call that takes a list of texts and ends with null.
fn texts(words: &[&str]) -> Result<Vec<CString>, String> {
    words.iter().map(|word| CString::new(*word).map_err(|problem| problem.to_string())).collect()
}

fn addresses(texts: &[CString]) -> Vec<*const std::ffi::c_char> {
    texts.iter().map(|text| text.as_ptr()).chain([null()]).collect()
}
