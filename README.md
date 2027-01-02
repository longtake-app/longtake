<div align="center">

<img src="design/icon.svg" alt="The Longtake logo: one line that draws a play sign" width="128" />

# Longtake

**A video player built around [mpv](https://mpv.io).**

For Windows 11. [A Mac version is in progress](https://github.com/longtake-app/longtake/blob/mac/docs/MAC.md).

[Download](#download) · [Features](#features) · [Requirements](#requirements) ·
[Extensions](docs/EXTENSIONS.md) · [Translating](docs/TRANSLATING.md) · [Development](#development)

</div>

<p align="center">
  <a href="https://longtakeplayer.com"><img src="https://longtakeplayer.com/clip/readme.webp" width="960" alt="Longtake installs an Anime4K effect, compares the picture with and without it, shows subtitles in two languages and changes its theme" /></a>
</p>

<p align="center">
  <a href="https://github.com/longtake-app/longtake/releases/latest"><img src="docs/release/button-download.svg" height="44" alt="Download for Windows" /></a>
  <a href="https://longtakeplayer.com/install/"><img src="docs/release/button-install.svg" height="44" alt="How to install" /></a>
  <a href="https://longtakeplayer.com"><img src="docs/release/button-website.svg" height="44" alt="Website" /></a>
</p>

Your own copy of mpv decodes and draws the video, so your `mpv.conf`, shaders, HDR and graphics card
filters work as they do in mpv. Longtake provides the interface around it.

## Download

Get the installer from [longtakeplayer.com](https://longtakeplayer.com) or from the
[latest release](https://github.com/longtake-app/longtake/releases/latest), where the notes list its
SHA-256 and the virus scan. You can also
[try the interface in your browser](https://longtakeplayer.com/#try) first.

The installer isn't signed yet, so Windows may warn you before it runs. If Smart App Control is on,
Windows blocks it.

## Features

- Seek bar with thumbnails and chapters
- Buttons to skip the intro and credits, if the file has chapters for them
- Continue watching from the home page, and the next episode starts by itself. Folders can be excluded
  from the history
- Two subtitle languages at once, with delay, position and appearance settings and a live preview
- Resolution, HDR, codecs, bit depth and audio channels shown in the player
- Your phone as a remote: scan a code, and it opens in the phone's browser. No app to install
- Google Cast to a TV. mpv converts formats the TV can't play
- Media keys, the Windows media controls, and progress on the taskbar icon
- Web addresses. Video sites need yt-dlp
- [Extensions](docs/EXTENSIONS.md) from the store, from GitHub or from a folder
- Effects for some videos only: by folder, by resolution, and not for HDR
- Tilt the mouse wheel, or swipe sideways on a touchpad, to move through the video
- Optional automatic updates, stable or beta
- 12 themes, and a solid, transparent or frosted side menu
- 38 languages. 36 of them are machine translated and
  [need checking](docs/TRANSLATING.md)
- The shortcuts in your `input.conf` keep working. Press `?` to see the ones Longtake adds

| Audio and subtitles                              | Extensions                                  |
| ------------------------------------------------ | ------------------------------------------- |
| ![Audio and subtitles](docs/pictures/tracks.png) | ![Extensions](docs/pictures/extensions.png) |

## Requirements

- Windows 11. Windows 10 with WebView2 has not been tested. The Mac version can't be downloaded yet: the
  branch [`mac`](https://github.com/longtake-app/longtake/blob/mac/docs/MAC.md) shows how far it is, and
  help is welcome.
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

There are three kinds: tools, picture effects (GLSL shaders) and mpv scripts.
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

[docs/STRUCTURE.md](docs/STRUCTURE.md) shows where everything is, and
[CONTRIBUTING.md](CONTRIBUTING.md) how to take part. Report security problems as
[SECURITY.md](SECURITY.md) says.

## Licence

Copyright (C) 2026 The Longtake authors. Longtake is free software under the
[GNU General Public License, version 3](LICENSE): you may use, change and share it, and what you
share stays under the same licence, with its source. It comes without any warranty.

What an extension is built on, `extension-host/` and the examples in `extensions/`, is under the
[MIT licence](extension-host/LICENSE), so that you choose the licence of your own extension yourself.

mpv is a separate program with its own licence. The licences of the libraries are listed in
**Settings**, **System**.

The pictures show [Spring](https://studio.blender.org/films/spring/) by Andy Goralczyk and
[HERO](https://studio.blender.org/projects/hero/) by Daniel Martínez Lara, © Blender Foundation,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
