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

Your contribution is under the licence of the part you change: GPL-3.0, or MIT in `extension-host/`
and `extensions/`.
