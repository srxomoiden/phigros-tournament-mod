-- the scores of both over the match's song, on the left where the game's multiplayer has its room's, and how far ahead
-- the player is in the whole match
local log, match, text = require("log"), require("match"), require("text")
local ui = phigrospp.ui

local TOP, STEP, SIZE = 656, 44, 28 -- of a screen 1080 high
local LONGEST = 16 -- characters of a name
local OWN, OTHER = { 1, 1, 1, 1 }, { 1, 1, 1, 0.6 }

local shown = setting("Show the opponent's score", true, { category = "1v1", hint = "Left of the song, with your totals" })

local lines -- { first, second, label, lead } over the song
local hidden = false -- by the pause menu, which blurs the game's own texts and not these

local function cut(name)
  if utf8.len(name) <= LONGEST then return name end
  return name:sub(1, utf8.offset(name, LONGEST + 1) - 1) .. "..."
end

local function show()
  local u = CS.UnityEngine.Screen.height / 1080 -- an overlay is in the phone's pixels
  local canvas, font = ui.overlay("phigros-1v1-scores", 32000).transform, ui.scoreFont()
  lines = {}
  for i, y in ipairs({ TOP, TOP - STEP, TOP - 94, TOP - 94 }) do
    lines[i] = ui.text(canvas, "phigros-1v1-score", font, { 36 * u, y * u }, { 0, 0 }, SIZE * u, 3)
    lines[i].supportRichText = false
    lines[i].enabled = not hidden
  end
end

local function say(line, value, colour)
  if line.text ~= value then line.text = value end
  line.color = colour
end

local function update()
  if lines and not il2cpp.alive(lines[1]) then lines = nil end -- gone with its scene
  if not match.on() then return end
  if not lines then
    if not shown() then return end
    show()
  end
  local s = match.state
  local me, them = s.you, 3 - s.you
  local round = s.rounds[s.round]
  local mine = match.mine or { accuracy = 0, score = 0 }
  local theirs = round.plays[them] or match.theirs
  local left = s.status[them] == "left"

  local ahead = left or not theirs or mine.accuracy > theirs.accuracy
    or mine.accuracy == theirs.accuracy and mine.score >= theirs.score
  local function row(who, place, play)
    local how = who == them and left and "left" or play and ("%s  %s"):format(text.accuracy(play.accuracy), text.score(play.score)) or "..."
    say(lines[place], ("%d  %s  %s"):format(place, how, cut(s.players[who].name)), who == me and OWN or OTHER)
  end
  row(me, ahead and 1 or 2, mine)
  row(them, ahead and 2 or 1, theirs)

  if left or not theirs then
    say(lines[3], "", OWN)
    return say(lines[4], "", OWN)
  end
  local lead = mine.accuracy - theirs.accuracy
  if not round.tiebreak then
    -- the totals already have what's played to its end
    local function before(who) return s.totals[who] - (round.plays[who] and round.plays[who].accuracy or 0) end
    lead = lead + before(me) - before(them)
  end
  say(lines[3], round.tiebreak and "Tiebreak" or "Total", OWN)
  lines[4].transform.anchoredPosition = { lines[3].transform.anchoredPosition.x + lines[3].preferredWidth + lines[3].fontSize * 0.5,
    lines[3].transform.anchoredPosition.y }
  local value = text.lead(lead)
  local sign = value:sub(1, 1)
  say(lines[4], value, sign == "+" and ui.colours.green or sign == "-" and ui.colours.red or OWN)
end

every(0.5, log.guard(update))

local function hide(on)
  hidden = on
  for _, line in ipairs(lines and il2cpp.alive(lines[1]) and lines or {}) do line.enabled = not on end
end
on("pause", log.guard(function() hide(true) end))
on("resume", log.guard(function() hide(false) end))
on("song", function() hidden = false end)
