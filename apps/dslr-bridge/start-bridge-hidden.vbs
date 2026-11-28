Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
bridgeDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = bridgeDir
WshShell.Run "cmd /c node bridge.js", 0, False
