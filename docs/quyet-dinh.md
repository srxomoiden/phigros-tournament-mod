# Những điều được quyết trong lúc làm

Kế hoạch và thiết kế không nói tới các điểm dưới đây, hoặc nói khác. Muốn đổi điểm nào thì cứ nói, đa số chỉ là một con số.

## Có thể ảnh hưởng tới người chơi

| Quyết định | Nếu chọn sai |
|---|---|
| Hết bài, màn của mod hiện 2 giây sau khi danh sách bài đã tải xong | Trên máy chậm, màn tải có thể đứng mãi. Cần thử điểm này trước tiên |
| Đối thủ còn kết nối nhưng không xong bài trong 2 phút sau khi mình xong thì coi là thoát bài | Người dừng lâu bị hỏi xử 0% hoặc đánh lại |
| Đang đánh mà mất kết nối quá 5 phút, đối thủ cũng chưa xong, thì coi là thoát bài | Bài dài hơn 5 phút khi mất mạng bị hỏi đánh lại |
| Phòng chưa có khách chờ chủ phòng 15 phút, kể cả khi chủ phòng đang ở app khác (kế hoạch ghi 5 phút) | Phòng của người đã tắt game còn nằm trong danh sách tới 15 phút |
| Trận xong, một người rời đi thì phòng còn 5 phút cho người kia xem kết quả, không Rematch được nữa | Không đáng kể |
| Khách bị rớt mạng ở phòng chờ được giữ chỗ 2 phút | Người khác muốn vào phải chờ |
| Danh sách quên phòng không báo lại trong 20 phút (phòng báo lại mỗi 10 phút) | Phòng biến khỏi danh sách nhưng vẫn vào được bằng mã |
| Tự vào phòng mà không nối được thì bỏ cuộc sau 2 lần (12–22 giây), quay lại trận cũ thì thử 40 lần | Mạng rất chậm phải bấm vào lại |
| Chọn–cấm xong, màn đó ở lại 5 giây hoặc tới khi bấm Continue | Mất 5 giây |
| Tên tự đặt tối đa 16 ký tự, điểm trong bài cũng cắt tên ở 16 ký tự | Tên dài bị cắt |
| Bản alpha không chống gian lận, điểm do máy mỗi người gửi | Người gian lận thắng |
| Chưa thử trên iOS | Có thể không chạy |
| Đếm ngược chiếm 4,6 giây trong 20 giây mà server cho để vào bài. Còn dưới 15 giây thì bỏ đếm, vào bài ngay | Máy tải bài chậm dễ bị tính là thoát hơn trước. Nhật ký ghi số giây để biết |
| Đang chơi bài riêng, hoặc vừa mở lại game giữa lúc vào bài, thì không đếm | Người đó vào bài mà không nghe đếm |
| Tiếng tim to bằng nguồn nhạc to nhất của menu, tắt nhạc thì tắt theo | Người tắt nhạc nhưng muốn nghe đếm thì không nghe được |
| Từ lúc màn hình đen, nhạc menu để game tự lo. Mod chỉ trả độ to cũ khi hủy đếm, hoặc khi bài đã vào và nhạc đó đã dừng | Có thể nghe nhạc bật lên thoáng qua lúc đen, hoặc nhạc menu im sau bài |
| Không thấy màn tải sau 8 giây thì màn đen tự mờ đi | Trên máy rất chậm có thể thấy thoáng qua cảnh game đang đổi |

## Bản alpha.4

| Quyết định | Giá phải trả nếu sai |
|---|---|
| Lúc tung đồng xu, người cầm máy luôn ở dòng trên. Thứ tự không làm lộ ai thắng | Hai tên có thể bay chéo nhau về chỗ |
| Đồng xu chạy trong 30 giây của lượt đầu, server không đổi | Không chạm để bỏ qua thì lượt đầu còn khoảng 27 giây |
| Chạm để bỏ qua thì bỏ luôn các tiếng của đoạn đó | Bỏ qua lúc cộng điểm thì không nghe tiếng thắng |
| Lúc có clip thì bỏ ảnh tĩnh bên dưới, clip tự hiện ảnh đó tới khi chạy | Clip không chạy được thì vẫn thấy ảnh. Không đọc được ảnh thì nền đen như alpha.3 |
| Tấm đen sau câu nhắc rộng hơn bản vẽ, đủ cho tên 24 ký tự | Nền bị che thêm một chút |
| **Rematch** và **Back to 1v1** chỉ nhận tap sau khi màn kết quả hiện xong nửa giây, để chạm đúp bỏ qua không làm rời phòng | Bấm rất nhanh thì phải bấm lại |
| Các tiếng to theo nhạc menu, tắt nhạc thì tắt theo, như tiếng tim | Người tắt nhạc không nghe được tiếng nào |

## Phải thử mới biết

- App chat có mở được link `phigrospp://` không. Trang mời luôn hiện mã phòng để nhập tay.
- Nhà mạng có chặn `workers.dev` không. Nếu có thì cần một tên miền riêng.
- Các bước trong trang Cloudflare viết theo tài liệu của họ, tên nút có thể khác.
- Lượt rà soát độc lập không so hình với bản vẽ, phần đó do người viết mã tự so.

- Tiếng tim có khớp số trên loa thật và tai nghe không dây không: máy tính không thử được độ trễ.
- Màn đen có liền mạch với màn tải thật của game không: game giả chỉ biết lúc nào màn tải hiện.
- Clip nền có chạy mượt và lặp liền trên điện thoại không, các chuyển động có làm máy yếu giật không.
- Nút **Check boss videos** thấy được gì. Video của game có thể chỉ nằm trong bộ nhớ khi đang ở đúng màn của nó.

## Không tốn gì nếu đổi

- Ở màn Ready, có người mất kết nối thì đồng hồ 60 giây dừng, quay lại thì đếm lại từ đầu. Hạn 2 phút vắng mặt cũng vậy.
- **Widen range** nới 1.0 ở mỗi đầu cho mỗi lần bấm, trong khoảng 1.0–18.0.
- Màn tạo trận đếm số bài thay vì số chart, và bấm vào con số thì gõ được.
- **Practice with a bot** dùng khoảng constant và số bài chọn lần cuối ở **Create a match**. Máy đánh ngang trình người chơi.
- Đối thủ chưa xong bài thì tổng của họ tính cả điểm đang có, và chưa ai được ghi là đang dẫn.
- Trong bài, điểm đối thủ là "..." cho tới khi có số đầu tiên. Bài phân định ghi "Tiebreak" và chỉ so bài đó.
- Đang chơi bài riêng mà trận chạy tiếp thì bị đưa ra khỏi bài, kèm dòng "Your match goes on".
- Bài vừa đánh được lưu lại, tắt game ngay sau bài vẫn gửi được khi mở lại.
- Hộp hỏi của mod hiện từng cái một, chỉ ở menu, và tự đóng khi hết tác dụng.
- Mod ghi lỗi của chính nó vào nhật ký để gửi kèm khi báo lỗi.
- Về mã: `mod.json` ghi tên máy chủ trần, `server/src/page.ts` giữ các trang web, tin `state` có thêm vài trường, `board.lua` tự theo dõi
  trận, test có thêm `luaparse`, `test/pack.sh`, đồng hồ chạy nhanh và cách khởi động lại server.

## Lỗi nhỏ để lại sau

Tìm thấy trong lượt rà soát độc lập, không làm hỏng trận đấu:

1. Hộp "Leave the match?" còn mở lúc bài bắt đầu sẽ hiện lại sau bài, trước câu hỏi xử 0%.
2. Đang trong trận mà tắt game, rồi mở game bằng link phòng khác: game về trận cũ nhưng không nói lý do.
3. Bấm rời phòng đúng lúc mất mạng thì server không biết: đối thủ chờ tới 2 phút, phòng trống nằm trong danh sách tới 15 phút.
4. Server từ chối một yêu cầu sai thì mod lại báo "The 1v1 server can't be reached".
5. Nếu cả hai máy đều mất hơn 20 giây để vào một bài thì trận cứ lặp giữa Ready và màn tải.
6. Chưa giới hạn số phòng mỗi người tạo, nên ai biết địa chỉ server cũng có thể dùng hết hạn mức miễn phí trong ngày.

Tìm thấy trong lượt rà soát alpha.4:

7. Nếu game không đặt được ảnh nền vào màn ban/pick (khó xảy ra) thì nền có thể trắng thay vì đen. Vẫn chọn và cấm được.
8. Ẩn app lâu giữa lúc tung đồng xu hoặc cộng điểm có thể để lại vài dòng lỗi vô hại trong nhật ký.

Đã sửa ở alpha.4:

- Cốt truyện chương 8 của game có thể đổi microwav và Cereris thành bài ẩn lúc vào chơi, và trận có thể kẹt ở màn Ready (đọc trên
  wiki của Rooms, chưa thấy trên máy thật). Hai bài này không còn được bốc nữa.
