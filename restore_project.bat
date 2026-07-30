@echo off
echo WARNING: This will overwrite your current project files in C:\Users\Administrator\lanchat with the backup!
set /p confirm="Are you sure you want to restore? (Y/N): "
if /i "%confirm%" neq "Y" (
    echo Restore cancelled.
    goto end
)
echo Restoring LAN-Chat-Portal...
robocopy "%~dp0..\lanchat_backup" "%~dp0." /MIR /XD node_modules /R:1 /W:1
echo Restore completed.
:end
pause
