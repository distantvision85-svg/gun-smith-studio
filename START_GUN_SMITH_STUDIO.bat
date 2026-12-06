@echo off
echo Starting Gun-Smith Studio v71 Server...
start "" http://127.0.0.1:8000
python server.py --port 8000 --workers 4
pause
