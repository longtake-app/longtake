# Code structure

```
config/           numbers, lists and shortcuts, so none of them are in the code
src/              the interface (React), one folder per part of the window
src-tauri/src/    the app itself (Rust), one folder per job
extension-host/   the files panels load to talk to the player
extensions/       built-in extensions
languages/        all interface text, one file per language
shaders/          the blur mpv draws behind frosted panels
website/          the website, built with `npm run website`
development/      a fake mpv for running in a browser, and the style rules
tests/            interface tests
testing/          scripts that run the real app with real mpv
```

## The app (Rust)

| Folder                | Job                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------- |
| `engine`              | finds and starts mpv, talks to it over a pipe, places its window under the page          |
| `extensions`          | reads, installs and removes extensions, and serves panel pages; `sources` downloads them |
| `history`             | what you watched and where you stopped                                                   |
| `phone`               | the phone remote: pairing, encryption, and the list of what a phone can ask for          |
| `preview`             | makes seek bar thumbnails with a second, windowless mpv                                  |
| `renewal`             | app updates: downloads them, checks the signature, installs on exit                      |
| `settings`, `storage` | your settings, and safe file writing                                                     |
| `shell`               | the window, the screen it's on, opened files, folder locations                           |

## The interface (React)

| Folder                                         | Job                                                        |
| ---------------------------------------------- | ---------------------------------------------------------- |
| `bridge`                                       | talks to the Rust side; in a browser it uses the fake one  |
| `engine`                                       | the current state of mpv, and the commands we can send it  |
| `player`, `controls`                           | the video, control bar, seek bar and skip buttons          |
| `panels`, `extensions`                         | the side panel and everything in it                        |
| `phone`, `handset`                             | the Phone panel, and the page on the website for the phone |
| `welcome`, `window`                            | the home page, title bar, and dropping files               |
| `keyboard`, `feedback`, `language`, `settings` | shortcuts, short messages, translations, settings          |
| `components`, `styles`                         | shared buttons, switches and sizes                         |

## Code rules

Files stay under 300 lines, lines under 100 characters, and names aren't abbreviated. `npm run lint`
checks this.
Exceptions for names from other libraries, such as React's `ref`, are in `development/styleRules.json`.
