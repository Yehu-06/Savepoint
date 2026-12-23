@echo off
setlocal
call "%~dp0clip-build.cmd"
if errorlevel 1 exit /b 1
cd /d "%~dp0"
"%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:exe /out:WindowPhoto.exe /reference:System.Drawing.dll WindowPhoto.cs
if errorlevel 1 exit /b 1
"%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:exe /out:ProcessWatch.exe ProcessWatch.cs
