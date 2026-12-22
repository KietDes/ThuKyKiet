/* Hỏi đáp thuế TNCN – chạy hoàn toàn trên máy, KHÔNG gọi AI hay máy chủ nào.
 * Nguyên tắc: chỉ trả lời bằng (1) nội dung đã đối chiếu văn bản luật trong assets/kb.js, kèm nguồn;
 * (2) phép tính bằng chính công thức của app (assets/tax.js). Câu nào không có đáp án đã kiểm chứng thì nói rõ
 * và đưa đường tìm trên các trang chính thống – không đoán. */
(function () {
  'use strict';
  const T = window.TaxVN, A = window.ThuKy;
  const KB = window.KB || { qa: [], quick: [], sites: [] };
  const $ = (s) => document.querySelector(s);
  const esc = A.esc, money = A.money, nice = A.nice;

  /* ---------- Chuẩn hoá tiếng Việt ---------- */
  const lite = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const norm = (s) => lite(s).replace(/[^a-z0-9%]+/g, ' ').trim();
  const STOP = new Set(('la gi co khong thi nao the bao nhieu toi minh em anh chi cho cua va hay duoc phai bi khi neu ma o tren mot cac nhung nay do ve voi de ' +
    'lam sao a ah nhe vay thue tncn thu nhap ca nhan tien can muon hoi xin giup biet').split(' '));
  const tokens = (n) => n.split(' ').filter((t) => t && !STOP.has(t));

  const index = (KB.qa || []).map((e) => ({ e: e, keys: (e.k || []).map(norm).filter(Boolean), qt: new Set(tokens(norm(e.q))) }));

  /** Tìm câu trả lời khớp nhất. Trả { best, others } hoặc null. */
  function match(query) {
    const q = norm(query), padded = ' ' + q + ' ', qt = tokens(q);
    const scored = index.map((x) => {
      let top = 0, hits = 0;   // cụm khớp dài nhất quyết định; các cụm khác chỉ cộng thêm chút ít
      x.keys.forEach((k) => { if (padded.includes(' ' + k + ' ')) { hits++; top = Math.max(top, 2 + k.split(' ').length); } });
      const s = top + Math.max(0, hits - 1) * 0.5 + qt.filter((t) => x.qt.has(t)).length * 0.6;
      return { e: x.e, s: s };
    }).filter((x) => x.s >= 3).sort((a, b) => b.s - a.s);
    if (!scored.length) return null;
    return { best: scored[0].e, others: scored.slice(1, 3).map((x) => x.e) };
  }

  /* ---------- Hỏi kiểu tính toán: "lương 30 triệu đóng thuế bao nhiêu" ---------- */
  const UNIT = { ty: 'tỷ', trieu: 'tr', tr: 'tr', cu: 'tr', k: 'k', nghin: 'k', ngan: 'k', dong: '', d: '' };
  function amountOf(num, unit) {
    const v = T.parseMoney(num + (UNIT[unit] || ''));
    return v >= 100000 ? v : 0; // dưới 100 nghìn: gần như chắc không phải số tiền thu nhập
  }
  function parseCalc(query) {
    let t = ' ' + lite(query) + ' ';
    // phải vừa hỏi về tiền thuế, vừa nêu một khoản thu nhập – nếu không thì để phần tra cứu luật trả lời
    if (!/(thue|dong|nop|khau tru|bi tru|bao nhieu|tinh|thuc nhan|con lai)/.test(t)) return null;
    if (!/(luong|thu nhap|thu lao|vang lai|doanh thu|kiem duoc|nhan duoc|freelance|kinh doanh|ctv|cong tac vien|tien cong)/.test(t)) return null;
    const annual = /(ca nam|mot nam|1 nam|moi nam|tren nam|\/ ?nam|nam nay|12 thang)/.test(t);
    const ym = /nam\s*(20\d\d)/.exec(t);
    const year = ym && Number(ym[1]) >= T.MIN_YEAR && Number(ym[1]) <= A.curYear() + 1 ? Number(ym[1]) : 0;
    let deps = null, ins = 0;
    t = t.replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, ' ')                                   // ngày tháng
      .replace(/nam\s*(19|20)\d\d/g, ' ')                                                  // "năm 2026"
      .replace(/thang\s*\d{1,2}(?!\s*(?:ty|trieu|tr|cu|k|nghin|ngan)|[.,]?\d)/g, ' ')      // "tháng 3" (giữ "lương tháng 30 triệu")
      .replace(/(bac|dieu|khoan|quy)\s*\d+/g, ' ');                                        // "bậc 2", "điều 51"
    t = t.replace(/(\d+)\s*(nguoi phu thuoc|nguoi pt|npt|dua con|con nho|con)\b/g, (m, n) => { deps = Math.min(20, Number(n)); return ' '; });
    t = t.replace(/\d+\s*(thang|nam|lan|ngay|nguoi|tuan)\b/g, ' ');                        // số đếm: "12 tháng", "2 lần"
    if (deps == null && /(khong|ko|k) co (nguoi phu thuoc|npt)|doc than/.test(t)) deps = 0;
    t = t.replace(/(bhxh|bh|bao hiem)[a-z ]{0,14}?(\d+(?:[.,]\d+)*)\s*(ty|trieu|tr|cu|k|nghin|ngan|dong|d)?(?![a-z0-9%])/g, (m, w, n, u) => { ins = amountOf(n, u); return ' '; });
    const amounts = [];
    t.replace(/(\d+(?:[.,]\d+)*)\s*(ty|trieu|tr|cu|k|nghin|ngan|dong|d)?(?![a-z0-9%])/g, (m, n, u) => {
      if (!u && /^(19|20)\d\d$/.test(n)) return m;   // năm, không phải tiền
      const v = amountOf(n, u);
      if (v) amounts.push(v);
      return m;
    });
    if (!amounts.length) return null;
    const type = /(vang lai|thu lao|cong tac vien|ctv|khong hop dong|khong ky hop dong|thoi vu|duoi 3 thang|freelance|lam tu do)/.test(t) ? 'casual'
      : /(kinh doanh|doanh thu|ban hang)/.test(t) ? 'biz' : 'wage';
    return { type: type, amount: Math.max.apply(null, amounts), ins: ins, deps: deps, annual: annual, year: year };
  }

  const tierLines = (tiers) => tiers.map((x) => `<li>Bậc ${x.step}: ${money(x.part)} × ${x.pct}% = <b>${(x.tax100 / 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} đ</b></li>`).join('');

  function answerCalc(c) {
    const y = c.year || A.curYear(), R = T.rulesFor(y);
    const basis = `<p class="src">Tính bằng công thức của app, theo quy định áp dụng năm ${y}: ${esc(R.basis)}.</p>`;
    if (c.type === 'casual') {
      const n = A.now(), pad = (v) => String(v).padStart(2, '0');
      const thr = T.casualThreshold(y === n.getFullYear() ? y + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()) : y + '-12-31');
      const tax = c.amount >= thr ? Math.round(c.amount * T.CASUAL.ratePct / 100) : 0;
      return `<p>Thù lao vãng lai <b>${money(c.amount)}</b> một lần trả (không ký hợp đồng lao động hoặc hợp đồng dưới 3 tháng; mốc ${nice(T.CASUAL.after)} áp dụng từ 01/7/2026, trước đó là ${nice(T.CASUAL.before)}):</p>` +
        (tax ? `<p>Mỗi lần trả từ ${nice(thr)} thì nơi trả khấu trừ ${T.CASUAL.ratePct}% trước khi trả: <b>${money(tax)}</b>. Thực nhận ${money(c.amount - tax)}.</p>`
          : `<p>Dưới ${nice(thr)}/lần nên nơi trả <b>không khấu trừ</b>. Khoản này vẫn cộng vào thu nhập chịu thuế của cả năm.</p>`) +
        '<p>Đây là số tạm khấu trừ. Cuối năm cộng tất cả lương và thù lao lại để tính theo biểu lũy tiến; trừ thừa thì được hoàn, thiếu thì nộp thêm.</p>' + basis;
    }
    if (c.type === 'biz') {
      const s = T.calcTax([{ category: 'kinhdoanh', amount: c.amount }], { year: y });
      return `<p>Doanh thu tự kinh doanh <b>${money(c.amount)}</b>/năm:</p>` +
        (s.businessByIncome ? `<p>Doanh thu trên ${nice(s.businessIncomeFrom)}/năm: thuế tính theo <b>thu nhập</b> (doanh thu trừ chi phí được trừ), app không ước tính được vì không biết chi phí của bạn.</p>`
          : s.businessTax ? `<p>Vượt ngưỡng ${nice(s.businessThreshold)}/năm. Ước tính thuế TNCN: ${s.businessRatePct}% × ${s.businessOnExcess ? 'phần vượt' : 'toàn bộ doanh thu'}${s.businessCutPct ? ', rồi giảm ' + s.businessCutPct + '% theo NĐ 398/2026' : ''} = <b>${money(s.businessTax)}</b> (tỷ lệ của ngành dịch vụ; ngành khác có tỷ lệ khác).</p>`
          : `<p>Chưa vượt ngưỡng ${nice(s.businessThreshold)}/năm nên <b>không phải nộp thuế TNCN</b> cho phần này.</p>`) + basis;
    }
    const deps = c.deps == null ? A.deps() : c.deps;
    const depNote = c.deps == null ? (deps ? ` (theo Cài đặt: ${deps} người)` : ' (chưa có người phụ thuộc)') : '';
    if (c.annual) {
      const s = T.calcTax([{ category: 'luong', amount: c.amount, insurance: c.ins }], { year: y, deps: deps });
      return `<p>Thu nhập từ lương, tiền công <b>${money(c.amount)}</b>/năm:</p><ul>` +
        `<li>Bảo hiểm bắt buộc: ${money(s.insurance)}</li><li>Giảm trừ bản thân: ${money(s.personal)}</li>` +
        `<li>Người phụ thuộc${depNote}: ${money(s.dependentDeduction)}</li><li>Thu nhập tính thuế: <b>${money(s.taxable)}</b></li>${tierLines(s.tiers)}</ul>` +
        `<p>Thuế cả năm: <b>${money(s.estimatedTax)}</b>.</p>` + basis;
    }
    const m = T.monthlyWageTax(c.amount, c.ins, deps, y);
    return `<p>Lương <b>${money(m.amount)}</b>/tháng (hợp đồng lao động từ 3 tháng):</p><ul>` +
      `<li>Bảo hiểm bắt buộc: ${money(m.insurance)}${m.insurance ? '' : ' <i>(bạn chưa nêu; nếu có, hỏi lại kèm “bảo hiểm 3,15tr”)</i>'}</li>` +
      `<li>Giảm trừ bản thân: ${money(m.personal)}</li><li>Người phụ thuộc${depNote}: ${money(m.dependent)}</li>` +
      `<li>Thu nhập tính thuế: <b>${money(m.taxable)}</b></li>${tierLines(m.tiers)}</ul>` +
      `<p>Thuế tạm khấu trừ tháng đó: <b>${money(m.tax)}</b>.</p>` +
      '<p>Đây là số nơi trả lương tạm trừ hằng tháng. Số chính thức được tính lại theo tổng thu nhập cả năm khi quyết toán.</p>' + basis;
  }

  /* ---------- Soạn câu trả lời ---------- */
  const SITES = (KB.sites && KB.sites.length ? KB.sites : ['gdt.gov.vn', 'chinhphu.vn', 'vbpl.vn']);
  const googleUrl = (q) => 'https://www.google.com/search?q=' + encodeURIComponent(String(q).slice(0, 200) + (/thue/.test(lite(q)) ? ' ' : ' thuế thu nhập cá nhân ') + SITES.map((s) => 'site:' + s).join(' OR '));
  const srcLine = (src) => !src || !src.length ? '' : '<p class="src">Nguồn: ' +
    src.map((x) => x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${esc(x.t)}</a>` : esc(x.t)).join(' · ') + '</p>';
  const chips = (list) => !list || !list.length ? '' : '<div class="chat-chips">' +
    list.map((q) => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('') + '</div>';

  function reply(query) {
    const calc = parseCalc(query);
    if (calc) return { kind: 'calc', html: answerCalc(calc) };
    const m = match(query);
    if (m) {
      const e = m.best;
      return { kind: 'kb', id: e.id, html: e.a + srcLine(e.src) +
        (e.guide ? `<p><a class="chat-link" href="#camnang:${esc(e.guide)}" data-close>Đọc kỹ trong Cẩm nang →</a></p>` : '') +
        chips(m.others.map((o) => o.q).concat(e.rel || []).filter((q, i, a) => q !== e.q && a.indexOf(q) === i).slice(0, 3)) };
    }
    return { kind: 'none', html:
      '<p>Câu này mình <b>chưa có câu trả lời đã kiểm chứng</b>, nên mình không đoán.</p>' +
      `<p><a class="chat-link" href="${esc(googleUrl(query))}" target="_blank" rel="noopener noreferrer">Tìm câu này trên Google, chỉ trong các trang chính thống →</a></p>` +
      `<p class="src">Chỉ tìm trong: ${esc(SITES.join(', '))}.</p>` + chips((KB.quick || []).slice(0, 3)) };
  }

  /* ---------- Giao diện ---------- */
  const box = $('#chat'), log = $('#chat-log'), form = $('#chat-form'), fab = $('#chat-fab');
  let greeted = false;

  function add(role, html) {
    const d = document.createElement('div');
    d.className = 'msg ' + role;
    if (role === 'me') d.textContent = html; else d.innerHTML = html;
    log.appendChild(d);
    if (role === 'me') log.scrollTop = log.scrollHeight; else d.scrollIntoView({ block: 'start' });
    return d;
  }
  function ask(q) {
    q = String(q || '').trim().slice(0, 300);
    if (!q) return;
    add('me', q);
    const r = reply(q);
    add('bot', r.html).dataset.kind = r.kind;
  }
  function fit() {   // bàn phím điện thoại bật lên → thu khung chat vừa phần còn nhìn thấy
    const vv = window.visualViewport;
    if (!vv || box.classList.contains('hidden') || window.innerWidth >= 760) return;   // máy tính: khung nhỏ ở góc, không cần
    box.style.height = vv.height + 'px';
    box.style.top = vv.offsetTop + 'px';
  }
  function open() {
    box.classList.remove('hidden');
    document.body.classList.add('chat-open');
    fab.classList.add('hidden');
    if (!greeted) {
      greeted = true;
      add('bot', '<p>Chào bạn. Mình trả lời về thuế TNCN bằng nội dung <b>đã đối chiếu văn bản luật</b>' + (KB.updated ? ' (cập nhật ' + esc(KB.updated) + ')' : '') +
        ', có kèm nguồn, và tính toán bằng đúng công thức của app.</p><p>Câu nào chưa có đáp án đã kiểm chứng, mình nói rõ và chỉ chỗ tìm trên trang chính thống.</p>' + chips(KB.quick));
    }
    fit();
    if (!window.matchMedia('(pointer: coarse)').matches) form.q.focus();
  }
  function close() {
    box.classList.add('hidden');
    document.body.classList.remove('chat-open');
    fab.classList.remove('hidden');
    box.style.height = ''; box.style.top = '';
  }

  fab.addEventListener('click', open);
  $('#chat-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.classList.contains('hidden')) close(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); const q = form.q.value; form.q.value = ''; ask(q); });
  log.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-q]');
    if (chip) return ask(chip.dataset.q);
    if (e.target.closest('[data-close]')) close();
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fit);
    window.visualViewport.addEventListener('scroll', fit);
  }

  window.__chat = { reply: reply, match: match, parseCalc: parseCalc, googleUrl: googleUrl, open: open, close: close, ask: ask };
})();
