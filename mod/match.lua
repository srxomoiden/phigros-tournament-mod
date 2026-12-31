-- this player's side of a match. the server says all of it at each change (match.state, as server/src/wire.ts makes it),
-- so nothing here decides anything: it starts the songs, tells how they went, and says again what the server missed
local config, log, net, pool, me, ask = require("config"), require("log"), require("net"), require("pool"), require("me"), require("ask")
local sound, start = require("sound"), require("start")
local json = phigrospp.json

local FILE = phigrospp.root .. "/session.json"
local MENUS = { ChapterSelector = true, SongSelector = true }
-- the phases where only the match's songs are played
local BUSY = { choosing = true, ready = true, playing = true, settling = true }
local AWAY = 30 -- seconds a song may be paused in all, while the app is hidden
-- the ms the server must still give to start a song for there to be a countdown. it gives 20 seconds, the countdown takes 5
local ENOUGH = 15000
local TRIES, RESUMING = 2, 40 -- how many times to connect before giving up on a room entered, or on the last one

local ERRORS = {
  gone = { "This room is closed", "Its match is over, or its host left." },
  full = { "This room is full", "Two players are in it already." },
  version = { "The 1v1 mod needs an update", "Update it from the Mods page, then join again." },
  elsewhere = { "You joined from another device", "This one left the match." },
  bad = { "The 1v1 server closed this connection", "Share the log from the 1v1 settings with whoever made the mod." },
}

local match = {
  state = nil, -- the match as the server last said it
  up = false, -- whether the line to it is up
  entering = nil, -- the code of the room being joined
  closed = false, -- whether the room is gone, its result still on screen
  mine = nil, theirs = nil, -- { accuracy, score } of the song being played
  changed = function() end, -- whoever draws it sets this
}

-- { code, token, player, attempt, play = the result of that attempt }, on file to come back after the game closed
local session
local received -- when the state came
local resuming, multiplayer = false, false -- whether back to an older match, whether in a room of the game's multiplayer
local chosen, told -- the turn answered, the range whose charts were told
-- the song of the match: { attempt, id, level, itself = whether it's time being up that starts it, asked = when it was to
-- start, started, on = it's on screen, result, quit, paused = seconds, since = when it was paused, notes = those judged as
-- last told }
local play
local ending = false -- whether the song on screen was played to its end, which the game still has to save and show
local note -- a toast for the next menu, one doesn't outlive the song

local function say(why) ask({ title = why[1], message = why[2], yes = "OK", no = false }) end

local function save() phigrospp.write(FILE, json.encode(session)) end

local function forget()
  session, resuming = nil, false
  phigrospp.remove(FILE)
end

-- out of the room
local function out(message)
  net.close(message)
  forget()
  match.state, match.up, match.entering, match.closed, match.mine, match.theirs = nil, false, nil, false, nil, nil
  play, chosen, told = nil, nil, nil
  start.cancel()
  match.changed()
end

-- the song ------------------------------------------------------------------------------------------------------------

-- says what the server doesn't know yet of the song, as often as it takes
local function report()
  local s = match.state
  if not play or not s or s.attempt ~= play.attempt or s.phase ~= "playing" and s.phase ~= "settling" then return end
  local mine = s.status[s.you]
  if mine == "done" then return end
  if play.result then
    net.send({ t = "result", attempt = play.attempt, play = play.result })
  elseif play.quit then
    if mine ~= "left" then net.send({ t = "quit", attempt = play.attempt }) end
  elseif play.started and mine ~= "playing" then
    net.send({ t = "started", attempt = play.attempt }) -- also after being taken for gone, on a phone slow to load it
  end
end

local function give(why)
  log("gave up song %d: %s", play.attempt, why)
  play.quit = true
  report()
end

local function leave(why)
  note = why
  -- a level is only left once it runs. the match's next song leaves it by itself
  after(0.5, log.guard(function()
    local waited = play and not play.result and not play.quit
    if playing() and not ending and not waited then phigrospp.leave() end
  end))
end

-- counts: whether there's a countdown first, itself: whether it's the clock that starts it, not the players
local function begin(s, counts, itself)
  local card = s.cards[s.rounds[s.round].card]
  play = { attempt = s.attempt, id = card.id, level = card.level, itself = itself, asked = now(), paused = 0, notes = 0 }
  match.mine, match.theirs = nil, nil
  log("song %d: %s %s%s", s.attempt, card.id, card.level, counts and "" or ", at once")
  local function go() phigrospp.play(card.id, card.level, 0) end
  if counts then return start.count(go) end
  start.cancel()
  go()
end

on("song", log.guard(function(chart)
  ending = false
  local s = match.state
  if play and not play.started and not play.quit and chart.id == play.id and chart.difficulty == play.level then
    play.started, play.on = true, true
    phigrospp.pausing(false) -- the other player waits on this play
    log("started, %d notes, %.1f s after both were ready", chart.notes, now() - play.asked)
    report()
    match.changed()
  elseif s and BUSY[s.phase] then
    log("a song of their own: %s %s", chart.id, chart.difficulty)
    leave("That play doesn't count")
  end
end))

on("finish", log.guard(function(stats)
  ending = true
  if not play or not play.on or play.result or play.quit then return end
  play.result = { perfect = stats.perfect, good = stats.good, bad = stats.bad, miss = stats.miss, score = stats.score }
  match.mine = { accuracy = stats.accuracy, score = stats.score }
  log("finished: %d %d %d %d, %d", stats.perfect, stats.good, stats.bad, stats.miss, stats.score)
  session.attempt, session.play = play.attempt, play.result
  save()
  report()
  match.changed()
end))

on("leave", log.guard(function()
  ending = false
  if not play or not play.on then return end
  play.on = false
  if not play.result and not play.quit then give("left") end
end))

-- by the phone's clock: the game's may stop with it
local function away() return play.paused + (play.since and os.time() - play.since or 0) end

local function limit()
  if not play or not play.on or play.result or play.quit or away() <= AWAY then return end
  give("away")
  leave("You were away for too long: this song counts as left")
end

on("pause", log.guard(function()
  if play and play.on then play.since = play.since or os.time() end
end))

on("resume", log.guard(function()
  if not play or not play.since then return end
  play.paused, play.since = away(), nil
  limit()
end))

every(1, log.guard(limit))

every(0.5, log.guard(function()
  if not play or not play.on or play.result or play.quit then return end
  local s = stats()
  if not s then return end
  match.mine = { accuracy = s.accuracy, score = s.score }
  local notes = s.perfect + s.good + s.bad + s.miss
  if notes == play.notes then return end
  if net.send({ t = "score", attempt = play.attempt, accuracy = s.accuracy, score = s.score, combo = s.combo }) then play.notes = notes end
end))

on("scene", log.guard(function(name)
  if note and MENUS[name] then
    toast(note)
    note = nil
  end
end))

-- what the server says -------------------------------------------------------------------------------------------------

local heard = {}

function heard.welcome(m)
  session.token = m.token
  save()
  match.up, chosen, told = true, nil, nil
  start.prepare()
  sound.prepare()
end

function heard.state(m)
  local before = match.state
  if m.phase == "closed" then
    log("closed")
    if before and before.phase == "over" then
      -- the other left after the result, which stays on screen
      net.close()
      forget()
      match.up, match.closed = false, true
      return match.changed()
    end
    out()
    return say(ERRORS.gone)
  end
  -- all of it is read before anything is kept, so a state that isn't one changes nothing
  local mine, busy = m.status[m.you], BUSY[m.phase]
  if not before or before.phase ~= m.phase or before.round ~= m.round or before.attempt ~= m.attempt then
    log("%s %s, round %d, attempt %d, %s %s", m.code, m.phase, m.round, m.attempt, m.status[1], m.status[2])
  end
  local waited = match.left() -- for the players, as this came
  match.state, received, match.entering, resuming = m, now(), nil, false
  if m.turn ~= chosen then chosen = nil end

  if m.phase == "waiting" then
    local range = m.range[1] .. " " .. m.range[2]
    if not m.players[m.you].told and told ~= range then
      told = range
      net.send({ t = "pool", range = m.range, charts = json.list(pool.charts(m.range[1], m.range[2])) })
    end
  elseif (m.phase == "playing" or m.phase == "settling") and session.play and session.attempt == m.attempt and not play then
    play = { attempt = m.attempt, result = session.play } -- the game closed right after the song
  elseif m.phase == "playing" and not (play and play.attempt == m.attempt) then
    if mine == "starting" then
      -- not when the game was opened again in it, nor over a song of their own: there's no time to lose then
      begin(m, before and m.left and m.left >= ENOUGH and not playing(), waited and waited < 1000)
    else
      play = { attempt = m.attempt, quit = true } -- the game closed during the song
    end
  elseif play and m.phase ~= "playing" and not (m.phase == "settling" and play.attempt == m.attempt) then
    play = nil
    start.cancel()
    if session.play then
      session.attempt, session.play = nil, nil
      save()
    end
  end
  report()
  if m.phase == "settling" and mine == "done" and before and before.phase ~= "settling" and not MENUS[scene()] then
    -- popups are for the menus, and there are 30 seconds to answer the one to come
    toast(("%s left the song. Go back to the song list to choose what it counts for."):format(m.players[3 - m.you].name), 10)
  end
  -- a song of their own, or one the match went on without
  if busy and playing() and not ending and not (play and play.on) and mine ~= "starting" then leave("Your match goes on") end
  match.changed()
end

function heard.score(m)
  local s = match.state
  if s and m.attempt == s.attempt and type(m.accuracy) == "number" and type(m.score) == "number" then
    match.theirs = { accuracy = m.accuracy, score = m.score }
  end
end

function heard.error(m)
  log("refused: %s", tostring(m.code))
  local before, back = match.state, resuming
  if m.code == "gone" and before and before.phase == "over" then return heard.state({ phase = "closed" }) end
  out()
  if m.code == "gone" and back then return toast("Your last 1v1 is over") end
  say(ERRORS[m.code] or ERRORS.bad)
end

local function connect()
  net.open(session.code, {
    hello = function()
      session.player = me.profile() or session.player -- at the start of the game it may not be there yet
      local player = session.player
      return { t = "hello", v = config.protocol, token = session.token, name = player.name, number = player.number,
        avatar = player.avatar, rks = player.rks }
    end,
    message = function(m)
      if heard[m.t] then heard[m.t](m) end
    end,
    down = function(tries)
      if match.up then log("the line is down") end
      match.up = false
      if not match.state and tries >= (resuming and RESUMING or TRIES) then
        if resuming then return net.close() end -- its file stays, for the next time the game opens
        out()
        return say({ net.UNREACHABLE, "Check your connection and try again." })
      end
      match.changed()
    end,
  })
end

-- what the player does --------------------------------------------------------------------------------------------------

-- joins a room, as its host with the token its making gave
function match.enter(code, token)
  if match.entering or match.state and not match.closed then return end
  if multiplayer then
    return say({ "Leave your room first", "A 1v1 can't start its songs while you're in a multiplayer room." })
  end
  me.known(function()
    if match.entering or match.state and not match.closed then return end
    out()
    log("entering %s", code)
    session, match.entering = { code = code, token = token }, code
    match.changed()
    connect()
  end)
end

-- back to the match the game closed during. false when there's none
function match.resume()
  if match.entering or match.state or not phigrospp.exists(FILE) then return false end
  local ok, kept = pcall(json.decode, phigrospp.read(FILE))
  if not ok or type(kept) ~= "table" or type(kept.code) ~= "string" or type(kept.token) ~= "string"
    or type(kept.player) ~= "table" then
    forget()
    return false
  end
  log("back to %s", kept.code)
  session, resuming = kept, true
  connect()
  return true
end

function match.ready(on) net.send({ t = "ready", ready = on }) end
function match.range(from, to) net.send({ t = "range", range = { from, to } }) end
function match.settle(again) net.send({ t = "settle", attempt = match.state.attempt, again = again }) end
function match.rematch() net.send({ t = "rematch" }) end
function match.leave() out({ t = "leave" }) end

-- the card at this place, once a turn
function match.choose(card)
  local turn = match.state.turn
  if chosen ~= turn and net.send({ t = "choose", turn = turn, card = card }) then chosen = turn end
end

-- the room this player is in, or on their way to
function match.code() return session and session.code end

-- whether the match's song is on screen, until its scene is left
function match.on() return play ~= nil and play.on == true end

-- whether the match's song is being counted down to: false, "both" when the players are ready, "itself" when time was up
function match.counting() return start.counting() and play ~= nil and (play.itself and "itself" or "both") end

-- the ms left to act, nothing when there's no hurry
function match.left()
  local s = match.state
  return s and s.left and math.max(0, s.left - (now() - received) * 1000)
end

-- whether the match goes on, and only its songs are to be played
function match.busy() return match.state ~= nil and BUSY[match.state.phase] == true end

on("room", log.guard(function(room)
  multiplayer = room ~= nil
  if multiplayer and match.busy() then
    say({ "Leave your multiplayer room", "Your 1v1 can't start its songs while you're in it." })
  end
end))

return match
