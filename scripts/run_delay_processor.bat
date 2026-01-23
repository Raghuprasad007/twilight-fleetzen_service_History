@echo off
REM ============================================================================
REM Daily Bus Delay Report Processor - Batch Runner
REM ============================================================================
REM This batch file runs the Python script and logs output to dated log files
REM ============================================================================

REM Change to script directory
cd /d "%~dp0"

REM Create logs directory if it doesn't exist
if not exist "logs" mkdir logs

REM Get current date in YYYYMMDD format
for /f "tokens=2 delims==" %%I in ('wmic os get localdatetime /value') do set datetime=%%I
set dateStr=%datetime:~0,8%

REM Run Python script and log output
echo ============================================================================
echo Daily Bus Delay Report Processor
echo Date: %date%
echo Time: %time%
echo ============================================================================
echo.

python gmail_delay_processor_pandas.py >> logs\gmail_processor_%dateStr%.log 2>&1

REM Check exit code
if %ERRORLEVEL% EQU 0 (
    echo.
    echo ============================================================================
    echo Processing completed successfully
    echo Log file: logs\gmail_processor_%dateStr%.log
    echo ============================================================================
) else (
    echo.
    echo ============================================================================
    echo Processing completed with errors (Exit code: %ERRORLEVEL%)
    echo Check log file: logs\gmail_processor_%dateStr%.log
    echo ============================================================================
)
