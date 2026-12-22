# Các quyết định thiết kế & lý do

1. **GitHub Pages + Google Apps Script** (không cần máy chủ riêng). Pages chỉ phục vụ trang tĩnh. Apps Script chạy miễn phí dưới tài khoản Google của Kiệt, có sẵn Sheet, Mail và trigger hẹn giờ.
2. **Google Sheet là nơi lưu dữ liệu.** Kiệt mở xem/sửa trực tiếp được, dễ lưu trữ theo năm, không mất dữ liệu khi đổi điện thoại. Link Sheet chỉ được máy chủ trả về khi có mã truy cập đúng, không nằm trên GitHub.
3. **Mã truy cập (API_TOKEN)** thay cho đăng nhập Google. Web App phải để "Bất kỳ ai" thì trang GitHub mới gọi được, nên mọi yêu cầu đều phải kèm token. Token chỉ lưu trong `Config.gs` (không public) và `localStorage` của thiết bị.
4. **Gửi `text/plain`** khi POST: Apps Script không trả lời CORS preflight (OPTIONS), nên không đặt header `Content-Type: application/json`.
5. **Chỉ làm thuế TNCN** (đổi ngày 22/12/2026). Phần ghi chú công việc + Calendar + mail nhắc đã bỏ theo yêu cầu của Kiệt để tập trung làm tốt 1 việc. Google Keep đã bỏ từ 19/12/2026 (Keep API không dùng được với Gmail cá nhân, cách vòng qua Google Tasks thì rối). Đừng thêm lại nếu Kiệt không yêu cầu.
6. **Một màn hình duy nhất**, không thanh điều hướng: mở app là thấy ngay % mức giảm trừ và ô nhập. Cài đặt (ít dùng) mở bằng nút ⚙.
7. **Công thức thuế viết 2 nơi** (tax.js và Code.gs) vì Apps Script không import được file web. Bù lại, test so sánh 2 bản trên 300 bộ dữ liệu ngẫu nhiên.
8. **Thuế quy theo năm** (giảm trừ 186 tr/năm, biểu tháng × 12) vì thu nhập của Kiệt không đều theo tháng. Con số gần với kết quả quyết toán cuối năm nhất. Hệ quả: đầu năm, số đã bị trừ hằng tháng thường lớn hơn thuế tính trên phần thu nhập đã nhập, nên năm đang chạy luôn ghi "Tạm tính tới nay" để không khẳng định sớm là được hoàn.
9. **Vãng lai cộng chung vào tiền công** khi tính mức chịu thuế. Đây là cách làm của quyết toán; khoản 10% đã bị khấu trừ được trừ lại.
10. **Freelance tự làm tính riêng** theo ngưỡng 1 tỷ doanh thu (cá nhân kinh doanh). Vượt 1 tỷ: ước tính 2% phần vượt (tỷ lệ ngành dịch vụ), chỉ để tham khảo vì tỷ lệ còn tuỳ ngành nghề và cách kê khai.
11. **Khoản giảm trừ nhập như 1 loại "thu nhập" riêng** (`giamtru` + cột `kind`) thay vì một màn hình khác: cùng form, cùng lịch sử, sửa/xoá như mọi khoản. Mức tối đa áp theo NĐ 253/2026 (y tế 23 tr, học phí 24 tr/năm, hưu trí tự nguyện 3 tr/tháng; từ thiện không giới hạn). App nhắc các khoản này phải tự quyết toán mới được trừ.
12. **"Thuế đã bị trừ" chỉ tính cho lương và vãng lai.** Khoản freelance không bị khấu trừ thuế TNCN theo biểu lũy tiến nên không được bù vào.
13. **Lưu trữ cuối năm bằng trigger hằng ngày** (thay vì trigger đúng 1/1). Hàm có thể chạy nhiều lần mà không sinh trùng, nên lỡ 1 ngày vẫn chạy bù được.
14. **Tối ưu số lần chạm**: chỉ ô bắt buộc được để lộ, còn lại có giá trị mặc định và nằm trong phần thu gọn có dòng tóm tắt (vẫn thấy giá trị mà không phải mở). Nhập nhanh nhất = gõ số tiền + Enter. Sửa = chạm vào khoản trong lịch sử.
15. **Bảo mật nhiều lớp dù dữ liệu ít**: CSP chặn script lạ; no-referrer; chặn công thức trong Sheet/CSV; so sánh token không lộ thời gian; giới hạn đầu vào; nút ẩn số tiền và nút ngắt kết nối trên thiết bị.
