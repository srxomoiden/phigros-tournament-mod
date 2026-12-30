-- between two songs: how the match stands and what's next. it also waits for the other's play, and judges one left
local ask, parts, text = require("ask"), require("screens.parts"), require("text")
local C = phigrospp.ui.colours
local at = parts.at

local SETTLE = 30000 -- ms

local between = {}
local asked -- the song a question was asked for
local under, live, sum -- the text with the clock in it, the other's accuracy and total while they play

local function best(card)
  for _, r in ipairs(records()) do
    if r.id == card.id and r.difficulty == card.level then return r.accuracy end
  end
end

-- the other left the song: 0% for them, or the song again. the server takes the second when nothing's chosen in time
local function judge(match)
  local s = match.state
  if s.phase ~= "settling" or s.status[s.you] ~= "done" or s.status[3 - s.you] ~= "left" or asked == parts.moment(s) then return end
  asked = parts.moment(s)
  local name = s.players[3 - s.you].name
  local title = parts.name_of(s.cards[s.rounds[s.round].card])
  local function message(left)
    return ("They didn't finish %s. Play it again together, or count it as 0%% for them?\nIt is played again if you choose nothing in %s."):format(
      title, text.clock(left))
  end
  ask({ title = ("%s left the song"):format(name), yes = "Count 0%", no = "Play again", danger = true, message = message(SETTLE),
    progress = function()
      local left = match.left() or 0
      return left / SETTLE, message(left)
    end }, function(yes) match.settle(not yes) end, function()
    local now = match.state
    return now ~= nil and now.phase == "settling" and parts.moment(now) == parts.moment(s)
  end)
end

local function heading(s)
  return s.rounds[s.round].tiebreak and "Tiebreak" or ("Song %d of %d"):format(s.round, s.songs)
end

local function started(s)
  for _, round in ipairs(s.rounds) do
    if round.plays[1] and round.plays[2] then return true end
  end
  return false
end

-- who leads, in a sentence. soon: before a song, not after this player's
local function lead(s, soon)
  local mine, theirs = parts.sides(s)
  if s.rounds[s.round].tiebreak then return "Your totals are level, this song decides." end
  if not soon then return "The totals count once this song is over." end
  if not started(s) then return "The highest total accuracy wins." end
  local ours, others = s.totals[mine], s.totals[theirs]
  local when = s.round == s.songs and " before the last song." or "."
  local far = text.lead(ours, others):gsub("^[+-]", "")
  if far == "0.00%" then return "You're level" .. when end
  return ("You %s by %s%s"):format(ours > others and "lead" or "trail", far, when)
end

-- what's waited for: a line, another whose clock runs when it has a %s, and whether there's a button to be ready
local function status(s, counting)
  if counting then return counting == "both" and "You're both ready" or "Starting now", "" end
  local me, other = s.players[s.you], s.players[3 - s.you]
  local name = other.name:gsub("%%", "%%%%") -- in the second line, which has the clock put in later
  if s.phase == "ready" then
    local ready = other.ready and ("%s is ready"):format(other.name) or ("%s isn't ready yet"):format(other.name)
    if not other.here then return ("Waiting for %s to come back"):format(other.name), "They have 2 minutes", "ready" end
    return ready, s.left and "Starts by itself in %s" or "Connecting again...", "ready"
  elseif s.status[s.you] == "left" then
    if s.phase == "playing" then return "You left the song", ("%s picks what it counts for once they're done"):format(name) end
    return "You left the song", ("%s picks: play it again, or 0%%%% for you. %%s"):format(name)
  elseif s.phase == "settling" then
    return ("%s left the song"):format(other.name), "Played again in %s"
  end
  return other.here and ("%s is still playing"):format(other.name) or ("%s lost the connection"):format(other.name),
    s.left and "Their result has %s to come" or "Their result comes at its end"
end

function between.draw(V, ctx)
  local match = ctx.match
  local s = match.state
  local mine, theirs = parts.sides(s)
  local current = s.cards[s.rounds[s.round].card]
  local wide = V.width - 940
  local waiting = s.phase == "playing" and s.status[mine] == "done"
  local counting = match.counting()
  local soon = s.phase == "ready" or counting

  V.part("top", heading(s), function(root) parts.top(V, root, heading(s), ctx.leave) end)
  parts.line(V, match)

  -- the same before a song and as it's counted down to, or its covers would be read again
  local key = soon and { "soon", s.round } or { s.phase, s.round, s.attempt, s.status[1], s.status[2] }
  for i, round in ipairs(s.rounds) do
    key[#key + 1] = i .. tostring(round.plays[1] and round.plays[1].accuracy) .. tostring(round.plays[2] and round.plays[2].accuracy)
  end
  local short = #s.rounds <= 3
  V.part("songs", table.concat(key, " "), function(root)
    live = nil
    local box = { x = 110, y = 216, width = wide, height = short and 468 or 560, step = 156, art = 230, size = 38, colour = C.faint, lit = true }
    parts.songs(V, root, s, box, function(_, i)
      if i ~= s.round then return end
      if soon then return "Up next" end
      return waiting and "..." or "Left"
    end)
    live = waiting and box.live or nil

    local y = short and 700 or 792
    local x, half = 110, (wide - 40) / 2
    local a, b = text.pair(s.totals[mine], s.totals[theirs])
    if not started(s) then a, b = "-", "-" end
    parts.bar(root, x, y, wide, 108, { 1, 1, 1, 0.1 })
    local ahead = s.totals[mine] - s.totals[theirs]
    if a == b or not soon then ahead = 0 end
    if ahead ~= 0 then parts.bar(root, ahead > 0 and x or x + half + 10, y, ahead > 0 and half or wide - half - 10, 108, C.white) end
    for i, value in ipairs({ a, b }) do
      local lit = i == 1 and ahead > 0 or i == 2 and ahead < 0
      local ink = lit and parts.BLACK or C.white
      local left, right = i == 1 and x + 18 or x + half + 32, i == 1 and x + half - 40 or x + wide - 50
      local total = V.text(root, at(right, y + 54), 52, value, ink, 5, { 1, 0.5 })
      sum = i == 2 and total or nil
      V.text(root, at(left, y + 54), 34, s.players[i == 1 and mine or theirs].name, lit and ink or C.dim, 3, nil, right - math.max(210, total.preferredWidth) - 20 - left)
    end
    V.text(root, at(80, y + (short and 160 or 142)), 30, lead(s, soon), C.dim)
  end)

  V.part("song", current.id .. current.level, function(root)
    local x = V.width - 740
    local title, by = parts.name_of(current)
    parts.cover(root, x + parts.lean(348), 150, 660 - parts.lean(348), 348, current, true)
    V.text(root, at(x, 546), 44, title, C.white, 3, nil, 660)
    V.text(root, at(x, 596), 28, by, C.dim, 3, nil, 660)
    parts.level(V, root, x + 15, 630, 170, 56, current)
    local accuracy = best(current)
    V.text(root, at(x + 220, 658), 28, accuracy and ("Your best %s"):format(text.accuracy(accuracy)) or "You haven't played it yet", C.dim)
  end)

  local line, clock, button = status(s, counting)
  V.part("foot", ("%s\n%s\n%s"):format(line, clock, button and s.players[mine].ready), function(root)
    local right = button and V.width - 430 or V.width - 80
    local room = right - (short and 100 or 720) -- beside who leads
    V.text(root, at(right, 954), 30, line, C.white, 5, { 1, 0.5 }, room)
    under = { text = V.text(root, at(right - 8, 996), 28, "", C.dim, 5, { 1, 0.5 }), says = clock }
    if button then parts.ready(V, root, match, s.players[mine].ready, true) end
  end)
  between.frame(V, ctx)
  judge(match)
end

function between.frame(_, ctx)
  local match = ctx.match
  local says = under.says:format(text.clock(match.left() or 0))
  if says ~= under.shown then under.text.text, under.shown = says, says end
  if live and match.theirs then
    local s, theirs = match.state, match.theirs.accuracy
    local now = text.accuracy(theirs)
    if live.text ~= now then live.text, sum.text = now, text.accuracy(s.totals[3 - s.you] + theirs) end
  end
end

return between
