/* Test nội dung luật (assets/kb.js) và bộ máy hỏi đáp (assets/chat.js). */
async function runKbTests() {
  const KB = window.KB, T = window.TaxVN;

  h('Nội dung Cẩm nang & hỏi đáp');
  ok(KB && KB.guide.length >= 8 && KB.qa.length >= 20, 'Có ' + (KB ? KB.guide.length : 0) + ' mục cẩm nang, ' + (KB ? KB.qa.length : 0) + ' câu hỏi đáp');
  ok(/^\d{2}\/\d{2}\/\d{4}$/.test(KB.updated), 'Ghi ngày cập nhật nội dung: ' + KB.updated);
  const dup = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
  eq(dup(KB.guide.map((g) => g.id)).concat(dup(KB.qa.map((e) => e.id))), [], 'Không trùng mã mục');
  const noSrc = KB.guide.filter((g) => !(g.src && g.src.length) && !g.note).map((g) => g.id)
    .concat(KB.qa.filter((e) => !e.app && !(e.src && e.src.length)).map((e) => e.id));
  eq(noSrc, [], 'Mục nào về luật cũng ghi căn cứ / nguồn');
  const allSrc = KB.guide.concat(KB.qa).reduce((a, x) => a.concat(x.src || []), []);
  ok(allSrc.every((x) => x.t && (!x.u || /^https:\/\//.test(x.u))), 'Đường dẫn nguồn đều là https');
  const allHtml = KB.guide.map((g) => g.html).concat(KB.qa.map((e) => e.a)).join('\n');
  ok(!/<script|style=|\son\w+=|javascript:/i.test(allHtml), 'Nội dung không chứa mã hay style nội tuyến (đúng CSP)');
  ok(!/undefined|NaN|Infinity|\[object/.test(allHtml), 'Không có chỗ nào ghép chữ bị lỗi (undefined, NaN…)');
  const badGuide = KB.qa.filter((e) => e.guide && !KB.guide.some((g) => g.id === e.guide)).map((e) => e.id + '→' + e.guide);
  eq(badGuide, [], 'Câu hỏi nào cũng dẫn tới mục Cẩm nang có thật');
  ok(KB.qa.every((e) => e.q && e.a && e.k && e.k.length >= 2), 'Câu hỏi nào cũng có từ khoá và câu trả lời');
  const linked = Array.from(allHtml.matchAll(/href="#camnang:([\w-]+)"/g)).map((m) => m[1]).filter((id) => !KB.guide.some((g) => g.id === id));
  eq(linked, [], 'Liên kết nội bộ trong nội dung đều trỏ đúng mục');

  h('Con số trong Cẩm nang = con số của công thức');
  const g = (id) => (KB.guide.find((x) => x.id === id) || { html: '' }).html;
  ok(g('cong-thuc').includes('136,2 triệu') && g('cong-thuc').includes('7.620.000 đ') && g('cong-thuc').includes('635.000 đ'),
    'Ví dụ lương 30 tr: tính thuế 136,2 tr → 7.620.000 đ/năm, 635.000 đ/tháng');
  ok(g('cong-thuc').includes('Trên 10 đến 30 triệu') && g('cong-thuc').includes('Trên 100 triệu') && g('cong-thuc').includes('35%'), 'Bảng 5 bậc sinh từ quy định trong tax.js');
  ok(g('nam-truoc').includes('Trên 52 đến 80 triệu') && g('nam-truoc').includes('11 triệu') && g('nam-truoc').includes('4,4 triệu'), 'Bảng 7 bậc và mức cũ cho 2020–2025');
  ok(g('giam-tru-khac').includes('23 triệu/năm') && g('giam-tru-khac').includes('24 triệu/năm') && g('giam-tru-khac').includes('3 triệu/tháng'), 'Mức tối đa giảm trừ khác');
  ok(g('vang-lai').includes('5 triệu') && g('vang-lai').includes('800.000 đ') && g('vang-lai').includes('01/7/2026'), 'Vãng lai: mốc 5 tr từ 01/7/2026, ví dụ 8 tr → trừ 800.000 đ');

  h('Hỏi đáp: tìm đúng câu trả lời');
  const frame = document.getElementById('app');
  await new Promise((res) => { frame.onload = res; frame.src = '../index.html?kb=' + Date.now(); });
  const w = frame.contentWindow;
  await until(() => w.__chat && w.document.querySelector('#year-select').options.length, 3000, 'app khởi động');
  const CH = w.__chat, Y = new Date().getFullYear();
  const wrong = [];
  KB.qa.forEach((e) => [e.q].concat(e.t || []).forEach((q) => {
    const r = CH.reply(q);
    if (r.kind !== 'kb' || r.id !== e.id) wrong.push('"' + q + '" → ' + (r.id || r.kind) + ' (mong đợi ' + e.id + ')');
  }));
  ok(wrong.length === 0, KB.qa.reduce((n, e) => n + 1 + (e.t || []).length, 0) + ' cách hỏi mẫu đều ra đúng câu trả lời', wrong.join('\n'));
  const dead = KB.quick.concat(KB.qa.reduce((a, e) => a.concat(e.rel || []), [])).filter((q) => CH.reply(q).kind === 'none');
  eq(dead, [], 'Câu gợi ý nào bấm vào cũng có câu trả lời');
  const stray = ['hôm nay trời có mưa không', 'giá vàng hôm nay bao nhiêu', 'cách nấu phở bò', 'bạn tên là gì', 'thuế nhập khẩu ô tô là bao nhiêu',
    'thuế giá trị gia tăng 8% áp dụng đến khi nào', 'xin chào', 'asdf qwer', '2026'].filter((q) => CH.reply(q).kind !== 'none');
  eq(stray, [], 'Câu ngoài phạm vi (thời tiết, thuế khác, vô nghĩa) → không đoán bừa');

  h('Hỏi đáp: hiểu câu hỏi tính tiền');
  const P = (q) => CH.parseCalc(q);
  const pick = (c) => c && [c.type, c.amount, c.ins, c.deps, c.annual, c.year];
  eq(pick(P('lương 30 triệu đóng thuế bao nhiêu')), ['wage', 30e6, 0, null, false, 0], '"lương 30 triệu đóng thuế bao nhiêu"');
  eq(pick(P('Lương 30tr, bảo hiểm 3,15tr, có 2 con nhỏ thì nộp thuế bao nhiêu?')), ['wage', 30e6, 3.15e6, 2, false, 0], 'Có bảo hiểm và 2 con nhỏ');
  eq(pick(P('thù lao vãng lai 4 triệu có bị trừ thuế không')), ['casual', 4e6, 0, null, false, 0], 'Thù lao vãng lai 4 triệu');
  eq(pick(P('doanh thu kinh doanh 1,5 tỷ nộp thuế bao nhiêu')), ['biz', 1.5e9, 0, null, false, 0], 'Doanh thu kinh doanh 1,5 tỷ');
  eq(pick(P('thu nhập cả năm 400 triệu thì thuế bao nhiêu')), ['wage', 400e6, 0, null, true, 0], 'Thu nhập cả năm 400 triệu');
  eq(pick(P('năm 2025 lương 20 triệu đóng thuế bao nhiêu')), ['wage', 20e6, 0, null, false, 2025], 'Hỏi theo năm 2025 → dùng luật 2025');
  eq(pick(P('lương tháng 3 được 25 triệu đóng thuế bao nhiêu')), ['wage', 25e6, 0, null, false, 0], '"tháng 3" không bị hiểu thành 3 triệu');
  eq(pick(P('lương 12.500.000 thì bị trừ thuế bao nhiêu')), ['wage', 12500000, 0, null, false, 0], 'Số viết đầy đủ 12.500.000');
  eq(pick(P('làm freelance nhận 20 triệu thì bị trừ thuế bao nhiêu')), ['casual', 20e6, 0, null, false, 0], 'Freelance → tính như thù lao vãng lai');
  eq([P('điều 51 nghị định 253 quy định gì'), P('giảm trừ gia cảnh 15,5 triệu áp dụng từ năm nào'), P('thù lao vãng lai bị trừ 10% khi nào'), P('lương bao nhiêu thì phải đóng thuế')],
    [null, null, null, null], 'Câu hỏi về luật (không nêu khoản thu nhập cụ thể) → không tính bừa');

  h('Hỏi đáp: con số trả lời = con số của công thức');
  const has = (q, text, msg) => { const r = CH.reply(q); ok(r.kind === 'calc' && r.html.includes(text), msg + ' → ' + text, r.html.replace(/<[^>]+>/g, ' ')); };
  has('lương 30 triệu bảo hiểm 3,15tr đóng thuế bao nhiêu', T.monthlyWageTax(30e6, 3.15e6, 0, Y).tax.toLocaleString('vi-VN') + ' đ', 'Lương 30 tr, BH 3,15 tr');
  has('năm 2025 lương 30 triệu bảo hiểm 3,15tr đóng thuế bao nhiêu', '1.627.500 đ', 'Cùng câu đó cho năm 2025');
  has('năm 2026 thù lao vãng lai 8 triệu bị trừ thuế bao nhiêu', '800.000 đ', 'Vãng lai 8 tr');
  has('doanh thu kinh doanh 1,5 tỷ nộp thuế bao nhiêu', T.calcTax([{ category: 'kinhdoanh', amount: 1.5e9 }], { year: Y }).businessTax.toLocaleString('vi-VN') + ' đ', 'Kinh doanh 1,5 tỷ');
  has('năm 2026 thu nhập cả năm 400 triệu thì thuế bao nhiêu', '15.400.000 đ', 'Cả năm 400 tr: (400 − 186) = 214 tr → 6 tr + 9,4 tr');
  const g1 = CH.googleUrl('thuế nhà đất');
  ok(/^https:\/\/www\.google\.com\/search\?q=/.test(g1) && KB.sites.every((s) => g1.includes(encodeURIComponent('site:' + s))), 'Nút tìm Google giới hạn trong ' + KB.sites.join(', '));
}
