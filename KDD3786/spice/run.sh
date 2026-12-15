#!/bin/sh
set -eu
cd "$(dirname "$0")"
export LD_LIBRARY_PATH="$PWD/runtime/usr/lib/x86_64-linux-gnu:${LD_LIBRARY_PATH:-}"
export SPICE_LIB_DIR="$PWD/config"
mkdir -p config/scripts
sed "s| /usr/lib/| $PWD/runtime/usr/lib/|g" runtime/usr/share/ngspice/scripts/spinit > config/scripts/spinit
exec runtime/usr/bin/ngspice -n -b "$@"
