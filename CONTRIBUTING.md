# Contributing

- **A problem or an idea:** open an issue, which asks for what is needed. In Longtake, **Settings**,
  **System**, **Report a problem** fills in your versions, and
  [the same page](https://longtakeplayer.com/report/) also leads to an email.
- **A translation:** 36 of the 38 languages are machine translated. [docs/TRANSLATING.md](docs/TRANSLATING.md)
  shows how to correct one.
- **An extension:** [docs/EXTENSIONS.md](docs/EXTENSIONS.md) shows how to write one and get it listed.
- **Code:** open an issue first if the change is large. [docs/STRUCTURE.md](docs/STRUCTURE.md) shows
  where everything is and [docs/DECISIONS.md](docs/DECISIONS.md) why it is that way.

Before a pull request, run every check:

```
npm run check
```

A bug fix comes with a test that fails without it. Numbers, lists and names go into `config/`, and no
file is longer than 300 lines.

## Branches and commits

`main` can always be built and released. Work happens on a short branch that is about one thing, leaves
`main` and goes back to it in a pull request, usually within a few days. It is deleted after that.

| Branch              | Title                | For                                                          |
| ------------------- | -------------------- | ------------------------------------------------------------ |
| `feature/...`       | `Feature: ...`       | something people can do now                                  |
| `fix/...`           | `Fix: ...`           | something that was wrong                                     |
| `translation/...`   | `Translation: ...`   | words of the interface in any language                       |
| `website/...`       | `Website: ...`       | longtakeplayer.com                                           |
| `documentation/...` | `Documentation: ...` | the readme, `docs/` and comments                             |
| `maintenance/...`   | `Maintenance: ...`   | everything nobody sees: tests, libraries, checks, tidying up |

- **A branch** has a few small words with hyphens: `feature/taskbar-progress`.
- **A title** is one sentence in English that says what is so now, not what you did. It begins with a
  capital letter, has at most 90 characters and no full stop:
  `Feature: The taskbar icon shows how far the film is`.
- **Below it**, after an empty line, say why, if the title doesn't. Leave out what the code shows.
- **One commit, one thing.** Each one passes the checks by itself, so that it can be taken back alone.
- A release is `Version 0.3.0: ...`, and only a maintainer makes one.

`npm run check` looks at your branch and your commits, and GitHub at the title of the pull request, which
becomes the commit on `main`. The rules are in
[development/contributionRules.json](development/contributionRules.json).

## Windows and macOS

Both come from the same code and have the same version number, so a feature is written once:

1. **Shared first.** The interface (`src/`) and most of the app (`src-tauri/src/`) are the same on both
   systems. Write a feature there whenever it can be.
2. **Two files for what only one system knows.** The one for Windows stands in its usual place, the one
   for a Mac in the folder `mac` beside it, with the same functions. If one of them is forgotten, the
   other system doesn't compile, so nobody has to remember it.
3. **Two texts where one names a system.** `settings.taskbarProgress` speaks of the taskbar, and
   `settings.taskbarProgressOnMac` of the Dock. Settings in `config/` have a `.mac.json` beside them.
4. **Both are checked for each pull request**, on a Windows PC and a Mac of GitHub. You need only one of
   the two yourself. A pull request goes in when both pass.
5. **If a feature can't be there on one system**, the function there does nothing and says why, and the
   table in [docs/MAC.md](docs/MAC.md) names it.

Your contribution is under the licence of the part you change: GPL-3.0, or MIT in `extension-host/`
and `extensions/`.
