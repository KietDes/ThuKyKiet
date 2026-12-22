# THƯ KÝ KIỆT · Thuế TNCN · TKUP

**👉 Mở app: https://kietdes.github.io/ThuKyKiet/**
(Trên điện thoại: mở link → Chia sẻ → *Thêm vào MH chính* để dùng như một ứng dụng.)

Theo dõi thu nhập và ước tính **thuế thu nhập cá nhân** trong năm:
- Đã dùng bao nhiêu % mức giảm trừ, còn bao nhiêu tiền nữa thì bắt đầu chịu thuế.
- Thuế ước tính cả năm, đã bị trừ bao nhiêu, phải nộp thêm hay được hoàn, hạn quyết toán.
- Khoản giảm trừ (từ thiện, y tế, học phí, hưu trí tự nguyện) có mức tối đa theo luật.
- **Mail cảnh báo** khi chạm 50/70/80/90/100% mức giảm trừ, hoặc doanh thu freelance chạm 80/100% của 1 tỷ.
- Đầu năm mới, dữ liệu năm cũ tự chuyển sang tab `ThuNhap_<năm>` và gửi mail tổng kết.

Tài liệu kỹ thuật ("bộ não" dự án): [CLAUDE.md](CLAUDE.md) · [docs/DECISIONS.md](docs/DECISIONS.md) · [docs/CHANGELOG.md](docs/CHANGELOG.md)

---

## Cài máy chủ Google Apps Script (1 lần, khoảng 5 phút)

> Đăng nhập **tài khoản Google Workspace công việc**: Sheet dữ liệu sẽ nằm trong tài khoản này.

1. Vào <https://script.google.com> → **Dự án mới** → đặt tên `Thu Ky Kiet`.
2. **Cài đặt dự án (⚙)** → đặt múi giờ **(GMT+07:00) Bangkok/Hà Nội**.
3. Quay lại Trình chỉnh sửa, xoá hết nội dung `Mã.gs` / `Code.gs`, dán toàn bộ file **`apps-script/DAN-VAO-APPS-SCRIPT.gs`** (có sẵn trong thư mục *Thư Ký* trên Google Drive, **không** có trên GitHub vì chứa mã bí mật) → 💾 Lưu.
   *Cách khác:* dán [Code.gs](apps-script/Code.gs) và tạo thêm tệp `Config` từ mẫu [Config.example.gs](apps-script/Config.example.gs).
4. Chọn hàm **`setup`** → **Chạy** → cấp quyền (Nâng cao → Đi tới… → Cho phép). Bước này:
   - tạo Google Sheet **"THƯ KÝ KIỆT – Thuế TNCN"**,
   - cài lưu trữ cuối năm (chạy lúc 0h mỗi ngày, chỉ làm việc khi có dữ liệu năm cũ),
   - gửi mail xác nhận (kèm link Sheet) tới Gmail cá nhân.
5. **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**. Chọn *Thực thi dưới dạng: Tôi*, *Người có quyền truy cập: Bất kỳ ai* → **Triển khai** → **sao chép URL** `…/exec`.
6. Mở app → **⚙** → dán **URL Web App** và **Mã truy cập** (`API_TOKEN` trong Config.gs) → **Lưu & kết nối**. Mỗi thiết bị làm 1 lần.

> Khi sửa `Code.gs`: **Triển khai → Quản lý → ✏️ → Phiên bản: Mới** để giữ nguyên URL.
> Nếu trước đây đã cài bản có phần công việc: chạy lại `setup()` một lần để xoá trigger nhắc lịch cũ.

## Kiểm thử
```powershell
python -m http.server 5517
```
Sau đó mở <http://localhost:5517/tests/run.html>. Kết quả đúng: **"✔ 182 đạt, 0 lỗi"** (backend chạy trên Google giả lập, công thức thuế 2 phía, giao diện mobile).

## Quy định thuế đang dùng (kỳ tính thuế 2026)
| Nội dung | Mức |
|---|---|
| Giảm trừ bản thân | 15,5 tr/tháng = **186 tr/năm** (NQ 110/2025/UBTVQH15) |
| Mỗi người phụ thuộc | 6,2 tr/tháng = 74,4 tr/năm |
| Biểu lũy tiến 5 bậc (thu nhập tính thuế/tháng) | ≤10 tr 5% · 10–30 tr 10% · 30–60 tr 20% · 60–100 tr 30% · >100 tr 35% (Luật 109/2025/QH15) |
| Giảm trừ khác | Từ thiện theo chứng từ · y tế ≤ 23 tr/năm · học phí ≤ 24 tr/năm · hưu trí tự nguyện, BH nhân thọ ≤ 3 tr/tháng (NĐ 253/2026 Điều 46, 49). Phải tự quyết toán mới được trừ |
| Thù lao vãng lai | Khấu trừ 10% khi mỗi lần trả **≥ 5 tr** (từ 01/7/2026; trước đó 2 tr). NĐ 253/2026 Điều 50 |
| Không phải quyết toán | Đã nộp thừa mà không đòi hoàn; hoặc vãng lai nơi khác bình quân ≤ 15 tr/tháng đã bị trừ 10% (NĐ 253/2026 Điều 51) |
| Freelance / kinh doanh tự làm | Doanh thu **≤ 1 tỷ/năm** không nộp thuế; trên 1 tỷ ước tính 2% phần vượt (NĐ 68/2026, sửa bởi NĐ 141/2026) |
| Hạn tự quyết toán | Ngày cuối tháng 4 năm sau |

⚠️ Số liệu là ước tính để theo dõi. Khi quyết toán, đối chiếu chứng từ khấu trừ của nơi chi trả.

## Thao tác nhanh
- **Nhập**: gõ số tiền (`30tr`, `500k`, `12.500.000`), chọn loại → **Lưu** (hoặc Enter). Ghi chú không bắt buộc. Ngày, thuế đã bị trừ, bảo hiểm được tự điền và hiện ở dòng tóm tắt; bấm vào dòng đó nếu cần sửa.
- **Sửa**: chạm vào 1 khoản trong lịch sử → sửa → **Cập nhật**. **Xoá**: nút ✕.
- **Khoản giảm trừ**: chọn *Khoản giảm trừ* → chọn loại (Từ thiện / Y tế / Học phí / Hưu trí tự nguyện) → nhập số tiền.
- **👁**: làm mờ mọi số tiền. **Tải CSV**: xuất lịch sử năm đang xem.
