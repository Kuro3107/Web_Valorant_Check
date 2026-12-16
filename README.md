# Valostore

Bản demo cá nhân chạy trên Node 24. Chạy `npm ci`, sau đó `npm run dev`. Để kiểm tra production, chạy `npm run build` rồi `npm start`.

Daily Shop đổi lúc 00:00 UTC. Giá, lịch ưu đãi và Night Market đều mô phỏng. Danh mục lấy từ Valorant-API theo tên tiếng Anh, có bộ lọc và 19 skin dự phòng. Chỉ các skin dự phòng tham gia vòng quay demo. Giá VP và phần trăm giảm trong tin nhắn đều là dữ liệu mẫu. Discord vẫn nhận nội dung chữ nếu không tải được ảnh. Trình duyệt tải ảnh từ valorant-api.com và media.valorant-api.com, dùng hình minh họa khi thiếu dữ liệu. Wishlist lưu theo trình duyệt.

## Discord cho một chủ web

1. Tạo PostgreSQL riêng hoặc Supabase. Chạy schema.sql bằng tài khoản sở hữu bảng. Dùng kết nối bảo mật với quyền truy cập bảng trên máy chủ.
2. Đặt DATABASE_URL, DISCORD_WEBHOOK_URL (webhook kênh riêng), OWNER_KEY và CRON_SECRET trong biến môi trường máy chủ Vercel. Hai khóa độc lập, tạo ngẫu nhiên ít nhất 32 byte mỗi khóa. Không đưa bí mật vào Git, chat hoặc biến NEXT_PUBLIC.
3. Deploy production trên Vercel. Chủ web mở Discord trong giao diện, nhập OWNER_KEY để đồng bộ bản sao wishlist. Mỗi lần đồng bộ thay toàn bộ danh sách trên máy chủ. Đồng bộ danh sách rỗng để tắt.
4. Vercel Cron gọi GET /api/alerts theo lịch 00:05 UTC, thời điểm thực tế phụ thuộc gói dịch vụ. Chỉ báo khi trùng Daily Shop hoặc Night Market demo. Không gửi DM. Nếu webhook lỗi, cần gọi lại job có xác thực trong ngày.

## Khả thi của shop thật

Đã đọc [xhvsh/valorant-shop tại 4fce7ea](https://github.com/xhvsh/valorant-shop/tree/4fce7ea). README và website/legal.html mô tả đăng nhập và rủi ro lưu phiên Riot. src/riot.js và src/shop.js đọc storefront cá nhân, xử lý dữ liệu thiếu và lưu cache bundle. src/parse.js chuẩn hóa Daily Shop, BonusStore và FeaturedBundle. app.js so khớp wishlist và tránh gửi lặp.

Không có kết nối Riot trong dự án này. Cần xác nhận quyền truy cập và [chính sách Riot](https://developer.riotgames.com/docs/valorant) trước khi tích hợp dữ liệu cá nhân. Không nhập thông tin Riot vào demo.

## Chế độ nhóm Discord

Mặc định chạy bản cá nhân ở trên. Chế độ nhóm thay webhook chung bằng DM, không nhập dữ liệu cũ. Hồ sơ là tên tự đặt, chưa xác minh tài khoản Riot và dùng chung shop mô phỏng.

1. Chạy lại schema.sql bằng tài khoản sở hữu bảng. Bảng valo_profiles có khóa gồm server, Discord ID và tên hồ sơ. Bật RLS và không cấp quyền trực tiếp cho trình duyệt.
2. Tạo ứng dụng Discord, cài bot vào server bằng Guild Install với scope bot, không cấp Administrator. Đăng ký OAuth2 Redirects bằng APP_ORIGIN nối với /api/discord/callback. Đăng nhập chỉ yêu cầu identify. Bot kiểm tra từng thành viên bằng REST. Phiên có hiệu lực 24 giờ.
3. Giữ DATABASE_URL và CRON_SECRET. Thêm APP_ORIGIN (HTTPS production không có dấu / cuối), DISCORD_GUILD_ID (Copy Server ID), DISCORD_CLIENT_ID (Application ID), DISCORD_CLIENT_SECRET, DISCORD_BOT_TOKEN, SESSION_SECRET (khóa ngẫu nhiên riêng từ 32 byte). Đặt GROUP_MODE=true trên Production rồi redeploy. Đăng nhập từ đúng tên miền APP_ORIGIN.
4. Kiểm thử bằng thành viên và người ngoài server. Mỗi người tạo hồ sơ, chọn skin và mở Discord để lưu wishlist cùng hai lựa chọn DM. Mặc định tắt cả hai. Cho phép DM từ thành viên server. Chạy /api/alerts qua Vercel Cron và kiểm tra DM. Khi bật cả hai, kết quả gộp thành một DM mỗi hồ sơ mỗi ngày. Lịch gửi theo UTC, không gửi bù tự động nếu bot lỗi. Kiểm tra số failed trong kết quả cron.
5. Rời server ngăn lưu và gửi mới nhưng không xóa dữ liệu đã lưu. Xóa hồ sơ trước khi rời nếu muốn. Đặt GROUP_MODE=false và redeploy để quay lại bản cá nhân, giữ nguyên các biến cũ.

Kiểm thử tích hợp bằng PostgreSQL cục bộ dùng riêng cho test. Đặt TEST_DATABASE_URL rồi chạy node tests/group.cjs. Discord được giả lập.
## VALOSTORE - Group Mode v2.0
