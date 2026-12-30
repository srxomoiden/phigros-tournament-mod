# Thiết kế: đấu nhanh 1v1 chọn–cấm (bản alpha)

Ngày 30/12/2026. Trạng thái: **đã duyệt**.

Mục đánh dấu **[tự chọn]** là chỗ luật hoặc yêu cầu chưa nói tới, người viết tự quyết và có thể đổi.
Những điều nói về Phigros++ được đọc từ mã nguồn 1.13.1, chưa thử trên máy thật.

## 1. Mục đích

Hai người chơi Phigros++ ở hai nơi vào chung một phòng, chọn–cấm, đánh 3 hoặc 5 bài cùng lúc và nhận kết quả
ngay trong game, không phải tính tay.

Bản alpha phải trả lời được: mod có cài, chạy và dùng được cho một trận thật trên app hay không.

**Có trong bản này**

- Danh sách phòng, tạo phòng, vào phòng bằng danh sách, mã hoặc link
- Trận 3 bài và 5 bài, chọn–cấm, tính tổng Acc, phân thắng thua, đấu lại
- Xử lý mất mạng, thoát game, hết giờ
- Android; chữ trong mod bằng tiếng Anh

**Chưa có trong bản này**

- Giải lớn, nhánh đấu, ban tổ chức, khán giả, chat
- Tài khoản, bảng xếp hạng, lịch sử trận
- Chống gian lận: điểm do máy người chơi tự báo, bản alpha dành cho bạn bè
- iOS chưa được thử

**Coi là hỏng dù vẫn chạy:** tính sai người thắng; một người mất lượt đánh vì lỗi của mod; mod làm hỏng bài đang
chơi hoặc bản lưu của người chơi.

## 2. Máy chủ

### Vì sao không dùng máy chủ của Phigros++

| Cách | Kết quả |
|---|---|
| Gửi chọn–cấm qua phòng multiplayer có sẵn | Không được. Kênh đó phải ký bằng khóa tài khoản của người chơi, và Phigros++ không đưa khóa hay kênh này cho mod ngoài |
| Bám vào phòng có sẵn, chỉ đọc điểm | Vẫn cần server riêng cho chọn–cấm, và mỗi bài phải tự bấm Ready, Start |
| **Server riêng** (đã chọn) | Làm được toàn bộ, không phải chờ ai |
| Nhờ tác giả mở kênh cho mod | Làm được nếu tác giả đồng ý. Có thể hỏi song song |

Phần nối mạng của mod nằm trong một file riêng. Nếu sau này tác giả mở kênh, chỉ cần thay file đó và phần phòng,
không phải viết lại luật hay giao diện.

### Cloudflare Workers

- Một Worker, hai loại Durable Object: `Lobby` giữ danh sách phòng mở, `Match` giữ một phòng (mỗi mã một đối tượng).
- Server giữ luật: tung đồng xu, bốc bài, đếm giờ, cộng điểm. Mod chỉ hiển thị và gửi thao tác.
- Trạng thái trận được lưu sau mỗi thay đổi, nên server khởi động lại giữa trận thì trận vẫn còn.
- Hẹn giờ bằng alarm, WebSocket dùng Hibernation API, để không tốn thời gian chạy khi phòng im lặng.
- Gói miễn phí cho 100.000 yêu cầu và 13.000 GB-giây mỗi ngày
  ([bảng giá](https://developers.cloudflare.com/durable-objects/platform/pricing/)). Ước tính xấu nhất, một trận 3 bài
  dài 12 phút tốn khoảng 92 GB-giây, tức chừng 140 trận mỗi ngày. Hết hạn mức thì server từ chối cho tới 0 giờ UTC,
  không phát sinh tiền.
- Đưa lên bằng [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/): nối repo GitHub một lần
  trong trang Cloudflare, thư mục gốc `server`, nhánh `main`. Không phải lưu khóa nào trên GitHub.

**Rủi ro cần thử đầu tiên:** chưa xác nhận được các nhà mạng ở Việt Nam có vào được địa chỉ `*.workers.dev` hay
không. Việc đầu tiên sau khi có server là bạn và một người bạn mở link của nó bằng cả Wi-Fi lẫn 4G. Nếu bị chặn thì
cần một tên miền riêng, có trả phí hằng năm.

## 3. Luật của một trận

Theo file PDF. Phần bổ sung được đánh dấu.

### Bài hợp lệ

- Chỉ bài IN hoặc AT của game, constant nằm trong khoảng (tính cả hai đầu, bước 0,1).
- Cả hai người đã mở khóa.
- Constant trên hai máy phải giống nhau; khác nhau (do khác bản game) thì loại bài đó. **[tự chọn]**
- Không bốc IN và AT của cùng một bài hát.
- Cần ít nhất 5 bài hát cho trận 3 bài, 7 bài hát cho trận 5 bài. Thiếu thì không cho Ready, chủ phòng được mời nới
  khoảng. Khoảng đổi thì cả hai phải Ready lại.

### Chọn–cấm

| | Trận 3 bài | Trận 5 bài **[tự chọn]** |
|---|---|---|
| Bốc | 5 | 7 |
| Thứ tự | A chọn, B chọn, B cấm, A cấm | A chọn, B chọn, B chọn, A chọn, B cấm, A cấm |
| Còn lại | 1 bài quyết định | 1 bài quyết định |
| Thứ tự đánh | A chọn, B chọn, quyết định | theo thứ tự đã chọn, quyết định cuối |
| Tối đa | 300% | 500% |

- Đồng xu quyết định ai là A. Server tung.
- 30 giây mỗi lượt, tính theo đồng hồ server. Hết giờ thì server chọn ngẫu nhiên trong các bài còn lại.
- Bài đã chọn không bị cấm.
- Chạm vào bài rồi mới bấm Pick hoặc Ban. **[tự chọn]**

### Đánh bài

- Trước mỗi bài, kể cả bài đầu, có màn "Song 1 of 3": cả hai bấm Ready, hoặc tự bắt đầu sau 60 giây nếu cả hai còn
  kết nối. **[tự chọn]**
- Server gửi lệnh vào bài cho cả hai cùng lúc. Modifier tắt hết, Mirror được phép. **[tự chọn]**
- Không pause, không restart. Đánh lại từ màn kết quả của game không được tính, mod đưa về phòng. **[tự chọn]**
- Game vẫn tự dừng khi app bị ẩn (có cuộc gọi, chuyển app). Tổng thời gian dừng quá 30 giây trong một bài thì tính là
  thoát bài. **[tự chọn]**

### Tính điểm

- Acc một bài = `(100 × perfect + 65 × good) / số note`, đúng công thức của game.
- Server cộng và so bằng phân số nguyên, không làm tròn. Màn hình hiện 2 chữ số; nếu hai tổng nhìn giống nhau mà thật
  ra khác thì hiện thêm chữ số. **[tự chọn]**
- Mức chênh ghi trên màn hình là hiệu của hai tổng đang hiện, để người chơi tự trừ cũng ra đúng số đó. Người thắng vẫn do
  số chưa làm tròn quyết định.
- Bằng tổng Acc: so tổng điểm trong game.
- Vẫn bằng: bốc 1 trong 2 bài đã cấm, đánh thêm, so Acc rồi điểm của riêng bài đó. Vẫn bằng thì đánh nốt bài cấm còn
  lại. Vẫn bằng nữa thì hòa. **[tự chọn]** (PDF dừng ở bước bốc bài)

### Mất kết nối và thoát

| Chuyện xảy ra | Cách xử lý |
|---|---|
| Rớt mạng khi đang đánh | Cứ đánh tiếp. Mod nối lại và gửi kết quả sau |
| Rớt mạng khi chọn–cấm | Đồng hồ vẫn chạy, hết giờ thì chọn ngẫu nhiên |
| Thoát giữa bài, văng game, dừng quá 30 giây | Người còn lại chọn: tính 0% hoặc cả hai đánh lại bài đó. 30 giây không chọn thì đánh lại |
| Đánh xong mà đối thủ mất kết nối và chưa có kết quả | Chờ 30 giây, rồi hỏi như trên **[tự chọn]** |
| Không vào được bài trong 20 giây | Chưa ai đánh thì về lại màn Ready, không ai bị phạt. Đã có người đánh thì hỏi như trên **[tự chọn]** |
| Cả hai cùng thoát một bài | Đánh lại bài đó **[tự chọn]** |
| Vắng mặt quá 2 phút ở ngoài bài | Người còn lại thắng **[tự chọn]** |
| Bấm nút quay lại giữa trận | Hỏi xác nhận, đồng ý thì thua **[tự chọn]** |
| Cả hai mất kết nối 5 phút | Phòng đóng, không có kết quả **[tự chọn]** |

Mở lại game khi trận chưa kết thúc thì mod tự đưa về trận đó.

## 4. Phòng

- Tạo phòng: chọn khoảng constant, 3 hoặc 5 bài, và ai được vào (Anyone hoặc With the code). Khoảng chọn **trước** khi
  phòng được tạo.
- Mã 6 ký tự, bỏ các ký tự dễ nhầm (0, O, 1, I, L). Không phân biệt hoa thường.
- Người vào thấy khoảng constant trước khi vào; vào phòng nghĩa là đồng ý khoảng đó. Vào bằng link thì hiện hộp xác
  nhận có khoảng và số bài. **[tự chọn]**
- Invite mở bảng chia sẻ của Android với mã và link `https://<server>/r/<mã>`. Trang đó có nút mở game bằng
  `phigrospp://1v1/<mã>`, vì phần lớn app chat không cho bấm link kiểu `phigrospp://`, và link cài mod cho người chưa có. **[tự chọn]**
- Chủ phòng thoát ở phòng chờ thì phòng đóng. Khách thoát thì phòng mở lại. Phòng không có khách sau 15 phút thì đóng.
  **[tự chọn]**
- Đang ngồi trong phòng multiplayer có sẵn thì mod yêu cầu rời phòng đó trước, vì nó chặn lệnh vào bài.
- Sau trận, một người rời đi thì phòng còn 5 phút, để người đang mất mạng quay lại vẫn xem được kết quả.
- Sau trận, cả hai bấm Rematch thì đấu lại ngay với cùng luật: tung đồng xu và bốc bài mới.

**Tên người chơi** lấy từ hồ sơ phigros.tools (`tên#số`). Chưa có hồ sơ thì mod hỏi một tên và lưu lại, không có `#số`.
Avatar lấy từ game. Mod không có cách nào chứng minh danh tính, nên tên có thể bị mạo nhận. **[tự chọn]**

**Đấu thử với máy [tự chọn]:** bản alpha có thêm nút "Practice with a bot". Server đóng vai đối thủ: tự Ready, chọn–cấm
ngẫu nhiên, và nộp kết quả giả sau khi bạn đánh xong. Nhờ vậy bạn thử được trọn trận trên một điện thoại trước khi
rủ bạn bè. Tắt được bằng một dòng cấu hình khi hết giai đoạn thử.

## 5. Giao diện

Theo [bản xem trước đã duyệt](../../giao-dien/README.md) (duyệt ngày 30/12/2026). Dựng bằng `phigrospp.ui`, bộ giao
diện mà chính Phigros++ dùng, nên màu, phông và độ nghiêng đi theo game.

Khác với bản xem trước:

1. **Bỏ biểu tượng sao chép cạnh mã phòng.** Mod không được phép ghi vào clipboard. Invite mở bảng chia sẻ của Android,
   trong đó thường có mục sao chép.
2. **Biểu đồ khi tạo phòng chỉ đếm bài IN và AT**, vì luật chỉ bốc hai độ khó này.
3. **Thêm nút "Practice with a bot"** ở danh sách phòng.
4. **Hộp thoại dùng popup có sẵn của game**, nên hơi khác bản vẽ.
5. **Phòng "With the code" không hiện trong danh sách**, nên danh sách không có biểu tượng ổ khóa như bản vẽ.

Màn hình nào cũng phải đọc được trên máy 16:9 đến 20:9 và với tên dài 16 ký tự. Tên hoặc tên bài quá dài thì cắt bằng
dấu ba chấm.

Lối vào: một biểu tượng ở màn chọn chương, cạnh biểu tượng của multiplayer.

Cài đặt trong tab Phigros++: hiện điểm đối thủ khi đang đánh (mặc định bật), và nút "Share log" gửi nhật ký của mod qua
bảng chia sẻ, để bạn bè báo lỗi mà không cần máy tính.

## 6. Cấu trúc

```
mod/               thư mục được đóng gói vào mod.zip
  init.lua         lối vào, sự kiện của game
  net.lua          kết nối, nối lại, gửi và nhận
  match.lua        trạng thái trận phía người chơi, vào bài, gửi điểm
  pool.lua         danh sách bài đã mở khóa trong khoảng
  me.lua           tên, số, avatar và RKS của người chơi
  ask.lua          các hộp hỏi, mỗi lúc một hộp và không hiện trong bài
  board.lua        điểm hai bên trong lúc đánh
  text.lua         định dạng Acc, điểm, thời gian
  log.lua          nhật ký để gửi khi báo lỗi
  config.lua       địa chỉ server và phiên bản
  screens/         mỗi màn hình một file
  mod.json         xin quyền kết nối tới server
server/
  src/rules.ts     luật thuần: trạng thái + thao tác → trạng thái mới, không đụng mạng
  src/match.ts     Durable Object của một phòng
  src/lobby.ts     danh sách phòng
  src/wire.ts      kiểm tra tin nhận, đổi trạng thái thành tin gửi
  src/bot.ts       đối thủ máy
  src/index.ts     đường dẫn HTTP
  src/page.ts      trang chính và trang mời /r/<mã>
  test/
test/              kiểm thử phần Lua với môi trường game giả
```

### Giao thức

- `GET /rooms`: danh sách phòng mở. `POST /rooms`: tạo phòng, trả về mã.
- `wss://<server>/rooms/<mã>/ws`: JSON, mỗi tin có trường `t` như Rooms.
- Mỗi khi có thay đổi, server gửi **toàn bộ** trạng thái phòng. Mod vẽ lại từ đó, nên mất một tin hoặc nối lại cũng
  không lệch.
- Riêng điểm trong lúc đánh đi bằng tin nhỏ, tối đa 2 lần mỗi giây, mất thì bỏ.

| Mod gửi | Khi nào |
|---|---|
| `hello` | Vừa kết nối: phiên bản, tên, avatar, RKS, mã phiên nếu quay lại |
| `pool` | Vào phòng hoặc khoảng đổi: các bài hợp lệ kèm constant |
| `ready`, `range`, `choose`, `settle`, `rematch`, `leave` | Người chơi bấm |
| `started`, `score`, `result`, `quit` | Diễn biến bài đang đánh |

| Server gửi | Nội dung |
|---|---|
| `state` | Trạng thái phòng, bài phải vào, số giây còn lại của lượt |
| `welcome` | Mã phiên để quay lại |
| `score` | Điểm hiện tại của đối thủ |
| `error` | Mã lỗi, mod đổi thành câu dễ hiểu |

- Mỗi người có một mã phiên ngẫu nhiên do server cấp, lưu trong thư mục dữ liệu của mod, dùng để quay lại đúng chỗ.
  Mã này không hiện ra và không gửi cho đối thủ.
- Mỗi thao tác kèm số lượt hoặc số bài. Tin đến muộn hay gửi hai lần thì bị bỏ qua.
- Server từ chối tin quá 64 KB, tin sai dạng, và kết quả vô lý (số âm, không có note nào, điểm trên 1.000.000).
- Hai máy có số note khác nhau (khác bản chart) thì vẫn tính Acc theo số note của từng người, và ghi vào nhật ký.
- Phiên bản giao thức lệch nhau thì mod báo cần cập nhật.
- Mod chạy đè lên game: lỗi trong mod không được làm hỏng bài đang đánh. Mất server thì vẫn đánh hết bài bình thường.

## 7. Kiểm thử

| Lớp | Cách thử |
|---|---|
| Luật | Test từng luật ở mục 3, trận mẫu trong PDF (297,67 – 297,76), và hàng nghìn trận ngẫu nhiên kiểm tra luôn có đúng số bài và một kết quả |
| Server | Chạy Worker ngay trên máy, hai người chơi giả đánh trọn trận, kèm rớt mạng, nối lại, gửi trùng, hết giờ |
| Mod | Chạy mã Lua thật với game giả: đủ các luồng ở mục 3 và 4 |
| Quyền | Kiểm tra tự động rằng mod chỉ gọi những hàm Phigros++ cho phép |
| Máy thật | Bạn đấu thử với máy, rồi đấu với bạn bè theo danh sách kiểm tra đi kèm bản alpha |

Các lớp trên chạy tự động trên GitHub mỗi lần đẩy mã. Riêng giao diện, việc vào bài và popup chỉ kiểm chứng được trên
máy thật, nên bản đầu gửi bạn chỉ gồm mod nhỏ: mở màn hình, nối server, vào một bài. Chạy được rồi mới làm tiếp.

## 8. Phát hành

- Giấy phép AGPL-3.0, vì dùng lại mã của multiplayer.
- GitHub Actions đóng gói riêng thư mục `mod/` thành `mod.zip` và tạo release. Phigros++ chỉ cài bản release **mới nhất**
  và bỏ qua pre-release, nên bản alpha là release thường, số phiên bản dạng `v0.1.0-alpha.1`.
- Người chơi cài bằng `phigrospp://install/srxomoiden/phigros-tournament-mod` hoặc "Install from GitHub". Game sẽ cảnh báo
  mod chưa được duyệt và hỏi quyền kết nối tới server.
- Mỗi lần gộp vào `main` hoặc phát hành đều hỏi bạn trước.

**Việc cần bạn làm:** tạo tài khoản Cloudflare miễn phí, nối repo (có hướng dẫn từng bước), thử trên điện thoại.

## 9. Để người lập trình quyết

Tên hàm và cách chia nhỏ file, hiệu ứng chuyển cảnh, câu chữ tiếng Anh của lỗi, khoảng cách giữa các lần nối lại, công
cụ test.
