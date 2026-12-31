# Extensions

An extension is a folder, or a zip of one, with an `extension.json` in it. Every extension has a
switch, and can be removed again.

## Where they come from

| Place                                | What it is                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| **Browse**                           | the store: everything was read by a bot and by a person, and each file is checked |
| **Browse**, from a GitHub project    | any project: its newest release, or its newest state                              |
| **Installed**, from a file or folder | your own, or one that somebody gave you                                           |

**Check for updates** asks when it is pressed, and once a day if you allow it in the settings. Projects made for mpv alone work as well: the
program looks for `.lua`, `.js`, `.glsl` and `.hook` files in them, and for folders with a `main.lua`
or `main.js`, and asks which one you want when there are several.

To put yours on GitHub, place `extension.json` in the top folder of the project and make a release.
Anybody can add it by the address of the project.

### In the store

The store is a project of its own, `longtake-app/extensions`. It has a template for each kind and
the same check that the bot runs:

```bash
npm run new -- yourname.film-clock panel
npm run check -- yourname.film-clock
```

Write it, try it with **From folder**, and send it in as a pull request. You may add an `icon.png` of
256 by 256 and up to three pictures of 1280 by 720. The bot answers within a few minutes and says what
it found. Then a person reads the code. The review is described on a page of its own
(`SECURITY.md` in that project).

The program fetches the list when somebody opens **Browse** or looks for updates, and takes only files
whose SHA-256 stands in it. It keeps the last list for days without a network. An extension that turns
out to be harmful is withdrawn: it can no longer be added, and is switched off where it is installed
as soon as the program reads the list again.

## The three kinds

| Kind     | What it is                       | What it can do                         |
| -------- | -------------------------------- | -------------------------------------- |
| `panel`  | a small page beside the film     | only what its permissions say          |
| `effect` | GLSL shaders for mpv             | change the picture, nothing else       |
| `script` | a Lua or JavaScript file for mpv | everything a program can do on this PC |

A script is as powerful as a program. Add only those whose author you trust.

## extension.json

```json
{
  "identifier": "example.clock",
  "version": "1.0.0",
  "kind": "panel",
  "name": { "en": "Clock", "th": "นาฬิกา" },
  "description": { "en": "Shows when the film ends.", "th": "บอกเวลาที่หนังจบ" },
  "author": "Your name",
  "icon": "clock",
  "website": "https://example.com",
  "permissions": ["readPlayback"],
  "files": ["index.html"]
}
```

- `identifier`: letters, digits, `.`, `-` and `_`. It never changes; a new version keeps it.
- `files`: the page of a panel, or the files mpv loads for an effect or a script.
- `website`, `permissions` and `addresses` may be left out.

### Permissions of a panel

| Permission        | Allows                                                                          |
| ----------------- | ------------------------------------------------------------------------------- |
| `readPlayback`    | to see what is playing and where it stands                                      |
| `controlPlayback` | to play, pause, seek, set the volume and show a message                         |
| `storage`         | to remember things of its own                                                   |
| `network`         | to reach the `addresses` it names, such as `https://example.com`, and no others |
| `overlay`         | to draw over the film with the page named in `overlay`                          |
| `commands`        | to bring the entries of `commands`, each with a key if it likes                 |
| `queue`           | to see and change what plays next, and to add addresses of the web              |
| `subtitles`       | to offer subtitles for the film that is open                                    |
| `engine`          | to read and set what `config/extension-engine.json` lists of mpv                |

### Over the film, and commands

```json
{
  "permissions": ["readPlayback", "overlay", "commands"],
  "files": ["index.html"],
  "overlay": "overlay.html",
  "commands": [
    {
      "identifier": "toggle",
      "name": { "en": "Show or hide" },
      "icon": "clock",
      "key": "Ctrl+KeyK"
    }
  ]
}
```

`overlay` is a second page, as large as the window and see-through, below the controls. It hears no
pointer. It lives for as long as the film plays, so it is also the place for `onCommand` and
`offerSubtitles`. Keys are named as in `config/shortcuts.json`; those of the player and of the
person's `input.conf` go first.

### Icons

`alarm-clock` `audio-lines` `bell` `blocks` `bookmark` `brush` `calendar-days` `captions` `clock`
`cloud` `download` `file-code` `film` `flame` `gauge` `globe` `heart` `images` `keyboard` `languages`
`layout-panel-top` `library` `list-plus` `message-circle` `mic` `moon` `music` `notebook-pen`
`palette` `scan-eye` `scissors` `search` `sparkles` `star` `sun` `timer` `trophy` `users` `wand`
`waves`

## A panel

```html
<!doctype html>
<link rel="stylesheet" href="/host/longtake.css" />
<script src="/host/longtake.js"></script>
<p id="end"></p>
<script src="clock.js"></script>
```

```js
longtake.onPlayback(({ position, duration, speed }) => {
  const end = new Date(Date.now() + ((duration - position) / speed) * 1000)
  document.querySelector('#end').textContent = end.toLocaleTimeString()
})
```

`/host/longtake.css` brings the colours and the shapes of the player. Nothing can be loaded from
elsewhere: every script, picture and font belongs in the folder.

`extension-host/longtake.d.ts` names everything there is, with what it means and which permission it
needs. Point your editor at it and it completes the calls:

```js
/// <reference path="longtake.d.ts" />
longtake.onCommand('toggle', () => longtake.showMessage('Hello'))
const brightness = await longtake.engine.read('brightness')
```

`onPlayback` gives `title`, `file`, `position`, `duration`, `isPaused`, `speed`, `volume` and
`chapters`. The other calls return a promise, which fails when the permission was not agreed to. The
event `longtake-ready` on `window` brings the `language`.

`extensions/sleep-timer`, `extensions/bookmarks` and `extensions/on-screen-clock` are whole examples.

## The licence of your extension

You choose it. `extension-host/` and the extensions that come with Longtake are under the MIT
licence, so you may copy from them, also into an extension whose code is not open.
