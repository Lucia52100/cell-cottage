@echo off
title Cell Cottage
setlocal

rem ---------------------------------------------------------------------------
rem  Cell Cottage launcher
rem  NOTE: keep this file ASCII-only. cmd.exe parses .bat files using the system
rem  OEM code page, so UTF-8 Chinese text here turns into garbage commands.
rem  (The Chinese filename itself is fine - NTFS stores it as Unicode.)
rem ---------------------------------------------------------------------------

set "DIR=%~dp0"
set "APP=%DIR%index.html"
set "URL=file:///%APP:\=/%"

if not exist "%APP%" (
  echo.
  echo   [ERROR] index.html not found.
  echo   Please keep this .bat file in the same folder as index.html.
  echo.
  pause
  exit /b 1
)

rem Find a Chromium browser and open in "app mode" (no address bar, looks native).
rem Do NOT use a "for %%P in (...)" list here: the parentheses inside
rem %ProgramFiles(x86)% would terminate the list early.
set "BROWSER="
call :try "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
call :try "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
call :try "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
call :try "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
call :try "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
call :try "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe"
goto :launch

:try
if defined BROWSER exit /b 0
if exist %1 set "BROWSER=%~1"
exit /b 0

:launch
if defined BROWSER (
  echo   Starting Cell Cottage...
  start "" "%BROWSER%" --app="%URL%" --window-size=1480,960 --window-position=60,40
) else (
  echo   Edge / Chrome not found - opening with the default browser instead.
  start "" "%APP%"
)
exit /b 0
