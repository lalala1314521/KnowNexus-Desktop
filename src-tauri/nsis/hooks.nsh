; KnowNexus Desktop NSIS installer/uninstaller hooks.
; Runs immediately before Tauri's CheckIfAppIsRunning (Restart Manager) in both
; Install (upgrade/overwrite) and Uninstall sections so tray-resident instances
; (CloseAction::Tray intercepts WM_CLOSE) and the Python Sidecar exit cleanly
; instead of causing "Insufficient permissions to close KnowNexus" / locked-file errors.

!macro KNOWNEXUS_STOP_RUNNING_APP
  Push $0

  ; 1. Gracefully request any running tray-resident instance to quit via single-instance `--quit`,
  ;    giving Sidecar time to checkpoint SQLite WAL and terminate cleanly.
  ${If} ${FileExists} "$INSTDIR\${MAINBINARYNAME}.exe"
    nsExec::ExecToLog /TIMEOUT=5000 '"$INSTDIR\${MAINBINARYNAME}.exe" --quit'
    Pop $0
    Sleep 1500
  ${EndIf}

  !if "${MAINBINARYNAME}" != "KnowNexus"
    ${If} ${FileExists} "$INSTDIR\KnowNexus.exe"
      nsExec::ExecToLog /TIMEOUT=5000 '"$INSTDIR\KnowNexus.exe" --quit'
      Pop $0
      Sleep 1500
    ${EndIf}
  !endif

  ; 2. Fallback termination for any lingering Sidecar or desktop shell processes holding handles
  ;    (exit codes are discarded so non-running processes never abort install/uninstall).
  nsExec::ExecToLog /TIMEOUT=5000 'taskkill /F /T /IM knownexus-sidecar.exe'
  Pop $0
  nsExec::ExecToLog /TIMEOUT=5000 'taskkill /F /T /IM "${MAINBINARYNAME}.exe"'
  Pop $0
  !if "${MAINBINARYNAME}" != "KnowNexus"
    nsExec::ExecToLog /TIMEOUT=5000 'taskkill /F /T /IM KnowNexus.exe'
    Pop $0
  !endif

  ; Give Windows a brief moment to release executable/DLL handles before file overwrite/deletion.
  Sleep 300
  Pop $0
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro KNOWNEXUS_STOP_RUNNING_APP
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro KNOWNEXUS_STOP_RUNNING_APP
!macroend
