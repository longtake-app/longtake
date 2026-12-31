# Translating Longtake

Every language is one file in `languages/`, named after its code. `en.json` is the source: the same
names, in the same order, with the words translated. A new language also gets a line in
`config/languages.json` with its own name. Check your work with:

```
node development/checkLanguages.mjs fr
```

## How it should sound

- **Professional software.** Use the words that Windows, VLC, YouTube and Netflix use in your
  language for the same thing. Formal and neutral; no slang, no jokes, no chatty phrases.
- **Short.** Buttons and labels are a word or two, without a full stop. Hints are one or two plain
  sentences, with one.
- **Natural.** Translate what is meant, not the words. Use the capital letters, the quotation marks
  and the form of address that software in your language uses.
- No long dashes.

## What stays as it is

- Everything in braces, such as `{name}` or `{seconds}`. Move it to where your grammar wants it.
- `\n` in `style.sample`: two lines, each short enough for a subtitle. Any natural sentence will do,
  and it should show letters with marks above and below if your language has them.
- Names: Longtake, mpv, mpv.conf, yt-dlp, GitHub, Google Cast, Windows, YouTube, Anime4K, RTX HDR,
  HDR, SDR, ASS. File endings, URLs and commands, such as `winget install yt-dlp`.

## What some of them mean

| Name                                   | Meaning                                                                        |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| `control.position`                     | the seek bar, read aloud by a screen reader                                    |
| `control.skipEnding`, `introduction`   | the songs at the beginning and the end of an episode                           |
| `tracks.second`                        | a second line of subtitles in another language, shown at the same time         |
| `track.hearing`                        | subtitles for the deaf and hard of hearing; use the usual term of your country |
| `track.signs`                          | subtitles that translate only signs in the picture and songs                   |
| `track.lossless`, `sound.lossy`        | how sound was compressed: with or without loss of quality                      |
| `style.*`                              | how subtitles look                                                             |
| `picture.anime.*`                      | strengths of a filter that sharpens anime                                      |
| `queue.repeatPart`                     | "A-B repeat": plays the part between two marks again and again                 |
| `queue.markBeginning`, `markEnd`       | buttons that set those two marks                                               |
| `extensions.panel`, `effect`, `script` | the three kinds of extensions                                                  |
| `extensions.discover`                  | the tab with extensions that can be installed                                  |
| `discover.fetch`                       | the button that downloads an extension to look at                              |
| `permission.*`                         | what an extension may do; each stands alone in a list                          |
| `settings.motion`                      | how much the interface moves                                                   |
| `cast.*`                               | playing on a television in the same network                                    |

The translations in this folder were made by a machine, except English and Thai. Corrections by
people who speak a language are very welcome.
