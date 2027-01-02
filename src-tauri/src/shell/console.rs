//! Programs that are started from here open no console window, which only Windows would do.

pub trait WithoutConsole {
    fn without_console(&mut self) -> &mut Self;
}

#[cfg(windows)]
mod windows {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    impl super::WithoutConsole for std::process::Command {
        fn without_console(&mut self) -> &mut Self {
            self.creation_flags(CREATE_NO_WINDOW)
        }
    }

    impl super::WithoutConsole for tokio::process::Command {
        fn without_console(&mut self) -> &mut Self {
            self.creation_flags(CREATE_NO_WINDOW)
        }
    }
}

#[cfg(target_os = "macos")]
mod mac {
    impl super::WithoutConsole for std::process::Command {
        fn without_console(&mut self) -> &mut Self {
            self
        }
    }

    impl super::WithoutConsole for tokio::process::Command {
        fn without_console(&mut self) -> &mut Self {
            self
        }
    }
}
