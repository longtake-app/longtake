# Decisions

**1. mpv runs as its own program, under a see-through page.** Its window is a child of ours
(`--wid`), below the web view. The person's configuration, HDR and driver filters work as they do in
mpv alone, mpv can be updated by itself, and its licence does not reach this code. The price: the
page cannot blur the film behind it, because Windows does not let one window read the other. Where
frosted glass is wanted, mpv blurs that part of the picture itself (`shaders/frosted-panel.glsl`).

**2. The command line is mpv's.** Whatever starts mpv today can start Longtake tomorrow.

**3. mpv starts with the first film, not with the window.** Tools that watch for `mpv.exe` (to switch
a screen to HDR, for one) would otherwise act while nobody is watching anything.

**4. A panel is a page in a cage.** It runs in a sandboxed frame from an address of its own, may load
nothing from elsewhere unless its manifest names the address, and speaks with the player through
messages that are checked against what the person agreed to. `testing/hostilePanel` tries to get out.

**5. mpv scripts are shown for what they are.** mpv gives a script every right the person has, and no
wrapper changes that. The card says so before it is added, instead of listing permissions that
nothing would enforce.

**6. The person's own scripts are listed too.** Those that draw a second set of controls start
switched off, and one press brings each back.

**7. Subtitles rise while the dock is there.** Their place is ours to move for that moment, so mpv is
told not to remember it between films.

**8. RTX HDR rests on a screen without HDR.** The filter turned an ordinary screen glaring. It comes
back when the screen has HDR. A setting switches this off.

**9. Extensions come from three places, and all end at the same question.** The store
(`longtake-app/extensions`; its last list also ships with the program), any project on GitHub, and a
folder or zip of one's own.
Whatever is fetched lies in a waiting folder until the person has seen what it is and may do.

**10. The list names files, not projects.** Each entry stands at one version with a SHA-256 of the
file that was looked through; another file is refused. A new version comes with a new list.

**11. A project that knows nothing of this player is adopted.** Scripts and shaders for mpv are found
in it by their endings and by what they say, and get an `extension.json` of our making. When there
are several, the person picks.

**12. Nothing goes out to the network by itself.** Not even a look for updates: only when
somebody presses a button, opens the store or has ticked a box, only to the hosts in `config/application.json`, and an update asks the same question as a new one.

**13. The default player is chosen in Windows.** Windows seals the choice against programs. We tell it
what we can open and lead to the page, and do not go around the seal.

**14. Updates come by themselves only for those who tick them.** Looking, each extension and mpv
have a tick of their own, all off at first, and at most one look a day. A tick covers a newer version
that asks for no more than the one that was agreed to; one that wants more asks again. mpv is renewed
with the package manager of Windows, never while a film is open, and Windows itself asks for the right.

**15. The code is under the GPL, version 3, and what extensions are built on is under MIT.** Anybody
may go on with Longtake, and what comes of it stays as open as this is. An extension should not have
to follow that, so its author gets the files it stands on (`extension-host/`, and `extensions/` to
begin from) under a licence that asks for nothing but the name.
