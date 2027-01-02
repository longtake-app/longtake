# Longtake on a Mac

The branch `mac` is where the port to macOS grows. The code there compiles on a Mac and its tests
run. What is missing is listed below, the largest part first. Windows stays as it is: every change
here has to keep `npm run check` passing on Windows too, and `check.yml` proves that for each pull
request.

## Start

You need Xcode's command line tools, [Rust](https://rustup.rs), Node 24 and mpv.

```bash
xcode-select --install
brew install mpv
git clone -b mac https://github.com/longtake-app/longtake.git
cd longtake
npm ci
npx tauri dev
```

`npx tauri dev -- -- /path/to/film.mkv` opens a film at once. `npx tauri build --bundles app` makes
`Longtake.app` in `src-tauri/target/release/bundle/macos`.

Work on a branch of your own and open the pull request against `mac`, not `main`.

If you work with a coding assistant, [MAC-PROMPT.md](MAC-PROMPT.md) is a text to start it with.

The workflow [mac.yml](../.github/workflows/mac.yml) runs on a Mac of GitHub for each push and each
pull request to `mac`. It compiles, runs the tests, opens the app with a film
([open.sh](../testing/mac/open.sh)) and keeps pictures of the screen and the app under "Artifacts".

## What Longtake does, and what of it a Mac has

[README.md](../README.md#features) lists the features for people. Here is where each one lives, and
what we expect of it on a Mac. "Shared" is code without anything of Windows in it, which still has to
be tried on a real Mac.

| Feature                                               | Code                                   | On a Mac                         |
| ----------------------------------------------------- | -------------------------------------- | -------------------------------- |
| Playing, seek bar, chapters, skip buttons             | `engine`, `src/player`, `src/controls` | shared, but see part 1           |
| Thumbnails on the seek bar                            | `preview`                              | shared                           |
| History, continue watching, next episode              | `history`, `src/welcome`               | shared                           |
| Two subtitles at once, their look and delay           | `src/subtitles`                        | shared; the font list is missing |
| The person's own `mpv.conf`, `input.conf` and scripts | `extensions/personal.rs`               | reads `~/.config/mpv`            |
| Extensions: panels, effects, scripts                  | `extensions`, `extension-host`         | shared                           |
| The extension store, GitHub projects and updates      | `extensions/sources`                   | shared                           |
| Phone remote                                          | `phone`, `src/handset`                 | shared                           |
| Google Cast                                           | `cast`                                 | needs its own encoders, part 4   |
| Installing and updating mpv                           | `engine/updates.rs`                    | through Homebrew                 |
| 12 themes, 38 languages, settings                     | `config/themes.json`, `languages`      | shared                           |
| RTX Video HDR                                         | `src/engine/trueHdr.ts`                | Windows only                     |
| Media keys, default player, HDR of the screen         | `shell`                                | missing, parts 3 and 4           |
| Installer and updates of Longtake itself              | `setup`, `renewal`                     | missing, part 5                  |

### Extensions and the store

[EXTENSIONS.md](EXTENSIONS.md) is the whole description. In short:

- A **panel** is a web page in a sandbox beside the video, with only the permissions it asks for. An
  **effect** is a GLSL shader for mpv. A **script** is Lua or JavaScript for mpv and can do anything.
- The **store** is a project of its own, [longtake-app/extensions](https://github.com/longtake-app/extensions).
  The app loads its list and installs only files whose SHA-256 is in it. The same list serves both
  systems, so nothing has to be published twice.
- The list doesn't say yet for which system an extension is. A script that starts a program of Windows
  would be offered on a Mac too. That needs a field in `extension.json` before a Mac version is
  released, and a change in both projects, so please open an issue for it first.

## How the two systems stand side by side

What only one system knows is in two files with the same functions: the one for Windows in its
usual place, the one for a Mac in the folder `mac` beside it. `mod.rs` takes the right one.

| Part                          | On a Mac now                                                 |
| ----------------------------- | ------------------------------------------------------------ |
| `engine/mac/pipe.rs`          | done: mpv is spoken to over a socket in the temporary folder |
| `phone/mac/adapters.rs`       | done: finds the home network for the phone remote            |
| `shell/mac/system.rs`         | done: the version of macOS for a report                      |
| `shell/mac/store_package.rs`  | nothing to do: the Microsoft Store is for Windows            |
| `shell/mac/edge.rs`           | gives the `NSWindow`; macOS draws corners and shadow         |
| `engine/mac/surface.rs`       | **missing:** mpv opens a window of its own                   |
| `engine/mac/together.rs`      | partly: mpv could outlive a crash of Longtake                |
| `shell/mac/media_controls.rs` | missing: media keys and "Now Playing"                        |
| `shell/mac/default_player.rs` | missing: opening films from the Finder                       |
| `shell/mac/fonts.rs`          | missing: the list of fonts for subtitles is empty            |
| `shell/mac/screen.rs`         | missing: whether the screen shows HDR                        |

Settings that differ are in `config/engine.mac.json`, laid over `config/engine.json`, and in
`src-tauri/tauri.macos.conf.json`, which Tauri lays over `tauri.conf.json`.

## 1. The picture inside the window

On Windows, mpv runs as a program of its own and draws into our window, which gets its handle with
`--wid`. The page lies above it and is see-through. macOS has no such way between two programs, and
mpv's own `--wid` does not work there today
([mpv #17221](https://github.com/mpv-player/mpv/pull/17221) is about bringing it back for libmpv).

The way we suggest:

1. Load `libmpv` into Longtake (Homebrew's mpv brings `libmpv.dylib`).
2. Put an `NSView` below the web view in the same `NSWindow` and draw into it with the
   [render API](https://github.com/mpv-player/mpv/blob/master/include/mpv/render.h). The web view is
   transparent already (`macOSPrivateApi`).
3. Give libmpv the same options as now, `--input-ipc-server` among them. mpv opens that socket in the
   library as it does in the program, so `connection.rs` and everything above it can stay as it is.

Only `launch.rs`, `surface.rs`, `together.rs` and the part of `controller.rs` that holds the process
should have to change. We have read mpv's code for this but not tried it. To find out early: HDR,
and how smooth a 4K film stays, because the render API draws through OpenGL.

The mpv for seek bar pictures (`preview/maker.rs`) and for casting (`cast/encoder.rs`) has no window
and can stay a program.

## 2. What a Mac expects

- **Window buttons:** ours are on the right, as on Windows. A Mac has them on the left
  (`src/window/WindowButtons.tsx`, or Tauri's `TitleBarStyle::Overlay`).
- **Keys:** Command instead of Control (`config/shortcuts.json`, `src/keyboard/keyNames.ts`).
- **Menu bar:** About, Settings and Quit.
- **Closing:** Command+Q has to save the place in the film, as the close button does
  (`shell/window.rs`, `leave`).

## 3. Opening films from the Finder

`bundle.fileAssociations` in `tauri.macos.conf.json` names the kinds of file, which are in
`config/application.json`. macOS hands the file over as `RunEvent::Opened` and not on the command
line, so `lib.rs` has to pass it to `shell::playing::open`.

## 4. The smaller parts

- **Media keys:** `MPNowPlayingInfoCenter` and `MPRemoteCommandCenter`. `shell/media_controls.rs`
  shows which commands each key gives.
- **Fonts:** CoreText, with the same answer as `shell/fonts.rs`.
- **HDR:** `NSScreen.maximumPotentialExtendedDynamicRangeColorComponentValue`.
- **Casting:** `config/cast.json` names encoders of Windows and writes its trial to `NUL`. A Mac needs
  `h264_videotoolbox` and `/dev/null`, in a `cast.mac.json` like that of the engine.
- **Homebrew on Intel** lies in `/usr/local`, and `packageManager` in `engine.mac.json` names the
  place on Apple silicon only.
- **Words:** some texts in `languages/` say "Windows".

## 5. Giving it to people

- Updates of the app itself are off on a Mac (`renewal::is_possible`), because `renewal` runs an
  installer for Windows.
- The app is signed for the own computer only. Without an Apple Developer account macOS warns whoever
  downloads it. Nothing is decided here, so please ask before you plan around it.

## When a part is done

Take its line out of this page. When the last one is gone, `allow(dead_code)` at the top of `lib.rs`
goes as well. The rules for code are in [STRUCTURE.md](STRUCTURE.md), and why things are as they are
is in [DECISIONS.md](DECISIONS.md).
