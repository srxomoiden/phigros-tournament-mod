# Cài đặt server trên Cloudflare

Làm một lần, bằng trình duyệt trên máy tính hoặc điện thoại. Không cần thẻ ngân hàng.

## 1. Tạo tài khoản

1. Mở <https://dash.cloudflare.com/sign-up>, đăng ký bằng email rồi bấm link xác nhận trong thư.
2. Nếu Cloudflare hỏi thêm tên miền thì bỏ qua. Mod dùng địa chỉ miễn phí `workers.dev`.

## 2. Nối với GitHub

1. Vào **Workers & Pages**, bấm **Create**, chọn **Import a repository**.
2. Cho phép Cloudflare đọc repo `srxomoiden/phigros-tournament-mod`. Chỉ cần chọn đúng repo này.
3. Điền:

   | Mục | Giá trị |
   |---|---|
   | Project name | `phigros-tournament` (phải đúng tên này) |
   | Production branch | `main` |
   | Root directory (trong Advanced / Build settings) | `server` |
   | Build command | để trống |
   | Deploy command | `npx wrangler deploy` |

4. Bấm **Create and deploy** và đợi vài phút.

Từ đó, mỗi lần mã trên `main` đổi thì server tự cập nhật.

Dấu ✗ của Cloudflare trên GitHub ở một nhánh khác `main` không ảnh hưởng tới server: Cloudflare thử dựng bản xem trước cho
nhánh đó, mà `server/wrangler.jsonc` chưa có khối `previews`.

## 3. Lấy địa chỉ

Trang của `phigros-tournament` hiện một địa chỉ dạng `https://phigros-tournament.<tên của bạn>.workers.dev`. Địa chỉ này không phải
bí mật, nó nằm trong mã của mod.

## 4. Thử từ mạng của bạn

Mở địa chỉ đó. Phải thấy dòng **The 1v1 server is running.** Thử đủ các cách sau, vì một số nhà mạng có thể chặn
`workers.dev`:

- [ ] Wi-Fi ở nhà
- [ ] 4G/5G trên điện thoại (tắt Wi-Fi)
- [ ] Một người bạn dùng nhà mạng khác

Nếu có nơi không mở được thì ghi lại tên nhà mạng. Khi đó server cần một tên miền riêng.
