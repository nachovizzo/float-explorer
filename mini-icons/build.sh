#!/bin/sh
# Makes theme.json and icons.woff from the icons of mini.icons and the glyphs of Nerd Fonts. To update them, change the
# versions here and run it again. Needs nvim and uv.
set -eu
cd "$(dirname "$0")"
mini_icons=5d58117d176c133f4cb5585ec8cb3450881c89a0
xcode_colors=2329a3ed092b4f72e9361a94567a5431e36e7d9c
nerd_fonts=v3.4.0

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
plugin() { # GitHub repository, commit
  mkdir -p "$tmp/$1"
  curl -fsSL "https://github.com/$1/archive/$2.tar.gz" | tar -xzf - -C "$tmp/$1" --strip-components 1
}
plugin nvim-mini/mini.icons "$mini_icons"
plugin lunacookies/vim-colors-xcode "$xcode_colors"
curl -fsSL "https://github.com/ryanoasis/nerd-fonts/releases/download/$nerd_fonts/NerdFontsSymbolsOnly.tar.xz" \
  -o "$tmp/font.tar.xz"
tar -xJf "$tmp/font.tar.xz" -C "$tmp" SymbolsNerdFont-Regular.ttf
nvim --clean --headless --cmd "set rtp^=$tmp/nvim-mini/mini.icons,$tmp/lunacookies/vim-colors-xcode" -l dump.lua \
  >"$tmp/icons.json"
uv run --with 'fonttools==4.*' build.py "$tmp/icons.json" "$tmp/SymbolsNerdFont-Regular.ttf"
