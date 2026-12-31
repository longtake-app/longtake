# Where everything is

```
config/           every number, list and key that could change; the code only reads them
src/              the page (React): one folder for each part of the window
src-tauri/src/    the program (Rust): one folder for each job
extension-host/   what a panel can use to speak with the player
extensions/       the extensions that come with it
languages/        every text of the interface, one file for each language
shaders/          what mpv draws for the interface: the film blurred behind a panel
website/          the website, built with `npm run website`
development/      a pretended engine for the browser, and the style rules
tests/            tests of the page
testing/          runs of the real program with the real mpv
```

## The program

| Folder                | Job                                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| `engine`              | finds mpv, starts it, speaks with it over its pipe, puts its picture under the page                |
| `extensions`          | reads, installs and removes extensions, serves panels with their own rules; `sources` fetches them |
| `history`             | remembers what was watched and where it stopped                                                    |
| `preview`             | makes the pictures of the seek bar with a second mpv that has no window                            |
| `renewal`             | new versions of the program itself: fetched, proven, put in at the end                             |
| `settings`, `storage` | the person's choices, and files that are written whole or not at all                               |
| `shell`               | the window, the screen it is on, files that are opened, places on the disk                         |

## The page

| Folder                                         | Job                                                                 |
| ---------------------------------------------- | ------------------------------------------------------------------- |
| `bridge`                                       | the only way to the program; a browser gets the pretended one       |
| `engine`                                       | what mpv says, as one store, and everything that can be asked of it |
| `player`, `controls`                           | the film, the dock, the seek bar, the offers                        |
| `panels`, `extensions`                         | the side panel and its parts                                        |
| `welcome`, `window`                            | the first page, the title bar, dropping files                       |
| `keyboard`, `feedback`, `language`, `settings` | keys, short notices, words, choices                                 |
| `components`, `styles`                         | buttons, switches and the measures they share                       |

## Rules of the code

`npm run lint` checks them: no file over 300 lines, no line over 100 characters, no shortened names.
Names that belong to others, such as `ref` in React, are listed in `development/styleRules.json`.
