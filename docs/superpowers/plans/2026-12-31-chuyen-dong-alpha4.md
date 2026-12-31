# Kế hoạch lập trình: chuyển động và âm thanh (bản alpha.4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Phòng chờ, mở màn, chọn–cấm và kết quả chuyển động và có tiếng như bản xem trước đã duyệt, rồi dừng đúng bố cục alpha.3. Màn chọn–cấm có nền phát sáng.

**Architecture:** Các màn vẫn vẽ đúng như alpha.3. `mod/motion.lua` giữ đồng hồ và danh sách chuyển động, không biết gì về màn hình. `mod/moves.lua` là bộ động tác dùng chung (mở khung, trồi chữ, vệt sáng, tia). `mod/sound.lua` giữ tiếng. Hai đoạn dài (mở màn, cộng điểm) là file riêng, vẽ bản sao trên cùng rồi tự gỡ.

**Tech Stack:** Lua 5.4 trong sandbox Samuelle của Phigros++ 1.13.1; vitest 5 và wasmoon 1.16 với game giả `test/game.lua`; Playwright và ffmpeg có sẵn để quay video.

**Spec:** [docs/superpowers/specs/2026-12-31-chuyen-dong-alpha4-design.md](../specs/2026-12-31-chuyen-dong-alpha4-design.md)

## Global Constraints

- Chỉ dùng tên có trong `test/allowed.json` (commit `35f945b`). Hàm giao cho game phải bọc bằng `log.guard`.
- Chữ trong mod bằng tiếng Anh. Chữ mới: "Total accuracy", "Who picks first?", "%s picks first", "%s wins", "Draw", "Reduce motion".
- Thời lượng, độ trễ, đường cong, màu lấy từ `docs/giao-dien/chuyen-dong/alpha4.js`. Tổng: mở màn 3,17 giây, cộng điểm 5,5 giây.
- Mọi chuyển động kết thúc đúng bố cục `v0.1.0-alpha.3`. Reduce motion bật thì giống alpha.3 ngay từ khung hình đầu. Màn chọn–cấm chỉ khác ở nền, các tấm đen và độ đậm của chữ phụ (Task 8).
- Nút nhận tap từ khung hình đầu, ở vị trí cuối.
- Giao thức `1`, `server/` không đổi.
- `mod/sounds/` chỉ thêm 9 tệp `.ogg` của bộ A, tổng dưới 300 KB, nguồn ghi trong repo. `mod/lights.mp4` dưới 1,5 MB và `mod/lights.jpg` tạo từ `nen.js`, không có hình của game.
- Mảnh chỉ để trang trí lúc chờ (viền thở, vệt quét của nút) tên `phigros-1v1-idle`, để test bỏ qua.
- Chỉ đẩy lên `claude/happy-wozniak-2x7dsv`. PR, gộp, phát hành: hỏi trước.

## Review Focus

1. Người chơi bấm nút trong lúc khung của nó đang mở, hoặc bấm bài trước khi bài hiện hết: vẫn nhận (Task 4, 5).
2. Trạng thái mới tới lúc mở màn hoặc cộng điểm đang chạy: đối thủ chọn, rời trận, Rematch, mất mạng (Task 6, 7).
3. Một hiệu ứng ném lỗi trên máy thật (thiếu lớp, thiếu hàm): màn vẫn đủ và bấm được (Task 1, 4).
4. Tên dài 24 ký tự, chữ Nhật, emoji, bài tên dài ở máy hẹp và máy rộng: không vỡ chữ, không lệch chỗ (Task 4, 7).
5. Ẩn app giữa chừng rồi quay lại, hoặc đổi cảnh: không kẹt lớp phủ nào trên màn, clip nền không còn chạy ngoài màn chọn–cấm (Task 1, 6, 8).

## Cấu trúc file

```
mod/motion.lua            mới   đồng hồ, danh sách chuyển động, đường cong
mod/moves.lua             mới   mở khung, trồi chữ, thay chữ, vệt sáng, tia, viền
mod/sound.lua             mới   9 tiếng
mod/sounds/*.ogg          mới   tick sweep ready pick ban last rise win lose
mod/screens/way.lua       mới   mở màn: quét, tên màn, đồng xu, bay về chỗ
mod/screens/ending.lua    mới   cộng điểm, lộ người thắng, bay về
mod/screens/lights.lua    mới   nền phát sáng và tấm đen sau chữ
mod/lights.mp4, .jpg      mới   clip và ảnh tĩnh của nền
mod/screens/init.lua      sửa   biết màn vừa mở, giữ màn cũ lúc quét, chạy way và ending
mod/screens/waiting.lua, choosing.lua, result.lua, parts.lua   sửa
mod/pool.lua, init.lua, config.lua   sửa   hai bài chương 8, cài đặt, version
test/game.lua, game.mjs   sửa   lớp cắt, độ mờ, xoay, phóng theo hai chiều, PlayOneShot
test/motion.test.mjs, moves.test.mjs   mới
test/film.mjs             mới   quay video từ mã thật
test/pack.sh, render.mjs, scenes.mjs, các test cũ   sửa
```

---

### Task 1: Đồng hồ chuyển động

**Files:** Create `mod/motion.lua`, `test/motion.test.mjs`. Modify `test/game.lua`, `test/game.mjs`, `test/render.mjs`.

**Interfaces — Produces:**

```lua
motion.time()                                 -- giây; now() cộng phần đã nhảy
motion.still()                                -- Reduce motion đang bật
motion.run(owner, from, seconds, draw, ease)  -- draw(k) với k 0→1, bắt đầu ở giây `from`; gọi draw(ease(0)) ngay lúc này
motion.loop(owner, draw)                      -- draw(t) mỗi khung hình, không chạy khi still
motion.at(owner, from, fn)                    -- fn() một lần
motion.skip(to)                               -- đồng hồ nhảy tới `to`; không lùi
motion.running()                              -- số chuyển động có hạn còn lại (không tính loop)
motion.out3, motion.out5, motion.both, motion.back   -- như out, out5, both, back của lib.js
```

`owner` là transform; nó bị hủy thì chuyển động bị bỏ. `draw` lỗi thì ghi nhật ký một lần, gọi `draw(1)`, rồi bỏ.

Game giả thêm: `AddComponent` trả về thành phần cho `Mask` (`enabled`, `showMaskGraphic`), `RectMask2D` (`enabled`), `CanvasGroup` (`alpha`, `blocksRaycasts`); `localEulerAngles`; `localScale` hai chiều; `AudioSource:PlayOneShot(clip, loud)`. `scan()` thêm `alpha` (nhân qua các CanvasGroup), `turn`, `clips` = danh sách khung cắt đang bật. Chạm bị khung cắt chặn theo hình chữ nhật của nó như Unity. `boot({ settings: { "Reduce motion": true } })` dùng cơ chế sẵn có.

- [ ] **Step 1: Viết test** `motion.test.mjs`, đồng hồ `manual`:
  - `run` gọi `draw(0)` ngay, `draw(1)` đúng một lần ở cuối, không gọi nữa sau đó; `running()` về 0
  - `from` ở tương lai: chưa tới giờ thì không gọi thêm
  - `owner` bị hủy giữa chừng: dừng, không lỗi
  - `draw` ném lỗi ở k = 0,5: `draw(1)` được gọi, nhật ký có một dòng, chuyển động khác vẫn chạy
  - `draw(1)` cũng ném lỗi: vẫn bỏ được, không lặp
  - `skip` tới sau 2 chuyển động: cả hai nhận `draw(1)` ở khung kế; `at` được gọi; `skip` lùi thì không đổi gì
  - `still`: `run` gọi thẳng `draw(1)`, `loop` không chạy, `at` vẫn đợi tới giờ của nó
- [ ] **Step 2: Chạy** `cd test && npx vitest run motion.test.mjs`. Expected: FAIL, "the mod has no motion.lua".
- [ ] **Step 3: Viết `mod/motion.lua`** và phần thêm của game giả, `render.mjs` vẽ được `alpha`, `turn`, `clips`.
- [ ] **Step 4: Chạy lại** test trên, rồi cả bộ. Expected: PASS, 343 test cũ không đổi.
- [ ] **Step 5: Commit** `run a screen's moves on one clock`.

### Task 2: Âm thanh

**Files:** Create `mod/sound.lua`, `mod/sounds/{tick,sweep,ready,pick,ban,last,rise,win,lose}.ogg`, `mod/sounds/README.md`. Modify `test/pack.sh`, `test/start.test.mjs` nếu số tệp giải mã đổi. Test `test/motion.test.mjs`.

**Interfaces — Consumes:** `motion.time`. **Produces:**

```lua
sound.prepare()               -- giải mã lần lượt, một lần mỗi phiên
sound.play(name, loud)        -- loud mặc định 1; chưa sẵn sàng thì im
sound.at(owner, from, name, loud)  -- phát ở giây `from`; đã trễ quá 0,15 giây (vì skip) thì bỏ
```

- [ ] **Step 1: Đưa 9 tệp vào repo**, tạo bằng `sounds.mjs each a` rồi `ffmpeg -c:a libvorbis -q:a 4 -map_metadata -1`. `mod/sounds/README.md` ghi nguồn và CC0; `pack.sh` nhận đúng 10 tệp `.ogg`, không nhận README và tệp lạ.
- [ ] **Step 2: Viết test:** phát đúng tên; to bằng nguồn nhạc đang phát to nhất, không tính nguồn của chính mod; nhạc ở 0 thì im; `sound: "bad"` thì mọi lời gọi không lỗi; `at` bị `skip` qua thì không phát; phát 9 tiếng chồng nhau chỉ dùng một nguồn; đổi cảnh rồi phát lại được.
- [ ] **Step 3: Chạy.** Expected: FAIL, "the mod has no sound.lua".
- [ ] **Step 4: Viết `mod/sound.lua`.** Một `AudioSource` trên canvas riêng `phigros-1v1-sound` (`ui.overlay`, tạo lại khi đổi cảnh), phát bằng `PlayOneShot`; độ to của nhạc đọc lại tối đa mỗi giây một lần. `match.lua` gọi `sound.prepare()` ở chỗ đang gọi `start.prepare()`.
- [ ] **Step 5: Chạy lại, thử `test/pack.sh 0.1.0-alpha.3`.** Expected: PASS; danh sách có 10 tệp `.ogg`.
- [ ] **Step 6: Commit** `give the mod its sounds`.

### Task 3: Hai bài của chương 8

**Files:** Modify `mod/pool.lua`. Test `test/basics.test.mjs`.

- [ ] **Step 1: Viết test** `never draws the two songs chapter 8 swaps`: danh sách bài giả có tên `microwav`, `Cereris` và `Microwave Dreams`; `charts`, `count`, `histogram` chỉ còn bài thứ ba.
- [ ] **Step 2: Chạy.** Expected: FAIL, có 3 bài.
- [ ] **Step 3: Sửa `all()`**: bỏ bài có `name` viết thường đúng bằng `microwav` hoặc `cereris`, hoặc `id` bắt đầu bằng một trong hai tên đó và dấu chấm.
- [ ] **Step 4: Chạy lại.** Expected: PASS. **Commit** `leave out the songs chapter 8 swaps`.

### Task 4: Bộ động tác và phòng chờ

**Files:** Create `mod/moves.lua`, `test/moves.test.mjs`. Modify `mod/screens/{init,parts,waiting}.lua`, `mod/init.lua`.

**Interfaces — Consumes:** Task 1, 2. **Produces** (tọa độ như `parts.at`, từ góc trên trái; `from` là giây của `motion.time()`):

```lua
moves.open(V, root, box, o, draw)   -- box = {x, y, rộng, cao}, o = { from, last, right }; draw(inner) vẽ một lần, inner cùng tọa độ với root
moves.button(root, box, from, draw) -- mảnh thật nhận tap ngay, bản sao mở ra trên nó
moves.letters(V, text, from, o)     -- o = { step, last }; tự chuyển sang rise khi có chữ không tách được
moves.rise(V, text, from)           -- cả dòng trồi vào chỗ
moves.roll(V, text, was, from)      -- was = { chữ, màu } cũ trồi lên và biến mất
moves.count(text, from, last, say)  -- text.text = say(k)
moves.light(root, box, from, o)     -- ba thanh nhạt quét qua
moves.rays(root, box, from, o)      -- o = { colour, count, reach }
moves.around(root, box, from, colour)
moves.over()                        -- transform của canvas phủ, thứ tự 32100
ctx.fresh                           -- màn này vừa mở ở lần vẽ này
```

- [ ] **Step 1: Viết test của `moves`:** sau khi xong, vị trí, cỡ, màu của mảnh bằng lúc chưa chạy; `open` tắt khung cắt khi xong; `letters` với `Lumi`, `WWWWWWWWWWWWWWWWWWWWWWWW`, `長い曲`, `Trần`, `a🎵b`: khi xong chỉ còn một mảnh chữ, vị trí chữ cái cuối lệch dưới 1 đơn vị so với chữ thật, chuỗi có emoji không bị tách; bỏ lần lượt `Mask`, `RectMask2D`, `CanvasGroup` (`gone`): mảnh vẫn hiện đủ.
- [ ] **Step 2: Viết test của phòng chờ** trong `test/moves.test.mjs`, qua `stage()`:
  - `same(name, width)` cho `waiting, alone, few, fewGuest, away` ở 1920 và 2400, tên thường và tên dài: sau 4 giây, tập mảnh nhìn thấy (bỏ `idle` và nền) trùng với cùng cảnh khi bật Reduce motion
  - khung hình đầu: bấm giữa vị trí cuối của **Ready**, **Invite**, mũi tên quay lại đều nhận
  - đối thủ Ready: chỉ khung của họ có chuyển động, khung mình giữ nguyên mảnh; phát `ready` một lần
  - đứng yên 3 giây: `g.made` không đổi
- [ ] **Step 3: Chạy.** Expected: FAIL, "the mod has no moves.lua".
- [ ] **Step 4: Viết mã.** Phần `seats` tách thành `seat1`, `seat2`, `versus`. Cài đặt `setting("Reduce motion", false, { category = "1v1", hint = "The screens open at once, as in earlier versions" })`.
- [ ] **Step 5: So với alpha.3 thật một lần:** `git worktree` của `v0.1.0-alpha.3` trong thư mục tạm, `boot({ mod })` cho mọi cảnh của `scenes.mjs`, so với bản này khi Reduce motion bật. Expected: không khác mảnh nào.
- [ ] **Step 6: Chạy cả bộ.** Expected: PASS. **Commit** `move the waiting room`.

### Task 5: Màn chọn–cấm

**Files:** Modify `mod/screens/choosing.lua`. Test `test/moves.test.mjs`.

**Interfaces — Consumes:** Task 4. **Produces:** `choosing.starts` = giây bảng bắt đầu mở ra; lượt chọn tới trước đó thì chờ tới lúc bảng mở xong mới chạy hiệu ứng.

- [ ] **Step 1: Viết test:**
  - `same` cho `choosing, theirs, choosing5, chosen5`, hai cỡ, hai loại tên
  - khung hình đầu: chạm giữa bài 1 thì chọn được bài 1; chạm lại nút **Pick** thì gửi `choose` đúng một lần
  - bài đổi `open → pick`: có viền, nhãn, tia; phát `pick`; các bài khác giữ nguyên mảnh
  - `open → ban`: phát `ban`, sau 0,6 giây trùng bố cục cuối
  - lần cấm cuối: bài quyết định đổi sau 0,75 giây, `ban` rồi `pick`
  - 5 giây cuối: `last` phát đúng 5 lần, ở mỗi giây một lần, không lặp khi vẽ lại
  - hai trạng thái liền nhau trong một khung hình: hiện kết quả sau cùng
  - mỗi lượt sang lượt: ô trắng dừng đúng ô của lượt mới
- [ ] **Step 2: Chạy.** Expected: FAIL ở `pick` không phát.
- [ ] **Step 3: Viết mã** theo `board()` của bản vẽ. Dấu X: hai thanh xoay ±45° dài 106, dày 12,5, đổi thành biểu tượng thật khi xong.
- [ ] **Step 4: Chạy cả bộ.** Expected: PASS. **Commit** `move the picks and bans`.

### Task 6: Mở màn

**Files:** Create `mod/screens/way.lua`. Modify `mod/screens/init.lua`. Test `test/moves.test.mjs`.

**Interfaces — Consumes:** Task 4, 5. **Produces:** `way.start(V, state)`, `way.stop()`, `way.on()`.

- [ ] **Step 1: Viết test:**
  - `waiting → choosing`: màn cũ còn 0,36 giây, rồi "Pick and ban", rồi "Lumi picks first"; ở giây 3,17 trùng bố cục `choosing`, lớp phủ đã gỡ
  - `first = 2`: "Kaito_Mochi picks first", hàng sáng dừng ở họ
  - chạm giữa chừng: trong 0,6 giây tới bảng, `tick` không phát dồn
  - đối thủ chọn ở giây 2: bài đó mở ra như bài thường, rồi `pick` chạy ở sau giây 3,17
  - đối thủ rời ở giây 1,5: màn kết quả, không còn lớp phủ
  - trạng thái đầu tiên của phiên là `choosing`: không có mở màn
  - `over → choosing` (Rematch): có mở màn
  - đổi cảnh giữa chừng, `g.sleep(10)` giữa chừng: không còn lớp phủ
  - Reduce motion: vào thẳng bảng
- [ ] **Step 2: Chạy.** Expected: FAIL, "the mod has no screens/way.lua".
- [ ] **Step 3: Viết mã** theo `sweep()`, `way()`, `row()` của bản vẽ. Bản sao vẽ ở cỡ lớn (1,65 lần, chữ 170) rồi thu nhỏ, để chữ không nhòe. Hai hàng thật ẩn tới lúc bản sao về chỗ.
- [ ] **Step 4: Chạy cả bộ.** Expected: PASS. **Commit** `open the picks and bans with the coin flip`.

### Task 7: Màn kết quả

**Files:** Create `mod/screens/ending.lua`. Modify `mod/screens/{result,init}.lua`. Test `test/moves.test.mjs`.

**Interfaces — Consumes:** Task 4. **Produces:** `ending.start(V, state)`, `ending.stop()`, `ending.on()`.

- [ ] **Step 1: Viết test:**
  - `won`: tổng đang chạy không vượt tổng cuối và không giảm; số cuối đúng bằng chữ alpha.3 hiện; ở giây 6,5 trùng bố cục `won`
  - `close`: hai tổng sát nhau hiện đủ chữ số như alpha.3
  - người thua: phát `lose`, không có mảnh vàng; người thắng: `rise` rồi `win`, tối đa 46 mảnh
  - 5 bài: 5 lần cộng, "wins" ở cùng giây với trận 3 bài; bài phân định không cộng vào tổng
  - `draw`: "Draw", không ô trắng; `left`: không cộng điểm, phát `win` cho người ở lại
  - chạm giữa chừng: tới bố cục cuối trong 0,6 giây; bấm **Rematch** ngay sau đó thì nhận
  - Rematch của đối thủ tới giữa chừng: dòng "wants a rematch" có mặt khi xong
  - mở lại game ở `over`: không cộng điểm lại
  - `same` cho `won, close, left, draw`, hai cỡ, hai loại tên
- [ ] **Step 2: Chạy.** Expected: FAIL, "the mod has no screens/ending.lua".
- [ ] **Step 3: Viết mã** theo `ending()` của bản vẽ. Bài 1 tới n − 1 cộng trong khoảng 1,05–2,3 giây, bài cuối ở 2,55 giây.
- [ ] **Step 4: Chạy cả bộ.** Expected: PASS. **Commit** `tell who won`.

### Task 8: Nền phát sáng

**Files:** Create `mod/screens/lights.lua`, `mod/lights.mp4`, `mod/lights.jpg`. Modify `mod/screens/{choosing,way,parts}.lua`, `test/{game.lua,game.mjs,render.mjs,pack.sh}`. Test `test/moves.test.mjs`.

**Interfaces — Consumes:** Task 1, 5, 6. **Produces:**

```lua
lights.draw(V)              -- phần "lights", vẽ đầu tiên của màn: ảnh tĩnh, rồi clip khi đã sẵn sàng
lights.dim(from, last)      -- lớp tối 60% lúc mở màn, tan đi từ giây `from` trong `last` giây
lights.plate(root, box, a)  -- tấm đen nghiêng sau chữ, a mặc định 0,62
```

Game giả thêm `ui.video(parent, name, pos, size, path, poster, pivot)`: tệp phải có trong mod, `clip = "ready" | "never" | "bad"` khi `boot`.

- [ ] **Step 1: Tạo tệp** bằng `film.mjs lights mod/lights.mp4 mod/lights.jpg`; `pack.sh` nhận đúng hai tệp này.
- [ ] **Step 2: Viết test:**
  - màn chọn–cấm có ảnh tĩnh ngay khung hình đầu, nằm dưới mọi mảnh khác, phủ kín ở 1920 và 2400, không nhận tap; bấm bài và nút vẫn nhận
  - `clip: "ready"`: clip hiện khi sẵn sàng; đổi lượt, chọn, cấm không tạo lại clip
  - `clip: "never"` và `"bad"`: vẫn còn ảnh tĩnh, nhật ký tối đa một dòng, chọn và cấm được
  - Reduce motion: chỉ có ảnh tĩnh, `ui.video` không được gọi
  - rời màn, vào bài, đổi cảnh: không còn clip nào; phòng chờ và kết quả không có clip
  - mở màn: lớp tối còn khi tung đồng xu, hết khi bảng mở xong hoặc khi bỏ qua
  - mọi chữ ngoài các bài nằm trọn trên một tấm đen, ở hai cỡ, tên 24 ký tự
- [ ] **Step 3: Chạy.** Expected: FAIL, "the mod has no screens/lights.lua".
- [ ] **Step 4: Viết mã** theo `behind()` và `plate()` của bản vẽ. Clip và ảnh cỡ 2400×1080, giữa màn hình.
- [ ] **Step 5: Chạy cả bộ.** Expected: PASS. **Commit** `light the picks and bans from behind`.

### Task 9: Video từ mã thật, tài liệu, rà soát

**Files:** Create `test/film.mjs`. Modify `README.md`, `docs/{brief,thu-nghiem,quyet-dinh}.md`, `mod/config.lua`, `docs/superpowers/specs/2026-12-30-chuyen-dong-va-mau-design.md`.

- [ ] **Step 1: Viết `film.mjs`**: chạy một trận dựng sẵn qua `stage()`, mỗi khung hình `scan()` rồi chụp, ghép tiếng theo lúc mod gọi. Chạy 4 trang song song.
- [ ] **Step 2: Xem từng mốc** của video cạnh bản vẽ: phòng chờ, đồng xu, chọn, cấm, bài quyết định, cộng điểm, chiến thắng. Lệch thì sửa mã.
- [ ] **Step 3: Tài liệu:** mục thử máy cho alpha.4, cài đặt mới, nguồn âm thanh, quyết định **[tự chọn]**, chương 8 chuyển sang đã sửa, brief phần alpha.4. `version = "0.1.0-alpha.4"`.
- [ ] **Step 4: Kiểm tra lần cuối**, chạy song song: test mod, test server, `npm run check`, `test/pack.sh 0.1.0-alpha.4`. Expected: PASS hết.
- [ ] **Step 5: Rà soát cả nhánh** theo skill, sửa lỗi quan trọng bằng test. **Commit, đẩy**, gửi video cho người dùng xem trước khi hỏi gộp.
