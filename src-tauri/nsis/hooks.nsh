; The Tauri template may kill a matching process in silent mode. Allow the
; owning shell to flush its windows and checkpoint SQLite, or fail the
; operation before the template reaches that fallback. Never taskkill by name.
!macro KNOWNEXUS_STOP_RUNNING_APP
  Push $0
  Push $1
  nsis_tauri_utils::FindProcessCurrentUser "${MAINBINARYNAME}.exe"
  Pop $0
  ${If} $0 = 0
  ${AndIf} ${FileExists} "$INSTDIR\${MAINBINARYNAME}.exe"
    nsExec::ExecToLog /TIMEOUT=5000 '"$INSTDIR\${MAINBINARYNAME}.exe" --quit'
    Pop $0
  ${EndIf}
  StrCpy $1 40
  ${Do}
    nsis_tauri_utils::FindProcessCurrentUser "${MAINBINARYNAME}.exe"
    Pop $0
    ${If} $0 != 0
      nsis_tauri_utils::FindProcessCurrentUser "knownexus-sidecar.exe"
      Pop $0
    ${EndIf}
    ${If} $0 != 0
      ${ExitDo}
    ${EndIf}
    IntOp $1 $1 - 1
    ${If} $1 = 0
      MessageBox MB_ICONSTOP|MB_OK "Please exit KnowNexus before continuing." /SD IDOK
      SetErrorLevel 1
      Abort
    ${EndIf}
    Sleep 250
  ${Loop}
  Pop $1
  Pop $0
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro KNOWNEXUS_STOP_RUNNING_APP
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro KNOWNEXUS_STOP_RUNNING_APP
  ; Never delete user files during an update. For an explicit purge, make
  ; the scope of the template's recursive removal visible before proceeding.
  ${If} $DeleteAppDataCheckboxState = 1
    ${If} $UpdateMode = 1
      StrCpy $DeleteAppDataCheckboxState 0
    ${Else}
      MessageBox MB_ICONEXCLAMATION|MB_YESNO|MB_DEFBUTTON2 "Permanently delete KnowNexus notes, documents, settings and local backups? Select No to keep them." /SD IDNO IDYES +2
      StrCpy $DeleteAppDataCheckboxState 0
    ${EndIf}
  ${EndIf}
!macroend
