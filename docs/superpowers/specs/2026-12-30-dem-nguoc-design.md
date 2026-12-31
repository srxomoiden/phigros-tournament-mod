# Thiết kế: đếm ngược và vào bài (bản alpha.3)

Ngày 30/12/2026. Trạng thái: **đã duyệt** ngày 30/12/2026. [Kế hoạch lập trình](../plans/2026-12-30-dem-nguoc.md).

Mục đánh dấu **[tự chọn]** là chỗ yêu cầu chưa nói tới, người viết tự quyết và có thể đổi. Những điều nói về
Phigros++ được đọc từ mã nguồn 1.13.1, chưa thử trên máy thật.

## 1. Mục đích

Khi cả hai Ready, mod gọi game mở bài ngay, nên đoạn vào bài bị khựng và giật. Bản này đếm ngược theo nhịp tim rồi chuyển
êm sang màn loading của game. Kèm theo là phần dò PV boss, để biết bản sau có dùng được video sẵn có trong game không.

**Để alpha.4:** chuyển động, màu, âm thanh cho mod, PV boss ([bản nháp cũ](2026-12-30-chuyen-dong-va-mau-design.md)).

**Coi là hỏng dù vẫn chạy:** người chơi kẹt ở màn đen; một máy bị tính là rời bài vì đếm ngược; đếm xong mà không vào bài.

## 2. Đếm ngược

Không có màn riêng. Khi cả hai Ready, hoặc khi hết 60 giây tự bắt đầu, mod đếm ngay trên màn trước bài đang hiện. Số to
ở giữa, cả màn hình tối thêm một nấc ở mỗi nhịp tim, tới đen hẳn.

| Giây | Số | Độ tối | Việc |
|---|---|---|---|
| 0 | | 0% | Nút Ready đổi thành dòng "You're both ready". Từ đây không bấm được gì nữa |
| 0,5 | **3** | 42% | Nhịp thứ nhất |
| 1,7 | **2** | 64% | |
| 2,9 | **1** | 82% | |
| 4,1 | | 100% | Nhịp thứ tư. Đen hẳn sau 0,45 giây, rồi mod mới gọi game mở bài ở bên dưới |
| Khi màn loading của game hiện ra | | về 0% | Nền đen mờ đi trong 0,75 giây, lộ dần màn loading |

- **Vì sao hết giật.** Lúc khựng nhất, khi game đổi cảnh và nạp danh sách bài, màn hình đang đen hẳn. Lớp đen nằm trên cùng, sống
  qua lúc đổi cảnh, và chỉ mờ đi khi màn loading đã hiện bên dưới.
- **Màn loading** là màn giới thiệu bài của game, dài khoảng 5 giây. Ai bật **Reduce load times** của Phigros++ thì không có màn này,
  khi đó nền đen mờ thẳng vào bài.
- **Tự bắt đầu sau 60 giây** thì dòng chữ là "Starting now". **[tự chọn]**
- **Màu** giữ như hiện tại, số màu trắng. Tông màu mới thuộc alpha.4.
- **Bài có PV boss** ở alpha.3 vẫn đếm như bài thường. Từ alpha.4 thì chiếu PV và không đếm.

### Tiếng

- Tệp bạn gửi, cắt còn 5,3 giây, một kênh, Ogg Vorbis, khoảng 40 KB, đặt ở `mod/sounds/heartbeat.ogg`. Bạn xác nhận được dùng tự do; nguồn sẽ
  ghi vào README khi bạn cho biết. `test/pack.sh` được sửa để chỉ cho thêm đúng tệp này.
- Số chạy theo vị trí đang phát của tiếng, nên luôn khớp nhịp. Không phát được tiếng thì chạy theo đồng hồ.
- Độ to bằng nhạc nền của game. Nhạc nền nhỏ dần theo độ tối nếu mod chỉnh được, không thì giữ nguyên. **[tự chọn]**

### Khi có chuyện

| Tình huống | Xử lý |
|---|---|
| Màn loading không hiện sau 8 giây kể từ lúc gọi mở bài | Nền đen tự mờ đi và ghi nhật ký. Không ai bị kẹt |
| Trận kết thúc, hoặc đối thủ rời trận lúc đang đếm | Dừng tiếng, sáng lại trong 0,3 giây, hiện đúng màn của trạng thái mới |
| Mất kết nối lúc đang đếm | Vẫn đếm và vào bài, như khi mất mạng trong bài hiện nay |
| Mở lại game hoặc nối lại khi bài đã bắt đầu | Bỏ đếm ngược, vào bài ngay |
| Đang chơi bài riêng lúc trận tự bắt đầu | Như hiện nay, không đếm |
| Ẩn app lúc đang đếm | Quay lại thì tính theo giờ thật. Quá giờ đếm thì vào bài ngay |
| Tiếng hỏng hoặc chưa giải mã xong | Đếm không tiếng |

### Rủi ro: hạn 20 giây

Server cho mỗi máy 20 giây để vào bài, đếm ngược dùng khoảng 4,5 giây trong đó. Game chờ cố định 5 giây ở màn loading (đọc từ mã nguồn),
cộng thời gian nạp danh sách bài và chart, ước tính 1–3 giây. Như vậy còn dư khoảng 7 giây. Máy rất chậm có thể quá hạn, khi đó trận về
lại màn Ready.

1. Mod ghi vào nhật ký thời gian từ lúc bắt đầu tới lúc vào bài, để biết số thật trên điện thoại của bạn.
2. Khi Cloudflare build lại được, nâng hạn lên 30 giây. Alpha.3 không phải chờ việc này.

## 3. Dò PV boss

Nút **Check boss videos** trong mục 1v1 của cài đặt. Khi bấm, mod ghi vào nhật ký rồi mở hộp chia sẻ để bạn gửi cho người làm mod:

- Cấu tạo của các màn PV mà Phigros++ cho mod đọc: tên biến và kiểu dữ liệu
- Những video đang có sẵn trong bộ nhớ và số cảnh của game
- Mã của các bài có trong máy khớp với 8 PV

Phần dò chỉ đọc. Nó không mở cảnh nào của game, không chạm vào bản lưu, và không gửi gì đi nếu bạn không bấm chia sẻ.

## 4. Cách làm

| Cách | Được | Mất |
|---|---|---|
| **Lớp đen của mod nằm trên mọi cảnh** (chọn) | Che được lúc khựng, không đụng vào game | Phải tự gỡ đúng lúc, nên có hạn 8 giây |
| Sửa màn loading của game để nó tự hiện dần | Mượt nhất | Dễ hỏng khi game cập nhật |
| Đếm ngược ở server rồi mới báo bắt đầu | Không tốn vào hạn 20 giây | Phải cập nhật server, đang bị chặn |

- `mod/start.lua`: đếm ngược, lớp đen và tiếng. `match.lua` gọi nó thay vì gọi thẳng game; nó báo lại khi tới lúc mở bài.
- `mod/probe.lua`: phần dò.
- `mod/screens/between.lua`: dòng chữ thay cho nút Ready lúc đếm.
- Giao thức và server không đổi, nên alpha.2 và alpha.3 vẫn đấu được với nhau; người dùng alpha.2 vào bài sớm hơn vài giây.

## 5. Kiểm thử

- **Tự động:** số khớp mốc 0,5 / 1,7 / 2,9 giây; độ tối ở mỗi mốc; chỉ gọi mở bài đúng một lần, sau khi đen hẳn; mọi tình huống ở mục 2;
  nút không bấm được lúc đếm; lớp đen luôn biến mất; phần dò không gọi gì ngoài việc đọc; chỉ dùng những gì Phigros++ cho phép.
- **Bằng hình:** xuất ảnh từng mốc từ mod thật và gửi bạn xem trước khi phát hành.
- **Trên điện thoại:** một trận với máy, để xem tiếng có khớp số không, đoạn đen sang loading có êm không, và thời gian vào bài thật. Đây là
  những điều không kiểm tra được ở ngoài điện thoại.

## 6. Phát hành

`v0.1.0-alpha.3`. Bạn bấm Release trên GitHub như lần trước.
