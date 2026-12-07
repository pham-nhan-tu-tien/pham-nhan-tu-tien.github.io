# Lượt chơi thử Đăng cơ
GitHub Pages không có cơ sở dữ liệu hay mã phía máy chủ. Mặc định `web/royal-trial-config.json` không có địa chỉ, nên game không yêu cầu IP và không chặn luồng chơi thường. Hai web dùng chung một Worker và một cơ sở dữ liệu để một mạng dùng chung chỉ có một lượt.

1. Tạo D1 và copy `wrangler.example.toml` thành `wrangler.toml` với database ID do tài khoản Cloudflare quản lý.
2. Chạy `wrangler d1 execute pntt-royal-trial --remote --file schema.sql`. Thêm secret `CORONATION_HMAC` ngẫu nhiên tối thiểu 32 ký tự bằng `wrangler secret put CORONATION_HMAC` và deploy Worker. Không đưa secret vào Git, giữ ổn định trong suốt đợt thử.
3. Xác nhận hai web được truy cập endpoint HTTPS `/v1/claim`, cùng IP chỉ cho phép đúng một lần, IP khác cho phép độc lập. Sau đó điền URL vào `web/royal-trial-config.json` và phát hành.
4. Công khai trong lưu ý bản cập nhật: “Để giới hạn một lượt Đăng cơ thử trên mỗi mạng, máy chủ chỉ lưu mã kiểm tra tạo từ địa chỉ IP. Không ghi IP gốc trong bảng lượt chơi và không nhận bản lưu. Người dùng chung mạng dùng chung lượt.” Xóa bảng mã sau khi kết thúc đợt thử và tắt endpoint.

Worker không lưu IP thô, không lưu thông tin nhân vật, không cho trang khác gọi từ trình duyệt, không ghi log mã gốc. Game kiểm tra lượt bằng GET (chỉ đọc); chỉ POST ghi lượt sau khi người chơi xem hết đoạn chữ cuối. POST từ bản cũ bị từ chối. Không mô phỏng IP bằng localStorage.
