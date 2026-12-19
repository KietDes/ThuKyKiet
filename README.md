# THƯ KÝ KIỆT · TKUP

**👉 Mở app: https://kietdes.github.io/ThuKyKiet/**
(Trên điện thoại: mở link → Chia sẻ → *Thêm vào MH chính* để dùng như một ứng dụng.)

Hai chức năng chính:
1. **Thu nhập & thuế TNCN**: nhập từng khoản thu → app tính bạn đã dùng bao nhiêu % mức giảm trừ, còn bao nhiêu tiền nữa thì phải nộp thuế, thuế ước tính cả năm, phải nộp thêm hay được hoàn. Có **mail cảnh báo** khi chạm 50/70/80/90/100%. Đầu năm mới, dữ liệu năm cũ tự chuyển sang tab `ThuNhap_<năm>`.
2. **Ghi chú công việc**: gõ tên việc, chọn loại và ngày giờ → tự lên **📅 Google Calendar** → **mail nhắc trước 2 tiếng**.

Tài liệu kỹ thuật ("bộ não" dự án): [CLAUDE.md](CLAUDE.md) · [docs/DECISIONS.md](docs/DECISIONS.md) · [docs/CHANGELOG.md](docs/CHANGELOG.md)

---

## Cài máy chủ Google Apps Script (1 lần, khoảng 5 phút)

> Đăng nhập **tài khoản Google Workspace công việc**: lịch và Sheet sẽ nằm trong tài khoản này.

1. Vào <https://script.google.com> → **Dự án mới** → đặt tên `Thu Ky Kiet`.
2. **Cài đặt dự án (⚙)** → tick **"Hiển thị tệp kê khai appsscript.json"**. Quay lại Trình chỉnh sửa, mở `appsscript.json` và dán nội dung [apps-script/appsscript.json](apps-script/appsscript.json).
3. Dán [apps-script/Code.gs](apps-script/Code.gs) vào `Code.gs`.
4. **＋ → Tập lệnh** → đặt tên `Config` → dán nội dung file `Config.gs`. File này có sẵn trong thư mục *Thư Ký* trên Google Drive, **không** có trên GitHub; mẫu ở [Config.example.gs](apps-script/Config.example.gs).
5. Chọn hàm **`setup`** → **Chạy** → cấp quyền (Nâng cao → Đi tới… → Cho phép). Bước này:
   - tạo Google Sheet **"TRỢ LÝ CÁ NHÂN – Dữ liệu"**,
   - cài nhắc lịch mỗi 10 phút và lưu trữ cuối năm,
   - gửi mail xác nhận (kèm link Sheet) tới Gmail cá nhân (ALERT_EMAIL trong Config.gs).
6. **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**. Chọn *Thực thi dưới dạng: Tôi*, *Người có quyền truy cập: Bất kỳ ai* → **Triển khai** → **sao chép URL** `…/exec`.
7. Mở app → **⚙ Cài đặt** → dán **URL Web App** và **Mã truy cập** (`API_TOKEN` trong Config.gs) → **Lưu & kết nối**. Trên mỗi thiết bị làm 1 lần.

> Khi sửa `Code.gs`: **Triển khai → Quản lý → ✏️ → Phiên bản: Mới** để giữ nguyên URL.

## Kiểm thử
```powershell
python -m http.server 5517
```
Sau đó mở <http://localhost:5517/tests/run.html>. Kết quả đúng: **"✔ 161 đạt, 0 lỗi"** (backend chạy trên Google giả lập, công thức thuế, giao diện mobile).

## Quy định thuế đang dùng (kỳ tính thuế 2026)
| Nội dung | Mức |
|---|---|
| Giảm trừ bản thân | 15,5 tr/tháng = **186 tr/năm** (NQ 110/2025/UBTVQH15) |
| Mỗi người phụ thuộc | 6,2 tr/tháng = 74,4 tr/năm |
| Biểu lũy tiến 5 bậc (thu nhập tính thuế/tháng) | ≤10 tr 5% · 10–30 tr 10% · 30–60 tr 20% · 60–100 tr 30% · >100 tr 35% (Luật 109/2025/QH15) |
| Thù lao vãng lai | Khấu trừ 10% khi mỗi lần trả **≥ 5 tr** (từ 01/7/2026; trước đó 2 tr). NĐ 253/2026 |
| Freelance / kinh doanh tự làm | Doanh thu **≤ 1 tỷ/năm** không nộp thuế (NĐ 68/2026, sửa bởi NĐ 141/2026) |

⚠️ Số liệu là ước tính để theo dõi. Khi quyết toán, đối chiếu chứng từ khấu trừ của nơi chi trả.

## Thao tác nhanh
- **Thu nhập**: gõ số tiền (`30tr`, `500k`, `12.500.000`), chọn loại → **Lưu** (hoặc Enter). Ghi chú không bắt buộc. Ngày, thuế đã bị trừ, bảo hiểm được tự điền và hiện ở dòng tóm tắt; bấm vào dòng đó nếu cần sửa.
- **Công việc**: gõ tên việc, bấm **Hôm nay / Ngày mai**, chỉnh giờ (mặc định là giờ tròn kế tiếp) → **Lưu vào Calendar**. Thời lượng (mặc định 1 giờ), địa điểm, ghi chú nằm trong phần thu gọn.
