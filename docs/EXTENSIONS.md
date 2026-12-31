# Extensions

An extension is a folder with an `extension.json` in it. It can also be a zip of that folder. You can
turn each one on and off, or uninstall it.

## Where to get them

| Place                                | What it is                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| **Browse**                           | the store. A bot and a person have read the code                              |
| **Browse**, from a GitHub project    | any project. Uses the latest release, or the latest commit if there isn't one |
| **Installed**, from a file or folder | one you wrote, or one someone sent you                                        |

**Check for updates** runs when you press it, or once a day if you turn that on in the settings.

Projects made for mpv work too. Longtake looks for `.lua`, `.js`, `.glsl` and `.hook` files, and for
folders with a `main.lua` or `main.js`. If it finds several, it asks which one you want.

To share yours on GitHub, put `extension.json` in the root of the project and publish a release. Anyone
can then install it with the project's address.

### Getting listed in the store

The store lives in `longtake-app/extensions`. There is a template for each kind, and you can run the same
check as the bot:

```bash
npm run new -- yourname.film-clock panel
npm run check -- yourname.film-clock
```

When it works, test it with **From folder** and open a pull request. You can add an `icon.png` (256 x 256)
and up to three screenshots (1280 x 720). The bot replies within a few minutes with what it found, and
then a maintainer reads the code. `SECURITY.md` in that project lists what we look at.

Longtake loads the list when you open **Browse** or check for updates. It only installs files whose
SHA-256 matches the list, and it keeps the last list for when you're offline.

If an extension turns out to be harmful, we withdraw it. You can't install it any more, and Longtake
turns it off on PCs that have it the next time it loads the list.

## The three kinds

| Kind     | What it is                       | What it can do                       |
| -------- | -------------------------------- | ------------------------------------ |
| `panel`  | a tool: a page next to the video | only what its permissions allow      |
| `effect` | GLSL shaders for mpv             | change the picture, nothing else     |
| `script` | a Lua or JavaScript file for mpv | anything a program can do on your PC |

Treat a script like any other program: only install it if you trust the author.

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

- `identifier`: letters, digits, `.`, `-` and `_`. Keep the same one for every version.
- `files`: the page of a panel, or the files mpv loads for an effect or a script.
- `website`, `permissions` and `addresses` are optional.

### Permissions of a panel

| Permission        | What it allows                                                            |
| ----------------- | ------------------------------------------------------------------------- |
| `readPlayback`    | see what is playing and the current position                              |
| `controlPlayback` | play, pause, seek, change the volume and show a message                   |
| `storage`         | save its own data                                                         |
| `network`         | connect to the sites in `addresses`, such as `https://example.com`        |
| `overlay`         | show the page in `overlay` on top of the video                            |
| `commands`        | add the entries in `commands`, with optional shortcuts                    |
| `queue`           | see and change the queue, and add web addresses                           |
| `subtitles`       | offer subtitles for the current video                                     |
| `engine`          | read and change the mpv settings listed in `config/extension-engine.json` |

### Overlays and commands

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

`overlay` is a second page that covers the whole window. It is transparent, sits under the controls and
doesn't receive mouse events. It stays loaded while the video plays, so call `onCommand` and
`offerSubtitles` from there.

Key names are the ones in `config/shortcuts.json`. If a key is already used by Longtake or by your
`input.conf`, that one wins.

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

`/host/longtake.css` gives your page the same colours and buttons as the player. A panel can't load
scripts, images or fonts from the web, so put them in the folder.

`extension-host/longtake.d.ts` lists every command, what it does and which permission it needs. If you
reference it, your editor will autocomplete the commands:

```js
/// <reference path="longtake.d.ts" />
longtake.onCommand('toggle', () => longtake.showMessage('Hello'))
const brightness = await longtake.engine.read('brightness')
```

`onPlayback` gives you `title`, `file`, `position`, `duration`, `isPaused`, `speed`, `volume` and
`chapters`. The other commands return a promise, which rejects if you don't have the permission. The
`longtake-ready` event on `window` tells you the `language`.

For complete examples, see `extensions/sleep-timer`, `extensions/bookmarks` and
`extensions/on-screen-clock`.

## Licence

Pick any licence you like. `extension-host/` and the built-in extensions are under MIT, so you can copy
from them even if your extension isn't open source.
