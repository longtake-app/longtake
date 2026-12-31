; What src/shell/default_player.rs writes goes with the program, but stays while it is updated.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegKey HKCU "Software\Classes\Longtake.Film"
    DeleteRegKey HKCU "Software\Longtake\Capabilities"
    DeleteRegKey /ifempty HKCU "Software\Longtake"
    DeleteRegValue HKCU "Software\RegisteredApplications" "Longtake"
  ${EndIf}
!macroend
