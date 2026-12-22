# Nhật ký thay đổi

## v3.0 – 22/12/2026: chạy hoàn toàn trên máy, thêm Cẩm nang và Hỏi đáp
- **Bỏ kết nối Google** (Apps Script, Google Sheet, mail cảnh báo). App không còn máy chủ: số liệu chỉ nằm trên máy người dùng, trang khoá không cho gọi mạng (`connect-src 'none'`). Thay mail cảnh báo bằng thông báo ngay trong app khi chạm mốc 50/70/80/90/100%.
- **Sao lưu / khôi phục bằng file** trong ⚙; nhắc sao lưu khi có nhiều thay đổi chưa lưu. Dữ liệu của bản cũ trên máy được chuyển sang tự động.
- **Cài đặt gọn lại**: chỉ còn số người phụ thuộc (bấm + / −, tính riêng từng năm, chọn số tháng nếu mới đăng ký giữa năm) và phần dữ liệu.
- **Tính đúng luật từng năm**: 2020–2025 (giảm trừ 11 tr / 4,4 tr, biểu 7 bậc, kinh doanh 100 tr) và từ 2026 (15,5 tr / 6,2 tr, biểu 5 bậc, kinh doanh 1 tỷ, giảm 30% thuế kinh doanh năm 2026–2027 theo NĐ 398/2026). Khoản giảm trừ mà năm đó luật chưa cho thì không cho nhập.
- **Chính xác tới từng đồng**: mọi phép tính dùng số nguyên; bảng tổng kết hiện số đầy đủ và từng bậc thuế; ô số tiền hiện lại đúng số sẽ lưu (`30` → `= 30.000.000 đ`). Test đối chiếu với cách tính độc lập bằng số nguyên lớn trên 2.000 số ngẫu nhiên.
- **Tự theo thời gian**: qua 0h ngày 1/1 app tự sang năm mới, năm cũ vẫn chọn lại được; tháng 1–4 nhắc quyết toán năm vừa qua kèm hạn.
- **📖 Cẩm nang** 13 mục (vận hành, công thức, giảm trừ, người phụ thuộc, vãng lai, làm tự do / kinh doanh, khoản miễn thuế, quyết toán, các bước trên eTax Mobile, hoàn thuế và tiền phạt, mã số thuế và chứng từ, lịch năm, năm 2025 trở về trước). Mục nào cũng có nguồn; con số lấy từ cùng bảng với công thức.
- **💬 Hỏi đáp**: tính thuế theo câu hỏi ("lương 30 triệu bảo hiểm 3,15tr có 1 con…"), trả lời 30 chủ đề luật kèm nguồn, câu ngoài phạm vi thì không đoán mà đưa link tìm trên trang chính thống.
- **Sửa theo luật**: loại "Freelance" đổi thành **"Kinh doanh"** (chỉ dùng khi có đăng ký kinh doanh). Làm tự do chưa đăng ký là thu nhập tiền lương, tiền công (NĐ 253/2026 Điều 8) → nhập ở "Vãng lai". Có khoản từ thiện, y tế, học phí thì nhắc phải tự quyết toán.
- **Riêng tư**: gỡ họ tên và tên tổ chức khỏi tài liệu công khai; gỡ mã Apps Script khỏi repo; thêm `noindex`.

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
