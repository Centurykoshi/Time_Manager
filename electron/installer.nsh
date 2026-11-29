!macro customInstall
  WriteRegStr HKCU "Software\Classes\focusflow" "" "URL:FocusFlow Authentication"
  WriteRegStr HKCU "Software\Classes\focusflow" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\focusflow\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr HKCU "Software\Classes\focusflow\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\focusflow"
!macroend
