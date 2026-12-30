-- the open matches: join one, enter a code, make one, or practice
local log, parts, text = require("log"), require("screens.parts"), require("text")
local C = phigrospp.ui.colours
local at = parts.at

local list = {}

local function players(room) return room.playing and "Playing" or ("%d/2"):format(room.players) end

function list.draw(V, ctx)
  local match, right = ctx.match, V.width - 1920
  V.part("top", "", function(root)
    parts.top(V, root, "1v1", function() ctx.go(nil) end)
    V.action(root, at(right + 1118, 28), 300, "Enter a code", ctx.code)
    V.action(root, at(right + 1434, 28), 400, "Create a match", function() ctx.go("create") end)
  end)

  local rooms = ctx.rooms -- nil until they came, false when they can't be read
  local key = { tostring(rooms and #rooms) }
  for i, r in ipairs(rooms or {}) do
    key[i + 1] = table.concat({ r.code, r.host.name, r.host.number or "", r.host.avatar, r.range[1], r.range[2], r.songs, players(r) }, " ")
  end
  V.part("rooms", table.concat(key, "\n"), function(root)
    local wide = math.floor(V.width * 0.656)
    local constant, songs = wide * 0.508, wide * 0.759
    local rows = V.width / 2 - wide / 2 + 99 -- where the first one starts
    if rooms and rooms[1] then
      V.text(root, at(rows + 130, 176), 26, "Host", C.dim)
      V.text(root, at(rows + constant + 26, 176), 26, "Constant", C.dim)
      V.text(root, at(rows + songs, 176), 26, "Songs", C.dim)
      V.text(root, at(rows + wide - 54, 176), 26, "Players", C.dim, 5, { 1, 0.5 })
    end
    phigrospp.ui.rows(root, "phigros-1v1-rooms", phigrospp.ui.menuFont(), { 0, 150 }, { V.width, 740 }, {
      width = wide, height = 96, items = rooms or rooms == false and {} or nil,
      empty = rooms and "No match is open, create the first one" or "The 1v1 server can't be reached",
      row = log.guard(function(row, r)
        local ink = (r.playing or r.players > 1) and C.dim or C.white
        parts.avatar(row, { 22, 48 }, 60, r.host).color = { 1, 1, 1, ink[4] }
        parts.name(V, row, { 104, 48 }, 40, r.host, constant - 130, ink)
        V.text(row, { constant, 48 }, 36, text.range(r.range), ink)
        V.text(row, { songs, 48 }, 36, tostring(r.songs), ink)
        V.text(row, { wide - 54, 48 }, 32, players(r), ink, 5, { 1, 0.5 })
      end),
      tap = log.guard(ctx.join),
    })
  end)

  V.part("foot", ("%s %s"):format(match.entering, ctx.making), function(root)
    if match.entering then
      V.text(root, at(120, 974), 28, ("Joining %s..."):format(match.entering))
    else
      V.text(root, at(120, 974), 28, "Joining a match means you agree to its constant range.", C.dim)
    end
    V.action(root, at(V.width - 520, 936), 440, "Practice with a bot", not ctx.making and ctx.practice or nil)
  end)
end

return list
