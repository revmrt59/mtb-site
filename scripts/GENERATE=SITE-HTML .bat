@echo off
setlocal EnableExtensions EnableDelayedExpansion

REM ------------------------------------------------------------
REM MTB Site Generator Menu
REM One batch file that prompts for mode and runs generate-site-html.ps1
REM ------------------------------------------------------------

REM Set the folder this BAT lives in (so paths work no matter where you run it)
set "BAT_DIR=%~dp0"

REM Use the main MTB generator shared with the publishing tools.
set "PS1=%BAT_DIR%..\..\..\Scripts\generate-site-html.ps1"

if not exist "%PS1%" (
  echo ERROR: Cannot find generate-site-html.ps1 at:
  echo   "%PS1%"
  echo Update the PS1 path in this BAT file.
  pause
  exit /b 1
)

:MENU
cls
echo ==========================================
echo   Mastering the Bible - Site Generator
echo ==========================================
echo.
echo Choose what to generate:
echo   1^) BOOK
echo   2^) ABOUT
echo   3^) RESOURCES
echo   4^) SECTIONS (Canonical Context)
echo.
echo   5^) BOOK OUTLINE
echo   6^) CHAPTER OUTLINE
echo   7^) BOOK SYMBOLISM
echo   8^) BOOK VISUALS ^(all books, from the visuals manifest^)
echo   9^) READER QUESTIONS (FAQ)
echo   Q^) Quit
echo.

set "CHOICE="
set /p "CHOICE=Enter choice (1-9, Q): "

if /i "%CHOICE%"=="Q" goto :EOF

set "MODE="
if "%CHOICE%"=="1" set "MODE=BOOK"
if "%CHOICE%"=="2" set "MODE=ABOUT"
if "%CHOICE%"=="3" set "MODE=RESOURCES"
if "%CHOICE%"=="4" set "MODE=SECTIONS"
if "%CHOICE%"=="5" set "MODE=BOOKOUTLINE"
if "%CHOICE%"=="6" set "MODE=CHAPTEROUTLINE"
if "%CHOICE%"=="7" set "MODE=BOOKSYMBOLISM"
if "%CHOICE%"=="8" set "MODE=BOOKVISUALS"
if "%CHOICE%"=="9" set "MODE=BOOKFAQ"

if "%MODE%"=="" (
  echo.
  echo Invalid choice. Try again.
  pause
  goto MENU
)

echo.
echo Running Mode: %MODE%
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%" -Mode %MODE%
if errorlevel 1 (
  echo.
  echo The generator reported a problem, so the site data was not rebuilt.
) else (
  echo.
  echo Rebuilding the site data ^(Library, chapters, tabs, King's Wisdom^)...
  python "%BAT_DIR%build_site.py"
)
echo.
pause
goto MENU
