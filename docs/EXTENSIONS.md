# Extensions

An extension is a folder, or a zip of one, with an `extension.json` in it. Every extension has a
switch, and can be removed again.

## Where they come from

| Place                               | What it is                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| **Discover**                        | a short list that ships with the program; each file was looked through and is checked |
| **Discover**, from a GitHub project | any project: its newest release, or its newest state                                  |
| **Yours**, from a file or folder    | your own, or one that somebody gave you                                               |

**Check for updates** asks only when it is pressed. Projects made for mpv alone work as well: the
program looks for `.lua`, `.js`, `.glsl` and `.hook` files in them, and for folders with a `main.lua`
or `main.js`, and asks which one you want when there are several.

To put yours on GitHub, place `extension.json` in the top folder of the project and make a release.
To propose one for the list, add it to `config/catalogue.json` with the address of the file at one
fixed version and its SHA-256.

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

| Call                                                      | Permission        |
| --------------------------------------------------------- | ----------------- |
| `onPlayback(listener)`                                    | `readPlayback`    |
| `play()`, `pause()`, `seek(seconds)`, `setVolume(volume)` | `controlPlayback` |
| `showMessage(text)`                                       | `controlPlayback` |
| `readStorage()`, `writeStorage(content)`                  | `storage`         |

`onPlayback` gives `title`, `file`, `position`, `duration`, `isPaused`, `speed`, `volume` and
`chapters`. The other calls return a promise, which fails when the permission was not agreed to. The
event `longtake-ready` on `window` brings the `language`.

`extensions/sleep-timer` and `extensions/bookmarks` are whole examples.
