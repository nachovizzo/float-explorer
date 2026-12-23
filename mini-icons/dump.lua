-- Print the icons of mini.icons as JSON, in the colors that Xcode's high contrast themes give them, like in Neovim
vim.o.termguicolors = true
local icons = require("mini.icons")
icons.setup()
local types = vim.filetype.inspect()

local function names(category, more)
  local result = {}
  for _, name in ipairs(vim.list_extend(icons.list(category), vim.tbl_keys(more))) do
    if not name:find("/") then result[name] = true end
  end
  return vim.tbl_keys(result)
end

local function icon(category, name)
  local glyph, group, is_default = icons.get(category, name)
  local color = vim.api.nvim_get_hl(0, { name = group, link = false }).fg
  return { icon = glyph, color = color and ("#%06x"):format(color) }, is_default
end

local function all(category, more)
  local result = vim.empty_dict()
  for _, name in ipairs(names(category, more)) do
    local found, is_default = icon(category, name)
    if not is_default then result[name] = found end
  end
  return result
end

local out = {}
for _, kind in ipairs({ "dark", "light" }) do
  vim.o.background = kind
  vim.cmd.colorscheme("xcodehc")
  out[kind] = {
    names = all("file", types.filename),
    extensions = all("extension", types.extension),
    folders = all("directory", {}),
    file = icon("file", ""),
    folder = icon("directory", ""),
  }
end
io.stdout:write(vim.json.encode(out))
