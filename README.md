# Valostore

Bản demo cá nhân chạy trên Node 24. Chạy `npm ci`, sau đó `npm run dev`. Để kiểm tra production, chạy `npm run build` rồi `npm start`.

Daily Shop đổi lúc 00:00 UTC. Giá, lịch ưu đãi và Night Market đều mô phỏng. Danh mục gồm 19 skin. Trình duyệt tải ảnh từ valorant-api.com và media.valorant-api.com, dùng hình minh họa khi thiếu dữ liệu. Wishlist lưu theo trình duyệt.

## Discord cho một chủ web

1. Tạo PostgreSQL riêng hoặc Supabase. Chạy schema.sql bằng tài khoản sở hữu bảng. Dùng kết nối bảo mật với quyền truy cập bảng trên máy chủ.
2. Đặt DATABASE_URL, DISCORD_WEBHOOK_URL (webhook kênh riêng), OWNER_KEY và CRON_SECRET trong biến môi trường máy chủ Vercel. Hai khóa độc lập, tạo ngẫu nhiên ít nhất 32 byte mỗi khóa. Không đưa bí mật vào Git, chat hoặc biến NEXT_PUBLIC.
3. Deploy production trên Vercel. Chủ web mở Discord trong giao diện, nhập OWNER_KEY để đồng bộ bản sao wishlist. Mỗi lần đồng bộ thay toàn bộ danh sách trên máy chủ. Đồng bộ danh sách rỗng để tắt.
4. Vercel Cron gọi GET /api/alerts theo lịch 00:05 UTC, thời điểm thực tế phụ thuộc gói dịch vụ. Chỉ báo khi trùng Daily Shop hoặc Night Market demo. Không gửi DM. Nếu webhook lỗi, cần gọi lại job có xác thực trong ngày.

## Khả thi của shop thật

Đã đọc [xhvsh/valorant-shop tại 4fce7ea](https://github.com/xhvsh/valorant-shop/tree/4fce7ea). README và website/legal.html mô tả đăng nhập và rủi ro lưu phiên Riot. src/riot.js và src/shop.js đọc storefront cá nhân, xử lý dữ liệu thiếu và lưu cache bundle. src/parse.js chuẩn hóa Daily Shop, BonusStore và FeaturedBundle. app.js so khớp wishlist và tránh gửi lặp.

Không có kết nối Riot trong dự án này. Cần xác nhận quyền truy cập và [chính sách Riot](https://developer.riotgames.com/docs/valorant) trước khi tích hợp dữ liệu cá nhân. Không nhập thông tin Riot vào demo.
