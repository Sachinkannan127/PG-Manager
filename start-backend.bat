@echo off
echo Starting PG Manager Backend...
cd /d "%~dp0server"
set PYTHONDONTWRITEBYTECODE=1
".\.venv\Scripts\python.exe" -m uvicorn app.main:app --reload --reload-dir app --reload-exclude "*__pycache__*" --reload-exclude "*.pyc" --reload-exclude ".venv" --reload-exclude "uploads" --reload-exclude ".pytest_cache" --port 8000
pause
