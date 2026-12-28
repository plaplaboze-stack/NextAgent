@echo off

cd /d "%~dp0"

"%~dp0venv312\Scripts\python.exe" run_agent.py --gui-only %*
