# Phân tích mod multiplayer (Rooms) và hướng tích hợp

Đọc từ mã nguồn PhigrosPlusPlus 1.13.1, commit
[`35f945b`](https://github.com/ggmolly/PhigrosPlusPlus/tree/35f945bfb449de13a65d0a52df480b8cf8f09fe5).
Chưa có điều nào ở đây được thử trên máy thật.

## Rooms hoạt động thế nào

Rooms là mod có sẵn trong Phigros++, nằm ở `mods/multiplayer/`:

| File | Việc |
|---|---|
| `init.lua` | Nói chuyện với server, theo dõi trận, gửi điểm |
| `screen.lua` | Vẽ danh sách phòng và màn hình trong phòng |

Trình tự một trận trong phòng:

1. Game mở một WebSocket tới `phigros.tools` và ký bằng khóa riêng của người chơi.
2. Mỗi khi phòng thay đổi, server gửi lại toàn bộ trạng thái phòng: người chơi, bài, hàng đợi, điểm.
3. Trong phòng, bấm Play ở danh sách bài sẽ thêm bài vào hàng đợi chứ không vào chơi.
4. Mọi người bấm Ready, chủ phòng bấm Start, server gửi `start` và mọi máy cùng vào bài.
5. Trong bài: không pause, không restart. Điểm gửi tối đa 2 lần mỗi giây, hết bài thì gửi kết quả.
6. Phòng xếp hạng **từng bài**, không cộng điểm qua nhiều bài.

Mã nguồn phía server của Rooms không nằm trong repo công khai.

## Mod ngoài chạm được tới đâu

Mod cài từ GitHub chạy trong sandbox (Samuelle) với quyền hạn chế:

| Việc cần cho trận 1v1 | Qua Rooms | Vì sao |
|---|---|---|
| Biết ai trong phòng, đang chơi bài gì, điểm bao nhiêu | Được | Rooms phát sự kiện `room` ([init.lua:122](https://github.com/ggmolly/PhigrosPlusPlus/blob/35f945bfb449de13a65d0a52df480b8cf8f09fe5/mods/multiplayer/init.lua#L122)), sandbox chỉ chặn `me` |
| Thêm bài vào hàng đợi | Được, gián tiếp | Rooms bắt lệnh vào bài và đổi thành thêm bài ([init.lua:220](https://github.com/ggmolly/PhigrosPlusPlus/blob/35f945bfb449de13a65d0a52df480b8cf8f09fe5/mods/multiplayer/init.lua#L220)) |
| Gửi lượt chọn, cấm cho đối thủ | **Không** | Kênh của Rooms (`phigrospp.channel`) không có trong danh sách cấp cho mod ([globals.lua:62](https://github.com/ggmolly/PhigrosPlusPlus/blob/35f945bfb449de13a65d0a52df480b8cf8f09fe5/phigrospp/samuelle/globals.lua#L62)) |
| Tự bấm Ready, Start | **Không** | Cũng cần kênh đó, và sandbox cấm mod bấm hộ nút ([classes.txt:398](https://github.com/ggmolly/PhigrosPlusPlus/blob/35f945bfb449de13a65d0a52df480b8cf8f09fe5/phigrospp/samuelle/classes.txt#L398)) |
| Gọi thẳng mã của Rooms bằng `require` | **Không** | `require` của mod chỉ tìm trong thư mục của chính nó |
| Mở kết nối tới server riêng | Được | `phigrospp.socket`, sau khi khai báo tên miền trong `mod.json` và người chơi đồng ý |
| Vào bài, chặn pause, đọc điểm | Được | `phigrospp.play`, `phigrospp.pausing`, `stats()` |

Khi đang ở trong một phòng của Rooms, `phigrospp.play` chỉ thêm bài vào hàng đợi. Vì vậy mod không thể tự đưa
hai người vào bài nếu họ đang ngồi trong phòng đó.

**Kết luận:** chọn–cấm cần một server của mình, trừ khi tác giả Phigros++ cho mod gửi tin qua Rooms.

## Ba hướng

| | A. Bám vào Rooms | B. Phòng riêng, dùng lại cách làm của Rooms | C. Nhờ tác giả mở cổng |
|---|---|---|---|
| Phòng và vào bài | Rooms | Mod của mình | Rooms |
| Chọn–cấm | Server của mình | Server của mình | Qua Rooms |
| Vào bài | Bấm Ready, Start bằng tay mỗi bài | Tự động | Tự động |
| Mời bạn bè, xem trên web | Có sẵn | Chưa có ở bản alpha, dùng mã và link phòng | Có sẵn |
| Phụ thuộc | Màn hình Rooms có thể đè lên màn hình của mình | Server của mình | Tác giả đồng ý, không rõ thời điểm |

Đề xuất: **B** cho bản alpha, song song hỏi tác giả về **C**.

## Những gì dùng lại được

- Bộ giao diện `phigrospp.ui`: thanh nghiêng, ảnh bìa nghiêng, thẻ độ khó, người chơi, danh sách, popup. Đây là bộ
  mà chính Rooms dùng, nên giao diện sẽ khớp với game.
- Cách theo dõi một trận trong `init.lua`: vào bài, gửi điểm, gửi kết quả, nối lại khi rớt mạng.
- `phigrospp.replay.chunk`, `follow`, `feed`: truyền trực tiếp cho khán giả, dành cho chế độ giải lớn sau này.

Rooms dùng giấy phép AGPL-3.0. Nếu mod dùng lại mã của Rooms thì mod cũng phải theo AGPL-3.0 và công khai mã nguồn.
