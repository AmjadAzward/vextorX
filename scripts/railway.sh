#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/backend" "$stage/mojo"
cp backend/*.py backend/requirements.txt "$stage/backend/"
cp mojo/compile.py mojo/kernel.mojo "$stage/mojo/"
cp backend/host.Dockerfile "$stage/Dockerfile"
printf '%s\n' '[deploy]' 'sleepApplication = true' 'healthcheckPath = "/api/v1/health"' 'healthcheckTimeout = 120' > "$stage/railway.toml"
"${RAILWAY_CLI:-railway}" up "$stage" --path-as-root --service api --detach
