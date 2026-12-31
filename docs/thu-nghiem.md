# Thử bản alpha trên máy thật

Mọi thứ dưới đây đã chạy đúng với một game giả và server thật trên máy tính. Trên điện thoại, bản `v0.1.0-alpha.1` đã đấu
trọn một trận 3 bài với máy và một trận 3 bài giữa hai người; các mục đã chắc chắn chạy được thì đánh dấu sẵn.
Đánh dấu từng mục, chỗ nào sai thì chụp màn hình và gửi log (xem cuối trang).

## Trước khi thử

- [x] Server đã chạy ([hướng dẫn](cai-dat-server.md)) và mở được địa chỉ của nó bằng điện thoại
- [x] Phigros++ từ bản 1.13.1
- [x] Cài mod: mở `phigrospp://install/srxomoiden/phigros-tournament-mod`, hoặc chép link repo rồi bấm **Install from
      GitHub** trong tab Mods. Game báo mod chưa được duyệt và hỏi quyền kết nối: đồng ý cả hai

## 1. Một mình, với máy (khoảng 10 phút)

- [x] Màn chọn chương có thêm biểu tượng hai thanh kiếm
- [ ] Bấm vào thì hiện màn **1v1**, chữ và nút không bị cắt hay chồng lên nhau
- [ ] **Create a match**: chỉnh được khoảng constant, số bài phù hợp thay đổi theo. Rồi bấm nút quay lại
- [x] **Practice with a bot** rồi **Start**: vào phòng chờ, bấm **Ready**
- [x] Chọn–cấm: chạm một bài, bấm **Pick** hoặc **Ban**. Đồng hồ chạy đều, máy tự chọn sau vài giây
- [x] Bấm **Ready** ở màn "Song 1 of 3": game tự vào đúng bài và đúng độ khó
- [ ] Đếm số giây từ lúc màn "Song 1 of 3" tắt tới lúc nốt đầu tiên hiện ra. Quá 20 giây thì đối thủ sẽ thấy bạn như đã
      thoát cho tới khi bạn vào được bài, và mình cần biết con số này
- [ ] Trong bài: điểm hai bên hiện ở bên trái, không che nốt, không làm giật
- [ ] Hết bài: màn kết quả của game hiện đủ, kỷ lục vẫn được lưu
- [x] **Quan trọng nhất:** quay về danh sách bài, màn tải phải tắt, rồi khoảng 2 giây sau hiện màn "Song 2 of 3". Nếu màn
      tải đứng mãi thì ghi lại, đây là chỗ dễ sai nhất
- [x] Đánh hết 3 bài: màn kết quả cộng đúng tổng Acc
- [ ] **Rematch** đấu lại được, **Back to 1v1** về danh sách
- [ ] Bấm nhanh hai lần vào **Ready**: vẫn là sẵn sàng, không bị hủy
- [ ] Một trận nữa: thoát giữa bài, máy sẽ cho đánh lại bài đó

## 2. Với một người bạn ở mạng khác

- [ ] Tạo phòng, bấm **Invite**, gửi link qua app chat. Bạn của bạn mở link và vào được phòng
- [ ] Phòng để **Anyone** hiện trong danh sách của người kia; phòng **With the code** thì không, nhưng nhập mã vào được
- [ ] Trận 3 bài: hai máy vào bài cùng lúc, kết quả giống nhau ở hai bên
- [ ] Trận 5 bài
- [ ] Tắt mạng một máy khoảng 10 giây giữa bài rồi bật lại: vẫn đánh tiếp, kết quả vẫn được tính
- [ ] Tắt mạng rồi đánh hết bài, tắt hẳn game, bật mạng và mở lại sau khoảng 40 giây: bài vừa đánh vẫn được tính
- [ ] Bấm **Invite** rồi ở lại app chat vài phút: quay lại game vẫn thấy phòng
- [ ] Một người thoát giữa bài: người kia đánh xong thì được hỏi **Count 0%** hay **Play again**. Thử cả hai
- [ ] Tắt hẳn game giữa trận rồi mở lại: tự về trận đó
- [ ] Chuyển sang app khác hơn 30 giây giữa bài: bài đó tính là thoát
- [ ] Thử bằng 4G của nhà mạng khác

## 3. Đếm ngược (bản alpha.3)

Đã thử một trận 3 bài với máy trên Phigros++ 1.13.3, Android 16: cả ba bài đều đếm rồi vào được bài, nhật ký không có lỗi. Màn tải
hiện sau lúc đen 0–0,7 giây, bài bắt đầu 10–10,7 giây sau khi cả hai Ready (hạn là 20 giây).

Một trận với máy là thử được gần hết. Hai người dùng hai bản khác nhau (alpha.2 và alpha.3) vẫn đấu được với nhau.

- [ ] Cả hai bấm **Ready**: nút đổi thành dòng "You're both ready", rồi 3, 2, 1 hiện lên và màn hình tối dần
- [ ] Mỗi số hiện đúng lúc nghe nhịp tim. Nếu lệch, ghi lại số tới trước hay tiếng tới trước
- [ ] Sau số 1 màn hình đen hẳn, rồi màn tải của game hiện dần lên, không giật và không nháy màn nào khác
- [ ] Nhạc menu nhỏ dần rồi tắt hẳn khi màn hình đen, không bật lên lại lúc đen hay ở màn tải. Hết bài, quay về menu thì nhạc to như cũ
- [x] Đen quá 8 giây mà chưa thấy màn tải thì ghi lại
- [ ] Bật **Reduce load times** của Phigros++ rồi thử lại: từ đen vào thẳng bài
- [ ] Tắt nhạc nền trong cài đặt của game: tiếng tim cũng tắt. Bật lại thì có tiếng, to vừa phải so với nhạc
- [ ] Đang đếm thì chuyển sang app khác vài giây rồi quay lại: vào bài ngay, không kẹt màn đen
- [ ] Hai người: một người rời trận lúc đang đếm thì máy kia sáng lại và báo thắng, không vào bài
- [x] Hết trận, bấm **Share log**: gửi mình các dòng `started, ... s after both were ready`. Số giây càng gần 20 thì càng dễ bị
      tính là thoát
- [ ] Cài đặt, tab **Phigros++**, mục **1v1**, bấm **Check boss videos** hai lần, gửi mình cả hai: một lần ở màn chọn chương,
      một lần sau khi mở chương có bài boss

## 4. Chuyển động, âm thanh và nền (bản alpha.4)

Chưa thử trên điện thoại. Một trận với máy là đủ cho gần hết, trừ các mục có hai người. Bản alpha.3 và alpha.4 vẫn đấu được với nhau.

- [ ] Phòng chờ: khung mở ra theo cạnh nghiêng, chữ trồi lên. Bấm **Ready** ngay lúc nút còn đang mở: vẫn nhận
- [ ] Hai bên Ready: ba vệt quét qua, đồng xu chạy qua lại rồi dừng ở người chọn trước, tên hai người bay về đúng chỗ, không nháy, không thấy hai bản chồng lên nhau
- [ ] Lần nữa, chạm màn hình lúc đồng xu đang chạy: vào thẳng ban/pick
- [ ] **Nền ban/pick**: lưới kính mờ, chỉ viền sáng theo sóng, lặp lại không khựng. Nếu lưới đứng yên hoặc nền đen thì gửi log
- [ ] Chữ vẫn dễ đọc khi sóng sáng đi qua
- [ ] Chọn, cấm, bài quyết định: mỗi thứ có hiệu ứng và tiếng riêng, máy không giật
- [ ] 5 giây cuối của lượt: đồng hồ đập đỏ, mỗi giây một tiếng
- [ ] Hết trận: Acc từng bài cộng vào tổng, rồi mới lộ người thắng, rồi bay về màn kết quả
- [ ] Hai người: máy người thắng có mảnh vàng, máy người thua lặng hơn
- [ ] Chạm giữa lúc cộng điểm: về thẳng màn kết quả, **Rematch** bấm được ngay
- [ ] Độ to của tiếng so với nhạc menu. Tắt nhạc trong game thì các tiếng này cũng tắt
- [ ] Cài đặt, tab **Phigros++**, mục **1v1**, bật **Reduce motion**: các màn hiện ngay như alpha.3, nền ban/pick đứng yên, vẫn có tiếng
- [ ] Ẩn app giữa lúc tung đồng xu rồi quay lại: không có gì kẹt trên màn

## Gửi lỗi

1. Vào cài đặt của game, tab **Phigros++**, mục **1v1**, bấm **Share log** ngay sau khi gặp lỗi (tắt game là mất log).
2. Vào tab **Mods**, bấm **Share the log** để gửi thêm nhật ký của chính Phigros++. Nếu mod không hiện ra chút nào thì chỉ
   có nhật ký này.
3. Gửi kèm: ảnh màn hình, lúc đó đang làm gì, tên máy và bản Android.

Log của mod có mã phòng và id bài đã đánh, không có mã phiên hay thông tin tài khoản. Log của Phigros++ do game ghi, nên chỉ
gửi cho người làm mod, đừng đăng công khai.
