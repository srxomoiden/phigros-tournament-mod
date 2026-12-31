-- the way into the picks and bans: three bars sweep the old screen away, the coin flips between the two names, then both
-- fly to their places on the board, which opens under them. it's drawn over the screens, which are as they always are under
-- it. a tap anywhere goes straight to the board
local log, motion, moves, sound = require("log"), require("motion"), require("moves"), require("sound")
local parts = require("screens.parts")
local ui, UE = phigrospp.ui, CS.UnityEngine
local C = ui.colours
local at = parts.at

local NAME = "phigros-1v1-way"
-- seconds from its start: the bars hide the old screen, the coin's first flip, how many, the winner told, the names leave
local COVER, FLIP, FLIPS, LAND, FLY = 0.36, 0.95, 12, 2.105, 2.725
local BOARD, HOME = 0.1, 0.45 -- from the names leaving, when the board opens and when they're there
local BIG, WIDE, HIGH = 1.65, 621, 72 -- how much bigger a player's row is until then, and how big it is there
local TITLE, SMALL = 170, 56

local way = {}
local canvas, started -- its canvas, the second it began

function way.on() return canvas ~= nil end

function way.stop()
  if canvas and il2cpp.alive(canvas) then UE.Object.Destroy(canvas.gameObject) end
  canvas, started = nil, nil
end

-- whether the old screen is still to be seen
function way.holding() return canvas ~= nil and motion.time() < started + COVER end

-- when the board opens under it
function way.opens() return canvas and started + FLY + BOARD or nil end

local function lerp(a, b, k) return a + (b - a) * k end

-- draws what goes home: where its left end and middle are now, and there, with how much smaller it is there
local function fly(root, from, to, scale, draw)
  local outer, inner = moves.hinge(root, from[1], from[2])
  draw(inner)
  motion.run(outer, started + FLY, HOME, function(k)
    local size = lerp(1, scale, k)
    outer.localScale, outer.anchoredPosition = { size, size, 1 }, at(lerp(from[1], to[1], k), lerp(from[2], to[2], k))
  end, motion.both)
end

local function title(V, root)
  local middle, line = V.width / 2, "Pick and ban"
  local measured = V.text(root, at(0, 0), TITLE, line)
  local wide = measured.preferredWidth
  measured.enabled = false
  UE.Object.Destroy(measured.gameObject)
  local left = middle - wide / 2
  fly(root, { left, 330 }, { 222, 66 }, SMALL / TITLE, function(inner)
    moves.say(V, started + 0.42, { letters = 0.028, last = 0.4 })(inner, at(left, 330), TITLE, line)
  end)
  local under = parts.bar(root, middle, 452, 1, 6, { 1, 1, 1, 0 })
  local function grow(k)
    under.transform.sizeDelta, under.transform.anchoredPosition = { math.max(1, 1120 * k), 6 }, at(middle - 560 * k, 452)
    under.color = { 1, 1, 1, k > 0 and 0.6 or 0 }
  end
  motion.run(under, started + 0.55, 0.45, grow, motion.out5)
  motion.at(under, started + FLY, function()
    motion.run(under, started + FLY, HOME, function(k) grow(1 - k) end, motion.both)
  end)
end

local function question(V, root, name)
  local place, room = at(V.width / 2, 512), V.width - 400
  local ask, answer = "Who picks first?", ("%s picks first"):format(name)
  local dim = { 1, 1, 1, 0.6 }
  local group = ui.group(root, NAME .. "-asks")
  moves.say(V, started + 0.72)(group, place, 44, ask, dim, 4, { 0.5, 0.5 }, room)
  motion.at(root, started + LAND + 0.05, function()
    UE.Object.Destroy(group.gameObject)
    local told = moves.say(V, started + LAND + 0.05, { was = { ask, dim } })(root, place, 44, answer, C.white, 4, { 0.5, 0.5 }, room)
    motion.at(told, started + FLY, function()
      motion.run(told, started + FLY, HOME / 2, function(k) told.color = { 1, 1, 1, 1 - k } end)
    end)
  end)
end

-- a player's row, white while the coin is on them. gives show(k), how much of it is white
local function row(V, root, s, who, first, top)
  local p, wide, high = s.players[who], WIDE * BIG, HIGH * BIG
  local x, wins = (V.width - wide + parts.lean(high)) / 2, who == first
  local middle, there = top + high / 2, wins and 850 or 932
  local show
  fly(root, { x, top }, { 115, there }, 1 / BIG, function(inner)
    local function words(under, ink, gold)
      motion.at(under, started + LAND, function()
        moves.say(V, started + LAND + (wins and 0.12 or 0.2))(under, at(x + 21 * BIG, middle), 32 * BIG, wins and "A" or "B", gold)
      end)
      parts.avatar(under, at(x + 63 * BIG, middle), 52 * BIG, p)
      parts.name(V, under, at(x + 131 * BIG, middle), 34 * BIG, p, 320 * BIG, ink)
    end
    moves.open(inner, { x, top, wide, high }, { from = started + (top < 700 and 0.62 or 0.7), last = 0.4 }, function(under)
      parts.bar(under, x, top, wide, high, C.faint)
      words(under, C.white, C.gold)
    end)
    local lit
    lit, show = moves.window(inner, NAME .. "-lit", { x, top, wide, high })
    parts.bar(lit, x, top, wide, high, C.white)
    words(lit, parts.BLACK, { 0.59, 0.41, 0, 1 })
    if wins then moves.light(inner, { x, top, wide, high }, started + LAND, { last = 0.5, strong = 0.35, wide = 110 }) end
  end)
  if wins then moves.rays(root, { x, top, wide, high }, started + LAND, { colour = C.white, count = 6, reach = 330, last = 0.6 }) end
  return show
end

local function draw(V, s)
  local root = canvas
  local first, mine, theirs = s.first, parts.sides(s)
  local shade = ui.rect(root, NAME .. "-taps", { 0, 0 }, { V.width, 1080 }, { 0, 0, 0, 0 }, { 0, 0 })
  V.tappable(shade, function() motion.skip(started + FLY) end)
  motion.at(shade, started + FLY, function() UE.Object.Destroy(shade.gameObject) end)
  motion.at(root, started + COVER, function()
    title(V, root)
    question(V, root, s.players[first].name)
    local show = { [mine] = row(V, root, s, mine, first, 610), [theirs] = row(V, root, s, theirs, first, 752) }
    local flip = started + FLIP
    for i = 1, FLIPS do
      -- the last one is on who picks first
      local on = (FLIPS - i) % 2 == 0 and first or 3 - first
      motion.at(root, flip, function()
        show[on](1)
        show[3 - on](0)
      end)
      if i < FLIPS then
        sound.at(root, flip, "tick")
        flip = flip + 0.05 + 0.011 * (i - 1)
      end
    end
    sound.at(root, started + LAND, "ready")
    motion.at(root, started + FLY, function()
      motion.run(root, started + FLY, HOME, function(k) show[first](1 - k) end, motion.both)
    end)
  end)
  moves.sweep(root, V.width, started)
  sound.at(root, started, "sweep")
  motion.at(root, started + FLY + HOME, way.stop)
end

local try = log.guard(function(...)
  draw(...)
  return true
end)

function way.start(V, state)
  way.stop()
  if motion.still() then return end
  started = motion.time()
  canvas = ui.screen(NAME, 32100)
  if not try(V, state) then way.stop() end
end

return way
