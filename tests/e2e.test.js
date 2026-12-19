/* Test giao diện thật (index.html trong iframe 390px), backend = Code.gs trên Google giả lập. */
async function runE2ETests() {
  const M = window.__mock;
  const Y = new Date().getFullYear();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  M.reset(); setup(); M.mails = [];
  ['tk_conf', 'tk_cache', 'tk_local'].forEach((k) => localStorage.removeItem(k));
  localStorage.setItem('tk_dest', '{"toCalendar":true,"toKeep":true}');

  const frame = document.getElementById('app');
  await new Promise((res) => { frame.onload = res; frame.src = '../index.html?e2e=' + Date.now(); });
  const w = frame.contentWindow, d = w.document;
  const $ = (s) => d.querySelector(s);
  const opened = [];
  let failNext = false, apiCalls = 0;
  w.confirm = () => true;
  w.open = (u) => { opened.push(u); return null; };
  w.prompt = () => null;
  w.fetch = async (url, opts) => {
    apiCalls++;
    await sleep(40);
    if (failNext) { failNext = false; return { json: async () => ({ ok: false, error: 'Lỗi giả lập' }) }; }
    const out = doPost({ postData: { contents: opts.body } });
    return { json: async () => JSON.parse(out.getContent()) };
  };
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const go = async (hash) => { w.location.hash = hash; await sleep(60); };
  const visible = (el) => !!el && !el.classList.contains('hidden') && el.getClientRects().length > 0;
  const noHScroll = () => d.documentElement.scrollWidth <= d.documentElement.clientWidth;

  h('Giao diện: điều hướng & mobile');
  await until(() => $('#today').textContent, 3000, 'app khởi động');
  ok(visible($('#view-home')), 'Mở trang chủ mặc định');
  ok(visible($('#conn-banner')), 'Chưa kết nối → hiện banner nhắc kết nối');
  const nav = $('.nav');
  ok(w.getComputedStyle(nav).position === 'fixed' && nav.getBoundingClientRect().bottom >= w.innerHeight - 1, 'Thanh điều hướng dưới đáy màn hình (mobile)');
  for (const v of ['home', 'thue', 'congviec', 'caidat']) {
    await go('#' + v);
    ok(visible($('#view-' + v)) && $(`[data-nav=${v}]`).classList.contains('active'), 'Mở mục #' + v);
    ok(noHScroll(), 'Mục #' + v + ' không bị tràn ngang ở 390px', d.documentElement.scrollWidth + 'px');
  }
  const smallTargets = Array.from(d.querySelectorAll('.nav a, .btn, .chips span, .quick button, .qd-all span')).filter((el) => visible(el) && el.getBoundingClientRect().height < 44);
  ok(smallTargets.length === 0, 'Nút bấm đủ lớn cho ngón tay (≥ 44px)', smallTargets.map((e) => e.textContent.trim()).join(', '));

  h('Offline: nhập thu nhập');
  await go('#thue');
  const inf = $('#income-form');
  inf.querySelector('input[value=luong]').click();
  setVal(inf.amount, '30tr'); setVal(inf.insurance, '3.150.000');
  eq(inf.withheld.value, '635.000', 'Tự gợi ý thuế khấu trừ lương 30tr = 635.000');
  ok(/635\.000/.test($('#income-hint').textContent), 'Hiện gợi ý giải thích');
  ok(!$('#income-more').open && /Hôm nay · trừ thuế 635\.000 đ · BH 3,15 tr/.test($('#income-more-sum').textContent),
    'Phần phụ thu gọn, dòng tóm tắt hiện ngày + thuế + BH tự điền', $('#income-more-sum').textContent);
  setVal(inf.content, 'Lương mẫu T11');
  inf.requestSubmit(); await sleep(120);
  ok(/Lương mẫu T11/.test($('#income-list').textContent), 'Khoản mới hiện trong lịch sử');
  eq(JSON.parse(localStorage.getItem('tk_local')).incomes.length, 1, 'Lưu tạm vào bộ nhớ máy');
  ok(/^14/.test($('#m-pct').textContent), 'Vòng % cập nhật (~14%)', $('#m-pct').textContent);
  ok(/Còn .* nữa là chạm mức chịu thuế/.test($('#m-headline').textContent), 'Hiện còn bao nhiêu tiền là chạm mức');
  eq(inf.amount.value, '', 'Form được xoá sau khi lưu');
  inf.querySelector('input[value=kinhdoanh]').click();
  inf.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(inf.insurance.closest('label').classList.contains('hidden'), 'Ô bảo hiểm ẩn khi không phải lương');
  setVal(inf.amount, 'abc');
  setVal(inf.content, 'Sai');
  inf.requestSubmit(); await sleep(80);
  ok(inf.amount.classList.contains('invalid'), 'Số tiền sai → báo lỗi');
  setVal(inf.content, '');
  setVal(inf.amount, '2tr'); inf.requestSubmit(); await sleep(120);
  ok(/Freelance/.test($('#income-list').textContent), 'Chỉ nhập số tiền + Enter → lưu luôn, tự đặt tên theo loại');
  ok(/Freelance 2 tr/.test($('#s-extra').textContent), 'Dòng phụ hiện doanh thu freelance', $('#s-extra').textContent);
  inf.querySelector('input[value=luong]').click();
  inf.dispatchEvent(new w.Event('change', { bubbles: true }));
  inf.date.value = ''; setVal(inf.amount, '1tr'); inf.requestSubmit(); await sleep(80);
  ok($('#income-more').open && inf.date.classList.contains('invalid'), 'Lỗi ở ô bị thu gọn → tự mở ra cho sửa');
  inf.date.value = iso(new Date()); setVal(inf.amount, '');

  h('Offline: công việc');
  await go('#congviec');
  const tf = $('#task-form');
  const btn = $('#task-submit');
  eq(localStorage.getItem('tk_dest'), null, 'Dọn lựa chọn Calendar/Keep của bản cũ');
  ok(!d.querySelector('[name=toKeep], [name=toCalendar], #btn-keep'), 'Không còn ô chọn Calendar/Keep');
  eq(btn.textContent, 'Lưu công việc', 'Chưa kết nối → nút "Lưu công việc"');
  ok($('.quick [data-day="0"]').classList.contains('on'), 'Mặc định chọn "Hôm nay"');
  ok(/^\d{2}:00$/.test(tf.time.value), 'Giờ mặc định là giờ tròn kế tiếp', tf.time.value);
  ok(!tf.querySelector('details').open, 'Thời lượng / địa điểm / ghi chú thu gọn');
  const tomorrow = new Date(Date.now() + 86400000);
  $('.quick [data-day="1"]').click();
  eq(tf.date.value, iso(tomorrow), 'Bấm "Ngày mai" → đặt ngày mai');
  ok($('.quick [data-day="1"]').classList.contains('on') && !$('.quick [data-day="0"]').classList.contains('on'), 'Nút ngày đang chọn được tô sáng');
  tf.allDay.click();
  ok(tf.time.closest('label').classList.contains('hidden'), 'Chọn "Cả ngày" → ẩn giờ');
  tf.allDay.click();
  setVal(tf.title, '');
  tf.requestSubmit(); await sleep(60);
  ok(tf.title.classList.contains('invalid'), 'Thiếu tên → báo lỗi tại ô');
  setVal(tf.title, 'Chụp ảnh studio');
  tf.querySelector('input[value=su-kien]').click();
  tf.time.value = '15:30';
  tf.requestSubmit(); await sleep(120);
  ok(/Chụp ảnh studio/.test($('#task-upcoming').textContent), 'Việc hiện trong "Sắp tới"');
  ok(/Đã lưu trên máy/.test($('#toast').textContent), 'Báo đã lưu bằng 1 dòng thông báo');
  eq(tf.title.value, '', 'Ô tên được xoá, sẵn sàng nhập việc tiếp');

  h('Kết nối Google');
  await go('#caidat');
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
  ok(sheet.some((r) => r[3] === 'Lương mẫu T11'), 'Dữ liệu tạm trên máy được chuyển lên Google Sheet');
  ok(Object.values(M.events).some((e) => /Chụp ảnh studio/.test(e.title)), 'Việc tạm được chuyển lên Google Calendar');
  eq(btn.textContent, 'Lưu vào Calendar', 'Đã kết nối → nút "Lưu vào Calendar"');
  eq(localStorage.getItem('tk_local'), null, 'Xoá bản tạm sau khi chuyển');
  eq(computeSummary_(Y).deps, 1, 'Lưu số người phụ thuộc lên máy chủ');
  ok(!d.querySelector('[href*="keep.google"]'), 'Không còn liên kết Keep');
  ok(/^https:\/\/docs\.google\.com/.test($('#ql-sheet').href), 'Liên kết nhanh "Sheet dữ liệu" trỏ đúng Sheet');

  h('Đã kết nối: thu nhập');
  await go('#thue');
  inf.querySelector('input[value=vanglai]').click();
  inf.dispatchEvent(new w.Event('change', { bubbles: true }));
  inf.date.value = Y + '-12-01';
  setVal(inf.amount, '6000000'); setVal(inf.content, 'Việc lẻ');
  eq(inf.withheld.value, '600.000', 'Vãng lai 6tr (sau 01/7) → tự điền 10% = 600.000');
  inf.requestSubmit();
  await until(() => /Việc lẻ/.test($('#income-list').textContent), 4000, 'lưu thu nhập');
  ok(M.sheetData('ThuNhap').some((r) => r[3] === 'Việc lẻ' && r[4] === 6000000 && r[7] === 600000), 'Ghi đúng vào Google Sheet');
  failNext = true;
  setVal(inf.amount, '1tr'); setVal(inf.content, 'Lỗi mạng');
  inf.requestSubmit();
  await until(() => $('#toast').classList.contains('err'), 3000, 'toast lỗi');
  ok(/Chưa lưu được/.test($('#toast').textContent) && !$('#income-form button[type=submit]').disabled, 'Máy chủ lỗi → báo lỗi, nút bấm lại được');
  ok(!/Lỗi mạng/.test($('#income-list').textContent), 'Không hiện khoản chưa lưu thành công');
  const firstDel = $('#income-list [data-del-income]');
  const delId = firstDel.dataset.delIncome;
  firstDel.click();
  await until(() => !M.sheetData('ThuNhap').some((r) => r[0] === delId), 3000, 'xoá');
  ok(!$(`[data-del-income="${delId}"]`), 'Xoá khoản → mất khỏi giao diện và Sheet');

  h('Đã kết nối: công việc');
  await go('#congviec');
  M.mails = [];
  setVal(tf.title, 'Gặp đối tác ABC');
  tf.querySelector('input[value=doi-tac]').click();
  $('.quick [data-day="1"]').click(); tf.time.value = '10:00';
  const evCount = Object.keys(M.events).length;
  tf.requestSubmit();
  await until(() => /Gặp đối tác ABC/.test($('#task-upcoming').textContent), 4000, 'lưu việc');
  eq(Object.keys(M.events).length, evCount + 1, 'Thêm 1 sự kiện trên Calendar');
  ok(/Đã lưu vào Calendar/.test($('#toast').textContent), 'Thông báo đã lưu vào Calendar', $('#toast').textContent);
  ok(!/Chưa lên Calendar/.test($('#task-upcoming').textContent), 'Không có cờ lỗi khi đã lên Calendar');
  const delT = Array.from(d.querySelectorAll('#task-upcoming .item')).find((li) => /Gặp đối tác ABC/.test(li.textContent)).querySelector('[data-del-task]');
  delT.click();
  await until(() => Object.keys(M.events).length === evCount, 3000, 'xoá việc');
  ok(!/Gặp đối tác ABC/.test($('#task-upcoming').textContent), 'Xoá việc → mất khỏi lịch và giao diện');

  h('Trang chủ');
  await go('#home');
  ok(/%$/.test($('#home-pct').textContent) && /chạm mức/.test($('#home-remain').textContent), 'Thẻ thu nhập hiện % và số tiền còn lại');
  ok(/Chụp ảnh studio/.test($('#home-next').textContent), 'Thẻ công việc hiện việc sắp tới gần nhất');
  ok(noHScroll(), 'Trang chủ không tràn ngang');
  ok(apiCalls > 0, 'Tổng số lần gọi máy chủ: ' + apiCalls);

  ['tk_conf', 'tk_cache', 'tk_local'].forEach((k) => localStorage.removeItem(k));
}
