# Manganova: tài liệu viết lại

Bộ tài liệu này mô tả cách viết lại app Manganova trên React Native 0.88.1, với giao diện mới "Studio". Người đọc là lập trình viên sẽ làm bản viết lại.

Cập nhật: 2026-11-07. Code nguồn: `/Users/phong/Desktop/PHONG/manga-reader-manga-android`, nhánh `feature/first-version`, commit `88ec97a`.

## Đọc theo thứ tự

| # | Tài liệu | Trả lời câu hỏi |
| --- | --- | --- |
| 1 | [Tổng quan](01-tong-quan.md) | Vì sao viết lại, phạm vi, quyết định đã chốt, việc còn chờ |
| 2 | [Kiến trúc](02-kien-truc.md) | Chia lớp, luồng dữ liệu, hoàn tác, AI, native |
| 3 | [Stack và phiên bản](03-stack-va-phien-ban.md) | Dùng thư viện nào, bản nào, cách khởi tạo project |
| 4 | [Dữ liệu](04-du-lieu.md) | Schema SQLite, lưu nét vẽ, dọn rác, nhập file `.manganova` |
| 5 | [Design system](05-design-system.md) | Token màu, chữ, thành phần, bố cục Studio |
| 6 | [Màn hình](06-man-hinh.md) | Route, việc của từng màn, hành vi phải giữ |
| 7 | [Canvas](07-canvas.md) | Thiết kế engine vẽ, bút và tông tùy chỉnh, các ngưỡng kiểm chứng |
| 8 | [Chuyển code cũ](08-chuyen-code-cu.md) | File nào chép, sửa, viết lại; lỗi cũ phải sửa |
| 9 | [Lộ trình](09-lo-trinh.md) | Các giai đoạn và điều kiện hoàn thành |
| 10 | [Kiểm thử và phát hành](10-kiem-thu-va-phat-hanh.md) | Test, CI, ký app, đưa lên Google Play |
| 11 | [Hướng dẫn chuyển màn hình](11-huong-dan-chuyen-man.md) | Bảng tra import và thành phần khi chuyển một màn |
| 12 | [Phong cách Studio](12-phong-cach-studio.md) | Giới thiệu style bằng hình ảnh: logo, màu, chữ, icon, màn hình thật |
| 13 | [Website](13-website.md) | Link trang giới thiệu và chính sách, cách deploy |
| 14 | [iOS](14-ios.md) | Chạy, build và phát hành bản iOS, build bằng GitHub Actions (simulator, Ad Hoc, TestFlight) |
| 15 | [Ngôn ngữ giao diện](15-ngon-ngu.md) | Tiếng Anh, Việt, Nhật: cách thêm chữ, bảng thuật ngữ |
| 16 | [Tính năng bổ sung](16-tinh-nang-bo-sung.md) | Truyện mẫu, câu trả lời mẫu của AI, ảnh mạng xã hội, phát lại quá trình vẽ |
| 17 | [Xưởng vẽ trên Home](17-xuong-ve-tren-home.md) | Hành trình, huy hiệu, biên tập viên, hội đọc thử, thẻ nhân vật, tạp chí, trailer, nghe chương, hộp quà |
| 18 | [Chơi cùng nhau trên cùng Wi-Fi](18-choi-cung-nhau.md) | 10 hoạt động nhiều người không cần server (có Đoán tranh, Cùng viết kịch bản), quét QR trong app, phòng chỉ vào bằng mã, báo cáo câu trả lời AI |
| 19 | [Widget trên màn hình chính](19-widget.md) | Widget chuỗi ngày vẽ và đề bài hôm nay, chỉ trên Android (iOS đã bỏ): dữ liệu đi thế nào, qua nửa đêm, màu, ngôn ngữ |
| 20 | [Thống kê sáng tác](20-thong-ke-sang-tac.md) | Màn thống kê theo tuần, tháng, năm: số liệu lấy từ đâu, cái nào mới bắt đầu ghi, lưu ở đâu |
| 21 | [Bài tập vẽ có hướng dẫn](21-bai-tap-ve.md) | 6 khóa, 18 bài đồ nét cho người mới: màn hình, cách chấm điểm, nối với chuỗi ngày vẽ và điểm Studio |
| 22 | [Thư viện tham khảo](22-thu-vien-tham-khao.md) | Bảng ghim ảnh theo nhân vật, bối cảnh, tư thế; cửa sổ nổi khi vẽ; bảng SQLite, thư mục `refs/`, file `.manganova` |
| 23 | [Lịch sáng tác và hạn chót](23-lich-sang-tac.md) | Hạn chót cho từng chương, chia trang theo ngày, lịch tháng, tổng kết tuần, nhắc theo kế hoạch |
| 24 | [App đọc truyện (mode reader)](24-app-doc-truyen.md) | Bản Android chạy được 2 app: Manganova và app đọc manga bằng addon chép từ `manga-reader-manga-android`. State chuyển mode, code tách ở `src/reader`, không có nội dung 18+ |
| | [Google Play](google-play/README.md) | Ảnh, mô tả, việc phải xong trước khi nộp |
| | [Hướng dẫn điền Play Console](google-play/huong-dan-dien.html) | Từng ô trong Play Console điền gì |
| | [App Store](app-store/README.md) | Ảnh iPhone 6.9", 6.3" và iPad 13", mô tả, việc phải xong trước khi nộp lên Apple |
| | [Hướng dẫn điền App Store Connect](app-store/huong-dan-dien.html) | Từng ô trong App Store Connect điền gì |

Quy tắc nghiệp vụ không chép lại ở đây. Mô tả tính năng F-xx nằm trong `docs/features.md`, mô tả chi tiết 20 màn nằm trong `docs/screens/` của repo cũ. Giai đoạn 1 chép hai phần đó sang `docs/product/` của repo này.

## Trạng thái của các con số

- Phiên bản thư viện: đã tra trên npm ngày 2026-11-07. Cấu hình build: đọc từ template chính thức 0.88.1.
- Ngưỡng hiệu năng trong [Canvas](07-canvas.md): là ước tính ban đầu, chưa đo trên máy thật. Giai đoạn 1 sẽ đo.
- Bản viết lại chưa có code. Lệnh khởi tạo trong [Stack](03-stack-va-phien-ban.md) chưa được chạy thử.
