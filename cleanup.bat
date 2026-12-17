@echo off
cd /d C:\Users\krish\Documents\Warm-Share
rmdir /s /q .vite 2>nul && echo Deleted .vite
del /q check.bat 2>nul
del /q gitsetup.bat 2>nul
del /q install.bat 2>nul
del /q cleanup.bat
echo Done
