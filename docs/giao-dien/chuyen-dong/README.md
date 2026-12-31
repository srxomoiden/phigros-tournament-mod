# Bản xem trước chuyển động

Đây là bản vẽ thử, **chưa phải ảnh chụp từ mod**. Tên bài, người chơi, ảnh bìa và số liệu đều là mẫu.

## Bản cho alpha.4 (31/12/2026)

Giữ nguyên màu, bố cục và chữ của alpha.3, chỉ thêm chuyển động cho phòng chờ, đoạn mở màn và màn ban/pick. Màn kết quả chỉ thêm tiếng khi thắng.

| | |
|---|---|
| ![Tung đồng xu](alpha4-1-dong-xu.jpg) | ![Vào ban/pick](alpha4-2-mo-man.jpg) |
| ![Chọn](alpha4-3-chon.jpg) | ![Cấm](alpha4-4-cam.jpg) |

`alpha4.js` là bản vẽ, `sounds.mjs` tạo các tiếng bằng sóng sin và nhiễu nên không dùng lại âm thanh của ai. Dựng lại video (cần Playwright, ffmpeg và
một bản clone của Phigros++ ở `PHIGROSPP`):

```bash
node docs/giao-dien/chuyen-dong/film.mjs film /tmp/hinh.mp4 60 alpha4.js
```

```bash
node docs/giao-dien/chuyen-dong/sounds.mjs track alpha4.js /tmp/tieng.wav
```

```bash
ffmpeg -i /tmp/hinh.mp4 -i /tmp/tieng.wav -c:v copy -c:a aac /tmp/alpha4.mp4
```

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
