# Reelight

A calm, modern window around [mpv](https://mpv.io) for Windows.

mpv draws the film, exactly as it does by itself: your `mpv.conf`, your shaders, your HDR and your
video card's filters all stay as they are. Reelight draws everything around it.

![A film with the controls](docs/pictures/player.png)

## What it does

- **Controls that keep out of the way.** They hide while the film plays, and subtitles make room for
  them when they come back.
- **A seek bar that shows where you are going**, with a picture of the moment and the chapters.
- **Skip intro and ending** when the film has chapters for them, and a card for the next episode.
- **Sound and subtitles in one place**, with a second line of subtitles, delay, size and position.
- **Goes on where you stopped**, with everything you began on the first page.
- **Extensions with a switch each.** Every one says what it may do before you add it.
- **Your keys.** Keys from your own `input.conf` keep working. `?` shows the ones Reelight adds.
- Thai and English.

| Sound and subtitles                              | Extensions                                  |
| ------------------------------------------------ | ------------------------------------------- |
| ![Sound and subtitles](docs/pictures/tracks.png) | ![Extensions](docs/pictures/extensions.png) |

## What you need

- Windows 11. Windows 10 with WebView2 should do as well, but nobody has tried it yet.
- mpv. Reelight does not bring its own: `winget install mpv`, or point it at the one you have.

## Opening films

Drop them on the window, press **Open a film**, or start it from another program. The command line
is mpv's own, so a program that starts mpv can start Reelight instead:

```
reelight.exe --start=90 "D:\Films\Film.mkv"
```

## Extensions

There are three kinds: panels beside the film, picture effects (GLSL shaders) and mpv scripts.
[docs/EXTENSIONS.md](docs/EXTENSIONS.md) shows how to write one.

## Building it

Node 24, Rust 1.96 and the Visual Studio build tools.

```
npm install
npm run tauri build        # the installer lands in src-tauri/target/release/bundle
npm run dev                # the page alone, with a pretended film: http://127.0.0.1:18210/?playing
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, and `cargo test --lib` in `src-tauri`.
[docs/STRUCTURE.md](docs/STRUCTURE.md) shows where everything is.

## Licence

GPL-3.0. mpv is a program of its own with its own licence, and is not part of this one.
