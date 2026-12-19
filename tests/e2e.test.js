/* Test giao diện thật (index.html trong iframe 390px), backend = Code.gs trên Google giả lập. */
async function runE2ETests() {
  const M = window.__mock;
  const Y = new Date().getFullYear();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  M.reset(); setup(); M.mails = [];
  ['tk_conf', 'tk_cache', 'tk_local', 'tk_dest'].forEach((k) => localStorage.removeItem(k));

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
  const smallTargets = Array.from(d.querySelectorAll('.nav a, .btn')).filter((el) => visible(el) && el.getBoundingClientRect().height < 44);
  ok(smallTargets.length === 0, 'Nút bấm đủ lớn cho ngón tay (≥ 44px)', smallTargets.map((e) => e.textContent.trim()).join(', '));

  h('Offline: nhập thu nhập');
  await go('#thue');
  const inf = $('#income-form');
  inf.querySelector('input[value=luong]').click();
  setVal(inf.amount, '30tr'); setVal(inf.insurance, '3.150.000');
  eq(inf.withheld.value, '635.000', 'Tự gợi ý thuế khấu trừ lương 30tr = 635.000');
  ok(/635\.000/.test($('#income-hint').textContent), 'Hiện gợi ý giải thích');
  setVal(inf.content, '');
  inf.requestSubmit(); await sleep(80);
  ok(inf.content.classList.contains('invalid'), 'Thiếu nội dung → báo lỗi tại ô, không lưu');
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
  setVal(inf.amount, ''); setVal(inf.content, '');

  h('Offline: công việc + chọn nơi gắn');
  await go('#congviec');
  const tf = $('#task-form');
  const btn = $('#task-submit');
  eq(btn.textContent, 'Lưu vào Calendar + Keep', 'Mặc định gắn cả 2');
  tf.toCalendar.click();
  eq(btn.textContent, 'Lưu vào Keep', 'Bỏ Calendar → nút "Lưu vào Keep"');
  tf.toKeep.click();
  ok(btn.disabled && /Chọn nơi lưu/.test(btn.textContent), 'Bỏ cả 2 → nút khoá, nhắc chọn');
  tf.toKeep.click();
  const tomorrow = new Date(Date.now() + 86400000);
  setVal(tf.title, 'Chụp ảnh studio');
  tf.querySelector('input[value=su-kien]').click();
  tf.date.value = iso(tomorrow); tf.time.value = '15:30';
  tf.requestSubmit(); await sleep(120);
  const res = $('#task-result');
  ok(visible(res) && /15:30 – Chụp ảnh studio \(Sự kiện\)/.test(res.textContent), 'Hiện dòng chép sang Keep', res.textContent);
  ok(!!$('#btn-keep'), 'Có nút "Chép & mở Keep"');
  $('#btn-keep').click(); await sleep(60);
  ok(opened.some((u) => /keep\.google\.com/.test(u)), 'Bấm nút → mở Google Keep');
  ok(/Chụp ảnh studio/.test($('#task-upcoming').textContent), 'Việc hiện trong "Sắp tới"');
  eq(JSON.parse(localStorage.getItem('tk_dest')), { toCalendar: false, toKeep: true }, 'Nhớ lựa chọn nơi gắn cho lần sau');
  tf.toCalendar.click();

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
  ok(M.allTasks().some((t) => /Chụp ảnh studio/.test(t.title)) && Object.keys(M.events).length === 0, 'Việc tạm (chỉ Keep) chuyển lên DAILY TASK, không tạo Calendar');
  eq(localStorage.getItem('tk_local'), null, 'Xoá bản tạm sau khi chuyển');
  eq(computeSummary_(Y).deps, 1, 'Lưu số người phụ thuộc lên máy chủ');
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
  tf.toCalendar.checked = true; tf.toKeep.checked = false;
  tf.toKeep.dispatchEvent(new w.Event('change'));
  setVal(tf.title, 'Gặp đối tác ABC');
  tf.querySelector('input[value=doi-tac]').click();
  tf.date.value = iso(tomorrow); tf.time.value = '10:00';
  const evCount = Object.keys(M.events).length, tkCount = M.allTasks().length;
  tf.requestSubmit();
  await until(() => /Gặp đối tác ABC/.test($('#task-result').textContent), 4000, 'lưu việc');
  ok(/Đã tạo sự kiện trên Google Calendar/.test($('#task-result').textContent), 'Báo đã tạo sự kiện Calendar');
  eq([Object.keys(M.events).length, M.allTasks().length], [evCount + 1, tkCount], 'Chỉ Calendar: thêm 1 sự kiện, không thêm task');
  ok(!$('#btn-keep'), 'Không chọn Keep → không hiện nút Keep');
  ok(/✓ Calendar/.test($('#task-upcoming').textContent), 'Danh sách hiện cờ ✓ Calendar');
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

  ['tk_conf', 'tk_cache', 'tk_local', 'tk_dest'].forEach((k) => localStorage.removeItem(k));
}
