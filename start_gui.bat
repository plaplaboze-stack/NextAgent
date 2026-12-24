@echo off
cd /d C:\agent
C:\agent\venv312\Scripts\python.exe run_agent.py --gui-only %*
