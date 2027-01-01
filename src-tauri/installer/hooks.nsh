; The installer and the uninstaller show the window of `src/setup` instead of the pages of NSIS.
; Windows calls neither function for /S, and with /P or without WebView2 the usual pages stay.
!define MUI_CUSTOMFUNCTION_GUIINIT ShowOwnWindow
!define MUI_CUSTOMFUNCTION_UNGUIINIT un.ShowOwnWindow
!define OWN_WINDOW "longtake-setup.exe"
!define OWN_WINDOW_LOCK "LongtakeSetup"
!define ALREADY_EXISTS 183
!define WEB_VIEW "Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"

; Leaves $0 empty when there is nothing that could draw the window.
!macro FindWebView
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\${WEB_VIEW}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "Software\${WEB_VIEW}" "pv"
  ${EndIf}
!macroend

; Two of them at once would work on the same files: the second shows the first and ends.
!macro AllowOnlyOne
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "${OWN_WINDOW_LOCK}") p .r1 ?e'
  Pop $0
  ${If} $0 = ${ALREADY_EXISTS}
    FindWindow $0 "" "Longtake Setup"
    System::Call 'user32::SetForegroundWindow(p r0)'
    Quit
  ${EndIf}
!macroend

; Waits for the window. When it could not be shown, the usual pages go on.
!macro WaitForOwnWindow words
  ClearErrors
  ExecWait '"$PLUGINSDIR\own\${OWN_WINDOW}" --setup ${words}' $0
  ${If} ${Errors}
    StrCpy $0 1
  ${EndIf}
  SetOutPath "$TEMP"
  ; The web view lets go of its files a moment after the window is gone.
  StrCpy $1 0
  ${Do}
    RMDir /r "$PLUGINSDIR\own"
    ${IfNot} ${FileExists} "$PLUGINSDIR\own\*.*"
      ${ExitDo}
    ${EndIf}
    Sleep 200
    IntOp $1 $1 + 1
  ${LoopUntil} $1 > 25
  ${If} $0 = 0
    Quit
  ${EndIf}
!macroend

; This is the first hook that comes after the names of the program and of its files are known.
!macro NSIS_HOOK_PREFINISHPAGE
  Function ShowOwnWindow
    ${If} $PassiveMode = 1
      Return
    ${EndIf}
    !insertmacro FindWebView
    ${If} $0 == ""
      Return
    ${EndIf}
    !insertmacro AllowOnlyOne
    InitPluginsDir
    SetOutPath "$PLUGINSDIR\own"
    File "/oname=${OWN_WINDOW}" "${MAINBINARYSRCPATH}"
    !insertmacro WaitForOwnWindow 'install "$EXEPATH" "$INSTDIR"'
  FunctionEnd

  Function un.ShowOwnWindow
    ${If} $PassiveMode = 1
      Return
    ${EndIf}
    !insertmacro FindWebView
    ${If} $0 == ""
    ${OrIfNot} ${FileExists} "$INSTDIR\${MAINBINARYNAME}.exe"
      Return
    ${EndIf}
    !insertmacro AllowOnlyOne
    InitPluginsDir
    CreateDirectory "$PLUGINSDIR\own"
    CopyFiles /SILENT "$INSTDIR\${MAINBINARYNAME}.exe" "$PLUGINSDIR\own\${OWN_WINDOW}"
    !insertmacro WaitForOwnWindow 'uninstall "$INSTDIR\uninstall.exe"'
  FunctionEnd
!macroend

; Without it winget and others that take programs out by themselves would wait for our window.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\uninstall.exe" /S'
!macroend

; What src/shell/default_player.rs writes goes with the program, but stays while it is updated.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegKey HKCU "Software\Classes\Longtake.Film"
    DeleteRegKey HKCU "Software\Longtake\Capabilities"
    ; Where it was and in which language it was put in.
    DeleteRegKey HKCU "Software\Longtake\Longtake"
    DeleteRegKey /ifempty HKCU "Software\Longtake"
    DeleteRegValue HKCU "Software\RegisteredApplications" "Longtake"
  ${EndIf}
!macroend
