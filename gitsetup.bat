@echo off
cd /d C:\Users\krish\Documents\Warm-Share

echo === Git status ===
git status

echo.
echo === Creating branch ===
git checkout -b feature/scaffold 2>nul
if errorlevel 1 git checkout feature/scaffold

echo.
echo === Staging files ===
git add frontend/src
git add frontend/package.json
git add frontend/vite.config.js
git add frontend/index.html
git add frontend/.env

echo.
echo === Git status after staging ===
git status

echo.
echo DONE
