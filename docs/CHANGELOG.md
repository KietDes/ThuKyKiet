# Nhật ký thay đổi

## v1.1 – 19/12/2026
- **Bỏ Google Keep** (và Google Tasks "DAILY TASK"): công việc chỉ lên Google Calendar. Bỏ ô chọn nơi gắn, nút "Chép & mở Keep", liên kết Keep. Apps Script không còn cần Advanced Service Tasks.
- **Tối ưu thao tác**:
  - Thu nhập: ô số tiền to, đặt đầu tiên; 4 loại thu nhập trên 1 hàng; ghi chú không bắt buộc (tự đặt tên theo loại); ngày / thuế đã trừ / bảo hiểm thu gọn vào 1 dòng tóm tắt. Nhập nhanh nhất: gõ số tiền → Enter.
  - Công việc: nút chọn nhanh **Hôm nay / Ngày mai / Cả ngày**; giờ mặc định là giờ tròn kế tiếp; thời lượng, địa điểm, ghi chú thu gọn. Kết quả báo bằng 1 dòng thông báo thay cho hộp kết quả.
  - Thống kê thuế gọn còn 3 ô (thuế cả năm, đã bị trừ, phải nộp thêm / được hoàn); freelance và tiền không chịu thuế chỉ hiện khi có.
  - Danh sách việc chỉ hiện cờ khi cần (chưa lên Calendar / đã nhắc). Nút "Đồng bộ lại" chỉ hiện khi đã kết nối.
- Nhập sai ở ô đang thu gọn → ô tự mở ra để sửa.
- Tab `CongViec` bỏ cột `taskId`, `toCalendar`, `toKeep`.
- Bộ test: 161 test, 0 lỗi.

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
