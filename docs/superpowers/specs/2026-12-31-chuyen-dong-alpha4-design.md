# Thiết kế: chuyển động và âm thanh (bản alpha.4)

Ngày 31/12/2026. Trạng thái: **chờ duyệt**. Hình, nhịp và bộ âm thanh A đã duyệt ngày 31/12/2026 qua
[bản xem trước](../../giao-dien/chuyen-dong/README.md). [Kế hoạch lập trình](../plans/2026-12-31-chuyen-dong-alpha4.md).

Mục đánh dấu **[tự chọn]** là chỗ bản xem trước chưa nói tới, người viết tự quyết và có thể đổi. Những điều nói về Phigros++ được đọc
từ mã nguồn 1.13.1, chưa thử trên máy thật.

## 1. Mục đích

Đây là bản cuối nhóm mình làm trước khi giao mod cho molly. Các màn của alpha.3 đúng và dễ đọc nhưng đứng yên. Bản này cho
chúng chuyển động và có tiếng, để trận đấu có cảm giác như một phần của game.

**Có trong alpha.4**

- Chuyển động cho phòng chờ, đoạn mở màn có tung đồng xu, màn chọn–cấm và màn kết quả
- 9 tiếng của bộ A
- Nút **Reduce motion** trong cài đặt
- Không bốc microwav và Cereris nữa (lỗi chương 8)

**Không có:** đổi màu hay bố cục, chuyển động ở các màn khác, nền động (chờ video mẫu của bạn), PV boss (để molly).

**Coi là hỏng dù vẫn chạy:** chuyển động làm khó bấm hoặc khó đọc; làm mất lượt; một hiệu ứng lỗi làm hỏng màn hình; máy giật.

## 2. Cách làm

| Cách | Được | Mất |
|---|---|---|
| **Vẽ màn alpha.3 như cũ, chuyển động là lớp riêng dẫn tới đó** (chọn) | Hiệu ứng lỗi thì vẫn còn nguyên màn alpha.3. Tắt được. So được với alpha.3 bằng test | Đoạn mở màn và cộng điểm phải vẽ bản sao rồi gỡ đi |
| Viết lại từng màn, mỗi mảnh tự biết nó đang ở đâu theo thời gian, như bản xem trước | Mã gần với bản vẽ nhất | Vẽ lại mọi thứ ở mỗi khung hình, nặng cho điện thoại. Lỗi ở hiệu ứng là lỗi cả màn |
| Dùng Animator hoặc video dựng sẵn | Nhiều hiệu ứng hơn | Không dựng được từ mod, hoặc không khớp tên và điểm thật |

Từ cách đã chọn có ba điều chắc chắn:

1. Mọi chuyển động đều kết thúc đúng bố cục alpha.3.
2. Nút nhận bấm ngay ở vị trí cuối, không chờ hiệu ứng.
3. Hiệu ứng nào lỗi thì nhảy thẳng tới kết quả cuối, ghi nhật ký, trận vẫn tiếp tục.

## 3. Từng màn

Thời lượng, độ trễ và đường cong lấy theo [`alpha4.js`](../../giao-dien/chuyen-dong/alpha4.js), bản vẽ đã duyệt.

| Màn | Lúc vào | Lúc có việc xảy ra |
|---|---|---|
| **Phòng chờ** | Khung mở theo cạnh nghiêng, chữ trồi lên, mã phòng chạy chữ, số đếm tới giá trị thật | Người vào phòng: khung của họ mở ra. Ready: dấu tích hiện dần, vệt sáng, tia xanh. Nút lún khi bấm |
| **Mở màn** | Ba vệt trắng quét qua, tên màn hiện lớn, tung đồng xu, hai người bay về chỗ. 3,2 giây | Chạm bất kỳ đâu thì bỏ qua |
| **Chọn–cấm** | Bài mở ra lần lượt, đồng hồ đầy dần | Chọn: viền chạy quanh, nhãn rơi xuống, tia trắng. Cấm: dấu X vẽ từng nét, bài rung rồi tối đi. Sang lượt: ô trắng trượt, chữ cũ thay bằng chữ mới. 5 giây cuối: đồng hồ và thanh giờ đập đỏ. Bài quyết định: viền vàng |
| **Kết quả** | Acc từng bài chảy vào tổng, lộ người thắng, bay về màn kết quả alpha.3. Khoảng 5,5 giây | Chạm bất kỳ đâu thì bỏ qua. Máy người thua lặng hơn, không có mảnh vàng |

Khác bản xem trước ở hai chỗ nhỏ, vì điện thoại phải tạo mỗi chữ cái thành một mảnh riêng: **[tự chọn]**

- Chỉ tên màn, câu nhắc và tên người thắng hiện từng chữ cái. Tên bài trồi lên cả dòng.
- Tên có emoji hoặc chữ ghép dấu cũng trồi lên cả dòng, để không vỡ chữ.

### Quy tắc

- **Chạy một lần.** Vào màn thì chạy một lần. Sau đó chỉ phần thay đổi mới động.
- **Theo server.** Trạng thái mới tới giữa chừng thì phần liên quan nhảy tới kết quả mới nhất.
- **Mở lại game giữa trận** thì hiện ngay màn đang ở, không tung đồng xu hay cộng điểm lại.
- **Không tạo mảnh mới liên tục.** Đứng yên thì không có gì được tạo thêm.

### Khi có chuyện

| Tình huống | Xử lý |
|---|---|
| Lượt đầu 30 giây đã chạy trong lúc mở màn | Chạm để bỏ qua. Không chạm thì còn khoảng 27 giây. Server không đổi |
| Đối thủ, hoặc máy (nghĩ 2 giây), chọn xong trước khi mở màn hết | Mở màn chạy hết, rồi lượt chọn đó mới hiện với hiệu ứng của nó |
| Cấm cuối và bài quyết định tới cùng lúc | Cấm trước, bài quyết định sau 0,75 giây |
| Đối thủ rời trận trong lúc mở màn | Dừng mở màn, hiện màn kết quả |
| Thắng vì đối thủ rời | Không cộng điểm. Vào thẳng màn kết quả, có vương miện và tiếng thắng **[tự chọn]** |
| Thắng nhờ điểm số hoặc bài phân định | Cộng điểm như thường, rồi dòng "wins on score" hoặc "wins the tiebreak" như alpha.3 |
| Hòa | Cộng điểm, hiện "Draw", không ô trắng, không mảnh vàng, tiếng Ready **[tự chọn]** |
| Trận 5 bài | 4 bài đầu cộng nhanh hơn, tổng thời gian vẫn như trận 3 bài **[tự chọn]** |
| Rematch | Mở màn chạy lại từ màn kết quả |

### Reduce motion

Trong mục **1v1** của cài đặt, mặc định tắt. Bật lên thì các màn y hệt alpha.3, chỉ còn tiếng. **[tự chọn]**

## 4. Âm thanh

| Tiếng | Khi nào |
|---|---|
| ready | Một người Ready, đồng xu dừng |
| sweep | Ba vệt quét qua |
| tick | Đồng xu chạy, Acc đang cộng |
| pick, ban | Chọn hoặc cấm xong, của cả hai người. Bài quyết định dùng pick, nhỏ hơn |
| last | Mỗi giây trong 5 giây cuối |
| rise, win | Trước và lúc lộ người thắng |
| lose | Máy người thua |

- Tạo từ các bản thu CC0 đã ghi nguồn, tổng khoảng 250 KB, đặt ở `mod/sounds/`.
- To bằng nhạc nền của game, tắt nhạc thì tắt theo, giống tiếng tim. Tiếng hỏng thì chạy không tiếng.
- Tiếng tim của alpha.3 giữ nguyên. Nguồn của nó chưa ghi được; nếu muốn chắc về bản quyền trước khi giao cho molly thì có sẵn
  [một bản CC0](https://opengameart.org/content/heartbeat-single-sound) để thay.

## 5. Lỗi chương 8

Cốt truyện chương 8 có thể đổi microwav thành Crave Wave và Cereris thành The Chariot ~REVIIVAL~ lúc vào bài, làm trận kẹt ở màn
Ready. Mod bỏ hai bài này khỏi danh sách gửi lên server, nên không còn bốc trúng. Chỉ cần một trong hai người dùng alpha.4 là đủ, vì
server chỉ bốc bài cả hai cùng có.

## 6. Kiểm thử

- **Tự động:** mỗi màn sau khi chuyển động xong phải trùng từng mảnh với alpha.3, ở hai cỡ màn hình; bấm được ngay từ khung hình đầu;
  mọi tình huống ở mục 3; Reduce motion; hiệu ứng bị làm hỏng cố ý; không tạo mảnh khi đứng yên.
- **Bằng hình:** quay video từ **mã thật của mod**, không phải từ bản vẽ, và gửi bạn xem trước khi phát hành.
- **Trên điện thoại:** một trận với máy, để xem độ mượt và nghe tiếng. Hai điều này máy tính không thử được.

## 7. Phát hành

`v0.1.0-alpha.4`. Server không đổi, nên đấu được với người còn dùng alpha.3. Mở PR, gộp và phát hành: hỏi bạn từng bước như trước.
