-- Writes the color themes with the colors that they have in Neovim. Each scope of VS Code gets the color of a group
vim.o.termguicolors = true

-- The later ones win when both match equally well
local scopes = {
  { "Comment", "comment, punctuation.definition.comment" },
  { "String", "string, punctuation.definition.string, support.type.property-name.json" },
  { "Special", "constant.character.escape, constant.other.placeholder, string.regexp, variable.other.normal.shell" },
  { "Number", "constant.numeric, keyword.other.unit" },
  { "Constant", "constant.language, constant.other, variable.other.enummember, support.constant" },
  { "Boolean", "constant.language.true, constant.language.false, constant.language.boolean, constant.language.json" },
  { "Statement", "keyword, storage, variable.language.this, keyword.operator.new, keyword.operator.delete, "
    .. "keyword.operator.sizeof, keyword.operator.logical.python, keyword.operator.expression, keyword.operator.wordlike, "
    .. "keyword.control.directive.include, entity.name.tag" },
  { "Operator", "keyword.operator" },
  { "Type", "storage.type.built-in, storage.type.primitive, storage.type.integral, support.type, support.class, "
    .. "entity.name.type, entity.other.inherited-class, entity.name.scope-resolution" },
  { "Typedef", "entity.name.type.class, entity.name.type.struct, entity.name.type.enum, meta.class entity.name.type" },
  { "Function", "support.function, entity.name.function.call, meta.function-call entity.name.function, "
    .. "meta.function-call.generic" },
  { "FunctionDef", "entity.name.function" },
  { "LocalFunc", "entity.name.function.member, entity.name.function.call.initializer" },
  { "PreProc", "keyword.control.directive, punctuation.definition.directive, entity.name.function.preprocessor, "
    .. "entity.name.function.decorator, punctuation.definition.decorator, meta.preprocessor.macro" },
  { "Statement", "keyword.control.directive.include, keyword.control.directive.include punctuation.definition.directive" },
  { "Normal", "punctuation, storage.modifier.reference, storage.modifier.pointer, variable, entity.name.namespace, entity.name.type.namespace, meta.embedded, string.unquoted.plain" },
  { "Identifier", "variable.other.property, variable.other.object.property, variable.other.member, "
    .. "entity.other.attribute-name, entity.name.tag.yaml, support.type.property-name, variable.other.assignment.shell" },
  { "String", "support.type.property-name.json" },
  { "Title", "markup.heading, entity.name.section, support.type.property-name.table" },
  { "Special", "markup.inline.raw, markup.fenced_code, punctuation.definition.list" },
  { "Underlined", "markup.underline.link, string.other.link" },
  { "DiffAdd", "markup.inserted" },
  { "DiffDelete", "markup.deleted" },
  { "DiffChange", "markup.changed" },
}

-- What the language servers know. The same choices as in my Neovim
local semantic = {
  namespace = "Normal", variable = "Normal", parameter = "Normal", property = "Identifier", enumMember = "Constant",
  type = "Type", class = "Type", struct = "Type", enum = "Type", interface = "Type", typeParameter = "Type",
  ["function"] = "Function", method = "LocalFunc", macro = "PreProc", decorator = "PreProc", comment = "Comment",
  operator = "Operator",
  ["variable.declaration"] = "IdentifierDef", ["parameter.declaration"] = "IdentifierDef",
  ["property.declaration"] = "IdentifierDef", ["function.declaration"] = "FunctionDef",
  ["method.declaration"] = "FunctionDef", ["class.declaration"] = "Typedef",
}

local function hex(color) return color and ("#%06x"):format(color) end
local function group(name) return vim.api.nvim_get_hl(0, { name = name, link = false }) end
local function fg(name) return hex(group(name).fg or group("Normal").fg) end
local function bg(name) return hex(group(name).bg or group("Normal").bg) end

local function workbench()
  local text, back, gray, faint = fg("Normal"), bg("Normal"), fg("Comment"), fg("LineNr")
  local panel, line, select, accent = bg("Pmenu"), bg("CursorLine"), bg("Visual"), bg("PmenuSel")
  local on_accent, blue, red, orange = fg("PmenuSel"), fg("Directory"), fg("ErrorMsg"), fg("WarningMsg")
  local colors = {
    foreground = text, descriptionForeground = fg("SpecialComment"), disabledForeground = gray, errorForeground = red,
    focusBorder = accent, ["icon.foreground"] = fg("SpecialComment"), ["textLink.foreground"] = blue,
    ["textLink.activeForeground"] = blue, ["selection.background"] = select, ["widget.border"] = select,
    ["progressBar.background"] = accent, ["sash.hoverBorder"] = accent,

    ["editor.background"] = back, ["editor.foreground"] = text, ["editorCursor.foreground"] = text,
    ["editor.lineHighlightBackground"] = line, ["editor.lineHighlightBorder"] = "#00000000",
    ["editorRuler.foreground"] = bg("ColorColumn"),
    ["editorLineNumber.foreground"] = faint, ["editorLineNumber.activeForeground"] = text,
    ["editor.selectionBackground"] = select, ["editor.findMatchBackground"] = bg("CurSearch"),
    ["editor.findMatchForeground"] = fg("CurSearch"), ["editor.findMatchHighlightBackground"] = bg("Search") .. "c0",
    ["editor.findMatchHighlightForeground"] = fg("Search"),
    ["editorWhitespace.foreground"] = faint, ["editorIndentGuide.background1"] = panel,
    ["editorIndentGuide.activeBackground1"] = faint, ["editorBracketMatch.background"] = bg("MatchParen") .. "60",
    ["editorBracketMatch.border"] = "#00000000", ["editorError.foreground"] = red, ["editorWarning.foreground"] = orange,
    ["editorInfo.foreground"] = blue, ["editorInlayHint.foreground"] = gray, ["editorInlayHint.background"] = "#00000000",
    ["editorCodeLens.foreground"] = gray,

    ["editorWidget.background"] = panel, ["editorWidget.border"] = select, ["editorHoverWidget.background"] = panel,
    ["editorHoverWidget.border"] = select, ["editorSuggestWidget.background"] = panel,
    ["editorSuggestWidget.border"] = select, ["editorSuggestWidget.selectedBackground"] = accent,
    ["editorSuggestWidget.selectedForeground"] = on_accent, ["editorSuggestWidget.highlightForeground"] = blue,
    ["editorSuggestWidget.focusHighlightForeground"] = on_accent, ["quickInput.background"] = panel,
    ["quickInputList.focusBackground"] = accent, ["quickInputList.focusForeground"] = on_accent,
    ["pickerGroup.foreground"] = blue, ["pickerGroup.border"] = select, ["notifications.background"] = panel,
    ["menu.background"] = panel, ["menu.foreground"] = text, ["menu.selectionBackground"] = accent,
    ["menu.selectionForeground"] = on_accent,

    ["editorGroup.border"] = panel, ["editorGroupHeader.tabsBackground"] = bg("TabLineFill"),
    ["editorGroupHeader.noTabsBackground"] = back, ["tab.activeBackground"] = bg("TabLineSel"),
    ["tab.activeForeground"] = fg("TabLineSel"), ["tab.inactiveBackground"] = bg("TabLine"),
    ["tab.inactiveForeground"] = fg("TabLine"), ["tab.border"] = "#00000000",
    ["breadcrumb.foreground"] = gray, ["breadcrumb.focusForeground"] = text,

    ["activityBar.background"] = back, ["activityBar.foreground"] = text, ["activityBar.inactiveForeground"] = gray,
    ["activityBar.border"] = panel, ["activityBarBadge.background"] = accent, ["activityBarBadge.foreground"] = on_accent,
    ["badge.background"] = accent, ["badge.foreground"] = on_accent,
    ["sideBar.background"] = back, ["sideBar.foreground"] = text, ["sideBar.border"] = panel,
    ["sideBarSectionHeader.background"] = back, ["sideBarSectionHeader.border"] = panel,
    ["list.activeSelectionBackground"] = accent, ["list.activeSelectionForeground"] = on_accent,
    ["list.focusBackground"] = accent, ["list.focusForeground"] = on_accent,
    ["list.inactiveSelectionBackground"] = select, ["list.hoverBackground"] = line, ["list.highlightForeground"] = blue,
    ["list.focusHighlightForeground"] = on_accent, ["tree.indentGuidesStroke"] = faint,

    ["statusBar.background"] = bg("StatusLineNC"), ["statusBar.foreground"] = fg("StatusLineNC"),
    ["statusBar.noFolderBackground"] = bg("StatusLineNC"), ["statusBar.debuggingBackground"] = accent,
    ["statusBar.debuggingForeground"] = on_accent, ["statusBarItem.remoteBackground"] = bg("StatusLine"),
    ["statusBarItem.remoteForeground"] = fg("StatusLine"), ["titleBar.activeBackground"] = back,
    ["titleBar.activeForeground"] = text, ["titleBar.inactiveBackground"] = back, ["titleBar.inactiveForeground"] = gray,
    ["panel.background"] = back, ["panel.border"] = panel, ["panelTitle.activeForeground"] = text,
    ["panelTitle.activeBorder"] = accent, ["panelTitle.inactiveForeground"] = gray,

    ["input.background"] = back, ["input.foreground"] = text, ["input.border"] = select,
    ["input.placeholderForeground"] = gray, ["dropdown.background"] = panel, ["dropdown.border"] = select,
    ["button.background"] = accent, ["button.foreground"] = on_accent, ["button.secondaryBackground"] = select,
    ["button.secondaryForeground"] = text, ["scrollbarSlider.background"] = select .. "80",

    ["diffEditor.insertedLineBackground"] = bg("DiffAdd"), ["diffEditor.removedLineBackground"] = bg("DiffDelete"),
    ["diffEditor.insertedTextBackground"] = fg("Special") .. "30", ["diffEditor.removedTextBackground"] = red .. "30",
    ["editorGutter.addedBackground"] = fg("Special"), ["editorGutter.modifiedBackground"] = fg("Signify"),
    ["editorGutter.deletedBackground"] = red, ["gitDecoration.modifiedResourceForeground"] = orange,
    ["gitDecoration.untrackedResourceForeground"] = fg("Special"), ["gitDecoration.addedResourceForeground"] = fg("Special"),
    ["gitDecoration.deletedResourceForeground"] = red, ["gitDecoration.ignoredResourceForeground"] = gray,

    ["terminal.background"] = back, ["terminal.foreground"] = text, ["terminal.selectionBackground"] = select,
    ["terminalCursor.foreground"] = text,
  }
  local names = { "Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White" }
  for i, name in ipairs(names) do
    colors["terminal.ansi" .. name] = vim.g["terminal_color_" .. i - 1]
    colors["terminal.ansiBright" .. name] = vim.g["terminal_color_" .. i + 7]
  end
  return colors
end

for _, name in ipairs({ "xcodedark", "xcodedarkhc", "xcodelight", "xcodelighthc", "xcodewwdc" }) do
  vim.cmd.colorscheme(name)
  if name == "xcodelighthc" then -- its grays are those of xcodelight, which made both look the same
    vim.api.nvim_set_hl(0, "LineNr", { fg = group("Comment").fg })
    vim.api.nvim_set_hl(0, "Comment", { fg = group("Operator").fg })
  end
  local tokens, meanings = {}, {}
  for _, rule in ipairs(scopes) do
    local style = group(rule[1])
    local font = vim.trim((style.bold and "bold " or "") .. (style.underline and "underline" or ""))
    table.insert(tokens, { scope = vim.split(rule[2], ", "), settings = { foreground = fg(rule[1]), fontStyle = font } })
  end
  table.insert(tokens, { scope = "markup.bold", settings = { fontStyle = "bold" } })
  table.insert(tokens, { scope = "markup.italic", settings = { fontStyle = "italic" } })
  for token, meaning in pairs(semantic) do
    meanings[token] = fg(meaning)
  end
  local theme = {
    name = name, type = vim.o.background, colors = workbench(), semanticHighlighting = true,
    semanticTokenColors = meanings, tokenColors = tokens,
  }
  vim.fn.writefile(vim.split(vim.json.encode(theme, { indent = "  ", sort_keys = true }), "\n"), name .. ".json")
end
