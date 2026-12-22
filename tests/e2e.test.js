/* Test giao diện thật: index.html chạy trong khung 390px (khổ điện thoại). App không gọi mạng nên không cần giả lập máy chủ. */
async function runE2ETests() {
  const Y = new Date().getFullYear();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (dt) => dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
  const KEYS = ['tk_data', 'tk_local', 'tk_conf', 'tk_cache', 'tk_dest', 'tk_hide'];
  const frame = document.getElementById('app');

  let w, d, $, downloads, netCalls;
  async function boot() {
    await new Promise((res) => { frame.onload = res; frame.src = '../index.html?e2e=' + Date.now() + Math.random(); });
    w = frame.contentWindow; d = w.document; $ = (s) => d.querySelector(s);
    downloads = []; netCalls = 0;
    w.confirm = () => true;
    const aClick = w.HTMLAnchorElement.prototype.click;
    w.HTMLAnchorElement.prototype.click = function () { if (this.download) downloads.push(this.download); else aClick.call(this); };   // không tải file thật
    w.fetch = () => { netCalls++; return Promise.reject(new Error('app không được gọi mạng')); };
    const X = w.XMLHttpRequest.prototype.open; w.XMLHttpRequest.prototype.open = function () { netCalls++; return X.apply(this, arguments); };
    await until(() => $('#year-select').options.length, 3000, 'app khởi động');
  }
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const pick = (form, name, v) => form.querySelector(`input[name=${name}][value=${v}]`).click();
  const go = async (hash) => { w.location.hash = hash; await sleep(60); };
  const visible = (el) => !!el && !el.closest('.hidden') && el.getClientRects().length > 0;
  const noHScroll = () => d.documentElement.scrollWidth <= d.documentElement.clientWidth;
  const item = (re) => Array.from(d.querySelectorAll('#income-list .item')).find((li) => re.test(li.textContent));
  const data = () => JSON.parse(localStorage.getItem('tk_data'));
  const txt = (s) => $(s).textContent;

  KEYS.forEach((k) => localStorage.removeItem(k));
  localStorage.setItem('tk_conf', '{"apiUrl":"https://script.google.com/x","token":"cu"}');   // khoá của bản cũ
  localStorage.setItem('tk_dest', '{"toKeep":true}');
  await boot();
  const inf = $('#income-form');

  h('Giao diện: 1 màn hình, không còn kết nối Google');
  ok(visible($('#view-thue')) && !visible($('#view-caidat')) && !visible($('#view-camnang')), 'Mở thẳng màn hình thuế');
  ok(!$('#conn-banner') && !/kết nối google|apps script|mã truy cập/i.test(d.body.textContent), 'Không còn dòng "Chưa kết nối Google", không còn ô URL / mã truy cập');
  eq([localStorage.getItem('tk_conf'), localStorage.getItem('tk_dest')], [null, null], 'Tự dọn URL / mã truy cập bản cũ khỏi máy');
  const csp = ($('meta[http-equiv="Content-Security-Policy"]') || {}).content || '';
  ok(/default-src 'self'/.test(csp) && /connect-src 'none'/.test(csp), 'Chính sách bảo mật: trang không được phép gửi dữ liệu đi đâu');
  eq(($('meta[name=referrer]') || {}).content, 'no-referrer', 'Không gửi địa chỉ trang sang web khác');
  ok(noHScroll(), 'Không tràn ngang ở 390px', d.documentElement.scrollWidth + 'px');
  const small = Array.from(d.querySelectorAll('.btn, .chips span, .icon-btn, .pill, .link-btn, .fab')).filter((el) => visible(el) && el.getBoundingClientRect().height < 44);
  ok(small.length === 0, 'Nút bấm đủ lớn cho ngón tay (≥ 44px)', small.map((e) => e.outerHTML.slice(0, 80)).join('\n'));
  const tiny = Array.from(d.querySelectorAll('input:not([type=radio]):not([type=file]), select')).filter((el) => visible(el) && parseFloat(w.getComputedStyle(el).fontSize) < 16);
  ok(tiny.length === 0, 'Chữ trong ô nhập ≥ 16px (iPhone không tự phóng to)', tiny.map((e) => e.name || e.id).join(', '));
  ok(Array.from($('#year-select').options).some((o) => o.value === String(Y) && o.selected), 'Chọn sẵn năm ' + Y);
  ok(visible($('#chat-fab')) && w.getComputedStyle($('#chat-fab')).position === 'fixed', 'Có bong bóng hỏi đáp nổi ở góc');

  h('Nhập thu nhập');
  pick(inf, 'category', 'luong');
  setVal(inf.amount, '30');
  eq(txt('#amount-echo'), '= 30.000.000 đ', 'Gõ "30" → hiện lại đúng số sẽ lưu: 30.000.000 đ');
  setVal(inf.amount, '30tr'); setVal(inf.insurance, '3.150.000');
  eq(inf.withheld.value, Y >= 2026 ? '635.000' : '1.627.500', 'Tự gợi ý thuế tạm khấu trừ lương 30 tr, BH 3,15 tr');
  ok(!$('#income-more').open && /^Hôm nay · trừ thuế .* · BH 3,15 tr$/.test(txt('#income-more-sum')), 'Phần phụ thu gọn, dòng tóm tắt hiện ngày + thuế + BH (không làm tròn)', txt('#income-more-sum'));
  ok(!visible(inf.querySelector('[data-show=giamtru]')), 'Ô loại giảm trừ ẩn khi nhập lương');
  setVal(inf.withheld, '635.000');
  setVal(inf.content, 'Lương tháng 11');
  inf.requestSubmit(); await sleep(80);
  ok(item(/Lương tháng 11/), 'Khoản mới hiện trong lịch sử');
  eq(data().incomes.length, 1, 'Lưu vào bộ nhớ máy (tk_data)');
  eq(netCalls, 0, 'Lưu xong không có lần gọi mạng nào');
  eq(inf.amount.value, '', 'Form được xoá sau khi lưu');
  const S = () => w.__app.summary();
  eq([txt('#s-tax'), txt('#s-withheld'), txt('#s-balance-label'), txt('#s-balance')], ['0 đ', '635.000 đ', 'Được hoàn', '635.000 đ'], 'Bảng tổng kết hiện số đầy đủ tới từng đồng');
  ok(/^Tạm tính tới nay: đã bị trừ nhiều hơn/.test(txt('#s-status')) && $('#s-status').classList.contains('refund'), 'Năm đang chạy: ghi rõ "Tạm tính tới nay"', txt('#s-status'));
  ok(/Còn .* nữa là chạm mức chịu thuế/.test(txt('#m-headline')) && /%$/.test(txt('#m-pct')), 'Vòng % và số tiền còn lại trước khi chịu thuế');

  pick(inf, 'category', 'kinhdoanh');
  ok(!visible(inf.insurance) && !visible(inf.withheld), 'Kinh doanh: ẩn ô bảo hiểm và thuế đã trừ');
  ok(/có đăng ký kinh doanh/.test(txt('#income-hint')) && /Vãng lai/.test(txt('#income-hint')), 'Nhắc: chưa đăng ký kinh doanh thì chọn Vãng lai', txt('#income-hint'));
  setVal(inf.amount, 'abc');
  ok(/Chưa đọc được/.test(txt('#amount-echo')), 'Gõ sai → báo ngay dưới ô');
  inf.requestSubmit(); await sleep(60);
  ok(inf.amount.classList.contains('invalid') && $('#toast').classList.contains('err'), 'Số tiền sai → không lưu, báo lỗi tại ô');
  setVal(inf.amount, '2tr'); inf.requestSubmit(); await sleep(80);
  ok(item(/Doanh thu kinh doanh/), 'Chỉ nhập số tiền + Enter → lưu luôn, tự đặt tên theo loại');
  ok(/Kinh doanh: 2 tr \/ /.test(txt('#s-extra')) && /chưa phải nộp thuế/.test(txt('#s-extra')), 'Dòng phụ hiện doanh thu kinh doanh so với ngưỡng', txt('#s-extra'));

  pick(inf, 'category', 'luong');
  inf.date.value = ''; setVal(inf.amount, '1tr'); inf.requestSubmit(); await sleep(60);
  ok($('#income-more').open && inf.date.classList.contains('invalid'), 'Lỗi ở ô bị thu gọn → tự mở ra cho sửa');
  inf.date.value = iso(new Date()); setVal(inf.amount, '');

  h('Luật theo từng năm');
  pick(inf, 'category', 'luong');
  inf.date.value = '2025-06-15'; setVal(inf.amount, '30tr');
  eq(inf.withheld.value, '2.150.000', 'Khoản ngày 15/6/2025 tính theo luật 2025: 30 − 11 = 19 tr → 2.150.000 (biểu 7 bậc)');
  inf.date.value = '2026-06-15'; setVal(inf.amount, '30tr');
  eq(inf.withheld.value, '950.000', 'Cùng số tiền, ngày 15/6/2026: 30 − 15,5 = 14,5 tr → 500.000 + 450.000 = 950.000 (biểu 5 bậc)');
  pick(inf, 'category', 'giamtru'); pick(inf, 'kind', 'yte');
  inf.date.value = '2025-06-15'; setVal(inf.amount, '5tr');
  ok(/chưa được giảm trừ/.test(txt('#income-hint')), 'Y tế năm 2025: báo chưa được giảm trừ');
  const nBefore = data().incomes.length;
  inf.requestSubmit(); await sleep(60);
  ok(data().incomes.length === nBefore && $('#toast').classList.contains('err'), 'Không cho lưu khoản giảm trừ mà năm đó luật chưa cho trừ');
  inf.date.value = Y + '-' + pad(new Date().getMonth() + 1) + '-01'; setVal(inf.amount, '');

  h('Khoản giảm trừ (năm ' + Y + ')');
  ok(visible(inf.querySelector('[data-show=giamtru]')) && !visible(inf.withheld) && !visible(inf.insurance), 'Chọn "Khoản giảm trừ" → hiện loại, ẩn ô thuế / bảo hiểm');
  if (Y >= 2026) {
    ok(/23 tr\/năm/.test(txt('#income-hint')), 'Gợi ý mức tối đa y tế 23 tr/năm');
    setVal(inf.amount, '30tr'); inf.requestSubmit(); await sleep(80);
    const yItem = item(/Y tế/);
    ok(yItem && /−30 tr/.test(yItem.textContent), 'Hiện trong lịch sử với dấu trừ', yItem && yItem.textContent);
    ok(/Giảm trừ khác: 23 tr \(đã nhập 30 tr, vượt mức tối đa\)/.test(txt('#s-extra')), 'Chỉ tính 23 tr, báo vượt mức tối đa', txt('#s-extra'));
    ok(/Giảm trừ khác/.test(txt('#s-calc')) && /Thu nhập tính thuế/.test(txt('#s-calc')) && /Căn cứ năm/.test(txt('#s-basis')), 'Bảng "Xem cách tính từng bước" có căn cứ luật');
  }
  pick(inf, 'category', 'luong');

  h('Sửa khoản đã nhập');
  item(/Lương tháng 11/).click(); await sleep(60);
  ok(visible($('#edit-bar')) && txt('#income-submit') === 'Cập nhật', 'Chạm vào 1 khoản → mở chế độ sửa');
  eq([inf.amount.value, inf.content.value, inf.withheld.value, inf.insurance.value], ['30.000.000', 'Lương tháng 11', '635.000', '3.150.000'], 'Điền sẵn dữ liệu cũ');
  const nItems = d.querySelectorAll('#income-list .item').length;
  setVal(inf.amount, '32tr');
  eq(inf.withheld.value, '635.000', 'Sửa số tiền không ghi đè thuế đã trừ cũ');
  inf.requestSubmit(); await sleep(80);
  ok(/32 tr/.test(item(/Lương tháng 11/).textContent) && d.querySelectorAll('#income-list .item').length === nItems, 'Cập nhật đúng khoản, không thêm dòng');
  ok(!visible($('#edit-bar')) && txt('#income-submit') === 'Lưu', 'Thoát chế độ sửa');
  item(/Doanh thu kinh doanh/).click(); await sleep(40);
  $('#btn-cancel-edit').click(); await sleep(40);
  ok(!visible($('#edit-bar')) && inf.amount.value === '', 'Huỷ sửa → form trống lại');

  h('Cảnh báo ngay trong app khi chạm mốc');
  const pctBefore = S().pct;
  const need = Math.ceil((S().deduction * 0.5 - S().net) / 1e6) + 1;   // vừa đủ vượt mốc 50%
  pick(inf, 'category', 'vanglai');
  setVal(inf.amount, need + 'tr'); inf.requestSubmit(); await sleep(80);
  ok(pctBefore < 50 && S().pct >= 50 && /Đã dùng 50% mức giảm trừ/.test(txt('#toast')), 'Vượt 50% mức giảm trừ → báo ngay (thay cho mail cảnh báo)', txt('#toast'));
  pick(inf, 'category', 'luong');
  setVal(inf.amount, '400tr'); inf.requestSubmit(); await sleep(80);
  ok(/bắt đầu phát sinh thuế/.test(txt('#toast')) && $('#meter-card').classList.contains('danger'), 'Vượt mức giảm trừ → báo đỏ', txt('#toast'));
  ok(Number(txt('#s-tax').replace(/\D/g, '')) === S().estimatedTax && S().estimatedTax > 0, 'Số thuế trên màn hình = số của công thức: ' + txt('#s-tax'));
  ok(d.querySelectorAll('#s-calc tr.tier').length === S().tiers.length && S().tiers.length >= 1, 'Cách tính hiện từng bậc thuế');

  h('Ẩn số tiền & xuất CSV');
  $('#btn-eye').click();
  ok(d.body.classList.contains('hide-money') && /blur/.test(w.getComputedStyle($('#s-tax')).filter), 'Bấm 👁 → làm mờ số tiền');
  eq(localStorage.getItem('tk_hide'), 'true', 'Nhớ lựa chọn ẩn số tiền');
  $('#btn-eye').click();
  ok(!d.body.classList.contains('hide-money'), 'Bấm lần nữa → hiện lại');
  pick(inf, 'category', 'mienthue');
  setVal(inf.amount, '1tr'); setVal(inf.content, '=1+2'); inf.requestSubmit(); await sleep(80);
  $('#btn-csv').click(); await sleep(40);
  eq(downloads, ['thue-tncn-' + Y + '.csv'], 'Nút "Tải CSV" tải file theo năm');
  const csv = w.__app.csvText();
  ok(csv.charCodeAt(0) === 0xFEFF && /^\uFEFF"Ngày","Nội dung","Loại","Số tiền"/.test(csv), 'CSV có BOM (Excel đọc đúng tiếng Việt) và dòng tiêu đề');
  ok(/"Lương tháng 11","Lương","32000000","3150000","635000"/.test(csv), 'CSV có đủ số liệu', csv);
  ok(csv.includes('"\'=1+2"'), 'CSV chặn công thức khi mở bằng Excel');
  item(/=1\+2/).querySelector('[data-del]').click(); await sleep(60);
  ok(!item(/=1\+2/), 'Xoá khoản');
  pick(inf, 'category', 'luong');

  h('Cài đặt: người phụ thuộc');
  await go('#caidat');
  ok(visible($('#view-caidat')) && !visible($('#view-thue')) && visible($('#view-caidat .back')), 'Mở Cài đặt bằng nút ⚙, có nút quay lại');
  ok(new RegExp('trước 31/12/' + Y).test(txt('#dep-hint')), 'Nhắc hạn đăng ký người phụ thuộc: trước 31/12', txt('#dep-hint'));
  ok(!d.querySelector('[name=apiUrl], [name=token], #btn-sync'), 'Cài đặt không còn ô URL / mã truy cập');
  eq([txt('#dep-year'), txt('#dep-count')], [String(Y), '0'], 'Hiện số người phụ thuộc của năm đang xem');
  ok($('#dep-minus').disabled, 'Đang 0 người → nút bớt bị khoá');
  const ded0 = S().deduction;
  $('#dep-plus').click(); await sleep(40);
  const per = w.TaxVN.rulesFor(Y).dependentMonthly;
  eq([txt('#dep-count'), data().deps[Y].n, S().deduction - ded0], ['1', 1, 12 * per], 'Bấm + → 1 người, lưu ngay, mức giảm trừ tăng đúng 12 tháng');
  ok(visible($('#dep-more')), 'Có người phụ thuộc → hiện mục "Mới đăng ký giữa năm?"');
  $('#dep-months').value = '6'; $('#dep-months').dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(40);
  eq(S().deduction - ded0, 6 * per, 'Chỉ tính 6 tháng → giảm trừ thêm đúng 6 tháng');
  ok(/1 người × 6 tháng/.test(txt('#s-calc')) && /1 người phụ thuộc/.test(txt('#m-sub')), 'Cách tính ghi rõ số người × số tháng');
  $('#dep-minus').click(); await sleep(40);
  eq([txt('#dep-count'), S().deduction], ['0', ded0], 'Bấm − → về 0, mức giảm trừ như cũ');

  h('Cài đặt: sao lưu, xoá, khôi phục');
  ok(/Chưa sao lưu lần nào/.test(txt('#backup-status')) && /thay đổi chưa sao lưu/.test(txt('#backup-status')), 'Báo rõ chưa sao lưu', txt('#backup-status'));
  const nAll = data().incomes.length;
  const saved = w.__app.backupText();
  downloads.length = 0;
  $('#btn-backup').click(); await sleep(80);
  ok(downloads.length === 1 && /^thue-tncn-sao-luu-\d{4}-\d{2}-\d{2}\.json$/.test(downloads[0]), 'Sao lưu ra file .json có ngày', downloads.join());
  ok(/Sao lưu gần nhất/.test(txt('#backup-status')) && data().dirty === 0, 'Ghi nhận ngày sao lưu, không còn thay đổi chưa lưu', txt('#backup-status'));
  const bk = JSON.parse(saved);
  ok(bk.app === 'thue-tncn' && bk.incomes.length === nAll && !/token|apiUrl|email/i.test(saved), 'File sao lưu chỉ chứa các khoản đã nhập, không có thông tin tài khoản');
  $('#btn-wipe').click(); await sleep(60);
  eq([data().incomes.length, d.querySelectorAll('#income-list .item').length], [0, 0], 'Xoá toàn bộ dữ liệu trên máy');
  const r1 = w.__app.restoreText(saved, () => true); await sleep(40);
  eq([r1.added, r1.updated, data().incomes.length], [nAll, 0, nAll], 'Khôi phục từ file → đủ ' + nAll + ' khoản');
  const r2 = w.__app.restoreText(saved, () => true);
  eq([r2.added, r2.updated, data().incomes.length], [0, nAll, nAll], 'Khôi phục lần 2 không sinh khoản trùng');
  eq(w.__app.restoreText(saved, () => false), null, 'Không đồng ý → không thay đổi gì');
  let err = '';
  try { w.__app.restoreText('{"app":"khac","incomes":[]}', () => true); } catch (e) { err = e.message; }
  ok(/không phải file sao lưu/.test(err), 'File lạ → từ chối');
  try { err = ''; w.__app.restoreText('<html>', () => true); } catch (e) { err = e.message; }
  ok(/không đúng định dạng/.test(err), 'File hỏng → từ chối');
  const evil = JSON.stringify({ app: 'thue-tncn', incomes: [{ id: 'x1', date: '2026-13-99', category: 'luong', amount: 5 }, { id: 'x2', date: Y + '-01-02', category: 'hack', amount: 5 },
    { id: 'x3', date: Y + '-01-02', category: 'luong', amount: -5 }, { id: 'x4', date: Y + '-01-02', category: 'luong', amount: 1e6, content: '<img src=x onerror=alert(1)>', withheld: 9e9 }] });
  w.__app.restoreText(evil, () => true); await sleep(40);
  const x4 = data().incomes.find((r) => r.id === 'x4');
  ok(data().incomes.length === nAll + 1 && x4 && x4.withheld === 1e6, 'File có dòng sai → bỏ dòng sai, chỉnh số vô lý (thuế đã trừ ≤ số tiền)');
  ok(!d.querySelector('#income-list img'), 'Nội dung lạ trong file không chạy được mã trong trang');
  item(/img src/).querySelector('[data-del]').click(); await sleep(40);
  await go('');
  ok(visible($('#view-thue')), 'Quay lại màn hình thuế');

  h('Tự sang năm mới');
  const curCount = d.querySelectorAll('#income-list .item').length;
  w.__TEST_NOW__ = new Date(Y + 1, 0, 1, 0, 5).getTime();   // 00:05 ngày 1/1 năm sau
  w.__app.tick(); await sleep(40);
  eq($('#year-select').value, String(Y + 1), 'Qua 0h ngày 1/1 → app tự nhảy sang năm ' + (Y + 1));
  ok(Array.from($('#year-select').options).some((o) => o.value === String(Y)), 'Năm ' + Y + ' vẫn chọn lại được');
  ok(/Chưa có khoản nào trong năm/.test(txt('#income-list')) && txt('#s-tax') === '0 đ', 'Năm mới bắt đầu từ 0');
  eq(inf.date.value, (Y + 1) + '-01-01', 'Ngày mặc định của form theo ngày mới');
  ok(visible($('#prev-year-card')) && new RegExp('Năm ' + Y + ' đã khép sổ').test(txt('#prev-year-text')) && new RegExp('cuối tháng 4/' + (Y + 1)).test(txt('#prev-year-text')),
    'Đầu năm: nhắc quyết toán năm vừa xong kèm hạn', txt('#prev-year-text'));
  ok(/Chào năm/.test(txt('#toast')), 'Báo đã sang năm mới, số liệu cũ vẫn còn');
  $('#btn-prev-year').click(); await sleep(40);
  eq([$('#year-select').value, d.querySelectorAll('#income-list .item').length], [String(Y), curCount], 'Bấm "Xem năm ' + Y + '" → số liệu cũ còn nguyên');
  ok(!/Tạm tính/.test(txt('#s-status')), 'Năm đã kết thúc → không còn chữ "Tạm tính"', txt('#s-status'));
  ok(!visible($('#prev-year-card')), 'Đang xem năm cũ thì không nhắc nữa');
  w.__TEST_NOW__ = 0; w.__app.tick(); await sleep(40);
  eq($('#year-select').value, String(Y), 'Trả đồng hồ về hiện tại');

  h('Cẩm nang');
  await go('#camnang');
  const secs = d.querySelectorAll('#guide details.g');
  ok(visible($('#view-camnang')) && secs.length >= 8, 'Mở Cẩm nang: ' + secs.length + ' mục');
  ok(Array.from(secs).every((x) => x.querySelector('.src')), 'Mục nào cũng ghi nguồn văn bản');
  ok(!d.querySelector('#guide [style], #guide script, #guide [onclick]'), 'Nội dung không chứa mã / style nội tuyến (đúng CSP)');
  await go('#camnang:quyet-toan');
  ok($('#g-quyet-toan') && $('#g-quyet-toan').open, 'Mở thẳng tới 1 mục bằng đường dẫn');
  secs.forEach((x) => { x.open = true; });
  const wide = Array.from(d.querySelectorAll('#guide table')).filter((t) => t.scrollWidth > t.parentElement.clientWidth + 1).map((t) => t.closest('details').id);
  ok(noHScroll() && wide.length === 0, 'Mở hết các mục: không tràn ngang, không bảng nào rộng quá màn hình', d.documentElement.scrollWidth + 'px ' + wide.join());
  await go('');

  h('Hỏi đáp');
  $('#chat-fab').click(); await sleep(60);
  ok(visible($('#chat')) && !visible($('#chat-fab')) && d.querySelectorAll('#chat-log .chip').length >= 3, 'Bấm bong bóng → mở khung hỏi đáp có câu gợi ý');
  ok(parseFloat(w.getComputedStyle($('#chat-form').q).fontSize) >= 16, 'Ô gõ câu hỏi ≥ 16px');
  const askUi = async (q) => { setVal($('#chat-form').q, q); $('#chat-form').requestSubmit(); await sleep(60); return d.querySelector('#chat-log .msg.bot:last-child'); };
  let m = await askUi('lương 30 triệu bảo hiểm 3,15tr thì đóng thuế bao nhiêu');
  const want = w.TaxVN.monthlyWageTax(30e6, 3.15e6, 0, Y).tax.toLocaleString('vi-VN') + ' đ';
  ok(m.dataset.kind === 'calc' && m.textContent.includes(want), 'Hỏi tính thuế → trả đúng số của công thức (' + want + '), có từng bước', m.textContent);
  m = await askUi('khi nào phải quyết toán thuế');
  ok(m.dataset.kind === 'kb' && m.querySelector('.src') && m.querySelector('a[href^="#camnang:"]'), 'Hỏi về luật → trả lời kèm nguồn và đường dẫn vào Cẩm nang', m.textContent.slice(0, 120));
  m = await askUi('hôm nay trời có mưa không');
  const gl = m.querySelector('a[href^="https://www.google.com/search"]');
  ok(m.dataset.kind === 'none' && /chưa có câu trả lời đã kiểm chứng/.test(m.textContent) && gl && /site%3Agdt\.gov\.vn/.test(gl.href) && gl.rel.includes('noopener'),
    'Câu ngoài phạm vi → nói rõ không đoán, đưa nút tìm Google chỉ trong trang chính thống');
  m = await askUi('<img src=x onerror=alert(1)>');
  ok(!d.querySelector('#chat-log img'), 'Chữ người dùng gõ không chạy được mã trong trang');
  const nMsg = d.querySelectorAll('#chat-log .msg').length;
  d.querySelector('#chat-log .chip').click(); await sleep(60);
  eq(d.querySelectorAll('#chat-log .msg').length, nMsg + 2, 'Bấm câu gợi ý → hỏi luôn');
  const link = Array.from(d.querySelectorAll('#chat-log a[data-close]')).pop();
  link.click(); await sleep(80);
  ok(!visible($('#chat')) && visible($('#view-camnang')), 'Bấm "Đọc kỹ trong Cẩm nang" → đóng hỏi đáp, mở đúng mục');
  await go('');
  eq(netCalls, 0, 'Cả phiên dùng: 0 lần gọi mạng (dữ liệu không rời khỏi máy)');

  h('Chuyển dữ liệu từ bản cũ');
  KEYS.forEach((k) => localStorage.removeItem(k));
  localStorage.setItem('tk_local', JSON.stringify({ incomes: [{ id: 'cu1', date: Y + '-02-03', content: 'Khoản cũ', category: 'luong', amount: 10e6, insurance: 1e6, withheld: 0, note: '' }], settings: { dependents: 2 } }));
  await boot();
  ok(item(/Khoản cũ/) && data().incomes.length === 1 && data().deps[Y].n === 2, 'Dữ liệu và số người phụ thuộc của bản cũ được giữ lại');
  eq(localStorage.getItem('tk_local'), null, 'Dọn khoá cũ sau khi chuyển');

  KEYS.forEach((k) => localStorage.removeItem(k));
}
