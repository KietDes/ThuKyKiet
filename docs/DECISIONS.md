# Các quyết định thiết kế & lý do

1. **GitHub Pages + Google Apps Script** (không cần máy chủ riêng). Pages chỉ phục vụ trang tĩnh. Apps Script chạy miễn phí dưới tài khoản Google của Kiệt, có sẵn Calendar, Sheet, Mail và trigger hẹn giờ.
2. **Google Sheet là nơi lưu dữ liệu.** Kiệt mở xem/sửa trực tiếp được, dễ lưu trữ theo năm, không mất dữ liệu khi đổi điện thoại.
3. **Mã truy cập (API_TOKEN)** thay cho đăng nhập Google. Web App phải để "Bất kỳ ai" thì trang GitHub mới gọi được, nên mọi yêu cầu đều phải kèm token. Token chỉ lưu trong `Config.gs` (không public) và `localStorage` của thiết bị.
4. **Gửi `text/plain`** khi POST: Apps Script không trả lời CORS preflight (OPTIONS), nên không đặt header `Content-Type: application/json`.
5. **Không tích hợp Google Keep** (đổi ngày 19/12/2026). Keep API chỉ dành cho Workspace doanh nghiệp và không thêm được dòng vào note có sẵn. Bản v1.0 vòng qua Google Tasks "DAILY TASK" + nút "Chép & mở Keep", nhưng Kiệt thấy rối nên đã bỏ hẳn.
6. **Công việc chỉ lên Google Calendar, không hỏi nơi lưu.** Ít lựa chọn = ít thao tác. Calendar lỗi thì việc vẫn được lưu vào Sheet và vẫn có mail nhắc.
12. **Tối ưu số lần chạm**: chỉ ô bắt buộc được để lộ, còn lại có giá trị mặc định và nằm trong phần thu gọn có dòng tóm tắt (người dùng vẫn thấy giá trị mà không phải mở). Nhập thu nhập nhanh nhất = gõ số tiền + Enter; nhập việc nhanh nhất = gõ tên + Enter (hôm nay, giờ tròn kế tiếp).
7. **Công thức thuế viết 2 nơi** (tax.js và Code.gs) vì Apps Script không import được file web. Bù lại, test so sánh 2 bản trên dữ liệu ngẫu nhiên.
8. **Thuế quy theo năm** (giảm trừ 186 tr/năm, biểu tháng × 12) vì thu nhập của Kiệt không đều theo tháng. Con số gần với kết quả quyết toán cuối năm nhất.
9. **Vãng lai cộng chung vào tiền công** khi tính mức chịu thuế. Đây là cách làm của quyết toán; khoản 10% đã bị khấu trừ được trừ lại.
10. **Freelance tự làm tính riêng** theo ngưỡng 1 tỷ doanh thu (cá nhân kinh doanh). Tiền người thân cho, lãi tiết kiệm thì không chịu thuế.
11. **Lưu trữ cuối năm bằng trigger hằng ngày** (thay vì trigger đúng 1/1). Hàm có thể chạy nhiều lần mà không sinh trùng (idempotent), nên lỡ 1 ngày vẫn chạy bù được.
