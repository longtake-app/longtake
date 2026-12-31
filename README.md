<div align="center">

<img src="design/icon.svg" alt="The Longtake logo: one line that draws a play sign" width="128" />

# Longtake

**A video player for Windows built around [mpv](https://mpv.io).**

[Features](#features) · [Requirements](#requirements) · [Extensions](docs/EXTENSIONS.md) ·
[Translating](docs/TRANSLATING.md) · [Development](#development)

</div>

![A video with the controls](docs/pictures/player.png)

Your own copy of mpv decodes and draws the video, so your `mpv.conf`, shaders, HDR and graphics card
filters work as they do in mpv. Longtake provides the interface around it.

## Features

- **Controls that stay out of the way.** They hide during playback, and subtitles move up when they
  return.
- **Seek bar with thumbnails and chapters.**
- **Skip intros and credits** when the file has chapters for them, and a card for the next episode.
- **Continue watching** from the first page.
- **Audio and subtitles in one place:** two subtitle lines at once, delay, position, and the
  appearance of subtitles with a preview on the current frame.
- **Quality at a glance:** resolution, HDR, codecs, bit depth, channels, and whether the audio is
  lossless.
- **Cast to a TV** with Google Cast. Formats the TV cannot play are converted by mpv.
- **Media keys**, and the media controls of Windows.
- **Web addresses**, opened from a field or pasted anywhere. Video websites require yt-dlp.
- **Extensions** from a reviewed list, a GitHub address or a folder. Each one states its permissions
  before it is installed.
- **Automatic updates** if you want them, from a stable or a beta channel.
- **12 themes**, and panels that are solid, transparent or frosted.
- **38 languages.** 36 of them are machine translations that need review:
  [docs/TRANSLATING.md](docs/TRANSLATING.md).
- **Your keys.** The bindings in your `input.conf` keep working. Press `?` for those Longtake adds.

| Audio and subtitles                              | Extensions                                  |
| ------------------------------------------------ | ------------------------------------------- |
| ![Audio and subtitles](docs/pictures/tracks.png) | ![Extensions](docs/pictures/extensions.png) |

## Requirements

- Windows 11. Windows 10 with WebView2 has not been tested.
- mpv 0.39 or later, which is not included. Longtake finds the copy you have, or installs one when you
  press **Install mpv**.

## Opening videos

Drop files on the window, select **Open files**, or start Longtake from another program. The command
line is that of mpv, so a program that starts mpv can start Longtake instead:

```
longtake.exe --start=90 "D:\Films\Film.mkv"
```

To make Longtake the default player, open **Settings**, **System**. Windows asks you to confirm the
choice for each file type.

## Extensions

There are three kinds: panels, picture effects (GLSL shaders) and mpv scripts.
[docs/EXTENSIONS.md](docs/EXTENSIONS.md) shows how to write one.

## Development

Requires Node 24, Rust 1.96 and the Visual Studio build tools.

```
npm install
npm run tauri build     # the installer is written to src-tauri/target/release/bundle
npm run check           # every check at once
npm run dev             # the interface alone: http://127.0.0.1:18210/?playing
npm run website:film    # once, requires ffmpeg: the sample film for the interface and the website
npm run website         # the website is written to website/output
```

[docs/STRUCTURE.md](docs/STRUCTURE.md) shows where everything is.

## Licence

Copyright (C) 2026 The Longtake authors. Longtake is free software under the
[GNU General Public License, version 3](LICENSE): you may use, change and share it, and what you
share stays under the same licence, with its source. It comes without any warranty.

What an extension is built on, `extension-host/` and the examples in `extensions/`, is under the
[MIT licence](extension-host/LICENSE), so that you choose the licence of your own extension yourself.

mpv is a separate program with its own licence. The licences of the libraries are listed in
**Settings**, **System**.

The pictures show [Spring](https://studio.blender.org/films/spring/) by Andy Goralczyk, © Blender
Foundation, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
