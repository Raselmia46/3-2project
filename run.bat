@echo off
echo Starting ClassConnect Server...
echo.
echo Please do not close this window.
echo You can access the application at: http://localhost:8080/dashboard.html
echo.
call npx -y http-server -p 8080
pause
