# 1v1 picks and bans (legacy)

This mod is no longer under development; please play the latest stable version of Phigros++ (1.15.0+) to access the expanded and stable version of the mod.

Play a friend at the game's own songs: a range of constants, a coin flip, picks and bans, then 3 or 5 songs at the same
time. The highest total accuracy wins, and the mod does the counting.

![Picks and bans](docs/giao-dien/4-chon-cam-3-bai.jpg)

This is an alpha, made for friends: scores are told by each player's phone, and nothing stops a cheater. It needs
Phigros++ 1.13.1 or later on Android. iOS hasn't been tried. The pictures here are drawings the mod was made after.

## How to play

1. On the chapter screen, tap the crossed swords.
2. **Create a match**: pick the range of constants, 3 or 5 songs, and who can join. Or join one from the list, or with
   its code. Joining means you agree to its range.
3. In the room, **Invite** sends a link and the code. Both press **Ready**.
4. Pick and ban, 30 seconds a turn. Tap a chart, then the button.
5. Press **Ready** before each song. Once both are, a heartbeat counts 3, 2, 1 and the song starts by itself on both
   phones. Your opponent's score is on the left while you play.

**Practice with a bot** plays a whole match with one phone.

## The rules

| Match | Charts drawn | Turns | Songs |
|---|---|---|---|
| 3 songs | 5 | A picks, B picks, B bans, A bans | A's pick, B's pick, the decider |
| 5 songs | 7 | A picks, B picks twice, A picks, B bans, A bans | the picks in order, the decider |

- Only IN and AT charts both players have unlocked, never two of the same song. A coin flip decides who is A.
- Modifiers are off, mirror is allowed. No pause and no restart.
- The highest total accuracy wins, then the highest total score. When both are the same, a banned chart is played as a
  tiebreak.
- Lost your connection? Keep playing, your result is sent once you're back. Closed the game? Open it again to come back.
- When someone leaves a song, the other decides: play it again, or 0% for who left. So does being away from the game for
  more than 30 seconds in a song.
- Being gone for 2 minutes between songs loses the match.

## Settings

In the game's settings, Phigros++ tab, under **1v1**:

- **Show the opponent's score** while you play
- **Share log**: what the mod did lately, to send with a report of a problem
- **Check boss videos**: a text on how the game keeps the videos of its boss songs, to send to who makes the mod. It
  only reads

## What it sends

The mod talks to one server, made for it. It gets your name, number, avatar and RKS, which of your charts are in the
room's range, and your picks and scores in a match. A room is erased when it closes.

## Install

Open `phigrospp://install/srxomoiden/phigros-tournament-mod` on the phone, or copy this page's link and use **Install
from GitHub** in the Mods tab. Phigros++ says that the mod hasn't been
reviewed and asks to let it reach its server: agree to both.

## License

[AGPL-3.0](LICENSE), except the heartbeat sound (`mod/sounds/heartbeat.ogg`), which the project's owner provided and this
license doesn't cover.
