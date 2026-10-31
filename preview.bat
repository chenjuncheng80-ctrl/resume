@echo off
cd /d "%~dp0"
echo Portfolio: http://127.0.0.1:8080
echo Admin:     http://127.0.0.1:8080/admin.html
echo Keep this window open while previewing.
start "" "http://127.0.0.1:8080"
set "PORTFOLIO_NODE=node"
where node >nul 2>nul
if errorlevel 1 (
  for /d %%D in ("%USERPROFILE%\.workbuddy\binaries\node\versions\*") do if exist "%%~D\node.exe" set "PORTFOLIO_NODE=%%~D\node.exe"
)
"%PORTFOLIO_NODE%" tools\preview-server.mjs
pause
