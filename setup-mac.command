#!/bin/sh
# Double-click in Finder to run setup-mac.sh in Terminal.
cd "$(dirname "$0")" || exit 1
sh ./setup-mac.sh
printf '\nFinished. You can close this window.\n'
