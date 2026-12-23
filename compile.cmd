@echo off
setlocal
cd /d "%~dp0"
"%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:exe /out:WindowPhoto.exe /reference:System.Drawing.dll WindowPhoto.cs