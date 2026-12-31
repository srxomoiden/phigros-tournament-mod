-- the countdown to a song: 3, 2, 1 on a heartbeat over whatever is on screen, which gets darker with each beat. the song
-- is asked for once it's black, so nobody sees the game change scenes, and the black goes as its loading screen shows.
-- nothing drawn or played here is needed for the song to start: all of it may fail, on a phone or a version nobody tried
local log = require("log")
local ui, UE = phigrospp.ui, CS.UnityEngine

local NAME = "phigros-1v1-start"
local SOUND = "sounds/heartbeat.ogg"
local BEATS = { 0.5, 1.7, 2.9, 4.1 } -- when its beats are, in seconds
local BEAT, AGAIN = 1.2, 0.26 -- between two of them, and between a beat's two thumps
-- the light each beat takes, and in how long
local STEPS = { { 0.42, 0.8 }, { 0.22, 0.8 }, { 0.18, 0.8 }, { 0.18, 0.45 } }
local BLACK = BEATS[4] + STEPS[4][2]
local SHOW, BACK = 0.75, 0.3 -- how long the black takes to go: for the song, and when there won't be one
local STUCK = 8 -- how long it stays when nothing shows that the game got there
local APART = 0.5 -- how far the sound may be from the clock and still be followed
local ORDER = 32700 -- over the mod's screens (32000), under the toasts (32766) and the popups
local RINGS = { { 900, 0 }, { 680, AGAIN } } -- how wide they get, from FROM, and how long after the beat

local FROM, GROWS = 330, 0.8

local start = {}
local clip, asked -- the heartbeat, whether its file was read
-- the countdown going on: { go = starts the song, begun and wall = when it began by the game's clock and the phone's,
-- t = the seconds of it shown, dark = 0 to 1, black = whether a frame was all black, went = when go was called, leaving
-- and over = since when and in how long the black goes, back = whether it's to the menu there was, from = how dark it was,
-- and what it's made of: root, shade, number, plate, middle, rings, sound, loud = how loud the music was }
local run
local music = {} -- the menus' sources turned down, with how loud each was

local function part(t, from, to) return math.max(0, math.min(1, (t - from) / (to - from))) end
local function ease(f, power) return 1 - (1 - f) ^ power end

-- what it's made of -------------------------------------------------------------------------------------------------------

-- a slanted outline FROM to `wide` units wide: made at its widest and scaled, since the slant of a bar is made with it
local function ring(root, middle, wide, wait)
  local high = wide * 0.78
  local lean = high * CS.SettingItemsManager.InverseSlope
  local left, top = (lean - wide) / 2, high / 2
  local group = ui.group(root, NAME .. "-ring")
  group.anchoredPosition = middle
  local made = { group = group, wide = wide, wait = wait, flat = {}, steep = {} }
  for i, at in ipairs({ { left, top }, { left - lean, -top } }) do
    made.flat[i] = ui.bar(group, NAME .. "-line", at, { wide, 1 }, { 1, 1, 1, 0 })
    made.steep[i] = ui.bar(group, NAME .. "-line", { left + (i - 1) * wide, top }, { 1, high }, { 1, 1, 1, 0 })
  end
  return made
end

-- each piece on its own: the black is worth having without the number, the number without the sound
local build = {
  function(c)
    local root, width = ui.screen(NAME, 0)
    c.root, c.middle = root, { width / 2, 560 }
    UE.Object.DontDestroyOnLoad(root.gameObject)
    root:GetComponent(UE.Canvas).sortingOrder = ORDER -- unity forgets the one given before the canvas is kept
  end,
  function(c)
    c.shade = ui.rect(c.root, NAME .. "-shade", { -10, -10 }, { c.middle[1] * 2 + 20, 1100 }, { 0, 0, 0, 0 }, { 0, 0 })
    c.shade.raycastTarget = true
  end,
  function(c)
    local rings = {}
    for i, r in ipairs(RINGS) do rings[i] = ring(c.root, c.middle, r[1], r[2]) end
    c.rings = rings
  end,
  function(c)
    local group = ui.group(c.root, NAME .. "-number")
    group.anchoredPosition = c.middle
    local plate = ui.bar(group, NAME .. "-plate", { -116, 165 }, { 320, 330 }, { 0, 0, 0, 0 })
    local number = ui.text(group, NAME .. "-text", ui.menuFont(), { 0, 5 }, { 0, 0 }, 290, 4, { 0.5, 0.5 })
    c.group, c.plate, c.number = group, plate, number
  end,
  function(c)
    local found, loudest = UE.Object.FindObjectsOfType(UE.AudioSource), nil
    for i = 0, #found - 1 do
      local source = found[i]
      -- not one of the mod's own, which plays as loud as it's told
      if source.isPlaying and not source.gameObject.name:find("^phigros%-1v1") then
        music[#music + 1] = { source = source, volume = source.volume }
        loudest = math.max(loudest or 0, source.volume)
      end
    end
    c.loud = loudest
  end,
  function(c)
    if not clip then return end
    local sound = c.root.gameObject:AddComponent(UE.AudioSource)
    -- who turned the game's music off hears nothing of this either
    sound.playOnAwake, sound.clip, sound.volume = false, clip, c.loud or 1
    sound:Play()
    c.sound = sound
  end,
}
for i, fn in ipairs(build) do build[i] = log.guard(fn) end

local hush = log.guard(function(c)
  local sound = c.sound
  c.sound = nil
  if sound then sound:Stop() end
end)

-- how loud the menus' music is, by how much light is left
local fade = log.guard(function(light)
  for _, m in ipairs(music) do
    if il2cpp.alive(m.source) then m.source.volume = m.volume * light end
  end
end)

-- in a level, whose menu is gone: what's left of its music is as loud as ever for the next one. not what still plays,
-- which the game silenced for the song
local release = log.guard(function()
  local all = music
  music = {}
  for _, m in ipairs(all) do
    if il2cpp.alive(m.source) and not m.source.isPlaying then m.source.volume = m.volume end
  end
end)

local darken = log.guard(function(c)
  if c.shade then c.shade.color = { 0, 0, 0, c.dark } end
end)

local untouch = log.guard(function(c)
  if c.shade then c.shade.raycastTarget = false end
end)

local close = log.guard(function(c)
  run = nil
  if c.back then music = {} end -- all of it is as it was, and the player's to change
  hush(c)
  if c.root then UE.Object.Destroy(c.root.gameObject) end
end)

-- the number and the rings of the beat t is in
local beat = log.guard(function(c)
  local n = 0
  for i = 1, 3 do
    if c.t >= BEATS[i] then n = i end
  end
  local u = n > 0 and c.t - BEATS[n] or 0
  local lit = c.leaving and 0 or n > 0 and part(u, 0, 0.06) * (1 - part(u, BEAT - 0.25, BEAT)) or 0
  if c.number then
    local kick = math.exp(-9 * u) + (u > AGAIN and 0.55 * math.exp(-9 * (u - AGAIN)) or 0)
    local size = 1.45 - 0.45 * ease(part(u, 0, 0.28), 5) + 0.05 * kick
    local says = lit > 0 and tostring(4 - n) or ""
    if c.says ~= says then c.number.text, c.says = says, says end
    c.group.localScale = { size, size, 1 }
    c.number.color, c.plate.color = { 1, 1, 1, lit }, { 0, 0, 0, 0.72 * lit }
  end
  for _, r in ipairs(c.rings or {}) do
    local f = n > 0 and not c.leaving and part(u, r.wait, r.wait + GROWS) or 0
    if f >= 1 then f = 0 end
    local size = (FROM + (r.wide - FROM) * ease(f, 3)) / r.wide
    local line = 8 * (1 - f) / size
    local colour = { 1, 1, 1, f > 0 and 0.75 * (1 - f) or 0 }
    r.group.localScale = { size, size, 1 }
    for i = 1, 2 do
      r.flat[i].transform.sizeDelta = { r.wide, line }
      r.steep[i].transform.sizeDelta = { line, r.wide * 0.78 }
      r.flat[i].color, r.steep[i].color = colour, colour
    end
  end
end)

local function draw(c)
  darken(c)
  -- with the song on its way the music is the game's to end, as it does without a countdown
  if not c.leaving or c.back then fade(1 - c.dark) end
  beat(c)
end

-- when it is ---------------------------------------------------------------------------------------------------------------

-- the seconds since it began. the game's clock may stop while the app is hidden, the phone's only counts whole ones: a
-- second less than it says is never ahead of the time
local function clock(c) return math.max(now() - c.begun, os.time() - c.wall - 1) end

-- where the sound is, so the numbers are on its beats, unless it's stuck or was left behind
local function heard(c, t)
  local ok, playing, at = pcall(function() return c.sound.isPlaying, c.sound.time end)
  if ok and playing and math.abs(at - t) <= APART then return at end
  log("counting without the sound at %.1f s", t)
  hush(c)
  return t
end

-- whether the game's own screen for a song about to load is there. Phigros++ can skip it (Reduce load times)
local function loading()
  if scene() ~= "SongSelector" then return false end
  local ok, shows = pcall(function()
    return UE.Object.FindObjectOfType(CS.SongSelector).startAnimation.activeInHierarchy
  end)
  return ok and shows == true
end

local function leave(c, over, back)
  c.leaving, c.over, c.from, c.back = now(), over, c.dark, back
  untouch(c)
end

on("update", log.guard(function()
  local c = run
  if not c then return end
  if c.leaving then
    local left = 1 - ui.slide(c.leaving, c.over)
    c.dark = c.from * left
    draw(c)
    if left <= 0 then close(c) end
  elseif c.went then
    if loading() then
      log("the loading screen came after %.1f s", clock(c) - c.went)
      leave(c, SHOW)
    elseif clock(c) - c.went >= STUCK then
      log("no loading screen in %d s", STUCK)
      leave(c, SHOW, true)
    end
  elseif c.black then
    c.went = clock(c)
    c.go()
  else
    local t = clock(c)
    if c.sound then t = heard(c, t) end
    c.t = math.max(c.t, t)
    local dark = 0
    for i, step in ipairs(STEPS) do dark = dark + step[1] * ease(part(c.t, BEATS[i], BEATS[i] + step[2]), 3) end
    c.black = c.t >= BLACK
    c.dark = c.black and 1 or math.min(1, dark)
    draw(c)
  end
end))

on("song", log.guard(function()
  if run and not run.went and not run.leaving then return end -- one of the player's own, under the countdown
  if run and not run.leaving then leave(run, SHOW) end
  release()
end))

-- what a match does ----------------------------------------------------------------------------------------------------------

-- reads the heartbeat, once. on a thread of its own, so well before it's needed
function start.prepare()
  if asked then return end
  asked = true
  local ok, job = pcall(phigrospp.decode, phigrospp.dir() .. SOUND)
  if not ok then return log("no heartbeat: %s", job) end
  local stop
  stop = every(0.1, log.guard(function()
    local read, samples, channels, rate = pcall(job.poll, job)
    if read and not samples then return end
    stop()
    if not read then return log("no heartbeat: %s", samples) end
    local made = phigrospp.asset(UE.AudioClip.Create(NAME, #samples // channels, channels, rate, false))
    made:SetData(samples, 0)
    clip = made
  end))
end

-- counts down, then runs go once, with the screen black
function start.count(go)
  if run then close(run) end
  fade(1)
  music = {}
  run = { go = go, begun = now(), wall = os.time(), t = 0, dark = 0 }
  for _, make in ipairs(build) do make(run) end
end

-- whether there's still something to see of it: not from the frame it's all black, the one before the song is asked for
function start.counting() return run ~= nil and not run.black and not run.leaving end

-- there won't be a song: the light comes back
function start.cancel()
  if not run or run.leaving then return end
  hush(run)
  leave(run, BACK, true)
end

return start
