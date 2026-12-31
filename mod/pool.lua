-- the charts a match can draw: the game's own IN and AT this player unlocked. constants are in tenths, as whole numbers:
-- the game's are floats, which two phones may not write the same
local pool = {}

local LEVELS = { "IN", "AT" }
-- chapter 8's story starts Crave Wave and The Chariot ~REVIIVAL~ in the place of these, and the match would wait for them
local SWAPPED = { microwav = true, cereris = true }
local unlocked -- read once per screen of the game: a song played may have unlocked another

local function swapped(s)
  return SWAPPED[s.name:lower():gsub("%W", "")] or SWAPPED[s.id:lower():match("^(%w+)%.")]
end

local function all()
  if unlocked then return unlocked end
  unlocked = {}
  for _, s in ipairs(songs()) do
    for _, level in ipairs(LEVELS) do
      local chart = s.charts[level]
      if chart and not swapped(s) and phigrospp.unlocked(s.id, level) then
        unlocked[#unlocked + 1] = { id = s.id, level = level, constant = math.floor(chart.constant * 10 + 0.5) }
      end
    end
  end
  return unlocked
end

on("scene", function() unlocked = nil end)

function pool.charts(from, to)
  local found = {}
  for _, chart in ipairs(all()) do
    if chart.constant >= from and chart.constant <= to then found[#found + 1] = chart end
  end
  return found
end

-- how many charts there are in a range, and of how many songs: a match never draws two charts of one
function pool.count(from, to)
  local charts, seen, titles = pool.charts(from, to), {}, 0
  for _, chart in ipairs(charts) do
    if not seen[chart.id] then seen[chart.id], titles = true, titles + 1 end
  end
  return #charts, titles
end

-- how many charts there are of each whole constant
function pool.histogram()
  local counts = {}
  for _, chart in ipairs(all()) do
    local whole = chart.constant // 10
    counts[whole] = (counts[whole] or 0) + 1
  end
  return counts
end

return pool
