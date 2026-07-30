@echo off
echo Backing up LAN-Chat-Portal...
robocopy "%~dp0." "%~dp0..\lanchat_backup" /MIR /XD node_modules /R:1 /W:1
echo Backup completed at C:\Users\Administrator\lanchat_backup.
pause
