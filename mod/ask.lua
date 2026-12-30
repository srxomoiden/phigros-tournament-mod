-- the mod's popups, one at a time and only in the menus: ask(options, done, valid), whose options are ui.confirm's.
-- done(yes, text) gets what the player chose. one that's no longer valid() closes by itself, or never shows
local log = require("log")
local ui = phigrospp.ui

local LOST = 5 -- seconds without a popup on screen after which the one asked for died with its scene
local MENUS = { ChapterSelector = true, SongSelector = true }
local queue = {}
local since -- when the first of the queue was last seen, or asked for

local function drop(entry)
  for i, each in ipairs(queue) do
    if each == entry then return table.remove(queue, i) end
  end
end

local function open(entry)
  entry.asked, since = true, now()
  local options = {}
  for key, value in pairs(entry.options) do options[key] = value end
  options.progress = options.progress and log.guard(options.progress)
  -- answered once, though a popup taken for lost may still come
  options.done = log.guard(function(yes, text)
    if not drop(entry) or yes == nil then return end
    entry.done(yes, text)
  end)
  ui.confirm(options)
end

on("scene", function() since = now() end)

on("update", log.guard(function()
  local top = queue[1]
  while top and not top.asked and top.valid and not top.valid() do
    table.remove(queue, 1)
    top = queue[1]
  end
  if not top then return end
  if not top.asked then return open(top) end
  local dialog = ui.dialog
  local shown, useless = dialog and il2cpp.alive(dialog), top.valid and not top.valid()
  if shown or not MENUS[scene()] then
    since = now()
    if shown and useless then ui.close() end -- one still to come is closed once it shows
  elseif now() - since > LOST then
    if useless then drop(top) else open(top) end
  end
end))

return function(options, done, valid)
  queue[#queue + 1] = { options = options, done = done or function() end, valid = valid }
end
