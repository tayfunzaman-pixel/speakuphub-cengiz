#!/bin/zsh
# CENGİZ SpeakUpHub: double-click to stop.
cd "$(dirname "$0")"
PORT=$(grep '^PORT=' .env 2>/dev/null | cut -d= -f2); PORT=${PORT:-8788}
PIDS=$(lsof -nP -tiTCP:$PORT -sTCP:LISTEN 2>/dev/null)
if [ -n "$PIDS" ]; then kill $PIDS; echo "SpeakUpHub durduruldu / stopped."; else echo "SpeakUpHub çalışmıyor / not running."; fi
sleep 1
osascript -e 'tell application "Terminal" to close front window' >/dev/null 2>&1 &
