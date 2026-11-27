#!/bin/zsh
# CENGİZ SpeakUpHub: double-click to start. Opens the browser when ready.
# Closing this window (or running "SpeakUpHub Durdur") stops SpeakUpHub.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")"
PORT=$(grep '^PORT=' .env 2>/dev/null | cut -d= -f2); PORT=${PORT:-8788}
URL="http://localhost:$PORT"
clear
echo "CENGİZ SpeakUpHub"
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Zaten çalışıyor / already running → $URL"
  open "$URL"; sleep 1
  osascript -e 'tell application "Terminal" to close front window' >/dev/null 2>&1 &
  exit 0
fi
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js bulunamadı / Node.js not found. https://nodejs.org"; read; exit 1
fi
echo "Başlatılıyor / starting…"
node server/local.js > server.log 2>&1 &
PID=$!
for i in {1..40}; do curl -s -o /dev/null "$URL" && break; sleep 0.25; done
open "$URL"
echo "Hazır / ready: $URL"
echo "Kapatmak için bu pencereyi kapatın veya \"SpeakUpHub Durdur\"u çalıştırın."
osascript -e 'tell application "Terminal" to set miniaturized of front window to true' >/dev/null 2>&1
trap "kill $PID 2>/dev/null" EXIT HUP INT TERM
wait $PID
