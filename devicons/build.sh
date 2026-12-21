#!/bin/sh
# Makes theme.json and devicons.woff from the icons of nvim-web-devicons and the glyphs of Nerd Fonts. To update them,
# change the versions here and run it again. Needs nvim and uv.
set -eu
cd "$(dirname "$0")"
devicons=a4ae0b8c865d28e45eb364168ec0548cc54ab82b
nerd_fonts=v3.4.0

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/plugin"
curl -fsSL "https://github.com/nvim-tree/nvim-web-devicons/archive/$devicons.tar.gz" |
  tar -xzf - -C "$tmp/plugin" --strip-components 1
curl -fsSL "https://github.com/ryanoasis/nerd-fonts/releases/download/$nerd_fonts/NerdFontsSymbolsOnly.tar.xz" \
  -o "$tmp/font.tar.xz"
tar -xJf "$tmp/font.tar.xz" -C "$tmp" SymbolsNerdFont-Regular.ttf
nvim --clean --headless --cmd "set rtp^=$tmp/plugin" -l dump.lua >"$tmp/icons.json"
uv run --with 'fonttools==4.*' build.py "$tmp/icons.json" "$tmp/SymbolsNerdFont-Regular.ttf"
