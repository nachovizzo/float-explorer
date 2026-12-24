<h1><img src="images/icon.png" width="48" align="top" alt=""> Float Explorer</h1>

A file tree for VS Code with vim keys, in a centered popup or in the sidebar.

![The popup, with the preview of a C++ file](images/popup.png)

- **Popup or sidebar**, with one key to move between them
- **Preview** of files, folders and images, with the colors of the editor
- **Everything has a key**, as in coc-explorer: create, rename, delete, search, split
- **Your color theme**, light or dark, and the icons of [mini.icons](https://github.com/nvim-mini/mini.icons)

| Sidebar | Light theme |
| ------- | ----------- |
| ![The tree in the sidebar](images/sidebar.png) | ![The popup in a light theme](images/light.png) |

## Install

Search for "Float Explorer" in VS Code's extensions, or download `float-explorer.vsix` from the
[latest release](https://github.com/nachovizzo/float-explorer/releases/latest) and run:

```sh
code --install-extension float-explorer.vsix
```

## Commands

It has no default shortcuts. In `keybindings.json`:

```jsonc
{ "key": "ctrl+k e", "command": "floatExplorer.toggle" },     // popup
{ "key": "ctrl+k b", "command": "floatExplorer.toggleSide" }  // sidebar
```

With [vscode-neovim](https://github.com/vscode-neovim/vscode-neovim), in its `init.lua`:

```lua
vim.keymap.set('n', '<leader><space>', function() require('vscode').action('floatExplorer.toggle') end)
```

For the icons: **Preferences: File Icon Theme**, then **Mini Icons**.

The color theme in the dark pictures is
[Xcode Colors](https://marketplace.visualstudio.com/items?itemName=nachovizzo.xcode-colors). Until version 0.9.0 it was
part of this extension.

## Keys

| Key                 | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `j` `k`             | down, up. Also the arrows, `C-j` `C-k` and `C-n` `C-p`        |
| `C-d` `C-u`         | half a page down, up                                          |
| `gg` `G`            | first, last                                                   |
| `l` `h`             | expand or open, collapse                                      |
| `Enter` `o`         | open a file, fold or unfold a folder                          |
| `e`                 | open                                                          |
| `s` `E`             | open in a split below, to the right                           |
| `a` `A`             | new file (end its name with `/` for a folder), new folder     |
| `r`                 | rename                                                        |
| `dd` `df`           | move to the trash, the same but asking first                  |
| `/` `n` `N`         | search, next, previous                                        |
| `p` `J` `K`         | show or hide the preview, scroll it down, up                  |
| `.`                 | show or hide hidden files                                     |
| `R`                 | refresh                                                       |
| `Space m`           | move to the sidebar, from the popup                           |
| `Space Space`       | close the popup, or open it from the sidebar                  |
| `q` `Escape`        | close. In the sidebar, `Escape` and `C-l` go to the editor    |

Drag the line between the tree and the preview to resize them, double-click it to reset.

## Limits

VS Code has no public API for some of this, so an update of VS Code can break it: the popup is the modal editor that
Settings opens in (with `workbench.editor.useModal` set to `off`, it is a normal tab), the colors of the preview come
from VS Code's own copy of its TextMate library, and the project name in the title of the sidebar is put there with CSS.

## Develop

There is no build step. To try a change, package it and install the result:

```sh
npx @vscode/vsce package --out float-explorer.vsix && code --install-extension float-explorer.vsix
```

`mini-icons/build.sh` makes the icon theme again from newer icons.

## Release

Change `version` in `package.json`, then push a tag with the same version:

```sh
git tag v0.7.1 && git push origin main v0.7.1
```

That makes a GitHub release and, when the repository variable `MARKETPLACE` is `true`, publishes to the Marketplace. The
Marketplace has to trust the workflow first, once: on its
[management page](https://marketplace.visualstudio.com/manage), under **Trusted Publishing**, for the repository
`nachovizzo/float-explorer` and the workflow `release.yml`.

## License

MIT. The icons have their own licenses, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
