-- 1v1 matches of picks and bans, played with the game's own songs
local log, match, probe, screens = require("log"), require("match"), require("probe"), require("screens")
require("board")

button("Share log", log.guard(log.share), { category = "1v1" }) -- its own setting is in board.lua
button("Check boss videos", log.guard(probe.share), { category = "1v1" })

-- lucide's "swords", ISC License, Copyright (c) 2026 Lucide Icons and Contributors. the flags of its arcs are written
-- apart, the game reads numbers one by one
local SWORDS = [[<svg class="lucide lucide-swords"><path d="m13 19 6-6" />
  <path d="M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5" />
  <path d="m14.828 6.172 2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586" />
  <path d="m16 16 4 4" /><path d="m19 21 2-2" /><path d="m5 14 4 4" /><path d="m5 21-2-2" /><path d="M7.5 16.5 4 20" /></svg>]]

local MENUS = { ChapterSelector = true, SongSelector = true }
local back = false -- whether the match the game closed during was looked for
local invited -- the code of the last invite opened, until a menu is there to show it

local function follow()
  if not invited or not MENUS[scene()] then return end
  local code = invited
  invited = nil
  screens.visit(code)
end

on("scene", log.guard(function(name)
  if name == "ChapterSelector" then phigrospp.ui.shortcut(SWORDS, log.guard(screens.open)) end
  if not MENUS[name] then return end
  if not back then
    back = true
    match.resume()
  end
  follow()
end))

-- an invite's link opens the game, or comes while it runs
on("link", log.guard(function(link)
  invited = link:match("^phigrospp://1v1/(%w+)/?$")
  invited = invited and invited:upper()
  follow()
end))
