# Security

## Reporting a problem

Write to contact@longtakeplayer.com, or use **Report a vulnerability** on GitHub. Please don't open a
public issue for it before it is fixed. Say which version you have, what happens and how to repeat it.

Fixes go into the newest version. Older versions don't get their own.

For a harmful extension, see
[how extensions are reviewed](https://longtakeplayer.com/documentation/review/).

## Checking a download

Every release lists the SHA-256 of its installer and the VirusTotal result. To compare the SHA-256:

```
Get-FileHash .\Longtake_x.y.z_x64-setup.exe
```

Automatic updates are signed. Longtake doesn't install one whose signature is wrong.

The installer has no code signing certificate yet, so Windows shows an unknown publisher.
