-- the moves the mod's screens share. a screen draws its pieces where they stay, inside or next to one of these, which brings
-- them there: once its time is over, or with less motion, only the pieces are left. what a phone can't do of it is left out.
-- places are counted from the top left, a box is { x, y, width, height }, `from` is a second of motion's clock
local log, motion = require("log"), require("motion")
local ui, UE, SLOPE = phigrospp.ui, CS.UnityEngine, CS.SettingItemsManager.InverseSlope
local C = ui.colours

local LAST = { open = 0.42, text = 0.34, light = 0.6, rays = 0.55, ring = 0.45, press = 0.31, lit = 0.36, around = 0.32 } -- seconds
local UNSEEN = { 0, 0, 0, 0.01 } -- of what only cuts: a graphic wholly see-through isn't drawn, and cuts everything
local AWAY = 6000 -- how far off the screen a piece waits, where its pictures load already
local LETTERS = 40 -- a text longer than this comes in one piece
local IDLE = "phigros-1v1-idle" -- the pieces that keep moving

local moves = {}
local presses = {} -- when each button was pressed last, by its slot

local function at(x, y) return { x, 1080 - y } end
local function lean(height) return height * SLOPE end
local function lerp(a, b, k) return a + (b - a) * k end
local function part(k, from, to) return math.max(0, math.min(1, (k - from) / (to - from))) end
local function faded(colour, by) return { colour[1], colour[2], colour[3], (colour[4] or 1) * by } end
local function destroy(piece) UE.Object.Destroy(piece.gameObject) end

local function bar(root, name, x, y, width, height, colour) return ui.bar(root, name, at(x, y), { width, height }, colour) end

-- whether a move is over. one without a second to begin at was long ago
local function over(from, last) return from == nil or motion.still() or motion.time() >= from + last end
moves.over = over

local try = log.guard(function(fn, ...)
  local value = fn(...)
  return value == nil and true or value
end)

-- a piece cutting what's put in it, with what does the cutting, or nothing on a phone without
local function cutting(piece, class)
  return try(function()
    return piece.gameObject:AddComponent(UE.UI[class] or error("no " .. class))
  end)
end

-- keeps since when each thing of a screen is as it is. since(name, value, first) gives that second, what it was before, and
-- whether that's new: first is the second it comes at on a screen that just opened, where nothing was before it
function moves.diary()
  local kept = {}
  return function(name, value, first)
    local t, k = motion.time(), kept[name]
    local new = first ~= nil or not k or k.value ~= value
    if first or not k then
      k = { from = first or t }
      kept[name] = k
    elseif new and k.from <= t then -- what didn't come yet comes as it is now
      k.from, k.was = t, k.value
    end
    k.value = value
    return k.from, k.was, new
  end
end

-- pieces shown as a slanted shape opens over them, from its left end or its right one, behind a bright edge. draw(root)
-- draws them where they stay
-- o = { from =, last =, right =, edge = false for none, before = what's destroyed once it's open }
function moves.open(root, box, o, draw)
  local last = o.last or LAST.open
  if over(o.from, last) then
    if o.before then destroy(o.before) end
    return draw(root)
  end
  local x, y, width, height = table.unpack(box)
  local shape = bar(root, "phigros-1v1-open", x - AWAY, y, 1, height, UNSEEN)
  local mask = cutting(shape, "Mask")
  if not mask then
    destroy(shape)
    if o.before then destroy(o.before) end
    return draw(root)
  end
  local inner = ui.group(shape.transform, "phigros-1v1-inner")
  inner.anchoredPosition = { -x, y + height - 1080 }
  draw(inner)
  local edge = o.edge ~= false and bar(root, "phigros-1v1-edge", x - AWAY, y, 10, height, C.white)
  motion.run(shape, o.from, last, function(k, done)
    if done then
      -- both, or what's in it would still be cut to nothing
      mask.enabled, shape.enabled = false, false
      shape.transform.anchoredPosition, inner.anchoredPosition = at(x, y), { -x, y + height - 1080 }
      if edge then destroy(edge) end
      if o.before then destroy(o.before) end
      return
    end
    local open = math.max(1, width * k)
    local left = (o.right and x + width - open or x) - (k > 0 and 0 or AWAY)
    shape.transform.sizeDelta, shape.transform.anchoredPosition = { open, height }, at(left, y)
    if o.right and k > 0 then inner.anchoredPosition = { -left, y + height - 1080 } end
    if edge then
      edge.transform.anchoredPosition = at(o.right and left or left + open - 10, y)
      edge.color = { 1, 1, 1, 0.9 * (1 - k * k) }
    end
  end, motion.out5)
end

-- texts -----------------------------------------------------------------------------------------------------------------

-- a text's letters, or nothing for one whose letters aren't a piece each: joined ones, marks over others, emoji
local function torn(value)
  local letters = {}
  if not utf8.len(value) then return nil end
  for _, code in utf8.codes(value) do
    if code >= 0x300 and code < 0x370 or code >= 0x590 and code < 0x1E00 or code >= 0x200B and code < 0x2010 or code >= 0x20D0 and code < 0x2100
      or code >= 0xFE00 and code < 0xFE10 or code >= 0xD800 and code < 0xF900 or code > 0xFFFF then return nil end
    letters[#letters + 1] = utf8.char(code)
  end
  return #letters > 0 and #letters <= LETTERS and letters or nil
end

-- a line cutting what's above and under it, at the height of a text: where it starts, to put the text in it
local function line(root, pos, size)
  local x, y, high = pos[1] - 1600, pos[2] - size * 0.68, size * 1.36
  local strip = ui.rect(root, "phigros-1v1-strip", { x, y }, { 3200, high }, { 0, 0, 0, 0 }, { 0, 0 })
  local mask = cutting(strip, "RectMask2D")
  if mask then return strip, mask, { pos[1] - x, pos[2] - y } end
  destroy(strip)
end

-- a text's letters rising one after another, `step` seconds apart. left is where the text starts
local function spelled(V, strip, mask, text, letters, left, y, size, ink, from, step, last)
  local value, pieces, before = text.text, {}, ""
  for i, letter in ipairs(letters) do
    if letter ~= " " then
      text.text = before
      local x = left + (i > 1 and text.preferredWidth or 0)
      pieces[#pieces + 1] = { x = x, late = (i - 1) * step, shape = V.text(strip.transform, { x, y - 2 * size }, size, letter, faded(ink, 0)) }
    end
    before = before .. letter
  end
  text.text, text.enabled = value, false
  local whole = last + (#letters - 1) * step
  motion.run(strip, from, whole, function(k, done)
    if done then
      text.enabled, mask.enabled = true, false
      for _, p in ipairs(pieces) do destroy(p.shape) end
      return
    end
    for _, p in ipairs(pieces) do
      local up = motion.out5(part(k * whole, p.late, p.late + last))
      if up > 0 and not p.done then
        p.shape.transform.anchoredPosition, p.shape.color = { p.x, y - (1 - up) * size * 1.15 }, faded(ink, up)
        p.done = up >= 1
      end
    end
  end)
end

-- a V.text whose texts rise into their line, one letter after another with a step in seconds, or over what they were:
-- o = { letters = step, last =, was = { text, colour } }
function moves.say(V, from, o)
  o = o or {}
  local last = o.last or LAST.text
  return function(root, pos, size, value, colour, alignment, pivot, box)
    local ink, was = colour or C.white, o.was
    local letters = o.letters and torn(value)
    local still = (was and was[1] or "") == value or over(from, last + (letters and (#letters - 1) * o.letters or 0))
    local strip, mask, inside
    if not still then strip, mask, inside = line(root, pos, size) end
    if not strip then return V.text(root, pos, size, value, colour, alignment, pivot, box) end
    local text = V.text(strip.transform, inside, size, value, ink, alignment, pivot, box)
    if letters then
      local side, room = (alignment or 3) % 3, box or 0 -- 0 from the left, 1 in the middle, 2 from the right
      local left = inside[1] - (pivot and pivot[1] or 0) * room + (room - text.preferredWidth) * side / 2
      spelled(V, strip, mask, text, torn(text.text), left, inside[2], size, ink, from, o.letters, last) -- what's left of it in its box
      return text
    end
    local old = was and V.text(strip.transform, inside, size, was[1], was[2], alignment, pivot, box)
    motion.run(strip, from, last, function(k, done)
      text.transform.anchoredPosition, text.color = { inside[1], inside[2] - (1 - k) * size * 1.15 }, faded(ink, k)
      if done then mask.enabled = false end
      if not old then return end
      if done then return destroy(old) end
      old.transform.anchoredPosition, old.color = { inside[1], inside[2] + k * size * 1.15 }, faded(was[2] or C.white, 1 - k)
    end, motion.out5)
    return text
  end
end

-- V with every text of it rising
function moves.rising(V, from, o) return setmetatable({ text = moves.say(V, from, o) }, { __index = V }) end

-- a text's number running up to what it says: say(k) is the text a part k of the way
function moves.count(text, from, last, say, ease)
  if over(from, last) then return end
  local value = text.text
  motion.run(text, from, last, function(k, done) text.text = done and value or say(k) end, ease or motion.out3)
end

-- two groups, one in the other: the first turns what's in the second around a point, which has root's own places
function moves.hinge(root, x, y)
  local outer = ui.group(root, "phigros-1v1-hinge")
  outer.anchoredPosition = at(x, y)
  local inner = ui.group(outer, "phigros-1v1-inner")
  inner.anchoredPosition = { -x, y - 1080 }
  return outer, inner
end

-- pieces drawn around a point: scale(k) is how big they are on the way, they aren't there before
function moves.pop(root, x, y, from, last, scale, draw)
  if over(from, last) then return draw(root) end
  local outer, inner = moves.hinge(root, x, y)
  draw(inner)
  motion.run(outer, from, last, function(k, done)
    local size = done and 1 or scale(k)
    outer.anchoredPosition, outer.localScale = at(k > 0 and x or x - AWAY, y), { size, size, 1 }
  end)
  return outer
end

-- a group away from the screen until a second
function moves.wait(root, till)
  if over(till, 0) then return root end
  local group = ui.group(root, "phigros-1v1-waits")
  group.anchoredPosition = { -AWAY, 0 }
  motion.at(group, till, function() group.anchoredPosition = { 0, 0 } end)
  return group
end

-- a picture falling into its place from `high` over it
function moves.drop(image, pos, colour, from, last, high)
  if over(from, last) then return end
  motion.run(image, from, last, function(k)
    image.transform.anchoredPosition, image.color = { pos[1], pos[2] + high * (1 - motion.back(k)) }, faded(colour, part(k, 0, 0.4))
  end)
end

-- pieces sliding into a band of the screen, from under it, or from over it with a way of -1
function moves.lift(root, top, high, from, last, way, draw)
  if over(from, last) then return draw(root) end
  local low = 1080 - top - high
  local strip = ui.rect(root, "phigros-1v1-strip", { -1000, low }, { 5000, high }, { 0, 0, 0, 0 }, { 0, 0 })
  local mask = cutting(strip, "RectMask2D")
  if not mask then
    destroy(strip)
    return draw(root)
  end
  local inner = ui.group(strip.transform, "phigros-1v1-inner")
  draw(inner)
  motion.run(strip, from, last, function(k, done)
    local off = done and 0 or -way * high * (1 - k)
    inner.anchoredPosition = { 1000 + lean(off), off - low } -- along the slant
    if done then mask.enabled = false end
  end, motion.out5)
end

-- a slanted window going from a place to another, over what draw(root) draws. after() runs once it's there
function moves.slide(root, box, to, from, last, draw, after)
  local x, y, width, height = table.unpack(box)
  local shape = bar(root, "phigros-1v1-open", x, y, width, height, UNSEEN)
  if over(from, last) or not cutting(shape, "Mask") then
    destroy(shape)
    return after()
  end
  local inner = ui.group(shape.transform, "phigros-1v1-inner")
  draw(inner)
  motion.run(shape, from, last, function(k, done)
    if done then
      destroy(shape)
      return after()
    end
    local more = 60 * math.sin(k * math.pi)
    local left = lerp(x, to, k) - more / 2
    shape.transform.sizeDelta, shape.transform.anchoredPosition = { width + more, height }, at(left, y)
    inner.anchoredPosition = { -left, y + height - 1080 }
  end, motion.both)
end

-- a slanted piece opening and closing at will, like a light behind a text: gives what to draw in, and show(k), how much of it
-- is seen from its left. on a phone without masks it's there or not
function moves.window(root, name, box)
  local x, y, width, height = table.unpack(box)
  local shape = bar(root, name, x - AWAY, y, width, height, UNSEEN)
  local mask = cutting(shape, "Mask")
  local inner = ui.group(shape.transform, "phigros-1v1-inner")
  inner.anchoredPosition = { -x, y + height - 1080 }
  return inner, function(k)
    if mask then shape.transform.sizeDelta = { math.max(1, width * k), height } end
    shape.transform.anchoredPosition = at((mask and k > 0 or k >= 0.5) and x or x - AWAY, y)
  end
end

-- what's only there for a moment ------------------------------------------------------------------------------------------

-- make(group) draws it and gives what draws it k of the way
local function moment(root, from, last, make, ease)
  if over(from, last) then return end
  local function begin()
    local group = ui.group(root, "phigros-1v1-moment")
    local draw = try(make, group)
    if not draw then return destroy(group) end
    motion.run(group, from, last, function(k, done)
      if done then return destroy(group) end
      draw(k)
    end, ease)
  end
  if motion.time() >= from then begin() else motion.at(root, from, begin) end
end

-- three pale bars side by side in a slanted piece, and what moves them across it
local function beam(root, box, name, strong, wide)
  local x, y, width, height = table.unpack(box)
  local shape = bar(root, name, x, y, width, height, UNSEEN)
  if not cutting(shape, "Mask") then return nil end
  local bars = {}
  for i, each in ipairs({ { 0, 0.5, 0.35 }, { 0.5, 0.6, 1 }, { 1.1, 0.25, 0.5 } }) do
    bars[i] = ui.bar(shape.transform, name, { -AWAY, height }, { wide * each[2], height }, { 1, 1, 1, strong * each[3] })
  end
  return function(k)
    local left = k <= 0 and -AWAY or lerp(-wide * 2, width + wide + lean(height), k)
    for i, late in ipairs({ 0, 0.5, 1.1 }) do bars[i].transform.anchoredPosition = { left + late * wide, height } end
  end
end

-- three slanted bars crossing the whole screen, which hide what changes under them
function moves.sweep(root, width, from)
  for _, each in ipairs({ { 0, 0.16, 420 }, { 0.07, 1, 1500 }, { 0.15, 0.3, 300 } }) do
    local wide = each[3]
    moment(root, from + each[1], 0.62, function(group)
      local shape = bar(group, "phigros-1v1-sweep", -AWAY, 0, wide, 1080, { 1, 1, 1, each[2] })
      return function(k) shape.transform.anchoredPosition = at(lerp(-wide - 100, width + lean(1080) + 100, k), 0) end
    end, motion.both)
  end
end

-- the panel a part of a view is on, at once where it slides to
function moves.settle(root)
  local panel = root.parent
  local group = try(function() return panel:GetComponent(UE.CanvasGroup) end)
  local function put()
    panel.anchoredPosition = { 0, 0 }
    if group then group.alpha = 1 end
  end
  put()
  motion.run(panel, motion.time(), 0.5, put)
end

-- a light crossing a slanted piece. o = { last =, strong =, wide = }
function moves.light(root, box, from, o)
  o = o or {}
  moment(root, from, o.last or LAST.light, function(group) return beam(group, box, "phigros-1v1-light", o.strong or 0.5, o.wide or 90) end)
end

-- thin bars leaving both sides of a slanted piece. o = { colour =, count = of each side, reach =, last = }
function moves.rays(root, box, from, o)
  local x, y, width, height = table.unpack(box)
  moment(root, from, o.last or LAST.rays, function(group)
    local rays = {}
    for i = 1, o.count * 2 do
      local down, long = height * (0.08 + 0.84 * math.random()), 50 + 110 * math.random()
      local thick = 4 + 5 * math.random()
      rays[i] = { long = long, thick = thick, y = y + down, right = i % 2 == 0, x = x - lean(down) + (i % 2 == 0 and width or 0),
        far = o.reach * (0.35 + 0.65 * math.random()), shape = bar(group, "phigros-1v1-ray", x, y + down, long, thick, o.colour) }
    end
    return function(k)
      local out = motion.out3(k)
      for _, r in ipairs(rays) do
        local long = math.max(1, r.long * (1 - k))
        r.shape.transform.sizeDelta = { long, r.thick }
        r.shape.transform.anchoredPosition = at(r.right and r.x + r.far * out or r.x - r.far * out - long, r.y)
        r.shape.color = faded(o.colour, (1 - k) * 0.9)
      end
    end
  end)
end

-- short lines leaving a point upwards all around
function moves.sparks(root, x, y, from, colour)
  moment(root, from, 0.45, function(group)
    local lines = {}
    for i = 1, 7 do
      local angle = math.pi * (i - 0.5) / 7
      lines[i] = { angle = angle, shape = ui.rect(group, "phigros-1v1-spark", at(x, y), { 18, 4 }, colour) }
      lines[i].shape.transform.localEulerAngles = { 0, 0, math.deg(angle) }
    end
    return function(k)
      local far = 46 + 60 * motion.out3(k)
      for _, each in ipairs(lines) do
        each.shape.transform.anchoredPosition = at(x + math.cos(each.angle) * far, y - math.sin(each.angle) * far)
        each.shape.transform.sizeDelta, each.shape.color = { 18 * (1 - k), 4 }, faded(colour, 1 - k)
      end
    end
  end)
end

-- the four sides of a slanted piece
local function sides(root, box, thick, name, colour)
  local x, y, width, height = table.unpack(box)
  return {
    bar(root, name, x, y, width, thick, colour),
    bar(root, name, x - lean(height - thick), y + height - thick, width, thick, colour),
    bar(root, name, x - lean(thick), y + thick, thick, height - 2 * thick, colour),
    bar(root, name, x - lean(thick) + width - thick, y + thick, thick, height - 2 * thick, colour),
  }
end

-- a slanted outline growing off a piece
function moves.ring(root, box, from, o)
  o = o or {}
  local x, y, width, height = table.unpack(box)
  local colour = o.colour or { 1, 1, 1, 0.7 }
  moment(root, from, o.last or LAST.ring, function(group)
    local four = sides(group, { lean(height) / 2 - width / 2, 1080 - height / 2, width, height }, 4, "phigros-1v1-ring", colour)
    return function(k)
      local size = 1 + (o.grow or 0.9) * motion.out3(k)
      group.anchoredPosition, group.localScale = at(x + (width - lean(height)) / 2, y + height / 2), { size, size, 1 }
      for _, each in ipairs(four) do each.color = faded(colour, 1 - k) end
    end
  end)
end

-- an edge drawn around a slanted piece both ways, from its bottom left to its top right. after() runs once it's whole
function moves.around(root, box, from, colour, last, after)
  last = last or LAST.around
  if over(from, last) then return after() end
  local x, y, width, height = table.unpack(box)
  local thick, group = 7, ui.group(root, "phigros-1v1-around")
  local low, side = 1080 - y - height, math.sqrt(height ^ 2 + lean(height) ^ 2)
  local function upright(left) -- a side in a strip growing from its bottom
    local start = left - lean(height)
    local strip = ui.rect(group, "phigros-1v1-strip", { start, low }, { lean(height) + thick, 1 }, { 0, 0, 0, 0 }, { 0, 0 })
    if not cutting(strip, "RectMask2D") then return nil end
    ui.bar(strip.transform, "phigros-1v1-around", { lean(height), height }, { thick, height }, colour)
    return function(k) strip.transform.sizeDelta = { lean(height) + thick, math.max(1, height * k) } end
  end
  local first = upright(x)
  local second = first and upright(x + width - thick)
  if not second then
    destroy(group)
    return after()
  end
  local top = bar(group, "phigros-1v1-around", x, y, 1, thick, colour)
  local bottom = bar(group, "phigros-1v1-around", x - lean(height - thick), y + height - thick, 1, thick, colour)
  motion.run(group, from, last, function(k, done)
    if done then
      destroy(group)
      return after()
    end
    local far = k * (width + side)
    first(part(far, 0, side))
    top.transform.sizeDelta = { math.max(1, width * part(far, side, side + width)), thick }
    bottom.transform.sizeDelta = { math.max(1, width * part(far, 0, width)), thick }
    second(part(far, width, width + side))
  end, motion.out3)
end

-- the two strokes of an x around a point, one after the other. icon is what they become
function moves.cross(root, x, y, from, colour, icon)
  if over(from, 0.26) then return end
  local strokes = {}
  for i, way in ipairs({ 1, -1 }) do
    strokes[i] = ui.rect(root, "phigros-1v1-stroke", at(x - 37.5 * way, y - 37.5), { 0, 12.5 }, colour)
    strokes[i].transform.localEulerAngles = { 0, 0, way > 0 and -45 or -135 }
  end
  icon.enabled = false
  motion.run(strokes[1], from, 0.26, function(k, done)
    for i, each in ipairs(strokes) do
      each.transform.sizeDelta = { 106 * motion.out3(part(k * 0.26, 0.1 * i - 0.06, 0.1 * i + 0.06)), 12.5 }
    end
    if not done then return end
    icon.enabled = true
    for _, each in ipairs(strokes) do destroy(each) end
  end)
end

-- buttons -----------------------------------------------------------------------------------------------------------------

-- a slanted plate with a label in its middle, look = { label =, size =, colour =, ink = }. gives the label and the plate
function moves.plate(say, root, box, look)
  local x, y, width, height = table.unpack(box)
  local shape = bar(root, "phigros-1v1-plate", x, y, width, height, look.colour)
  return say(shape.transform, { (width - lean(height)) / 2, height / 2 }, look.size, look.label, look.ink, 4, { 0.5, 0.5 }), shape
end

-- an edge breathing around a slanted piece, from a second on
function moves.breathe(root, box, colour, from)
  if motion.still() then return end
  local x, y, width, height = table.unpack(box)
  local four = sides(root, { x - 7, y - 6, width + 14, height + 12 }, 3, IDLE, faded(colour, 0))
  motion.loop(root, function(t)
    local since = t - from
    if since < 0 then return end
    for _, each in ipairs(four) do each.color = faded(colour, 0.15 + 0.6 * (0.5 - 0.5 * math.cos(since * 4))) end
  end)
end

-- the edge of a button to press breathes, and a light crosses it now and then
local function calls(root, box, colour, from)
  moves.breathe(root, box, colour, from)
  local move = beam(root, box, IDLE, 0.55, 60)
  if move then motion.loop(root, function(t) move(t < from + 0.3 and 0 or math.min(1, (t - from - 0.3) % 2.4 / 0.8) % 1) end) end
end

-- goes down under the finger and flashes, from the second it was pressed
local function press(outer, inner, box, from)
  if over(from, LAST.press) then return end
  local flash = bar(inner, "phigros-1v1-flash", box[1], box[2], box[3], box[4], { 1, 1, 1, 0.8 })
  motion.run(flash, from, LAST.press, function(k, done)
    local since = k * LAST.press
    local size = done and 1 or 1 - 0.06 * (part(since, 0, 0.06) - part(since, 0.1, LAST.press))
    outer.localScale = { size, size, 1 }
    if done then return destroy(flash) end
    flash.color = { 1, 1, 1, 0.8 * (1 - part(since, 0, 0.25)) }
  end)
end

-- a button at a box, which looks like a plate. it takes its taps where it stays from the first frame
-- m = { slot = its place's name, by which a press goes on in the button drawn there next, from = when it opens, right =,
--   lit = when it takes its colour, off = how it looks until then, was = { label, ink } its label before, calls = whether it
--   asks to be pressed }
function moves.button(V, root, box, look, fn, m)
  if not m or motion.still() then
    local shape = V.plate(root, at(box[1], box[2]), { box[3], box[4] }, look.colour, look.size, look.label, look.ink)
    if fn then V.tappable(shape, fn) end
    return
  end
  local x, y, width, height = table.unpack(box)
  local midx, midy = x + (width - lean(height)) / 2, y + height / 2
  local outer, middle = moves.hinge(root, midx, midy)
  moves.open(middle, box, { from = m.from, right = m.right }, function(inner)
    local off = m.off and not over(m.lit, LAST.lit) and ui.group(inner, "phigros-1v1-off")
    if off then moves.plate(V.text, off, box, m.off) end
    moves.open(inner, box, { from = off and m.lit or nil, last = LAST.lit, before = off or nil }, function(each)
      moves.plate(m.was and moves.say(V, m.lit, { was = m.was }) or V.text, each, box, look)
    end)
  end)
  if fn and m.calls then try(calls, middle, box, look.colour, math.max(m.from or 0, m.lit or 0) + LAST.lit) end
  press(outer, middle, box, presses[m.slot])
  if not fn then return end
  V.tappable(ui.rect(root, "phigros-1v1-tap", at(x, y), { width, height }, { 0, 0, 0, 0 }, { 0, 1 }), function()
    presses[m.slot] = motion.time()
    try(press, outer, middle, box, presses[m.slot])
    fn()
  end)
end

return moves
