# Bản xem trước chuyển động

Đây là bản vẽ thử, **chưa phải ảnh chụp từ mod**. Tên bài, người chơi, ảnh bìa và số liệu đều là mẫu.

## Bản cho alpha.4 (31/12/2026, đã duyệt với bộ âm thanh A)

Giữ nguyên màu, bố cục và chữ của alpha.3, chỉ thêm chuyển động cho phòng chờ, đoạn mở màn, màn ban/pick và màn kết quả.

Nền kính mờ có viền phát sáng của màn ban/pick thêm sau, cũng đã duyệt. Độ cong của lưới và nhịp sóng đo từ một video quay màn hình game (nền
của Desultory Signals), không lấy hình nào của game. `nen.js` là bản vẽ, lệnh này xuất clip lặp và ảnh tĩnh cho mod:

```bash
node docs/giao-dien/chuyen-dong/film.mjs lights mod/lights.mp4 mod/lights.jpg
```

| | |
|---|---|
| ![Tung đồng xu](alpha4-1-dong-xu.jpg) | ![Vào ban/pick](alpha4-2-mo-man.jpg) |
| ![Chọn](alpha4-3-chon.jpg) | ![Cấm](alpha4-4-cam.jpg) |
| ![Cộng điểm từng bài](alpha4-5-cong-diem.jpg) | ![Chiến thắng](alpha4-6-chien-thang.jpg) |

`alpha4.js` là bản vẽ. Dựng lại video cần Playwright, ffmpeg, một bản clone của Phigros++ ở `PHIGROSPP` và các gói âm thanh ở `SOURCES`:

```bash
node docs/giao-dien/chuyen-dong/film.mjs film /tmp/hinh.mp4 60 alpha4.js
```

```bash
node docs/giao-dien/chuyen-dong/sounds.mjs track a alpha4.js /tmp/tieng.wav
```

```bash
ffmpeg -i /tmp/hinh.mp4 -i /tmp/tieng.wav -c:v copy -c:a aac /tmp/alpha4.mp4
```

### Âm thanh

`sounds.mjs` xếp lớp các bản thu có sẵn thành hai bộ để chọn: `a` (kính và gió) và `b` (kim loại và trầm). Mọi bản thu đều ghi **CC0** trên trang
của nó (xem ngày 31/12/2026), nên được kèm vào mod công khai. Mỗi gói giải nén vào thư mục `x` trong thư mục ghi ở cột đầu, tệp lẻ thì đặt tên `a.wav`.

| Thư mục | Gói | Tác giả |
|---|---|---|
| `kui` | [Interface Sounds](https://opengameart.org/content/interface-sounds) | Kenney |
| `ksf` | [Sci-Fi Sounds](https://opengameart.org/content/sci-fi-sounds) | Kenney |
| `sf50` | [50 CC0 Sci-Fi SFX](https://opengameart.org/content/50-cc0-sci-fi-sfx) | rubberduck |
| `sf60` | [60 CC0 Sci-Fi SFX](https://opengameart.org/content/60-cc0-sci-fi-sfx) | rubberduck |
| `s100` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck |
| `s100b` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck |
| `mw` | [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | rubberduck |
| `bang` | [25 CC0 bang / firework SFX](https://opengameart.org/content/25-cc0-bang-firework-sfx) | rubberduck |
| `ping` | [31 pings and metal filing sounds](https://opengameart.org/content/31-pings-and-metal-filing-sounds) | bart |
| `whoosh` | [Air Whoosh](https://opengameart.org/content/air-whoosh) | pyranostudios |
| `glass` | [Glass Break](https://opengameart.org/content/glass-break) | TinyWorlds |
| `boom` | [Muffled Distant Explosion](https://opengameart.org/content/muffled-distant-explosion) | NenadSimic |

## Bản cũ (30/12/2026)

Bản này đổi cả màu và mọi màn, **không làm nữa**. Giữ lại để tham khảo.

| | |
|---|---|
| ![Phòng chờ](1-phong-cho.jpg) | ![Tung đồng xu](2-tung-dong-xu.jpg) |
| ![Chọn](3-chon.jpg) | ![Cấm](4-cam.jpg) |
| ![Đếm ngược](5-dem-nguoc.jpg) | ![Trong bài](6-trong-bai.jpg) |
| ![Giữa hai bài](7-giua-hai-bai.jpg) | ![Kết quả](8-ket-qua.jpg) |

`scenes.js` là bản vẽ: mỗi màn là một hàm theo thời gian, có đủ thời lượng và đường cong.

```bash
node docs/giao-dien/chuyen-dong/film.mjs film /tmp/chuyen-dong.mp4 60
```
