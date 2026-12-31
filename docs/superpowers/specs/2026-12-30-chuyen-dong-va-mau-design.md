# Thiết kế: chuyển động, màu, âm thanh và PV boss (bản alpha.4)

Ngày 30/12/2026. Trạng thái: **bản nháp, phạm vi đã đổi ngày 31/12/2026**. Alpha.4 giữ nguyên màu và bố cục của alpha.3, chỉ thêm chuyển động
cho phòng chờ và ban/pick, cùng âm thanh. Phần bảng màu, các màn khác và PV boss ở dưới không còn làm trong bản này.
Bản thiết kế mới sẽ viết sau khi [bản xem trước](../../giao-dien/chuyen-dong/README.md) được duyệt.

Mục đánh dấu **[tự chọn]** là chỗ yêu cầu chưa nói tới, người viết tự quyết và có thể đổi. Những điều nói về
Phigros++ được đọc từ mã nguồn 1.13.1 tới 1.13.3, chưa thử trên máy thật.

## 1. Mục đích

Mod đang chạy đúng nhưng đơn điệu: các màn hiện ra rồi đứng yên, hầu hết màu trắng xám. Bản này làm trận đấu sống động hơn.
Đếm ngược và đoạn vào bài đã tách ra [alpha.3](2026-12-30-dem-nguoc-design.md).

**Có trong alpha.4**

- Chuyển động và màu cho mọi màn của mod
- Nền động theo nền của game, ở phòng chờ, chọn–cấm và kết quả
- Âm thanh khi chọn, cấm, Ready và thắng trận
- PV boss trước các bài boss
- Nút **Reduce motion** trong cài đặt

**Còn chờ**

| Việc | Chờ gì |
|---|---|
| Nền động | Video mẫu nền của game, bạn sẽ gửi |
| PV boss | Duyệt bước ghi lại PV ở mục 5, rồi kết quả của nó |

**Coi là hỏng dù vẫn chạy:** chuyển động làm khó đọc hoặc khó bấm; làm chậm lượt chọn–cấm; làm giật lúc đang đánh.

## 2. Đã chốt với bạn

| Việc | Lựa chọn |
|---|---|
| Tông màu | B, màu nhạt |
| Mức chuyển động | Như video xem trước, kèm nút giảm chuyển động |
| Nền | Đổi theo nền động của game, theo video mẫu |
| Đếm ngược ở bài có PV boss | Chiếu PV và **không** đếm |
| Âm thanh | Người làm mod tự tạo, không lấy từ game |
| Nguồn PV boss | PV có sẵn trong game trên máy người chơi. Không đưa video vào repo hay bản phát hành |
| Bỏ qua PV | Khi cả hai cùng bấm Skip |
| Bài và độ khó có PV | 8 bài bạn gửi, mọi độ khó |

## 3. Cách làm

| Cách | Được | Mất |
|---|---|---|
| **Mod tự di chuyển các mảnh sẵn có mỗi khung hình** (chọn) | Giữ nguyên bố cục, bấm được ngay cả khi đang chuyển động, tắt được, thử được bằng test | Phải tự viết phần tính nhịp |
| Dùng Animator và ParticleSystem của Unity | Hiệu ứng phong phú hơn | Khó dựng từ mã Lua, và không thử được ngoài điện thoại |
| Chiếu video dựng sẵn | Dễ làm đẹp | Nặng, không khớp tên và điểm thật, không bấm được |

Phần mới, mỗi phần một file:

- `mod/motion.lua`: các đường cong thời gian và một danh sách chuyển động đang chạy, cập nhật ở mỗi `update`
- `mod/sound.lua`: các tiếng của mod
- Nền động và PV boss: chốt sau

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
- Mảng màu lớn chỉ phủ khoảng một phần ba độ đậm. Nền trong bản vẽ chuẩn (hai vệt màu nhạt) sẽ được thay theo video mẫu.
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
phần hiện ra bằng mờ dần 0,2 giây. Màu và đếm ngược vẫn còn.

## 5. PV boss

### Điều đã biết

- Các màn PV của game có mặt trong danh sách mod được đọc, nên có cơ sở để thử.
- **Đã có mod làm được việc này:** [Boss cinematics](https://github.com/ggmolly/phigrospp-boss-cinematics) của tác giả Phigros++ (giấy phép
  AGPL-3.0, cùng loại với repo này). Game giữ mỗi PV trong một cảnh riêng, cảnh đó tự mở bài khi chiếu xong. Mod kia mở cảnh bằng
  `SceneManager.LoadScene`, rồi chặn đúng lúc cảnh đòi mở bài. Tác giả ghi là không ghi gì vào bản lưu.
- Mod mình có thể đi cùng đường đó và mở bài của trận khi PV xong. Người chơi không phải cài thêm Boss cinematics.
- Nó có 6 trong 8 bài đã chốt. Hai bài còn lại có video tên "intro", chưa biết game giữ ở đâu.
- **PV của game không phải video chạy một mạch.** Bài thì phải chạm để bắt đầu, bài thì phải giữ ngón tay giữa hai đoạn, bài thì phải
  chọn độ khó. Trong trận, mod nên tự làm các bước này thay người chơi. **[tự chọn]** Chưa biết làm được với cảnh nào.
- Bài chưa mở khóa thì không có trong khoảng bài chung của hai người, nên không gặp cảnh bị khóa.
- Nếu không được, mod tự vẽ đoạn mở màn boss dài khoảng 4 giây từ bìa bài: tắt đèn, chữ BOSS, tên bài.

### Báo cáo dò đầu tiên (alpha.3, trên điện thoại)

- Tìm thấy đủ 8 bài, bài nào cũng có EZ, HD, IN, AT.
- Ở ngoài cảnh PV thì không có video nào trong bộ nhớ. Vậy phải mở đúng cảnh, không lấy riêng video ra được.
- Đọc được trình phát video của các cảnh, nên mod biết PV dài bao lâu và xong lúc nào.
- Phigros++ không cho mod bấm nút của game. Mod gọi được lệnh của chính cảnh đó, nhưng nút dò của alpha.3 không ghi tên lệnh.
- Một trong hai bài còn thiếu có lớp mở khóa nhưng rỗng, nên chưa biết PV của nó phát ở đâu.

### Đề xuất, chưa duyệt: ghi lại PV

Nút **Record boss videos** trong mục 1v1, thay cho **Check boss videos**. Bật lên thì mod chỉ quan sát và ghi vào nhật ký: tên cảnh,
video nào bắt đầu và dài bao lâu, lệnh nào của cảnh chạy khi người chơi chạm. Mod không mở cảnh và không gọi lệnh nào. Người thử xem
6 PV bằng Boss cinematics, vào chơi 2 bài còn lại, rồi gửi nhật ký. Tự tắt sau 15 phút.

Cách khác là không cần ghi: mở cảnh PV rồi để mỗi người tự chạm như trong game. Làm ngay được với 6 bài, nhưng hai người xem lệch nhau.

### Cần thêm

- Server có một giai đoạn chiếu PV trước khi vào bài, tối đa 60 giây, kết thúc khi cả hai xem xong hoặc cùng bấm Skip.
- Hết PV thì crossfade sang màn loading, không đếm ngược.
- Server cập nhật được bình thường: các lần build của `main` đều thành công.
- Phần này viết tiếp khi có kết quả ghi lại PV.

## 6. Kiểm thử

- **Tự động:** mỗi màn sau khi chuyển động xong phải trùng bố cục hiện tại; bấm giữa lúc chuyển động vẫn trúng; trạng thái mới tới giữa
  chừng; Reduce motion; không tạo mảnh mới khi đứng yên; chỉ dùng những gì Phigros++ cho phép.
- **Bằng hình:** xuất ảnh từng mốc từ mod thật, so với bản vẽ chuẩn, và gửi bạn xem trước khi phát hành.
- **Trên điện thoại:** một trận với máy để xem độ mượt và âm thanh.
