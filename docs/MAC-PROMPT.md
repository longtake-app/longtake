# A text to start a coding assistant with

Copy everything below the line into your assistant, in the folder of the project, on the branch `mac`.

---

You are helping me to port Longtake to macOS. Longtake is a video player around the person's own mpv:
a Tauri 2 window in Rust (`src-tauri/src`) with a React 19 page (`src`). It is released for Windows.
I have a Mac, and the maintainer has none, so what we try here on the Mac is the only proof there is.

Read these first, in this order:

1. `docs/MAC.md`: what works on a Mac, what is missing, and the way we suggest for each part.
2. `README.md`, "Features": what the app does for people.
3. `docs/STRUCTURE.md`: where everything is, and the rules for code.
4. `docs/DECISIONS.md`: why it is built this way.
5. `docs/EXTENSIONS.md`: panels, effects, scripts, permissions and the store.

What has to stay true:

- Windows keeps working exactly as it does. What only a Mac knows goes into the folder `mac` beside
  the file for Windows, with the same functions. Change shared code only when both need it.
- mpv draws the picture, with the person's own `mpv.conf`, shaders and scripts. Longtake is the
  interface around it and doesn't decode anything.
- Panels stay in their sandbox with the permissions they asked for, the store installs only files whose
  SHA-256 is in its list, and the phone remote answers only to who scanned the code.
- Longtake doesn't go online on its own and collects nothing.
- Numbers, lists and names live in `config/`, and every text of the interface in `languages/`. Names
  are whole words. No file is longer than 300 lines, and no line longer than 100 characters.
- Every fix brings a test that fails without it. Tests make no sound and never use my own settings:
  set `LONGTAKE_DATA_FOLDER` to another folder.

How to work:

- Begin with part 1 of `docs/MAC.md`, the picture inside the window. Build the smallest trial first: a
  view below the web view that shows one film through libmpv. Tell me what you found before you build
  the rest on it, above all about HDR and how smooth a 4K film is.
- Look things up in the documentation of mpv, Tauri and Apple instead of guessing, and say what you
  could not prove.
- Before each commit run `npm run check` (`cargo audit` has to be installed for it) and
  `npx tauri build --debug --bundles app`, then open the app and look at it.
- When a part is done, take it out of the lists in `docs/MAC.md`.
- Pull requests go to the branch `mac`, not `main`. Ask me before you push or publish anything.

Start by reading the files above. Then tell me in a few sentences how the picture gets into the window on
Windows, what you would do on the Mac, and what you need from me.
