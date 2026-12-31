-- what's behind the picks and bans: a grid of frosted glass whose edges light up wave after wave. a clip that loops while
-- no edge is lit, or its still picture until it plays, where it can't and with less motion. docs/giao-dien/chuyen-dong/nen.js
-- draws both
local log, motion = require("log"), require("motion")
local ui, UE = phigrospp.ui, CS.UnityEngine

local NAME = "phigros-1v1-lights"
local WIDE, HIGH = 1600, 720 -- of the clip and the picture
local BEFORE, BRIGHTENS = 0.1, 0.6 -- how long before the board opens it gets brighter, and for how long
local EARLY = 0.6 -- how long before that the clip is asked for, as it takes a moment to be ready

local lights = {}
local picture -- nothing until it's read, false when it can't be

local function still()
  if picture == nil then
    local ok, made = pcall(function() return phigrospp.texture(phigrospp.read(phigrospp.dir() .. "lights.jpg")) end)
    if not ok then log("no lights: %s", made) end
    picture = ok and made or false
  end
  return picture
end

-- over the whole screen under what's drawn after it, once for as long as the screen is there. dimmed until `opens`, when
-- the board opens under the coin flip
function lights.draw(V, opens)
  V.part("lights", "", function(root)
    if not still() then return end
    local high = math.max(1080, V.width * HIGH / WIDE)
    local size = { high * WIDE / HIGH, high }
    local pos = { (V.width - size[1]) / 2, 540 }
    local under = ui.group(root, NAME) -- the dark goes over what's in it
    local view = ui.place(under, NAME, UE.UI.RawImage, pos, size)
    ui.fit(view, picture)
    if motion.still() then return end
    motion.at(view, opens and opens - EARLY or motion.time(), function()
      local ok, why = pcall(ui.video, under, NAME, pos, size, phigrospp.dir() .. "lights.mp4", picture)
      if not ok then return log("no lights: %s", why) end
      UE.Object.Destroy(view.gameObject)
    end)
    if not opens then return end
    local dark = ui.rect(root, "phigros-1v1-dimmed", { 0, 0 }, { V.width, 1080 }, { 0, 0, 0, 0.6 }, { 0, 0 })
    motion.run(dark, opens - BEFORE, BRIGHTENS, function(k, done)
      dark.color = { 0, 0, 0, 0.6 * (1 - k) }
      if done then UE.Object.Destroy(dark.gameObject) end
    end, motion.both)
  end)
end

return lights
