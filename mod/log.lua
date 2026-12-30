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

return setmetatable(log, {
  __call = function(_, message, ...)
    if select("#", ...) > 0 then message = message:format(...) end
    last = last + 1
    lines[last] = os.date("%H:%M:%S ") .. message:gsub("%c", " ")
    if last - first >= KEPT then lines[first], first = nil, first + 1 end
  end,
})
