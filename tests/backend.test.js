/* Test backend apps-script/Code.gs trên Google giả lập (mocks.js). */
async function runBackendTests() {
  const M = window.__mock;
  const Y = new Date().getFullYear();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  h('Môi trường');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  line(true, 'Múi giờ trình duyệt: ' + tz + (tz === 'Asia/Ho_Chi_Minh' || tz === 'Asia/Saigon' || tz === 'Asia/Bangkok' ? '' : ' (khác +07, test giờ có thể lệch)'));

  h('Công thức thuế (tax.js)');
  const { progressive, calcTax, parseMoney, suggestWithheld, TAX: FT } = window.TaxVN;
  eq(progressive(0, FT.monthlyBrackets), 0, 'Thu nhập tính thuế 0 → thuế 0');
  eq(progressive(10e6, FT.monthlyBrackets), 500000, '10tr/tháng → 500.000 (bậc 1: 5%)');
  eq(progressive(11.35e6, FT.monthlyBrackets), 635000, '11,35tr/tháng → 635.000');
  eq(progressive(30e6, FT.monthlyBrackets), 2500000, '30tr/tháng → 2.500.000');
  eq(progressive(60e6, FT.monthlyBrackets), 8500000, '60tr/tháng → 8.500.000');
  eq(progressive(100e6, FT.monthlyBrackets), 20500000, '100tr/tháng → 20.500.000');
  eq(progressive(150e6, FT.monthlyBrackets), 38000000, '150tr/tháng → 38.000.000 (bậc 5: 35%)');
  eq(progressive(12 * 40e6, FT.brackets), 12 * progressive(40e6, FT.monthlyBrackets), 'Biểu năm = biểu tháng × 12');
  eq(suggestWithheld('luong', 30e6, 3.15e6, 0).value, 635000, 'Gợi ý khấu trừ lương 30tr, BH 3,15tr → 635.000');
  eq(suggestWithheld('luong', 30e6, 3.15e6, 1).value, 257500, 'Có 1 người phụ thuộc → 5,15tr × 5% = 257.500');
  eq(suggestWithheld('vanglai', 4e6, 0, 0, '2026-06-30').value, 400000, 'Vãng lai 4tr trước 01/7/2026 (ngưỡng 2tr) → trừ 10%');
  eq(suggestWithheld('vanglai', 4e6, 0, 0, '2026-07-01').value, 0, 'Vãng lai 4tr từ 01/7/2026 (ngưỡng 5tr) → không trừ');
  eq(suggestWithheld('vanglai', 5e6, 0, 0, '2026-12-01').value, 500000, 'Vãng lai đúng 5tr → trừ 500.000');
  eq(suggestWithheld('kinhdoanh', 50e6).value, 0, 'Freelance → không khấu trừ');
  [['12.500.000', 12500000], ['12500000', 12500000], ['12,500,000', 12500000], ['12.5tr', 12500000], ['12,5 triệu', 12500000],
   ['500k', 500000], ['1.2 tỷ', 1200000000], ['12.5', 12500000], ['3.150.000đ', 3150000], ['', 0], ['abc', NaN], ['-5', NaN]]
    .forEach(([i, o]) => eq(parseMoney(i), o, 'parseMoney("' + i + '") = ' + o));
  const s0 = calcTax([{ category: 'luong', amount: 200e6, insurance: 14e6 }, { category: 'vanglai', amount: 20e6, withheld: 2e6 },
    { category: 'kinhdoanh', amount: 300e6 }, { category: 'mienthue', amount: 50e6 }], 0);
  eq([s0.net, s0.taxable, s0.estimatedTax, s0.withheld, s0.business, s0.exempt], [206e6, 20e6, 1e6, 2e6, 300e6, 50e6], 'Tổng hợp năm nhiều loại thu nhập');
  eq(s0.balance, -1e6, 'Khấu trừ dư → được hoàn 1tr');

  h('Thuế: backend (Code.gs) khớp frontend (tax.js)');
  eq([TAX.personal, TAX.dependent, TAX.businessThreshold], [FT.personal, FT.dependent, FT.businessThreshold], 'Hằng số giảm trừ & ngưỡng giống nhau');
  eq(TAX.brackets.map((b) => b.slice()), FT.brackets.map((b) => b.slice()), 'Biểu thuế năm giống nhau');
  let mismatch = 0, firstBad = '';
  const cats = ['luong', 'vanglai', 'kinhdoanh', 'mienthue'];
  for (let k = 0; k < 300; k++) {
    const rows = Array.from({ length: 1 + Math.floor(Math.random() * 12) }, () => ({
      category: cats[Math.floor(Math.random() * 4)], amount: Math.round(Math.random() * 3e8),
      insurance: Math.round(Math.random() * 5e6), withheld: Math.round(Math.random() * 1e7),
    }));
    const deps = Math.floor(Math.random() * 3);
    const a = calcTax_(rows, deps, Y), b = calcTax(rows, deps);
    for (const key of ['net', 'deduction', 'taxable', 'estimatedTax', 'withheld', 'balance', 'remaining', 'business', 'exempt']) {
      if (a[key] !== b[key]) { mismatch++; firstBad = firstBad || key + ': ' + a[key] + ' ≠ ' + b[key]; }
    }
  }
  ok(mismatch === 0, '300 bộ dữ liệu ngẫu nhiên: 2 phía tính giống hệt', firstBad);

  h('setup()');
  M.reset();
  const url = setup();
  ok(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//.test(url), 'Tạo Google Sheet và trả về link');
  eq(M.sheetNames().sort(), ['CaiDat', 'CongViec', 'ThuNhap', 'TongKet'], 'Có đủ 4 tab, đã xoá Sheet1');
  eq(M.triggers.map((t) => t.fn).sort(), ['sendReminders', 'yearEndRollover'], 'Cài 2 trigger tự động');
  eq(M.triggers.find((t) => t.fn === 'sendReminders').everyMinutes, 10, 'Nhắc lịch kiểm tra mỗi 10 phút');
  ok(Object.values(M.tasklists).some((l) => l.title === 'DAILY TASK'), 'Tạo danh sách Google Tasks "DAILY TASK"');
  eq(M.mails.length, 1, 'Gửi 1 mail xác nhận cài đặt');
  setup();
  eq(M.triggers.length, 2, 'Chạy setup() lần 2 không nhân đôi trigger');
  eq(Object.keys(M.sheets).length, 1, 'Chạy setup() lần 2 không tạo Sheet mới');

  h('API & bảo mật');
  eq(call('bootstrap', {}, 'sai-ma').ok, false, 'Sai mã truy cập → từ chối');
  eq(call('xoaHet').ok, false, 'Hành động lạ → từ chối');
  ok(JSON.parse(doPost({ postData: { contents: 'không phải json' } }).getContent()).ok === false, 'Body hỏng → báo lỗi, không crash');
  ok(JSON.parse(doGet().getContent()).ok === true, 'doGet trả trạng thái');
  const b0 = call('bootstrap');
  ok(b0.ok && Array.isArray(b0.data.incomes) && b0.data.sheetUrl && b0.data.keepUrl, 'bootstrap trả dữ liệu + link Sheet + link Keep');

  h('Thu nhập + mail cảnh báo');
  M.mails = [];
  let r = call('addIncome', { date: Y + '-01-15', content: 'Lương T1', amount: 30e6, category: 'luong', insurance: 3.15e6, withheld: 635000 });
  ok(r.ok && r.data.income.id, 'Thêm khoản lương');
  eq(r.data.income.date, Y + '-01-15', 'Ngày trả về đúng định dạng yyyy-MM-dd');
  eq(r.data.alertSent, false, '14% mức giảm trừ → chưa gửi mail');
  eq(call('addIncome', { date: Y + '-01-15', content: 'x', amount: 0, category: 'luong' }).ok, false, 'Số tiền 0 → từ chối');
  eq(call('addIncome', { date: Y + '-01-15', content: 'x', amount: 1, category: 'abc' }).ok, false, 'Loại lạ → từ chối');
  eq(call('addIncome', { date: Y + '-02-31', content: 'x', amount: 1, category: 'luong' }).ok, false, 'Ngày không tồn tại (31/02) → từ chối');
  eq(call('addIncome', { date: '15/01/' + Y, content: 'x', amount: 1, category: 'luong' }).ok, false, 'Sai định dạng ngày → từ chối');
  eq(call('addIncome', { date: Y + '-01-15', content: '  ', amount: 1, category: 'luong' }).ok, false, 'Thiếu nội dung → từ chối');

  r = call('addIncome', { date: Y + '-03-01', content: 'Thù lao dự án', amount: 70e6, category: 'vanglai', withheld: 7e6 });
  eq(r.data.alertSent, true, 'Vượt mốc 50% → gửi mail');
  ok(/Còn .*% .*chạm mức chịu thuế/.test(M.mails[0].subject), 'Tiêu đề mail báo còn bao nhiêu % / tiền', M.mails[0] && M.mails[0].subject);
  ok(M.mails[0].to === CONFIG.ALERT_EMAIL, 'Mail gửi đúng địa chỉ cảnh báo');
  M.mails = [];
  r = call('addIncome', { date: Y + '-03-05', content: 'Freelance quay TVC', amount: 850e6, category: 'kinhdoanh' });
  eq(r.data.alertSent, true, 'Doanh thu freelance vượt 80% ngưỡng 1 tỷ → gửi mail');
  M.mails = [];
  r = call('addIncome', { date: Y + '-03-06', content: 'Mẹ cho', amount: 900e6, category: 'mienthue' });
  eq(r.data.alertSent, false, 'Tiền không chịu thuế → không ảnh hưởng, không mail');
  r = call('addIncome', { date: Y + '-06-01', content: 'Lương nửa năm', amount: 100e6, category: 'luong', insurance: 5e6 });
  ok(r.data.alertSent && /VƯỢT/.test(M.mails[M.mails.length - 1].subject), 'Vượt 100% → mail báo ĐÃ VƯỢT', M.mails.map((m) => m.subject).join('\n'));
  const nMail = M.mails.length;
  call('addIncome', { date: Y + '-06-02', content: 'Thưởng', amount: 1e6, category: 'luong' });
  eq(M.mails.length, nMail + 1, 'Từ 90% trở lên: nhập khoản lương nào cũng gửi mail');
  ok(M.mails[M.mails.length - 1].htmlBody.includes('Thưởng'), 'Nội dung mail có khoản vừa nhập');
  call('addIncome', { date: Y + '-06-03', content: '<script>alert(1)</script>', amount: 1e6, category: 'luong' });
  ok(!M.mails[M.mails.length - 1].htmlBody.includes('<script>'), 'Nội dung mail được escape HTML');

  const s = computeSummary_(Y);
  eq([s.wage, s.insurance, s.net], [202e6, 8.15e6, 193.85e6], 'Tổng hợp năm trên Sheet đúng');

  h('Cài đặt người phụ thuộc');
  eq(call('saveSettings', { dependents: 2 }).data.dependents, 2, 'Lưu 2 người phụ thuộc');
  eq(computeSummary_(Y).deduction, 186e6 + 2 * 74.4e6, 'Mức giảm trừ tăng theo người phụ thuộc');
  eq(call('saveSettings', { dependents: -3 }).data.dependents, 0, 'Số âm → 0');
  call('saveSettings', { dependents: 0 });
  eq(M.sheetData('CaiDat').length, 2, 'Cài đặt ghi đè, không nhân dòng');

  h('Xoá thu nhập');
  const incs = call('bootstrap').data.incomes;
  const before = incs.length;
  eq(call('deleteIncome', { id: incs[0].id }).ok, true, 'Xoá 1 khoản');
  eq(call('bootstrap').data.incomes.length, before - 1, 'Còn lại đúng số khoản');
  eq(call('deleteIncome', { id: 'khong-co' }).ok, false, 'Xoá id không tồn tại → báo lỗi');

  h('Công việc: chọn Calendar / Keep');
  M.mails = [];
  const future = new Date(Date.now() + 5 * 86400000);
  const fd = iso(future);
  let t = call('addTask', { title: 'Họp cả 2', type: 'doi-tac', date: fd, time: '14:00', duration: 90, location: 'B304', note: 'mang hợp đồng', toCalendar: true, toKeep: true });
  ok(t.ok && t.data.result.calendar && t.data.result.tasks, 'Cả hai → tạo cả sự kiện lẫn DAILY TASK', JSON.stringify(t));
  const ev = Object.values(M.events)[0];
  eq(ev && ev.title, '[Gặp đối tác] Họp cả 2', 'Tiêu đề sự kiện có loại việc');
  eq(ev && ev.color, CalendarApp.EventColor.RED, 'Màu theo loại việc');
  eq(ev && ev.end - ev.start, 90 * 60000, 'Thời lượng 1,5 giờ');
  eq(ev && ev.reminders, [120, 15], 'Nhắc popup 2 tiếng + 15 phút');
  const tk = M.allTasks()[0];
  ok(tk && tk.title === '14:00 Họp cả 2 (Gặp đối tác)' && tk.due === fd + 'T00:00:00.000Z', 'DAILY TASK có giờ, tên, loại, đúng ngày', JSON.stringify(tk));
  eq(t.data.task.start, fd + 'T14:00', 'Giờ bắt đầu trả về đúng');

  t = call('addTask', { title: 'Chỉ lịch', type: 'su-kien', date: fd, time: '09:00', toCalendar: true, toKeep: false });
  ok(t.data.result.calendar && !t.data.result.tasks, 'Chỉ Calendar → không thêm DAILY TASK');
  eq([Object.keys(M.events).length, M.allTasks().length], [2, 1], 'Đếm: 2 sự kiện, 1 task');
  t = call('addTask', { title: 'Chỉ Keep', type: 'ca-nhan', date: fd, time: '10:00', toCalendar: false, toKeep: true });
  ok(!t.data.result.calendar && t.data.result.tasks, 'Chỉ Keep → không tạo sự kiện');
  eq([Object.keys(M.events).length, M.allTasks().length], [2, 2], 'Đếm: 2 sự kiện, 2 task');
  eq(t.data.task.toCalendar === false && t.data.task.toKeep === true, true, 'Lưu lựa chọn nơi gắn');
  eq(call('addTask', { title: 'Không chọn', date: fd, time: '10:00', toCalendar: false, toKeep: false }).ok, false, 'Không chọn nơi nào → từ chối');
  t = call('addTask', { title: 'Cả ngày', type: 'tiec-tung', date: fd, allDay: true });
  ok(t.ok && Object.values(M.events).some((e) => e.allDay && e.title === '[Tiệc tùng] Cả ngày'), 'Sự kiện cả ngày');
  eq(call('addTask', { title: 'x', date: fd, time: '25:99' }).ok, false, 'Giờ sai → từ chối');
  eq(call('addTask', { title: '', date: fd, time: '10:00' }).ok, false, 'Thiếu tên → từ chối');
  const tl = call('addTask', { title: 'Loại lạ', type: 'zzz', date: fd, time: '08:00' });
  eq(tl.data.task.type, 'cong-viec', 'Loại lạ → mặc định Công việc');
  eq(M.mails.length, 0, 'Việc còn xa (5 ngày) → chưa gửi mail nhắc');

  h('Mail nhắc trước 2 tiếng');
  M.mails = [];
  const soon = new Date(Date.now() + 60 * 60000);
  const later = new Date(Date.now() + 3 * 3600000);
  const tSoon = call('addTask', { title: 'Sắp tới 1h', type: 'lich-hen', date: iso(soon), time: pad(soon.getHours()) + ':' + pad(soon.getMinutes()), toCalendar: false, toKeep: true });
  const isSameDay = iso(soon) === iso(new Date());
  ok(M.mails.some((m) => m.subject.includes('Sắp tới 1h')), 'Việc diễn ra trong 1 tiếng → gửi mail nhắc ngay khi lưu (kể cả chỉ chọn Keep)', M.mails.map((m) => m.subject).join('\n'));
  ok(/⏰ Lịch hẹn: Sắp tới 1h – \d{2}:\d{2} ngày \d{2}\/\d{2}\/\d{4}/.test((M.mails[0] || {}).subject || ''), 'Tiêu đề mail ngắn gọn: việc gì, khi nào', (M.mails[0] || {}).subject);
  call('addTask', { title: 'Còn 3h', date: iso(later), time: pad(later.getHours()) + ':' + pad(later.getMinutes()) });
  M.mails = [];
  sendReminders(); sendReminders();
  eq(M.mails.length, 0, 'Chạy trigger nhiều lần không gửi trùng; việc còn 3h chưa nhắc');
  // giả lập thời gian trôi: dời việc "Còn 3h" về còn 90 phút
  const rows = M.sheetData('CongViec');
  const row3 = rows.find((rw) => rw[2] === 'Còn 3h');
  row3[4] = new Date(Date.now() + 90 * 60000);
  sendReminders();
  eq(M.mails.length, 1, 'Khi còn ≤ 2 tiếng → trigger gửi mail nhắc');
  const past = rows.find((rw) => rw[2] === 'Chỉ lịch');
  past[4] = new Date(Date.now() - 3600000); past[11] = false;
  M.mails = [];
  sendReminders();
  eq([M.mails.length, past[11]], [0, 'Bỏ qua'], 'Việc đã qua mà chưa nhắc → đánh dấu "Bỏ qua", không gửi');
  const bt = call('bootstrap').data.tasks.find((x) => x.id === tSoon.data.task.id);
  eq(bt.reminderSent, 'true', 'Trạng thái "đã nhắc" trả về giao diện');
  void isSameDay;

  h('Xoá công việc');
  const evBefore = Object.keys(M.events).length, tkBefore = M.allTasks().length;
  const both = call('bootstrap').data.tasks.find((x) => x.title === 'Họp cả 2');
  eq(call('deleteTask', { id: both.id }).ok, true, 'Xoá việc');
  eq([Object.keys(M.events).length, M.allTasks().length], [evBefore - 1, tkBefore - 1], 'Xoá luôn sự kiện Calendar và DAILY TASK');
  eq(call('deleteTask', { id: 'zzz' }).ok, false, 'Xoá id lạ → báo lỗi');

  h('Cuối năm: lưu trữ tự động');
  M.mails = [];
  call('addIncome', { date: (Y - 1) + '-12-20', content: 'Lương T12 năm trước', amount: 25e6, category: 'luong', insurance: 2.6e6, withheld: 400000 });
  call('addIncome', { date: (Y - 1) + '-11-10', content: 'Vãng lai năm trước', amount: 8e6, category: 'vanglai', withheld: 800000 });
  const curCount = call('bootstrap').data.incomes.filter((x) => x.date.startsWith(String(Y))).length;
  yearEndRollover();
  const left = call('bootstrap').data.incomes;
  ok(left.every((x) => x.date.startsWith(String(Y))) && left.length === curCount, 'Tab chính chỉ còn dữ liệu năm nay (' + left.length + ' khoản)');
  ok(M.sheetNames().includes('ThuNhap_' + (Y - 1)), 'Tạo tab lưu trữ ThuNhap_' + (Y - 1));
  eq(M.sheetData('ThuNhap_' + (Y - 1)).length, 3, 'Tab lưu trữ có tiêu đề + 2 dòng');
  const tk2 = M.sheetData('TongKet');
  eq(tk2.length, 2, 'Ghi 1 dòng tổng kết năm');
  eq(tk2[1][0], Y - 1, 'Tổng kết đúng năm');
  ok(M.mails.length === 1 && M.mails[0].subject.includes('Tổng kết'), 'Gửi mail tổng kết năm');
  M.mails = [];
  yearEndRollover();
  eq([M.mails.length, M.sheetData('TongKet').length], [0, 2], 'Chạy lại hằng ngày không lặp tổng kết');
}
