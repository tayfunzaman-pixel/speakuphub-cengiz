#!/bin/zsh
# CENGİZ SpeakUpHub · Faz 0: creates the EU-locked D1 databases and R2 buckets (test + live).
# Double-click to run. Output is saved to docs/cloudflare-kurulum.log so Claude can read the IDs.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")/.."
LOG=docs/cloudflare-kurulum.log
{
  echo "== $(date) =="
  [ -x node_modules/.bin/wrangler ] || npm i -D wrangler@latest
  npx wrangler whoami
  npx wrangler d1 create speakuphub-cengiz-test --jurisdiction=eu
  npx wrangler d1 create speakuphub-cengiz --jurisdiction=eu
  npx wrangler r2 bucket create speakuphub-cengiz-test-files --jurisdiction=eu
  npx wrangler r2 bucket create speakuphub-cengiz-files --jurisdiction=eu
  echo "== bitti =="
} 2>&1 | tee -a "$LOG"
echo
echo "Bitti. Bu pencereyi kapatabilirsiniz; Claude'a 'kurulum bitti' yazin."
read
