# Nhật ký thay đổi

## v1.0 – 19/12/2026
- Giao diện mới **mobile-first, tối giản**: thanh điều hướng dưới đáy, thẻ trang chủ gọn, lịch sử thu nhập dạng danh sách, có thể cài lên màn hình chính như app (PWA).
- **Chọn nơi gắn công việc**: Google Calendar, Google Keep, hoặc cả hai. App nhớ lựa chọn lần trước, và không cho lưu khi chưa chọn nơi nào.
- Mail nhắc trước 2 tiếng áp dụng cho **mọi** công việc có giờ.
- Tách công thức thuế ra `assets/tax.js`; sửa gợi ý khấu trừ lương có người phụ thuộc.
- Backend: kiểm tra ngày/giờ không hợp lệ (31/02, 25:99); tự bổ sung cột mới khi Sheet cũ thiếu cột.
- Sửa lỗi thanh điều hướng bị kẹt trên đầu trang ở điện thoại (do `backdrop-filter` của header).
- Thêm bộ test `tests/run.html`: 154 test cho backend (Google giả lập), công thức thuế và giao diện thật ở khổ 390px.
- Thêm "bộ não" dự án: `CLAUDE.md`, `docs/`.

## v0.1 – 18/12/2026
- Bản đầu: thu nhập & thuế TNCN, ghi chú công việc, backend Google Apps Script.
