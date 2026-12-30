# Thiết kế: chuyển động, màu và đếm ngược (bản alpha.3)

Ngày 30/12/2026. Trạng thái: **chờ duyệt**.

Mục đánh dấu **[tự chọn]** là chỗ yêu cầu chưa nói tới, người viết tự quyết và có thể đổi. Những điều nói về
Phigros++ được đọc từ mã nguồn 1.13.1, chưa thử trên máy thật.

## 1. Mục đích

Mod đang chạy đúng nhưng đơn điệu: các màn hiện ra rồi đứng yên, hầu hết màu trắng xám, và vào bài thì bị giật từ
màn của mod sang game. Bản này làm trận đấu sống động hơn và nối liền đoạn vào bài.

**Có trong alpha.3**

- Chuyển động và màu cho mọi màn của mod
- Đếm ngược theo nhịp tim trước mỗi bài, rồi crossfade sang màn loading của game
- Nút **Reduce motion** trong cài đặt
- Phần dò PV boss: chỉ đọc và ghi nhật ký, chưa chiếu gì

**Để bản sau:** chiếu PV boss (mục 6). Các tính năng mới khác đang tạm hoãn.

**Coi là hỏng dù vẫn chạy:** chuyển động làm khó đọc hoặc khó bấm; làm chậm lượt chọn–cấm; làm giật lúc đang đánh;
người chơi kẹt sau màn đếm ngược; một máy bị tính là rời bài vì đếm ngược.

## 2. Đã chốt với bạn

| Việc | Lựa chọn |
|---|---|
| Tông màu | B, màu nhạt |
| Mức chuyển động | Như video xem trước, kèm nút giảm chuyển động |
| Đếm ngược | 3 nhịp, trước mọi bài. Bài có PV boss thì chiếu PV và **không** đếm |
| Tiếng tim | Tệp bạn gửi, bạn xác nhận được dùng tự do. Nguồn sẽ ghi vào README khi bạn cho biết |
| Nguồn PV boss | PV có sẵn trong game trên máy người chơi. Không đưa video vào repo hay bản phát hành |
| Bỏ qua PV | Khi cả hai cùng bấm Skip |
| Bài và độ khó có PV | 8 bài bạn gửi, mọi độ khó |

## 3. Cách làm

| Cách | Được | Mất |
|---|---|---|
| **Mod tự di chuyển các mảnh sẵn có mỗi khung hình** (chọn) | Giữ nguyên bố cục, bấm được ngay cả khi đang chuyển động, tắt được, thử được bằng test | Phải tự viết phần tính nhịp |
| Dùng Animator và ParticleSystem của Unity | Hiệu ứng phong phú hơn | Khó dựng từ mã Lua, và không thử được ngoài điện thoại |
| Chiếu video dựng sẵn | Dễ làm đẹp | Nặng, không khớp tên và điểm thật, không bấm được |

Ba phần mới, mỗi phần một file:

- `mod/motion.lua`: các đường cong thời gian và một danh sách chuyển động đang chạy, cập nhật ở mỗi `update`
- `mod/screens/start.lua`: màn đếm ngược và crossfade
- `mod/probe.lua`: phần dò PV

Bố cục cuối cùng của mỗi màn giữ nguyên như bản đã duyệt: mọi chuyển động đều kết thúc đúng vị trí cũ. Nhờ vậy các test
bố cục hiện có vẫn dùng được. Ngoại lệ duy nhất là thanh tổng điểm giữa hai bài: phần của người dẫn rộng hơn (60%, máy hẹp 55%),
hòa thì chia đôi. **[tự chọn]**

**Bản vẽ chuẩn** là `docs/giao-dien/chuyen-dong/`. Thời lượng, đường cong và kích thước trong `scenes.js` ở đó là giá trị cần bám theo.

## 4. Chuyển động và màu

### Màu

| Vai trò | Mã | Dùng ở |
|---|---|---|
| Mình | `#96E2FF` | Viền, lượt của mình, nút chính, điểm thắng của mình |
| Đối thủ | `#FF9EAC` | Như trên, cho đối thủ |
| Điểm nhấn | `#F0E296` | Decider, bài sắp đánh, vương miện, mức thắng |
| Cấm, sắp hết giờ | `#E54D54` | Dấu gạch, nhãn Ban, 5 giây cuối |

- Mỗi người luôn thấy mình màu xanh, đối thủ màu hồng, bất kể ai là chủ phòng.
- Nền tối giữ như cũ, thêm hai vệt màu rất nhạt ở hai bên. Mảng màu lớn chỉ phủ khoảng một phần ba độ đậm.
- Màu không bao giờ là dấu hiệu duy nhất: chữ Ready, Pick, Ban và dấu cộng trừ vẫn có.

### Từng màn

| Màn | Lúc vào | Lúc có việc xảy ra | Lúc chờ |
|---|---|---|---|
| Danh sách, tạo phòng | Các hàng trượt vào lần lượt | Phòng mới trượt vào, nút lún xuống khi bấm | Nút chính quét sáng |
| Phòng chờ | Hai người trượt vào từ hai bên, chữ VS đập vào giữa | Ready thì thẻ tràn màu của người đó. Cả hai Ready thì tung đồng xu | Vệt sáng chạy chậm trên thẻ chưa Ready |
| Chọn–cấm | Năm hoặc bảy thẻ rơi xuống lần lượt | Chọn: viền màu, quét sáng, mảnh vỡ. Cấm: gạch chéo, rung, xám đi. Bài cuối sáng vàng | Bìa trôi nhẹ, thanh giờ theo màu người đang chọn, 5 giây cuối đập đỏ |
| Trong bài | Không có | Hai hàng đổi chỗ khi vượt điểm, mức chênh nảy lên | Đứng yên |
| Giữa hai bài | Các hàng trượt vào | Acc chạy số, hai màu kéo co theo tổng điểm rồi dừng ở mức dẫn | Hàng Up next sáng nhẹ |
| Kết quả | Tổng điểm chạy tới số cuối trong 1,6 giây | Vương miện rơi xuống, màu người thắng tràn vào | Vệt sáng trên tổng người thắng |

### Quy tắc

- **Bấm được ngay.** Chuyển động không khóa nút. Thẻ nhận tap ở vị trí cuối của nó.
- **Không chạy lại.** Mỗi chuyển động vào màn chỉ chạy một lần. Khi server gửi trạng thái mới, chỉ phần thay đổi mới động.
- **Theo server.** Nếu trạng thái mới tới lúc chuyển động trước chưa xong thì nhảy thẳng tới kết quả mới nhất.
- **Đồng xu** dài 1,7 giây và chạy trên màn chọn–cấm, trong lúc lượt đầu 30 giây đã tính. Bấm bất kỳ đâu thì bỏ qua. **[tự chọn]**
- **Trong bài phải nhẹ.** Bảng điểm chỉ cập nhật khi có số mới hoặc khi đang đổi chỗ, không có mảnh vỡ hay vệt sáng.
- **Không tạo mảnh mới liên tục.** Mảnh vỡ lấy từ một nhóm dùng lại, tối đa 48 mảnh. **[tự chọn]**

### Reduce motion

Cài đặt mới trong mục 1v1, mặc định tắt. Khi bật: bỏ trượt, rung, mảnh vỡ, đồng xu và mọi chuyển động lúc chờ; các
phần hiện ra bằng mờ dần 0,2 giây. Màu và đếm ngược vẫn còn, nhưng số 3, 2, 1 không phóng to.

## 5. Đếm ngược và vào bài

Trình tự trên mỗi máy, tính từ lúc server báo bắt đầu bài:

| Giây | Việc |
|---|---|
| 0 | Màn đếm ngược hiện dần trong 0,3 giây: bìa bài làm nền, tên bài, độ khó, "Song 2 of 3" |
| 0,5 | Số **3**, nhịp tim thứ nhất |
| 1,7 | Số **2** |
| 2,9 | Số **1** |
| 4,1 | Nhịp thứ tư, số biến mất, đường nhịp tim duỗi thẳng thành đường phán định. Ngay sau đó mod gọi game mở bài ở phía dưới |
| Khi màn loading của game hiện ra | Màn đếm ngược mờ dần trong 0,75 giây để lộ màn loading |

- **Vì sao hết giật.** Hiện tại mod gọi game mở bài ngay khi hai người Ready, và game phải mở danh sách bài trước, nên có một nhịp khựng và
  danh sách bài có thể lóe lên.
  Màn đếm ngược nằm trên cùng, sống qua lúc đổi cảnh, và chỉ mờ đi khi màn loading đã sẵn sàng bên dưới.
- **Màn loading** là màn giới thiệu bài của game, dài khoảng 5 giây. Người chơi nào bật **Reduce load times** của Phigros++ thì
  không có màn này, khi đó crossfade thẳng vào bài.
- **Âm thanh và số khớp nhau.** Số chạy theo vị trí đang phát của tệp tiếng. Nếu không phát được tiếng thì chạy theo đồng hồ.
- **Tệp tiếng** cắt còn 5,3 giây, một kênh, Ogg Vorbis, khoảng 40 KB, đặt ở `mod/sounds/heartbeat.ogg`. Độ to theo nhạc nền của game.
  `test/pack.sh` được sửa để chỉ cho thêm đúng tệp này.

### Khi có chuyện

| Tình huống | Xử lý |
|---|---|
| Màn loading không hiện sau 8 giây kể từ lúc gọi mở bài | Màn đếm ngược tự mờ đi, ghi nhật ký. Người chơi không bao giờ bị kẹt |
| Trận kết thúc hoặc đối thủ rời lúc đang đếm | Dừng tiếng, màn đếm ngược mờ đi, hiện màn đúng với trạng thái mới |
| Mở lại game hoặc nối lại khi bài đã bắt đầu | Bỏ đếm ngược, vào bài ngay |
| Ẩn app lúc đang đếm | Quay lại thì tính theo giờ thật, hết giờ đếm thì vào bài ngay |
| Tệp tiếng hỏng hoặc chưa giải mã xong | Đếm ngược không tiếng |

### Rủi ro: hạn 20 giây

Server cho mỗi máy 20 giây để vào bài. Đếm ngược dùng 4 giây trong số đó. Game chờ cố định 5 giây ở màn loading (đọc từ mã nguồn), cộng thời gian
nạp danh sách bài và chart, ước tính 1–3 giây. Như vậy còn dư khoảng 8 giây. Máy rất chậm có thể quá hạn. Cách xử lý:

1. Mod ghi vào nhật ký thời gian từ lúc bắt đầu tới lúc vào bài, để biết số thật trên điện thoại của bạn.
2. Khi Cloudflare build lại được, nâng hạn lên 30 giây. Alpha.3 không phải chờ việc này.

## 6. PV boss

### Phần dò trong alpha.3

Nút **Check boss videos** trong cài đặt 1v1. Khi bấm, mod ghi vào nhật ký rồi mở hộp chia sẻ để bạn gửi cho người làm mod:

- Cấu tạo của các màn PV mà Phigros++ cho mod đọc: tên biến và kiểu dữ liệu
- Những video và cảnh game đang có sẵn trong bộ nhớ
- Mã của các bài khớp với 8 PV

Phần dò chỉ đọc. Nó không mở cảnh nào của game, không chạm vào bản lưu, và không gửi gì đi nếu bạn không bấm chia sẻ.

### Điều đã biết

- Các màn PV của game có mặt trong danh sách mod được đọc, nên có cơ sở để thử.
- Mod không có cách nạp thẳng video theo tên. Nhiều khả năng phải mở cảnh PV của game, mà cảnh đó có bước mở khóa bài và ghi bản lưu.
  Chỉ làm nếu chặn được chắc chắn bước ghi đó.
- Nếu không được, mod tự vẽ đoạn mở màn boss dài khoảng 4 giây từ bìa bài: tắt đèn, chữ BOSS, tên bài.

### Bản sau cần thêm

- Server có một giai đoạn chiếu PV trước khi vào bài, tối đa 60 giây, kết thúc khi cả hai xem xong hoặc cùng bấm Skip.
- Hết PV thì crossfade sang màn loading, không đếm ngược.
- Cần Cloudflare build được để cập nhật server. Sẽ có bản thiết kế riêng sau khi có kết quả dò.

## 7. Kiểm thử

- **Tự động:** mỗi màn sau khi chuyển động xong phải trùng bố cục hiện tại; bấm giữa lúc chuyển động vẫn trúng; trạng thái mới
  tới giữa chừng; Reduce motion; số khớp mốc 0,5 / 1,7 / 2,9 giây; năm tình huống ở mục 5; không tạo mảnh mới khi đứng yên;
  chỉ dùng những gì Phigros++ cho phép.
- **Bằng hình:** xuất ảnh từng mốc từ mod thật, so với bản vẽ chuẩn, và gửi bạn xem trước khi phát hành.
- **Trên điện thoại:** một trận với máy để xem độ mượt, tiếng có khớp số không, và crossfade có liền không. Đây là ba điều
  không kiểm tra được ở ngoài điện thoại.

## 8. Phát hành

`v0.1.0-alpha.3`, bạn bấm Release trên GitHub như lần trước. Giao thức với server không đổi, nên người dùng alpha.2 và alpha.3 vẫn đấu
được với nhau; người dùng alpha.2 sẽ vào bài sớm hơn khoảng 4 giây.
