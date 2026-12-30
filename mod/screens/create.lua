-- a new match: the constants its charts are drawn from, how many songs, who can join
local ask, pool, text, parts = require("ask"), require("pool"), require("text"), require("screens.parts")
local json, C = phigrospp.json, phigrospp.ui.colours
local at = parts.at

local FILE = phigrospp.root .. "/create.json"
local LOW, HIGH = 10, 180 -- constants, in tenths
local NEEDS = { [3] = 5, [5] = 7 } -- how many charts a match draws, each of another song

local create = {}
local picked -- { range, songs, open } as in the server's rules

-- around the player's level, wider when few of their songs are there
local function usual()
  local level = math.floor(rks())
  local from, to = math.max(LOW, (level - 1) * 10), math.max(LOW + 9, math.min(HIGH, level * 10 + 9))
  while select(2, pool.count(from, to)) < NEEDS[5] and (from > LOW or to < HIGH) do
    from, to = math.max(LOW, from - 10), math.min(HIGH, to + 10)
  end
  return { range = { from, to }, songs = 3, open = true }
end

local function sound(kept)
  local range = type(kept) == "table" and kept.range
  if type(range) ~= "table" or not NEEDS[kept.songs] or type(kept.open) ~= "boolean" then return false end
  local from, to = math.tointeger(range[1]), math.tointeger(range[2])
  return from and to and LOW <= from and from <= to and to <= HIGH
end

-- what a match is made of: as the player last made one
function create.picked()
  if picked then return picked end
  local ok, kept = pcall(function() return json.decode(phigrospp.read(FILE)) end)
  picked = ok and sound(kept) and kept or usual()
  return picked
end

function create.keep() phigrospp.write(FILE, json.encode(create.picked())) end

-- whether the player has the songs for it
function create.enough()
  local p = create.picked()
  local _, titles = pool.count(p.range[1], p.range[2])
  return titles >= NEEDS[p.songs], titles, NEEDS[p.songs]
end

-- an end of the range, which takes the other along when it's typed past it
local function set(which, value)
  local range = create.picked().range
  range[which] = math.max(LOW, math.min(HIGH, value))
  if range[1] > range[2] then range[3 - which] = range[which] end
end

local function step(ctx, which, by)
  local range = create.picked().range
  local value = range[which] + by
  if which == 1 and value > range[2] or which == 2 and value < range[1] then return end
  set(which, value)
  ctx.refresh()
end

local function type_(ctx, which, before)
  local range = create.picked().range
  ask({ title = which == 1 and "From" or "To", input = "Constant", value = before or text.constant(range[which]), yes = "OK",
    message = "A constant, like 15.7." }, function(yes, typed)
    if not yes then return end
    local value = tonumber((typed:gsub("%s", ""):gsub(",", ".")))
    if not value or value ~= value then return type_(ctx, which, typed) end
    set(which, math.floor(math.max(0, math.min(100, value)) * 10 + 0.5))
    ctx.refresh()
  end)
end

function create.draw(V, ctx)
  local p = create.picked()
  local from, to = p.range[1], p.range[2]
  local enough, titles, needs = create.enough()
  local wide = V.width - 160
  local half = (wide - 80) / 2

  V.part("top", "", function(root)
    parts.top(V, root, "New match", function() ctx.go("list") end)
    V.text(root, at(120, 974), 28, "Both players play every song. The highest total accuracy wins.", C.dim)
  end)

  V.part("range", ("%d %d %d"):format(from, to, needs), function(root)
    parts.header(V, root, 80, 150, wide, "star", "Constant range",
      ("%d of your songs fit, a match needs %d"):format(titles, needs))
    local counts, most, last = pool.histogram(), 1, 17
    for whole, count in pairs(counts) do most, last = math.max(most, count), math.max(last, whole) end
    local space = (V.width - 832) / last
    for whole = 1, last do
      local count = counts[whole] or 0
      local on = whole * 10 + 9 >= from and whole * 10 <= to
      local high = count > 0 and 40 + math.floor(184 * count / most) or 6
      local x = 150 + (whole - 1) * space
      parts.bar(root, x + parts.lean(high), 470 - high, space - 14, high, on and C.white or { 1, 1, 1, 0.14 })
      V.text(root, at(x + (space - 14) / 2, 498), 26, tostring(whole), on and C.white or C.dim, 4, { 0.5, 0.5 })
    end
    local x = V.width - 590
    for which, label in ipairs({ "From", "To" }) do
      parts.stepper(V, root, x, 160 + which * 108, label, text.constant(p.range[which]),
        function() step(ctx, which, -1) end, function() step(ctx, which, 1) end, function() type_(ctx, which) end)
    end
    V.text(root, at(x + 272, 484), 24, "Tap a number to type it", C.dim, 4, { 0.5, 0.5 })
  end)

  V.part("songs", tostring(p.songs), function(root)
    parts.header(V, root, 80, 580, half, "layers", "Songs")
    local each = (half - 60) / 2
    for i, choice in ipairs({ { 3, "Draw 5, pick 1, ban 1 each" }, { 5, "Draw 7, pick 2, ban 1 each" } }) do
      parts.choice(V, root, 130 + (i - 1) * (each + 16), 668, each, choice[1] .. " songs", choice[2], p.songs == choice[1], function()
        p.songs = choice[1]
        ctx.refresh()
      end)
    end
  end)

  V.part("open", tostring(p.open), function(root)
    local left = 160 + half
    parts.header(V, root, left, 580, half, "users", "Who can join")
    local each = (half - 60) / 2
    for i, choice in ipairs({ { true, "Anyone", "Listed in 1v1" }, { false, "With the code", "Hidden from the list" } }) do
      parts.choice(V, root, left + 50 + (i - 1) * (each + 16), 668, each, choice[2], choice[3], p.open == choice[1], function()
        p.open = choice[1]
        ctx.refresh()
      end)
    end
  end)

  V.part("go", ("%s %s"):format(enough, ctx.making), function(root)
    parts.go(V, root, ctx.making and "Creating..." or "Create", enough and not ctx.making and ctx.create or nil)
  end)
end

return create
