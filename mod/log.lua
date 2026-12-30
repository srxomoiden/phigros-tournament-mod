-- the last things that happened, for the player to send with a report. never a token of a room: who reads the log could
-- play in the player's place
local config = require("config")

local KEPT = 300
local lines, first, last = {}, 1, 0

local log = {}

function log.share()
  local head = ("Phigros 1v1 %s on Phigros++ %s, %s"):format(config.version, phigrospp.version, phigrospp.system())
  phigrospp.share(head .. "\n" .. table.concat(lines, "\n", first, last))
end

-- fn whose errors go to the log too, for the player to send, and never stop what called it
function log.guard(fn)
  local function failed(err)
    local message = debug.traceback(tostring(err), 2)
    print("1v1 failed: " .. message)
    log(message)
  end
  return function(...)
    local result = table.pack(xpcall(fn, failed, ...))
    if result[1] then return table.unpack(result, 2, result.n) end
  end
end

return setmetatable(log, {
  __call = function(_, message, ...)
    if select("#", ...) > 0 then message = message:format(...) end
    last = last + 1
    lines[last] = os.date("%H:%M:%S ") .. message:gsub("%c+", " ")
    if last - first >= KEPT then lines[first], first = nil, first + 1 end
  end,
})
