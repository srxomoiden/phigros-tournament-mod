-- what moves on the mod's screens, all on one clock, which a tap may push ahead. a move belongs to a piece and goes with
-- it. one that fails jumps to its end: nothing here may keep a screen from being used
local log = require("log")

local reduced = setting("Reduce motion", false, { category = "1v1", hint = "The screens open at once, as in earlier versions" })

local motion = {}
local ahead = 0 -- the seconds the clock was pushed by
-- in the order they came: { owner, from, last, draw, ease } a move, { owner, draw, loops = true } one that never ends,
-- { owner, from, fn } a moment
local going = {}

-- how far a move is, from 0 to 1, by how much of its time is gone
function motion.out3(k) return 1 - (1 - k) ^ 3 end
function motion.out5(k) return 1 - (1 - k) ^ 5 end
function motion.both(k) return k < 0.5 and 4 * k ^ 3 or 1 - (2 - 2 * k) ^ 3 / 2 end
function motion.back(k) return 1 + 2.9 * (k - 1) ^ 3 + 1.9 * (k - 1) ^ 2 end

function motion.time() return now() + ahead end

-- whether the player wants less of it
function motion.still() return reduced() == true end

local try = log.guard(function(fn, ...)
  fn(...)
  return true
end)

local function shown(m, k) return try(m.draw, m.ease and m.ease(k) or k, k >= 1) end

-- draw(k, done) with k from 0 to 1, for `seconds` from the second `from`. it's drawn as it starts right now, and done once:
-- an ease may give 1 before
function motion.run(owner, from, seconds, draw, ease)
  local m = { owner = owner, from = from, last = seconds, draw = draw, ease = ease }
  local k = motion.still() and 1 or math.max(0, math.min(1, (motion.time() - from) / seconds))
  if shown(m, k) and k < 1 then
    going[#going + 1] = m
  elseif k < 1 then
    try(draw, 1, true)
  end
end

-- draw(seconds) each frame
function motion.loop(owner, draw)
  if not motion.still() then going[#going + 1] = { owner = owner, draw = draw, loops = true } end
end

-- fn(the second its frame began) once, at a second
function motion.at(owner, from, fn) going[#going + 1] = { owner = owner, from = from, fn = fn } end

function motion.skip(to) ahead = ahead + math.max(0, to - motion.time()) end

function motion.running()
  local count = 0
  for _, m in ipairs(going) do
    if m.last then count = count + 1 end
  end
  return count
end

-- a frame of one, and whether it goes on
local function step(m, t)
  if not il2cpp.alive(m.owner) then return false end
  if m.loops then return try(m.draw, t) == true end
  if t < m.from then return true end
  if m.fn then
    try(m.fn, t)
    return false
  end
  local k = math.min(1, (t - m.from) / m.last)
  if shown(m, k) then return k < 1 end
  if k < 1 then try(m.draw, 1, true) end
  return false
end

on("update", log.guard(function()
  if not going[1] then return end
  local t, all = motion.time(), going
  going = {} -- those started by the ones going on come after them
  local kept = {}
  for _, m in ipairs(all) do
    if step(m, t) then kept[#kept + 1] = m end
  end
  for _, m in ipairs(going) do kept[#kept + 1] = m end
  going = kept
end))

return motion
