# Brief: 1v1 and Tournament for Phigros++

31 December 2026. For whoever builds these modes into Phigros++.

- **1v1** works today as a mod with its own server, in its third
  [alpha](https://github.com/srxomoiden/phigros-tournament-mod/releases). Its rules are settled.
- **Tournament** is only designed. Nothing of it is built.

Lines marked **(proposal)** are defaults the project's owner hasn't confirmed yet. The rest is decided.

## The idea

Two players pick and ban charts drawn at random, play them at the same time, and the highest total accuracy wins. A
tournament is a bracket of those matches that anyone can host for their own group: 50 players or more, by invitation, with
the host choosing how it runs.

**Not wanted for now:** public sign-ups, qualifiers, double elimination, groups, chart pools made by hand. Team matches,
fan charts and prizes are left out too **(proposal)**.

## 1. The match

The same rules serve both modes.

### Before it

- The range of constants, in steps of 0.1, and the number of songs (3 or 5) are set before the players enter.
- Only the game's IN and AT charts that **both** players have unlocked, never IN and AT of the same song.
- Modifiers off, Mirror allowed.

### Picks and bans

A coin flip decides who is A.

| Match | Charts drawn | Turns | Songs, in order |
|---|---|---|---|
| 3 songs | 5 | A picks, B picks, B bans, A bans | A's pick, B's pick, the decider |
| 5 songs | 7 | A picks, B picks, B picks, A picks, B bans, A bans | the picks as they were made, the decider |

- A picked chart can't be banned. The decider is the chart left at the end.
- 30 seconds a turn. When they run out, the server picks or bans at random.

### Playing

- Both press Ready before each song, or it starts by itself after 60 seconds if both are connected.
- Once both are ready, a 3, 2, 1 counts over a screen that darkens into the game's loading screen.
- No pause and no restart. The opponent's accuracy and score show during the song.

### Who wins

1. The highest **total accuracy over all the songs**. Winning more songs doesn't matter, and every song is played.
2. If it's the same, the highest total score.
3. If that's the same too, one of the two banned charts, drawn at random, is played: its accuracy, then its score. Then the
   other banned chart.

The accuracy of a song is `(100 × perfect + 65 × good) / notes`. Totals are compared as exact fractions, never rounded.

### When something goes wrong

| What happens | What the match does |
|---|---|
| Connection lost during a song | They keep playing. The result is sent once they're back |
| Connection lost during picks and bans | The clock keeps running |
| Leaves the song, or is away from the game for more than 30 seconds in it | The other player chooses: replay the song, or 0% for who left. No answer in 30 seconds: replay |
| Can't get in the song within 20 seconds | Back to Ready, nobody is punished. If the other already played it, they choose as above |
| Both leave the same song | It's replayed |
| Gone for 2 minutes between songs | They lose the match |

All of this is in one file without any network code: [`server/src/rules.ts`](https://github.com/srxomoiden/phigros-tournament-mod/blob/main/server/src/rules.ts).
Its tests play thousands of random matches.

## 2. The tournament

### From start to end

1. A player creates a tournament and sets it up. They are its **host**.
2. They share its link or code. Players join until it's full or starts.
3. The host closes the entries, checks the bracket, then starts it.
4. Each match opens in its own room, at once or at its time. Its two players are told.
5. The winner goes to the next match by itself, until the final.
6. The bracket and every result stay on the tournament's page.

### What the host sets

| Setting | Choices | Default |
|---|---|---|
| Name | text | the host's name, then "tournament" |
| Players | 4 to 128 **(proposal)** | 64 |
| Range of constants | one **for each round**, so later rounds can be harder | the first round's range **(proposal)** |
| Songs in a match | 3 or 5, **for each round** | 3, then 5 from the semifinals |
| When matches start | **for each round**: right away, or at a date and time | right away **(proposal)** |
| Bracket | by RKS, random, or placed by hand | by RKS **(proposal)** |
| Wait for a missing player | 5 to 30 minutes **(proposal)** | 10 minutes |
| Third place match | on or off **(proposal)** | off |

Rounds that have started can't be changed. Later ones still can **(proposal)**.

### Joining

- By link or code only. Whoever has it can join, with their phigros.tools profile.
- Before the start, the host can remove a player and make a new code, in case the link gets around **(proposal)**.
- On joining, the game says how many charts of each round the player has unlocked. The host sees who has too few
  **(proposal)**.
- The host can play in their own tournament **(proposal)**.

### The bracket

Single elimination. The bracket takes the next power of two, and the empty places are byes.

> **Example, 50 players:** a bracket of 64 with 14 byes. 18 matches in the first round, then 32, 16, 8, 4 and 2 players.
> 6 rounds and 49 matches. A match of 3 songs is about 12 minutes, so with every round right away it's roughly 2 hours.

- **By RKS:** the strongest players are kept apart and get the byes. RKS is read once, when the entries close.
- **Random:** places and byes are drawn. The host can draw again before the start.
- **By hand:** the host drags players to their places.

### Opening a match

- **Right away:** a match opens as soon as both its players are known. It doesn't wait for the rest of the round.
- **At a date and time:** it opens at that time, shown in each player's own time zone.
- A player is there once they're in the match's room. With both there, the match starts when both press Ready, or after 60
  seconds.
- **One is missing** when the wait ends: the player who is there goes through.
- **Both are missing:** both are out, and the next opponent goes through without playing **(proposal)**.
- **Too few charts in common** for the round's range: that match's range widens by 0.1 on each side until there are enough,
  and both players see the new range **(proposal)**.
- **Still tied** after both banned charts: a new draw and a new match, since a bracket needs a winner **(proposal)**.

### Host and staff

A round of 50 players has around 20 matches at the same time, so the host can add staff.

| | Host | Staff | Player |
|---|---|---|---|
| Change the settings, start or cancel the tournament | ✓ | | |
| Add and remove staff | ✓ | | |
| Remove a player before the start | ✓ | ✓ | |
| Make a player lose a match | ✓ | ✓ | only themselves |
| Have a song or a whole match replayed | ✓ | ✓ | |
| Pause between matches, or move a match or a round to another time | ✓ | ✓ | |

- Nobody edits scores by hand. A wrong result is fixed by a replay or a forfeit.
- A result can be changed until the winner's next match has started **(proposal)**.
- Host and staff can't decide on a match they play in, so a host who plays needs a staff member **(proposal)**.
- A pause lets running matches end, and opens no new one.
- Each decision is kept with who made it and when, and shows on the match **(proposal)**.

### Screens

In the game, close to its own design:

- **Tournaments:** the ones I'm in, Create, Join with a code
- **Create:** the settings above, one row for each round
- **Bracket:** drag to move around, my path highlighted, tap a match to see or watch it
- **My next match:** the opponent, the range, the number of songs, when it opens, and a button to its room
- **Match:** the 1v1 screens as they are
- **Manage:** for host and staff, the matches that need them first (someone missing, a song left)

On the web, a public page for each tournament: the bracket live, a link to watch each running match, the results, and Join in
Phigros++. The screens of the match exist as [drawings](giao-dien/README.md) and in the mod. The tournament's aren't
drawn yet.

### Cheating

Nothing special in the first version: players are invited, so they know each other. Rooms already check a play against its
stream. Keeping that answer with each result is enough to use it later.

## 3. Fitting it in Rooms

What we saw in the code of phigros.tools at commit `8997f42`. Take these as notes, the choice is yours.

**Already there:** profiles and RKS, rooms with seats and spectators, starting a song together, live scores, reconnecting,
results with their judgement counts, live viewing on the web, checked plays.

**What a match needs on top:**

- A room's mode, with the phases of a match: flip, picks and bans, ready, song, result.
- The server choosing the chart, instead of the queue and the host's Start.
- Each player's list of unlocked charts in the range. Rooms only ask whether the current chart is unlocked.
- Level and modifiers locked, except Mirror. In a room everyone picks their own.
- A total over the songs. A room ranks each song alone.

**What a tournament needs on top:**

- Its state in the database. Rooms live in memory, and an empty room closes, but a tournament can last days.
- Rooms that belong to a match: only its two players take the seats, and no host changes when one leaves.
- Public results from rooms strangers can't play in. Today a password keeps strangers out, but hides the matches too.
- Room for the audience. A room takes 8 spectators in the game and 64 viewers on the web, which is little for a final.
- A way to reach players when the game is closed. Discord accounts can already be linked, so maybe the bot.

An outside mod can't do this alone: the sandbox gives it no way to send through the rooms' connection.

## 4. What the 1v1 mod still needs

1. Softer colours and more motion on every screen, with a Reduce motion setting.
   [Preview](giao-dien/chuyen-dong/README.md), style B was chosen.
2. An animated background like the game's in the waiting room, picks and bans, and result.
3. Sounds for pick, ban, Ready and win, made for the mod.
4. The game's own boss video before a boss song, in place of the countdown. It's skipped only when both press Skip.
   Songs: Spasmodic, Igallta, Rrhar'il, DESTRUCTION 3,2,1, Distorted Fate, Desultory Signals, Exoplanetary Mirage, Entrance to
   the Chaos, at every difficulty. Most of the game's scenes wait for taps. For the last two we
   haven't found a scene, only a class named `ExoplanetaryMirageUnlock`.

Known problems:

- **Chapter 8's story** can swap two songs for hidden ones as they start (the wiki's Rooms page explains it). Our mod doesn't
  handle it: a match that draws one could get stuck at Ready for a player at that point of the story. Read in the code, not
  seen on a phone. Leaving both songs out of the draw would avoid it.
- Scores are told by each phone, with no check.
- Tried on Android only. Whole matches of 3 songs work, against the bot and between two players. 5 songs, lost connections and
  leaving a song pass our tests but haven't been tried on phones.

## 5. An order to build it

1. The match as a mode of a room, for two players. It replaces the current mod and its server.
2. The tournament with matches right away: create, join, bracket, forfeits, staff.
3. Dates and times, pauses, moving matches.
4. The public page on the web.
5. Colours, motion, sounds, boss videos.

A first test with 8 friends after step 2 would tell a lot before going for 50.

## 6. Questions for you

1. Inside Phigros++, or a mod of its own with a new API for rooms?
2. Can players be told about their match when the game is closed?
3. How many tournaments may one player host at a time?
4. Do Exoplanetary Mirage and Entrance to the Chaos have scenes that can be opened like the others?

## Licence and credit

The code is [AGPL-3.0](../LICENSE), like Phigros++. The countdown's heartbeat (`mod/sounds/heartbeat.ogg`) is **not** under it:
its source still has to be checked, so please don't reuse it. Most other documents in this repository are in Vietnamese.
