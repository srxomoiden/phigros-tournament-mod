-- the end of a match: who won, by how much, and each song
local parts, text = require("screens.parts"), require("text")
local C = phigrospp.ui.colours
local at = parts.at

local SHADE = { 1, 1, 1, 0.07 }

local result = {}

-- how the winner won
local function how(s)
  local a, b = s.totals[s.winner], s.totals[3 - s.winner]
  if s.why == "left" then return "wins, opponent left" end
  if s.why == "tiebreak" then return "wins the tiebreak" end
  if s.why == "score" then return "wins on score" end
  return ("wins by %s"):format((text.lead(a - b):gsub("^%+", "")))
end

local function big(V, root, x, wide, icon, label, fn)
  local shape = parts.bar(root, x, 870, wide, 144, fn and C.white or C.faint)
  local ink, middle = fn and parts.BLACK or C.dim, (wide - parts.lean(144)) / 2
  phigrospp.ui.rect(shape.transform, "phigros-1v1-icon", { middle, 90 }, { 60, 60 }, ink, { 0.5, 0.5 }).sprite = phigrospp.ui.icon(icon)
  V.text(shape.transform, { middle, 38 }, 26, label, ink, 4, { 0.5, 0.5 })
  if fn then parts.tappable(V, root, x, 870, wide, 144, fn) end
end

function result.draw(V, ctx)
  local match = ctx.match
  local s = match.state
  local mine, theirs = parts.sides(s)
  local other = s.players[theirs]
  local won = s.winner ~= "draw" and s.winner or nil
  local top = won or mine -- a draw has the player's own first
  local more = (V.width - 1920) / 2 -- what a wider phone gives to each half

  V.part("winner", ("%s %s %s"):format(s.winner, s.why, s.attempt), function(root)
    if won then
      parts.face(root, 136, 110, 290, 300, s.players[won])
      V.icon(root, at(490, 160), 60, "crown", C.gold)
      V.text(root, at(470, 246), 84, s.players[won].name, C.white, 3, nil, 500 + more)
      V.text(root, at(452, 336), 44, how(s), C.white, 3, nil, 500 + more)
    else
      V.text(root, at(150, 246), 84, "Draw")
      V.text(root, at(132, 336), 44, "Level to the last note", { 1, 1, 1, 0.8 })
    end
    local a, b = text.pair(s.totals[top], s.totals[3 - top])
    for i, value in ipairs({ a, b }) do
      local p = s.players[i == 1 and top or 3 - top]
      local lit = i == 1 and won
      local shape = parts.bar(root, 108 - (i - 1) * 34, 480 + (i - 1) * 132, 760 + more, 120, lit and C.white or SHADE)
      parts.avatar(shape.transform, { 18, 60 }, 76, p)
      local total = V.text(shape.transform, { 712 + more, 60 }, 68, value, lit and parts.BLACK or { 1, 1, 1, 0.85 }, 5, { 1, 0.5 }).preferredWidth
      V.text(shape.transform, { 116, 60 }, 42, p.name, lit and parts.BLACK or C.white, 3, nil, 712 + more - total - 24 - 116)
    end
  end)
  V.part("songs", tostring(s.attempt), function(root)
    parts.songs(V, root, s, { x = 1010 + more, y = 230, width = 840 + more, height = 620, step = 158, art = 180, size = 36, colour = SHADE, leaning = true },
      function(round)
        if not round.plays[1] and not round.plays[2] then return "Not played", C.dim end
        return "-"
      end)
  end)

  local gone, asked, wanted = match.closed or not other.here, s.rematch[mine], s.rematch[theirs]
  local says = gone and ("%s left."):format(other.name) or asked and ("Waiting for %s..."):format(other.name)
    or wanted and ("%s wants a rematch."):format(other.name) or ""
  V.part("foot", ("%s %s %s"):format(gone, asked, wanted), function(root)
    V.text(root, at(80, 942), 30, ("%d songs, constant %s"):format(s.songs, text.range(s.range)), { 1, 1, 1, 0.8 })
    V.text(root, at(V.width - 640, 942), 30, says, C.white, 5, { 1, 0.5 }, V.width - 1240)
    big(V, root, V.width - 590, 270, "refresh-cw", "Rematch", not gone and not asked and match.rematch or nil)
    big(V, root, V.width - 310, 360, "arrow-left", "Back to 1v1", ctx.back)
  end)
end

return result
