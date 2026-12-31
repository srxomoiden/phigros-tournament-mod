-- the sounds of the mod's screens: as loud as the game's music, so who turned it off hears none. whatever goes wrong with
-- them the match goes on without
local log, motion = require("log"), require("motion")
local ui, UE = phigrospp.ui, CS.UnityEngine

local NAME = "phigros-1v1-sound"
local NAMES = { "tick", "sweep", "ready", "pick", "ban", "last", "rise", "win", "lose" }
local OURS = "^phigros%-1v1" -- how the mod's own sources are named
local AGAIN = 1 -- seconds before the music's loudness is read again
local LATE = 0.15 -- how long after its time a sound still makes sense

local sound = {}
local clips, asked = {}, false
local source, music, heard -- what plays them in this scene, how loud the music is, when that was read

-- reads the files on a thread of the game's, one after another
local function read(i)
  local name = NAMES[i]
  if not name then return end
  local ok, job = pcall(phigrospp.decode, ("%ssounds/%s.ogg"):format(phigrospp.dir(), name))
  if not ok then
    log("no sound %s: %s", name, job)
    return read(i + 1)
  end
  local stop
  stop = every(0.1, log.guard(function()
    local done, samples, channels, rate = pcall(job.poll, job)
    if done and not samples then return end
    stop()
    if done then
      local clip = phigrospp.asset(UE.AudioClip.Create(name, #samples // channels, channels, rate, false))
      clip:SetData(samples, 0)
      clips[name] = clip
    else
      log("no sound %s: %s", name, samples)
    end
    read(i + 1)
  end))
end

-- well before they're needed. once: they stay until the game closes
function sound.prepare()
  if asked then return end
  asked = true
  log.guard(read)(1)
end

-- the loudest source playing, as loud as can be over a menu without music
local function loudness()
  if heard and now() - heard < AGAIN then return music end
  local found, loudest = UE.Object.FindObjectsOfType(UE.AudioSource), nil
  for i = 0, #found - 1 do
    local each = found[i]
    if each.isPlaying and not each.gameObject.name:find(OURS) then loudest = math.max(loudest or 0, each.volume) end
  end
  music, heard = loudest or 1, now()
  return music
end

sound.play = log.guard(function(name, loud)
  local clip = clips[name]
  if not clip then return end
  loud = (loud or 1) * loudness()
  if loud <= 0 then return end
  if not il2cpp.alive(source) then
    source = ui.overlay(NAME, 0):AddComponent(UE.AudioSource)
    source.playOnAwake = false
  end
  source:PlayOneShot(clip, loud)
end)

-- at a second of motion's clock, unless it was pushed past it
function sound.at(owner, from, name, loud)
  motion.at(owner, from, function(frame) -- by now what the frame drew may have taken longer
    if frame - from <= LATE then sound.play(name, loud) end
  end)
end

return sound
