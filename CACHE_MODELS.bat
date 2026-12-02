@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 -c "import sys; assert sys.version_info >= (3,8)" >nul 2>nul
  if not errorlevel 1 (
    py -3 download_models.py
    goto :end
  )
)
where python >nul 2>nul
if not errorlevel 1 (
  python -c "import sys; assert sys.version_info >= (3,8)" >nul 2>nul
  if not errorlevel 1 (
    python download_models.py
    goto :end
  )
)
echo Python 3.8+ is required. Install from https://www.python.org/downloads/
:end
pause
