#!/bin/sh
# Stops a release if the table server in .env.release does not answer as it should.
set -eu
cd "$(dirname "$0")/.."

server="${VITE_TABLE_SERVER:-$(sed -n 's/^VITE_TABLE_SERVER=//p' .env.release)}"
if [ -z "$server" ]; then
  echo "No table server is set, so this release offers only the computer."
  exit
fi
# It turns down a request that does not come from our game. This creates nothing.
answer=$(curl --silent --max-time 20 --output /dev/null --write-out '%{http_code}' \
  --request POST "$server/tables" || true)
if [ "$answer" != 403 ]; then
  echo "The table server does not answer as it should ($answer). Nothing was published." >&2
  exit 1
fi
