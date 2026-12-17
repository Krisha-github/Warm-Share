@echo off
cd /d C:\Users\krish\Documents\Warm-Share

echo === repo root contents (including hidden) ===
dir /a /b
echo.

echo === frontend\node_modules exists? ===
if exist frontend\node_modules (echo YES) else (echo NO)
echo.

echo === .vite in repo root? ===
if exist .vite (echo YES) else (echo NO)
echo.

echo === .gitignore in repo root? ===
if exist .gitignore (echo YES - contents:) else (echo NO)
if exist .gitignore type .gitignore
echo.

echo === docs\api.md first 5 lines ===
if exist docs\api.md (more /e /p docs\api.md) else (echo NOT FOUND)
echo DONE
