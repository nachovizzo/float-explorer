"""Write theme.json and icons.woff from the dumped icons and a Nerd Font."""
import json
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

OPEN_FOLDER = "\U000f0770"  # the one of Neovim's explorer, snacks.nvim

icons = json.load(open(sys.argv[1]))
font = TTFont(sys.argv[2])
known = font.getBestCmap()
definitions, used, missing = {}, set(), set()


def define(icon, glyph=None):
    glyph, color = glyph or icon["icon"], icon.get("color")  # without a color, it has the one of the text
    name = f"_{ord(glyph):x}_{color.lstrip('#') if color else 'text'}"
    definitions[name] = {"fontCharacter": f"\\{ord(glyph):x}", **({"fontColor": color} if color else {})}
    used.add(ord(glyph))
    return name


def associations(kind):
    file, folder, folders = (icons[kind][key] for key in ("file", "folder", "folders"))
    part = {"file": define(file), "folder": define(folder), "folderExpanded": define(folder, OPEN_FOLDER)}
    part["folderNames"] = {name.lower(): define(icon) for name, icon in sorted(folders.items())}
    part["folderNamesExpanded"] = {name.lower(): define(icon, OPEN_FOLDER) for name, icon in sorted(folders.items())}
    part["rootFolder"], part["rootFolderExpanded"] = part["folder"], part["folderExpanded"]
    for key, source in (("fileNames", "names"), ("fileExtensions", "extensions")):
        part[key] = {}
        for name, icon in sorted(icons[kind][source].items()):
            if len(icon["icon"]) != 1 or ord(icon["icon"]) not in known:
                missing.add(name)
                continue
            part[key][name.lower()] = define(icon)
    return part


dark, light = associations("dark"), associations("light")
theme = {
    "fonts": [{"id": "mini-icons", "src": [{"path": "./icons.woff", "format": "woff"}], "weight": "normal", "style": "normal", "size": "110%"}],
    "hidesExplorerArrows": True,
    "iconDefinitions": definitions,
    **dark,
    "light": light,
}
json.dump(theme, open("theme.json", "w"), indent=1)

options = subset.Options(flavor="woff", layout_features=[], name_IDs=[], notdef_outline=True, hinting=False)
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=used)
subsetter.subset(font)
font.flavor = "woff"
font.save("icons.woff")
print(f"{len(definitions)} icons, {len(used)} glyphs, not in this font: {sorted(missing) or 'none'}")
