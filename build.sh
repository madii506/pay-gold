#!/bin/sh
# rebuilds the 3D hero bundle (assets/js/hero3d.js). Everything else is plain files, no build needed.
set -e
cd "$(dirname "$0")"
npm i --no-save three@0.170.0 esbuild@0.24.0
npx esbuild src/hero3d.js --bundle --format=esm --minify --target=es2020 --outfile=assets/js/hero3d.js
