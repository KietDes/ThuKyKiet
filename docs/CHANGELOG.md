# Nhật ký thay đổi

## v2.0 – 22/12/2026: chỉ tập trung thuế TNCN
- **Bỏ hẳn phần công việc**: không còn ghi chú việc, Google Calendar, mail nhắc 2 tiếng, trigger 10 phút, tab `CongViec`. Apps Script chỉ còn 1 trigger (lưu trữ cuối năm).
- **Một màn hình duy nhất**: vòng % mức giảm trừ → form nhập → 3 ô số liệu → tình trạng quyết toán → lịch sử. Cài đặt mở bằng nút ⚙. Bỏ trang chủ và thanh điều hướng.
- **Chính xác hơn** (đối chiếu NĐ 253/2026 Điều 46–51):
  - Thêm **khoản giảm trừ**: từ thiện (theo chứng từ), y tế ≤ 23 tr/năm, học phí ≤ 24 tr/năm, hưu trí tự nguyện / bảo hiểm nhân thọ ≤ 3 tr/tháng. Nhập vượt mức thì chỉ tính tới mức tối đa và báo rõ.
  - Freelance doanh thu trên 1 tỷ: ước tính thuế 2% phần vượt 1 tỷ.
  - "Thuế đã bị trừ" chỉ tính cho lương và vãng lai (trước đây khoản freelance có ghi thuế vẫn bị cộng vào).
  - Dòng **tình trạng quyết toán**: phải nộp thêm / được hoàn / chưa phát sinh, hạn cuối tháng 4 năm sau, nhắc trường hợp vãng lai ≤ 15 tr/tháng không phải quyết toán. Năm đang chạy ghi rõ "Tạm tính tới nay".
  - Bảng **"Xem cách tính"** từng bước: thu nhập − bảo hiểm − giảm trừ gia cảnh − giảm trừ khác = thu nhập tính thuế → thuế → trừ số đã khấu trừ.
  - Lịch sử hiện số tiền chính xác (3,15 tr thay vì làm tròn 3,2 tr).
- **Thuận tiện hơn**: chạm vào 1 khoản để **sửa** (API mới `updateIncome`); **Tải CSV** theo năm (mở được bằng Excel); nút 👁 **ẩn số tiền** khi đưa điện thoại cho người khác xem.
- **An toàn hơn**:
  - Trang có CSP: chỉ chạy script của chính trang, chỉ gọi tới Google Apps Script; không gửi địa chỉ trang sang web khác (no-referrer).
  - Backend so sánh mã truy cập kiểu không lộ thời gian; chặn hành động lạ (kể cả tên thuộc tính có sẵn như `constructor`).
  - Chặn chèn công thức vào Google Sheet và vào file CSV (nội dung bắt đầu bằng `= + - @`).
  - Giới hạn số tiền (≤ 1.000 tỷ), độ dài chữ (200 ký tự), năm (2020–2100), người phụ thuộc (0–20).
  - Nút "Ngắt kết nối trên máy này": xoá URL, mã truy cập và bản lưu tạm.
- Tab `ThuNhap` thêm cột `kind` (loại giảm trừ) ở cuối; `TongKet` thêm `otherDeduction`, `businessTax`. Sheet mới tên "THƯ KÝ KIỆT – Thuế TNCN".
- Bộ test: 182 test, 0 lỗi. Trang test luôn nạp file mới nhất (không dùng bản trình duyệt lưu sẵn).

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
