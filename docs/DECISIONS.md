# Decisions

**1. mpv runs as its own program, under a see-through page.** Its window is a child of ours
(`--wid`), below the web view. The person's configuration, HDR and driver filters work as they do in
mpv alone, mpv can be updated by itself, and its licence does not reach this code. The price: the
page cannot blur the film behind it, because Windows does not let one window read the other. The
surfaces are solid and a little see-through instead.

**2. The command line is mpv's.** Whatever starts mpv today can start Reelight tomorrow.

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
