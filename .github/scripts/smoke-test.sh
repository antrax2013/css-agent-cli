#!/usr/bin/env bash

set -euo pipefail

PACKAGE_FILE="$(realpath "$1")"

# Given
SMOKE_TEST_DIRECTORY="$(mktemp -d)"
trap 'rm -rf -- "$SMOKE_TEST_DIRECTORY"' EXIT

mkdir "$SMOKE_TEST_DIRECTORY/consumer"
cd "$SMOKE_TEST_DIRECTORY/consumer"

npm init -y
npm install -D "$PACKAGE_FILE"

mkdir -p src/scss build

echo '.used { color: red; }' > src/scss/style.scss
echo '.unused { color: blue; }' >> src/scss/style.scss

echo '<html><body><div class="used">Hello</div></body></html>' > build/index.html

# When
./node_modules/.bin/css-agent-cli --project-directory . > analyse-css.json

# Then-Add
jq -e '.reviewableUnreferencedSelectors | length == 1' analyse-css.json
jq -e '.reviewableUnreferencedSelectors[0].selector == ".unused"' analyse-css.json

