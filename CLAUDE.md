# BỘ NÃO DỰ ÁN – THƯ KÝ KIỆT (Thuế TNCN)

> File này là "bộ nhớ" của dự án. Ai (người hoặc AI) sửa code cũng đọc file này trước, và cập nhật lại khi có thay đổi quan trọng.
> Nhật ký thay đổi: [docs/CHANGELOG.md](docs/CHANGELOG.md) · Các quyết định & lý do: [docs/DECISIONS.md](docs/DECISIONS.md)

## 1. Dự án là gì
Công cụ theo dõi **thu nhập & thuế thu nhập cá nhân** cho **chủ dự án** (brand **TKUP**), dùng chủ yếu trên **điện thoại**.
- Web: **https://kietdes.github.io/ThuKyKiet/** (GitHub Pages, repo `KietDes/ThuKyKiet`, nhánh `main`, thư mục gốc)
- Nhập khoản thu → tính % đã dùng mức giảm trừ, tiền còn lại trước khi chịu thuế, thuế ước tính cả năm, phải nộp thêm hay được hoàn, tình trạng quyết toán. Mail cảnh báo khi chạm mốc. Đầu năm mới tự lưu trữ năm cũ.
- **Phần ghi chú công việc / Calendar / mail nhắc đã bỏ ngày 22/12/2026** theo yêu cầu (tập trung thuế). Google Keep bỏ từ 19/12/2026. Đừng thêm lại nếu Kiệt không yêu cầu.

## 2. Kiến trúc
```
Điện thoại / trình duyệt ──fetch POST (text/plain, JSON)──▶ Google Apps Script Web App (Code.gs)
  index.html + assets/*                                       ├─ Google Sheet "THƯ KÝ KIỆT – Thuế TNCN" (nguồn dữ liệu chính)
  (GitHub Pages, tĩnh, có CSP)                                ├─ MailApp → Gmail cá nhân (ALERT_EMAIL trong Config.gs)
  localStorage: cấu hình + cache                              └─ Trigger: yearEndRollover (0h hằng ngày)
```
- **Chưa kết nối** (chưa nhập URL + mã ở ⚙): app chạy trên máy, lưu `localStorage.tk_local`. Khi kết nối lần đầu, app hỏi rồi đẩy dữ liệu tạm lên Google.
- **Đã kết nối**: Sheet là nguồn chính. `localStorage.tk_cache` chỉ là bản cache để mở nhanh. Nút "Ngắt kết nối trên máy này" xoá `tk_conf` + `tk_cache`.
- Khoá localStorage khác: `tk_hide` (đang ẩn số tiền). `tk_dest` là khoá cũ, app tự xoá.
- **Tài khoản**: Apps Script triển khai dưới **tài khoản Google Workspace công việc**. Mail gửi tới **Gmail cá nhân (ALERT_EMAIL trong Config.gs)**.

## 3. Bản đồ file
| File | Vai trò |
|---|---|
| `index.html` | 1 màn hình `#view-thue` + `#view-caidat` (mở bằng `#caidat`). Có CSP + no-referrer |
| `assets/style.css` | Mobile-first, tối giản. `.hide-money .m` làm mờ số tiền |
| `assets/tax.js` | **Công thức thuế** frontend: `TaxVN.calcTax`, `suggestWithheld`, `settlement`, `parseMoney`, `progressive` |
| `assets/app.js` | Giao diện: nhập / sửa / xoá, giảm trừ, CSV, ẩn số tiền, kết nối, chế độ chưa kết nối |
| `apps-script/Code.gs` | Backend: API `doPost`, thuế (bản sao của tax.js), mail cảnh báo, lưu trữ cuối năm, `setup()` |
| `apps-script/Config.gs` | **BÍ MẬT – không lên GitHub** (.gitignore): ALERT_EMAIL, API_TOKEN, SHEET_FOLDER_NAME, OWNER_NAME |
| `apps-script/DAN-VAO-APPS-SCRIPT.gs` | **BÍ MẬT – không lên GitHub**: Config.gs + Code.gs gộp sẵn để dán 1 lần. Tạo lại sau mỗi lần sửa Code.gs (lệnh ở mục 6) |
| `apps-script/Config.example.gs` | Mẫu cấu hình để commit |
| `apps-script/appsscript.json` | Manifest: timezone Asia/Ho_Chi_Minh, V8, web app (không dùng Advanced Service nào) |
| `tests/run.html` | **Bộ test**: mở `/tests/run.html` qua http server → phải ra "✔ N đạt, 0 lỗi". Tự nạp bản mới nhất của file |
| `tests/mocks.js` | Giả lập SpreadsheetApp (bỏ dấu `'` đầu chuỗi như Sheet thật, ghi lại công thức lọt vào), MailApp, ScriptApp, Utilities… |
| `tests/backend.test.js` | Test Code.gs + tax.js: thuế, giảm trừ, quyết toán, API, bảo mật, cảnh báo, sửa, lưu trữ cuối năm |
| `tests/e2e.test.js` | Test giao diện thật trong iframe 390px nối với backend giả lập |
| `manifest.webmanifest`, `assets/icon-*.png` | Cài lên màn hình chính như app (PWA) |

## 4. API (POST tới URL Web App)
Body: `{"token": API_TOKEN, "action": "...", "data": {...}}` → trả về `{"ok": true, "data": ...}` hoặc `{"ok": false, "error": "..."}`.

| action | data | ghi chú |
|---|---|---|
| `bootstrap` | – | `{incomes, settings:{dependents}, sheetUrl}` |
| `addIncome` | `date(yyyy-MM-dd), content, amount, category, kind, insurance, withheld` | `content` trống → tự đặt theo loại; trả `{income, alertSent}` |
| `updateIncome` | `id` + các trường như `addIncome` | sửa đúng dòng, giữ `createdAt`; trả `{income, alertSent}` |
| `deleteIncome` | `id` | |
| `saveSettings` | `dependents` (0–20) | |

Loại (`category`): `luong`, `vanglai`, `kinhdoanh` (freelance), `mienthue`, `giamtru` (khoản giảm trừ, cần `kind`: `tuthien`, `yte`, `giaoduc`, `huutri`).
`insurance` chỉ nhận cho `luong`; `withheld` chỉ nhận cho `luong`/`vanglai` và ≤ `amount`.

Google Sheet gồm các tab: `ThuNhap`, `CaiDat`, `TongKet`, `ThuNhap_<năm>` (lưu trữ). Thứ tự cột theo `SHEETS` trong Code.gs. **Chỉ thêm cột vào cuối**, không chèn giữa.

## 5. Quy định thuế đang áp dụng (kỳ tính thuế 2026, cập nhật 22/12/2026)
- Giảm trừ bản thân **15,5 tr/tháng (186 tr/năm)**, người phụ thuộc **6,2 tr/tháng**. NQ 110/2025/UBTVQH15.
- Biểu lũy tiến **5 bậc** theo tháng: ≤10 tr 5% · 10–30 tr 10% · 30–60 tr 20% · 60–100 tr 30% · >100 tr 35%. Luật 109/2025/QH15. Quyết toán năm dùng biểu tháng × 12.
- Thu nhập tính thuế = lương + vãng lai − bảo hiểm bắt buộc − giảm trừ gia cảnh − giảm trừ khác. NĐ 253/2026 Điều 46.
- Giảm trừ khác (NĐ 253/2026 Điều 46, 49): từ thiện/nhân đạo/khuyến học theo chứng từ (không giới hạn); y tế ≤ 23 tr/năm; học phí ≤ 24 tr/năm; hưu trí bổ sung, hưu trí tự nguyện, BH nhân thọ ≤ 3 tr/tháng (36 tr/năm). Từ thiện, y tế, học phí phải tự quyết toán (Điều 51.3).
- Vãng lai: khấu trừ 10% khi mỗi lần trả **≥ 5 tr** từ 01/7/2026 (trước đó ≥ 2 tr). NĐ 253/2026 Điều 50.
- Không phải quyết toán (Điều 51.1): số phải nộp < số đã nộp và không đòi hoàn; hoặc vãng lai nơi khác bình quân ≤ 15 tr/tháng đã bị trừ 10%.
- Hạn tự quyết toán: ngày cuối tháng 4 năm sau.
- Cá nhân kinh doanh / freelance: doanh thu **≤ 1 tỷ/năm** không nộp thuế; trên 1 tỷ ước tính 2% phần vượt (ngành dịch vụ). NĐ 68/2026, sửa bởi NĐ 141/2026.
- "Thuế đã bị trừ" chỉ cộng từ khoản lương và vãng lai.
- Mốc mail cảnh báo: 50/70/80/90/100% mức giảm trừ. Từ 90% trở lên, mỗi khoản lương/vãng lai mới đều gửi mail. Doanh thu freelance: mốc 80/100% của 1 tỷ.

## 6. Quy tắc khi sửa code (BẮT BUỘC)
1. **Đổi luật thuế** → sửa **cả** `assets/tax.js` và khối `TAX`/`calcTax_` trong `apps-script/Code.gs`, cập nhật mục 5 ở trên, phần quy định trong `index.html` và README. Test tự so sánh 2 phía trên 300 bộ dữ liệu ngẫu nhiên.
2. **Sau mỗi thay đổi**: chạy `python -m http.server 5517` rồi mở `http://localhost:5517/tests/run.html`. Phải đạt **0 lỗi** mới được push.
3. **Đổi CSS/JS** → tăng `?v=N` ở các thẻ `<link>`/`<script>` trong `index.html` (hiện là `v=9`), để điện thoại không giữ bản cũ.
4. **Không bao giờ** commit `apps-script/Config.gs`, `apps-script/DAN-VAO-APPS-SCRIPT.gs`, link Google Sheet, hay ghi email / mã truy cập vào file public. Trước khi commit, quét bí mật bằng `git grep --cached` các chuỗi trong Config.gs.
5. **Ít thao tác nhất**: mỗi form chỉ để lộ ô bắt buộc; giá trị mặc định thông minh (hôm nay, tự gợi ý thuế đã trừ); ô phụ nằm trong `<details>` có dòng tóm tắt giá trị; báo kết quả bằng toast, không thêm hộp/nút thừa.
6. Giữ giao diện **mobile-first, tối giản**: vùng bấm ≥ 44px, chữ ô nhập/ô chọn ≥ 16px (tránh iOS tự zoom), không tràn ngang ở 375px. Màu brand: Sky Blue `#0A84FF`, Power Black `#0D0D0D`, Hope Yellow `#FFC928`, xanh đậm `#003B8E`. Font: Montserrat cho tiêu đề, Roboto cho nội dung.
7. Không phần tử `position: fixed` nào được nằm trong phần tử có `backdrop-filter`/`transform`.
8. **CSP**: không dùng `<script>` nội tuyến, `onclick=`, hay thuộc tính `style="…"` trong chuỗi HTML (bị chặn). Gán style bằng `el.style.x = …` trong JS. Gọi mạng chỉ tới `script.google.com` / `script.googleusercontent.com`; muốn thêm nơi khác phải sửa CSP trong `index.html`.
9. Code.gs sửa xong:
   - tạo lại file dán: `{ printf '/* FILE GỘP ĐỂ DÁN VÀO APPS SCRIPT – KHÔNG ĐƯA LÊN GITHUB */\n\n'; cat apps-script/Config.gs; echo; cat apps-script/Code.gs; } > apps-script/DAN-VAO-APPS-SCRIPT.gs`
   - dán lên script.google.com → **Triển khai → Quản lý → ✏️ → Phiên bản mới** (giữ nguyên URL). Nếu thêm trigger hoặc quyền mới, chạy lại `setup()` (an toàn, không nhân đôi).
10. Toàn bộ chữ trên giao diện và trong mail viết **tiếng Việt có dấu**.

## 7. Giới hạn đã biết
- Số thuế là **ước tính**, không thay thế quyết toán. Năm đang chạy ghi "Tạm tính tới nay" vì giảm trừ cả năm được áp ngay từ đầu năm.
- Thuế freelance trên 1 tỷ dùng tỷ lệ 2% (dịch vụ); ngành khác tỷ lệ khác hoặc có thể chọn 15% trên thu nhập.
- Không tự đọc chứng từ khấu trừ; Kiệt tự nhập số thuế đã bị trừ (app gợi ý sẵn).
- Quota MailApp (Workspace ~1.500 mail/ngày) dư sức cho mục đích cá nhân.

## 8. Ý tưởng tiếp theo (chưa làm)
- Biểu đồ thu nhập theo tháng; xuất PDF tổng kết năm.
- Ước tính thuế cả năm theo xu hướng các tháng đã nhập (dự phóng).
- Nhắc mốc hạn quyết toán (đầu tháng 3, đầu tháng 4).
