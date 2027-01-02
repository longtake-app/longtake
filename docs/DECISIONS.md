# Why it's built this way

## mpv runs as a separate process

The mpv window is a child window (`--wid`) underneath the Longtake page, which is see-through. Your
`mpv.conf`, HDR and driver filters work the same as in plain mpv, you can update mpv on its own, and
its licence doesn't extend to this code.

The downside is that the page can't blur the video behind it, because Windows doesn't let one window
read another. For frosted panels, mpv blurs that part of the picture with a shader
(`shaders/frosted-panel.glsl`).

## The command line is the same as mpv's

If a program already starts mpv, you can point it at `longtake.exe` without changing the arguments.

## mpv starts when you open a video

It doesn't start with the window. Some tools watch for `mpv.exe`, for example to switch the screen to
HDR, and they would do that while you're still on the home page.

## Panels run in a sandbox

A panel is a web page in a sandboxed frame with its own address. It can't load anything from elsewhere
unless its manifest lists the address. It talks to the player through messages, and each message is
checked against the permissions you allowed. `testing/hostilePanel` is a panel we use to try to break
out.

## mpv scripts have no permission list

mpv lets a script do anything your user account can do, and we have no way to limit that. So the card
says "Full access to this PC" and doesn't show permissions we couldn't enforce.

## Your own mpv scripts are listed too

Scripts from your mpv folder show up next to the extensions. Ones that draw their own playback
controls are off at first, because you'd see two sets. You can turn them on again.

## Subtitles move up when the controls show

They would be covered otherwise. We tell mpv not to remember that position, so the next video starts
with yours.

## RTX HDR is off when the screen isn't in HDR

With the filter on, colours look oversaturated on a normal screen. It comes back when the screen switches to
HDR. There's a setting if you want it on all the time.

## Extensions come from three places

You can install from the store (`longtake-app/extensions`), from any GitHub project, or from a folder
or zip on your PC. In all three cases the files wait in a separate folder until you've seen what the
extension can do and pressed Install. A copy of the store's list ships with the program for when you're
offline.

## The store lists files, not projects

Each entry is one version, with the SHA-256 of the file we read. If the file changes, Longtake won't
install it. A new version needs a new entry.

## Projects made for mpv work without changes

Most scripts and shaders on GitHub have no `extension.json`. Longtake looks for them by file type and
content and writes the file itself. If a project has several, you pick one.

## Longtake doesn't go online on its own

It connects when you press a button, open the store, or have turned on update checks. It only connects
to the hosts in `config/application.json`.

## The phone remote is a web page, closed until you ask for it

Scan a code and the remote opens in your phone's browser, so there's no app to install. Nothing listens
on your network until you open the Phone panel. Then Longtake listens at your PC's local address only,
and only for devices on the same network. When the last phone is gone, it stops.

The page comes from longtakeplayer.com over HTTPS and then connects straight to your PC with WebRTC. No
server sits in between: the code itself says where the PC is, which secret it answers to and which
certificate it has. That part of the address stays in the browser and is never sent to the website.
A device that hasn't seen the code gets no answer at all, and the phone refuses any other PC that
answers in its place.

The code also holds a random key that works once, within two minutes. Everything the phone and Longtake
say to each other is encrypted once more with keys made from it for that one connection. A phone can
only do what's listed in `src-tauri/src/phone/words.rs`: play, seek, change the volume, pick tracks and
choose from the queue or the videos you've watched. It sees titles, never file locations. Nothing is
saved: closing Longtake disconnects every phone.

This has two limits. The phone needs the internet to open the page, though not to control playback
afterwards. And the page is as trustworthy as the website it comes from, so its source is in this
repository and its rules (`website/headers.txt`) let it load nothing from anywhere else.

## You set the default player in Windows

Windows doesn't let programs change this setting. Longtake registers the file types it can open and
takes you to the right settings page.

## Automatic updates are off at first

Update checks, each extension and mpv have separate switches. Checks run once a day at most. If a new
version of an extension wants more permissions, you're asked again. mpv is updated with winget, never
while a video is open, and Windows asks for permission itself.

## GPL for the program, MIT for what extensions use

The program is under GPL-3.0, so versions other people make stay open too. We didn't want to force that
on extension authors, so `extension-host/` and `extensions/` are under MIT.
