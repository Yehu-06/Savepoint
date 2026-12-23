@echo off
setlocal
cd /d "%~dp0"
set "FX=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319"
set "MD=%SystemRoot%\System32\WinMetadata"
"%FX%\csc.exe" /nologo /target:exe /platform:x64 /out:WindowClip.exe /r:System.Threading.Tasks.dll /r:System.Threading.dll /r:System.Runtime.dll /r:System.Collections.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Runtime.WindowsRuntime.dll /r:System.Runtime.InteropServices.WindowsRuntime.dll /r:"%MD%\Windows.Foundation.winmd" /r:"%MD%\Windows.Graphics.winmd" /r:"%MD%\Windows.Media.winmd" /r:"%MD%\Windows.Storage.winmd" /r:"%MD%\Windows.System.winmd" /r:"%MD%\Windows.UI.winmd" WindowClip.cs
