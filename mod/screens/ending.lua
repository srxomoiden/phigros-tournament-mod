-- the end of a match: the songs run into the two totals, then who won is told and all flies to its place on the result
-- screen. the winner's phone celebrates, the other's stays calm
local motion, moves, sound, text = require("motion"), require("moves"), require("sound"), require("text")
local parts, stage = require("screens.parts"), require("screens.stage")
local ui, UE = phigrospp.ui, CS.UnityEngine
local C = ui.colours
local at = parts.at

local NAME = "phigros-1v1-ending"
-- seconds from its start: when the first song is counted, how long those before the last share, when the last one is and
-- for how long, when the winner's told, when all leaves, how long it flies
local FIRST, SHARED, LAST, LONG, TOLD, FLY, HOME = 1.05, 1.5, 2.55, 1.05, 3.95, 5, 0.5
local BIG, HIGH = 1.25, 120 -- how much bigger the totals are until then, and how high they are there
local SIZE, SMALL = 130, 84 -- of the winner's name, then there
local SHARDS = 46
local DEEP = { 1, 1, 1, 0.07 }

-- the songs added up: { from =, last =, plays = both accuracies, name = }. a tiebreak isn't
local function songs(s)
  local counted = {}
  for _, round in ipairs(s.rounds) do
    if not round.tiebreak then
      local plays = {}
      for i = 1, 2 do plays[i] = round.plays[i] and round.plays[i].accuracy or 0 end
      counted[#counted + 1] = { plays = plays, name = (parts.name_of(s.cards[round.card])) }
    end
  end
  for i, song in ipairs(counted) do
    if i == #counted then
      song.from, song.last = LAST, LONG
    else
      local each = SHARED / (#counted - 1)
      song.from, song.last = FIRST + (i - 1) * each, each * 2 / 3
    end
  end
  return counted
end

local function heading(V, root, on, counted)
  local line, middle = "Total accuracy", V.width / 2
  local group = ui.group(root, NAME .. "-title")
  local left = middle - on.measure(V, root, 104, line) / 2
  moves.say(V, on.at(0.42), { letters = 0.02, last = 0.32 })(group, at(left, 190), 104, line)
  motion.at(group, on.at(TOLD - 0.12), function()
    UE.Object.Destroy(group.gameObject)
    local title = V.text(root, at(left, 190), 104, line)
    motion.run(title, on.at(TOLD - 0.12), 0.18, function(k, done)
      title.transform.anchoredPosition, title.color = at(left, 190 + 60 * k), { 1, 1, 1, 1 - k }
      if done then UE.Object.Destroy(title.gameObject) end
    end)
  end)
  -- which song is counted
  local before, was
  local function say(from, value, ink)
    motion.at(root, from, function()
      if before then UE.Object.Destroy(before.gameObject) end
      before = ui.group(root, NAME .. "-song")
      moves.say(V, from, { was = was })(before, at(middle, 344), 44, value, ink, 4, { 0.5, 0.5 }, V.width - 400)
      was = { value, ink }
    end)
  end
  for i, song in ipairs(counted) do
    say(on.at(song.from - 0.12), ("%d   %s"):format(i, song.name), i == #counted and C.gold or { 1, 1, 1, 0.7 })
  end
  say(on.at(TOLD - 0.02), "", C.white)
end

-- the winner's name and " wins", or "Draw"
local function told(V, root, on, name, wins, calm, more)
  local middle = V.width / 2
  local room = wins and (500 + more) * SIZE / SMALL or nil
  local wide = on.measure(V, root, SIZE, name, room)
  local after = wins and on.measure(V, root, SIZE, " wins") or 0
  local left = middle - (wide + after) / 2
  local step = calm and 0.03 or 0.012
  local from = on.at(TOLD + 0.02)
  on.fly(root, { left, 196 }, wins and { 470, 246 } or { 150, 246 }, SMALL / SIZE, HOME, function(inner)
    moves.pop(inner, middle, 196, on.at(TOLD), 0.45, function(k) return calm and 1 or 1.25 - 0.25 * motion.out5(k) end, function(under)
      moves.say(V, from, { letters = step, last = 0.32 })(under, at(left, 196), SIZE, name, C.white, 3, nil, room)
      if not wins then return end
      local group = ui.group(under, NAME .. "-wins")
      moves.say(V, from + utf8.len(name) * step, { letters = step, last = 0.32 })(group, at(left + wide, 196), SIZE, " wins")
      motion.at(group, on.at(FLY), function()
        UE.Object.Destroy(group.gameObject)
        local word = V.text(under, at(left + wide, 196), SIZE, " wins")
        motion.run(word, on.at(FLY), 0.18, function(k) word.color = { 1, 1, 1, 1 - k } end)
      end)
    end)
  end)
end

-- a player's total, from `top`, and what each song adds to it. place is 1 for the upper row of the result screen, or 2
local function total(V, root, on, s, counted, who, place, top, row, calm, more)
  local p, wins, other = s.players[who], s.winner == who, 3 - who
  local wide, high = (760 + more) * BIG, HIGH * BIG
  local x = V.width / 2 - wide / 2 + 20 - (row - 1) * parts.lean(176)
  local box, middle = { x, top, wide, high }, top + high / 2
  local first, second = text.pair(s.totals[who], s.totals[other])
  local shown = {} -- its texts, in white and in black
  local lead, lit
  on.fly(root, { x, top }, { 108 - (place - 1) * 34, 480 + (place - 1) * 132 }, 1 / BIG, HOME, function(inner)
    if wins and not calm then
      local outer
      outer, inner = moves.hinge(inner, x + (wide - parts.lean(high)) / 2, middle)
      motion.run(outer, on.at(TOLD), 0.35, function(k, done)
        local size = done and 1 or 1 + 0.05 * math.sin(k * math.pi)
        outer.localScale = { size, size, 1 }
      end)
    end
    local width = on.measure(V, inner, 68 * BIG, first)
    local function words(under, ink, faint)
      parts.avatar(under, at(x + 18 * BIG, middle), 76 * BIG, p)
      shown[#shown + 1] = V.text(under, at(x + (712 + more) * BIG, middle), 68 * BIG, text.accuracy(0), faint, 5, { 1, 0.5 })
      V.text(under, at(x + 116 * BIG, middle), 42 * BIG, p.name, ink, 3, nil, (712 + more - 24 - 116) * BIG - width)
    end
    moves.open(inner, box, { from = on.at(0.55 + (row - 1) * 0.09), last = 0.45 }, function(under)
      parts.bar(under, x, top, wide, high, DEEP)
      local pale
      pale, lead = moves.window(under, NAME .. "-lead", box)
      parts.bar(pale, x, top, wide, high, { 1, 1, 1, 0.13 })
      parts.bar(pale, x, top, 10 * BIG, high, { 1, 1, 1, 0.9 })
      words(under, C.white, { 1, 1, 1, 0.85 })
    end)
    if not wins then return end
    local white
    white, lit = moves.window(inner, NAME .. "-lit", box)
    parts.bar(white, x, top, wide, high, C.white)
    words(white, parts.BLACK, parts.BLACK)
    if not calm then moves.light(inner, box, on.at(TOLD + 0.2), { strong = 0.5, wide = 160 }) end
  end)

  -- the songs running into it
  local sum, theirs = 0, 0
  for i, song in ipairs(counted) do
    local before, own = sum, song.plays[who]
    sum, theirs = sum + own, theirs + song.plays[other]
    local final = i == #counted
    motion.at(root, on.at(song.from), function()
      motion.run(root, on.at(song.from), song.last, function(k, done)
        local value = done and final and first or text.accuracy(math.min(s.totals[who], before + own * k))
        for _, each in ipairs(shown) do each.text = value end
      end, final and motion.out5 or motion.out3)
    end)
    -- its own number, which goes into the total
    motion.at(root, on.at(song.from - 0.05), function()
      local plus = V.text(root, at(x + wide + 34, middle), 46, "+" .. text.accuracy(own), final and C.gold or C.white)
      local ink = final and C.gold or C.white
      local all = song.last + 0.2
      motion.run(plus, on.at(song.from - 0.05), all, function(k, done)
        if done then return UE.Object.Destroy(plus.gameObject) end
        local t = k * all
        local come, gone = motion.out5(math.min(1, t / 0.25)), motion.both(math.max(0, math.min(1, (t - all + 0.25) / 0.25)))
        plus.transform.anchoredPosition = at(x + wide + 34 - 70 * gone + 40 * (1 - come), middle)
        plus.color = { ink[1], ink[2], ink[3], come * (1 - gone) }
      end)
    end)
    -- a pale plate for who leads until the next is counted
    if not final and sum > theirs then
      local ends, next = song.from + song.last, counted[i + 1]
      motion.at(root, on.at(ends - 0.05), function()
        motion.run(root, on.at(ends - 0.05), 0.2, lead, motion.out5)
      end)
      local over = i + 1 < #counted and next.from + next.last or TOLD
      motion.at(root, on.at(over - 0.05), function()
        motion.run(root, on.at(over - 0.05), 0.15, function(k) lead(1 - k) end)
      end)
    end
  end
  if not wins then return end
  motion.at(root, on.at(TOLD), function() motion.run(root, on.at(TOLD), calm and 0.6 or 0.3, lit, motion.out5) end)
  if calm then return end
  moves.rays(root, box, on.at(TOLD), { colour = C.gold, count = 8, reach = 420, last = 0.7 })
  motion.at(root, on.at(TOLD), function()
    moves.around(root, { x - 8, top - 8, wide + 16, high + 16 }, on.at(TOLD), C.gold, 0.6, function() end)
  end)
end

-- gold and white shards thrown up by the winner, and two lights crossing the screen
local function party(V, root, on)
  local middle, shards = V.width / 2, {}
  local from = on.at(TOLD)
  local function rand(a, b) return a + (b - a) * math.random() end
  for i = 1, SHARDS do
    local side, ink = i % 2 == 0 and 1 or -1, i % 3 == 0 and C.white or C.gold
    shards[i] = { shape = ui.bar(root, NAME .. "-shard", { -6000, 0 }, { 10, 100 }, ink), ink = ink, late = rand(0, 0.12), life = rand(1.2, 2.1),
      x = middle + side * rand(560, 800), far = side * rand(260, 1020), up = rand(150, 710), high = rand(0.1, 0.36), wide = rand(18, 78), spin = rand(2, 6) }
  end
  motion.run(shards[1].shape, from, 2.1, function(k, done)
    if done then
      for _, each in ipairs(shards) do UE.Object.Destroy(each.shape.gameObject) end
      return
    end
    local t = k * 2.1
    for i, each in ipairs(shards) do
      local life = math.max(0, math.min(1, (t - each.late) / (each.life - each.late)))
      if life > 0 then
        -- a bar's height stays as it was made: its scale changes
        local height = each.high
        local y = 520 - each.up * motion.out3(math.min(1, life / 0.55)) + 420 * life ^ 3 + math.sin(t * 3 + i) * 10
        each.shape.transform.anchoredPosition = at(each.x + each.far * motion.out3(life), y)
        each.shape.transform.localScale = { (each.wide * math.abs(math.cos(t * each.spin + i)) + 4) / 10, height, 1 }
        each.shape.color = { each.ink[1], each.ink[2], each.ink[3], 0.95 * (1 - life * life) }
      end
    end
  end)
  for i, y in ipairs({ 398, 800 }) do
    local shape = ui.bar(root, NAME .. "-beam", { -6000, 0 }, { 1400, 10 }, C.gold)
    motion.run(shape, from + (i - 1) * 0.05, 0.55, function(k, done)
      if done then return UE.Object.Destroy(shape.gameObject) end
      local far = -1500 + (V.width + 1600) * k
      shape.transform.anchoredPosition = at(k == 0 and -6000 or i == 1 and far or V.width - 1400 - far, y)
      shape.color = { C.gold[1], C.gold[2], C.gold[3], 0.9 * (1 - k) }
    end, motion.out3)
  end
end

local function draw(V, root, s, on)
  local won = s.winner ~= "draw" and s.winner or nil
  local calm = won ~= s.you
  local mine, theirs = parts.sides(s)
  local more, counted = (V.width - 1920) / 2, songs(s)
  local all = ui.group(root, NAME .. "-all") -- what flies home, and is there for the result screen's own then
  motion.at(all, on.at(FLY + HOME), function() UE.Object.Destroy(all.gameObject) end)

  heading(V, all, on, counted)
  local ink = on.line(V, all, 282, 0.6, 0.4, FLY - 0.05, 0.3)
  if not calm then motion.at(all, on.at(TOLD), function() ink(C.gold) end) end
  for row, who in ipairs({ mine, theirs }) do
    total(V, all, on, s, counted, who, who == (won or mine) and 1 or 2, 440 + (row - 1) * 176, row, calm, more)
  end
  motion.at(all, on.at(TOLD), function() told(V, all, on, won and s.players[won].name or "Draw", won ~= nil, calm, more) end)
  if not calm then motion.at(root, on.at(TOLD), function() party(V, root, on) end) end

  for _, song in ipairs(counted) do
    local ticks = math.max(4, math.floor(song.last * 9 + 1))
    for i = 0, ticks - 1 do sound.at(root, on.at(song.from + song.last * (i / ticks) ^ 1.5), "tick", 0.7) end
  end
  if won and not calm then sound.at(root, on.at(TOLD - 1.45), "rise") end
  sound.at(root, on.at(TOLD), not won and "ready" or calm and "lose" or "win")
end

return stage({ name = NAME, fly = FLY, opens = FLY, last = TOLD + 2.15, draw = draw })
