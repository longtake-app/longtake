# Longtake on a Mac

The branch `mac` is where the port to macOS grows. The app opens there, plays films inside its window
and has most of its features. It was written without a Mac: GitHub's Macs compiled it, ran its tests
and opened it. **Nobody has used it by hand yet**, and that is where you come in.

Windows stays as it is. Every change here has to keep `npm run check` passing on Windows too, and
`check.yml` proves that for each pull request.

## Start

You need Xcode's command line tools, [Rust](https://rustup.rs), Node 24 and mpv.

```bash
xcode-select --install
brew install mpv
git clone -b mac https://github.com/longtake-app/longtake.git
cd longtake
npm ci
npx tauri build --debug --bundles app
open src-tauri/target/debug/bundle/macos/Longtake.app
```

`npx tauri dev` is quicker while you change things, but the Finder and the default player need the
built app. To keep a trial away from your own settings, set `LONGTAKE_DATA_FOLDER` to another folder.

Work on a branch of your own and open the pull request against `mac`, not `main`. If you work with a
coding assistant, [MAC-PROMPT.md](MAC-PROMPT.md) is a text to start it with.

[mac.yml](../.github/workflows/mac.yml) runs on a Mac of GitHub for each push and each pull request to
`mac`. It compiles, tests, opens the app with a film ([open.sh](../testing/mac/open.sh)) and keeps
pictures of the screen and the app under "Artifacts".

## What is left

The port waits for somebody with a Mac. In this order:

1. **Use it by hand** and write down what you see: [the list](#what-to-try-by-hand-first) below. Nothing
   after this is worth much before a film is known to look right and to run smoothly on a real Mac.
2. **Repair what that shows**, each with a pull request to `mac`.
3. **HDR**, which mpv brings down to usual colours for now (`engine/mac/inside/painter.rs`).
4. **Small things that are known:** the menu bar speaks English only (`shell/mac/menu.rs`), options such
   as `--playlist=` don't reach mpv, and the window has to follow when it moves to a screen with
   another scale.
5. **Homebrew.** The recipe is written ([longtake.rb](../development/homebrew/longtake.rb)) and tried by
   [homebrew.yml](../.github/workflows/homebrew.yml). The project `longtake-app/homebrew-tap`, from which
   people would install it, is not there yet: a maintainer makes it once 1 and 2 are done.
   The recipe doesn't build yet: Homebrew builds in a sandbox, in which `tauri build` may not watch files
   (`FSEventStreamStart returned false`). Not tried yet: the page with `npm run build`, the program with
   `cargo build --release --features tauri/custom-protocol`, and the app folder put together by the recipe.
6. **Into `main`.** The branch passes every check on Windows, also with the real mpv. When it goes in,
   [MAC-PROMPT.md](MAC-PROMPT.md) is taken out, and both systems are worked on together, as
   [CONTRIBUTING.md](../CONTRIBUTING.md#windows-and-macos) says.
7. **Giving it to people:** a download on the website with what to do at the first start, and updates of
   Longtake itself. Signing with an Apple Developer account is a decision of the maintainer.

`main` goes on meanwhile. Before you begin, and now and then, take it in: `git merge origin/main`.

## What works, and how we know

"Seen" means on a Mac of GitHub, in a picture or by asking mpv. "Written" means that it compiles and its
tests pass on a Mac, and nobody has seen it work.

| Feature                                           | Code                                | On a Mac                          |
| ------------------------------------------------- | ----------------------------------- | --------------------------------- |
| The window, its buttons, the home page            | `shell/mac/edge.rs`, `src/window`   | seen                              |
| A film inside the window                          | `engine/mac/inside`                 | seen, with OpenGL in software     |
| Controls, seek bar, queue                         | `src/controls`, `src/player`        | seen, not pressed by hand         |
| A film from the Finder                            | `shell/mac/events.rs`               | seen                              |
| Now Playing and the media keys                    | `shell/mac/media_controls.rs`       | its sign was seen in the menu bar |
| No mpv is left behind after a crash               | `engine/mac/together.rs`            | seen                              |
| Menu bar, Command instead of Control              | `shell/mac/menu.rs`, `src/keyboard` | menu seen, keys written           |
| Default player                                    | `shell/mac/default_player.rs`       | written                           |
| Fonts for subtitles                               | `shell/mac/fonts.rs`                | tested with the fonts of a Mac    |
| Whether the screen shows HDR                      | `shell/mac/display.rs`              | written                           |
| Google Cast                                       | `cast`, `config/cast.mac.json`      | written                           |
| Phone remote                                      | `phone/mac/adapters.rs`             | its tests pass                    |
| Installing and updating mpv                       | `engine/updates.rs`                 | written, through Homebrew         |
| History, two subtitles, extensions, store, themes | shared with Windows                 | written                           |
| The person's `mpv.conf`, `input.conf` and scripts | reads `~/.config/mpv`               | written                           |
| Progress on the icon in the Dock                  | `shell/taskbar.rs`                  | written                           |
| RTX Video HDR                                     | `src/engine/trueHdr.ts`             | Windows only                      |
| Updates of Longtake itself, an installer          | `renewal`                           | missing                           |

## How the two systems stand side by side

What only one system knows is in two files with the same functions: the one for Windows in its
usual place, the one for a Mac in the folder `mac` beside it. `mod.rs` takes the right one.

Settings that differ are in `config/engine.mac.json` and `config/cast.mac.json`, laid over the file
without `mac`, and in `src-tauri/tauri.macos.conf.json`, which Tauri lays over `tauri.conf.json`. A text
that names something of Windows has a sister with `OnMac` at the end of its name in `languages/`.

## The picture inside the window

On Windows, mpv is a program of its own that draws into our window with `--wid`. macOS has no such way
between two programs, and mpv's `--wid` does not work there today
([mpv #17221](https://github.com/mpv-player/mpv/pull/17221)). So on a Mac mpv is a library:

1. `library.rs` opens the `libmpv` that Homebrew puts beside mpv. An mpv without one, such as an
   `mpv.app`, runs as a program with a window of its own.
2. `choices.rs` gives mpv the same options as on Windows, in a file, and in a section that mpv reads
   after the person's `mpv.conf`. Otherwise their file would win over what the window needs.
3. `canvas.rs` puts a view below the page, which is see-through, and `painter.rs` is the layer in which
   mpv draws.
4. mpv opens the same socket as the program does, so everything above it is shared with Windows.

mpv's own `--vo=gpu-next` crashes on the pretended graphics card of GitHub's Macs, by itself and
without Longtake. It says nothing about a real Mac.

Films are slow and drop pictures on GitHub's Macs, because they draw without a graphics card (mpv
names the `Apple Software Renderer`). How smooth a film is can only be seen on yours.

## What to try by hand first

1. **Is the picture right?** A 4K film, full screen, resizing the window while it plays, a second
   screen with another scale, and sleep and wake.
2. **Is it smooth?** mpv draws with OpenGL for another program, which Apple keeps but does not improve.
   Press `i` for mpv's numbers, or ask for `frame-drop-count`.
3. **HDR.** The layer shows usual colours only for now, so mpv brings HDR down to them. A layer with
   `wantsExtendedDynamicRangeContent` and a colour space for HDR would be the next step.
4. **Does it let go?** Open ten films after another, quit with Command+Q, with the red button and from
   the Dock, and look for what is left in Activity Monitor.
5. **Permissions.** macOS asks once before an app uses the local network, for Cast and the phone.
6. **Every key** of the list behind `?`, with Command, and the media keys with another player open.

## Known limits

- **Signing.** The app is signed for the own computer only, so macOS warns whoever downloads it. An
  Apple Developer account costs money each year, and nothing is decided. With the hardened runtime that
  Apple asks for, opening Homebrew's library needs the entitlement
  `com.apple.security.cs.disable-library-validation`.
- **Updates.** They are off on a Mac (`renewal::is_possible`), because `renewal` runs an installer for
  Windows.
- **The extension store** serves both systems with one list, which doesn't say for which system an
  extension is. A script that starts a program of Windows would be offered on a Mac too.
  [EXTENSIONS.md](EXTENSIONS.md) describes extensions and the store. Please open an issue before you
  change `extension.json`: the store is a project of its own.
- **The menu bar** speaks English only.
- **Options for the command line alone**, such as `--playlist=`, don't reach mpv as a library.
- **Intel.** GitHub's Macs have Apple silicon. Homebrew's other folder is known, but nobody has tried.

## When a part is done

Change its line in the table above. The rules for code are in [STRUCTURE.md](STRUCTURE.md), and why
things are as they are is in [DECISIONS.md](DECISIONS.md).
