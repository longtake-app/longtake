# A text to start a coding assistant with

Copy everything below the line into your assistant, in the folder of the project, on the branch `mac`.

---

You are helping me to finish Longtake for macOS. Longtake is a video player around the person's own
mpv: a Tauri 2 window in Rust (`src-tauri/src`) with a React 19 page (`src`). It is released for Windows.
The Mac version was written by someone without a Mac. It compiles, its tests pass and it was seen
playing a film on a Mac of GitHub, but nobody has used it by hand. I have a Mac, so what we see here is
the first real proof.

Read these first, in this order:

1. `docs/MAC.md`: what works and how that is known, how the picture gets into the window, what to try
   first, and the known limits.
2. `README.md`, "Features": what the app does for people.
3. `docs/STRUCTURE.md`: where everything is, and the rules for code.
4. `docs/DECISIONS.md`: why it is built this way.
5. `docs/EXTENSIONS.md`: panels, effects, scripts, permissions and the store.

What you will meet:

- mpv runs as a library inside the app (`src-tauri/src/engine/mac/inside`). A crash of mpv is a crash of
  the app there. Its handle, its picture and the OpenGL context have an order in which they must be let
  go, which the comments name. Keep to it.
- Views and windows may be touched on the main thread only. mpv's callback for a new picture may call
  nothing of mpv.
- OpenGL is deprecated by Apple and still the way in which mpv draws for another program. HDR is brought
  down to usual colours for now.
- mpv's `--wid` doesn't work on macOS, so don't try to embed mpv as a program.
- mpv's `--vo=gpu-next` crashes on GitHub's Macs, which have a pretended graphics card. That is no
  mistake of ours.
- Without an Apple Developer account the app is signed for this computer only.

What has to stay true:

- Windows keeps working exactly as it does. What only a Mac knows goes into the folder `mac` beside
  the file for Windows, with the same functions. Change shared code only when both need it.
- The person's own `mpv.conf`, shaders and scripts count, as in mpv.
- Panels stay in their sandbox with the permissions they asked for, the store installs only files whose
  SHA-256 is in its list, and the phone remote answers only to who scanned the code.
- Longtake doesn't go online on its own and collects nothing.
- Numbers, lists and names live in `config/`, and every text of the interface in `languages/`. Names
  are whole words. No file is longer than 300 lines, and no line longer than 100 characters.
- Every fix brings a test that fails without it. Tests make no sound and never use my own settings:
  set `LONGTAKE_DATA_FOLDER` to another folder.

How to work:

- Begin with "What to try by hand first" in `docs/MAC.md`. Build the app, tell me what to press and what
  I should see, and write down what I answer before you change anything.
- Look things up in the documentation of mpv, Tauri and Apple instead of guessing, and say what you
  could not prove.
- Before each commit run `npm run check` (`cargo audit` has to be installed for it) and
  `npx tauri build --debug --bundles app`, then open the app and look at it.
- When something is proven on my Mac, change its line in the table of `docs/MAC.md`.
- Pull requests go to the branch `mac`, not `main`. Ask me before you push or publish anything.

Start by reading the files above and building the app. Then tell me in a few sentences how the picture
gets into the window, and give me the first three things to try.
