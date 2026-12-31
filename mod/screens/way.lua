-- the way into the picks and bans: the coin flips between the two names, then both fly to their places on the board
local motion, moves, sound = require("motion"), require("moves"), require("sound")
local parts, stage = require("screens.parts"), require("screens.stage")
local ui, UE = phigrospp.ui, CS.UnityEngine
local C = ui.colours
local at = parts.at

local NAME = "phigros-1v1-way"
-- seconds from its start: the coin's first flip, how many, the winner told, the names leave
local FLIP, FLIPS, LAND, FLY = 0.95, 12, 2.105, 2.725
local BOARD, HOME = 0.1, 0.45 -- from the names leaving, when the board opens and when they're there
local BIG, WIDE, HIGH = 1.65, 621, 72 -- how much bigger a player's row is until then, and how big it is there
local TITLE, SMALL = 170, 56

local function title(V, root, on)
  local line = "Pick and ban"
  local left = (V.width - on.measure(V, root, TITLE, line)) / 2
  on.fly(root, { left, 330 }, { 222, 66 }, SMALL / TITLE, HOME, function(inner)
    moves.say(V, on.at(0.42), { letters = 0.028, last = 0.4 })(inner, at(left, 330), TITLE, line)
  end)
  on.line(V, root, 452, 0.55, 0.45, FLY, HOME)
end

local function question(V, root, on, name)
  local place, room = at(V.width / 2, 512), V.width - 400
  local ask, answer = "Who picks first?", ("%s picks first"):format(name)
  local dim = { 1, 1, 1, 0.6 }
  local group = ui.group(root, NAME .. "-asks")
  moves.say(V, on.at(0.72))(group, place, 44, ask, dim, 4, { 0.5, 0.5 }, room)
  motion.at(root, on.at(LAND + 0.05), function()
    UE.Object.Destroy(group.gameObject)
    local told = moves.say(V, on.at(LAND + 0.05), { was = { ask, dim } })(root, place, 44, answer, C.white, 4, { 0.5, 0.5 }, room)
    motion.at(told, on.at(FLY), function()
      motion.run(told, on.at(FLY), HOME / 2, function(k) told.color = { 1, 1, 1, 1 - k } end)
    end)
  end)
end

-- a player's row, white while the coin is on them. gives show(k), how much of it is white
local function row(V, root, on, s, who, first, top)
  local p, wide, high = s.players[who], WIDE * BIG, HIGH * BIG
  local x, wins = (V.width - wide + parts.lean(high)) / 2, who == first
  local middle, there = top + high / 2, wins and 850 or 932
  local show
  on.fly(root, { x, top }, { 115, there }, 1 / BIG, HOME, function(inner)
    local function words(under, ink, gold)
      motion.at(under, on.at(LAND), function()
        moves.say(V, on.at(LAND + (wins and 0.12 or 0.2)))(under, at(x + 21 * BIG, middle), 32 * BIG, wins and "A" or "B", gold)
      end)
      parts.avatar(under, at(x + 63 * BIG, middle), 52 * BIG, p)
      parts.name(V, under, at(x + 131 * BIG, middle), 34 * BIG, p, 320 * BIG, ink, 0.75)
    end
    moves.open(inner, { x, top, wide, high }, { from = on.at(top < 700 and 0.62 or 0.7), last = 0.4 }, function(under)
      parts.plate(under, x, top, wide, high)
      parts.bar(under, x, top, wide, high, C.faint)
      words(under, C.white, C.gold)
    end)
    local lit
    lit, show = moves.window(inner, NAME .. "-lit", { x, top, wide, high })
    parts.bar(lit, x, top, wide, high, C.white)
    words(lit, parts.BLACK, { 0.59, 0.41, 0, 1 })
    if wins then moves.light(inner, { x, top, wide, high }, on.at(LAND), { last = 0.5, strong = 0.35, wide = 110 }) end
  end)
  if wins then moves.rays(root, { x, top, wide, high }, on.at(LAND), { colour = C.white, count = 6, reach = 330, last = 0.6 }) end
  return show
end

local function draw(V, root, s, on)
  local first, mine, theirs = s.first, parts.sides(s)
  title(V, root, on)
  question(V, root, on, s.players[first].name)
  local show = { [mine] = row(V, root, on, s, mine, first, 610), [theirs] = row(V, root, on, s, theirs, first, 752) }
  local flip = on.at(FLIP)
  for i = 1, FLIPS do
    -- the last one is on who picks first
    local lit = (FLIPS - i) % 2 == 0 and first or 3 - first
    motion.at(root, flip, function()
      show[lit](1)
      show[3 - lit](0)
    end)
    if i < FLIPS then
      sound.at(root, flip, "tick")
      flip = flip + 0.05 + 0.011 * (i - 1)
    end
  end
  sound.at(root, on.at(LAND), "ready")
  motion.at(root, on.at(FLY), function()
    motion.run(root, on.at(FLY), HOME, function(k) show[first](1 - k) end, motion.both)
  end)
end

return stage({ name = NAME, fly = FLY, opens = FLY + BOARD, last = FLY + HOME, draw = draw })
