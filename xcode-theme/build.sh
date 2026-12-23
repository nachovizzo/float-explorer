#!/bin/sh
# Makes the color themes, the .json files here, from vim-colors-xcode. To update them, change the version here and
# run it again. Needs nvim.
set -eu
cd "$(dirname "$0")"
xcode_colors=2329a3ed092b4f72e9361a94567a5431e36e7d9c

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL "https://github.com/lunacookies/vim-colors-xcode/archive/$xcode_colors.tar.gz" |
  tar -xzf - -C "$tmp" --strip-components 1
nvim --clean --headless --cmd "set rtp^=$tmp" -l build.lua
