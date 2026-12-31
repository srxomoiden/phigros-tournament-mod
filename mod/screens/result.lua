-- the end of a match: who won, by how much, and each song
local motion, moves, sound = require("motion"), require("moves"), require("sound")
local parts, text = require("screens.parts"), require("text")
local C = phigrospp.ui.colours
local at = parts.at

local SHADE = { 1, 1, 1, 0.07 }

local HOME = 0.5 -- seconds from its opening until what ending.lua brings is in its place

local result = {}
local since = moves.diary()
local began, landed = nil, nil -- when it opened, when what ending.lua brings is there

-- how the winner won
local function how(s)
  local a, b = s.totals[s.winner], s.totals[3 - s.winner]
  if s.why == "left" then return "wins, opponent left" end
  if s.why == "tiebreak" then return "wins the tiebreak" end
  if s.why == "score" then return "wins on score" end
  return ("wins by %s"):format((text.lead(a, b):gsub("^%+", "")))
end

-- how far the winner is ahead, running up to it
local function running(line)
  local lead, digits = line:match("^wins by (%d+%.(%d+))%%$")
  if not lead then return nil end
  return function(k) return ("wins by %%.%df%%%%"):format(#digits):format(tonumber(lead) * k) end
end

local function big(V, root, x, wide, icon, label, fn, from)
  local box, middle = { x, 870, wide, 144 }, x + (wide - parts.lean(144)) / 2
  local ink = fn and parts.BLACK or C.dim
  moves.open(root, box, { from = from, right = true }, function(inner)
    parts.bar(inner, x, 870, wide, 144, fn and C.white or C.faint)
    phigrospp.ui.rect(inner, "phigros-1v1-icon", at(middle, 924), { 60, 60 }, ink, { 0.5, 0.5 }).sprite = phigrospp.ui.icon(icon)
    moves.say(V, from and from + 0.2)(inner, at(middle, 976), 26, label, ink, 4, { 0.5, 0.5 })
  end)
  if not fn then return end
  parts.tappable(V, root, x, 870, wide, 144, function()
    -- a second tap to skip what came before isn't for a button that can't be seen yet
    if motion.still() or not landed or motion.time() >= landed then fn() end
  end)
end

function result.draw(V, ctx)
  local match = ctx.match
  local s = match.state
  local mine, theirs = parts.sides(s)
  local other = s.players[theirs]
  local won = s.winner ~= "draw" and s.winner or nil
  local top = won or mine -- a draw has the player's own first
  local more = (V.width - 1920) / 2 -- what a wider phone gives to each half
  if ctx.fresh then
    began, landed = ctx.opens or motion.time(), ctx.opens and ctx.opens + HOME or nil
    if ctx.ended and not ctx.opens then sound.play(not won and "ready" or won == mine and "win" or "lose") end
  end
  local loud = won == mine -- the other's phone stays calm

  V.part("winner", ("%s %s %s"):format(s.winner, s.why, s.attempt), function(root)
    -- the name and the totals come from ending.lua when it ran
    local there = moves.wait(root, landed)
    local come = not landed and began or nil
    if won then
      moves.open(root, { 136, 110, 290, 300 }, { from = began + 0.12, last = 0.5 }, function(inner)
        parts.face(inner, 136, 110, 290, 300, s.players[won], began + 0.12)
      end)
      if loud then moves.light(root, { 136, 110, 290, 300 }, began + 0.62, { strong = 0.6, wide = 110 }) end
      moves.drop(V.icon(root, at(490, 160), 60, "crown", C.gold), at(490, 160), C.gold, began + 0.55, 0.35, 70)
      if loud then moves.sparks(root, 520, 160, began + 0.8, C.gold) end
      moves.say(V, come and come + 0.2, { letters = 0.018, last = 0.32 })(there, at(470, 246), 84, s.players[won].name, C.white, 3, nil, 500 + more)
      local line = how(s)
      local said = moves.say(V, began + 0.45)(root, at(452, 336), 44, line, C.white, 3, nil, 500 + more)
      local run = running(line)
      if run then moves.count(said, began + 0.45, 0.65, run) end
    else
      moves.say(V, come and come + 0.2, { letters = 0.018, last = 0.32 })(there, at(150, 246), 84, "Draw")
      moves.say(V, began + 0.45)(root, at(132, 336), 44, "Level to the last note", { 1, 1, 1, 0.8 })
    end
    local a, b = text.pair(s.totals[top], s.totals[3 - top])
    for i, value in ipairs({ a, b }) do
      local p = s.players[i == 1 and top or 3 - top]
      local lit = i == 1 and won
      local x, y = 108 - (i - 1) * 34, 480 + (i - 1) * 132
      moves.open(there, { x, y, 760 + more, 120 }, { from = come and come + 0.2 + i * 0.08 }, function(inner)
        parts.bar(inner, x, y, 760 + more, 120, lit and C.white or SHADE)
        parts.avatar(inner, at(x + 18, y + 60), 76, p)
        local total = V.text(inner, at(x + 712 + more, y + 60), 68, value, lit and parts.BLACK or { 1, 1, 1, 0.85 }, 5, { 1, 0.5 }).preferredWidth
        V.text(inner, at(x + 116, y + 60), 42, p.name, lit and parts.BLACK or C.white, 3, nil, 712 + more - total - 24 - 116)
      end)
    end
  end)
  V.part("songs", tostring(s.attempt), function(root)
    parts.songs(V, root, s, { x = 1010 + more, y = 230, width = 840 + more, height = 620, step = 158, art = 180, size = 36, colour = SHADE, leaning = true, from = began },
      function(round)
        if not round.plays[1] and not round.plays[2] then return "Not played", C.dim end
        return "-"
      end)
  end)

  local gone, asked, wanted = match.closed or not other.here, s.rematch[mine], s.rematch[theirs]
  local says = gone and ("%s left."):format(other.name) or asked and ("Waiting for %s..."):format(other.name)
    or wanted and ("%s wants a rematch."):format(other.name) or ""
  local rematch, home = not gone and not asked, began + HOME
  local told, was = since("says", says, ctx.fresh and home + 0.1 or nil)
  local turned = since("rematch", rematch, ctx.fresh and home + 0.14 or nil)
  V.part("foot", ("%s %s %s"):format(gone, asked, wanted), function(root)
    moves.say(V, home + 0.1)(root, at(80, 942), 30, ("%d songs, constant %s"):format(s.songs, text.range(s.range)), { 1, 1, 1, 0.8 })
    moves.say(V, told, { was = was and { was, C.white } })(root, at(V.width - 640, 942), 30, says, C.white, 5, { 1, 0.5 }, V.width - 1240)
    big(V, root, V.width - 590, 270, "refresh-cw", "Rematch", rematch and match.rematch or nil, turned)
    big(V, root, V.width - 310, 360, "arrow-left", "Back to 1v1", ctx.back, home + 0.05)
  end)
end

return result
