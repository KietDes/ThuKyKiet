/* Test backend apps-script/Code.gs trên Google giả lập (mocks.js) + công thức thuế assets/tax.js. */
async function runBackendTests() {
  const M = window.__mock;
  const Y = new Date().getFullYear();

  h('Môi trường');
  line(true, 'Múi giờ trình duyệt: ' + Intl.DateTimeFormat().resolvedOptions().timeZone);

  h('Công thức thuế (tax.js)');
  const { progressive, calcTax, parseMoney, suggestWithheld, settlement, TAX: FT } = window.TaxVN;
  eq(progressive(0, FT.monthlyBrackets), 0, 'Thu nhập tính thuế 0 → thuế 0');
  eq(progressive(10e6, FT.monthlyBrackets), 500000, '10tr/tháng → 500.000 (bậc 1: 5%)');
  eq(progressive(11.35e6, FT.monthlyBrackets), 635000, '11,35tr/tháng → 635.000');
  eq(progressive(30e6, FT.monthlyBrackets), 2500000, '30tr/tháng → 2.500.000');
  eq(progressive(60e6, FT.monthlyBrackets), 8500000, '60tr/tháng → 8.500.000');
  eq(progressive(100e6, FT.monthlyBrackets), 20500000, '100tr/tháng → 20.500.000');
  eq(progressive(150e6, FT.monthlyBrackets), 38000000, '150tr/tháng → 38.000.000 (bậc 5: 35%)');
  eq(progressive(12 * 40e6, FT.brackets), 12 * progressive(40e6, FT.monthlyBrackets), 'Biểu năm = biểu tháng × 12');
  eq([FT.personal, FT.dependent], [186e6, 74.4e6], 'Giảm trừ 15,5 tr/tháng bản thân, 6,2 tr/tháng người phụ thuộc (NQ 110/2025)');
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
  eq(calcTax([{ category: 'kinhdoanh', amount: 100e6, withheld: 5e6 }], 0).withheld, 0, 'Thuế ghi ở khoản freelance không bù vào thuế lương');

  h('Giảm trừ khác & freelance trên 1 tỷ');
  const g = calcTax([{ category: 'luong', amount: 300e6 },
    { category: 'giamtru', kind: 'yte', amount: 30e6 }, { category: 'giamtru', kind: 'giaoduc', amount: 10e6 },
    { category: 'giamtru', kind: 'huutri', amount: 50e6 }, { category: 'giamtru', kind: 'tuthien', amount: 5e6 }], 0);
  eq(g.otherDeduction, 23e6 + 10e6 + 36e6 + 5e6, 'Y tế ≤ 23tr, học phí ≤ 24tr, hưu trí ≤ 36tr, từ thiện không giới hạn');
  eq(g.otherRaw, 95e6, 'Ghi nhận tổng đã nhập để báo vượt mức tối đa');
  eq(g.deduction, 186e6 + 74e6, 'Mức giảm trừ = gia cảnh + giảm trừ khác');
  eq(g.taxable, 300e6 - 260e6, 'Thu nhập tính thuế trừ cả giảm trừ khác');
  eq(calcTax([{ category: 'giamtru', kind: 'zzz', amount: 1e6 }], 0).otherDeduction, 1e6, 'Loại giảm trừ lạ → tính như từ thiện');
  eq(calcTax([{ category: 'giamtru', amount: 9e6 }], 0).wage, 0, 'Khoản giảm trừ không cộng vào thu nhập');
  eq(calcTax([{ category: 'kinhdoanh', amount: 1e9 }], 0).businessTax, 0, 'Doanh thu đúng 1 tỷ → không thuế');
  eq(calcTax([{ category: 'kinhdoanh', amount: 1.5e9 }], 0).businessTax, 10e6, 'Doanh thu 1,5 tỷ → 2% × 500tr = 10tr');

  h('Tình trạng quyết toán');
  eq(settlement(calcTax([], 0), 2026).level, '', 'Chưa có dữ liệu');
  const due = settlement(calcTax([{ category: 'luong', amount: 300e6 }], 0), 2026);
  ok(due.level === 'due' && /cuối tháng 4\/2027/.test(due.text), 'Còn thiếu thuế → phải nộp thêm, nêu hạn cuối tháng 4 năm sau', due.text);
  const dueCasual = settlement(calcTax([{ category: 'luong', amount: 250e6 }, { category: 'vanglai', amount: 100e6, withheld: 10e6 }], 0), 2026);
  ok(/không phải quyết toán phần vãng lai/.test(dueCasual.text), 'Có lương + vãng lai ≤ 15tr/tháng → nhắc được miễn quyết toán phần vãng lai', dueCasual.text);
  eq(settlement(calcTax([{ category: 'vanglai', amount: 50e6, withheld: 5e6 }], 0), 2026).level, 'refund', 'Bị trừ thừa → được hoàn');
  eq(settlement(calcTax([{ category: 'luong', amount: 100e6 }], 0), 2026).level, 'ok', 'Chưa tới mức → chưa phát sinh thuế');
  const early = settlement(calcTax([{ category: 'luong', amount: 30e6, withheld: 635000 }], 0), 2026, true);
  ok(early.level === 'refund' && /^Tạm tính tới nay/.test(early.text) && /Nếu tới cuối năm vẫn vậy/.test(early.text),
    'Năm chưa hết: mới 1 tháng lương → ghi "Tạm tính tới nay", chưa khẳng định được hoàn', early.text);
  ok(/^Chưa phát sinh/.test(settlement(calcTax([{ category: 'luong', amount: 100e6 }], 0), 2026).text), 'Năm đã hết: câu viết hoa đầu, không có chữ "tạm tính"');

  h('Thuế: backend (Code.gs) khớp frontend (tax.js)');
  eq([TAX.personal, TAX.dependent, TAX.businessThreshold, TAX.businessRate], [FT.personal, FT.dependent, FT.businessThreshold, FT.businessRate], 'Hằng số giảm trừ & ngưỡng giống nhau');
  eq(TAX.brackets.map((b) => b.slice()), FT.brackets.map((b) => b.slice()), 'Biểu thuế năm giống nhau');
  eq(Object.entries(TAX.deductionCaps).map(([k, v]) => [k, String(v)]), Object.entries(FT.deductionCaps).map(([k, v]) => [k, String(v)]), 'Mức tối đa giảm trừ khác giống nhau');
  let mismatch = 0, firstBad = '';
  const cats = ['luong', 'vanglai', 'kinhdoanh', 'mienthue', 'giamtru'];
  const kinds = ['tuthien', 'yte', 'giaoduc', 'huutri', ''];
  for (let k = 0; k < 300; k++) {
    const rows = Array.from({ length: 1 + Math.floor(Math.random() * 14) }, () => ({
      category: cats[Math.floor(Math.random() * cats.length)], kind: kinds[Math.floor(Math.random() * kinds.length)],
      amount: Math.round(Math.random() * 6e8), insurance: Math.round(Math.random() * 5e6), withheld: Math.round(Math.random() * 1e7),
    }));
    const deps = Math.floor(Math.random() * 3);
    const a = calcTax_(rows, deps, Y), b = calcTax(rows, deps);
    for (const key of ['net', 'familyDeduction', 'otherDeduction', 'otherRaw', 'deduction', 'taxable', 'estimatedTax', 'withheld', 'balance', 'remaining', 'pct', 'business', 'businessTax', 'casual', 'exempt']) {
      if (a[key] !== b[key]) { mismatch++; firstBad = firstBad || key + ': ' + a[key] + ' ≠ ' + b[key]; }
    }
  }
  ok(mismatch === 0, '300 bộ dữ liệu ngẫu nhiên: 2 phía tính giống hệt', firstBad);

  h('setup()');
  M.reset();
  const url = setup();
  ok(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//.test(url), 'Tạo Google Sheet và trả về link');
  eq(M.sheetNames().sort(), ['CaiDat', 'ThuNhap', 'TongKet'], 'Có đủ 3 tab, không còn tab Công việc, đã xoá Sheet1');
  eq(M.triggers.map((t) => t.fn), ['yearEndRollover'], 'Chỉ 1 trigger: lưu trữ cuối năm (không còn nhắc lịch)');
  ok(typeof CalendarApp === 'undefined' && typeof sendReminders === 'undefined' && typeof addTask_ === 'undefined', 'Không còn dùng Calendar / công việc');
  eq(M.mails.length, 1, 'Gửi 1 mail xác nhận cài đặt');
  M.triggers.push({ fn: 'sendReminders' }); // trigger của bản cũ
  setup();
  eq(M.triggers.map((t) => t.fn), ['yearEndRollover'], 'Chạy setup() lần 2: xoá trigger cũ, không nhân đôi');
  eq(Object.keys(M.sheets).length, 1, 'Chạy setup() lần 2 không tạo Sheet mới');

  h('API & bảo mật');
  eq(call('bootstrap', {}, 'sai-ma').ok, false, 'Sai mã truy cập → từ chối');
  eq(call('bootstrap', {}, CONFIG.API_TOKEN + 'x').ok, false, 'Mã dài hơn 1 ký tự → từ chối');
  eq(call('xoaHet').ok, false, 'Hành động lạ → từ chối');
  eq(call('constructor').ok, false, 'Hành động "constructor" (thuộc tính có sẵn) → từ chối');
  eq(call('addTask', { title: 'x', date: '2026-12-30', time: '10:00' }).ok, false, 'API công việc đã bỏ');
  ok(JSON.parse(doPost({ postData: { contents: 'không phải json' } }).getContent()).ok === false, 'Body hỏng → báo lỗi, không crash');
  ok(JSON.parse(doGet().getContent()).ok === true, 'doGet trả trạng thái');
  const b0 = call('bootstrap');
  ok(b0.ok && Array.isArray(b0.data.incomes) && b0.data.sheetUrl && !('tasks' in b0.data), 'bootstrap trả thu nhập + link Sheet, không còn công việc');

  h('Thu nhập + mail cảnh báo');
  M.mails = [];
  let r = call('addIncome', { date: Y + '-01-15', content: 'Lương T1', amount: 30e6, category: 'luong', insurance: 3.15e6, withheld: 635000 });
  ok(r.ok && r.data.income.id, 'Thêm khoản lương');
  eq(r.data.income.date, Y + '-01-15', 'Ngày trả về đúng định dạng yyyy-MM-dd');
  eq(r.data.alertSent, false, '14% mức giảm trừ → chưa gửi mail');
  eq(call('addIncome', { date: Y + '-01-15', content: 'x', amount: 0, category: 'luong' }).ok, false, 'Số tiền 0 → từ chối');
  eq(call('addIncome', { date: Y + '-01-15', content: 'x', amount: 2e12, category: 'luong' }).ok, false, 'Số tiền quá lớn (nhập nhầm) → từ chối');
  eq(call('addIncome', { date: Y + '-01-15', content: 'x', amount: 1, category: 'abc' }).ok, false, 'Loại lạ → từ chối');
  eq(call('addIncome', { date: Y + '-02-31', content: 'x', amount: 1, category: 'luong' }).ok, false, 'Ngày không tồn tại (31/02) → từ chối');
  eq(call('addIncome', { date: '2019-01-01', content: 'x', amount: 1, category: 'luong' }).ok, false, 'Năm ngoài phạm vi → từ chối');
  eq(call('addIncome', { date: '15/01/' + Y, content: 'x', amount: 1, category: 'luong' }).ok, false, 'Sai định dạng ngày → từ chối');
  eq(call('addIncome', { date: Y + '-01-15', content: 'x', amount: 1e6, category: 'luong', withheld: 2e6 }).ok, false, 'Thuế đã trừ lớn hơn số tiền → từ chối');
  const noName = call('addIncome', { date: Y + '-01-16', content: '  ', amount: 1, category: 'vanglai' });
  eq(noName.ok && noName.data.income.content, 'Thù lao vãng lai', 'Bỏ trống nội dung → tự đặt theo loại');
  call('deleteIncome', { id: noName.data.income.id });
  const longTxt = call('addIncome', { date: Y + '-01-16', content: 'a'.repeat(500), amount: 1, category: 'mienthue' });
  eq(longTxt.data.income.content.length, 200, 'Nội dung quá dài → cắt còn 200 ký tự');
  call('deleteIncome', { id: longTxt.data.income.id });
  const biz = call('addIncome', { date: Y + '-01-17', content: 'Dự án', amount: 1e6, category: 'kinhdoanh', withheld: 1e5, insurance: 1e5 });
  eq([biz.data.income.withheld, biz.data.income.insurance], [0, 0], 'Freelance: bỏ qua thuế đã trừ / bảo hiểm (không áp dụng)');
  call('deleteIncome', { id: biz.data.income.id });

  r = call('addIncome', { date: Y + '-03-01', content: 'Thù lao dự án', amount: 70e6, category: 'vanglai', withheld: 7e6 });
  eq(r.data.alertSent, true, 'Vượt mốc 50% → gửi mail');
  ok(/Còn .*% .*chạm mức chịu thuế/.test(M.mails[0] && M.mails[0].subject), 'Tiêu đề mail báo còn bao nhiêu % / tiền', M.mails[0] && M.mails[0].subject);
  ok(M.mails[0] && M.mails[0].to === CONFIG.ALERT_EMAIL, 'Mail gửi đúng địa chỉ cảnh báo');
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

  h('Chặn chèn công thức vào Google Sheet');
  M.formulas = [];
  const evil = '=HYPERLINK("http://x.example","bấm")';
  const fx = call('addIncome', { date: Y + '-06-04', content: evil, amount: 1, category: 'mienthue' });
  eq(M.formulas, [], 'Không có công thức nào lọt vào Sheet');
  eq(fx.data.income.content, evil, 'Nội dung vẫn hiển thị đúng như đã gõ');
  eq(call('bootstrap').data.incomes.find((x) => x.id === fx.data.income.id).content, evil, 'Đọc lại từ Sheet vẫn đúng');
  call('deleteIncome', { id: fx.data.income.id });

  h('Sửa khoản thu nhập');
  const cnt = call('bootstrap').data.incomes.length;
  const target = call('bootstrap').data.incomes.find((x) => x.content === 'Thưởng');
  const created = M.sheetData('ThuNhap').find((rw) => rw[0] === target.id)[1];
  const up = call('updateIncome', { id: target.id, date: Y + '-06-05', content: 'Thưởng quý 2', amount: 5e6, category: 'luong', insurance: 0, withheld: 1e5 });
  ok(up.ok && up.data.income.amount === 5e6 && up.data.income.content === 'Thưởng quý 2', 'Cập nhật số tiền, nội dung', JSON.stringify(up));
  const rowNow = M.sheetData('ThuNhap').find((rw) => rw[0] === target.id);
  eq([rowNow[4], rowNow[7], rowNow[1] === created], [5e6, 1e5, true], 'Sheet đổi đúng dòng, giữ ngày tạo');
  eq(call('bootstrap').data.incomes.length, cnt, 'Sửa không sinh thêm dòng');
  eq(call('updateIncome', { id: 'khong-co', date: Y + '-06-05', amount: 1, category: 'luong' }).ok, false, 'Sửa id không tồn tại → báo lỗi');
  eq(call('updateIncome', { date: Y + '-06-05', amount: 1, category: 'luong' }).ok, false, 'Sửa thiếu id → báo lỗi');
  eq(call('updateIncome', { id: target.id, date: Y + '-06-05', amount: -1, category: 'luong' }).ok, false, 'Sửa với số tiền sai → từ chối');
  eq(call('bootstrap').data.incomes.find((x) => x.id === target.id).amount, 5e6, 'Sửa lỗi thì dữ liệu cũ giữ nguyên');

  h('Khoản giảm trừ');
  const before = computeSummary_(Y).deduction;
  const yt = call('addIncome', { date: Y + '-07-01', amount: 30e6, category: 'giamtru', kind: 'yte' });
  ok(yt.ok && yt.data.income.content === 'Y tế' && yt.data.income.kind === 'yte', 'Thêm chi y tế, tự đặt tên "Y tế"');
  eq(computeSummary_(Y).deduction - before, 23e6, 'Y tế 30tr → chỉ được trừ tối đa 23tr');
  eq(call('addIncome', { date: Y + '-07-02', amount: 1e6, category: 'giamtru', kind: 'xyz' }).data.income.kind, 'tuthien', 'Loại giảm trừ lạ → từ thiện');
  eq(M.sheetData('ThuNhap')[0], SHEETS.income.cols, 'Tab ThuNhap đúng cột (thêm cột kind ở cuối)');

  h('Cài đặt người phụ thuộc');
  eq(call('saveSettings', { dependents: 2 }).data.dependents, 2, 'Lưu 2 người phụ thuộc');
  eq(computeSummary_(Y).familyDeduction, 186e6 + 2 * 74.4e6, 'Mức giảm trừ gia cảnh tăng theo người phụ thuộc');
  eq(call('saveSettings', { dependents: -3 }).data.dependents, 0, 'Số âm → 0');
  eq(call('saveSettings', { dependents: 999 }).data.dependents, 20, 'Số quá lớn → tối đa 20');
  call('saveSettings', { dependents: 0 });
  eq(M.sheetData('CaiDat').length, 2, 'Cài đặt ghi đè, không nhân dòng');

  h('Xoá thu nhập');
  const incs = call('bootstrap').data.incomes;
  const n0 = incs.length;
  eq(call('deleteIncome', { id: incs[0].id }).ok, true, 'Xoá 1 khoản');
  eq(call('bootstrap').data.incomes.length, n0 - 1, 'Còn lại đúng số khoản');
  eq(call('deleteIncome', { id: 'khong-co' }).ok, false, 'Xoá id không tồn tại → báo lỗi');

  h('Cuối năm: lưu trữ tự động');
  call('addIncome', { date: (Y - 1) + '-12-20', content: 'Lương T12 năm trước', amount: 25e6, category: 'luong', insurance: 2.6e6, withheld: 400000 });
  call('addIncome', { date: (Y - 1) + '-11-10', content: 'Vãng lai năm trước', amount: 8e6, category: 'vanglai', withheld: 800000 });
  call('addIncome', { date: (Y - 1) + '-10-10', content: 'Học phí năm trước', amount: 5e6, category: 'giamtru', kind: 'giaoduc' });
  M.mails = [];
  const curCount = call('bootstrap').data.incomes.filter((x) => x.date.startsWith(String(Y))).length;
  yearEndRollover();
  const left = call('bootstrap').data.incomes;
  ok(left.every((x) => x.date.startsWith(String(Y))) && left.length === curCount, 'Tab chính chỉ còn dữ liệu năm nay (' + left.length + ' khoản)');
  ok(M.sheetNames().includes('ThuNhap_' + (Y - 1)), 'Tạo tab lưu trữ ThuNhap_' + (Y - 1));
  const arch = M.sheetData('ThuNhap_' + (Y - 1));
  eq(arch.length, 4, 'Tab lưu trữ có tiêu đề + 3 dòng');
  ok(arch.some((rw) => rw[9] === 'giaoduc'), 'Lưu trữ giữ cả loại giảm trừ');
  const tk2 = M.sheetData('TongKet');
  eq(tk2.length, 2, 'Ghi 1 dòng tổng kết năm');
  eq([tk2[1][0], tk2[1][11]], [Y - 1, 5e6], 'Tổng kết đúng năm, có giảm trừ khác');
  ok(M.mails.length === 1 && M.mails[0].subject.includes('Tổng kết') && M.mails[0].htmlBody.includes('Giảm trừ khác'), 'Gửi mail tổng kết năm');
  M.mails = [];
  yearEndRollover();
  eq([M.mails.length, M.sheetData('TongKet').length], [0, 2], 'Chạy lại hằng ngày không lặp tổng kết');
}
