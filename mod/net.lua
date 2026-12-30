-- the mod's line to its server, the only file that knows where and how: requests for the rooms, and a socket to one,
-- made again whenever it drops
local config, log = require("config"), require("log")
local json = phigrospp.json

local WAITS = { 1, 2, 4, 8, 10 } -- seconds before connecting again, the last from then on
local PING = 10 -- seconds between two pings: the server takes 25 without any for a player gone
local SILENCE = 25 -- and so does the mod, as a phone going from wi-fi to 4G never hears its connection end
local CONNECT = 10 -- seconds a connection may take to be made
local FLUSH = 3 -- seconds the last message has to leave

local net = { UNREACHABLE = "The 1v1 server can't be reached" }
local WHY = { [404] = "This room is closed", [429] = "The 1v1 server is busy, try again later", [503] = "The 1v1 server is busy, try again later" }

local line -- the room connected to: { code, on = handlers, socket, up, tries, heard = when, pinged = when, retry = cancels it }

-- done(answer), or done(nil, why it failed)
local function request(method, path, body, done)
  phigrospp.fetch(method, ("https://%s%s"):format(config.host, path), body and json.encode(body), log.guard(function(status, text)
    local ok, answer = pcall(json.decode, text)
    if status >= 200 and status < 300 and ok and type(answer) == "table" then return done(answer) end
    log("%s %s: %d", method, path, status)
    done(nil, WHY[status] or net.UNREACHABLE)
  end), 10)
end

function net.rooms(done)
  request("GET", "/rooms", nil, function(answer, why) done(answer and answer.rooms, why) end)
end

function net.room(code, done) request("GET", "/rooms/" .. code, nil, done) end

-- options: { range, songs, open, bot }. gives { code, token }
function net.create(options, done) request("POST", "/rooms", options, done) end

local connect

local function lost(l)
  l.socket, l.up, l.tries = nil, false, l.tries + 1
  l.on.down(l.tries)
  if line ~= l then return end -- given up
  l.retry = after(WAITS[math.min(l.tries, #WAITS)], log.guard(function() connect(l) end))
end

function connect(l)
  if line ~= l then return end
  l.heard, l.pinged = now(), now()
  local socket
  -- what an older connection still says is of no use
  local function current(fn)
    return log.guard(function(...)
      if line == l and l.socket == socket then return fn(...) end
    end)
  end
  socket = phigrospp.socket(("wss://%s/rooms/%s/ws"):format(config.host, l.code), {
    open = current(function() socket.send(json.encode(l.on.hello())) end),
    message = current(function(text)
      l.heard = now()
      local ok, message = pcall(json.decode, text)
      if not ok or type(message) ~= "table" then return end -- pong
      if message.t == "welcome" then l.up, l.tries = true, 0 end
      l.on.message(message)
    end),
    close = current(function() lost(l) end),
  })
  l.socket = socket
end

every(1, log.guard(function()
  local l = line
  if not l or not l.socket then return end
  if now() - l.heard > (l.up and SILENCE or CONNECT) then
    log("the server went silent")
    l.socket.close()
    return lost(l)
  end
  if l.up and now() - l.pinged >= PING then
    l.pinged = now()
    l.socket.send("ping")
  end
end))

-- keeps a line to a room until net.close: on.hello() gives the first message of each connection, on.message(m) gets what
-- the server says, on.down(tries) hears it dropped
function net.open(code, on)
  net.close()
  line = { code = code, on = on, tries = 0 }
  connect(line)
end

-- a message, lost when the line is down: the server's next state tells what it misses
function net.send(message)
  if not line or not line.up then return false end
  line.socket.send(json.encode(message))
  return true
end

-- ends the line, after a last message
function net.close(message)
  local l = line
  if not l then return end
  if l.retry then l.retry() end
  local flushed = message and net.send(message)
  line = nil
  if not l.socket then return end
  if flushed then after(FLUSH, l.socket.close) else l.socket.close() end
end

return net
