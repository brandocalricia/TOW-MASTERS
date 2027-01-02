# Puts Tow Masters on the Desktop and in the Start menu, like any other game. Run once:
#   powershell -ExecutionPolicy Bypass -File tools\shortcut.ps1
$root = Split-Path $PSScriptRoot -Parent
$shell = New-Object -ComObject WScript.Shell
foreach ($place in 'Desktop', 'Programs') {
  $file = Join-Path ([Environment]::GetFolderPath($place)) 'Tow Masters.lnk'
  $link = $shell.CreateShortcut($file)
  $link.TargetPath = "$env:SystemRoot\System32\cmd.exe"
  $link.Arguments = "/c `"`"$root\Play Tow Masters.cmd`"`""
  $link.WorkingDirectory = $root
  $link.IconLocation = "$root\tools\tow-masters.ico"
  $link.WindowStyle = 7
  $link.Description = 'Tow Masters'
  $link.Save()
  "Made $file"
}
