# Script para crear acceso directo en el escritorio
$desktopPath = [Environment]::GetFolderPath("Desktop")
$targetPath = "C:\Users\mercel\Desktop\asd\cursor-deepseek\launcher.bat"
$shortcutPath = "$desktopPath\cursor-deepseek.lnk"

$WScriptShell = New-Object -ComObject WScript.Shell
$shortcut = $WScriptShell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $targetPath
$shortcut.WorkingDirectory = "C:\Users\mercel\Desktop\asd\cursor-deepseek"
$shortcut.Description = "Launcher cursor-deepseek: proxy + tunnel + configuracion Cursor"
$shortcut.WindowStyle = 7  # Minimized
$shortcut.Save()

Write-Host "Acceso directo creado en: $shortcutPath" -ForegroundColor Green
Write-Host "Hace doble click en el escritorio para iniciar." -ForegroundColor Yellow
