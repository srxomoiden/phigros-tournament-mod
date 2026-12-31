-- the mod's screens over the game's menus. which one shows follows the match, else the page the player opened
local ask, config, log, match = require("ask"), require("config"), require("log"), require("match")
local me, moves, net, text = require("me"), require("moves"), require("net"), require("text")
local create = require("screens.create")
local ui = phigrospp.ui

local MENUS = { ChapterSelector = true, SongSelector = true }
local REFRESH = 4 -- seconds between two reads of the open rooms
-- how long the game's loading screen may stay once the song list filled in: until 1 s of loading passed, then a fade of
-- 0.67 s. it waits for the list, which is off under a screen
local LOADED = 2
local SET = 5 -- seconds the picks and bans stay once they're made
local LOW, HIGH, WIDER = 10, 180, 10 -- constants a range goes to, and how much further each time it's widened
local CODE, LETTERS = 6, "^[2-9A-HJ-KM-NP-Z]+$" -- a room's code

local screens = {}
local view = ui.view("phigros-1v1")
-- the game runs these later, by itself: a mistake in one would only be in its own log, and the mod's is the one to send
local V = setmetatable({
  part = function(name, key, draw) view.part(name, key, log.guard(draw)) end,
  tappable = function(shape, fn) view.tappable(shape, log.guard(fn)) end,
  action = function(root, pos, size, label, fn, lit) return view.action(root, pos, size, label, fn and log.guard(fn), lit) end,
  back = function(root, fn) view.back(root, log.guard(fn)) end,
}, { __index = view })
local DRAWN = { list = require("screens.list"), create = create, waiting = require("screens.waiting"), choosing = require("screens.choosing"),
  between = require("screens.between"), result = require("screens.result") }
local ending, way = require("screens.ending"), require("screens.way")
local ctx = { match = match } -- what the screens are drawn from, and what they do
local page -- "list", "create" or nothing
local stale, filled = true, nil -- whether something changed since it was drawn, when the song list filled in
local reading = false
local ended = false -- whether the match ended and its result is still to be told
local before, set -- the phase last seen, until when the picks and bans made are shown

-- the screen for a match's state, else for the page opened. nothing while a song is played
function screens.which(state, opened)
  if not state then return opened end
  if state.phase == "waiting" or state.phase == "choosing" then return state.phase end
  if state.phase == "over" then return "result" end
  local mine = state.status[state.you]
  if state.phase == "playing" and mine ~= "done" and mine ~= "left" then return nil end
  return "between"
end

function screens.refresh() stale = true end

-- whether the game's menu is there to show over. leaving one, scene() is still its name while its objects die
local function placed()
  local name = scene()
  if not MENUS[name] then return false end
  if V.shown() then return true end
  if name == "SongSelector" then
    filled = phigrospp.selected() and (filled or now()) or nil
    if not filled or now() - filled < LOADED then return false end
  end
  return CS.UnityEngine.Object.FindObjectOfType(CS[name]) ~= nil
end

local function read()
  if reading then return end
  reading = true
  net.rooms(function(rooms)
    reading = false
    ctx.rooms = rooms or false
    screens.refresh()
  end)
end

function ctx.go(to)
  page = to
  if to == "list" then read() end
  screens.refresh()
end
ctx.refresh = screens.refresh

function screens.open()
  ctx.rooms = nil
  ctx.go("list")
end

every(REFRESH, log.guard(function()
  if V.shown() == "list" then read() end
end))

on("scene", log.guard(function()
  page, filled = nil, nil
  screens.refresh()
end))

-- what's shown now: the picks and bans stay a moment when the songs are set
local function current()
  local s = match.state
  local phase = s and s.phase
  if phase ~= before then
    set = before == "choosing" and phase == "ready" and now() + SET or nil
    ended = before ~= nil and phase == "over" -- not when the match is found over
    before = phase
    screens.refresh()
  end
  if set and now() < set then return "choosing" end
  if match.counting() then return "between" end -- under the countdown, which hides it as it ends
  return screens.which(s, page)
end

function ctx.go_on()
  set = nil
  screens.refresh()
end

on("update", log.guard(function()
  local screen = current()
  if not screen or not DRAWN[screen] or not placed() then
    way.stop()
    ending.stop()
    return V.hide()
  end
  local drawn, shown = DRAWN[screen], V.shown()
  if screen ~= "choosing" then
    way.stop()
  elseif shown == "waiting" or shown == "result" then
    if not way.on() then way.start(V, match.state) end
  end
  if screen ~= "result" then
    ending.stop()
  elseif ended then
    ended, ctx.ended = false, true
    if match.state.why ~= "left" then ending.start(V, match.state) end
  end
  if way.holding() or ending.holding() then return end -- the old screen stays until it's hidden
  if stale or V.shown() ~= screen then
    ctx.fresh = V.shown() ~= screen -- whether it just opened
    V.show(screen)
    stale = false
    ctx.opens = way.opens() or ending.opens()
    drawn.draw(V, ctx)
    ctx.ended = false
    if ctx.fresh and ctx.opens then V.part("settled", "", moves.settle) end
  elseif drawn.frame then
    drawn.frame(V, ctx)
  end
end))

match.changed = screens.refresh

-- in a room --------------------------------------------------------------------------------------------------------------

-- out of the match and back to the list
function ctx.back()
  match.leave()
  ctx.go("list")
end

-- the back arrow of a room, which asks first when it matters to someone
function ctx.leave()
  local s = match.state
  local other = s.players[3 - s.you]
  if s.phase == "waiting" and not other then return ctx.back() end
  local started = s.phase ~= "waiting"
  ask({ title = started and "Leave the match?" or "Leave the room?", yes = "Leave", danger = true,
    message = started and ("%s wins if you leave now."):format(other.name)
      or s.you == 1 and "The room closes when its host leaves." or "You can join it again from the list or with its code." },
    function(yes)
      if yes then ctx.back() end
    end, function()
      local now = match.state
      return now ~= nil and now.code == s.code and (now.phase ~= "waiting") == started and now.phase ~= "over"
    end)
end

function ctx.invite()
  local s = match.state
  phigrospp.share(("1v1 on Phigros++: constant %s, %d songs.\nhttps://%s/r/%s\nOr enter the code %s in 1v1."):format(
    text.range(s.range), s.songs, config.host, s.code, s.code))
end

function ctx.widen()
  local range = match.state.range
  match.range(math.max(LOW, range[1] - WIDER), math.max(range[2], math.min(HIGH, range[2] + WIDER)))
end

-- joining ------------------------------------------------------------------------------------------------------------

local function free() return not match.state or match.closed or match.state.phase == "over" end

local function enter(code, token)
  if match.state then match.leave() end
  match.enter(code, token)
  if match.entering then ctx.go("list") end
end

-- into a room of the list, after the player agreed to its range
function ctx.join(room)
  if room.playing or room.players > 1 then return toast("This match has its two players") end
  ask({ title = ("Join %s's match?"):format(room.host.name), yes = "Join",
    message = ("Constant %s, %d songs. Joining means you agree to this range."):format(text.range(room.range), room.songs) },
    function(yes)
      if yes and free() then enter(room.code) end
    end, free)
end

-- to a room by its code, from a link or typed
function screens.visit(code)
  if match.code() == code and not match.closed then return end
  if not free() then
    return ask({ title = "Finish your match first", message = "Leave the one you're in to join another.", yes = "OK", no = false })
  end
  net.room(code, function(room, why)
    if room then return ctx.join(room) end
    ask({ title = why, message = ("The match %s can't be joined."):format(code), yes = "OK", no = false })
  end)
end

-- the code in what was typed or pasted, which may be the whole invite
local function found(typed)
  local link = typed:match("/r/(%w+)") or typed:match("1v1/(%w+)")
  local code = (link or typed:gsub("[^%w]", "")):upper()
  return #code == CODE and code:find(LETTERS) and code or nil
end

function ctx.code(before)
  ask({ title = "Enter a code", input = "Code", value = before, yes = "Next",
    message = before and "A code has 6 letters and digits." or "The one your opponent's room shows." }, function(yes, typed)
    if not yes then return end
    local code = found(typed)
    if code then screens.visit(code) else ctx.code(typed) end
  end)
end

-- making one ---------------------------------------------------------------------------------------------------------

local function make(options)
  me.known(function()
    if ctx.making or not free() then return end
    ctx.making = true
    screens.refresh()
    net.create(options, function(made, why)
      ctx.making = false
      screens.refresh()
      if not made then
        return ask({ title = why, message = "Check your connection and try again.", yes = "OK", no = false })
      end
      if free() then enter(made.code, made.token) end
    end)
  end)
end

function ctx.create()
  local p = create.picked()
  create.keep()
  make({ range = p.range, songs = p.songs, open = p.open, bot = false })
end

-- a whole match on one phone, whose opponent is the server's
function ctx.practice()
  local p = create.picked()
  local enough, titles, needs = create.enough()
  if not enough then
    return ask({ title = "Practice with a bot", yes = "OK", no = false,
      message = ("%d of your songs have a constant of %s, a match needs %d. Pick another range in Create a match."):format(titles,
        text.range(p.range), needs) })
  end
  ask({ title = "Practice with a bot", yes = "Start",
    message = ("Constant %s, %d songs, as last picked in Create a match. The bot picks, bans and plays like an opponent."):format(
      text.range(p.range), p.songs) }, function(yes)
    if yes then make({ range = p.range, songs = p.songs, open = false, bot = true }) end
  end, free)
end

return screens
