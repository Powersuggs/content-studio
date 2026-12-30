@echo off
cd /d C:\dev\content-studio
echo.
echo Sending your changes to GitHub...
echo.
git add -A
git commit -m "Book chapters: write for the ear"
git push
echo.
echo ---------------------------------------------
echo Done. Vercel rebuilds in about a minute.
echo If you see an error above, copy it to Claude.
echo ---------------------------------------------
echo.
pause
