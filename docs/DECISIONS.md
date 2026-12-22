# Các quyết định thiết kế & lý do

1. **GitHub Pages + Google Apps Script** (không cần máy chủ riêng). Pages chỉ phục vụ trang tĩnh. Apps Script chạy miễn phí dưới tài khoản Google của chủ dự án, có sẵn Sheet, Mail và trigger hẹn giờ.
2. **Google Sheet là nơi lưu dữ liệu.** Chủ dự án mở xem/sửa trực tiếp được, dễ lưu trữ theo năm, không mất dữ liệu khi đổi điện thoại. Link Sheet chỉ được máy chủ trả về khi có mã truy cập đúng, không nằm trên GitHub.
3. **Mã truy cập (API_TOKEN)** thay cho đăng nhập Google. Web App phải để "Bất kỳ ai" thì trang GitHub mới gọi được, nên mọi yêu cầu đều phải kèm token. Token chỉ lưu trong `Config.gs` (không public) và `localStorage` của thiết bị.
4. **Gửi `text/plain`** khi POST: Apps Script không trả lời CORS preflight (OPTIONS), nên không đặt header `Content-Type: application/json`.
5. **Chỉ làm thuế TNCN** (đổi ngày 22/12/2026). Phần ghi chú công việc + Calendar + mail nhắc đã bỏ theo yêu cầu của chủ dự án để tập trung làm tốt 1 việc. Google Keep đã bỏ từ 19/12/2026 (Keep API không dùng được với Gmail cá nhân, cách vòng qua Google Tasks thì rối). Đừng thêm lại nếu chủ dự án không yêu cầu.
6. **Một màn hình duy nhất**, không thanh điều hướng: mở app là thấy ngay % mức giảm trừ và ô nhập. Cài đặt (ít dùng) mở bằng nút ⚙.
7. **Công thức thuế viết 2 nơi** (tax.js và Code.gs) vì Apps Script không import được file web. Bù lại, test so sánh 2 bản trên 300 bộ dữ liệu ngẫu nhiên.
8. **Thuế quy theo năm** (giảm trừ 186 tr/năm, biểu tháng × 12) vì thu nhập không đều theo tháng. Con số gần với kết quả quyết toán cuối năm nhất. Hệ quả: đầu năm, số đã bị trừ hằng tháng thường lớn hơn thuế tính trên phần thu nhập đã nhập, nên năm đang chạy luôn ghi "Tạm tính tới nay" để không khẳng định sớm là được hoàn.
9. **Vãng lai cộng chung vào tiền công** khi tính mức chịu thuế. Đây là cách làm của quyết toán; khoản 10% đã bị khấu trừ được trừ lại.
10. **Freelance tự làm tính riêng** theo ngưỡng 1 tỷ doanh thu (cá nhân kinh doanh). Vượt 1 tỷ: ước tính 2% phần vượt (tỷ lệ ngành dịch vụ), chỉ để tham khảo vì tỷ lệ còn tuỳ ngành nghề và cách kê khai.
11. **Khoản giảm trừ nhập như 1 loại "thu nhập" riêng** (`giamtru` + cột `kind`) thay vì một màn hình khác: cùng form, cùng lịch sử, sửa/xoá như mọi khoản. Mức tối đa áp theo NĐ 253/2026 (y tế 23 tr, học phí 24 tr/năm, hưu trí tự nguyện 3 tr/tháng; từ thiện không giới hạn). App nhắc các khoản này phải tự quyết toán mới được trừ.
12. **"Thuế đã bị trừ" chỉ tính cho lương và vãng lai.** Khoản freelance không bị khấu trừ thuế TNCN theo biểu lũy tiến nên không được bù vào.
13. **Lưu trữ cuối năm bằng trigger hằng ngày** (thay vì trigger đúng 1/1). Hàm có thể chạy nhiều lần mà không sinh trùng, nên lỡ 1 ngày vẫn chạy bù được.
14. **Tối ưu số lần chạm**: chỉ ô bắt buộc được để lộ, còn lại có giá trị mặc định và nằm trong phần thu gọn có dòng tóm tắt (vẫn thấy giá trị mà không phải mở). Nhập nhanh nhất = gõ số tiền + Enter. Sửa = chạm vào khoản trong lịch sử.
15. **Bảo mật nhiều lớp dù dữ liệu ít**: CSP chặn script lạ; no-referrer; chặn công thức trong Sheet/CSV; so sánh token không lộ thời gian; giới hạn đầu vào; nút ẩn số tiền và nút ngắt kết nối trên thiết bị.

## Từ v3.0 (22/12/2026)
Các mục 1–4, 7, 13 ở trên (Apps Script, Google Sheet, mã truy cập, công thức viết 2 nơi, lưu trữ cuối năm bằng trigger) **không còn áp dụng**; giữ lại để biết lịch sử.

16. **Bỏ máy chủ, lưu trên máy.** Bản Google chưa từng được triển khai (cần chủ dự án tự đăng nhập và cấp quyền), nên dòng "Chưa kết nối Google" chỉ gây khó hiểu. App tĩnh không gọi mạng thì không còn gì để lộ: không token, không link Sheet, không email. Đổi lại mất mail cảnh báo và đồng bộ giữa các máy; bù bằng thông báo trong app và sao lưu / khôi phục bằng file.
17. **Hỏi đáp không dùng AI.** Yêu cầu là thông tin đúng 100%. Mô hình ngôn ngữ có thể trả lời sai mà nghe vẫn hợp lý, lại cần khoá API và máy chủ (trái với mục 16). Vì vậy hỏi đáp chỉ trả lời bằng nội dung đã đối chiếu văn bản (kèm nguồn) và phép tính của chính công thức; ngoài phạm vi thì nói rõ là chưa có đáp án và đưa link tìm Google giới hạn trong trang chính thống.
18. **Một nguồn con số.** Mọi con số của luật nằm trong `TaxVN.RULES`; Cẩm nang và Hỏi đáp sinh bảng, ví dụ từ đó. Đổi luật chỉ sửa một chỗ, không lo Cẩm nang nói một đằng, app tính một nẻo.
19. **Luật theo năm của từng khoản.** Mỗi khoản được tính theo quy định của năm ghi trên khoản đó, để số liệu năm cũ không bị tính lại theo luật mới.
20. **Số nguyên và hiện số đầy đủ.** Thuế từng bậc được giữ ở dạng "thuế × 100" (số nguyên) rồi mới làm tròn một lần. Bảng tổng kết không viết tắt số tiền.
21. **"Kinh doanh" thay cho "Freelance".** Ngưỡng 1 tỷ chỉ dành cho người có đăng ký kinh doanh; để nhãn "Freelance" dễ khiến người làm tự do chưa đăng ký tưởng mình được miễn thuế.
22. **Không ước tính khi không đủ căn cứ**: doanh thu kinh doanh trên 3 tỷ (luật tính theo thu nhập, app không biết chi phí) thì app nói rõ là không ước tính, thay vì đưa một con số có thể sai.
