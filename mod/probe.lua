-- what the game's own boss videos look like from a mod, in a text for the player to send: which classes play them, those
-- in memory, and the songs they're for. it only reads, and starts nothing
local log = require("log")
local UE = CS.UnityEngine

local probe = {}

-- what shows the videos, by what Phigros++ lets a mod reach
probe.CLASSES = { "D321UnlockControl", "DFUnlockControl", "DSUnlockControl", "IgalltaUnlock", "RrharilUnlockControl", "RrharilEnterControl",
  "RrharilMissionStart", "RrharilEventLevelStart001Control", "RrharilEventLevelStart100Control", "RrharilEventLevelStart150Control",
  "DesultorySignalsIntroControl", "DesultorySignalsSessionBootStrap", "Phigros2.Chapter9.ExoplanetaryMirageUnlock", "PreviewClipPlayer" }
-- how the ids of their songs may start, or what's in them, once they're lowercase letters and digits
local SONGS = { "^iga", "321", "chaos", "^spas", "^distort", "^exo", "^rrhar", "^desul" }
local LEVELS = { "EZ", "HD", "IN", "AT" }

-- the fields a class has of its own: up to the name of the one it comes from
local function fields(name)
  local lines = { name }
  local first = true
  for line in il2cpp.describe(il2cpp.class(name)):gmatch("[^\n]+") do
    if not first and line:sub(1, 1) ~= " " then break end
    first = false
    local field = line:match("^(  .+) @0x%x+$")
    if field then lines[#lines + 1] = field end
  end
  return table.concat(lines, "\n")
end

-- each of these objects of the game's, those of scenes that aren't open too, as say puts it
local function all(class, say)
  local lines = {}
  local found = UE.Resources.FindObjectsOfTypeAll(il2cpp.typeof(class))
  for i = 0, #found - 1 do
    local ok, said = pcall(say, found[i]) -- one may be half gone
    lines[#lines + 1] = "  " .. (ok and said or "unknown")
  end
  return ("%d\n%s"):format(#lines, table.concat(lines, "\n"))
end

local function levels(song)
  local has = {}
  for _, level in ipairs(LEVELS) do
    if song.charts[level] then has[#has + 1] = level end
  end
  return table.concat(has, " ")
end

local function matching()
  local lines = {}
  for _, song in ipairs(songs()) do
    local id = song.id:lower():gsub("[^%w]", "")
    for _, pattern in ipairs(SONGS) do
      if id:find(pattern) then
        lines[#lines + 1] = ("  %s: %s"):format(song.id, levels(song))
        break
      end
    end
  end
  return ("%d\n%s"):format(#lines, table.concat(lines, "\n"))
end

function probe.report()
  local parts = { log.head() }
  -- a version of the game, or of Phigros++, may not have one of them
  local function add(what, fn)
    local ok, said = pcall(fn)
    parts[#parts + 1] = what .. (ok and said or "not there (" .. tostring(said) .. ")")
  end
  add("On ", function() return ("%s, one of %d scenes"):format(scene(), UE.SceneManagement.SceneManager.sceneCountInBuildSettings) end)
  add("Videos in memory: ", function()
    return all(UE.Video.VideoClip, function(v) return ("%s, %.1f s, %d x %d"):format(v.name, v.length, v.width, v.height) end)
  end)
  add("Video players in memory: ", function()
    return all(UE.Video.VideoPlayer, function(p)
      return p.gameObject.name .. (p.clip and " plays " .. p.clip.name or " has no video") .. (p.isPlaying and ", now" or "")
    end)
  end)
  add("Songs: ", matching)
  for _, name in ipairs(probe.CLASSES) do
    local ok, said = pcall(fields, name)
    parts[#parts + 1] = ok and said or name .. ": not there"
  end
  return table.concat(parts, "\n") .. "\n"
end

function probe.share()
  phigrospp.share(probe.report())
  log("shared what the boss videos look like")
end

return probe
