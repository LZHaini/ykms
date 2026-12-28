@echo off
rem Yk'm blog local admin launcher
setlocal
cd /d "%~dp0"
set "PY=python"
if exist "%LOCALAPPDATA%\Programs\Python\Python310\python.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
"%PY%" "admin\server.py"
echo.
echo server stopped.
pause
