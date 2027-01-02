# Longtake for Homebrew

[Longtake](https://longtakeplayer.com) is a video player built around mpv. This project holds the recipe
with which Homebrew installs it on a Mac with macOS 14 or later:

```bash
brew install longtake-app/tap/longtake
```

Homebrew brings mpv along and builds Longtake on your Mac from its source, which takes some minutes.
`brew upgrade` renews it, and `brew uninstall longtake` takes it out.

The recipe is written by [longtake-app/longtake](https://github.com/longtake-app/longtake) for each
release, so please open issues and pull requests there.
