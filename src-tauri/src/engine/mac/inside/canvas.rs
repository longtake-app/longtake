//! The place of the picture in our window, below the page. It is opened on the main thread; each
//! new picture is drawn on a thread of its own, so that the page never waits for the film.

use std::ffi::{c_int, c_void, CStr};
use std::ptr::null_mut;
use std::sync::mpsc::{channel, Receiver, Sender};

use objc2::rc::Retained;
use objc2::MainThreadMarker;
use objc2_app_kit::{NSAutoresizingMaskOptions, NSView, NSWindow, NSWindowOrderingMode};
use objc2_quartz_core::CATransaction;
use tauri::AppHandle;

use super::library::{Handle, Library, Parameter};
use super::painter::{Painter, Picture};

const API: c_int = 1;
const WITH_OPENGL: c_int = 2;
const OPENGL: &CStr = c"opengl";

#[repr(C)]
struct WithOpenGl {
    find: unsafe extern "C" fn(*mut c_void, *const std::ffi::c_char) -> *mut c_void,
    context: *mut c_void,
}

pub struct Canvas {
    view: Retained<NSView>,
    painter: Retained<Painter>,
    /// mpv holds its address and says with it that there is a new picture.
    waker: *mut Sender<()>,
}

// SAFETY: the view is touched on the main thread only, and the painter guards what it holds.
unsafe impl Send for Canvas {}

impl Canvas {
    pub fn open(library: &'static Library, handle: Handle, window: isize) -> Result<Self, String> {
        let main = MainThreadMarker::new().ok_or("not on the main thread")?;
        // SAFETY: the one window of this program, which is there as long as its loop runs.
        let window = unsafe { (window as *const NSWindow).as_ref() }.ok_or("no window")?;
        let content = window.contentView().ok_or("an empty window")?;
        let painter = Painter::new()?;
        let (waker, woken) = channel();
        let waker = Box::into_raw(Box::new(waker));
        let picture = begin(library, handle, &painter, waker).inspect_err(|_| {
            // SAFETY: nobody has got to know the address.
            drop(unsafe { Box::from_raw(waker) });
        })?;
        painter.take(picture);
        painter.setContentsScale(window.backingScaleFactor());

        let view = NSView::initWithFrame(main.alloc(), content.bounds());
        view.setLayer(Some(&painter));
        view.setWantsLayer(true);
        view.setAutoresizingMask(
            NSAutoresizingMaskOptions::ViewWidthSizable
                | NSAutoresizingMaskOptions::ViewHeightSizable,
        );
        content.addSubview_positioned_relativeTo(&view, NSWindowOrderingMode::Below, None);
        let canvas = Self { view, painter, waker };
        canvas.follow(woken);
        Ok(canvas)
    }

    /// Ends by itself when the waker is gone.
    fn follow(&self, woken: Receiver<()>) {
        let painter = Shared(self.painter.clone());
        std::thread::spawn(move || {
            let painter = painter;
            while woken.recv().is_ok() {
                while woken.try_recv().is_ok() {}
                if painter.0.has_news() {
                    painter.0.display();
                    CATransaction::flush();
                }
            }
        });
    }

    /// From every thread. After this mpv may be ended.
    pub fn close(self, app: &AppHandle) {
        self.painter.close();
        // SAFETY: mpv was told to forget the address when its picture was let go.
        drop(unsafe { Box::from_raw(self.waker) });
        let view = Shared(self.view);
        let _ = app.run_on_main_thread(move || {
            let view = view;
            view.0.removeFromSuperview();
        });
    }
}

struct Shared<Object>(Retained<Object>);

// SAFETY: as for the canvas.
unsafe impl<Object> Send for Shared<Object> {}

fn begin(
    library: &'static Library,
    handle: Handle,
    painter: &Painter,
    waker: *mut Sender<()>,
) -> Result<Picture, String> {
    let mut with = WithOpenGl { find: find_drawing_call, context: null_mut() };
    let mut parameters = [
        Parameter { kind: API, data: OPENGL.as_ptr().cast_mut().cast() },
        Parameter { kind: WITH_OPENGL, data: (&raw mut with).cast() },
        Parameter { kind: 0, data: null_mut() },
    ];
    let mut picture = null_mut();
    // SAFETY: the list ends with a zero, and everything in it outlives the call.
    let made = painter.with_drawing(|| unsafe {
        (library.render_create)(&mut picture, handle.0, parameters.as_mut_ptr())
    });
    library.proven(made)?;
    // SAFETY: the waker is there until mpv has let go of its picture.
    unsafe { (library.render_set_update)(picture, Some(wake), waker.cast()) };
    Ok(Picture(picture, library))
}

/// mpv calls this from any thread, and nothing of mpv may be called in it.
unsafe extern "C" fn wake(waker: *mut c_void) {
    let waker = unsafe { &*waker.cast::<Sender<()>>() };
    let _ = waker.send(());
}

unsafe extern "C" fn find_drawing_call(
    _: *mut c_void,
    name: *const std::ffi::c_char,
) -> *mut c_void {
    // SAFETY: OpenGL is a part of this program already, so its calls are found among ours.
    unsafe { libc::dlsym(libc::RTLD_DEFAULT, name) }
}
