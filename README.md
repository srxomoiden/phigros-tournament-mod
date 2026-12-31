# 1v1 picks and bans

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

---

*Phần dưới dành cho người làm mod.*

## Tiến độ

- [x] Đọc hệ thống mod của Phigros++
- [x] [Phân tích mod multiplayer và hướng tích hợp](docs/phan-tich-multiplayer.md)
- [x] Chốt hướng làm: phòng 1v1 riêng, server Cloudflare Workers, tính tổng Acc
- [x] Vẽ [bản xem trước giao diện](docs/giao-dien/README.md)
- [x] Duyệt giao diện
- [x] Viết [tài liệu thiết kế](docs/superpowers/specs/2026-12-30-dau-nhanh-1v1-design.md)
- [x] Duyệt tài liệu thiết kế
- [x] Viết [kế hoạch lập trình](docs/superpowers/plans/2026-12-30-dau-nhanh-1v1.md)
- [x] Lập trình và kiểm thử
  - [x] Server tối thiểu, chạy test tự động trên GitHub
  - [x] Mod thử máy: kiểm tra kết nối, hồ sơ và danh sách bài trên điện thoại, cùng một game giả để chạy mã mod khi thử
  - [x] Luật bốc, chọn, cấm và tính điểm, thử bằng 8.000 trận ngẫu nhiên
  - [x] Phòng đấu trên server, danh sách phòng, trang mời, đối thủ máy
  - [x] Các màn hình trong game
  - [x] Điểm hai bên khi đang đánh, cài đặt, và trận trọn vẹn giữa hai bản mod qua server thật
  - [x] [Danh sách thử trên máy thật](docs/thu-nghiem.md)
  - [x] Rà soát độc lập và sửa các lỗi tìm được
- [x] Bản alpha đầu tiên, `v0.1.0-alpha.1`
- [ ] Thử trên điện thoại thật theo [danh sách](docs/thu-nghiem.md)
  - [x] Trọn một trận 3 bài với máy
  - [x] Trọn một trận 3 bài giữa hai người
  - [ ] Trận 5 bài, rớt mạng, thoát giữa bài, tắt game rồi mở lại
- [ ] Bản alpha.3: đếm ngược theo nhịp tim, chuyển êm sang màn loading, dò PV boss
  - [x] Viết [tài liệu thiết kế](docs/superpowers/specs/2026-12-30-dem-nguoc-design.md)
  - [x] Duyệt tài liệu thiết kế
  - [x] Viết [kế hoạch lập trình](docs/superpowers/plans/2026-12-30-dem-nguoc.md)
  - [x] Lập trình và kiểm thử
  - [x] Phát hành `v0.1.0-alpha.3`
  - [ ] Thử trên điện thoại thật
- [ ] Bản alpha.4, bản cuối trước khi bàn giao: giữ thiết kế alpha.3, thêm chuyển động và âm thanh
  - [x] Vẽ [bản xem trước chuyển động](docs/giao-dien/chuyen-dong/README.md) cho phòng chờ, đoạn mở màn, ban/pick và màn kết quả
  - [x] Duyệt bản xem trước với bộ âm thanh A
  - [x] Viết [tài liệu thiết kế](docs/superpowers/specs/2026-12-31-chuyen-dong-alpha4-design.md) và [kế hoạch lập trình](docs/superpowers/plans/2026-12-31-chuyen-dong-alpha4.md)
  - [x] Duyệt thiết kế và kế hoạch
  - [x] Lập trình và kiểm thử, có cài đặt giảm chuyển động
  - [x] Bỏ hai bài của chương 8 khỏi lượt rút
  - [x] Nền kính mờ, viền phát sáng cho màn ban/pick
  - [x] Rà soát độc lập và sửa các lỗi tìm được
  - [x] Phát hành `v0.1.0-alpha.4`
  - [ ] Thử trên [điện thoại thật](docs/thu-nghiem.md)
- [ ] Giải lớn
  - [x] Viết [brief](docs/brief.md) bằng tiếng Anh: luật 1v1, giải loại trực tiếp, ban tổ chức
  - [x] Duyệt brief

## Tài liệu

- [Brief cho 1v1 và giải lớn](docs/brief.md) (tiếng Anh)
- [Cài đặt server trên Cloudflare](docs/cai-dat-server.md)
- [Thử trên máy thật](docs/thu-nghiem.md)
- [Những điều được quyết trong lúc làm, và lỗi nhỏ để lại sau](docs/quyet-dinh.md)
- Chạy test: `npm ci && npm test` trong `server/` và trong `test/` (cần cài cả hai, vì test của mod chạy server thật)
- Vẽ thử màn hình: `cd test && node render.mjs all shots`
- Quay thử một trận từ mã thật của mod, có tiếng: `cd test && node film.mjs tran.mp4`

Giấy phép: [AGPL-3.0](LICENSE). Riêng tiếng nhịp tim (`mod/sounds/heartbeat.ogg`) do chủ dự án cung cấp và không thuộc giấy phép này.
