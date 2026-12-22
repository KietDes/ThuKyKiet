# BỘ NÃO DỰ ÁN – THUẾ TNCN (Thư Ký Kiệt)

> File này là "bộ nhớ" của dự án. Ai (người hoặc AI) sửa code cũng đọc file này trước, và cập nhật lại khi có thay đổi quan trọng.
> Nhật ký thay đổi: [docs/CHANGELOG.md](docs/CHANGELOG.md) · Các quyết định & lý do: [docs/DECISIONS.md](docs/DECISIONS.md)

## 1. Dự án là gì
Công cụ cá nhân theo dõi **thu nhập & thuế thu nhập cá nhân** (brand **TKUP**), dùng chủ yếu trên **điện thoại**.
- Web: **https://kietdes.github.io/ThuKyKiet/** (GitHub Pages, repo `KietDes/ThuKyKiet`, nhánh `main`, thư mục gốc). **Repo công khai.**
- Nhập khoản thu → % đã dùng mức giảm trừ, tiền còn lại trước khi chịu thuế, thuế cả năm (tới từng đồng), đã bị trừ bao nhiêu, phải nộp thêm hay được hoàn, tình trạng quyết toán.
- **Cẩm nang** (`#camnang`): tóm tắt luật và cách quyết toán, mục nào cũng ghi nguồn. **Hỏi đáp** (bong bóng góc dưới): trả lời từ nội dung đã kiểm chứng + tính bằng công thức của app.
- Tự theo thời gian: qua 0h ngày 1/1 app tự sang năm mới, dữ liệu năm cũ giữ nguyên (chọn lại ở ô năm). Tháng 1–4 nhắc quyết toán năm vừa qua.
- **Đã bỏ** (đừng thêm lại nếu chủ dự án không yêu cầu): ghi chú công việc / Calendar / mail nhắc (22/12/2026), Google Keep (19/12/2026), **kết nối Google Apps Script + Google Sheet + mail cảnh báo (v3.0, 22/12/2026)**.

## 2. Kiến trúc
```
Điện thoại / trình duyệt
  index.html + assets/*  (GitHub Pages, trang tĩnh)
  └─ localStorage của chính máy đó: tk_data (mọi số liệu), tk_hide (đang ẩn số tiền)
KHÔNG có máy chủ, KHÔNG gọi mạng: CSP đặt connect-src 'none'.
```
- Dữ liệu chỉ nằm trên máy người dùng. Giữ an toàn bằng **Sao lưu ra file** / **Khôi phục từ file** trong ⚙ (file `.json`, gộp theo `id`, không sinh trùng).
- App gọi `navigator.storage.persist()` và nhắc thêm vào màn hình chính (iPhone có thể tự xoá dữ liệu web lâu không mở).
- Khoá cũ `tk_local` được chuyển sang `tk_data`; `tk_conf`, `tk_cache`, `tk_dest` (bản có kết nối Google) tự bị xoá.

## 3. Bản đồ file
| File | Vai trò |
|---|---|
| `index.html` | `#view-thue` (màn hình chính), `#view-camnang`, `#view-caidat`, khung hỏi đáp `#chat`. Có CSP + no-referrer + noindex |
| `assets/tax.js` | **Nơi duy nhất chứa con số của luật** (`TaxVN.RULES` theo từng năm) và công thức: `calcTax`, `tiers`, `progressive`, `monthlyWageTax`, `suggestWithheld`, `settlement`, `parseMoney`. Chỉ dùng số nguyên |
| `assets/kb.js` | **Nội dung luật** cho Cẩm nang và Hỏi đáp (`KB.guide`, `KB.qa`). Con số lấy từ `TaxVN`, không gõ tay lần hai. Mỗi mục có `src` (văn bản + link đã đọc) |
| `assets/app.js` | Giao diện: nhập / sửa / xoá, tổng kết, người phụ thuộc theo năm, sao lưu / khôi phục, CSV, ẩn số tiền, tự sang năm mới (`tick`) |
| `assets/chat.js` | Hỏi đáp chạy trên máy: nhận câu hỏi tính tiền (`parseCalc`), khớp từ khoá (`match`), không khớp thì đưa link tìm Google giới hạn trong trang chính thống. **Không gọi AI** |
| `assets/style.css` | Mobile-first, tối giản |
| `tests/run.html` | **Bộ test**: mở `/tests/run.html` qua http server → phải ra "0 lỗi" |
| `tests/tax.test.js` | Công thức thuế: từng năm, tới từng đồng, đối chiếu cách tính độc lập bằng BigInt trên 2.000 số ngẫu nhiên |
| `tests/kb.test.js` | Nội dung: mục nào cũng có nguồn, con số khớp công thức, mọi cách hỏi mẫu ra đúng câu trả lời, câu ngoài phạm vi không bị đoán bừa |
| `tests/e2e.test.js` | Giao diện thật trong khung 390px: nhập, sửa, giảm trừ, sao lưu → xoá → khôi phục, sang năm mới, cẩm nang, hỏi đáp, 0 lần gọi mạng |
| `manifest.webmanifest`, `assets/icon-*.png` | Cài lên màn hình chính như app (PWA) |
| `apps-script/` (chỉ còn trên máy, đã .gitignore) | File cấu hình cũ của bản có Google. Không dùng nữa, **không bao giờ commit** |

## 4. Dữ liệu
`localStorage.tk_data` = `{ v: 2, incomes: [...], deps: { "<năm>": { n, months } }, lastBackup, dirty }`

Mỗi khoản: `{ id, date (yyyy-MM-dd), content, category, kind, amount, insurance, withheld }`.
- `category`: `luong`, `vanglai`, `kinhdoanh` (chỉ dùng khi **có đăng ký kinh doanh**), `mienthue`, `giamtru` (cần `kind`: `tuthien`, `yte`, `giaoduc`, `huutri`).
- `insurance` chỉ có ở `luong`; `withheld` chỉ có ở `luong` / `vanglai` và ≤ `amount`. Mọi số tiền là số nguyên đồng.
- File sao lưu: `{ app: "thue-tncn", v: 2, exportedAt, incomes, deps }`. Khôi phục luôn đi qua `cleanIncome` (bỏ dòng sai, ngày không có thật, số vô lý).

## 5. Quy định thuế đang áp dụng (kiểm chứng ngày 22/12/2026)
Bảng số nằm trong `TaxVN.RULES` (tax.js). Tóm tắt:

| Nội dung | 2020–2025 | Từ 2026 |
|---|---|---|
| Giảm trừ bản thân / người phụ thuộc (tháng) | 11 tr / 4,4 tr (NQ 954/2020) | 15,5 tr / 6,2 tr (NQ 110/2025, Luật 109/2025) |
| Biểu lũy tiến theo tháng | 7 bậc: 5/10/18/32/52/80 tr → 5–35% | 5 bậc: 10/30/60/100 tr → 5/10/20/30/35% (Luật 109/2025 Điều 9) |
| Giảm trừ khác | từ thiện; hưu trí tự nguyện ≤ 1 tr/tháng | từ thiện; y tế ≤ 23 tr/năm; học phí ≤ 24 tr/năm; hưu trí + BH nhân thọ ≤ 3 tr/tháng (NĐ 253/2026 Điều 46, 49) |
| Kinh doanh (có đăng ký) | ≤ 100 tr không thuế; trên đó 2% **toàn bộ** doanh thu (TT 40/2021) | ≤ 1 tỷ không thuế; trên đó 2% **phần vượt** (NĐ 68/2026, NĐ 141/2026); **giảm 30% năm 2026, 2027** (NĐ 398/2026); trên 3 tỷ tính theo thu nhập → app không ước tính |
| Vãng lai không phải quyết toán | bình quân ≤ 10 tr/tháng | bình quân ≤ 15 tr/tháng (NĐ 253/2026 Điều 51) |

- Thu nhập tính thuế = lương + vãng lai − bảo hiểm bắt buộc − giảm trừ gia cảnh − giảm trừ khác. Quyết toán năm dùng biểu tháng × 12. Giảm trừ bản thân luôn đủ 12 tháng (NĐ 253/2026 Điều 48).
- Vãng lai: khấu trừ 10% khi mỗi lần trả ≥ 5 tr từ 01/7/2026 (trước đó ≥ 2 tr). NĐ 253/2026 Điều 50.
- **Làm tự do chưa đăng ký kinh doanh** → thu nhập là tiền lương, tiền công (NĐ 253/2026 Điều 8 khoản 2) → nhập ở "Vãng lai".
- Từ thiện, y tế, học phí chỉ được trừ khi tự quyết toán (Điều 51 khoản 3).
- Hạn tự quyết toán: ngày cuối tháng 4 năm sau, trùng ngày nghỉ thì dời sang ngày làm việc kế tiếp (NĐ 252/2026 Điều 10, Điều 3). Mẫu 02/QTT-TNCN (TT 89/2026). Đăng ký người phụ thuộc trước 31/12 của năm tính thuế, mẫu 20-ĐKT (TT 90/2026).
- "Thuế đã bị trừ" chỉ cộng từ khoản lương và vãng lai.
- Mốc báo trong app: 50/70/80/90/100% mức giảm trừ; doanh thu kinh doanh 80/100% của ngưỡng.

## 6. Quy tắc khi sửa code (BẮT BUỘC)
1. **Đổi luật thuế** → sửa `RULES` trong `assets/tax.js` trước, rồi rà câu chữ và nguồn trong `assets/kb.js` (đổi `KB.updated`), cập nhật mục 5 ở trên và README.
2. **Nội dung luật phải kiểm chứng**: chỉ viết vào `kb.js` điều đã mở và đọc ở văn bản hoặc trang chính thống, ghi `src`. Chưa kiểm chứng thì không viết. Hỏi đáp không được đoán: không khớp thì trả "chưa có câu trả lời đã kiểm chứng".
3. **Sau mỗi thay đổi**: chạy `python -m http.server 5517` rồi mở `http://localhost:5517/tests/run.html`. Phải **0 lỗi** mới được push.
4. **Đổi CSS/JS** → tăng `?v=N` ở các thẻ `<link>`/`<script>` trong `index.html` (hiện là `v=10`), để điện thoại không giữ bản cũ.
5. **Riêng tư (repo công khai)**: không ghi họ tên đầy đủ, email, số điện thoại, nơi làm việc, số liệu thu nhập thật vào bất kỳ file nào được commit (kể cả dữ liệu mẫu trong test). Không commit thư mục `apps-script/`. Trước khi commit, quét `git grep --cached` các chuỗi nhạy cảm.
6. **Không gọi mạng**: giữ `connect-src 'none'`. Muốn thêm tính năng cần mạng phải hỏi chủ dự án trước.
7. **Ít thao tác nhất**: mỗi form chỉ để lộ ô bắt buộc; giá trị mặc định thông minh (hôm nay, tự gợi ý thuế đã trừ); ô phụ nằm trong `<details>` có dòng tóm tắt giá trị; báo kết quả bằng toast.
8. Giữ giao diện **mobile-first, tối giản**: vùng bấm ≥ 44px, chữ ô nhập/ô chọn ≥ 16px (tránh iOS tự zoom), không tràn ngang ở 375px. Màu brand: Sky Blue `#0A84FF`, Power Black `#0D0D0D`, Hope Yellow `#FFC928`, xanh đậm `#003B8E`. Font: Montserrat cho tiêu đề, Roboto cho nội dung.
9. Không phần tử `position: fixed` nào được nằm trong phần tử có `backdrop-filter`/`transform`.
10. **CSP**: không dùng `<script>` nội tuyến, `onclick=`, hay thuộc tính `style="…"` trong chuỗi HTML (bị chặn). Gán style bằng `el.style.x = …` trong JS.
11. Số tiền hiển thị ở bảng tổng kết và cách tính là **số đầy đủ tới từng đồng**; chỉ viết gọn (tr, tỷ) khi không làm mất chữ số nào.
12. Toàn bộ chữ trên giao diện viết **tiếng Việt có dấu**.

## 7. Giới hạn đã biết
- Số thuế là **ước tính** trên số liệu người dùng nhập, không thay thế tờ khai quyết toán. Năm đang chạy ghi "Tạm tính tới nay".
- Dữ liệu nằm trên 1 máy: đổi máy hoặc xoá dữ liệu trình duyệt là mất nếu chưa sao lưu. Không đồng bộ giữa các máy.
- Không còn mail cảnh báo (thay bằng thông báo ngay trong app khi chạm mốc).
- Thuế kinh doanh chỉ ước tính theo tỷ lệ 2% ngành dịch vụ; không ước tính khi doanh thu trên 3 tỷ.
- Hỏi đáp chỉ trả lời được các câu có trong `kb.js`; câu khác dẫn sang tìm kiếm Google trên trang chính thống.
- Chưa kiểm chứng được: ngày chính xác hạn quyết toán 2026 sau kỳ nghỉ lễ 30/4–1/5/2027; hậu quả khi đăng ký người phụ thuộc sau 31/12. Cẩm nang không khẳng định hai điểm này.

## 8. Ý tưởng tiếp theo (chưa làm)
- Biểu đồ thu nhập theo tháng; xuất PDF tổng kết năm.
- Ước tính thuế cả năm theo xu hướng các tháng đã nhập (dự phóng).
- Rà lại `kb.js` mỗi đầu năm và khi có văn bản mới (ngưỡng kinh doanh từ 2027 có thể đổi).
