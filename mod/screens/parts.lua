-- what the screens are made of. they're drawn for 1920x1080 like docs/giao-dien, from the top left: at(x, y) is where
-- that is for phigrospp.ui, which counts from the bottom. a wider phone has V.width
local motion, moves, text = require("motion"), require("moves"), require("text")
local ui = phigrospp.ui
local C = ui.colours

local TWICE = 0.7 -- seconds between two taps meant as one
local ZOOM = 0.9 -- seconds an avatar takes to shrink into its place

local parts = { SLOPE = CS.SettingItemsManager.InverseSlope, OWN = { 1, 1, 1, 0.18 }, BLACK = { 0, 0, 0, 1 } }

function parts.at(x, y) return { x, 1080 - y } end
local at = parts.at

-- how much further left the bottom of a slanted piece is than its top
function parts.lean(height) return height * parts.SLOPE end

function parts.bar(root, x, y, width, height, colour)
  return ui.bar(root, "phigros-1v1-bar", at(x, y), { width, height }, colour)
end

-- what's behind the texts that are read over the lights, so that they stay clear as a wave goes by
function parts.plate(root, x, y, width, height, dark)
  return ui.bar(root, "phigros-1v1-plate", at(x, y), { width, height }, { 0, 0, 0, dark or 0.66 })
end

-- takes the taps of a high slanted piece. the game only looks for a finger in a piece's rectangle, which a slanted one
-- hangs out of at the bottom: rectangles further left one under another follow it
function parts.tappable(V, root, x, y, width, height, fn)
  local count = math.ceil(height / 74)
  local each = height / count
  for i = 1, count do
    V.tappable(ui.rect(root, "phigros-1v1-tap", at(x - parts.lean((i - 0.5) * each), y + (i - 1) * each), { width, each }, { 0, 0, 0, 0 },
      { 0, 1 }), fn)
  end
end

-- the back arrow and the title, whose right end it gives. it comes from a second on, when given one
function parts.top(V, root, title, back, width, from)
  V.back(root, back)
  parts.bar(root, 188, 10, 10, 104, { 1, 1, 1, 0.2 })
  local say = moves.say(V, from, { letters = 0.018, last = 0.32 })
  return 222 + say(root, at(222, 66), 56, title, C.white, 3, nil, width).preferredWidth
end

-- a section's name after its icon on a plate, and a line to its right end or to a note there
function parts.header(V, root, x, y, width, icon, label, note)
  local plate = parts.bar(root, x + 15, y, 84, 56, C.white)
  ui.rect(plate.transform, "phigros-1v1-icon", { (84 - parts.lean(56)) / 2, 28 }, { 36, 36 }, { 0, 0, 0, 1 }, { 0.5, 0.5 }).sprite = ui.icon(icon)
  local left = x + 148 + V.text(root, at(x + 124, y + 28), 44, label).preferredWidth
  local right = x + width
  if note then right = right - 24 - V.text(root, at(right, y + 28), 28, note, C.dim, 5, { 1, 0.5 }).preferredWidth end
  ui.rect(root, "phigros-1v1-line", at(left, y + 28), { right - left, 3 }, { 1, 1, 1, 0.25 })
end

-- a button with an icon in its middle
function parts.key(V, root, x, y, width, height, icon, fn)
  local shape = parts.bar(root, x, y, width, height, C.faint)
  ui.rect(shape.transform, "phigros-1v1-icon", { (width - parts.lean(height)) / 2, height / 2 }, { 36, 36 }, C.white, { 0.5, 0.5 }).sprite = ui.icon(icon)
  V.tappable(shape, fn)
end

-- a button like V.action's, moving as moves.button says when m is given
function parts.action(V, root, x, y, width, label, fn, m)
  moves.button(V, root, { x, y, width, 76 }, { label = label, size = 32, colour = C.faint, ink = fn and C.white or C.dim }, fn, m)
end

-- the button that goes on, at the bottom right. green when it's the thing to do, dim without fn
function parts.go(V, root, label, fn, colour, ink, m)
  moves.button(V, root, { V.width - 400, 936, 320, 76 }, { label = label, size = 34, colour = fn and (colour or C.green) or C.faint,
    ink = fn and (ink or C.dark) or C.dim }, fn, m)
end

-- Ready, then Cancel in its place once the server knows. a finger tapping Ready twice doesn't mean the second
function parts.ready(V, root, match, on, able, m)
  if not on then return parts.go(V, root, "Ready", able and function() match.ready(true) end or nil, nil, nil, m) end
  local drawn = now()
  parts.action(V, root, V.width - 400, 936, 320, "Cancel", function()
    if now() - drawn >= TWICE then match.ready(false) end
  end, m)
end

-- one of a few choices, white when it's the one
function parts.choice(V, root, x, y, width, title, note, on, fn)
  local shape = parts.bar(root, x, y, width, 132, on and C.white or C.faint)
  local middle = (width - parts.lean(132)) / 2
  V.text(shape.transform, { middle, 83 }, 38, title, on and { 0, 0, 0, 1 } or C.white, 4, { 0.5, 0.5 })
  V.text(shape.transform, { middle, 42 }, 25, note, on and { 0, 0, 0, 0.7 } or C.dim, 4, { 0.5, 0.5 })
  parts.tappable(V, root, x, y, width, 132, fn)
end

-- a number between - and +, typed after a tap on it
function parts.stepper(V, root, x, y, label, value, less, more, typed)
  V.text(root, at(x, y + 38), 30, label, C.dim)
  parts.key(V, root, x + 110, y, 90, 76, "minus", less)
  V.text(root, at(x + 272, y + 38), 60, value, C.white, 4, { 0.5, 0.5 })
  V.tappable(ui.rect(root, "phigros-1v1-value", at(x + 210, y + 38), { 130, 76 }, { 0, 0, 0, 0 }), typed)
  parts.key(V, root, x + 360, y, 90, 76, "plus", more)
end

function parts.avatar(root, pos, size, player)
  return ui.avatar(root, "phigros-1v1-avatar", pos, size, player.avatar or "")
end

-- a player's name and #number from the middle of its left, cut to a width. gives how wide it is. faint is how much of the
-- ink the number has
function parts.name(V, root, pos, size, player, width, ink, faint)
  ink = ink or C.white
  local small, gap = size * 0.7, size * 0.2
  local number = player.number and ("#%04d"):format(player.number)
  local tag = number and V.text(root, pos, small, number, { ink[1], ink[2], ink[3], faint or 0.5 })
  local room = tag and tag.preferredWidth + gap or 0
  local name = V.text(root, pos, size, player.name, ink, 3, nil, width - room).preferredWidth
  if tag then tag.transform.anchoredPosition = { pos[1] + name + gap, pos[2] } end
  return name + room
end

-- a player's avatar cut to a slanted piece, which it shrinks into from a second on
function parts.face(root, x, y, width, height, player, from)
  local shape = parts.bar(root, x, y, width, height, C.dark)
  shape.gameObject:AddComponent(CS.UnityEngine.UI.Mask)
  local size = math.max(width + parts.lean(height), height)
  local middle = (width - parts.lean(height)) / 2
  local avatar = parts.avatar(shape.transform, { middle - size / 2, height / 2 }, size, player)
  if moves.over(from, ZOOM) then return end
  motion.run(avatar, from, ZOOM, function(k)
    local big = size * (1.35 - 0.35 * k)
    avatar.transform.sizeDelta, avatar.transform.anchoredPosition = { big, big }, { middle - big / 2, height / 2 }
  end, motion.out3)
end

function parts.cover(root, x, y, width, height, card, sharp)
  return ui.cover(root, "phigros-1v1-cover", at(x, y), { width, height }, card.id, card.level, sharp)
end

-- a chart's level and constant, in the level's colour. gives the label and its plate
function parts.level(V, root, x, y, width, height, card, alpha)
  local size, colour = height * 0.6, C[card.level]
  return moves.plate(V.text, root, { x, y, width, height }, { label = ("%s %s"):format(card.level, text.constant(card.constant)), size = size,
    colour = { colour[1], colour[2], colour[3], alpha or 1 }, ink = { 1, 1, 1, alpha or 1 } })
end

-- the song being chosen or played: attempts count from 0 again in each room, turns in each match
function parts.moment(state) return ("%s %d %d"):format(state.code, state.attempt, state.turn) end

-- how the player of a place sees a match: themselves first
function parts.sides(state) return state.you, 3 - state.you end

function parts.name_of(card)
  local s = song(card.id)
  return s and s.name or card.id, s and s.composer or ""
end

-- the line under the title while this phone is cut off, on a plate over the lights
function parts.line(V, match, plated)
  local down = not match.up and not match.closed
  V.part("line", tostring(down), function(root)
    if down and plated then parts.plate(root, 205, 102, 340, 34) end
    if down then V.text(root, at(222, 118), 26, "Connecting again...", C.red) end
  end)
end

-- a match's songs from the top, one row each: what's played, who picked it, how both did. what(round, i) may say
-- something in place of the accuracies. gives where the last one ends. box.from is when they open, one after another
function parts.songs(V, root, state, box, note)
  local count = #state.rounds
  local step = math.min(box.step, box.height / count)
  local high = math.floor(step - (box.step - 138) * step / box.step)
  local k, mine, theirs = high / 138, parts.sides(state)
  local plate = math.max(31, 40 * k)
  local low, small = high * 0.59 + plate / 2, math.max(20, 26 * k)
  local first, second = box.width - 220, box.width - 50
  for i, side in ipairs({ mine, theirs }) do
    local x, y = box.x + (i == 1 and first or second) - 96, box.y - 40
    moves.pop(root, x + 24, y, box.from and box.from + 0.53 + i * 0.07, 0.3, function(k) return math.max(0.001, motion.back(k)) end, function(under)
      parts.avatar(under, at(x, y), 48, state.players[side])
    end)
  end
  for i, round in ipairs(state.rounds) do
    local from = box.from and box.from + 0.08 + i * 0.1
    local card = state.cards[round.card]
    local x, y = box.x - (box.leaning and parts.lean((i - 1) * step) or 0), box.y + (i - 1) * step
    local said, ink = note(round, i)
    local a, b = round.plays[mine], round.plays[theirs]
    moves.open(root, { x, y, box.width, high }, { from = from, last = 0.5, right = true }, function(root)
      parts.bar(root, x, y, box.width, high, i == state.round and box.lit and parts.OWN or box.colour)
      parts.cover(root, x, y, box.art * k, high, card)
      local left = x + box.art * k + 6
      local room = first - 144 - (left - x)
      if said and not a and not b then room = box.width - 230 - (left - x) end
      moves.say(V, from and from + 0.2)(root, at(left, y + high * 0.31), math.max(26, 36 * k), (parts.name_of(card)), C.white, 3, nil, room)
      parts.level(V, root, left - 2, y + low - plate / 2, plate * 2.7, plate, card)
      local tag = left + plate * 2.9
      if card.by and not round.tiebreak then
        parts.avatar(root, at(tag, y + low), plate * 0.95, state.players[card.by])
        V.text(root, at(tag + plate * 1.2, y + low), small, "Pick", C.dim)
      else
        V.text(root, at(tag, y + low), small, round.tiebreak and "Tiebreak" or "Decider", C.gold)
      end
      if a or b then
        local size = box.size * math.max(k, 0.7)
        for each, play in ipairs({ a, b }) do
          local other = each == 1 and b or a
          local value = play and text.accuracy(play.accuracy) or said or ""
          local shown = V.text(root, at(x + (each == 1 and first or second), y + high / 2), size, value,
            (not play or other and play.accuracy < other.accuracy) and C.dim or C.white, 5, { 1, 0.5 })
          if not play then box.live = shown end
          if play then moves.count(shown, from and from + 0.25, 0.55, function(k) return text.accuracy(play.accuracy * k) end) end
        end
      elseif said then
        V.text(root, at(x + box.width - 60, y + high / 2), 32 * math.max(k, 0.7), said, ink or C.white, 5, { 1, 0.5 })
      end
    end)
  end
  return box.y + (count - 1) * step + high
end

return parts
