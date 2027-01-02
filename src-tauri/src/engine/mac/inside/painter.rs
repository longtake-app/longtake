//! The layer that asks mpv to draw. macOS has put OpenGL aside for Metal, and keeps it working; it
//! is what mpv draws with for another program.
#![allow(deprecated)]

use std::ffi::{c_int, c_void};
use std::ptr::{null_mut, NonNull};
use std::sync::{Mutex, OnceLock, PoisonError};

use objc2::rc::Retained;
use objc2::{define_class, msg_send, AnyThread, DefinedClass};
use objc2_core_foundation::CFTimeInterval;
use objc2_core_video::CVTimeStamp;
use objc2_open_gl::{
    CGLChoosePixelFormat, CGLContextObj, CGLCreateContext, CGLLockContext, CGLPixelFormatAttribute,
    CGLPixelFormatObj, CGLSetCurrentContext, CGLUnlockContext,
};
use objc2_quartz_core::{CAAutoresizingMask, CAOpenGLLayer};

use super::library::{Library, Parameter};

/// The names and numbers of `CGLTypes.h`: a graphics card, two pictures, the newer OpenGL.
const ACCELERATED: u32 = 73;
const DOUBLE_BUFFER: u32 = 5;
const PROFILE: u32 = 99;
const NEWER: u32 = 0x3200;
const END: u32 = 0;
/// A Mac without a card of its own, such as one that is only pretended, draws without one.
const WISHES: [&[u32]; 2] =
    [&[ACCELERATED, DOUBLE_BUFFER, PROFILE, NEWER, END], &[DOUBLE_BUFFER, PROFILE, NEWER, END]];

const NEW_PICTURE: u64 = 1;
const TARGET: c_int = 3;
const UPSIDE_DOWN: c_int = 4;
const WAITS: c_int = 12;
const BOUND_TARGET: u32 = 0x8CA6;
const VIEWPORT: u32 = 0x0BA2;

#[link(name = "OpenGL", kind = "framework")]
unsafe extern "C" {
    fn glGetIntegerv(name: u32, values: *mut c_int);
    fn glFlush();
}

#[repr(C)]
struct Target {
    buffer: c_int,
    width: c_int,
    height: c_int,
    format: c_int,
}

/// What mpv calls a render context.
#[derive(Clone, Copy)]
pub struct Picture(pub *mut c_void, pub &'static Library);

// SAFETY: `render.h` allows every thread, one after the other, which the painter sees to.
unsafe impl Send for Picture {}

/// Made for the first film and kept for all others.
#[derive(Clone, Copy)]
struct Tools {
    format: CGLPixelFormatObj,
    context: CGLContextObj,
}

// SAFETY: whoever draws with them locks the context first.
unsafe impl Send for Tools {}
unsafe impl Sync for Tools {}

pub struct Inner {
    tools: Tools,
    picture: Mutex<Option<Picture>>,
}

define_class!(
    #[unsafe(super(CAOpenGLLayer))]
    #[name = "LongtakePainter"]
    #[ivars = Inner]
    pub struct Painter;

    #[allow(non_snake_case)]
    impl Painter {
        #[unsafe(method(copyCGLPixelFormatForDisplayMask:))]
        fn copyCGLPixelFormatForDisplayMask(&self, _mask: u32) -> CGLPixelFormatObj {
            self.ivars().tools.format
        }

        #[unsafe(method(copyCGLContextForPixelFormat:))]
        fn copyCGLContextForPixelFormat(&self, _format: CGLPixelFormatObj) -> CGLContextObj {
            self.ivars().tools.context
        }

        /// Both stay for the next film, so the layer lets go of neither.
        #[unsafe(method(releaseCGLPixelFormat:))]
        fn releaseCGLPixelFormat(&self, _format: CGLPixelFormatObj) {}

        #[unsafe(method(releaseCGLContext:))]
        fn releaseCGLContext(&self, _context: CGLContextObj) {}

        #[unsafe(method(drawInCGLContext:pixelFormat:forLayerTime:displayTime:))]
        fn drawInCGLContext(
            &self,
            context: CGLContextObj,
            _format: CGLPixelFormatObj,
            _time: CFTimeInterval,
            _shown: *const CVTimeStamp,
        ) {
            // SAFETY: the layer gives the context that it got from here.
            unsafe { CGLSetCurrentContext(context) };
            self.draw();
        }
    }
);

impl Painter {
    pub fn new() -> Result<Retained<Self>, String> {
        static TOOLS: OnceLock<Option<Tools>> = OnceLock::new();
        let tools = TOOLS.get_or_init(make_tools).ok_or("this Mac has no OpenGL to draw with")?;
        let painter = Self::alloc().set_ivars(Inner { tools, picture: Mutex::new(None) });
        // SAFETY: the usual way to make a layer.
        let painter: Retained<Self> = unsafe { msg_send![super(painter), init] };
        painter.setOpaque(true);
        painter.setNeedsDisplayOnBoundsChange(true);
        painter.setAutoresizingMask(
            CAAutoresizingMask::LayerWidthSizable | CAAutoresizingMask::LayerHeightSizable,
        );
        Ok(painter)
    }

    pub fn take(&self, picture: Picture) {
        *self.picture() = Some(picture);
    }

    /// Whether mpv has a picture that was not drawn yet. Never once it is closed.
    pub fn has_news(&self) -> bool {
        self.picture().is_some_and(|Picture(place, library)| {
            // SAFETY: nobody lets go of the picture while it is held here.
            unsafe { (library.render_update)(place) & NEW_PICTURE != 0 }
        })
    }

    /// mpv lets go of its picture, which it does only where it has drawn.
    pub fn close(&self) {
        // First the drawing and then the picture, in the order of the layer itself.
        self.with_drawing(|| {
            if let Some(Picture(picture, library)) = self.picture().take() {
                // SAFETY: nobody else has the picture any more.
                unsafe {
                    (library.render_set_update)(picture, None, null_mut());
                    (library.render_free)(picture);
                }
            }
        });
    }

    pub fn with_drawing<Answer>(&self, work: impl FnOnce() -> Answer) -> Answer {
        let context = self.ivars().tools.context;
        // SAFETY: the context is there as long as this program.
        unsafe {
            CGLLockContext(context);
            CGLSetCurrentContext(context);
            let answer = work();
            CGLSetCurrentContext(null_mut());
            CGLUnlockContext(context);
            answer
        }
    }

    fn picture(&self) -> std::sync::MutexGuard<'_, Option<Picture>> {
        self.ivars().picture.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn draw(&self) {
        let picture = self.picture();
        let Some(Picture(place, library)) = *picture else { return };
        let (mut buffer, mut viewport) = (0, [0; 4]);
        let (mut upside_down, mut waits): (c_int, c_int) = (1, 0);
        // SAFETY: the layer has made its context the one that is drawn in, every place that is
        // written to is as large as is asked for, and the list ends with a zero.
        unsafe {
            glGetIntegerv(BOUND_TARGET, &mut buffer);
            glGetIntegerv(VIEWPORT, viewport.as_mut_ptr());
            let [_, _, width, height] = viewport;
            let mut target = Target { buffer, width, height, format: 0 };
            let mut parameters = [
                Parameter { kind: TARGET, data: (&raw mut target).cast() },
                Parameter { kind: UPSIDE_DOWN, data: (&raw mut upside_down).cast() },
                Parameter { kind: WAITS, data: (&raw mut waits).cast() },
                Parameter { kind: 0, data: null_mut() },
            ];
            (library.render)(place, parameters.as_mut_ptr());
            glFlush();
            (library.render_report_swap)(place);
        }
    }
}

fn make_tools() -> Option<Tools> {
    for wish in WISHES {
        let mut wish: Vec<_> = wish.iter().map(|each| CGLPixelFormatAttribute(*each)).collect();
        let (mut format, mut found, mut context) = (null_mut(), 0, null_mut());
        // SAFETY: the list ends with a zero, and every place is there during the calls.
        unsafe {
            let wish = NonNull::from(wish.as_mut_slice()).cast();
            CGLChoosePixelFormat(wish, NonNull::from(&mut format), NonNull::from(&mut found));
            if format.is_null() {
                continue;
            }
            CGLCreateContext(format, null_mut(), NonNull::from(&mut context));
        }
        if !context.is_null() {
            return Some(Tools { format, context });
        }
    }
    None
}
