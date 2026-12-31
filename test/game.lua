-- a stand-in for Phigros++ as a mod in its sandbox sees it: the events, the timers, the popups and the pieces of
-- phigrospp.ui with where they are on screen (written from Phigros++'s own code). what a mod may use is allowed.json's,
-- anything else is an error naming it. game.mjs drives it through the functions of `bridge`, which take and give json

local host, allowed, options = HOST, nil, nil
local SLOPE, HEIGHT = 0.268, 1080 -- the slant measured from the game's screenshots, and the menus' height
local BETWEEN, PAD = 16, 16

-- json as the game's: an array is what has a [1], integers stay integers, null leaves its key out ------------------

local json = {}
local EMPTY = setmetatable({}, { __name = "json.list" })
local ESCAPES = { ['"'] = '"', ["\\"] = "\\", ["/"] = "/", b = "\b", f = "\f", n = "\n", r = "\r", t = "\t" }

function json.list(t) return setmetatable(t or {}, EMPTY) end

function json.decode(text)
  local at = 1
  local value
  local function space() at = text:find("[^ \t\r\n]", at) or #text + 1 end
  local function fail() error(("bad json at %d: %s"):format(at, text:sub(at, at + 20)), 0) end
  local function str()
    local parts = {}
    at = at + 1
    while true do
      local stop = text:find('["\\]', at) or fail()
      parts[#parts + 1] = text:sub(at, stop - 1)
      if text:sub(stop, stop) == '"' then
        at = stop + 1
        return table.concat(parts)
      end
      local c = text:sub(stop + 1, stop + 1)
      at = stop + 2
      if c == "u" then
        local code = tonumber(text:sub(at, at + 3), 16)
        at = at + 4
        if code >= 0xd800 and code < 0xdc00 then
          code = 0x10000 + (code - 0xd800) * 0x400 + tonumber(text:sub(at + 2, at + 5), 16) - 0xdc00
          at = at + 6
        end
        parts[#parts + 1] = utf8.char(code)
      else
        parts[#parts + 1] = ESCAPES[c] or fail()
      end
    end
  end
  function value()
    space()
    local c = text:sub(at, at)
    if c == '"' then return str() end
    if c == "{" or c == "[" then
      local t, stop = c == "[" and json.list() or {}, c == "{" and "}" or "]"
      at = at + 1
      space()
      if text:sub(at, at) == stop then
        at = at + 1
        return t
      end
      local i = 0
      while true do
        space()
        local key
        if c == "{" then
          key = str()
          space()
          if text:sub(at, at) ~= ":" then fail() end
          at = at + 1
        else
          i = i + 1
          key = i
        end
        t[key] = value()
        space()
        local next = text:sub(at, at)
        at = at + 1
        if next == stop then return t end
        if next ~= "," then fail() end
      end
    end
    for word, meant in pairs({ ["true"] = true, ["false"] = false }) do
      if text:sub(at, at + #word - 1) == word then
        at = at + #word
        return meant
      end
    end
    if text:sub(at, at + 3) == "null" then
      at = at + 4
      return nil
    end
    local number = text:match("^-?%d+%.?%d*[eE]?[+-]?%d*", at) or fail()
    at = at + #number
    return math.tointeger(number) or tonumber(number)
  end
  local result = value()
  space()
  if at <= #text then fail() end
  return result
end

local QUOTED = { ['"'] = '\\"', ["\\"] = "\\\\", ["\n"] = "\\n", ["\r"] = "\\r", ["\t"] = "\\t" }

function json.encode(value)
  local kind = type(value)
  if kind == "string" then
    return '"' .. value:gsub('[%c"\\]', function(c) return QUOTED[c] or ("\\u%04x"):format(c:byte()) end) .. '"'
  elseif kind == "number" then
    if value ~= value or value == math.huge or value == -math.huge then error("not a json number", 0) end
    return math.type(value) == "integer" and tostring(value) or ("%.17g"):format(value)
  elseif kind == "boolean" then
    return tostring(value)
  elseif kind == "table" then
    local parts = {}
    if value[1] ~= nil or getmetatable(value) == EMPTY then
      for i, v in ipairs(value) do parts[i] = json.encode(v) end
      return "[" .. table.concat(parts, ",") .. "]"
    end
    for k, v in pairs(value) do parts[#parts + 1] = json.encode(tostring(k)) .. ":" .. json.encode(v) end
    table.sort(parts)
    return "{" .. table.concat(parts, ",") .. "}"
  elseif value == nil then
    return "null"
  end
  error("a " .. kind .. " isn't json", 0)
end

-- what the game knows ------------------------------------------------------------------------------------------------

local G = { clock = 0, scene = "", entered = 0, events = {}, timers = {}, errors = {}, logs = {}, toasts = {}, popups = {},
  asked = {}, played = {}, shared = {}, settings = {}, buttons = {}, shortcuts = {}, sockets = {}, requests = {},
  canvases = {}, made = 0, spinning = 0, pausing = true, fields = {}, coroutines = 0, sounds = {}, decoded = {}, heard = {} }

local function fault(err)
  err = tostring(err) .. "\n" .. debug.traceback("", 2)
  G.errors[#G.errors + 1] = err
  return err
end

local function run(fn, ...) return xpcall(fn, fault, ...) end

-- as a button's function does: it may wait
local function flow(fn, ...)
  local co = coroutine.create(fn)
  local ok, err = coroutine.resume(co, ...)
  if not ok then fault(debug.traceback(co, err)) end
end

local function waited(start)
  local co = coroutine.running()
  local early, came
  start(function(...)
    if coroutine.status(co) == "suspended" then
      local ok, err = coroutine.resume(co, ...)
      if not ok then fault(debug.traceback(co, err)) end
    else
      early, came = table.pack(...), true
    end
  end)
  if came then return table.unpack(early, 1, early.n) end
  return coroutine.yield()
end

local function emit(event, ...)
  for _, fn in ipairs(G.events[event] or {}) do fn(...) end
end

-- the objects of the screen ------------------------------------------------------------------------------------------

-- an object is a table, `raw` below, which a mod holds by three faces like Unity's: its transform (where it is, what's
-- under it), its component (what it draws) and its GameObject
local Face = { __metatable = false }
local PARTS = { transform = "anchoredPosition sizeDelta localScale localEulerAngles rect parent SetAsLastSibling GetComponent name",
  gameObject = "SetActive AddComponent GetComponent activeInHierarchy name", component = "" }
for which, list in pairs(PARTS) do
  PARTS[which] = {}
  for key in list:gmatch("%a+") do PARTS[which][key] = true end
end
local DEFAULTS = { raycastTarget = false, enabled = true, supportRichText = true }

local function face(raw, which)
  raw.faces[which] = raw.faces[which] or setmetatable({ raw = raw, which = which }, Face)
  return raw.faces[which]
end

local Added -- the same for what a piece was given besides
local function object(value)
  local meta = type(value) == "table" and debug.getmetatable(value)
  return meta and (meta == Face or meta == Added)
end

-- what a piece is put in: the transform of an object alive
local function under(t, name)
  if not object(t) then error(name .. " has no parent", 0) end
  local raw, which = rawget(t, "raw"), rawget(t, "which")
  if which ~= "transform" then error(("%s goes in a transform, not a %s"):format(name, which), 0) end
  if not raw.alive then error(("%s goes in %s, which was destroyed"):format(name, raw.name), 0) end
  return raw
end

local function node(kind, name, parent, pos, size, pivot)
  local raw = { kind = kind, name = name, parent = parent, pos = pos or { 0, 0 }, size = size or { 0, 0 },
    pivot = pivot or { 0, 0 }, children = {}, props = {}, faces = {}, added = {}, scale = { 1, 1 }, turn = 0, alive = true }
  if kind ~= "clip" and kind ~= "sound" and kind ~= "texture" then G.made = G.made + 1 end -- only what's drawn
  if parent then parent.children[#parent.children + 1] = raw end
  return raw
end

local function vector(v) return { x = v[1], y = v[2] } end
local function pair(v) return { v[1] or v.x or error("not a vector", 3), v[2] or v.y or error("not a vector", 3) } end

local function part(t, key)
  local raw, which = rawget(t, "raw"), rawget(t, "which")
  if not raw.alive then error(("%s of %s, which was destroyed"):format(key, raw.name), 3) end
  for each, keys in pairs(PARTS) do
    if keys[key] and not PARTS[which][key] then
      error(("%s is of %s's %s, not of its %s"):format(key, raw.name, each, which), 3)
    end
  end
  return raw, which
end

local LOUD = {} -- the methods of an AudioSource, below
-- what a piece can be given besides what it draws, with what each has: a shape cutting what's under it, or a group's light
local ADDED = { Mask = { enabled = true, showMaskGraphic = true }, RectMask2D = { enabled = true }, CanvasGroup = { alpha = 1, blocksRaycasts = true } }
Added = { __metatable = false, __index = function(t, key)
  local value = rawget(t, "has")[key]
  if value == nil then error(("the fake game has no %s on a %s"):format(tostring(key), rawget(t, "class")), 2) end
  return value
end, __newindex = function(t, key, value)
  if type(rawget(t, "has")[key]) ~= type(value) then error(("a %s's %s isn't a %s"):format(rawget(t, "class"), tostring(key), type(value)), 2) end
  if not rawget(t, "raw").alive then error("its piece was destroyed", 2) end
  rawget(t, "has")[key] = value
end }

local METHODS = {
  GetComponent = function(t, class)
    local raw = part(t, "GetComponent")
    if class == "CanvasGroup" and raw.added.CanvasGroup then return raw.added.CanvasGroup end
    if class ~= "Canvas" or not raw.props.sortingOrder then error(("%s has no %s"):format(raw.name, tostring(class)), 2) end
    return face(raw, "component")
  end,
  SetActive = function(t, on) part(t, "SetActive").hidden = not on end,
  AddComponent = function(t, class)
    local raw = part(t, "AddComponent")
    if class == "AudioSource" then return face(LOUD.new(raw.name, raw), "component") end
    if not ADDED[class] then error("the fake game adds no " .. tostring(class), 2) end
    if raw.added[class] then error(("%s has a %s already"):format(raw.name, class), 2) end
    if class == "Mask" and raw.kind == "group" then error("a Mask cuts to a graphic, a group has none", 2) end
    local has = {}
    for key, value in pairs(ADDED[class]) do has[key] = value end
    raw.added[class] = setmetatable({ raw = raw, class = class, has = has }, Added)
    return raw.added[class]
  end,
  SetAsLastSibling = function(t)
    local raw = part(t, "SetAsLastSibling")
    local siblings = raw.parent.children
    for i, each in ipairs(siblings) do
      if each == raw then
        table.insert(siblings, table.remove(siblings, i))
        break
      end
    end
  end,
}

-- a sound's clip is a raw with a length in seconds, its source one with when it began
function LOUD.new(name, parent)
  local raw = node("sound", name, parent)
  raw.props.volume = 1
  G.sounds[#G.sounds + 1] = raw
  return raw
end
function LOUD.Play(t)
  local raw = part(t, "Play")
  if not raw.props.clip then error("nothing to play", 2) end
  raw.began, raw.length = G.clock, rawget(raw.props.clip, "raw").length
end
function LOUD.PlayOneShot(t, clip, loud)
  local raw = part(t, "PlayOneShot")
  if not object(clip) or rawget(clip, "raw").kind ~= "clip" then error("not a clip", 2) end
  G.heard[#G.heard + 1] = { name = rawget(clip, "raw").name, loud = loud or 1, at = G.clock }
  -- its source is playing for as long
  if not LOUD.isPlaying(raw) then raw.began, raw.length = G.clock, 0 end
  raw.length = math.max(raw.length, G.clock - raw.began + (rawget(clip, "raw").length or 0))
end
function LOUD.Stop(t) part(t, "Stop").began = nil end
function LOUD.isPlaying(raw) return raw.began ~= nil and G.clock - raw.began < raw.length end
function LOUD.time(raw) return LOUD.isPlaying(raw) and options.sound ~= "stuck" and G.clock - raw.began or 0 end

function Face.__index(t, key)
  local raw, which = part(t, key)
  if raw.kind == "sound" and which == "component" then
    if key == "Play" or key == "Stop" or key == "PlayOneShot" then return LOUD[key] end
    if key == "isPlaying" or key == "time" then return LOUD[key](raw) end
  end
  if raw.kind == "clip" and key == "SetData" then
    return function(_, samples, offset) raw.length = (#samples - offset) / raw.channels / raw.rate end
  end
  if key == "activeInHierarchy" then return raw.showing() end
  if key == "transform" or key == "gameObject" then return face(raw, key) end
  if METHODS[key] then return METHODS[key] end
  if key == "name" then return raw.name end
  if key == "parent" then return face(raw.parent, "transform") end
  if key == "anchoredPosition" then return vector(raw.pos) end
  if key == "sizeDelta" then return vector(raw.size) end
  if key == "localScale" then return vector(raw.scale) end
  if key == "localEulerAngles" then return { x = 0, y = 0, z = raw.turn } end
  if key == "rect" then return { m_Width = raw.size[1], m_Height = raw.size[2], m_XMin = 0, m_YMin = 0 } end
  if which == "component" then
    if key == "preferredWidth" then return host.measure(raw.props.text or "", raw.props.fontSize) end
    if raw.props[key] ~= nil then return raw.props[key] end
    if DEFAULTS[key] ~= nil then return DEFAULTS[key] end
  end
  error(("the fake game has no %s on %s's %s"):format(tostring(key), raw.name, which), 2)
end

function Face.__newindex(t, key, value)
  local raw, which = part(t, key)
  if key == "anchoredPosition" then
    raw.pos = pair(value)
  elseif key == "sizeDelta" then
    raw.size = pair(value)
  elseif key == "localScale" then
    raw.scale = pair(value)
  elseif key == "localEulerAngles" then
    if raw.children[1] then error("the fake game only turns what holds nothing", 2) end
    raw.turn = value[3]
  elseif which ~= "component" then
    error(("the fake game has no %s on %s's %s"):format(tostring(key), raw.name, which), 2)
  else
    if key == "text" and type(value) ~= "string" then error("a text takes a string, not " .. type(value), 2) end
    if key == "color" and (type(value) ~= "table" or #value < 3) then error("not a colour", 2) end
    raw.props[key] = value
  end
end

local function alive(t) return object(t) and rawget(t, "raw").alive end

local function remove(raw)
  if not raw.alive then return end
  for _, child in ipairs({ table.unpack(raw.children) }) do remove(child) end
  local siblings = raw.parent and raw.parent.children or G.canvases
  for i, each in ipairs(siblings) do
    if each == raw then
      table.remove(siblings, i)
      break
    end
  end
  raw.alive = false
end

local function destroy(t)
  if t == nil then return end
  if rawget(t, "which") ~= "gameObject" then error("destroy its gameObject", 0) end
  remove(rawget(t, "raw"))
end

-- the bottom left corner of an object on screen, in units, and how much it's scaled each way
local function corner(raw)
  local x, y, wide, high = 0, 0, 1, 1
  if raw.parent then x, y, wide, high = corner(raw.parent) end
  local up = raw.top and raw.parent.size[2] or 0 -- anchored to its parent's top
  local across, tall = wide * raw.scale[1], high * raw.scale[2]
  return x + wide * raw.pos[1] - across * raw.pivot[1] * raw.size[1], y + high * (up + raw.pos[2]) - tall * raw.pivot[2] * raw.size[2], across, tall
end

-- the shape cutting a piece's children, when it has one
local function cuts(raw)
  local mask, rect = raw.added.Mask, raw.added.RectMask2D
  if mask and mask.enabled and raw.props.enabled ~= false then return true, true end
  return rect and rect.enabled, false
end

-- between the mod and the core, as Phigros++'s wall.lua: a mod's table goes in as a plain copy, the core's comes out as
-- a copy, or to read only when it has functions. a function converts what it takes and gives -------------------------

local inside, outside = setmetatable({}, { __mode = "k" }), setmetatable({}, { __mode = "k" })
local into, out

local function each(convert, ...)
  local values = table.pack(...)
  for i = 1, values.n do values[i] = convert(values[i]) end
  return table.unpack(values, 1, values.n)
end

local function copied(value, convert, back, seen)
  seen = seen or {}
  if not seen[value] then
    local t = {}
    seen[value], back[t] = t, value
    for k, v in next, value do t[convert(k, seen)] = convert(v, seen) end
  end
  return seen[value]
end

function into(value, seen)
  local kind = type(value)
  if kind == "thread" then error("a coroutine isn't for the core", 0) end
  if kind ~= "function" and kind ~= "table" or object(value) then return value end
  if inside[value] then return inside[value] end
  if kind == "table" then return copied(value, into, outside, seen) end
  local function fn(...)
    local function keep(ok, ...)
      if ok then return ... end
    end
    return keep(run(function(...) return each(into, value(each(out, ...))) end, ...))
  end
  inside[value], outside[fn] = fn, value
  return fn
end

local VIEW = { __metatable = false, __newindex = function() error("it's to read only", 2) end }

function out(value, seen)
  local kind = type(value)
  if kind ~= "function" and kind ~= "table" or object(value) then return value end
  if outside[value] then return outside[value] end
  if kind == "function" then
    local function guard(...)
      local function settled(ok, ...)
        if not ok then error(..., 0) end
        return ...
      end
      return settled(pcall(function(...) return each(out, value(each(into, ...))) end, ...))
    end
    outside[value] = guard
    return guard
  end
  for _, v in next, value do
    if type(v) == "function" then
      local view = setmetatable({}, VIEW)
      inside[view], outside[value] = value, view
      return view
    end
  end
  return copied(value, out, {}, seen)
end

function VIEW.__index(view, key) return out(inside[view][key]) end
function VIEW.__len(view) return #inside[view] end
function VIEW.__pairs(view)
  local value, key, found = inside[view], nil, nil
  return function()
    key, found = next(value, key)
    return key, out(found)
  end
end

-- phigrospp.ui -------------------------------------------------------------------------------------------------------

local kit = { danger = { 0.9, 0.27, 0.33, 1 } }
local C = { white = { 1, 1, 1, 1 }, dim = { 1, 1, 1, 0.5 }, faint = { 1, 1, 1, 0.08 }, dark = { 0.02, 0.13, 0.17, 1 },
  gold = { 1, 0.82, 0.3, 1 }, green = { 0.6, 0.92, 0.55, 1 }, red = { 1, 0.5, 0.5, 1 }, EZ = { 0.29, 0.66, 0.29, 1 },
  HD = { 0.23, 0.47, 0.75, 1 }, IN = { 0.77, 0.23, 0.2, 1 }, AT = { 0.29, 0.29, 0.32, 1 }, SP = { 0.45, 0.45, 0.45, 1 } }
kit.colours = C

local function needs(what, value, kind)
  if type(value) ~= kind then error(("%s takes a %s, not a %s"):format(what, kind, type(value)), 0) end
end

function kit.colour(hex)
  local colour = { 0, 0, 0, 1 }
  for i = 2, #hex, 2 do colour[i // 2] = tonumber(hex:sub(i, i + 1), 16) / 255 end
  return colour
end
function kit.slide(start, seconds)
  local f = math.min(1, (G.clock - start) / (seconds or 0.3))
  return f * f * (3 - 2 * f)
end
function kit.icon(name)
  needs("ui.icon", name, "string")
  if not name:find("^<svg") and not host.icon(name) then error("no icon is named " .. name, 0) end
  -- the game reads an arc's numbers one by one, svg lets its two flags stick to the number after them
  for numbers in name:find("^<svg") and name:gmatch("[aA]([%d%s.-]+)") or function() end do
    local count = 0
    for _ in numbers:gmatch("[-+]?%d*%.?%d+") do count = count + 1 end
    if count % 7 ~= 0 then error("an arc of the icon needs its flags apart: " .. numbers, 0) end
  end
  return "icon:" .. name
end
function kit.menuFont() return "menu" end
function kit.scoreFont()
  if G.scene ~= "Level" then error("the score's font is only there in a song", 0) end
  return "score"
end

function kit.place(parent, name, kind, pos, size, pivot)
  return face(node(kind, name, under(parent, name), pos, size, pivot or { 0, 0.5 }), "component")
end
function kit.group(parent, name) return kit.place(parent, name, "group", nil, nil, { 0, 0 }).transform end
function kit.rect(parent, name, pos, size, colour, pivot)
  local n = kit.place(parent, name, "rect", pos, size, pivot)
  n.color = colour
  return n
end
function kit.text(parent, name, font, pos, size, fontSize, alignment, pivot)
  local n = kit.place(parent, name, "text", pos, size, pivot)
  n.font, n.fontSize, n.alignment, n.color, n.text = font, math.floor(fontSize), alignment, C.white, ""
  return n
end
function kit.bar(parent, name, pos, size, colour)
  local n = kit.place(parent, name, "bar", pos, size, { 0, 1 })
  n.color = colour
  return n
end
function kit.fit(view, texture)
  local raw, picture = rawget(view, "raw"), rawget(texture, "raw")
  local by = math.min(raw.size[1] / picture.shape[1], raw.size[2] / picture.shape[2])
  raw.size, raw.picture = { picture.shape[1] * by, picture.shape[2] * by }, picture.name
end
function kit.video(parent, name, pos, size, path, poster, pivot)
  if options.clip == "bad" then error("no video here", 0) end
  if not path:find("^mod/") or not host.file(path:sub(5)) then error("no file " .. path, 0) end
  local n = kit.place(parent, name, "RawImage", pos, size, pivot)
  n.color = { 1, 1, 1, poster and 1 or 0.08 }
  if poster then kit.fit(n, poster) end
  rawget(n, "raw").film = { path = path:sub(5), from = G.clock + 0.2 }
  return n
end
function kit.cover(parent, name, pos, size, id, level, sharp)
  needs("ui.cover's song", id, "string")
  local n = kit.bar(parent, name, pos, size, C.dark)
  local raw = rawget(n, "raw")
  raw.kind, raw.cover, raw.level, raw.sharp = "cover", id, level, sharp
  n.gameObject:AddComponent("Mask")
  return n
end
function kit.avatar(parent, name, pos, size, key)
  local n = kit.rect(parent, name, pos, { size, size }, C.white)
  local raw = rawget(n, "raw")
  raw.kind, raw.avatar = "avatar", key
  return n
end
function kit.spinner(parent, name, pos, size, colour)
  local n = kit.rect(parent, name, pos, { size, size }, colour or C.white, { 0.5, 0.5 })
  n.sprite = "icon:loader-circle"
  return n
end
function kit.tappable(shape, fn)
  needs("ui.tappable's function", fn, "function")
  shape.raycastTarget = true
  rawget(shape, "raw").tap = fn
end
function kit.player(parent, name, font, pos, size, player, ink, above)
  ink = ink or C.white
  kit.avatar(parent, name .. "-avatar", pos, size, player.avatar)
  local left = pos[1] + size * 1.375
  local function text(x, high, value)
    local t = kit.text(parent, name .. "-text", font, { x, pos[2] }, { 0, 0 }, high, 3)
    t.text, t.color = value, ink
    return x + t.preferredWidth
  end
  local right = text(left, size * 0.625, player.name)
  return text(right + size * 0.15, size * 0.47, ("#%04d"):format(player.number)) - pos[1]
end
function kit.list(parent, name, pos, size, width)
  local view = kit.rect(parent, name, pos, size, { 0, 0, 0, 0 }, { 0, 0 })
  local raw = rawget(view, "raw")
  view.gameObject:AddComponent("RectMask2D")
  local content = node("group", "Content", raw)
  local rows = node("group", "Rows", content, width and { (size[1] - width) / 2 + size[2] / 2 * SLOPE, -PAD })
  content.top = true
  return { transform = view.transform, content = face(content, "transform"), rows = face(rows, "transform"), width = width }
end
function kit.rows(parent, name, font, pos, size, o)
  local width, high, step = o.width, o.height, o.height + BETWEEN
  local list = kit.list(parent, name, pos, size, width)
  local centre = size[2] / 2 - PAD
  if not o.items then
    kit.spinner(list.rows, name .. "-spinner", { width / 2 - centre * SLOPE, -centre }, 96)
  else
    for i, item in ipairs(o.items) do
      local down = (i - 1) * step
      local shape = kit.bar(list.rows, name .. "-row", { -down * SLOPE, -down }, { width, high }, C.faint)
      o.row(shape.transform, item, width, shape)
      if o.tap then kit.tappable(shape, function() o.tap(item) end) end
    end
    if #o.items == 0 then
      local t = kit.text(list.rows, name .. "-text", font, { width / 2 - centre * SLOPE, -centre }, { 0, 0 }, 44, 4,
        { 0.5, 0.5 })
      t.text, t.color = o.empty, C.dim
    end
  end
  return { transform = list.transform, reload = function() end }
end
function kit.field(parent, name, font, pos, size, o)
  local area = kit.rect(parent, name, pos, size, { 1, 1, 1, 0.1 })
  local raw = rawget(area, "raw")
  raw.field, raw.value = o, o.value or ""
  local shown = kit.text(area.transform, "Text", font, { 24, size[2] / 2 }, { size[1] - 48, size[2] }, o.size or 28, 3)
  shown.text = raw.value ~= "" and raw.value or o.hint
  raw.shown = shown
  return area
end

function kit.overlay(name, order)
  -- in the phone's own pixels, only a screen's canvas is scaled
  local canvas = node("overlay", name, nil, { 0, 0 }, { host.width() * options.pixels / HEIGHT, options.pixels })
  canvas.props.sortingOrder = order
  G.canvases[#G.canvases + 1] = canvas
  return face(canvas, "gameObject")
end
function kit.screen(name, order)
  local canvas = kit.overlay(name, order)
  rawget(canvas, "raw").kind, rawget(canvas, "raw").size = "canvas", { host.width(), HEIGHT }
  return canvas.transform, host.width()
end
function kit.panel(canvas, name, closed, shade)
  local raw = node("panel", name, under(canvas, name), { 0, 0 }, { host.width(), HEIGHT })
  local root = face(raw, "transform")
  local dark = kit.rect(root, name .. "-shade", { 0, 0 }, { host.width(), HEIGHT }, { 0, 0, 0, shade or 0.85 }, { 0, 0 })
  dark.raycastTarget = true
  local p = { transform = root }
  local group = root.gameObject:AddComponent("CanvasGroup")
  if options.slides then -- as engine.lua's slidePanel, which runs before the mods' own frames
    local start = G.clock
    raw.slide = function()
      local f = kit.slide(start, 0.35)
      if raw.shown == 1 then return end
      raw.shown = f
      group.alpha, root.anchoredPosition = f, { 160 * (1 - f), 0 }
    end
    raw.slide()
  end
  G.panels = { raw }
  function p.close()
    remove(raw)
    if closed then closed() end
  end
  return p
end

function kit.shortcut(icon, fn)
  if G.scene ~= "ChapterSelector" then error("a shortcut is for the chapter screen", 0) end
  G.shortcuts[#G.shortcuts + 1] = { icon = kit.icon(icon), fn = fn }
end

local views = {}
function G.covered()
  for _, V in ipairs(views) do
    if V.shown() then return true end
  end
  return false
end

function kit.view(name)
  local V = { height = HEIGHT, left = 60, top = HEIGHT - 66 }
  local canvas, panel, parts, showing
  function V.text(parent, pos, size, value, colour, alignment, pivot, box)
    needs("a view's text", value, "string")
    local t = kit.text(parent, name .. "-text", "menu", pos, { box or 0, box and size * 1.5 or 0 }, size, alignment or 3, pivot)
    t.text, t.color, t.supportRichText = value, colour or C.white, false
    if box then
      while t.preferredWidth > box and #value > 0 do
        value = value:sub(1, utf8.offset(value, -1) - 1)
        t.text = value:gsub("%s+$", "") .. "..."
      end
    end
    return t
  end
  function V.icon(parent, pos, size, icon, colour)
    local image = kit.rect(parent, name .. "-icon", pos, { size, size }, colour or C.white)
    image.sprite = kit.icon(icon)
    return image
  end
  V.tappable = kit.tappable
  function V.plate(parent, pos, size, colour, fontSize, label, ink)
    local shape = kit.bar(parent, name .. "-plate", pos, size, colour)
    V.text(shape.transform, { (size[1] - size[2] * SLOPE) / 2, size[2] / 2 }, fontSize, label, ink, 4, { 0.5, 0.5 })
    return shape
  end
  function V.action(parent, pos, size, label, fn, lit)
    local shape = V.plate(parent, pos, { size, 76 }, lit or C.faint, 32, label, lit and C.dark or fn and C.white or C.dim)
    if fn then V.tappable(shape, fn) end
    return shape
  end
  function V.player(parent, pos, size, player, ink, above)
    return kit.player(parent, name .. "-player", "menu", pos, size, player, ink, above)
  end
  function V.field(parent, pos, size, o) return kit.field(parent, name .. "-field", "menu", pos, size, o) end
  function V.rows(root, o)
    local bottom = o.bottom or 30
    o.width = o.width or math.floor(V.width * 0.7)
    return kit.rows(root, name .. "-rows", "menu", { 0, bottom }, { V.width, V.top - 84 - bottom }, o)
  end
  function V.back(root, fn)
    V.tappable(kit.rect(root, name .. "-back", { 20, V.top }, { 130, 110 }, { 0, 0, 0, 0 }), fn)
    V.icon(root, { 37, V.top }, 56, "arrow-left")
  end
  function V.part(part, key, draw)
    local p = parts[part]
    if p and p.key == key then return end
    if p then destroy(p.root.gameObject) end
    local root = kit.group(panel.transform, ("%s-%s"):format(name, part))
    parts[part] = { key = key, root = root }
    draw(root)
  end
  function V.hide()
    if panel and alive(panel.transform) then panel.close() end
    panel = nil
  end
  function V.show(screen)
    if panel and (showing ~= screen or not alive(panel.transform)) then V.hide() end
    if panel then return end
    -- a view turns the song list off, which the loading screen waits for
    if G.scene == "SongSelector" and G.clock - G.entered < 2.2 then error("the game would never end loading under this screen", 0) end
    if G.scene ~= "SongSelector" and G.scene ~= "ChapterSelector" then error("a view is for the menus, not " .. G.scene, 0) end
    if not alive(canvas) then canvas, V.width = kit.screen(name, 32000) end
    panel = kit.panel(canvas, name, nil, 0.93)
    showing, parts = screen, {}
  end
  function V.shown() return panel and alive(panel.transform) and showing or nil end
  views[#views + 1] = V
  return V
end

-- a popup waits for a menu when it isn't asked for from a coroutine
local function popup(o, answered)
  G.popups[#G.popups + 1] = { options = o, answered = answered, node = node("popup", "popup") }
end
function kit.confirm(o)
  needs("ui.confirm's title", o.title, "string")
  if not coroutine.isyieldable() then -- on the phone that's the main thread, here one of game.mjs's
    G.asked[#G.asked + 1] = o
    return
  end
  return waited(function(back) popup(o, back) end)
end
function kit.close(...)
  local top = table.remove(G.popups)
  if top then top.answered(...) end
end

-- the globals of a mod -----------------------------------------------------------------------------------------------

-- a table giving a mod what it's allowed, and an error naming what it isn't
local function window(what, names, from)
  local known = {}
  for _, name in ipairs(names) do known[name] = true end
  return setmetatable({}, {
    __index = function(_, key)
      if from[key] ~= nil then
        if not known[key] then error(("%s.%s isn't for mods"):format(what, key), 2) end
        return from[key]
      end
      if key == "dialog" then return nil end -- none is open
      if known[key] then error(("the fake game has no %s.%s yet"):format(what, key), 2) end
      error(("%s.%s doesn't exist, or not for mods"):format(what, tostring(key)), 2)
    end,
    __newindex = function(_, key) error(("%s.%s isn't a mod's to change"):format(what, key), 2) end,
  })
end

local function reaches(what)
  local found = allowed.classes[what]
  if not found then error(("CS.%s doesn't exist, or not for mods"):format(what), 3) end
end

local function classes()
  -- an array of the game's: from 0, and nothing it hasn't
  local function array(values)
    return setmetatable({}, { __len = function() return #values end, __index = function(_, i) return values[i + 1] end })
  end
  local function object(from)
    return setmetatable({}, { __index = function(_, key)
      if from[key] == nil and key ~= "clip" then error("the fake game has no " .. key .. " there", 2) end
      return from[key]
    end, __newindex = function() error("only to be read", 2) end })
  end
  local UE = {
    Object = { Destroy = destroy, FindObjectOfType = function(class)
      -- the song list with the screen it shows as a song starts
      if class == "SongSelector" then return G.scene == class and { startAnimation = G.starting } or nil end
      return class
    end, FindObjectsOfType = function(class)
      if class ~= "AudioSource" then error("the fake game finds no " .. tostring(class), 2) end
      local list = {}
      for _, raw in ipairs(G.sounds) do
        if raw.alive then list[#list + 1] = face(raw, "component") end
      end
      return array(list)
    end, DontDestroyOnLoad = function(t)
      if rawget(t, "which") ~= "gameObject" then error("keep its gameObject", 0) end
      local raw = rawget(t, "raw")
      if raw.parent then error("only what's at the top of a scene is kept", 0) end
      raw.kept = true
      if raw.props.sortingOrder then raw.props.sortingOrder = 0 end -- unity forgets it as it moves the canvas
    end },
    Canvas = "Canvas", AudioSource = "AudioSource", CanvasGroup = "CanvasGroup",
    AudioClip = { Create = function(name, frames, channels, rate, stream)
      if math.type(frames) ~= "integer" or frames < 1 or stream ~= false then error("not a clip", 2) end
      local raw = node("clip", name)
      raw.channels, raw.rate = channels, rate
      return face(raw, "component")
    end },
    Screen = { height = options.pixels, width = host.width() * options.pixels / HEIGHT },
  }
  local function space(prefix, from)
    return setmetatable({}, { __index = function(_, key)
      if from[key] == nil then error(("the fake game has no CS.%s%s"):format(prefix, key), 2) end
      if key ~= "UI" and key ~= "Video" and key ~= "SceneManagement" then reaches(prefix .. key) end
      return from[key]
    end })
  end
  if options.gone then UE[options.gone], UE.Object[options.gone] = nil, nil end
  local shapes = { Mask = "Mask", RectMask2D = "RectMask2D", RawImage = "RawImage" }
  if options.gone then shapes[options.gone] = nil end
  UE.UI = space("UnityEngine.UI.", shapes)
  local videos = options.videos
  if videos then
    UE.Video = space("UnityEngine.Video.", { VideoClip = "VideoClip", VideoPlayer = "VideoPlayer" })
    UE.SceneManagement = space("UnityEngine.SceneManagement.", { SceneManager = object({ sceneCountInBuildSettings = videos.scenes }) })
    UE.Resources = { FindObjectsOfTypeAll = function(type)
      local list = {}
      if type.of == "VideoClip" then
        for i, v in ipairs(videos.clips) do list[i] = object(v) end
      elseif type.of == "VideoPlayer" then
        for i, v in ipairs(videos.players) do
          list[i] = object({ gameObject = object({ name = v.name }), clip = v.clip and object({ name = v.clip }), isPlaying = v.playing })
        end
      else
        error("the fake game finds none of that", 0)
      end
      return array(list)
    end }
  end
  local unity = space("UnityEngine.", UE)
  local top = space("", { SettingItemsManager = { InverseSlope = SLOPE }, SongSelector = "SongSelector",
    ChapterSelector = "ChapterSelector" })
  return setmetatable({}, { __index = function(_, key) return key == "UnityEngine" and unity or top[key] end })
end

local function timer(seconds, fn, period)
  needs("a timer", seconds, "number")
  local t = { at = G.clock + seconds, fn = fn, period = period }
  G.timers[#G.timers + 1] = t
  return function() t.dead = true end
end

local function data(path)
  if path:sub(1, 5) ~= "data/" or path:find("%.%.") then error(path .. " isn't the mod's", 0) end
  return path
end

local function reachable(url, scheme)
  local name = url:match("^" .. scheme .. "://([%w.-]+)/")
  if not name or not options.granted[name] then
    error(("%s isn't %s://<a host its mod.json asks for>/..."):format(url, scheme), 0)
  end
  return url
end

local FILLED = 0.5 -- seconds after its scene starts

-- everything goes with its scene, an open popup too, unanswered
local function clear()
  for _, canvas in ipairs({ table.unpack(G.canvases) }) do
    if not canvas.kept then remove(canvas) end
  end
  if G.music then remove(G.music) end
  G.music, G.shortcuts, G.popups = nil, {}, {}
end

local function leave(to)
  local was = G.song
  G.song, G.stats, G.pausing = nil, nil, true
  if was then emit("leave") end
  clear()
  G.over = nil
  G.scene, G.entered = to or "SongSelector", G.clock
  if options.music and (G.scene == "SongSelector" or G.scene == "ChapterSelector") then
    G.music = LOUD.new("music")
    G.music.props.volume, G.music.began, G.music.length = options.music, G.clock, math.huge
  end
  emit("scene", G.scene)
end

local function globals()
  local env = {}
  local P, U = {}, {}
  for key, value in pairs(kit) do U[key] = out(value) end
  local api = {
    on = function(event, fn)
      if event == "me" then error("mods aren't told who plays", 0) end
      G.events[event] = G.events[event] or {}
      table.insert(G.events[event], fn)
    end,
    after = function(seconds, fn) return timer(seconds, fn) end,
    every = function(seconds, fn) return timer(seconds, fn, seconds) end,
    now = function() return G.clock end,
    scene = function() return G.scene end,
    toast = function(message, o)
      G.toasts[#G.toasts + 1] = tostring(message)
      return function() end
    end,
    playing = function() return G.song end,
    stats = function() return G.stats end,
    rks = function() return options.rks end,
    appearance = function() return { avatar = options.avatar or "", background = "" } end,
    songs = function() return options.songs end,
    records = function() return options.records or {} end,
    song = function(id)
      for _, s in ipairs(options.songs) do
        if s.id == id then return s end
      end
    end,
    category = function() end,
    setting = function(label, default, o)
      if G.settings[label] or G.buttons[label] then error("a label is a mod's once: " .. label, 2) end
      local box = { value = default }
      if options.settings and options.settings[label] ~= nil then box.value = options.settings[label] end
      G.settings[label] = box
      return function(value)
        if value ~= nil then box.value = value end
        return box.value
      end
    end,
    button = function(label, fn, o)
      if G.settings[label] or G.buttons[label] then error("a label is a mod's once: " .. label, 2) end
      G.buttons[label] = fn
    end,
  }
  P.tag = function() return options.tag end
  P.unlocked = function(id, level)
    local s = api.song(id)
    if not s or not s.charts[level] then return nil end
    return not (options.locked and options.locked[id .. " " .. level])
  end
  P.share = function(text)
    needs("share", text, "string")
    G.shared[#G.shared + 1] = text
  end
  P.selected = function()
    if G.scene == "SongSelector" and G.clock - G.entered >= FILLED then return options.songs[1].id, "IN" end
  end
  P.platform = "android"
  P.version = "1.13.1"
  P.system = function() return "Android 14" end
  P.play = function(id, level, mods, seed)
    local s = api.song(id)
    if not s or not s.charts[level] then error("no song has this id and difficulty", 0) end
    G.played[#G.played + 1] = { id = id, level = level, mods = mods or 0 }
    if G.song then leave("SongSelector") end
    -- a song of the open list starts from it, any other loads its list first
    G.loading = { level = G.scene == "SongSelector" and options.listed, at = G.clock + options.loading / 2, song = { id = id, name = s.name, difficulty = level, level = "15", composer = s.composer,
      mirror = false, notes = options.notes or 1000 } }
  end
  P.pausing = function(on)
    if on ~= nil then G.pausing = on end
    return G.pausing
  end
  P.leave = function(to) leave(to) end
  P.asset = function(made) return made end
  -- on a thread of its own, which takes a moment. a tenth of a second is ten samples here
  P.decode = function(path)
    if not path:find("^mod/") or not host.file(path:sub(5)) then error("no file " .. path, 0) end
    G.decoded[#G.decoded + 1] = path
    local done = G.clock + 0.3
    return { poll = function()
      if G.clock < done then return nil end
      if options.sound == "bad" then error("it isn't audio", 0) end
      local samples = {}
      for i = 1, 530 do samples[i] = 0.5 end
      return samples, 1, 100
    end, cancel = function() end }
  end
  P.root = "data"
  P.dir = function() return "mod/" end
  P.write = function(path, bytes) options.files[data(path)] = bytes end
  -- a picture's bytes are only its name here
  P.texture = function(bytes)
    local raw = node("texture", bytes:match("^bytes of (.+)$") or error("not a picture", 0))
    if options.clip == "none" then error("the picture can't be read", 0) end
    raw.shape = { 1600, 720 }
    return face(raw, "component")
  end
  P.read = function(path)
    if path:find("^mod/") then return host.file(path:sub(5)) and "bytes of " .. path:sub(5) or error("no file " .. path, 0) end
    return options.files[data(path)] or error("no file " .. path, 0)
  end
  P.exists = function(path) return options.files[data(path)] ~= nil end
  P.remove = function(path) options.files[data(path)] = nil end
  P.fetch = function(method, url, body, done, timeout)
    reachable(url, "https")
    G.requests[#G.requests + 1] = done or error("the fake game's fetch takes a done", 0)
    host.request(#G.requests, method, url, body or "")
  end
  P.socket = function(url, handlers)
    reachable(url, "wss")
    local s = { handlers = handlers, open = false, queue = {} }
    G.sockets[#G.sockets + 1] = s
    local id = #G.sockets
    host.connect(id, url)
    return {
      send = function(text)
        needs("a socket's send", text, "string")
        if s.closed then return end
        if s.open then host.send(id, text) else s.queue[#s.queue + 1] = text end
      end,
      close = function()
        s.closed = true
        host.hang(id)
      end,
    }
  end
  P.wait = function(start) return waited(start) end
  for key, value in pairs(P) do P[key] = out(value) end
  P.json = json
  P.ui = window("phigrospp.ui", allowed.ui, setmetatable(U, { __index = function(_, key)
    if key == "dialog" and #G.popups > 0 then return face(G.popups[#G.popups].node, "gameObject") end
  end }))

  local lua = { _VERSION = _VERSION, _G = env, math = math, table = table, utf8 = utf8, coroutine = setmetatable({
      running = function() return coroutine.running(), not coroutine.isyieldable() end }, { __index = coroutine }),
    string = window("string", allowed.string, string), debug = { traceback = debug.traceback },
    os = window("os", allowed.os, { clock = os.clock, date = function(f, t) return os.date(f, t or math.floor(options.epoch + G.clock)) end,
      difftime = os.difftime, time = function() return math.floor(options.epoch + G.clock) end }),
    CS = classes(), il2cpp = { alive = alive, typeof = function(class) return { of = class } end, class = function(name)
      reaches(name)
      if name == options.cut then error("no class " .. name, 0) end
      return { name = name }
    end, describe = function(class)
      return class.name .. "\n  UnityEngine.Video.VideoPlayer player @0x20\n  static System.Boolean done @0x0\n  Play() -> System.Void"
        .. "\nUnityEngine.MonoBehaviour\n  System.IntPtr m_CachedPtr @0x10\n  Play(System.Int32 n) -> System.Void"
    end }, phigrospp = window("phigrospp", allowed.phigrospp, P),
    setmetatable = function(t, meta)
      if meta and rawget(meta, "__gc") then error("mods have no __gc", 2) end
      return setmetatable(t, meta)
    end,
    getmetatable = function(value)
      if type(value) ~= "table" then error("getmetatable is for tables", 2) end
      return getmetatable(value)
    end, collectgarbage = function() return collectgarbage("count") end,
    print = function(...)
      local parts = table.pack(...)
      for i = 1, parts.n do parts[i] = tostring(parts[i]) end
      G.logs[#G.logs + 1] = table.concat(parts, "\t")
    end }
  for _, name in ipairs(allowed.lua) do
    if lua[name] == nil then lua[name] = _G[name] end
  end
  lua.HOST, lua.skin = nil, nil
  local loaded = {}
  function lua.require(module)
    if loaded[module] == nil then
      local file = module:gsub("%.", "/")
      local source, name = host.file(file .. ".lua"), file .. ".lua"
      if not source then source, name = host.file(file .. "/init.lua"), file .. "/init.lua" end
      if not source then error(("the mod has no %s.lua"):format(module), 2) end
      local result = assert(load(source, "@mod/" .. name, "t", env))(module, name)
      loaded[module] = result == nil or result
    end
    return loaded[module]
  end
  for key, value in pairs(api) do lua[key] = out(value) end
  return setmetatable(env, { __index = function(_, key)
    if lua[key] ~= nil then return lua[key] end
    error(("the global %s doesn't exist, or not for mods"):format(tostring(key)), 2)
  end })
end

-- what game.mjs asks --------------------------------------------------------------------------------------------------

local bridge = {}

function bridge.start(o)
  options, allowed = o.options, o.allowed
  options.files = options.files or {}
  if options.broken then kit[options.broken] = function() error("ui." .. options.broken .. " is broken", 0) end end
  local starting = node("group", "StartAnimation")
  function starting.showing() return G.loading ~= nil and G.loading.level ~= nil and not options.reduced end
  G.starting = face(starting, "gameObject")
  local env = globals()
  G.env = env
  run(assert(load(host.file("init.lua"), "@mod/init.lua", "t", env)))
end

local function visible(visit)
  local function walk(raw)
    if raw.hidden then return end
    if raw.props.enabled ~= false then visit(raw) end
    for _, child in ipairs(raw.children) do walk(child) end
  end
  local list = { table.unpack(G.canvases) }
  table.sort(list, function(a, b) return a.props.sortingOrder < b.props.sortingOrder end)
  for _, canvas in ipairs(list) do walk(canvas) end
end

-- a frame of the game
function bridge.frame(o)
  G.clock = G.clock + o.seconds
  if G.loading and G.clock >= G.loading.at then
    local next = G.loading
    if next.level and G.covered() then error("the song list is off under the mod's screen: the song never starts", 0) end
    if not next.level then
      leave("SongSelector")
      if G.loading == next then next.level, next.at = true, G.clock + options.loading / 2 end
    else
      clear()
      G.loading, G.scene = nil, "Level"
      emit("scene", "Level")
      G.song, G.pausing = next.song, true
      G.stats = { score = 0, accuracy = 100, combo = 0, maxcombo = 0, fc = true, ap = true, perfect = 0, good = 0, bad = 0,
        miss = 0, early = 0, late = 0 }
      emit("song", G.song)
    end
  end
  if G.over and G.clock >= G.over then leave("LevelOver") end
  if G.asked[1] and #G.popups == 0 and (G.scene == "ChapterSelector" or G.scene == "SongSelector") then
    local o = table.remove(G.asked, 1)
    flow(function()
      local yes, text = kit.confirm(o)
      if o.done then o.done(yes, text) end
    end)
  end
  for _, raw in ipairs(G.panels or {}) do
    if raw.alive and raw.slide then raw.slide() end
  end
  for i = 1, #G.timers do
    local t = G.timers[i]
    if not t.dead and G.clock >= t.at then
      if t.period then t.at = math.max(t.at + t.period, G.clock) else t.dead = true end
      run(t.fn)
    end
  end
  for i = #G.timers, 1, -1 do
    if G.timers[i].dead then table.remove(G.timers, i) end
  end
  emit("update")
end

function bridge.emit(o) emit(o.event, table.unpack(o.args or {})) end
function bridge.scene(o) leave(o.name) end

function bridge.heard(o)
  local s = G.sockets[o.id]
  if s.closed then return end
  if o.what == "open" then
    s.open = true
    run(s.handlers.open or function() end)
    for _, text in ipairs(s.queue) do host.send(o.id, text) end
    s.queue = {}
  elseif o.what == "message" then
    run(s.handlers.message or function() end, o.text, false)
  else
    s.closed = true
    run(s.handlers.close or function() end)
  end
end

function bridge.sleep(o) options.epoch = options.epoch + o.seconds end

function bridge.forgive() G.errors, G.logs = {}, {} end

function bridge.unlock(o) options.locked[o.chart] = nil end

function bridge.answered(o) run(G.requests[o.id], o.status, o.body) end

function bridge.stats(o)
  for key, value in pairs(o) do G.stats[key] = value end
end

function bridge.finish()
  emit("finish", G.stats)
  G.over = G.clock + 1 -- its last note, then the result's screen
end

function bridge.popup()
  local top = G.popups[#G.popups]
  if not top then return nil end
  local o = top.options
  local done, message
  if o.progress then done, message = o.progress() end
  return { title = o.title, message = message or o.message, progress = done, yes = o.yes == nil and "OK" or o.yes, no = o.no == nil and "Cancel" or o.no,
    input = o.input, value = o.value, danger = o.danger, count = #G.popups }
end

function bridge.answer(o)
  local top = table.remove(G.popups) or error("no popup is open", 0)
  top.answered(o.yes, o.text)
end

function bridge.button(o) flow(G.buttons[o.label] or error("no button is named " .. o.label, 0)) end
function bridge.setting(o) G.settings[o.label].value = o.value end

-- every text on screen, with what they're made of when asked
function bridge.texts()
  local found = json.list()
  visible(function(raw)
    if raw.kind == "text" and raw.props.text ~= "" then found[#found + 1] = raw.props.text end
  end)
  return found
end

-- how much of a piece's light its groups leave, and what cuts it
local function through(raw)
  local light, clips = 1, json.list()
  local above = raw.parent
  while above do
    local cut, slant = cuts(above)
    if cut then
      local x, y, wide, high = corner(above)
      table.insert(clips, 1, { x = x, y = y, w = wide * above.size[1], h = high * above.size[2], slant = slant and above.kind ~= "rect" })
    end
    above = above.parent
  end
  above = raw
  while above do
    if above.added.CanvasGroup then light = light * above.added.CanvasGroup.alpha end
    above = above.parent
  end
  return light, clips
end

function bridge.scan()
  local found = json.list()
  visible(function(raw)
    local x, y, wide, high = corner(raw)
    local p, mask = raw.props, raw.added.Mask
    local light, clips = through(raw)
    if mask and mask.enabled and not mask.showMaskGraphic then light = 0 end
    found[#found + 1] = { kind = raw.kind, name = raw.name, x = x, y = y, w = wide * raw.size[1], h = high * raw.size[2], pivot = raw.pivot,
      text = p.text, size = p.fontSize and high * p.fontSize, align = p.alignment, colour = p.color, icon = p.sprite, cover = raw.cover,
      picture = raw.picture, film = raw.film and raw.film.path, playing = raw.film and options.clip == "ready" and G.clock >= raw.film.from and G.clock - raw.film.from or nil,
      avatar = raw.avatar, font = p.font, tap = raw.tap ~= nil, parent = raw.parent and raw.parent.name, alpha = light, turn = raw.turn,
      clips = clips, order = p.sortingOrder, box = raw.kind == "text" and raw.size[1] or nil }
  end)
  return found
end

-- a finger lands on the rectangle of a piece, whatever is drawn in it: a slanted one hangs out of its own. what cuts it
-- only lets through the fingers in its own rectangle, and a group may let them all by
local function touched(x, y)
  local hit
  local function on(raw)
    local left, low, wide, high = corner(raw)
    return x >= left and x <= left + wide * raw.size[1] and y >= low and y <= low + high * raw.size[2]
  end
  visible(function(raw)
    if not raw.props.raycastTarget or not on(raw) then return end
    local above = raw
    while above do
      local group = above.added.CanvasGroup
      if group and not group.blocksRaycasts or above ~= raw and cuts(above) and not on(above) then return end
      above = above.parent
    end
    hit = raw
  end)
  if not hit or not hit.tap then return false end
  flow(hit.tap)
  return true
end

-- a tap in the middle of what's labelled: a text, an icon or a piece's name. it goes to what's tappable there and was
-- made last, as on the phone
function bridge.tap(o)
  if #G.popups > 0 then error("a popup is over the screen", 0) end
  local at, count = nil, 0
  visible(function(raw)
    local p = raw.props
    if raw.kind == "text" and p.text == o.label or p.sprite == "icon:" .. o.label or raw.name == o.label then
      count = count + 1
      if count == (o.nth or 1) then
        local x, y, across, tall = corner(raw)
        local wide = raw.kind == "text" and raw.size[1] == 0 and host.measure(p.text, p.fontSize) or 0
        local side = p.alignment and p.alignment % 3 or 0 -- left, centre, right
        at = { x + across * (raw.size[1] / 2 + wide * (0.5 - side / 2)), y + tall * raw.size[2] / 2 }
      end
    end
  end)
  if not at then
    -- the chapter screen's icons are under the mod's screens, by the class lucide gives its icons
    for _, each in ipairs(#G.canvases == 0 and G.shortcuts or {}) do
      if each.icon == "icon:" .. o.label or each.icon:find("lucide-" .. o.label .. '"', 1, true) then
        flow(each.fn)
        return true
      end
    end
    error(("nothing on screen is %q"):format(o.label), 0)
  end
  return touched(at[1], at[2])
end

function bridge.touch(o) return touched(o.x, o.y) end

function bridge.type(o)
  local found
  visible(function(raw) if raw.field and raw.field.hint == o.hint then found = raw end end)
  if not found then error("no text box says " .. o.hint, 0) end
  local text = o.text
  if found.field.limit then text = text:sub(1, (utf8.offset(text, found.field.limit + 1) or #text + 1) - 1) end
  found.value, found.shown.text = text, text ~= "" and text or found.field.hint
  if found.field.done then flow(found.field.done, text) end
end

function bridge.lua(o)
  local fn = assert(load(o.code, "@test", "t", setmetatable({}, { __index = G.env })))
  return { value = fn() }
end

function bridge.state()
  local sounds = json.list()
  for _, raw in ipairs(G.sounds) do
    if raw.alive then
      sounds[#sounds + 1] = { name = raw.name, volume = raw.props.volume, playing = LOUD.isPlaying(raw), time = LOUD.time(raw) }
    end
  end
  return { sounds = sounds, heard = json.list(G.heard), decoded = json.list(G.decoded), clock = G.clock, scene = G.scene, played = json.list(G.played), toasts = json.list(G.toasts), shared = json.list(G.shared),
    made = G.made, errors = json.list(G.errors), logs = json.list(G.logs), pausing = G.pausing, song = G.song, files = options.files,
    loading = G.loading ~= nil }
end

function CALL(name, text) return json.encode(bridge[name](json.decode(text))) end
