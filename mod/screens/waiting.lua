-- the room before a match: who's in it and what's played
local motion, moves, sound = require("motion"), require("moves"), require("sound")
local parts, text = require("screens.parts"), require("text")
local C = phigrospp.ui.colours
local at = parts.at

local waiting = {}
local agreed -- { code =, range = } as last shown, to tell a guest when their host changes it

local since = moves.diary()

local LETTERS = { letters = 0.018, last = 0.32 }
local SCRAMBLED = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"

-- how a player stands, and the icon for it
local function standing(player)
  if not player then return "", "clock" end
  return not player.here and "Away" or player.ready and "Ready" or "Not ready", player.here and "check" or "clock"
end

-- a player's place, open from the second `from`. what's said of how they stand came at `told`, over what `was`
local function seat(V, root, x, player, own, host, from, told, was)
  local y = 160
  moves.open(root, { x, y, 800, 420 }, { from = from, last = 0.6 }, function(inner)
    parts.bar(inner, x, y, 800, 420, own and parts.OWN or C.faint)
    if not player then
      phigrospp.ui.spinner(inner, "phigros-1v1-spinner", at(x + 344, 330), 72, C.dim)
      V.text(inner, at(x + 344, 430), 38, "Waiting for a player", C.dim, 4, { 0.5, 0.5 })
      return
    end
    parts.face(inner, x, y, 320, 420, player, from)
    if host then moves.drop(V.icon(inner, at(x + 312, y + 78), 52, "crown", C.gold), at(x + 312, y + 78), C.gold, from + 0.5, 0.35, 60) end
    moves.say(V, from + 0.28, LETTERS)(inner, at(x + 298, y + 158), 60, player.name, C.white, 3, nil, 440)
    if player.number then moves.say(V, from + 0.42)(inner, at(x + 280, y + 226), 34, ("#%04d"):format(player.number), C.dim) end
    local rks = moves.say(V, from + 0.5)(inner, at(x + 262, y + 292), 34, ("RKS %.2f"):format(player.rks), C.dim)
    moves.count(rks, from + 0.5, 0.6, function(k) return ("RKS %.2f"):format(player.rks * k) end)
    local says, icon = standing(player)
    local ready = says == "Ready"
    local ink = ready and C.green or C.dim
    local function sign(under, colour) V.icon(under, at(x + 244, y + 362), 44, icon, colour) end
    local before = ready and was and not moves.over(told, 0.3) and phigrospp.ui.group(inner, "phigros-1v1-before") or nil
    if before then sign(before, { 1, 1, 1, 0.2 }) end
    moves.open(inner, { x + 244, y + 340, 44 + parts.lean(44), 44 }, { from = before and told or nil, last = 0.3, edge = false, before = before },
      function(under) sign(under, ready and C.green or { 1, 1, 1, 0.2 }) end)
    moves.say(V, told, { was = was and { was, was == "Ready" and C.green or C.dim } })(inner, at(x + 302, y + 362), 34, says, ink)
    if ready and was then moves.light(inner, { x, y, 800, 420 }, told, { strong = 0.4, wide = 170 }) end
  end)
  if was and standing(player) == "Ready" then moves.rays(root, { x, y, 800, 420 }, told + 0.05, { colour = C.green, count = 5, reach = 120 }) end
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

  -- when a thing comes on the screen that opens now
  local opened = ctx.fresh and motion.time()
  local function first(seconds) return opened and opened + seconds or nil end

  local top = since("top", s.code, first(0))
  V.part("top", ("%s %s"):format(s.code, s.players[1].name), function(root)
    local x = parts.top(V, root, ("%s's match"):format(s.players[1].name), ctx.leave, V.width - 970, top + 0.25) + 60
    if s.bot then return end
    moves.say(V, top + 0.45)(root, at(x, 66), 30, "Code", C.dim)
    moves.open(root, { x + 92, 38, 210, 56 }, { from = top + 0.4 }, function(inner)
      local code = moves.plate(V.text, inner, { x + 92, 38, 210, 56 }, { label = s.code, size = 34, colour = C.faint, ink = C.white })
      -- each letter settles after the one before it
      moves.count(code, top + 0.4, 0.8, function(k)
        return (s.code:gsub("()(.)", function(i, letter)
          if k * 0.8 > 0.28 + i * 0.07 then return letter end
          local any = math.random(#SCRAMBLED)
          return SCRAMBLED:sub(any, any)
        end))
      end, function(k) return k end)
    end)
    parts.action(V, root, V.width - 346, 28, 260, "Invite", ctx.invite, { slot = "invite", from = top + 0.5, right = true })
  end)
  parts.line(V, match)

  local beat, begun, key = nil, nil, "" -- when a player got ready last, when the places opened, all that's said of them
  for i = 1, 2 do
    local p = s.players[i]
    local from, _, came = since("seat" .. i, p and true or false, first(0.13 + 0.12 * i))
    local says = standing(p)
    local told, was, new = since("says" .. i, says, came and from + 0.6 or nil)
    if says == "Ready" and was then beat = math.max(beat or 0, told) end
    if says == "Ready" and was and new then sound.play("ready") end
    begun = begun or from
    local shown = p and ("%s %s %s %s %s %s"):format(p.name, p.number, p.avatar, p.rks, p.ready, p.here) or ""
    key = key .. shown .. "\n"
    V.part("seat" .. i, shown, function(root)
      seat(V, root, aside + (i == 1 and 195 or 1035), p, i == s.you, i == 1, from, told, was)
    end)
  end
  -- drawn again with either of them, to stay over both
  V.part("versus", key, function(root)
    local x, y = aside + 925, 328
    local function big(k) return beat and 1 + 0.12 * math.sin(k * math.pi) or 1.9 - 0.9 * motion.back(k) end
    moves.pop(root, x + 39, y + 42, beat or begun + 0.6, 0.3, big, function(inner)
      V.plate(inner, at(x, y), { 100, 84 }, C.white, 44, "VS", parts.BLACK)
    end)
    if not beat then moves.ring(root, { x, y, 100, 84 }, begun + 0.8) end
  end)

  local known = s.players[1] and s.players[2] and s.players[1].told and s.players[2].told
  local stats = {
    { "Constant", range, function(k) return text.range({ (s.range[1] * k + 0.5) // 1, (s.range[2] * k + 0.5) // 1 }) end },
    { "Songs", tostring(s.songs), function(k) return ("%d"):format((s.songs * k + 0.5) // 1) end },
    { "Charts you both have", known and tostring(s.charts) or "-", known and function(k) return ("%d"):format((s.charts * k + 0.5) // 1) end },
  }
  local rules = since("rules", "", first(0.6))
  for i, stat in ipairs(stats) do stat.from, stat.was = since("stat" .. i, stat[2], first(0.95)) end
  V.part("rules", ("%s %s %s"):format(range, s.songs, known and s.charts), function(root)
    moves.open(root, { aside + 170, 640, 1660, 108 }, { from = rules, last = 0.6 }, function(inner)
      parts.bar(inner, aside + 170, 640, 1660, 108, { 1, 1, 1, 0.1 })
    end)
    moves.open(root, { aside + 170, 640, 850, 108 }, { from = rules + 0.15, last = 0.55 }, function(inner)
      parts.bar(inner, aside + 170, 640, 850, 108, C.white)
      for i, stat in ipairs(stats) do
        local x = aside + ({ 330, 565, 810 })[i]
        local value = moves.say(V, stat.from, { was = stat.was and { stat.was, parts.BLACK } })(inner, at(x, 680), 44, stat[2], parts.BLACK, 4, { 0.5, 0.5 })
        if stat[3] and not stat.was then moves.count(value, stat.from, 0.7, stat[3]) end
        moves.say(V, rules + 0.32 + i * 0.08)(inner, at(x, 720), 24, stat[1], parts.BLACK, 4, { 0.5, 0.5 })
      end
    end)
    moves.say(V, rules + 0.55)(root, at(aside + 1064, 694), 30, "Modifiers off, mirror allowed, no restart")
  end)

  local line, under, able = status(s)
  local widen = s.you == 1 and s.titles < s.needs and known
  local look = me.ready and "Cancel" or able and "Ready" or "Not yet"
  local lined, before = since("line", line, first(0.95))
  local lower, below = since("under", under, first(1.05))
  local wider = since("widen", widen, first(1))
  local go = since("go", "", first(1))
  local lit, looked = since("look", look, first(1.3))
  V.part("foot", ("%s\n%s\n%s %s"):format(line, under, able, me.ready), function(root)
    local room = V.width - (widen and 860 or 560)
    moves.say(V, lined, { was = before and { before, C.white } })(root, at(100, 954), 32, line, C.white, 3, nil, room)
    moves.say(V, lower, { was = below and { below, C.dim } })(root, at(100, 1000), 28, under, C.dim, 3, nil, room)
    if widen then parts.action(V, root, V.width - 720, 936, 300, "Widen range", ctx.widen, { slot = "widen", from = wider }) end
    -- its colour runs into it once it can be pressed
    local off = look == "Ready" and { label = looked == "Cancel" and looked or "Ready", size = looked == "Cancel" and 32 or 34, colour = C.faint,
      ink = looked == "Cancel" and C.white or C.dim } or nil
    local was = look == "Cancel" and looked and { "Ready", looked == "Ready" and C.dark or C.dim } or look == "Not yet" and looked == "Cancel" and { "Cancel", C.white } or nil
    parts.ready(V, root, match, me.ready, able, { slot = "go", from = go, lit = lit, off = off, was = was, calls = look == "Ready" })
  end)
end

return waiting
