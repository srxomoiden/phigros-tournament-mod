-- how numbers read on screen
local text = {}

local CLOSE = 1e-9 -- accuracies nearer than this are the same, only added up in another order
local MOST = 6 -- digits after the point

local function digits(value, count) return ("%." .. count .. "f%%"):format(value) end

function text.accuracy(value) return digits(value, 2) end

-- two totals, with as many digits as it takes to tell them apart
function text.pair(a, b)
  local count = 2
  if math.abs(a - b) > CLOSE then
    while count < MOST and digits(a, count) == digits(b, count) do count = count + 1 end
  end
  return digits(a, count), digits(b, count)
end

-- how far ahead a total is, with its sign
function text.lead(value)
  if math.abs(value) <= CLOSE then return digits(0, 2) end
  local count = 2
  while count < MOST and tonumber(("%." .. count .. "f"):format(value)) == 0 do count = count + 1 end
  if count > 2 then count = math.min(MOST, count + 1) end
  return (value > 0 and "+" or "") .. digits(value, count)
end

-- a time left in ms, 0:00 only once it's over
function text.clock(ms)
  local seconds = math.max(0, math.ceil(ms / 1000))
  return ("%d:%02d"):format(seconds // 60, seconds % 60)
end

-- constants go in tenths, as whole numbers
function text.constant(tenths) return ("%.1f"):format(tenths / 10) end

function text.range(range)
  local low, high = text.constant(range[1]), text.constant(range[2])
  return low == high and low or low .. " - " .. high
end

function text.score(value) return ("%07d"):format(value) end

return text
