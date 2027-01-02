//! Every mpv started here ends with this program, even when this program ends in a crash: Windows
//! itself ends what is in a job once nobody holds the job any more.

use std::os::windows::io::{AsRawHandle, RawHandle};
use std::sync::OnceLock;

use tokio::process::{Child, Command};
use windows::Win32::Foundation::HANDLE;
use windows::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
    SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
    JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
};

struct Job(HANDLE);

// SAFETY: a handle of a job may be used from every thread.
unsafe impl Send for Job {}
unsafe impl Sync for Job {}

/// Windows does it alone, so mpv itself needs to be told nothing.
pub fn arguments() -> Vec<String> {
    Vec::new()
}

pub fn spawn(command: &mut Command) -> std::io::Result<Child> {
    let child = command.kill_on_drop(true).spawn()?;
    if let Some(process) = child.raw_handle() {
        bind_handle(process);
    }
    Ok(child)
}

/// For one that was started without the asynchronous kind of command.
pub fn bind(child: &std::process::Child) {
    bind_handle(child.as_raw_handle());
}

fn bind_handle(process: RawHandle) {
    if let Some(job) = job() {
        // SAFETY: both handles are open: the job is never closed, and the child is held here.
        if let Err(problem) = unsafe { AssignProcessToJobObject(job.0, HANDLE(process)) } {
            eprintln!("mpv could outlive this program: {problem}");
        }
    }
}

/// Held until the very end on purpose.
fn job() -> Option<&'static Job> {
    static JOB: OnceLock<Option<Job>> = OnceLock::new();
    JOB.get_or_init(|| create().inspect_err(|problem| eprintln!("no job: {problem}")).ok()).as_ref()
}

fn create() -> windows::core::Result<Job> {
    let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
    limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
    // SAFETY: the limits are read during the call only, and their size is given with them.
    unsafe {
        let job = CreateJobObjectW(None, None)?;
        SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            (&raw const limits).cast(),
            size_of_val(&limits) as u32,
        )?;
        Ok(Job(job))
    }
}
