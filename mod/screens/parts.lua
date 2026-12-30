-- what the screens are made of. they're drawn for 1920x1080 like docs/giao-dien, from the top left: at(x, y) is where
-- that is for phigrospp.ui, which counts from the bottom. a wider phone has V.width
local ui = phigrospp.ui
local C = ui.colours

local parts = { SLOPE = CS.SettingItemsManager.InverseSlope, OWN = { 1, 1, 1, 0.18 } }

function parts.at(x, y) return { x, 1080 - y } end
local at = parts.at

-- how much further left the bottom of a slanted piece is than its top
function parts.lean(height) return height * parts.SLOPE end

function parts.bar(root, x, y, width, height, colour)
  return ui.bar(root, "phigros-1v1-bar", at(x, y), { width, height }, colour)
end

-- the back arrow and the title, whose right end it gives
function parts.top(V, root, title, back, width)
  V.back(root, back)
  parts.bar(root, 188, 10, 10, 104, { 1, 1, 1, 0.2 })
  return 222 + V.text(root, at(222, 66), 56, title, C.white, 3, nil, width).preferredWidth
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

-- the button that goes on, at the bottom right. green when it's the thing to do, dim without fn
function parts.go(V, root, label, fn, colour, ink)
  local shape = V.plate(root, at(V.width - 400, 936), { 320, 76 }, fn and (colour or C.green) or C.faint, 34, label,
    fn and (ink or C.dark) or C.dim)
  if fn then V.tappable(shape, fn) end
end

-- one of a few choices, white when it's the one
function parts.choice(V, root, x, y, width, title, note, on, fn)
  local shape = parts.bar(root, x, y, width, 132, on and C.white or C.faint)
  local middle = (width - parts.lean(132)) / 2
  V.text(shape.transform, { middle, 83 }, 38, title, on and { 0, 0, 0, 1 } or C.white, 4, { 0.5, 0.5 })
  V.text(shape.transform, { middle, 42 }, 25, note, on and { 0, 0, 0, 0.7 } or C.dim, 4, { 0.5, 0.5 })
  V.tappable(shape, fn)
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

-- a player's name and #number from the middle of its left, cut to a width. gives how wide it is
function parts.name(V, root, pos, size, player, width, ink)
  ink = ink or C.white
  local small, gap = size * 0.7, size * 0.2
  local number = player.number and ("#%04d"):format(player.number)
  local tag = number and V.text(root, pos, small, number, { ink[1], ink[2], ink[3], 0.5 })
  local room = tag and tag.preferredWidth + gap or 0
  local name = V.text(root, pos, size, player.name, ink, 3, nil, width - room).preferredWidth
  if tag then tag.transform.anchoredPosition = { pos[1] + name + gap, pos[2] } end
  return name + room
end

return parts
