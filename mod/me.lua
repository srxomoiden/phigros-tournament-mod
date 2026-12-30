-- who plays: their phigros.tools profile, or a name asked once and kept
local ask = require("ask")

local FILE = phigrospp.root .. "/name"
local LONGEST = 16

local me = {}

local function cleaned(name)
  name = name:gsub("%c", " "):gsub("%s+", " "):gsub("^ ", ""):gsub(" $", "")
  local over = utf8.len(name) and utf8.offset(name, LONGEST + 1)
  return over and name:sub(1, over - 1) or name
end

-- { name, number, avatar, rks }, nothing for a player without a profile who gave no name yet
function me.profile()
  local name, number = (phigrospp.tag() or ""):match("^(.+)#(%d+)$")
  if not name and phigrospp.exists(FILE) then name = phigrospp.read(FILE) end
  if not name or name == "" then return nil end
  return { name = name, number = math.tointeger(tonumber(number)), avatar = appearance().avatar, rks = rks() }
end

-- done(profile) once they gave a name
function me.ask(done)
  ask({ title = "What's your name?", message = "Your opponents see it. A phigros.tools profile's name is used instead once you have one.",
    input = "Name", yes = "OK" }, function(yes, typed)
    if not yes then return end
    local name = cleaned(typed or "")
    if name == "" then return me.ask(done) end
    phigrospp.write(FILE, name)
    done(me.profile())
  end)
end

-- fn(profile), after asking their name when it isn't known
function me.known(fn)
  local profile = me.profile()
  if profile then fn(profile) else me.ask(fn) end
end

return me
