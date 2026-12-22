/* Test giao diện thật (index.html trong iframe 390px), backend = Code.gs trên Google giả lập. */
async function runE2ETests() {
  const M = window.__mock;
  const Y = new Date().getFullYear();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (dt) => dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());

  M.reset(); setup(); M.mails = [];
  ['tk_conf', 'tk_cache', 'tk_local', 'tk_hide'].forEach((k) => localStorage.removeItem(k));
  localStorage.setItem('tk_dest', '{"toCalendar":true,"toKeep":true}'); // khoá của bản cũ

  const frame = document.getElementById('app');
  await new Promise((res) => { frame.onload = res; frame.src = '../index.html?e2e=' + Date.now(); });
  const w = frame.contentWindow, d = w.document;
  const $ = (s) => d.querySelector(s);
  let failNext = false;
  const calls = [];
  const downloads = [];
  w.confirm = () => true;
  w.HTMLAnchorElement.prototype.click = function () { downloads.push(this.download); }; // không tải file thật
  w.fetch = async (url, opts) => {
    calls.push(JSON.parse(opts.body).action);
    await sleep(40);
    if (failNext) { failNext = false; return { json: async () => ({ ok: false, error: 'Lỗi giả lập' }) }; }
    const out = doPost({ postData: { contents: opts.body } });
    return { json: async () => JSON.parse(out.getContent()) };
  };
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const pick = (form, name, v) => form.querySelector(`input[name=${name}][value=${v}]`).click();
  const go = async (hash) => { w.location.hash = hash; await sleep(60); };
  const visible = (el) => !!el && !el.closest('.hidden') && el.getClientRects().length > 0;
  const noHScroll = () => d.documentElement.scrollWidth <= d.documentElement.clientWidth;
  const item = (re) => Array.from(d.querySelectorAll('#income-list .item')).find((li) => re.test(li.textContent));

  h('Giao diện: 1 màn hình thuế, mobile');
  await until(() => $('#year-select').options.length, 3000, 'app khởi động');
  ok(visible($('#view-thue')) && !visible($('#view-caidat')), 'Mở thẳng màn hình thuế');
  ok(!$('#view-congviec') && !$('#view-home') && !$('.nav') && !/Calendar|Công việc/i.test(d.body.textContent), 'Không còn phần công việc / Calendar / thanh điều hướng');
  eq(localStorage.getItem('tk_dest'), null, 'Dọn khoá của bản cũ');
  ok(visible($('#conn-banner')), 'Chưa kết nối → banner nhắc kết nối');
  ok(/default-src 'self'/.test(($('meta[http-equiv="Content-Security-Policy"]') || {}).content || ''), 'Có chính sách bảo mật nội dung (CSP)');
  eq(($('meta[name=referrer]') || {}).content, 'no-referrer', 'Không gửi địa chỉ trang sang web khác');
  ok(noHScroll(), 'Không tràn ngang ở 390px', d.documentElement.scrollWidth + 'px');
  const small = Array.from(d.querySelectorAll('.btn, .chips span, .icon-btn, .pill, .link-btn')).filter((el) => visible(el) && el.getBoundingClientRect().height < 44);
  ok(small.length === 0, 'Nút bấm đủ lớn cho ngón tay (≥ 44px)', small.map((e) => e.outerHTML.slice(0, 80)).join('\n'));
  const tiny = Array.from(d.querySelectorAll('input:not([type=radio]), select')).filter((el) => visible(el) && parseFloat(w.getComputedStyle(el).fontSize) < 16);
  ok(tiny.length === 0, 'Chữ trong ô nhập ≥ 16px (iPhone không tự phóng to)', tiny.map((e) => e.name || e.id).join(', '));
  ok(Array.from($('#year-select').options).some((o) => o.value === String(Y) && o.selected), 'Chọn sẵn năm ' + Y);

  h('Offline: nhập thu nhập');
  const inf = $('#income-form');
  pick(inf, 'category', 'luong');
  setVal(inf.amount, '30tr'); setVal(inf.insurance, '3.150.000');
  eq(inf.withheld.value, '635.000', 'Tự gợi ý thuế khấu trừ lương 30tr = 635.000');
  ok(/635\.000/.test($('#income-hint').textContent), 'Hiện gợi ý giải thích');
  ok(!$('#income-more').open && /Hôm nay · trừ thuế 635\.000 đ · BH 3,15 tr/.test($('#income-more-sum').textContent),
    'Phần phụ thu gọn, dòng tóm tắt hiện ngày + thuế + BH tự điền', $('#income-more-sum').textContent);
  ok(!visible(inf.querySelector('[data-show=giamtru]')), 'Ô loại giảm trừ ẩn khi nhập lương');
  setVal(inf.content, 'Lương mẫu T11');
  inf.requestSubmit(); await sleep(120);
  ok(/Lương mẫu T11/.test($('#income-list').textContent), 'Khoản mới hiện trong lịch sử');
  eq(JSON.parse(localStorage.getItem('tk_local')).incomes.length, 1, 'Lưu tạm vào bộ nhớ máy');
  eq($('#m-pct').textContent, '14%', 'Vòng % cập nhật (26,85 / 186 tr)');
  ok(/Còn .* nữa là chạm mức chịu thuế/.test($('#m-headline').textContent), 'Hiện còn bao nhiêu tiền là chạm mức');
  ok(/^Tạm tính tới nay: đã bị trừ nhiều hơn/.test($('#s-status').textContent) && $('#s-status').classList.contains('refund'),
    'Năm đang chạy: ghi rõ "Tạm tính tới nay", không khẳng định được hoàn', $('#s-status').textContent);
  eq(inf.amount.value, '', 'Form được xoá sau khi lưu');

  pick(inf, 'category', 'kinhdoanh');
  ok(!visible(inf.insurance) && !visible(inf.withheld), 'Freelance: ẩn ô bảo hiểm và thuế đã trừ');
  setVal(inf.amount, 'abc');
  inf.requestSubmit(); await sleep(80);
  ok(inf.amount.classList.contains('invalid') && $('#toast').classList.contains('err'), 'Số tiền sai → báo lỗi tại ô');
  setVal(inf.amount, '2tr'); inf.requestSubmit(); await sleep(120);
  ok(item(/Freelance/), 'Chỉ nhập số tiền + Enter → lưu luôn, tự đặt tên theo loại');
  ok(/Freelance: 2 tr \/ 1 tỷ \(0,2%\) · chưa phải nộp thuế/.test($('#s-extra').textContent), 'Dòng phụ hiện doanh thu freelance', $('#s-extra').textContent);

  pick(inf, 'category', 'luong');
  inf.date.value = ''; setVal(inf.amount, '1tr'); inf.requestSubmit(); await sleep(80);
  ok($('#income-more').open && inf.date.classList.contains('invalid'), 'Lỗi ở ô bị thu gọn → tự mở ra cho sửa');
  inf.date.value = iso(new Date()); setVal(inf.amount, '');

  h('Offline: khoản giảm trừ');
  pick(inf, 'category', 'giamtru');
  ok(visible(inf.querySelector('[data-show=giamtru]')) && !visible(inf.withheld) && !visible(inf.insurance), 'Chọn "Khoản giảm trừ" → hiện loại, ẩn ô thuế / bảo hiểm');
  pick(inf, 'kind', 'yte');
  ok(/23 tr\/năm/.test($('#income-hint').textContent), 'Gợi ý mức tối đa y tế 23 tr/năm');
  setVal(inf.amount, '30tr'); inf.requestSubmit(); await sleep(120);
  const yItem = item(/Y tế/);
  ok(yItem && /−30 tr/.test(yItem.textContent), 'Hiện trong lịch sử với dấu trừ', yItem && yItem.textContent);
  ok(/Giảm trừ khác: 23 tr \(đã nhập 30 tr, vượt mức tối đa\)/.test($('#s-extra').textContent), 'Chỉ tính 23 tr, báo vượt mức tối đa', $('#s-extra').textContent);
  ok(/Giảm trừ khác/.test($('#s-calc').textContent) && /Thu nhập tính thuế/.test($('#s-calc').textContent), 'Bảng "Xem cách tính" có từng bước');
  pick(inf, 'category', 'luong');

  h('Offline: sửa khoản đã nhập');
  item(/Lương mẫu T11/).click(); await sleep(60);
  ok(visible($('#edit-bar')) && $('#income-submit').textContent === 'Cập nhật', 'Chạm vào 1 khoản → mở chế độ sửa');
  eq([inf.amount.value, inf.content.value, inf.withheld.value, inf.insurance.value], ['30.000.000', 'Lương mẫu T11', '635.000', '3.150.000'], 'Điền sẵn dữ liệu cũ');
  const nItems = d.querySelectorAll('#income-list .item').length;
  setVal(inf.amount, '32tr');
  eq(inf.withheld.value, '635.000', 'Sửa số tiền không ghi đè thuế đã trừ cũ');
  inf.requestSubmit(); await sleep(120);
  ok(/32 tr/.test(item(/Lương mẫu T11/).textContent) && d.querySelectorAll('#income-list .item').length === nItems, 'Cập nhật đúng khoản, không thêm dòng');
  ok(!visible($('#edit-bar')) && $('#income-submit').textContent === 'Lưu' && /Đã cập nhật/.test($('#toast').textContent), 'Thoát chế độ sửa, báo đã cập nhật');
  item(/Freelance/).click(); await sleep(40);
  $('#btn-cancel-edit').click(); await sleep(40);
  ok(!visible($('#edit-bar')) && inf.amount.value === '', 'Huỷ sửa → form trống lại');

  h('Ẩn số tiền & xuất CSV');
  $('#btn-eye').click();
  ok(d.body.classList.contains('hide-money') && /blur/.test(w.getComputedStyle($('#s-tax')).filter), 'Bấm 👁 → làm mờ số tiền');
  eq(localStorage.getItem('tk_hide'), 'true', 'Nhớ lựa chọn ẩn số tiền');
  $('#btn-eye').click();
  ok(!d.body.classList.contains('hide-money'), 'Bấm lần nữa → hiện lại');
  pick(inf, 'category', 'mienthue');
  setVal(inf.amount, '1tr'); setVal(inf.content, '=1+2'); inf.requestSubmit(); await sleep(120);
  $('#btn-csv').click();
  eq(downloads, ['thue-tncn-' + Y + '.csv'], 'Nút "Tải CSV" tải file theo năm');
  const csv = w.__app.exportCsv();
  ok(csv.charCodeAt(0) === 0xFEFF && /^\uFEFF"Ngày","Nội dung","Loại","Số tiền"/.test(csv), 'CSV có BOM (Excel đọc đúng tiếng Việt) và dòng tiêu đề');
  ok(/"Lương mẫu T11","Lương","32000000","3150000","635000"/.test(csv), 'CSV có đủ số liệu', csv);
  ok(csv.includes('"\'=1+2"'), 'CSV chặn công thức khi mở bằng Excel');
  item(/=1\+2/).querySelector('[data-del]').click(); await sleep(80);
  ok(!item(/=1\+2/), 'Xoá khoản (offline)');
  pick(inf, 'category', 'luong');

  h('Kết nối Google');
  await go('#caidat');
  ok(visible($('#view-caidat')) && !visible($('#view-thue')) && visible($('.back')), 'Mở Cài đặt bằng nút ⚙, có nút quay lại');
  const sf = $('#settings-form');
  setVal(sf.apiUrl, 'https://evil.example.com/x'); setVal(sf.token, CONFIG.API_TOKEN);
  sf.requestSubmit(); await sleep(80);
  ok(sf.apiUrl.classList.contains('invalid'), 'URL không phải script.google.com → từ chối');
  setVal(sf.apiUrl, 'https://script.google.com/macros/s/MOCK/exec');
  sf.dependents.value = '1';
  sf.requestSubmit();
  await until(() => /Đã kết nối/.test($('#conn-status').textContent), 5000, 'kết nối');
  ok(!visible($('#conn-banner')), 'Kết nối xong → ẩn banner');
  const sheet = M.sheetData('ThuNhap');
  ok(sheet.some((r) => r[3] === 'Lương mẫu T11' && r[4] === 32e6), 'Dữ liệu tạm trên máy được chuyển lên Google Sheet');
  ok(sheet.some((r) => r[5] === 'giamtru' && r[9] === 'yte'), 'Khoản giảm trừ chuyển lên kèm loại');
  eq(localStorage.getItem('tk_local'), null, 'Xoá bản tạm sau khi chuyển');
  eq(computeSummary_(Y).deps, 1, 'Lưu số người phụ thuộc lên máy chủ');
  ok(visible($('#btn-sync')) && visible($('#btn-disconnect')), 'Hiện nút Đồng bộ lại / Ngắt kết nối');
  ok(/^https:\/\/docs\.google\.com/.test($('#ql-sheet').href), 'Liên kết nhanh "Google Sheet" trỏ đúng Sheet');
  ok(/1 người phụ thuộc/.test($('#m-sub').textContent), 'Mức giảm trừ tính cả người phụ thuộc', $('#m-sub').textContent);
  await go('');
  ok(visible($('#view-thue')), 'Quay lại màn hình thuế');

  h('Đã kết nối: thêm, sửa, xoá');
  pick(inf, 'category', 'vanglai');
  inf.date.value = Y + '-12-01';
  setVal(inf.amount, '6000000'); setVal(inf.content, 'Việc lẻ');
  eq(inf.withheld.value, '600.000', 'Vãng lai 6tr (sau 01/7) → tự điền 10% = 600.000');
  inf.requestSubmit();
  await until(() => item(/Việc lẻ/), 4000, 'lưu thu nhập');
  ok(M.sheetData('ThuNhap').some((r) => r[3] === 'Việc lẻ' && r[4] === 6e6 && r[7] === 6e5), 'Ghi đúng vào Google Sheet');
  const rowsBefore = M.sheetData('ThuNhap').length;
  item(/Việc lẻ/).click(); await sleep(40);
  setVal(inf.amount, '7tr'); inf.requestSubmit();
  await until(() => /7 tr/.test((item(/Việc lẻ/) || {}).textContent || ''), 4000, 'sửa thu nhập');
  ok(calls.includes('updateIncome') && M.sheetData('ThuNhap').some((r) => r[3] === 'Việc lẻ' && r[4] === 7e6) && M.sheetData('ThuNhap').length === rowsBefore,
    'Sửa → cập nhật đúng dòng trên Sheet');
  failNext = true;
  setVal(inf.amount, '1tr'); setVal(inf.content, 'Lỗi mạng');
  inf.requestSubmit();
  await until(() => $('#toast').classList.contains('err'), 3000, 'toast lỗi');
  ok(/Chưa lưu được/.test($('#toast').textContent) && !$('#income-submit').disabled, 'Máy chủ lỗi → báo lỗi, nút bấm lại được');
  ok(!item(/Lỗi mạng/), 'Không hiện khoản chưa lưu thành công');
  setVal(inf.amount, ''); setVal(inf.content, '');
  const del = item(/Việc lẻ/).querySelector('[data-del]');
  const delId = del.dataset.del;
  del.click();
  await until(() => !M.sheetData('ThuNhap').some((r) => r[0] === delId), 3000, 'xoá');
  ok(!item(/Việc lẻ/), 'Xoá khoản → mất khỏi giao diện và Sheet');
  ok(noHScroll(), 'Vẫn không tràn ngang khi có dữ liệu');

  h('Ngắt kết nối');
  $('#btn-disconnect').click(); await sleep(60);
  ok(localStorage.getItem('tk_conf') === null && localStorage.getItem('tk_cache') === null, 'Xoá URL, mã truy cập và bản lưu tạm trên máy');
  ok(visible($('#conn-banner')) && !item(/Lương mẫu T11/), 'Máy này không còn thấy dữ liệu');
  ok(M.sheetData('ThuNhap').some((r) => r[3] === 'Lương mẫu T11'), 'Dữ liệu trên Google Sheet vẫn còn');
  line(true, 'Số lần gọi máy chủ: ' + calls.length);

  ['tk_conf', 'tk_cache', 'tk_local', 'tk_hide'].forEach((k) => localStorage.removeItem(k));
}
