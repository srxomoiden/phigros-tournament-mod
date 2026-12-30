# Bản xem trước chuyển động

Vẽ ngày 30/12/2026, tông màu đã chọn. Đây là bản vẽ thử, **chưa phải ảnh chụp từ mod**. Dùng cho alpha.4.
Màn đếm ngược trong bản vẽ đã được thay bằng kiểu đếm ngay trên màn trước bài ([thiết kế](../../superpowers/specs/2026-12-30-dem-nguoc-design.md)), và nền
sẽ đổi theo nền động của game. Tên bài, người chơi, ảnh bìa và số liệu đều là mẫu.

| | |
|---|---|
| ![Phòng chờ](1-phong-cho.jpg) | ![Tung đồng xu](2-tung-dong-xu.jpg) |
| ![Chọn](3-chon.jpg) | ![Cấm](4-cam.jpg) |
| ![Đếm ngược](5-dem-nguoc.jpg) | ![Trong bài](6-trong-bai.jpg) |
| ![Giữa hai bài](7-giua-hai-bai.jpg) | ![Kết quả](8-ket-qua.jpg) |

`scenes.js` là bản vẽ: mỗi màn là một hàm theo thời gian, có đủ thời lượng và đường cong. Dựng lại video (cần Playwright, ffmpeg và một bản clone
của Phigros++ ở `PHIGROSPP`):

```bash
node docs/giao-dien/chuyen-dong/film.mjs film /tmp/chuyen-dong.mp4 60
```
