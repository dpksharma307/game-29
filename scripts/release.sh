#!/bin/sh
# Checks, builds and publishes the game to the gh-pages branch, which GitHub Pages serves.
set -eu
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Commit your changes first, so that the published game matches a commit." >&2
  exit 1
fi

sh scripts/check-server.sh
npm run check
npm run build -- --mode release
touch dist/.nojekyll

# Commits the built files without touching the current branch or its files.
GIT_INDEX_FILE="$(mktemp -d)/index"
export GIT_INDEX_FILE
git --work-tree=dist add --all --force .
tree=$(git write-tree)
unset GIT_INDEX_FILE
message="Publish $(git rev-parse --short HEAD)"
if git fetch --quiet origin gh-pages 2>/dev/null; then
  commit=$(git commit-tree "$tree" -p FETCH_HEAD -m "$message")
else
  commit=$(git commit-tree "$tree" -m "$message")
fi
git push origin "$commit:refs/heads/gh-pages"
echo "Published. The site updates in a minute or two."
