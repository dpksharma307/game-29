#!/bin/sh
# Publishes a preview with online tables below /preview/. The normal game stays as it is.
set -eu
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Commit your changes first, so that the preview matches a commit." >&2
  exit 1
fi

sh scripts/check-server.sh
npm run check
folder=reports/preview
# Friends can talk only in the preview, until we know whether that is worth keeping.
VITE_VOICE=on npm run build -- --mode release --outDir "$folder" --emptyOutDir

# Puts the built files into a copy of what is published now, without touching the current branch.
git fetch --quiet origin gh-pages
published=$(git rev-parse FETCH_HEAD)
indexes="$(mktemp -d)"
preview=$(
  export GIT_INDEX_FILE="$indexes/preview"
  git --work-tree="$folder" add --all --force .
  git write-tree
)
GIT_INDEX_FILE="$indexes/site"
export GIT_INDEX_FILE
git read-tree "$published"
git rm -r --cached --quiet --ignore-unmatch preview
git read-tree --prefix=preview/ "$preview"
tree=$(git write-tree)
unset GIT_INDEX_FILE

commit=$(git commit-tree "$tree" -p "$published" -m "Publish preview $(git rev-parse --short HEAD)")
if [ "${1:-}" = --dry-run ]; then
  echo "Not published. It would be $commit:"
  git diff --stat "$published" "$commit"
  exit
fi
git push origin "$commit:refs/heads/gh-pages"
echo "Published at https://dpksharma307.github.io/game-29/preview/ in a minute or two."
