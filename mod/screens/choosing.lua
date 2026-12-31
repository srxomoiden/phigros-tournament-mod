-- the picks and bans: a tap chooses a chart, the button takes it. what was made of them stays a moment at the end
local motion, moves, sound = require("motion"), require("moves"), require("sound")
local lights, parts = require("screens.lights"), require("screens.parts")
local C, DANGER = phigrospp.ui.colours, phigrospp.ui.danger
local at = parts.at

local TURN = 30000 -- ms
local TOP, HIGH = 156, 590 -- of the cards
local DIM = { 1, 1, 1, 0.75 } -- of the lesser texts, clearer than elsewhere over the lights
local WORDS = { pick = "Pick", ban = "Ban", decider = "Decider" }
local EDGES = { open = { 1, 1, 1, 0.1 }, ban = { 1, 1, 1, 0.1 }, pick = { 1, 1, 1, 0.75 }, decider = C.gold }
local TAGS = { pick = { C.white, parts.BLACK }, ban = { { 0.165, 0.165, 0.18, 1 }, C.red }, decider = { C.gold, parts.BLACK } }

-- seconds from the screen's opening
local CARD, NEXT, OPEN = 0.05, 0.075, 0.55 -- when the first card opens, each after it, and how long one takes
local WHITE = 0.3 -- when the white plate of the first turn opens
local LAST = 0.75 -- how long after the last ban the decider is told
local LANDING = 0.35 -- until what way.lua brings is there
local HURRY = 5 -- seconds that are heard

local choosing = {}
local since = moves.diary()
local began, settled = 0, 0 -- when the screen opened, when its last card is open
local landed -- when what comes from way.lua is in its place, nothing when it opened without
local chosen -- { moment =, card =, from = } the chart tapped
local mark -- { card =, group = } what's drawn around it
local shapes = {} -- of each card: { edge =, inner =, outer =, x =, y = its middle }
local bar, beat, clock, shown = nil, nil, nil, nil -- the pieces that change without being drawn again
local filled = { from = 0, at = 0 } -- since when the time fills up again, and from how much
local rung, ticked = nil, 0 -- the last second heard, since when it's the one shown

local function mine(s)
  local step = s.phase == "choosing" and s.steps[s.turn]
  return step and step.by == s.you and step or nil
end

local function selected(s)
  return chosen and chosen.moment == parts.moment(s) and mine(s) and s.cards[chosen.card].state == "open" and chosen.card or nil
end

-- how much further left a slanted card is at a height
local function lean(y) return parts.lean(y - TOP) end

-- a name cut in one line or two, by how wide its texts are
local function cut(V, root, size, value, width)
  local text = V.text(root, at(0, 0), size, value)
  local function fits(line)
    text.text = line
    return text.preferredWidth <= width
  end
  local stop
  if not fits(value) then
    -- as many words as fit, or letters when the first one doesn't
    for each in value:gmatch("()%s") do
      if not fits(value:sub(1, each - 1)) then break end
      stop = each
    end
    if not stop then
      for _, code in utf8.codes(value) do
        local each = (stop or 1) + #utf8.char(code)
        if not fits(value:sub(1, each - 1)) then break end
        stop = each
      end
    end
  end
  text.enabled = false
  CS.UnityEngine.Object.Destroy(text.gameObject)
  if not stop then return { value } end
  return { value:sub(1, stop - 1), (value:sub(stop):gsub("^%s+", "")) }
end

local function faded(colour, by) return { colour[1], colour[2], colour[3], (colour[4] or 1) * by } end

-- a card at x, open from the second `from`. how it stands is told at `told`, or has long been
local function card(V, root, x, wide, c, state, s, from, told)
  local box, middle = { x, TOP, wide, HIGH }, { x + (wide - parts.lean(HIGH)) / 2, TOP + HIGH / 2 }
  local shape = { x = middle[1], y = middle[2], inner = root }
  if not motion.still() then shape.outer, shape.inner = moves.hinge(root, middle[1], middle[2]) end
  local alpha = state == "ban" and 0.45 or 1
  local dims = {} -- what gets darker with a ban
  local function dim(piece, colour)
    piece.color = faded(colour, alpha)
    dims[#dims + 1] = { piece, colour }
    return piece
  end
  local dark
  moves.open(shape.inner, box, { from = from, last = OPEN, edge = false }, function(inner)
    shape.edge = parts.bar(inner, x, TOP, wide, HIGH, EDGES[state])
    local under = inner
    if not moves.over(from, OPEN) then
      local outer
      outer, under = moves.hinge(inner, middle[1], middle[2])
      motion.run(outer, from, OPEN, function(k)
        local size = 1.15 - 0.15 * k
        outer.localScale = { size, size, 1 }
      end, motion.out3)
    end
    local cover = parts.cover(under, x + 5, TOP + 7, wide - 14, HIGH - 14, c, true)
    local across = wide - 14 + parts.lean(HIGH)
    -- the bottom gets darker for the texts
    for i = 1, 10 do
      phigrospp.ui.rect(cover.transform, "phigros-1v1-dark", { -parts.lean(HIGH), 0 }, { across, 34 * i }, { 0, 0, 0, 0.18 }, { 0, 0 })
    end
    if state == "ban" then
      dark = phigrospp.ui.rect(cover.transform, "phigros-1v1-dark", { -parts.lean(HIGH), 0 }, { across, HIGH }, { 0, 0, 0, 0.6 }, { 0, 0 })
    end
    local size, room = wide > 280 and 34 or 30, wide - 62
    local title, by = parts.name_of(c)
    dim(moves.say(V, from + 0.5)(inner, at(x + 30 - lean(698), 698), 25, by, { 1, 1, 1, 0.8 * alpha }, 3, nil, room), { 1, 1, 1, 0.8 })
    local lines = cut(V, inner, size, title, room)
    for i, line in ipairs(lines) do
      local y = 659 - (#lines - i) * size * 1.2
      dim(moves.say(V, from + 0.36, { letters = 0.012, last = 0.32 })(inner, at(x + 32 - lean(659), y), size, line, { 1, 1, 1, alpha }, 3, nil,
        i == 2 and room or nil), C.white)
    end
    local y = 585 - (#lines - 1) * size * 1.2
    moves.open(inner, { x + 34 - lean(y), y, 132, 46 }, { from = from + 0.3, last = 0.35, edge = false }, function(each)
      local label, plate = parts.level(V, each, x + 34 - lean(y), y, 132, 46, c, alpha)
      dim(label, C.white)
      dim(plate, C[c.level])
    end)
  end)
  if state == "open" then return shape end

  local inner, new = shape.inner, told and not moves.over(told, 1)
  local decider = state == "decider"
  if state == "ban" then
    local across, down = x + wide / 2 - lean(428), 428
    local icon = V.icon(inner, at(across - 75, down), 150, "x", C.red)
    if new then moves.cross(inner, across, down, told, C.red, icon) end
  end
  moves.lift(inner, TOP, 60, told and told + 0.1, 0.32, -1, function(under)
    local tag = parts.bar(under, x, TOP, wide, 60, TAGS[state][1])
    local mid = (wide - parts.lean(60)) / 2
    if c.by then
      local avatar = parts.avatar(tag.transform, { mid - 54, 30 }, 42, s.players[c.by])
      if new then
        motion.run(avatar, told + 0.25, 0.25, function(k, done)
          local size = done and 1 or math.max(0.001, motion.back(k))
          avatar.transform.localScale = { size, size, 1 }
        end)
      end
    end
    moves.say(V, told and told + 0.24)(tag.transform, { mid, 30 }, 28, WORDS[state], TAGS[state][2], c.by and 3 or 4, { c.by and 0 or 0.5, 0.5 })
  end)
  if not new then return shape end

  local ban = state == "ban"
  if not ban then
    -- the edge isn't there until it's drawn around
    shape.edge.color = EDGES.open
    moves.around(inner, box, told, EDGES[state], decider and 0.45 or 0.32, function() shape.edge.color = EDGES[state] end)
    moves.light(inner, box, told, { last = 0.55, strong = 0.85, wide = 200 })
  else
    motion.run(dark, told, 0.5, function(k, done)
      local by = done and 1 or motion.out3(math.max(0, (k * 0.5 - 0.18) / 0.32))
      dark.color = { 0, 0, 0, 0.6 * by }
      for _, each in ipairs(dims) do each[1].color = faded(each[2], 1 - (1 - alpha) * by) end
    end)
  end
  motion.run(shape.outer, told, 0.42, function(k, done)
    local t = k * 0.42
    local kick = done and 0 or math.sin(math.min(1, t / 0.3) * math.pi)
    local size = 1 + (ban and -0.02 or 0.03) * kick
    local shake = ban and not done and math.sin(t * 62) * 11 * (1 - math.max(0, (t - 0.1) / 0.32)) or 0
    shape.outer.localScale, shape.outer.anchoredPosition = { size, size, 1 }, at(shape.x + shake, shape.y)
  end)
  moves.rays(root, box, told + (ban and 0.05 or 0.02), { colour = ban and DANGER or decider and C.gold or C.white, count = ban and 5 or 7, reach = ban and 60 or 90 })
  return shape
end

-- an edge drawn around the chart chosen, which hops
local function choose(card, box, colour, from)
  if mark and il2cpp.alive(mark.group) then CS.UnityEngine.Object.Destroy(mark.group.gameObject) end
  mark = nil
  if not card then return end
  mark = { card = card, colour = colour, group = phigrospp.ui.group(card.inner, "phigros-1v1-mark") }
  moves.around(mark.group, box, from, colour, nil, function() card.edge.color = colour end)
  moves.breathe(mark.group, box, colour, from + 0.32)
  if moves.over(from, 0.3) then return end
  motion.run(card.outer, from, 0.3, function(k, done)
    card.outer.anchoredPosition = at(card.x, card.y - (done and 0 or 12 * math.sin(k * math.pi)))
  end)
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

-- the turns: a white plate goes from one to the next
local function steps(V, root, s, from, was)
  local count = #s.steps + 1
  local wide = (V.width - 721 + 6) / count - 6
  local function left(i) return 657 + (i - 1) * (wide + 6) end
  local middle = (wide - parts.lean(64)) / 2
  local function label(under, i, on, come)
    local each, past = s.steps[i], i < s.turn
    local ink = on and parts.BLACK or { 1, 1, 1, past and 0.9 or 0.75 }
    moves.lift(under, 34, 64, come, 0.35, 1, function(inner)
      if each then
        parts.avatar(inner, at(left(i) + middle - 52, 66), 40, s.players[each.by]).color = { 1, 1, 1, (on or past) and 1 or 0.55 }
        V.text(inner, at(left(i) + middle, 66), 28, WORDS[each.kind], ink)
      else
        V.text(inner, at(left(i) + middle, 66), 28, "Decider", ink, 4, { 0.5, 0.5 })
      end
    end)
  end
  for i = 1, count do
    local on = i == s.turn
    local box, opens = { left(i), 34, wide, 64 }, began + (i - 1) * 0.05
    local function lit(under)
      parts.bar(under, box[1], 34, wide, 64, C.white)
      label(under, i, true)
    end
    local function unlit(under)
      moves.open(under, box, { from = opens }, function(inner)
        parts.plate(inner, box[1], 34, wide, 64)
        parts.bar(inner, box[1], 34, wide, 64, C.faint)
      end)
      label(under, i, false, opens + 0.15)
    end
    if not on then
      unlit(root)
    elseif moves.over(from, was and 0.36 or 0.42) then
      lit(root)
    else
      local before = phigrospp.ui.group(root, "phigros-1v1-before")
      unlit(before)
      if was then
        moves.slide(root, { left(was), 34, wide, 64 }, box[1], from, 0.36, function(inner)
          parts.bar(inner, 500, 34, V.width, 64, C.white)
          for each = 1, count do label(inner, each, true) end
        end, function()
          CS.UnityEngine.Object.Destroy(before.gameObject)
          lit(root)
        end)
      else
        moves.open(root, box, { from = from, before = before }, lit)
      end
    end
  end
end

-- a player's row, whose light grows from its left as their turn begins
local function row(V, root, s, i, who, on, turned, came, word, said, was)
  local p, y = s.players[who], 850 + (i - 1) * 82
  local box = { 115, y, 621, 72 }
  moves.open(root, box, { from = came, last = 0.45 }, function(inner)
    parts.plate(inner, 115, y, 621, 72)
    local new = on and turned and not moves.over(turned, 0.36)
    local before = new and parts.bar(inner, 115, y, 621, 72, C.faint) or nil
    moves.open(inner, box, { from = new and turned or nil, last = 0.36, before = before }, function(under)
      parts.bar(under, 115, y, 621, 72, on and parts.OWN or C.faint)
    end)
    V.text(inner, at(136, y + 36), 32, i == 1 and "A" or "B", C.gold)
    parts.avatar(inner, at(178, y + 36), 52, p)
    parts.name(V, inner, at(246, y + 36), 34, p, 320, nil, 0.75)
    local width = moves.say(V, said, { was = was and { was, (was == "Banning" or was == "Picking") and C.white or DIM } })(inner, at(692, y + 36), 28,
      word, on and C.white or DIM, 5, { 1, 0.5 }).preferredWidth
    if not on or motion.still() then return end
    -- they're thinking
    local dots = {}
    for j = 1, 3 do dots[j] = phigrospp.ui.bar(inner, "phigros-1v1-idle", at(692 - width + (j - 1) * 18, y + 57), { 12, 4 }, { 1, 1, 1, 0 }) end
    motion.loop(dots[1], function(t)
      if t < said + 0.34 then return end
      for j, dot in ipairs(dots) do dot.color = { 1, 1, 1, 0.25 + 0.75 * math.max(0, math.sin((t - said) * 6 - (j - 1) * 0.9)) } end
    end)
  end)
end

function choosing.draw(V, ctx)
  local match = ctx.match
  local s = match.state
  local step, pick = mine(s), selected(s)
  local count, t = #s.cards, motion.time()
  if ctx.fresh then
    began, landed = ctx.opens or t, ctx.opens and ctx.opens + LANDING or nil
    settled = began + CARD + (count - 1) * NEXT + OPEN
    filled, mark, rung = { from = began, at = 0 }, nil, nil
  end
  local function first(seconds) return ctx.fresh and began + seconds or nil end

  lights.draw(V, ctx.opens)
  V.part("plates", "", function(root)
    for _, each in ipairs({ { -60, 10, 238, 104, 0.8, 0 }, { 208, 10, 430, 104, 0.66, 0 }, { 780, 832, V.width - 1180, 128, 0.66, 0.26 } }) do
      local x, y, width, high, dark, late = table.unpack(each)
      moves.open(root, { x, y, width, high }, { from = began + late, edge = false }, function(inner) parts.plate(inner, x, y, width, high, dark) end)
    end
  end)
  V.part("timer", "", function(root)
    root = moves.wait(root, landed and began)
    parts.plate(root, 0, 0, V.width + 10, 12, 0.6)
    phigrospp.ui.rect(root, "phigros-1v1-track", at(0, 6), { V.width, 12 }, { 1, 1, 1, 0.12 })
    bar = phigrospp.ui.rect(root, "phigros-1v1-left", at(0, 6), { V.width, 12 }, { 1, 1, 1, 0.62 })
    beat = phigrospp.ui.rect(root, "phigros-1v1-beat", at(0, 0), { V.width, 12 }, { 1, 1, 1, 0 }, { 0, 1 })
  end)
  local top = since("top", "", first(0))
  V.part("top", "", function(root) parts.top(V, moves.wait(root, landed), "Pick and ban", ctx.leave, nil, not landed and top or nil) end)
  parts.line(V, match, true)

  local turned, turn, new = since("turn", s.turn, first(WHITE))
  if new and turn then filled = { from = turned, at = bar.transform.sizeDelta.x / V.width } end
  V.part("steps", tostring(s.turn), function(root) steps(V, root, s, turned, turn) end)

  local gap = count > 5 and 22 or 24
  local wide = (V.width - 284 - (count - 1) * gap) / count
  local heard, last
  for i, c in ipairs(s.cards) do
    local x, from = 218 + (i - 1) * (wide + gap), began + CARD + (i - 1) * NEXT
    -- what's made of a card is told once all are open, the decider after the last ban
    if ctx.fresh then since("card" .. i, landed and "open" or c.state, t) end -- what was made under way.lua is told after it
    local told, was = since("card" .. i, c.state)
    told = was and math.max(told + (c.state == "decider" and LAST or 0), settled) or nil
    local state = c.state
    if told and t < told and not motion.still() then
      state = was
      motion.at(bar, told, ctx.refresh)
    end
    local _, _, now = since("told" .. i, state, first(0))
    if now and was and state ~= "open" and heard ~= "ban" then heard, last = state == "ban" and "ban" or "pick", state == "decider" end
    V.part("card" .. i, ("%s %s %s %s"):format(c.id, c.level, state, count), function(root)
      shapes[i] = card(V, root, x, wide, c, state, s, from, told)
      parts.tappable(V, root, x, TOP, wide, HIGH, function()
        local last = match.state
        if not last or not mine(last) or last.cards[i].state ~= "open" then return end
        chosen = { moment = parts.moment(last), card = i, from = motion.time() }
        ctx.refresh()
      end)
    end)
  end
  if heard then sound.play(heard, last and 0.8) end

  local colour = step and (step.kind == "ban" and DANGER or C.white)
  local card = pick and shapes[pick]
  if motion.still() then
    for i, c in ipairs(s.cards) do shapes[i].edge.color = i == pick and colour or EDGES[c.state] end
  elseif (mark and mark.card) ~= card or mark and mark.colour ~= colour then
    if mark and il2cpp.alive(mark.card.edge) then mark.card.edge.color = EDGES.open end
    choose(card, pick and { 218 + (pick - 1) * (wide + gap), TOP, wide, HIGH }, colour, pick and chosen.from)
  end

  for i, who in ipairs({ s.first, 3 - s.first }) do
    local on, word = s.phase == "choosing" and s.steps[s.turn].by == who, says(s, who)
    local came = since("row" .. i, "", first(0.1 + 0.08 * i))
    local lit = since("lit" .. i, on, first(WHITE))
    local said, was = since("says" .. i, word, first(0.4))
    V.part("seat" .. i, ("%s %s"):format(word, on), function(root)
      row(V, moves.wait(root, landed), s, i, who, on, lit, not landed and came or nil, word, said, was)
    end)
  end

  local line, under = prompt(s)
  local lined, above = since("line", line, first(0.41))
  local lower, below = since("under", under, first(0.53))
  V.part("prompt", line .. "\n" .. under, function(root)
    moves.say(V, lined, above and { was = { above, C.white } } or { letters = 0.014 })(root, at(790, 874), 44, line, C.white, 3, nil, V.width - 1230)
    moves.say(V, lower, { was = below and { below, DIM } })(root, at(790, 926), 28, under, DIM, 3, nil, V.width - 1230)
  end)
  V.part("clock", tostring(s.phase), function(root)
    root = moves.wait(root, landed)
    shown, clock = nil, nil
    if s.phase ~= "choosing" then return end
    moves.open(root, { V.width - 363, 792, 320, 118 }, { from = first(0.31), edge = false }, function(inner)
      parts.plate(inner, V.width - 363, 792, 320, 118)
    end)
    if motion.still() then
      clock = { text = V.text(root, at(V.width - 250, 846), 84, "", C.white, 4, { 0.5, 0.5 }) }
      return
    end
    local outer, inner = moves.hinge(root, V.width - 250, 846)
    clock = { root = root, outer = outer, text = V.text(inner, at(V.width - 250, 846), 84, "", C.white, 4, { 0.5, 0.5 }),
      old = V.text(inner, at(V.width - 250, 846), 84, "", C.white, 4, { 0.5, 0.5 }) }
  end)

  local going = since("go", ("%s %s"):format(s.phase, step and s.turn), first(0.45))
  local over = s.phase ~= "choosing" and going + LAST + 0.35 or nil
  local lit = since("pick", ("%s %s"):format(s.turn, pick ~= nil), first(0.45))
  V.part("go", ("%s %s %s"):format(s.phase, step and s.turn, pick), function(root)
    if over then
      return parts.go(V, root, "Continue", function()
        if motion.still() or motion.time() >= over then ctx.go_on() end -- not before it's seen
      end, nil, nil, { slot = "on", from = over, calls = true })
    end
    if not step then return end
    moves.open(root, { V.width - 400, 936, 320, 76 }, { from = going, edge = false }, function(inner) parts.plate(inner, V.width - 400, 936, 320, 76) end)
    local ban = step.kind == "ban"
    parts.go(V, root, WORDS[step.kind], pick and function() match.choose(pick) end or nil, ban and DANGER or C.green, ban and C.white or C.dark,
      { slot = "go", from = going, lit = lit, calls = true, off = pick and { label = WORDS[step.kind], size = 34, colour = C.faint, ink = C.dim } or nil })
  end)
  choosing.frame(V, ctx)
end

function choosing.frame(V, ctx)
  local left = ctx.match.left() or 0
  local running, still, t = ctx.match.state.phase == "choosing", motion.still(), motion.time()
  local hurry = running and left <= HURRY * 1000
  local full = still and 1 or filled.at + (1 - filled.at) * motion.out3(math.max(0, math.min(1, (t - filled.from) / 0.3)))
  local width = V.width * math.min(full, running and left / TURN or 1)
  bar.transform.sizeDelta = { width, 12 }
  local second = math.ceil(left / 1000)
  local now = running and tostring(second)
  local other = now ~= shown
  if other then
    if clock and clock.old then clock.old.text = shown and clock.text.text or "" end
    if clock then clock.text.text = now end
    shown, ticked = now, t
  end
  local gone = math.min(1, t - ticked) -- of this second
  -- the last seconds beat
  local pulse = hurry and second > 0 and not still and 1 - motion.out3(gone) or 0
  beat.transform.sizeDelta, beat.color = { width, 12 + 10 * pulse }, { C.red[1], C.red[2], C.red[3], 0.55 * pulse }
  if clock and clock.outer then
    local size, k = 1 + 0.32 * pulse, motion.out5(math.min(1, gone / 0.22))
    local ink = hurry and C.red or C.white
    clock.outer.localScale = { size, size, 1 }
    clock.text.transform.anchoredPosition, clock.text.color = at(V.width - 250, 846 + 50 * (1 - k)), faded(ink, k)
    clock.old.transform.anchoredPosition, clock.old.color = at(V.width - 250, 846 - 50 * k), faded(ink, 1 - k)
  end
  if not other then return end
  bar.color = hurry and C.red or { 1, 1, 1, 0.62 }
  if not clock then return end
  if still then clock.text.color = hurry and C.red or C.white end
  if not hurry or second < 1 or rung == now then return end
  rung = now
  sound.play("last")
  if clock.root then moves.ring(clock.root, { V.width - 310, 791, 150, 110 }, t, { colour = faded(C.red, 0.6), grow = 0.5, last = 0.7 }) end
end

return choosing
