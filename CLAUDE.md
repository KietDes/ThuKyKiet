# BỘ NÃO DỰ ÁN – THƯ KÝ KIỆT

> File này là "bộ nhớ" của dự án. Ai (người hoặc AI) sửa code cũng đọc file này trước, và cập nhật lại khi có thay đổi quan trọng.
> Nhật ký thay đổi: [docs/CHANGELOG.md](docs/CHANGELOG.md) · Các quyết định & lý do: [docs/DECISIONS.md](docs/DECISIONS.md)

## 1. Dự án là gì
Trợ lý cá nhân cho **chủ dự án** (brand **TKUP**), dùng chủ yếu trên **điện thoại**.
- Web: **https://kietdes.github.io/ThuKyKiet/** (GitHub Pages, repo `KietDes/ThuKyKiet`, nhánh `main`, thư mục gốc)
- Hai chức năng chính:
  1. **Thu nhập & thuế TNCN**: nhập khoản thu → tính % đã dùng mức giảm trừ, tiền còn lại trước khi chịu thuế, thuế ước tính cả năm, phải nộp thêm hay được hoàn. Mail cảnh báo khi chạm mốc. Đầu năm mới tự lưu trữ năm cũ.
  2. **Ghi chú công việc**: nhập việc → tự lên **Google Calendar** → mail nhắc trước giờ diễn ra 2 tiếng. (Keep / Google Tasks đã **bỏ** ngày 19/12/2026 theo yêu cầu: rối, nhiều thao tác.)

## 2. Kiến trúc
```
Điện thoại / trình duyệt ──fetch POST (text/plain, JSON)──▶ Google Apps Script Web App (Code.gs)
  index.html + assets/*                                       ├─ Google Sheet "TRỢ LÝ CÁ NHÂN – Dữ liệu" (nguồn dữ liệu chính)
  (GitHub Pages, tĩnh)                                        ├─ CalendarApp  → lịch mặc định tài khoản Workspace công việc
  localStorage: cấu hình + cache                              │
                                                              ├─ MailApp      → Gmail cá nhân (ALERT_EMAIL trong Config.gs)
                                                              └─ Trigger: sendReminders (10 phút), yearEndRollover (0h hằng ngày)
```
- **Chưa kết nối** (chưa nhập URL + mã ở Cài đặt): app chạy offline, lưu `localStorage.tk_local`. Khi kết nối lần đầu, app hỏi rồi đẩy dữ liệu tạm lên Google.
- **Đã kết nối**: Sheet là nguồn chính. `localStorage.tk_cache` chỉ là bản cache để mở nhanh.
- **Tài khoản**: Apps Script được triển khai dưới **tài khoản Google Workspace công việc** (Calendar, Sheet thuộc tài khoản này). Mail gửi tới **Gmail cá nhân (ALERT_EMAIL trong Config.gs)**.

## 3. Bản đồ file
| File | Vai trò |
|---|---|
| `index.html` | Toàn bộ giao diện: 4 mục `#home`, `#thue`, `#congviec`, `#caidat` (router theo hash) |
| `assets/style.css` | Mobile-first, tối giản; thanh điều hướng dưới đáy (<760px), nằm trên header (≥760px) |
| `assets/tax.js` | **Công thức thuế** dùng ở frontend: `TaxVN.calcTax`, `suggestWithheld`, `parseMoney`, `progressive` |
| `assets/app.js` | Logic giao diện, gọi API, chế độ offline, chọn nhanh ngày |
| `apps-script/Code.gs` | Backend: API `doPost`, thuế (bản sao của tax.js), mail, Calendar, trigger, lưu trữ cuối năm |
| `apps-script/Config.gs` | **BÍ MẬT – không lên GitHub** (.gitignore): ALERT_EMAIL, API_TOKEN, SHEET_FOLDER_NAME, OWNER_NAME |
| `apps-script/Config.example.gs` | Mẫu cấu hình để commit |
| `apps-script/appsscript.json` | Manifest: timezone Asia/Ho_Chi_Minh, V8, web app (không dùng Advanced Service nào) |
| `tests/run.html` | **Bộ test**: mở `/tests/run.html` qua http server → phải ra "✔ N đạt, 0 lỗi" |
| `tests/mocks.js` | Giả lập SpreadsheetApp, CalendarApp, MailApp, ScriptApp, Utilities… |
| `tests/backend.test.js` | Test Code.gs: thuế, API, cảnh báo, công việc, nhắc lịch, lưu trữ cuối năm |
| `tests/e2e.test.js` | Test giao diện thật trong iframe 390px (mobile) nối với backend giả lập |
| `manifest.webmanifest`, `assets/icon-*.png` | Cài lên màn hình chính như app (PWA) |

## 4. API (POST tới URL Web App)
Body: `{"token": API_TOKEN, "action": "...", "data": {...}}` → trả về `{"ok": true, "data": ...}` hoặc `{"ok": false, "error": "..."}`.

| action | data | ghi chú |
|---|---|---|
| `bootstrap` | – | `{incomes, tasks, settings:{dependents}, sheetUrl}` |
| `addIncome` | `date(yyyy-MM-dd), content, amount, category, insurance, withheld` | `content` trống → tự đặt theo loại; trả `{income, alertSent}` |
| `deleteIncome` | `id` | |
| `saveSettings` | `dependents` | |
| `addTask` | `title, type, date, time(HH:mm), duration(phút), allDay, location, note` | luôn tạo sự kiện Calendar; Calendar lỗi vẫn lưu việc; trả `{task, result:{calendar, errors}}` |
| `deleteTask` | `id` | xoá luôn sự kiện Calendar |

Danh mục thu nhập: `luong`, `vanglai`, `kinhdoanh`, `mienthue`.
Loại việc: `cong-viec, su-kien, ca-nhan, hoc-tap, doi-tac, lich-hen, tiec-tung`.

Google Sheet gồm các tab: `ThuNhap`, `CongViec`, `CaiDat`, `TongKet`, `ThuNhap_<năm>` (lưu trữ). Thứ tự cột theo `SHEETS` trong Code.gs. **Chỉ thêm cột vào cuối**, không chèn giữa.

## 5. Quy định thuế đang áp dụng (kỳ tính thuế 2026, cập nhật 12/2026)
- Giảm trừ bản thân **15,5 tr/tháng (186 tr/năm)**, người phụ thuộc **6,2 tr/tháng**. NQ 110/2025/UBTVQH15.
- Biểu lũy tiến **5 bậc** theo tháng: ≤10 tr 5% · 10–30 tr 10% · 30–60 tr 20% · 60–100 tr 30% · >100 tr 35%. Luật 109/2025/QH15. Quyết toán năm dùng biểu tháng × 12.
- Thu nhập tính thuế = lương + vãng lai − bảo hiểm bắt buộc − giảm trừ.
- Vãng lai: khấu trừ 10% khi mỗi lần trả **≥ 5 tr** từ 01/7/2026 (trước đó ≥ 2 tr). NĐ 253/2026.
- Cá nhân kinh doanh / freelance: doanh thu **≤ 1 tỷ/năm** không nộp thuế. NĐ 68/2026, sửa bởi NĐ 141/2026.
- Mốc mail cảnh báo: 50/70/80/90/100% mức giảm trừ. Từ 90% trở lên, mỗi khoản lương/vãng lai mới đều gửi mail. Doanh thu freelance: mốc 80/100% của 1 tỷ.

## 6. Quy tắc khi sửa code (BẮT BUỘC)
1. **Đổi luật thuế** → sửa **cả** `assets/tax.js` và khối `TAX`/`calcTax_` trong `apps-script/Code.gs`, cập nhật mục 5 ở trên và phần quy định trong `index.html`. Test tự so sánh 2 phía trên 300 bộ dữ liệu ngẫu nhiên.
2. **Sau mỗi thay đổi**: chạy `python -m http.server 5517` rồi mở `http://localhost:5517/tests/run.html`. Phải đạt **0 lỗi** mới được push.
3. **Đổi CSS/JS** → tăng `?v=N` ở các thẻ `<link>`/`<script>` trong `index.html`, để điện thoại không giữ bản cũ.
4. **Không bao giờ** commit `apps-script/Config.gs` hay ghi email / mã truy cập vào file public. Frontend không chứa thông tin cá nhân.
5. **Ít thao tác nhất**: mỗi form chỉ để lộ ô bắt buộc; giá trị mặc định thông minh (hôm nay, giờ tròn kế tiếp, tự gợi ý thuế đã trừ); ô phụ nằm trong `<details>` có dòng tóm tắt giá trị; báo kết quả bằng toast, không thêm hộp/nút thừa.
6. Giữ giao diện **mobile-first, tối giản**: vùng bấm ≥ 44px, chữ ô nhập 16px (tránh iOS tự zoom), không để tràn ngang ở 375px. Dùng màu brand: Sky Blue `#0A84FF`, Power Black `#0D0D0D`, Hope Yellow `#FFC928`, xanh đậm `#003B8E`. Font: Montserrat cho tiêu đề, Roboto cho nội dung.
7. Không phần tử `position: fixed` nào được nằm trong phần tử có `backdrop-filter`/`transform` (sẽ bị kẹt; lỗi này từng xảy ra với thanh điều hướng).
8. Code.gs sửa xong: dán lên script.google.com → **Triển khai → Quản lý → ✏️ → Phiên bản mới** (giữ nguyên URL). Nếu thêm trigger hoặc quyền mới, chạy lại `setup()` (an toàn, không nhân đôi).
9. Toàn bộ chữ trên giao diện và trong mail viết **tiếng Việt có dấu**.

## 7. Giới hạn đã biết
- **Không tích hợp Google Keep**: Keep không có API cho Gmail cá nhân; cách vòng qua Google Tasks + nút chép đã bị bỏ vì rối. Đừng thêm lại nếu Kiệt không yêu cầu.
- Mail nhắc chạy theo trigger 10 phút, nên thực tế gửi trước 1 giờ 50 đến 2 giờ. Việc tạo trong vòng 2 tiếng tới thì nhắc ngay khi lưu.
- Quota MailApp (Workspace ~1.500 mail/ngày) dư sức cho mục đích cá nhân.
- Số thuế là **ước tính**, không thay thế quyết toán.

## 8. Ý tưởng tiếp theo (chưa làm)
- Biểu đồ thu nhập theo tháng; xuất PDF tổng kết năm.
- Sửa (edit) khoản thu nhập / công việc thay vì chỉ xoá.
- Mail tóm tắt lịch mỗi sáng.
