-- the picks and bans: a tap chooses a chart, the button takes it. what was made of them stays a moment at the end
local parts = require("screens.parts")
local C, DANGER = phigrospp.ui.colours, phigrospp.ui.danger
local at = parts.at

local TURN = 30000 -- ms
local TOP, HIGH = 156, 590 -- of the cards
local WORDS = { pick = "Pick", ban = "Ban", decider = "Decider" }
local EDGES = { open = { 1, 1, 1, 0.1 }, ban = { 1, 1, 1, 0.1 }, pick = { 1, 1, 1, 0.75 }, decider = C.gold }
local TAGS = { pick = { C.white, parts.BLACK }, ban = { { 0.165, 0.165, 0.18, 1 }, C.red }, decider = { C.gold, parts.BLACK } }

local choosing = {}
local chosen -- { moment =, card = } the chart tapped
local edges, clock, bar, shown = {}, nil, nil, nil -- the pieces that change without being drawn again

local function mine(s)
  local step = s.phase == "choosing" and s.steps[s.turn]
  return step and step.by == s.you and step or nil
end

local function selected(s)
  return chosen and chosen.moment == parts.moment(s) and mine(s) and s.cards[chosen.card].state == "open" and chosen.card or nil
end

-- how much further left a slanted card is at a height
local function lean(y) return parts.lean(y - TOP) end

-- a name on one line or two, from the first's place. gives how many it took
local function name(V, root, x, y, size, value, width, ink)
  local first = V.text(root, at(x, y), size, value, ink)
  if first.preferredWidth <= width then return 1 end
  -- as many words as fit, or letters when the first one doesn't
  local cut
  for stop in value:gmatch("()%s") do
    first.text = value:sub(1, stop - 1)
    if first.preferredWidth > width then break end
    cut = stop
  end
  if not cut then
    for _, code in utf8.codes(value) do
      local stop = (cut or 1) + #utf8.char(code)
      first.text = value:sub(1, stop - 1)
      if first.preferredWidth > width then break end
      cut = stop
    end
  end
  first.text = value:sub(1, cut - 1)
  first.transform.anchoredPosition = at(x, y - size * 1.2)
  V.text(root, at(x, y), size, value:sub(cut):gsub("^%s+", ""), ink, 3, nil, width)
  return 2
end

local function card(V, root, x, wide, c, s, tap)
  local edge = parts.bar(root, x, TOP, wide, HIGH, EDGES[c.state])
  parts.tappable(V, root, x, TOP, wide, HIGH, tap)
  local cover = parts.cover(root, x + 5, TOP + 7, wide - 14, HIGH - 14, c, true)
  local across = wide - 14 + parts.lean(HIGH)
  -- the bottom gets darker for the texts
  for i = 1, 10 do
    phigrospp.ui.rect(cover.transform, "phigros-1v1-dark", { -parts.lean(HIGH), 0 }, { across, 34 * i }, { 0, 0, 0, 0.18 }, { 0, 0 })
  end
  if c.state == "ban" then
    phigrospp.ui.rect(cover.transform, "phigros-1v1-dark", { -parts.lean(HIGH), 0 }, { across, HIGH }, { 0, 0, 0, 0.6 }, { 0, 0 })
  end
  local alpha = c.state == "ban" and 0.45 or 1
  local size, room = wide > 280 and 34 or 30, wide - 62
  local title, by = parts.name_of(c)
  V.text(root, at(x + 30 - lean(698), 698), 25, by, { 1, 1, 1, 0.8 * alpha }, 3, nil, room)
  local lines = name(V, root, x + 32 - lean(659), 659, size, title, room, { 1, 1, 1, alpha })
  local y = 585 - (lines - 1) * size * 1.2
  parts.level(V, root, x + 34 - lean(y), y, 132, 46, c, alpha)
  if c.state == "ban" then V.icon(root, at(x + wide / 2 - 75 - lean(428), 428), 150, "x", C.red) end
  if c.state ~= "open" then
    local tag = parts.bar(root, x, TOP, wide, 60, TAGS[c.state][1])
    local middle = (wide - parts.lean(60)) / 2
    if c.by then parts.avatar(tag.transform, { middle - 54, 30 }, 42, s.players[c.by]) end
    V.text(tag.transform, { middle, 30 }, 28, WORDS[c.state], TAGS[c.state][2], c.by and 3 or 4, { c.by and 0 or 0.5, 0.5 })
  end
  return edge
end

local function says(s, who)
  local p, step = s.players[who], s.steps[s.turn]
  if not p.here then return "Away" end
  if s.phase ~= "choosing" then return "" end
  return step.by == who and (step.kind == "ban" and "Banning" or "Picking") or "Waiting"
end

local function prompt(s)
  if s.phase ~= "choosing" then return "The songs are set", "Picks are played in order, the decider last." end
  local step, other = s.steps[s.turn], s.players[3 - s.you]
  local ban = step.kind == "ban"
  if step.by ~= s.you then return ("%s is %s"):format(other.name, ban and "banning" or "picking"), ban and "Picked charts are safe." or "Their pick can't be banned." end
  if ban then return "Ban one chart", "Picked charts are safe. At 0 one is banned at random." end
  return "Pick one chart", s.turn == 1 and "You won the coin flip. Your pick can't be banned." or "It can't be banned. At 0 one is picked at random."
end

function choosing.draw(V, ctx)
  local match = ctx.match
  local s = match.state
  local step, pick = mine(s), selected(s)

  V.part("timer", "", function(root)
    phigrospp.ui.rect(root, "phigros-1v1-track", at(0, 6), { V.width, 12 }, { 1, 1, 1, 0.12 })
    bar = phigrospp.ui.rect(root, "phigros-1v1-left", at(0, 6), { V.width, 12 }, { 1, 1, 1, 0.62 })
  end)
  V.part("top", "", function(root) parts.top(V, root, "Pick and ban", ctx.leave) end)
  parts.line(V, match)
  V.part("steps", tostring(s.turn), function(root)
    local count = #s.steps + 1
    local wide = (V.width - 721 + 6) / count - 6
    for i = 1, count do
      local each = s.steps[i]
      local on, past = i == s.turn, i < s.turn
      local shape = parts.bar(root, 657 + (i - 1) * (wide + 6), 34, wide, 64, on and C.white or C.faint)
      local ink = on and parts.BLACK or { 1, 1, 1, past and 0.9 or 0.6 }
      local middle = (wide - parts.lean(64)) / 2
      if each then
        parts.avatar(shape.transform, { middle - 52, 32 }, 40, s.players[each.by]).color = { 1, 1, 1, (on or past) and 1 or 0.55 }
        V.text(shape.transform, { middle, 32 }, 28, WORDS[each.kind], ink)
      else
        V.text(shape.transform, { middle, 32 }, 28, "Decider", ink, 4, { 0.5, 0.5 })
      end
    end
  end)

  local count = #s.cards
  local gap = count > 5 and 22 or 24
  local wide = (V.width - 284 - (count - 1) * gap) / count
  for i, c in ipairs(s.cards) do
    V.part("card" .. i, ("%s %s %s %s"):format(c.id, c.level, c.state, count), function(root)
      edges[i] = card(V, root, 218 + (i - 1) * (wide + gap), wide, c, s, function()
        local now = match.state
        if not now or not mine(now) or now.cards[i].state ~= "open" then return end
        chosen = { moment = parts.moment(now), card = i }
        ctx.refresh()
      end)
    end)
  end
  for i, c in ipairs(s.cards) do
    edges[i].color = i == pick and (step.kind == "ban" and DANGER or C.white) or EDGES[c.state]
  end

  for i, who in ipairs({ s.first, 3 - s.first }) do
    local p, on = s.players[who], s.phase == "choosing" and s.steps[s.turn].by == who
    V.part("seat" .. i, ("%s %s"):format(says(s, who), on), function(root)
      local shape = parts.bar(root, 115, 850 + (i - 1) * 82, 621, 72, on and parts.OWN or C.faint)
      V.text(shape.transform, { 21, 36 }, 32, i == 1 and "A" or "B", C.gold)
      parts.avatar(shape.transform, { 63, 36 }, 52, p)
      parts.name(V, shape.transform, { 131, 36 }, 34, p, 320)
      V.text(shape.transform, { 577, 36 }, 28, says(s, who), on and C.white or C.dim, 5, { 1, 0.5 })
    end)
  end

  local line, under = prompt(s)
  V.part("prompt", line .. "\n" .. under, function(root)
    V.text(root, at(790, 874), 44, line, C.white, 3, nil, V.width - 1230)
    V.text(root, at(790, 926), 28, under, C.dim, 3, nil, V.width - 1230)
  end)
  V.part("clock", tostring(s.phase), function(root)
    shown = nil
    clock = s.phase == "choosing" and V.text(root, at(V.width - 250, 846), 84, "", C.white, 4, { 0.5, 0.5 }) or nil
  end)
  V.part("go", ("%s %s %s"):format(s.phase, step and s.turn, pick), function(root)
    if s.phase ~= "choosing" then return parts.go(V, root, "Continue", ctx.go_on) end
    if not step then return end
    local ban = step.kind == "ban"
    parts.go(V, root, WORDS[step.kind], pick and function() match.choose(pick) end or nil, ban and DANGER or C.green, ban and C.white or C.dark)
  end)
  choosing.frame(V, ctx)
end

function choosing.frame(V, ctx)
  local left = ctx.match.left() or 0
  local running = ctx.match.state.phase == "choosing"
  local hurry = running and left <= 5000
  bar.transform.sizeDelta = { V.width * (running and math.min(1, left / TURN) or 1), 12 }
  local now = running and tostring(math.ceil(left / 1000))
  if now == shown then return end
  shown = now
  bar.color = hurry and C.red or { 1, 1, 1, 0.62 }
  if clock then clock.text, clock.color = now, hurry and C.red or C.white end
end

return choosing
