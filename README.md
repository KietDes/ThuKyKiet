# THUẾ TNCN · TKUP

**👉 Mở app: https://kietdes.github.io/ThuKyKiet/**
(Trên điện thoại: mở link → Chia sẻ → *Thêm vào MH chính* để dùng như một ứng dụng.)

Theo dõi thu nhập và ước tính **thuế thu nhập cá nhân** trong năm:
- Đã dùng bao nhiêu % mức giảm trừ, còn bao nhiêu tiền nữa thì bắt đầu chịu thuế.
- Thuế cả năm tới từng đồng, đã bị trừ bao nhiêu, phải nộp thêm hay được hoàn, hạn quyết toán. Bấm "Xem cách tính từng bước" để thấy từng bậc thuế.
- Tính đúng luật **của từng năm** (2020–2025 và từ 2026). Qua năm mới app tự chuyển năm, số liệu năm cũ vẫn giữ.
- **📖 Cẩm nang**: thuế TNCN vận hành thế nào, các khoản giảm trừ, vãng lai, quyết toán từng bước. Mục nào cũng ghi nguồn văn bản.
- **💬 Hỏi đáp**: hỏi "lương 30 triệu đóng thuế bao nhiêu", "khi nào phải quyết toán"… Trả lời từ nội dung đã kiểm chứng; câu chưa có đáp án thì nói rõ và đưa link tìm trên trang chính thống.

## Dữ liệu và riêng tư
- Mọi số liệu **chỉ nằm trên máy bạn** (bộ nhớ trình duyệt). App không có máy chủ, không tài khoản, và trang bị khoá không cho gọi mạng.
- Vào **⚙ → Sao lưu ra file** thỉnh thoảng để giữ bản dự phòng; đổi máy thì **Khôi phục từ file**.
- Repo này công khai nhưng không chứa số liệu của ai cả.

## Thao tác nhanh
- **Nhập**: gõ số tiền (`30` = 30 triệu, `30tr`, `500k`, `12.500.000`), chọn loại → **Lưu**. App hiện lại đúng số sẽ lưu ngay dưới ô nhập. Ngày, thuế đã bị trừ, bảo hiểm được tự điền ở dòng tóm tắt; bấm vào đó nếu cần sửa.
- **Sửa**: chạm vào 1 khoản trong lịch sử → sửa → **Cập nhật**. **Xoá**: nút ✕.
- **Khoản giảm trừ**: chọn *Khoản giảm trừ* → chọn loại (Từ thiện / Y tế / Học phí / Hưu trí tự nguyện) → nhập số trên chứng từ.
- **Người phụ thuộc**: ⚙ → bấm + / −. Tính riêng cho từng năm.
- **👁**: làm mờ mọi số tiền. **Tải CSV**: xuất lịch sử năm đang xem.

## Quy định đang dùng (kiểm chứng 22/12/2026)
| Nội dung | 2020–2025 | Từ 2026 |
|---|---|---|
| Giảm trừ bản thân | 11 tr/tháng | 15,5 tr/tháng = **186 tr/năm** |
| Mỗi người phụ thuộc | 4,4 tr/tháng | 6,2 tr/tháng |
| Biểu lũy tiến | 7 bậc | 5 bậc: ≤10 tr 5% · 10–30 tr 10% · 30–60 tr 20% · 60–100 tr 30% · >100 tr 35% |
| Giảm trừ khác | từ thiện; hưu trí tự nguyện ≤ 1 tr/tháng | từ thiện; y tế ≤ 23 tr/năm; học phí ≤ 24 tr/năm; hưu trí + BH nhân thọ ≤ 3 tr/tháng |
| Thù lao vãng lai | khấu trừ 10% từ 2 tr/lần | khấu trừ 10% từ **5 tr/lần** (từ 01/7/2026) |
| Kinh doanh có đăng ký | ≤ 100 tr/năm không thuế | ≤ **1 tỷ/năm** không thuế; năm 2026, 2027 giảm 30% |
| Hạn tự quyết toán | ngày cuối tháng 4 năm sau | ngày cuối tháng 4 năm sau |

Căn cứ và link nguồn của từng mục nằm trong Cẩm nang của app.

⚠️ Số liệu là ước tính để theo dõi, không thay thế tờ khai quyết toán. Khi quyết toán, đối chiếu chứng từ khấu trừ của nơi chi trả.

## Kiểm thử
```powershell
python -m http.server 5517
```
Sau đó mở <http://localhost:5517/tests/run.html>. Kết quả đúng: **0 lỗi**.

Tài liệu kỹ thuật ("bộ não" dự án): [CLAUDE.md](CLAUDE.md) · [docs/DECISIONS.md](docs/DECISIONS.md) · [docs/CHANGELOG.md](docs/CHANGELOG.md)
