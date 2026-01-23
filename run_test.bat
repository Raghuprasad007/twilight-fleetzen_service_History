@echo off
REM Using the local virtual environment to run the script because global pip install fails due to full C: drive
.venv\Scripts\python scripts/realtime_stop_test.py
pause
