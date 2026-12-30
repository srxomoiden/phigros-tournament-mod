-- the room before a match: who's in it and what's played
local parts, text = require("screens.parts"), require("text")
local C = phigrospp.ui.colours
local at = parts.at

local waiting = {}
local agreed -- { code =, range = } as last shown, to tell a guest when their host changes it

local function seat(V, root, x, player, own, host)
  local y = 160
  parts.bar(root, x, y, 800, 420, own and parts.OWN or C.faint)
  if not player then
    phigrospp.ui.spinner(root, "phigros-1v1-spinner", at(x + 344, 330), 72, C.dim)
    V.text(root, at(x + 344, 430), 38, "Waiting for a player", C.dim, 4, { 0.5, 0.5 })
    return
  end
  parts.face(root, x, y, 320, 420, player)
  if host then V.icon(root, at(x + 312, y + 78), 52, "crown", C.gold) end
  V.text(root, at(x + 298, y + 158), 60, player.name, C.white, 3, nil, 440)
  if player.number then V.text(root, at(x + 280, y + 226), 34, ("#%04d"):format(player.number), C.dim) end
  V.text(root, at(x + 262, y + 292), 34, ("RKS %.2f"):format(player.rks), C.dim)
  local ready = player.ready and player.here
  V.icon(root, at(x + 244, y + 362), 44, player.here and "check" or "clock", ready and C.green or { 1, 1, 1, 0.2 })
  V.text(root, at(x + 302, y + 362), 34, not player.here and "Away" or ready and "Ready" or "Not ready", ready and C.green or C.dim)
end

-- what the room waits for: a line, another under it, and whether this player can be ready
local function status(s)
  local me, other = s.players[s.you], s.players[3 - s.you]
  local COIN = "When you both are, a coin flip decides who picks first."
  if not other then return "Waiting for a player to join.", s.open and "The room is listed in 1v1, or send its code with Invite." or "Send its code with Invite." end
  if not me.told or not other.told then return "Comparing your songs...", COIN end
  if s.titles < s.needs then
    return ("You have %d songs in common, a match needs %d."):format(s.titles, s.needs),
      s.you == 1 and "Widen the range, or make another match." or "The host can widen the range."
  end
  if not other.here then return ("Waiting for %s to come back."):format(other.name), COIN, true end
  if other.ready then return ("%s is ready."):format(other.name), COIN, true end
  if me.ready then return ("Waiting for %s to be ready."):format(other.name), COIN, true end
  return "Get ready to start.", COIN, true
end

function waiting.draw(V, ctx)
  local match = ctx.match
  local s = match.state
  local me = s.players[s.you]
  local range = text.range(s.range)
  local aside = (V.width - 1920) / 2
  if agreed and agreed.code == s.code and agreed.range ~= range and s.you ~= 1 then
    toast(("The range is now %s"):format(range))
  end
  agreed = { code = s.code, range = range }

  V.part("top", ("%s %s"):format(s.code, s.players[1].name), function(root)
    local x = parts.top(V, root, ("%s's match"):format(s.players[1].name), ctx.leave, V.width - 970) + 60
    if s.bot then return end
    V.text(root, at(x, 66), 30, "Code", C.dim)
    V.plate(root, at(x + 92, 38), { 210, 56 }, C.faint, 34, s.code, C.white)
    V.action(root, at(V.width - 346, 28), 260, "Invite", ctx.invite)
  end)
  parts.line(V, match)

  local key = ""
  for _, p in ipairs(s.players) do
    key = key .. (p and ("%s %s %s %s %s %s\n"):format(p.name, p.number, p.avatar, p.rks, p.ready, p.here) or "\n")
  end
  V.part("seats", key, function(root)
    for i, p in ipairs(s.players) do seat(V, root, aside + (i == 1 and 195 or 1035), p, i == s.you, i == 1) end
    V.plate(root, at(aside + 925, 328), { 100, 84 }, C.white, 44, "VS", parts.BLACK)
  end)
  local known = s.players[1] and s.players[2] and s.players[1].told and s.players[2].told
  V.part("rules", ("%s %s %s"):format(range, s.songs, known and s.charts), function(root)
    parts.bar(root, aside + 170, 640, 1660, 108, { 1, 1, 1, 0.1 })
    parts.bar(root, aside + 170, 640, 850, 108, C.white)
    for i, stat in ipairs({ { range, "Constant" }, { tostring(s.songs), "Songs" }, { known and tostring(s.charts) or "-", "Charts you both have" } }) do
      local x = aside + ({ 330, 565, 810 })[i]
      V.text(root, at(x, 680), 44, stat[1], parts.BLACK, 4, { 0.5, 0.5 })
      V.text(root, at(x, 720), 24, stat[2], parts.BLACK, 4, { 0.5, 0.5 })
    end
    V.text(root, at(aside + 1064, 694), 30, "Modifiers off, mirror allowed, no restart")
  end)

  local line, under, able = status(s)
  V.part("foot", ("%s\n%s\n%s %s"):format(line, under, able, me.ready), function(root)
    local widen = s.you == 1 and s.titles < s.needs and known
    local room = V.width - (widen and 860 or 560)
    V.text(root, at(100, 954), 32, line, C.white, 3, nil, room)
    V.text(root, at(100, 1000), 28, under, C.dim, 3, nil, room)
    if widen then
      V.action(root, at(V.width - 720, 936), 300, "Widen range", ctx.widen)
    end
    if me.ready then
      V.action(root, at(V.width - 400, 936), 320, "Cancel", function() match.ready(false) end)
    else
      parts.go(V, root, "Ready", able and function() match.ready(true) end or nil)
    end
  end)
end

return waiting
