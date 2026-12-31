-- a scene over the mod's screens, on its way from one to the next: three bars sweep the old one away, then it's drawn over
-- the new one, which opens under it as the scene's pieces fly to their places there. a tap anywhere goes straight to that
-- times are seconds from its start
local log, motion, moves, sound = require("log"), require("motion"), require("moves"), require("sound")
local ui, UE = phigrospp.ui, CS.UnityEngine
local at = require("screens.parts").at

local COVER = 0.36 -- when the bars hide the old screen
local ORDER = 32100 -- over the screens, under the countdown

-- o = { name = of its pieces, fly = when they leave for their places, opens = when the new screen opens under them, last = when
-- it's all over, draw(V, root, state, stage) }
return function(o)
  local stage = { name = o.name }
  local canvas, started

  function stage.on() return canvas ~= nil end

  function stage.stop()
    if canvas and il2cpp.alive(canvas) then UE.Object.Destroy(canvas.gameObject) end
    canvas, started = nil, nil
  end

  -- whether the old screen is still to be seen
  function stage.holding() return canvas ~= nil and motion.time() < started + COVER end

  -- a second of it on motion's clock
  function stage.at(seconds) return started + seconds end

  function stage.opens() return canvas and started + o.opens or nil end

  -- draws what goes to its place on the new screen: from and to are where its left end and middle are, scale how much
  -- smaller it is there
  function stage.fly(root, from, to, scale, last, draw)
    local outer, inner = moves.hinge(root, from[1], from[2])
    draw(inner)
    motion.run(outer, started + o.fly, last, function(k)
      local size = 1 + (scale - 1) * k
      outer.localScale = { size, size, 1 }
      outer.anchoredPosition = at(from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k)
    end, motion.both)
  end

  -- how wide a text is
  function stage.measure(V, root, size, value, width)
    local text = V.text(root, at(0, 0), size, value, nil, 3, nil, width)
    local wide = text.preferredWidth
    text.enabled = false
    UE.Object.Destroy(text.gameObject)
    return wide
  end

  -- a line growing from the middle of the screen, then going. gives what changes its colour
  function stage.line(V, root, y, from, last, gone, going)
    local shape = ui.bar(root, o.name .. "-line", at(V.width / 2, y), { 1, 6 }, { 1, 1, 1, 0 })
    local ink = { 1, 1, 1 }
    local function grow(k)
      shape.transform.sizeDelta, shape.transform.anchoredPosition = { math.max(1, 1120 * k), 6 }, at(V.width / 2 - 560 * k, y)
      shape.color = { ink[1], ink[2], ink[3], k > 0 and 0.6 or 0 }
    end
    motion.run(shape, started + from, last, grow, motion.out5)
    motion.at(shape, started + gone, function()
      motion.run(shape, started + gone, going, function(k) grow(1 - k) end, motion.both)
    end)
    return function(colour)
      ink = colour
      shape.color = { ink[1], ink[2], ink[3], 0.9 }
    end
  end

  local try = log.guard(function(V, state)
    local root = canvas
    local taps = ui.rect(root, o.name .. "-taps", { 0, 0 }, { V.width, 1080 }, { 0, 0, 0, 0 }, { 0, 0 })
    V.tappable(taps, function() motion.skip(started + o.fly) end)
    motion.at(taps, started + o.fly, function() UE.Object.Destroy(taps.gameObject) end)
    motion.at(root, started + COVER, function() o.draw(V, root, state, stage) end)
    moves.sweep(root, V.width, started)
    sound.at(root, started, "sweep")
    motion.at(root, started + o.last, stage.stop)
    return true
  end)

  function stage.start(V, state)
    stage.stop()
    if motion.still() then return end
    started, canvas = motion.time(), ui.screen(o.name, ORDER)
    if not try(V, state) then stage.stop() end
  end

  return stage
end
