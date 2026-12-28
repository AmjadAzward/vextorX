#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PATH="$PWD/.venv/bin:$PATH"
mojo build --emit shared-lib mojo/kernel.mojo -o mojo/kernel.so
python -m backend.verify
