-- the first test build: a screen checking what the 1v1 mod needs of this phone
local config = require("config")
local log = require("log")
local ui, json = phigrospp.ui, phigrospp.json

local GREEN, RED, DIM = ui.colours.green, ui.colours.red, ui.colours.dim

-- lucide's "swords", ISC License, Copyright (c) 2026 Lucide Icons and Contributors. the flags of its arcs are written
-- apart, the game reads numbers one by one
local SWORDS = [[<svg class="lucide lucide-swords"><path d="m13 19 6-6" />
  <path d="M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5" />
  <path d="m14.828 6.172 2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586" />
  <path d="m16 16 4 4" /><path d="m19 21 2-2" /><path d="m5 14 4 4" /><path d="m5 21-2-2" /><path d="M7.5 16.5 4 20" /></svg>]]

local V = ui.view("phigros-1v1")
local shown = {} -- what each check found: { text, colour }
local CHECKS = { "HTTPS", "WebSocket", "Profile", "Charts" }

local function say(check, text, good)
  log("%s: %s", check, text)
  shown[check] = { text, good and GREEN or RED }
end

-- the unlocked charts of a difficulty, easiest first
local function charts(level)
  local found = {}
  for _, s in ipairs(songs()) do
    local chart = s.charts[level]
    if chart and phigrospp.unlocked(s.id, level) then found[#found + 1] = { id = s.id, constant = chart.constant } end
  end
  table.sort(found, function(a, b) return a.constant < b.constant end)
  return found
end

local function check()
  shown = {}
  phigrospp.fetch("GET", ("https://%s/"):format(config.host), nil, function(status)
    say("HTTPS", status == 200 and "OK" or ("failed (%d)"):format(status), status == 200)
  end, 10)
  local socket, heard
  socket = phigrospp.socket(("wss://%s/echo"):format(config.host), {
    open = function() socket.send(json.encode({ t = "hello", at = os.time() })) end,
    message = function(text)
      heard = json.decode(text).t == "hello"
      say("WebSocket", heard and "OK" or "wrong answer", heard)
      socket.close()
    end,
    close = function()
      if not heard then say("WebSocket", "failed") end
    end,
  })
  local tag = phigrospp.tag()
  say("Profile", tag or "none", tag)
  local easy, hard = #charts("IN"), #charts("AT")
  say("Charts", ("%d IN, %d AT"):format(easy, hard), easy > 0)
end

local function play()
  local chart = charts("IN")[1]
  if not chart then return toast("No IN chart is unlocked") end
  log("playing %s", chart.id)
  phigrospp.play(chart.id, "IN", 0)
end

local function draw()
  V.part("bar", "bar", function(root)
    V.back(root, V.hide)
    V.text(root, { 220, V.top }, 56, "1v1 test")
  end)
  local key = {}
  for i, name in ipairs(CHECKS) do key[i] = shown[name] and shown[name][1] or "" end
  V.part("checks", table.concat(key, "\n"), function(root)
    for i, name in ipairs(CHECKS) do
      local found = shown[name]
      V.text(root, { 220, 860 - i * 90 }, 44, ("%s: %s"):format(name, found and found[1] or "..."), found and found[2] or DIM)
    end
  end)
  V.part("buttons", "buttons", function(root)
    V.action(root, { 220, 330 }, 420, "Play a song", play)
    V.action(root, { 670, 330 }, 420, "Share log", log.share)
  end)
end

on("scene", function(name)
  log("scene %s", name)
  if name ~= "ChapterSelector" then return end
  ui.shortcut(SWORDS, function()
    V.show("test")
    check()
  end)
end)

on("update", function()
  if V.shown() then draw() end
end)

-- as in a match: the song can't be paused nor started again
on("song", function(chart)
  log("song %s %s, %d notes", chart.id, chart.difficulty, chart.notes)
  phigrospp.pausing(false)
end)

on("finish", function(stats)
  log("finish: %.2f%%, %d", stats.accuracy, stats.score)
end)

on("leave", function() log("leave") end)
