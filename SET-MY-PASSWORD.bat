@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo.
echo ===========================================================
echo   Content Studio - set a new login password
echo ===========================================================
echo.
echo   You need two things:
echo     1. Your DATABASE password (the one in Notepad)
echo     2. A NEW login password you invent, 10 characters or more
echo        Letters and numbers only for this.
echo.

set "DBPASS="
set /p DBPASS="Paste your DATABASE password, then press Enter: "
if "!DBPASS!"=="" goto nodb
echo.

set "NEWPASS="
set /p NEWPASS="Type your NEW login password, then press Enter: "
if "!NEWPASS!"=="" goto nonew
echo.

set "DATABASE_URL=postgresql://app_user.pyyghnvmezlkzxmalvxy:!DBPASS!@aws-0-ca-central-1.pooler.supabase.com:6543/postgres"
set "OWNER_EMAIL=contact@powersuggs.com"
set "OWNER_PASSWORD=!NEWPASS!"

where node >nul 2>&1
if errorlevel 1 goto nonode

if not exist "node_modules\pg" (
  echo Installing what this needs. This takes a minute, once only...
  call npm install
  echo.
)

echo Setting your password...
node set-password.mjs
if errorlevel 1 goto failed

echo.
echo ===========================================================
echo   DONE. Go to your site and sign in with:
echo     contact@powersuggs.com
echo     the NEW password you just typed
echo ===========================================================
echo.
pause
exit /b 0

:nodb
echo.
echo   Nothing entered. Nothing was changed. Run this again.
echo.
pause
exit /b 1

:nonew
echo.
echo   No new password entered. Nothing was changed. Run this again.
echo.
pause
exit /b 1

:nonode
echo.
echo -----------------------------------------------------------
echo   Node is not installed on this PC, so this cannot run.
echo   Tell Claude "node is not installed".
echo -----------------------------------------------------------
echo.
pause
exit /b 1

:failed
echo.
echo -----------------------------------------------------------
echo   That did not work. Screenshot this whole window
echo   and send it to Claude. The message above says why.
echo -----------------------------------------------------------
echo.
pause
exit /b 1
